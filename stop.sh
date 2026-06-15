#!/usr/bin/env bash
#
# Stops the full SimulAIt environment: shuts down API/Web and tears down containers.
# Use --volumes (or -v) to also delete Postgres/Redis data volumes.
#
set -euo pipefail
cd "$(dirname "$0")"

RUN_DIR=".run"

log() { printf "\033[0;36m▸ %s\033[0m\n" "$1"; }
ok()  { printf "\033[0;32m✓ %s\033[0m\n" "$1"; }

# Kills a process and its entire child tree (nest/next spawn subprocesses).
kill_tree() {
  local pid="$1"
  for child in $(pgrep -P "$pid" 2>/dev/null || true); do
    kill_tree "$child"
  done
  kill "$pid" 2>/dev/null || true
}

stop_proc() {
  local name="$1"
  local pidfile="$RUN_DIR/$name.pid"
  if [ -f "$pidfile" ]; then
    local pid; pid="$(cat "$pidfile")"
    if kill -0 "$pid" 2>/dev/null; then
      kill_tree "$pid"
      ok "$name stopped (PID $pid)"
    fi
    rm -f "$pidfile"
  fi
}

log "Stopping API and Web..."
stop_proc api
stop_proc web

# Safety net: free the ports in case any orphan processes remain.
for port in 3000 3001; do
  pids=$(lsof -nP -tiTCP:"$port" -sTCP:LISTEN 2>/dev/null || true)
  if [ -n "$pids" ]; then
    echo "$pids" | xargs kill 2>/dev/null || true
    ok "Port $port freed"
  fi
done

# --- Containers ---------------------------------------------------------------
if [ "${1:-}" = "--volumes" ] || [ "${1:-}" = "-v" ]; then
  log "Stopping containers AND deleting volumes (data will be lost)..."
  docker compose down -v
else
  log "Stopping containers (data preserved in volumes)..."
  docker compose down
fi

ok "SimulAIt environment stopped."
