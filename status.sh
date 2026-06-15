#!/usr/bin/env bash
#
# Shows the status of each part of the SimulAIt environment.
#
cd "$(dirname "$0")"
RUN_DIR=".run"

check_port() {
  local name="$1" port="$2"
  if lsof -nP -iTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1; then
    printf "  \033[0;32m●\033[0m %-8s port %s (running)\n" "$name" "$port"
  else
    printf "  \033[0;31m○\033[0m %-8s port %s (stopped)\n" "$name" "$port"
  fi
}

check_container() {
  local name="$1"
  if docker ps --format '{{.Names}}' 2>/dev/null | grep -q "^$name$"; then
    printf "  \033[0;32m●\033[0m %-18s (running)\n" "$name"
  else
    printf "  \033[0;31m○\033[0m %-18s (stopped)\n" "$name"
  fi
}

echo "Services:"
check_port "Web" 3000
check_port "API" 3001

echo "Containers:"
check_container "simulait_postgres"
check_container "simulait_redis"

echo "Registered PIDs:"
for name in api web; do
  pidfile="$RUN_DIR/$name.pid"
  if [ -f "$pidfile" ] && kill -0 "$(cat "$pidfile")" 2>/dev/null; then
    echo "  $name → PID $(cat "$pidfile")"
  fi
done
