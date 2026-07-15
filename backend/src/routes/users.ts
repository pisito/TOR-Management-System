import { Router, Response } from 'express';
import bcrypt from 'bcryptjs';
import { pool } from '../db';
import { requireAuth, requireRole, AuthRequest, Role } from '../auth';

export const usersRouter = Router();

export const ROLES: { key: Role; label: string; description: string }[] = [
  { key: 'sales', label: 'Sales', description: 'กรอกแบบสำรวจ Pre-sale และส่งใบสมัคร (own applications only).' },
  { key: 'reviewer', label: 'Board / Reviewer', description: 'ตรวจสอบ อนุมัติ จัดทำ Proposal และสรุป TOR.' },
  { key: 'admin', label: 'Admin', description: 'ดูแลระบบและใบสมัครทั้งหมด (operational).' },
  { key: 'superadmin', label: 'Super Admin', description: 'จัดการบัญชีผู้ใช้และสิทธิ์ + ทำได้ทุกอย่าง.' },
];
const ROLE_KEYS = ROLES.map((r) => r.key);

// Guard stack for account management (path-scoped so it never leaks to sibling routers).
const superGuard = [requireAuth, requireRole('superadmin')];

// Role catalog (readable by any authenticated user for labels/filters).
usersRouter.get('/roles', requireAuth, (_req, res) => res.json({ roles: ROLES }));

usersRouter.get('/users', superGuard, async (_req: AuthRequest, res: Response) => {
  const { rows } = await pool.query(
    `SELECT id, email, name, role, active, created_at FROM users ORDER BY id`
  );
  res.json({ users: rows });
});

usersRouter.post('/users', superGuard, async (req: AuthRequest, res: Response) => {
  const { email, name, role, password } = req.body || {};
  if (!email || !name || !role || !password) {
    return res.status(400).json({ error: 'email, name, role, password are required' });
  }
  if (!ROLE_KEYS.includes(role)) {
    return res.status(400).json({ error: `role must be one of ${ROLE_KEYS.join(', ')}` });
  }
  const exists = await pool.query('SELECT 1 FROM users WHERE email = $1', [email]);
  if (exists.rowCount) return res.status(409).json({ error: 'Email already exists' });

  const hash = await bcrypt.hash(password, 10);
  const { rows } = await pool.query(
    `INSERT INTO users (email, name, role, password_hash)
     VALUES ($1, $2, $3, $4) RETURNING id, email, name, role, active, created_at`,
    [email, name, role, hash]
  );
  res.status(201).json({ user: rows[0] });
});

// Guard against locking everyone out of super-admin.
async function activeSuperadminCount(): Promise<number> {
  const { rows } = await pool.query(
    `SELECT COUNT(*)::int AS n FROM users WHERE role = 'superadmin' AND active = true`
  );
  return rows[0].n;
}

usersRouter.patch('/users/:id', superGuard, async (req: AuthRequest, res: Response) => {
  const id = Number(req.params.id);
  const { name, role, active } = req.body || {};
  if (role && !ROLE_KEYS.includes(role)) {
    return res.status(400).json({ error: `role must be one of ${ROLE_KEYS.join(', ')}` });
  }

  const { rows: existing } = await pool.query('SELECT * FROM users WHERE id = $1', [id]);
  const target = existing[0];
  if (!target) return res.status(404).json({ error: 'Not found' });

  // Prevent demoting / disabling the last active superadmin.
  const wouldDropSuper =
    target.role === 'superadmin' &&
    ((role && role !== 'superadmin') || active === false);
  if (wouldDropSuper && (await activeSuperadminCount()) <= 1) {
    return res.status(400).json({ error: 'Cannot remove the last active super admin' });
  }

  const { rows } = await pool.query(
    `UPDATE users SET
        name   = COALESCE($1, name),
        role   = COALESCE($2, role),
        active = COALESCE($3, active)
     WHERE id = $4
     RETURNING id, email, name, role, active, created_at`,
    [name ?? null, role ?? null, active ?? null, id]
  );
  res.json({ user: rows[0] });
});

usersRouter.post('/users/:id/password', superGuard, async (req: AuthRequest, res: Response) => {
  const id = Number(req.params.id);
  const { password } = req.body || {};
  if (!password || String(password).length < 6) {
    return res.status(400).json({ error: 'password must be at least 6 characters' });
  }
  const hash = await bcrypt.hash(password, 10);
  const { rowCount } = await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [hash, id]);
  if (!rowCount) return res.status(404).json({ error: 'Not found' });
  res.json({ ok: true });
});

usersRouter.delete('/users/:id', superGuard, async (req: AuthRequest, res: Response) => {
  const id = Number(req.params.id);
  if (id === req.user!.id) {
    return res.status(400).json({ error: 'You cannot delete your own account' });
  }
  const { rows } = await pool.query('SELECT role, active FROM users WHERE id = $1', [id]);
  const target = rows[0];
  if (!target) return res.status(404).json({ error: 'Not found' });
  if (target.role === 'superadmin' && target.active && (await activeSuperadminCount()) <= 1) {
    return res.status(400).json({ error: 'Cannot delete the last active super admin' });
  }
  try {
    await pool.query('DELETE FROM users WHERE id = $1', [id]);
  } catch (e: any) {
    if (e.code === '23503') {
      return res.status(409).json({
        error: 'User has related records (applications/reviews). Disable the account instead.',
      });
    }
    throw e;
  }
  res.json({ ok: true });
});
