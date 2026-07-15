// Database schema, kept as a bundled string so it ships in the compiled dist/.
export const DDL = `
CREATE TABLE IF NOT EXISTS users (
  id          SERIAL PRIMARY KEY,
  email       TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name        TEXT NOT NULL,
  role        TEXT NOT NULL CHECK (role IN ('sales', 'reviewer', 'admin', 'superadmin')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS applications (
  id            SERIAL PRIMARY KEY,
  project_name  TEXT NOT NULL,
  customer_org  TEXT NOT NULL,
  current_stage TEXT NOT NULL DEFAULT 'interview',
  status        TEXT NOT NULL DEFAULT 'active',
  survey_data   JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by    INTEGER NOT NULL REFERENCES users(id),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS stage_checkpoints (
  id             SERIAL PRIMARY KEY,
  application_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  stage          TEXT NOT NULL,
  action         TEXT NOT NULL,
  note           TEXT,
  snapshot       JSONB NOT NULL,
  actor_id       INTEGER REFERENCES users(id),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS reviews (
  id             SERIAL PRIMARY KEY,
  application_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  reviewer_id    INTEGER NOT NULL REFERENCES users(id),
  decision       TEXT NOT NULL CHECK (decision IN ('approve', 'reject', 'request_changes')),
  comments       TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS proposals (
  id               SERIAL PRIMARY KEY,
  application_id   INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  summary          TEXT,
  estimated_budget NUMERIC,
  timeline_days    INTEGER,
  content          JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by       INTEGER REFERENCES users(id),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS error_reports (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER REFERENCES users(id) ON DELETE SET NULL,
  email       TEXT,
  message     TEXT NOT NULL,
  page        TEXT,
  user_agent  TEXT,
  resolved    BOOLEAN NOT NULL DEFAULT false,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_checkpoints_app ON stage_checkpoints(application_id);
CREATE INDEX IF NOT EXISTS idx_reviews_app ON reviews(application_id);
CREATE INDEX IF NOT EXISTS idx_proposals_app ON proposals(application_id);
CREATE INDEX IF NOT EXISTS idx_error_reports_resolved ON error_reports(resolved, created_at DESC);
`;
