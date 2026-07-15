import bcrypt from 'bcryptjs';
import { pool } from './db';
import { DDL } from './ddl';

const SEED_USERS = [
  { email: 'sales@tor.local', name: 'Sales Officer', role: 'sales', password: 'sales123' },
  { email: 'board@tor.local', name: 'Board Reviewer', role: 'reviewer', password: 'board123' },
  { email: 'admin@tor.local', name: 'System Admin', role: 'admin', password: 'admin123' },
];

const SUPERADMIN = {
  email: 'superadmin@tor.local',
  name: 'Super Admin',
  role: 'superadmin',
  password: 'super123',
};

// Idempotent migrations for databases created before a column/constraint existed.
async function migrate() {
  await pool.query('ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check');
  await pool.query(
    `ALTER TABLE users ADD CONSTRAINT users_role_check
       CHECK (role IN ('sales', 'reviewer', 'admin', 'superadmin'))`
  );
  await pool.query('ALTER TABLE users ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT true');
}

export async function initDb() {
  await pool.query(DDL);
  await migrate();

  const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM users');
  if (rows[0].n === 0) {
    for (const u of SEED_USERS) {
      const hash = await bcrypt.hash(u.password, 10);
      await pool.query(
        'INSERT INTO users (email, password_hash, name, role) VALUES ($1, $2, $3, $4)',
        [u.email, hash, u.name, u.role]
      );
    }
    console.log('[initDb] Seeded default users (sales/board/admin @tor.local).');
  }

  // Ensure a superadmin always exists (also for pre-existing databases).
  const superHash = await bcrypt.hash(SUPERADMIN.password, 10);
  await pool.query(
    `INSERT INTO users (email, password_hash, name, role)
       VALUES ($1, $2, $3, $4)
     ON CONFLICT (email) DO NOTHING`,
    [SUPERADMIN.email, superHash, SUPERADMIN.name, SUPERADMIN.role]
  );

  console.log('[initDb] Schema ready.');
}
