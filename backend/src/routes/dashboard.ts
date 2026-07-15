import { Router } from 'express';
import { pool } from '../db';
import { requireAuth, AuthRequest } from '../auth';
import { STAGES } from '../workflow';

export const dashboardRouter = Router();

const ALL_STAGES = STAGES.map((s) => s.key);

function emptyStageCounts(): Record<string, number> {
  return Object.fromEntries(ALL_STAGES.map((k) => [k, 0]));
}

// Role-centric progress metrics.
// - sales: scoped to their own applications (own funnel + follow-ups needed)
// - reviewer: global, focused on the review/proposal queue
// - admin / superadmin: global, plus a per-sales throughput breakdown
dashboardRouter.get('/dashboard/metrics', requireAuth, async (req: AuthRequest, res) => {
  const user = req.user!;
  const isSales = user.role === 'sales';
  const scope = isSales ? 'own' : 'global';

  const appWhere = isSales ? 'WHERE created_by = $1' : '';
  const appParams = isSales ? [user.id] : [];

  // Stage funnel
  const stageCounts = emptyStageCounts();
  const stageRows = await pool.query(
    `SELECT current_stage, COUNT(*)::int AS n FROM applications ${appWhere} GROUP BY current_stage`,
    appParams
  );
  for (const r of stageRows.rows) stageCounts[r.current_stage] = r.n;

  // Status counts
  const statusCounts: Record<string, number> = {};
  const statusRows = await pool.query(
    `SELECT status, COUNT(*)::int AS n FROM applications ${appWhere} GROUP BY status`,
    appParams
  );
  for (const r of statusRows.rows) statusCounts[r.status] = r.n;

  const total = Object.values(stageCounts).reduce((a, b) => a + b, 0);

  // Recent checkpoint activity (scoped for sales).
  const recentRows = await pool.query(
    `SELECT c.id, c.stage, c.action, c.created_at, a.id AS application_id,
            a.project_name, u.name AS actor
     FROM stage_checkpoints c
     JOIN applications a ON a.id = c.application_id
     LEFT JOIN users u ON u.id = c.actor_id
     ${isSales ? 'WHERE a.created_by = $1' : ''}
     ORDER BY c.created_at DESC LIMIT 8`,
    appParams
  );

  const focus: Record<string, any> = {};

  if (isSales) {
    // Applications that got pushback and need the sales officer to act.
    const pushback = await pool.query(
      `SELECT DISTINCT a.id, a.project_name, a.current_stage, r.decision, r.comments
       FROM applications a
       JOIN reviews r ON r.application_id = a.id
       WHERE a.created_by = $1 AND r.decision IN ('request_changes', 'reject')
         AND a.status = 'active'
       ORDER BY a.id DESC`,
      [user.id]
    );
    focus.drafts = stageCounts['interview'];
    focus.awaitingBoard = stageCounts['submitted'] + stageCounts['under_review'];
    focus.won = stageCounts['finalized'];
    focus.needsAttention = pushback.rows;
  } else if (user.role === 'reviewer') {
    const queue = await pool.query(
      `SELECT a.id, a.project_name, a.customer_org, a.current_stage, a.updated_at,
              u.name AS created_by_name
       FROM applications a JOIN users u ON u.id = a.created_by
       WHERE a.current_stage IN ('under_review', 'proposal')
       ORDER BY a.updated_at ASC`
    );
    focus.awaitingReview = stageCounts['under_review'];
    focus.inProposal = stageCounts['proposal'];
    focus.finalized = stageCounts['finalized'];
    focus.queue = queue.rows;
  } else {
    // admin / superadmin: per-sales throughput
    const perSales = await pool.query(
      `SELECT u.name,
              COUNT(a.*)::int AS total,
              COUNT(*) FILTER (WHERE a.current_stage = 'finalized')::int AS finalized,
              COUNT(*) FILTER (WHERE a.current_stage = 'rejected')::int AS rejected,
              COUNT(*) FILTER (WHERE a.status = 'active')::int AS active
       FROM users u LEFT JOIN applications a ON a.created_by = u.id
       WHERE u.role IN ('sales', 'admin', 'superadmin')
       GROUP BY u.id, u.name
       HAVING COUNT(a.*) > 0
       ORDER BY total DESC`
    );
    focus.perSales = perSales.rows;
    if (user.role === 'superadmin') {
      const userRows = await pool.query(
        `SELECT role, COUNT(*)::int AS n, COUNT(*) FILTER (WHERE active)::int AS active
         FROM users GROUP BY role`
      );
      focus.usersByRole = userRows.rows;
    }
  }

  res.json({
    role: user.role,
    scope,
    total,
    stageCounts,
    statusCounts,
    recentActivity: recentRows.rows,
    focus,
  });
});
