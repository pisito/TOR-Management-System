# CLAUDE.md

Guidance for working in this repository.

## What this is

TOR-System digitizes a **Terms of Reference (TOR)** development flow for government / official
customers procuring an information system. A sales officer runs a **pre-sale requirement interview**
(a digitized questionnaire), submits an application, which is routed to a **board / stakeholder
review**, followed by a **proposal**, before the TOR is **finalized**. Every stage transition is
snapshotted as an immutable **checkpoint** that can be exported as JSON or Markdown for exchange
with other systems.

## Stack & layout

| Layer    | Tech                                             |
|----------|--------------------------------------------------|
| Frontend | Next.js 16 (App Router, TS, Tailwind), React 19  |
| Backend  | Node.js + Express + TypeScript                   |
| Database | PostgreSQL 16                                     |
| Runtime  | Docker Compose (db / backend / frontend)         |

```
backend/src/
  index.ts            # server entry: mounts routers, runs initDb
  db.ts               # pg Pool
  ddl.ts              # CREATE TABLE IF NOT EXISTS ... (self-migrating on startup)
  initDb.ts           # runs ddl + seeds demo users
  auth.ts             # JWT middleware: requireAuth, requireRole, AuthRequest
  surveySchema.ts     # digitized pre-survey questionnaire (source of truth)
  surveyTemplate.ts   # build/parse the fill-in Markdown template
  workflow.ts         # STAGES, TRANSITIONS, canTransition, stageDef
  exporters.ts        # JSON / Markdown checkpoint rendering
  routes/             # auth, applications, users, dashboard, errorReports
frontend/
  app/                # login, reports, applications/[id], applications/new,
                      # admin/users, admin/errors, forgot-password
  components/         # Header, Logo, SurveyForm, SurveyImport, StageBar, ReportError
  lib/                # api.ts (fetch client + downloads), types.ts
deploy/nginx.conf     # reverse-proxy config (documented in README)
```

## Commands

```bash
# Full stack
docker compose up -d --build
docker compose up -d --build backend      # rebuild only backend after changes

# Backend (from backend/)
npm run dev          # ts-node-dev, http://localhost:4000
npm run typecheck    # tsc --noEmit
npm run build        # tsc -> dist/

# Frontend (from frontend/)
npm run dev          # next dev
npm run typecheck    # tsc --noEmit
npm run build        # next build (standalone output)
```

Health check: `GET /health`. Demo accounts are in the README (seeded on first startup; not shown
on the login screen).

## Domain model & conventions

- **Roles** (RBAC): `sales`, `reviewer`, `admin`, `superadmin`. `superadmin` passes every
  `requireRole` gate (checked explicitly in `auth.ts` / the advance route). Sales see only their own
  applications; reviewer/admin see all.
- **Workflow**: stages and allowed transitions live in `workflow.ts`. Advancing a stage is
  role-gated (`stageDef(target).advanceRoles`) and always writes an immutable `stage_checkpoints`
  row containing a full `snapshot` (survey + reviews + proposals) built by `buildSnapshot()`.
- **Survey data** is a flat JSONB map `{ field_id: value }` on `applications.survey_data`:
  text/textarea → string, number → number, single_choice → option value string,
  multi_choice → `{ values: string[], other: string }`. The **schema in `surveySchema.ts` is the
  single source of truth** — the frontend renders the form dynamically from `/api/survey-schema`,
  and both exporters and the Markdown template derive from it. Add a field in one place and it flows
  everywhere.
- **Markdown survey template** (`surveyTemplate.ts`): round-trips via hidden HTML-comment anchors
  `<!--f:id-->` (field) and `<!--o:value-->` (option) so parsing stays reliable even if the visible
  Thai labels are edited. Answer marker is `ตอบ:`; ticks are `- [x]`; "other" uses the `__other__`
  token. Survey is editable only in the `interview` stage (locked after submission).
- **Auth**: JWT in `Authorization: Bearer` header; token + user cached in `localStorage`
  (`tor_token`, `tor_user`). The frontend `api()` helper in `lib/api.ts` attaches the header and
  throws `Error(body.error)` on non-2xx.
- **DDL is idempotent**: all tables use `CREATE TABLE IF NOT EXISTS`, so schema changes self-apply
  on backend startup — no separate migration tool. Add new tables/indexes to `ddl.ts`.
- **UI text is bilingual** (Thai primary, English in parentheses) — keep this pattern when adding
  user-facing strings.

## Gotchas

- **Express middleware scoping**: a path-less `router.use(mw)` leaks to sibling routers sharing a
  mount point. Use per-route guard arrays instead (e.g. `const adminGuard = [requireAuth,
  requireRole('admin','superadmin')]`). Passing an array as middleware breaks TS param inference, so
  annotate handlers explicitly: `async (req: AuthRequest, res: Response) => ...`.
- **CORS**: the backend honors `CORS_ORIGIN` (`.env`). Browser XHR from any non-listed origin fails.
  When previewing on an ephemeral port, either use the default 3000 or temporarily add the preview
  origin — and revert afterward.
- **Not a git repository.** There is no version-control safety net; make changes deliberately.
- **This repo is client-rendered**: nearly every page is `'use client'` and fetches via `api()`.
  There are no server components using async `cookies()`/`headers()`/`params`, so Next's
  server-side caching / async-request-API changes do not affect it.
