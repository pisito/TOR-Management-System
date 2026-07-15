import { Router } from 'express';
import { pool } from '../db';
import { requireAuth, requireRole, AuthRequest } from '../auth';
import { surveySchema } from '../surveySchema';
import { STAGES, TRANSITIONS, canTransition, stageDef, Stage } from '../workflow';
import { Snapshot, toInterchangeJson, toMarkdown } from '../exporters';
import { buildTemplate, parseTemplate, TEMPLATE_FILENAME } from '../surveyTemplate';

export const appsRouter = Router();

// Publicly readable definitions (schema + workflow) so the frontend can render forms.
appsRouter.get('/survey-schema', (_req, res) => {
  res.json({ schema: surveySchema, stages: STAGES, transitions: TRANSITIONS });
});

// Downloadable fill-in template (same for every application; no auth needed).
appsRouter.get('/survey-template', (_req, res) => {
  res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${TEMPLATE_FILENAME}"`);
  res.send(buildTemplate());
});

appsRouter.use(requireAuth);

// Parse a filled template into survey answers (used to prefill the form before saving).
appsRouter.post('/survey-template/parse', requireRole('sales', 'admin'), (req, res) => {
  const md = (req.body?.markdown ?? '').toString();
  if (!md.trim()) return res.status(400).json({ error: 'markdown is required' });
  res.json(parseTemplate(md));
});

// Build a live snapshot of an application for export / checkpointing.
async function buildSnapshot(appId: number, stageOverride?: string): Promise<Snapshot | null> {
  const { rows } = await pool.query('SELECT * FROM applications WHERE id = $1', [appId]);
  const app = rows[0];
  if (!app) return null;

  const reviews = (
    await pool.query(
      `SELECT r.decision, r.comments, r.created_at, u.name AS reviewer
       FROM reviews r JOIN users u ON u.id = r.reviewer_id
       WHERE r.application_id = $1 ORDER BY r.created_at`,
      [appId]
    )
  ).rows;

  const proposals = (
    await pool.query(
      `SELECT summary, estimated_budget, timeline_days, created_at
       FROM proposals WHERE application_id = $1 ORDER BY created_at`,
      [appId]
    )
  ).rows;

  return {
    application: {
      id: app.id,
      project_name: app.project_name,
      customer_org: app.customer_org,
      current_stage: app.current_stage,
      status: app.status,
      created_at: app.created_at,
      updated_at: app.updated_at,
    },
    stage: stageOverride || app.current_stage,
    survey: app.survey_data || {},
    reviews,
    proposals,
    capturedAt: new Date().toISOString(),
  };
}

// List applications (sales see their own; reviewer/admin see all).
appsRouter.get('/applications', async (req: AuthRequest, res) => {
  const user = req.user!;
  const params: any[] = [];
  let where = '';
  if (user.role === 'sales') {
    where = 'WHERE a.created_by = $1';
    params.push(user.id);
  }
  const { rows } = await pool.query(
    `SELECT a.id, a.project_name, a.customer_org, a.current_stage, a.status,
            a.created_at, a.updated_at, u.name AS created_by_name
     FROM applications a JOIN users u ON u.id = a.created_by
     ${where}
     ORDER BY a.updated_at DESC`,
    params
  );
  res.json({ applications: rows });
});

// Create an application (starts in interview stage).
appsRouter.post('/applications', requireRole('sales', 'admin'), async (req: AuthRequest, res) => {
  const { project_name, customer_org, survey_data } = req.body || {};
  if (!project_name || !customer_org) {
    return res.status(400).json({ error: 'project_name and customer_org are required' });
  }
  const { rows } = await pool.query(
    `INSERT INTO applications (project_name, customer_org, survey_data, created_by)
     VALUES ($1, $2, $3, $4) RETURNING *`,
    [project_name, customer_org, survey_data || {}, req.user!.id]
  );
  res.status(201).json({ application: rows[0] });
});

// Application detail.
appsRouter.get('/applications/:id', async (req, res) => {
  const id = Number(req.params.id);
  const { rows } = await pool.query(
    `SELECT a.*, u.name AS created_by_name FROM applications a
     JOIN users u ON u.id = a.created_by WHERE a.id = $1`,
    [id]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Not found' });

  const checkpoints = (
    await pool.query(
      `SELECT c.id, c.stage, c.action, c.note, c.created_at, u.name AS actor
       FROM stage_checkpoints c LEFT JOIN users u ON u.id = c.actor_id
       WHERE c.application_id = $1 ORDER BY c.created_at`,
      [id]
    )
  ).rows;

  const reviews = (
    await pool.query(
      `SELECT r.id, r.decision, r.comments, r.created_at, u.name AS reviewer
       FROM reviews r JOIN users u ON u.id = r.reviewer_id
       WHERE r.application_id = $1 ORDER BY r.created_at`,
      [id]
    )
  ).rows;

  const proposals = (
    await pool.query(
      `SELECT id, summary, estimated_budget, timeline_days, content, created_at
       FROM proposals WHERE application_id = $1 ORDER BY created_at`,
      [id]
    )
  ).rows;

  res.json({ application: rows[0], checkpoints, reviews, proposals });
});

// Save / update survey answers.
appsRouter.put('/applications/:id/survey', requireRole('sales', 'admin'), async (req, res) => {
  const id = Number(req.params.id);
  const { survey_data } = req.body || {};
  const { rows } = await pool.query(
    `UPDATE applications SET survey_data = $1, updated_at = now()
     WHERE id = $2 RETURNING *`,
    [survey_data || {}, id]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Not found' });
  res.json({ application: rows[0] });
});

// Advance to another stage. Creates an immutable checkpoint snapshot.
appsRouter.post('/applications/:id/advance', async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const { to, note } = req.body || {};
  const { rows } = await pool.query('SELECT * FROM applications WHERE id = $1', [id]);
  const app = rows[0];
  if (!app) return res.status(404).json({ error: 'Not found' });

  const from = app.current_stage as Stage;
  const target = to as Stage;
  if (!canTransition(from, target)) {
    return res.status(400).json({ error: `Cannot transition from ${from} to ${target}` });
  }
  const def = stageDef(target)!;
  if (req.user!.role !== 'superadmin' && !def.advanceRoles.includes(req.user!.role as any)) {
    return res.status(403).json({ error: `Role ${req.user!.role} cannot move to ${target}` });
  }

  const status = target === 'rejected' ? 'closed' : target === 'finalized' ? 'completed' : 'active';
  const snapshot = await buildSnapshot(id, target);

  await pool.query(
    `UPDATE applications SET current_stage = $1, status = $2, updated_at = now() WHERE id = $3`,
    [target, status, id]
  );
  await pool.query(
    `INSERT INTO stage_checkpoints (application_id, stage, action, note, snapshot, actor_id)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [id, target, `advance:${from}->${target}`, note || null, snapshot, req.user!.id]
  );

  res.json({ ok: true, stage: target, status });
});

// Board / stakeholder review.
appsRouter.post('/applications/:id/reviews', requireRole('reviewer', 'admin'), async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const { decision, comments } = req.body || {};
  if (!['approve', 'reject', 'request_changes'].includes(decision)) {
    return res.status(400).json({ error: 'decision must be approve | reject | request_changes' });
  }
  const { rows } = await pool.query(
    `INSERT INTO reviews (application_id, reviewer_id, decision, comments)
     VALUES ($1, $2, $3, $4) RETURNING *`,
    [id, req.user!.id, decision, comments || null]
  );
  res.status(201).json({ review: rows[0] });
});

// Proposal creation / follow-up.
appsRouter.post('/applications/:id/proposals', requireRole('reviewer', 'admin'), async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const { summary, estimated_budget, timeline_days, content } = req.body || {};
  const { rows } = await pool.query(
    `INSERT INTO proposals (application_id, summary, estimated_budget, timeline_days, content, created_by)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
    [id, summary || null, estimated_budget ?? null, timeline_days ?? null, content || {}, req.user!.id]
  );
  res.status(201).json({ proposal: rows[0] });
});

// Export a checkpoint (or live state) as JSON or Markdown.
appsRouter.get('/applications/:id/export', async (req, res) => {
  const id = Number(req.params.id);
  const format = String(req.query.format || 'json');
  const checkpointId = req.query.checkpoint ? Number(req.query.checkpoint) : null;

  let snapshot: Snapshot | null;
  if (checkpointId) {
    const { rows } = await pool.query(
      'SELECT snapshot FROM stage_checkpoints WHERE id = $1 AND application_id = $2',
      [checkpointId, id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Checkpoint not found' });
    snapshot = rows[0].snapshot as Snapshot;
  } else {
    snapshot = await buildSnapshot(id);
  }
  if (!snapshot) return res.status(404).json({ error: 'Not found' });

  const base = `tor-app-${id}-${snapshot.stage}`;
  if (format === 'md' || format === 'markdown') {
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${base}.md"`);
    return res.send(toMarkdown(snapshot));
  }
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${base}.json"`);
  res.send(JSON.stringify(toInterchangeJson(snapshot), null, 2));
});
