#!/usr/bin/env bash
#
# Starts the full SimulAIt environment: Docker (Postgres + Redis), Prisma, API, and Web.
# Idempotent — safe to run multiple times; skips anything already running.
#
set -euo pipefail
cd "$(dirname "$0")"

RUN_DIR=".run"
mkdir -p "$RUN_DIR"

log() { printf "\033[0;36m▸ %s\033[0m\n" "$1"; }
ok()  { printf "\033[0;32m✓ %s\033[0m\n" "$1"; }
err() { printf "\033[0;31m✗ %s\033[0m\n" "$1" >&2; }

# --- 1. Environment variables -------------------------------------------------
[ -f .env ]          || { cp .env.example .env;          ok "Created .env"; }
[ -f apps/api/.env ] || { cp .env.example apps/api/.env; ok "Created apps/api/.env"; }

# --- 2. Dependencies ----------------------------------------------------------
if [ ! -d node_modules ]; then
  log "Installing dependencies (npm install)..."
  npm install
fi

# --- 3. Infrastructure (Postgres + Redis) ------------------------------------
log "Starting Postgres + Redis (docker compose)..."
docker compose up -d

log "Waiting for Postgres to be ready..."
for i in $(seq 1 30); do
  if docker exec simulait_postgres pg_isready -U simulait >/dev/null 2>&1; then
    ok "Postgres ready"; break
  fi
  sleep 1
  if [ "$i" -eq 30 ]; then err "Postgres did not respond in time"; exit 1; fi
done

# --- 4. Shared package --------------------------------------------------------
log "Building @simulait/shared..."
npm run build:shared >/dev/null
ok "shared built"

# --- 5. Prisma ----------------------------------------------------------------
log "Prisma generate + migrate deploy..."
( cd apps/api && npx prisma generate >/dev/null && npx prisma migrate deploy >/dev/null )
ok "Database migrated"

# Optional RAG support: ensures the embeddings column/index exists (pgvector)
docker exec -i simulait_postgres psql -U simulait -d simulait \
  < apps/api/prisma/migrations/manual_pgvector.sql >/dev/null 2>&1 \
  && ok "pgvector ready (RAG)" || true

# --- 6. API + Web processes ---------------------------------------------------
start_proc() {
  local name="$1"; shift
  local pidfile="$RUN_DIR/$name.pid"
  if [ -f "$pidfile" ] && kill -0 "$(cat "$pidfile")" 2>/dev/null; then
    ok "$name already running (PID $(cat "$pidfile"))"
    return
  fi
  "$@" >"$RUN_DIR/$name.log" 2>&1 &
  echo $! > "$pidfile"
  ok "$name started (PID $!) → $RUN_DIR/$name.log"
}

start_proc api npm run dev -w @simulait/api
start_proc web npm run dev -w @simulait/web

# --- 7. Wait for services to respond -----------------------------------------
log "Waiting for services to respond..."
for i in $(seq 1 40); do
  api_up=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:3001/api/v1/auth/me 2>/dev/null || echo 000)
  web_up=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/login 2>/dev/null || echo 000)
  # API returns 401 (no token) when running; web returns 200
  if [ "$api_up" != "000" ] && [ "$web_up" = "200" ]; then break; fi
  sleep 1
done

echo
ok "SimulAIt environment is up!"
echo "   Web:  http://localhost:3000"
echo "   API:  http://localhost:3001/api/v1"
echo "   Logs: $RUN_DIR/api.log  |  $RUN_DIR/web.log"
echo "   Stop with: ./stop.sh"

if grep -q "GROK_API_KEY=your-api-key-here" apps/api/.env 2>/dev/null; then
  echo
  err "Warning: GROK_API_KEY is still a placeholder — exam generation will fail."
  echo "   Get a key at https://console.x.ai, set it in apps/api/.env"
  echo "   then run ./stop.sh && ./start.sh"
fi
