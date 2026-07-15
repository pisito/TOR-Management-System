import { Router, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { pool } from '../db';
import { requireAuth, requireRole, AuthRequest, AuthUser } from '../auth';

export const errorReportsRouter = Router();

const JWT_SECRET = process.env.JWT_SECRET || 'change_me_in_production';
const adminGuard = [requireAuth, requireRole('admin', 'superadmin')];

// Best-effort decode of a bearer token so authenticated users get attributed,
// while anonymous visitors (e.g. stuck on the login page) can still report.
function optionalUser(req: Request): AuthUser | null {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return null;
  try {
    return jwt.verify(header.slice(7), JWT_SECRET) as AuthUser;
  } catch {
    return null;
  }
}

// Public: anyone (including logged-out users) can file an error report.
errorReportsRouter.post('/error-reports', async (req: Request, res: Response) => {
  const { message, email, page } = req.body || {};
  if (!message || String(message).trim().length < 5) {
    return res.status(400).json({ error: 'Please describe the problem (at least 5 characters).' });
  }
  const user = optionalUser(req);
  const { rows } = await pool.query(
    `INSERT INTO error_reports (user_id, email, message, page, user_agent)
     VALUES ($1, $2, $3, $4, $5) RETURNING id, created_at`,
    [
      user?.id ?? null,
      (email || user?.email || null) as string | null,
      String(message).trim().slice(0, 4000),
      page ? String(page).slice(0, 300) : null,
      (req.headers['user-agent'] || '').toString().slice(0, 300) || null,
    ]
  );
  res.status(201).json({ ok: true, report: rows[0] });
});

// Admin / superadmin: review submitted reports.
errorReportsRouter.get('/error-reports', adminGuard, async (_req: AuthRequest, res: Response) => {
  const { rows } = await pool.query(
    `SELECT e.id, e.email, e.message, e.page, e.user_agent, e.resolved, e.created_at,
            u.name AS user_name, u.role AS user_role
     FROM error_reports e
     LEFT JOIN users u ON u.id = e.user_id
     ORDER BY e.resolved ASC, e.created_at DESC`
  );
  res.json({ reports: rows });
});

errorReportsRouter.patch('/error-reports/:id', adminGuard, async (req: AuthRequest, res: Response) => {
  const id = Number(req.params.id);
  const { resolved } = req.body || {};
  const { rows } = await pool.query(
    `UPDATE error_reports SET resolved = COALESCE($1, resolved) WHERE id = $2
     RETURNING id, resolved`,
    [typeof resolved === 'boolean' ? resolved : null, id]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Not found' });
  res.json({ report: rows[0] });
});
