#!/usr/bin/env bash
#
# manage.sh — orchestrate the TOR-System Docker Compose stack
#             (Next.js frontend + Express backend + PostgreSQL).
#
# Usage: ./manage.sh <command> [options]
# Run "./manage.sh help" for the full menu.
#
# Portable bash 3.2+ (macOS default) — no mapfile / associative arrays.

set -euo pipefail

# ---------------------------------------------------------------------------
# Configuration (override via environment before invoking the script)
# ---------------------------------------------------------------------------
COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.yml}"
DB_SERVICE="${DB_SERVICE:-db}"
BACKEND_SERVICE="${BACKEND_SERVICE:-backend}"
FRONTEND_SERVICE="${FRONTEND_SERVICE:-frontend}"

ENV_FILE="${ENV_FILE:-.env}"
ENV_EXAMPLE="${ENV_EXAMPLE:-.env.example}"

BACKUP_DIR="./backups"
LOG_DIR="./logs"
DATA_DIR="./data/db"

# Default administrator injected by "seed" (override via env).
ADMIN_EMAIL="${ADMIN_EMAIL:-admin@tor.local}"
ADMIN_NAME="${ADMIN_NAME:-System Admin}"
ADMIN_PASSWORD="${ADMIN_PASSWORD:-admin123}"
ADMIN_ROLE="${ADMIN_ROLE:-admin}"

# Postgres connection defaults (mirrors docker-compose.yml). Overridden by .env.
POSTGRES_USER="${POSTGRES_USER:-tor}"
POSTGRES_PASSWORD="${POSTGRES_PASSWORD:-tor_pass}"
POSTGRES_DB="${POSTGRES_DB:-tor_system}"

DB_START_TIMEOUT="${DB_START_TIMEOUT:-90}"   # seconds to wait for the DB in "start"

# ---------------------------------------------------------------------------
# Colored output (auto-disabled when stdout is not a TTY)
# ---------------------------------------------------------------------------
if [ -t 1 ]; then
  C_RED="$(printf '\033[0;31m')"
  C_GREEN="$(printf '\033[0;32m')"
  C_YELLOW="$(printf '\033[0;33m')"
  C_BLUE="$(printf '\033[0;34m')"
  C_RESET="$(printf '\033[0m')"
else
  C_RED=""; C_GREEN=""; C_YELLOW=""; C_BLUE=""; C_RESET=""
fi

info()    { printf '%s[*]%s %s\n' "$C_BLUE"   "$C_RESET" "$*"; }
success() { printf '%s[✓]%s %s\n' "$C_GREEN"  "$C_RESET" "$*"; }
warn()    { printf '%s[!]%s %s\n' "$C_YELLOW" "$C_RESET" "$*" >&2; }
error()   { printf '%s[x]%s %s\n' "$C_RED"    "$C_RESET" "$*" >&2; }
die()     { error "$*"; exit 1; }

# ---------------------------------------------------------------------------
# Docker Compose command detection (supports v2 "docker compose" and v1)
# ---------------------------------------------------------------------------
COMPOSE_CMD=()
detect_compose() {
  if command -v docker >/dev/null 2>&1 && docker compose version >/dev/null 2>&1; then
    COMPOSE_CMD=(docker compose)
  elif command -v docker-compose >/dev/null 2>&1; then
    COMPOSE_CMD=(docker-compose)
  else
    die "Neither 'docker compose' nor 'docker-compose' is available. Install Docker first."
  fi
}

compose() { "${COMPOSE_CMD[@]}" -f "$COMPOSE_FILE" "$@"; }

# Run psql inside the DB container over the local unix socket (trust auth).
db_psql() {
  compose exec -T "$DB_SERVICE" \
    env PGPASSWORD="$POSTGRES_PASSWORD" \
    psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" "$@"
}

# Load key=value pairs from .env so DB credentials match the running stack.
load_env() {
  if [ -f "$ENV_FILE" ]; then
    # shellcheck disable=SC1090
    set -a; . "$ENV_FILE"; set +a
  fi
}

require_running_db() {
  if ! compose ps --status running "$DB_SERVICE" 2>/dev/null | grep -q "$DB_SERVICE"; then
    die "Database service '$DB_SERVICE' is not running. Run './manage.sh start' first."
  fi
}

confirm() {
  # confirm "prompt" -> returns 0 on yes
  local reply
  printf '%s%s%s [y/N] ' "$C_YELLOW" "$1" "$C_RESET" >&2
  read -r reply || true
  case "$reply" in
    [yY] | [yY][eE][sS]) return 0 ;;
    *) return 1 ;;
  esac
}

# ===========================================================================
# Commands
# ===========================================================================

cmd_setup() {
  info "Verifying prerequisites…"
  command -v docker >/dev/null 2>&1 || die "'docker' is not installed or not on PATH."
  detect_compose
  success "Docker + Compose detected: ${COMPOSE_CMD[*]}"

  # .env handling
  if [ -f "$ENV_FILE" ]; then
    success ".env already present — leaving it untouched."
  elif [ -f "$ENV_EXAMPLE" ]; then
    cp "$ENV_EXAMPLE" "$ENV_FILE"
    success "Generated $ENV_FILE from $ENV_EXAMPLE."
    warn "Review $ENV_FILE and set strong secrets before production use."
  else
    warn "No $ENV_EXAMPLE found — prompting for essential variables."
    local in_user in_pass in_jwt
    printf 'DB_USER [tor]: ';        read -r in_user || true
    printf 'DB_PASSWORD [tor_pass]: '; read -r in_pass || true
    printf 'JWT_SECRET (blank = random): '; read -r in_jwt || true
    in_user="${in_user:-tor}"
    in_pass="${in_pass:-tor_pass}"
    if [ -z "${in_jwt:-}" ]; then
      in_jwt="$(openssl rand -hex 32 2>/dev/null || date +%s | shasum | cut -c1-48)"
    fi
    umask 077
    cat > "$ENV_FILE" <<EOF
POSTGRES_USER=$in_user
POSTGRES_PASSWORD=$in_pass
POSTGRES_DB=tor_system
DB_PORT=5432

BACKEND_PORT=4000
JWT_SECRET=$in_jwt
CORS_ORIGIN=http://localhost:3000

FRONTEND_PORT=3000
NEXT_PUBLIC_API_URL=http://localhost:4000
EOF
    success "Wrote $ENV_FILE (permissions 600)."
  fi

  info "Creating local directories for persistent data…"
  mkdir -p "$DATA_DIR" "$BACKUP_DIR" "$LOG_DIR"
  success "Ready: $DATA_DIR, $BACKUP_DIR, $LOG_DIR"
  success "Setup complete. Next: ./manage.sh start"
}

cmd_start() {
  detect_compose; load_env
  info "Starting containers (detached)…"
  compose up -d

  info "Waiting for database '$DB_SERVICE' to accept connections (timeout ${DB_START_TIMEOUT}s)…"
  local waited=0
  until compose exec -T "$DB_SERVICE" \
          pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB" >/dev/null 2>&1; do
    if [ "$waited" -ge "$DB_START_TIMEOUT" ]; then
      error "Database did not become ready within ${DB_START_TIMEOUT}s."
      warn  "Recent database logs:"
      compose logs --tail 30 "$DB_SERVICE" >&2 || true
      exit 1
    fi
    sleep 2
    waited=$((waited + 2))
    printf '  …still waiting (%ss)\r' "$waited" >&2
  done
  printf '\n' >&2
  success "Database is accepting connections."
  success "Stack is up. Frontend: http://localhost:${FRONTEND_PORT:-3000}"
}

cmd_stop() {
  detect_compose
  info "Stopping and removing containers (volumes are PRESERVED)…"
  # NOTE: '-v' is deliberately omitted so named/bind volumes survive.
  compose down
  success "Containers stopped. Persistent data left intact."
}

cmd_rebuild() {
  detect_compose; load_env
  # Optional single service to rebuild (e.g. "./manage.sh rebuild backend").
  local service="${1:-}"
  if [ -n "$service" ]; then
    info "Rebuilding image(s) and recreating service '$service'…"
    compose up -d --build "$service"
  else
    info "Rebuilding all images and recreating the stack (data volumes PRESERVED)…"
    compose up -d --build
  fi
  success "Rebuild complete."
}

cmd_reset() {
  detect_compose; load_env
  warn "This will STOP the stack and DELETE all database data:"
  warn "  • the 'db_data' compose volume holding PostgreSQL data (down -v)"
  warn "  • any stale ./data/db scratch directory, if present"
  confirm "Proceed with destructive reset?" || { info "Aborted."; exit 0; }

  info "Tearing down containers and removing volumes…"
  compose down -v --remove-orphans

  # docker-compose.yml stores PostgreSQL in the named volume 'db_data' (removed
  # by 'down -v' above). ./data/db is not mounted, but clear it in case an older
  # setup left data there.
  if [ -d "$DATA_DIR" ]; then
    info "Clearing stale scratch directory '$DATA_DIR'…"
    rm -rf "${DATA_DIR:?}"/* 2>/dev/null || true
  fi
  success "Volumes reset — database is now empty."

  info "Rebuilding images and starting a fresh stack…"
  compose up -d --build
  success "Fresh stack is up. Run './manage.sh seed' to create the default admin."
}

cmd_logs() {
  detect_compose
  local export_flag="${1:-}"
  if [ "$export_flag" = "--export" ]; then
    mkdir -p "$LOG_DIR"
    local out="$LOG_DIR/logs_$(date +%Y%m%d_%H%M%S).log"
    info "Dumping current log buffer to $out…"
    compose logs --no-color --timestamps > "$out"
    success "Logs exported: $out"
  else
    info "Streaming combined logs with timestamps (Ctrl-C to stop)…"
    compose logs --follow --timestamps
  fi
}

cmd_backup() {
  detect_compose; load_env; require_running_db
  mkdir -p "$BACKUP_DIR"
  local out="$BACKUP_DIR/${POSTGRES_DB}_$(date +%Y%m%d_%H%M%S).sql.gz"
  info "Dumping database '$POSTGRES_DB' via pg_dump → gzip…"
  # Stream the dump out of the container and compress on the host.
  if compose exec -T "$DB_SERVICE" \
        env PGPASSWORD="$POSTGRES_PASSWORD" \
        pg_dump --no-owner --no-privileges -U "$POSTGRES_USER" -d "$POSTGRES_DB" \
      | gzip -9 > "$out"; then
    success "Backup written: $out ($(du -h "$out" | cut -f1))"
  else
    rm -f "$out"
    die "Backup failed — no file written."
  fi
}

cmd_rollback() {
  detect_compose; load_env; require_running_db

  # Collect available backups, newest first.
  local backups=()
  local line
  while IFS= read -r line; do
    backups+=("$line")
  done < <(ls -1t "$BACKUP_DIR"/*.sql.gz 2>/dev/null || true)

  if [ "${#backups[@]}" -eq 0 ]; then
    die "No backups found in $BACKUP_DIR (expected *.sql.gz). Run './manage.sh backup' first."
  fi

  info "Available backups:"
  local i=1
  for line in "${backups[@]}"; do
    printf '  %s%2d)%s %s\n' "$C_GREEN" "$i" "$C_RESET" "$line"
    i=$((i + 1))
  done

  local choice
  printf 'Select a backup to restore [1-%s]: ' "${#backups[@]}"
  read -r choice || true
  case "$choice" in
    ''|*[!0-9]*) die "Invalid selection." ;;
  esac
  if [ "$choice" -lt 1 ] || [ "$choice" -gt "${#backups[@]}" ]; then
    die "Selection out of range."
  fi
  local selected="${backups[$((choice - 1))]}"

  warn "This will DROP and RESTORE schema 'public' in database '$POSTGRES_DB'."
  warn "Selected backup: $selected"
  confirm "Proceed with destructive restore?" || { info "Aborted."; exit 0; }

  info "Stopping frontend + backend to halt active writes…"
  compose stop "$FRONTEND_SERVICE" "$BACKEND_SERVICE" || true

  info "Recreating empty schema…"
  db_psql -c "DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;"

  info "Restoring from $selected…"
  if gunzip -c "$selected" \
      | compose exec -T "$DB_SERVICE" \
          env PGPASSWORD="$POSTGRES_PASSWORD" \
          psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" >/dev/null; then
    success "Database restored."
  else
    error "Restore failed. Bringing services back up so you can investigate."
    compose start "$BACKEND_SERVICE" "$FRONTEND_SERVICE" || true
    exit 1
  fi

  info "Restarting backend + frontend…"
  compose start "$BACKEND_SERVICE" "$FRONTEND_SERVICE"
  success "Rollback complete."
}

cmd_seed() {
  detect_compose; load_env; require_running_db

  info "Seeding default administrator '$ADMIN_EMAIL' (idempotent)…"

  # Hash the password with the backend image's bcryptjs (exec if up, else one-off run).
  local hash=""
  if compose ps --status running "$BACKEND_SERVICE" 2>/dev/null | grep -q "$BACKEND_SERVICE"; then
    hash="$(compose exec -T -e PW="$ADMIN_PASSWORD" "$BACKEND_SERVICE" \
             node -e 'process.stdout.write(require("bcryptjs").hashSync(process.env.PW,10))')"
  else
    warn "Backend not running — using a one-off container to hash the password."
    hash="$(compose run --rm -T -e PW="$ADMIN_PASSWORD" "$BACKEND_SERVICE" \
             node -e 'process.stdout.write(require("bcryptjs").hashSync(process.env.PW,10))')"
  fi
  [ -n "$hash" ] || die "Failed to generate password hash."

  # ON CONFLICT keeps this safe to run repeatedly; RETURNING tells us if a row was inserted.
  local result
  result="$(db_psql -qtA <<SQL
INSERT INTO users (email, password_hash, name, role)
VALUES ('$ADMIN_EMAIL', '$hash', '$ADMIN_NAME', '$ADMIN_ROLE')
ON CONFLICT (email) DO NOTHING
RETURNING id;
SQL
)"

  if [ -n "$result" ]; then
    success "Admin created (id=$result): $ADMIN_EMAIL / role=$ADMIN_ROLE"
  else
    warn "Admin '$ADMIN_EMAIL' already exists — no duplicate inserted."
  fi
}

usage() {
  cat <<EOF
${C_BLUE}manage.sh${C_RESET} — TOR-System Docker Compose orchestrator

${C_GREEN}Usage:${C_RESET} ./manage.sh <command> [options]

${C_GREEN}Commands:${C_RESET}
  setup              Check Docker/Compose, create .env (from template or prompt),
                     and make ./data/db, ./backups, ./logs directories.
  start              Bring the stack up (-d) and wait until the DB accepts
                     connections before returning.
  stop               Stop & remove containers, PRESERVING data volumes.
  rebuild [service]  Rebuild image(s) and recreate the stack (or one service),
                     keeping data volumes. Use after code/Dockerfile changes.
  reset              DESTRUCTIVE: stop the stack, remove volumes + ./data/db,
                     then rebuild and start a fresh, empty stack (confirms first).
  logs [--export]    Stream combined logs with timestamps. With --export, dump
                     the current buffer to ./logs/logs_<timestamp>.log.
  backup             pg_dump the database to ./backups/<db>_<timestamp>.sql.gz.
  rollback           Pick a backup, drop & restore the schema (frontend/backend
                     stopped during restore, then restarted).
  seed               Insert a default admin account (idempotent, ON CONFLICT).
  help               Show this menu.

${C_GREEN}Key env overrides:${C_RESET}
  COMPOSE_FILE, DB_SERVICE, BACKEND_SERVICE, FRONTEND_SERVICE,
  ADMIN_EMAIL, ADMIN_PASSWORD, DB_START_TIMEOUT
EOF
}

# ===========================================================================
# Dispatch
# ===========================================================================
main() {
  local cmd="${1:-}"
  [ "$#" -gt 0 ] && shift || true
  case "$cmd" in
    setup)    cmd_setup "$@" ;;
    start)    cmd_start "$@" ;;
    stop)     cmd_stop "$@" ;;
    rebuild)  cmd_rebuild "$@" ;;
    reset)    cmd_reset "$@" ;;
    logs)     cmd_logs "$@" ;;
    backup)   cmd_backup "$@" ;;
    rollback) cmd_rollback "$@" ;;
    seed)     cmd_seed "$@" ;;
    help|-h|--help) usage ;;
    '')       error "No command provided."; usage; exit 1 ;;
    *)        error "Unknown command: '$cmd'"; usage; exit 1 ;;
  esac
}

main "$@"
