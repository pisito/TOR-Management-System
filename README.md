# TOR-System

A web application that guides a **Terms of Reference (TOR)** development flow with government / official
customers who want to procure an information system. It digitizes the **pre-sale requirement interview**
(based on the uploaded `Pre-survey-form-for-pui.md`), lets a sales officer submit a customer application,
routes it to a **board / stakeholder review**, and follows up with a **proposal** — before a TOR is finalized.

Every stage transition is snapshotted as a **checkpoint** that can be **downloaded as JSON or Markdown**,
so the state at any stage can be exchanged with other information systems.

## Flow

```
Interview → Submitted → Under Review → Proposal → Finalized
(sales)     (sales)      (board)        (board)     (board)
                             └────────→ Rejected
```

- **Sales** fills the pre-survey questionnaire during the interview, then submits the application.
- **Board / Reviewer** reviews, records decisions, drafts proposals, and finalizes (or rejects) the TOR.
- **Admin** can do everything.

## Stack

| Layer     | Technology                          |
|-----------|-------------------------------------|
| Frontend  | Next.js 16 (App Router, TS, Tailwind), React 19 |
| Backend   | Node.js + Express + TypeScript      |
| Database  | PostgreSQL 16                       |
| Runtime   | Docker Compose (3 services)         |

## Quick start (Docker)

```bash
cp .env.example .env         # adjust secrets for production
docker compose up -d --build
```

- Frontend: http://localhost:3000
- Backend API: http://localhost:4000 (health check: `/health`)
- Postgres: localhost:5432

The database schema and demo users are created automatically on first backend startup.

### Demo accounts

These credentials are seeded on first startup. They are **no longer displayed on the login
screen** — use this table to sign in.

| Role            | Email                | Password  |
|-----------------|----------------------|-----------|
| Sales           | sales@tor.local      | sales123  |
| Board/Reviewer  | board@tor.local      | board123  |
| Admin           | admin@tor.local      | admin123  |
| Super Admin     | superadmin@tor.local | super123  |

> Change these before any real deployment (see `backend/src/initDb.ts` and set a strong `JWT_SECRET`).

**Forgot a password?** There is no automated reset email — a **Super Admin** resets passwords from
the **Users** screen (`/admin/users`). The login page links to `/forgot-password` explaining this.

**Reporting errors** — a "Report an error" link on the login page (and available while signed in)
lets anyone file an issue. Admins and super admins review them at `/admin/errors`.

## Local development (without Docker)

```bash
# 1. Postgres must be running and DATABASE_URL set
cd backend && npm install && npm run dev      # http://localhost:4000
cd frontend && npm install && npm run dev     # http://localhost:3000
```

## Operations (`manage.sh`)

`manage.sh` is a Bash wrapper around Docker Compose that handles day-two operations —
setup, lifecycle, backups, restore and seeding — so you don't run raw `docker compose` and
`pg_dump` commands by hand. It auto-detects `docker compose` vs `docker-compose`, reads
credentials from `.env`, and uses strict error handling with colored output.

```bash
chmod +x manage.sh        # first time only
./manage.sh help          # full menu
```

| Command             | What it does                                                                 |
|---------------------|------------------------------------------------------------------------------|
| `setup`             | Checks Docker/Compose, creates `.env` (from `.env.example` or by prompting), and makes `./data/db`, `./backups`, `./logs`. |
| `start`             | `docker compose up -d`, then waits until Postgres accepts connections before returning (so the app doesn't race the DB). |
| `stop`              | Stops & removes containers **preserving data volumes** (no `-v`).            |
| `logs [--export]`   | Streams combined logs with timestamps; `--export` dumps the buffer to `./logs/logs_<timestamp>.log`. |
| `backup`            | `pg_dump` the database to `./backups/<db>_<timestamp>.sql.gz` (gzipped).      |
| `rollback`          | Lists backups, prompts for one, stops frontend+backend, drops & restores the schema, then restarts. |
| `seed`              | Inserts a default admin account — idempotent via `ON CONFLICT (email) DO NOTHING`. |

```bash
# Typical first run
./manage.sh setup
./manage.sh start
./manage.sh seed                     # default admin@tor.local / admin123

# Backups & restore
./manage.sh backup
./manage.sh rollback                 # interactive picker

# Custom admin (override via env)
ADMIN_EMAIL=ops@acme.com ADMIN_PASSWORD='strong-pw' ./manage.sh seed
```

**Env overrides:** `COMPOSE_FILE`, `DB_SERVICE`, `BACKEND_SERVICE`, `FRONTEND_SERVICE`,
`ADMIN_EMAIL`, `ADMIN_NAME`, `ADMIN_PASSWORD`, `ADMIN_ROLE`, `DB_START_TIMEOUT`.

> `docker-compose.skeleton.yml` is a minimal reference showing how the service names
> (`db` / `backend` / `frontend`) line up with the script. The live `docker-compose.yml`
> already matches, so you normally run against it directly.

## Reverse proxy (nginx)

For production you typically expose a **single** public port and let nginx route to the
frontend and backend. A ready-to-edit config lives at [`deploy/nginx.conf`](deploy/nginx.conf):

- `/api/*` and `/health` → Express backend (`4000`)
- everything else → Next.js frontend (`3000`)

**Setup (host-installed nginx):**

```bash
# 1. Start the app (publishes 3000 + 4000 on the host)
docker compose up -d --build

# 2. Install the site config (edit server_name / TLS first)
sudo cp deploy/nginx.conf /etc/nginx/sites-available/tor-system
sudo ln -s /etc/nginx/sites-available/tor-system /etc/nginx/sites-enabled/tor-system
sudo nginx -t && sudo systemctl reload nginx
```

Because the browser now talks to the app on one origin, point the frontend at that origin
and match CORS to it, then rebuild the frontend:

```dotenv
# .env
NEXT_PUBLIC_API_URL=https://tor.example.com   # public URL; browser calls <origin>/api/*
CORS_ORIGIN=https://tor.example.com
```

> Running nginx **inside** docker compose instead? Use the commented service-name upstreams
> (`frontend:3000` / `backend:4000`) at the top of `deploy/nginx.conf`. TLS notes are included
> at the bottom of that file.

## Prefill the survey from a file (offline)

A sales officer can complete the questionnaire offline and import it, instead of typing every
answer into the web form during the interview:

1. On an application in the **interview** stage, click **⬇ Template** to download a fill-in
   Markdown file (`tor-survey-template.md`).
2. Fill it in any text editor — type free-text answers after `ตอบ:`, and tick choices by changing
   `- [ ]` to `- [x]`. The `<!-- ... -->` anchors are the system's field codes; leave them intact.
3. Click **⬆ Import .md** and pick the file. Answers prefill the form and any warnings are shown;
   review them, then press **Save survey**.

Parsing anchors on the hidden `<!--f:id-->` / `<!--o:value-->` comments rather than the visible
Thai labels, so the import stays reliable even if a label is edited. The template is generated from
the same `surveySchema`, so it always matches the live questionnaire.

## Checkpoint export (interchange format)

Each application can be exported at its live state or from any historical checkpoint:

- **JSON** — a portable envelope (`format: "tor-system.checkpoint"`) that embeds the full survey schema
  plus answers, reviews and proposals, so a receiving system can interpret it standalone.
- **Markdown** — a human-readable rendering of the same snapshot.

Endpoints (auth required):

```
GET /api/applications/:id/export?format=json
GET /api/applications/:id/export?format=md
GET /api/applications/:id/export?format=json&checkpoint=<checkpointId>
```

In the UI, use the **⬇ JSON / ⬇ Markdown** buttons on an application, or the per-checkpoint
JSON/MD links in the "Stage Checkpoints" panel.

## API overview

| Method | Path                                | Role            | Purpose                          |
|--------|-------------------------------------|-----------------|----------------------------------|
| POST   | `/api/auth/login`                   | public          | Get JWT                          |
| GET    | `/api/survey-schema`                | public          | Questionnaire + workflow defs    |
| GET    | `/api/survey-template`              | public          | Download fill-in .md template    |
| POST   | `/api/survey-template/parse`        | sales/admin     | Parse filled template → answers  |
| GET    | `/api/applications`                 | any             | List (sales sees own)            |
| POST   | `/api/applications`                 | sales/admin     | Create application               |
| GET    | `/api/applications/:id`             | any             | Detail + checkpoints             |
| PUT    | `/api/applications/:id/survey`      | sales/admin     | Save survey answers              |
| POST   | `/api/applications/:id/advance`     | role-gated      | Transition stage (+ checkpoint)  |
| POST   | `/api/applications/:id/reviews`     | reviewer/admin  | Add board review                 |
| POST   | `/api/applications/:id/proposals`   | reviewer/admin  | Add proposal                     |
| GET    | `/api/applications/:id/export`      | any             | Download JSON / MD               |
| POST   | `/api/error-reports`                | public          | Submit an error report           |
| GET    | `/api/error-reports`                | admin/superadmin| List error reports               |
| PATCH  | `/api/error-reports/:id`            | admin/superadmin| Mark report resolved             |

## Project layout

```
TOR-System/
├── docker-compose.yml
├── docker-compose.skeleton.yml  # service-name reference for manage.sh
├── manage.sh                 # ops wrapper: setup/start/stop/logs/backup/rollback/seed
├── CLAUDE.md                 # repo guide for AI-assisted work
├── .env.example
├── deploy/
│   └── nginx.conf            # reverse-proxy config
├── backend/
│   └── src/
│       ├── index.ts          # server entry
│       ├── surveySchema.ts    # digitized pre-survey questionnaire
│       ├── surveyTemplate.ts  # fill-in .md template build + parse
│       ├── workflow.ts        # stages & allowed transitions
│       ├── exporters.ts       # JSON / Markdown checkpoint export
│       ├── initDb.ts, ddl.ts  # schema + seed
│       └── routes/
└── frontend/
    ├── app/                   # login, dashboard, application detail
    ├── components/            # SurveyForm, StageBar, Header
    └── lib/                   # api client, types
```

## Extending the questionnaire

Edit `backend/src/surveySchema.ts`. The frontend renders the form dynamically from the schema
served by `/api/survey-schema`, and the Markdown/JSON exporters use the same definition — so adding a
field in one place flows through the whole system.
