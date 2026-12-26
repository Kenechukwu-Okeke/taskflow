#!/bin/bash
# API tests against a built server and a real PostgreSQL.
# Needs: DATABASE_URL and JWT_SECRET set, migrations applied, `npm run build:server`, curl, jq.
# STOP_DB (optional): command that stops the database, to test outage behaviour.
set -u
export PORT=${PORT:-5055}
B=http://127.0.0.1:$PORT
failed=0

node server/dist/index.js > /tmp/api-test-server.log 2>&1 &
server=$!
trap 'kill $server 2>/dev/null' EXIT
for _ in $(seq 1 30); do curl -sf "$B/health" >/dev/null && break; sleep 0.5; done

json() { curl -s -H 'Content-Type: application/json' "$@"; }
code() { curl -s -o /dev/null -w '%{http_code}' -H 'Content-Type: application/json' "$@"; }
check() {
  if [ "$2" = "$3" ]; then echo "PASS $1 ($3)"; else echo "FAIL $1: expected $2, got $3"; failed=1; fi
}
register() {
  json -d "{\"name\":\"$1\",\"email\":\"$1-$$-$RANDOM@example.com\",\"password\":\"secret123\"}" "$B/api/auth/register" | jq -r .token
}

A="Authorization: Bearer $(register alice)"
M="Authorization: Bearer $(register mallory)"
L1=$(json -H "$A" -d '{"title":"one","order":0}' "$B/api/lists" | jq -r .id)
L2=$(json -H "$A" -d '{"title":"two","order":1}' "$B/api/lists" | jq -r .id)
ML=$(json -H "$M" -d '{"title":"mine","order":0}' "$B/api/lists" | jq -r .id)
T=$(json -H "$A" -d '{"title":"task","order":0,"priority":"high"}' "$B/api/lists/$L1/tasks" | jq -r .id)

check "health" 200 "$(code "$B/health")"
check "database health" 200 "$(code "$B/health/db")"
check "complete task" true "$(json -X PATCH -H "$A" -d '{"completed":true}' "$B/api/tasks/$T" | jq -r .completed)"
check "partial update keeps priority" high "$(json -X PATCH -H "$A" -d '{"order":0}' "$B/api/tasks/$T" | jq -r .priority)"
check "move to own list" "$L2" "$(json -X PATCH -H "$A" -d "{\"listId\":\"$L2\",\"order\":0}" "$B/api/tasks/$T" | jq -r .listId)"
check "move to another user's list" 404 "$(code -X PATCH -H "$A" -d "{\"listId\":\"$ML\"}" "$B/api/tasks/$T")"
check "unknown field ignored" "$T" "$(json -X PATCH -H "$A" -d '{"id":"hijack"}' "$B/api/tasks/$T" | jq -r .id)"
check "bad type rejected" 400 "$(code -X PATCH -H "$A" -d '{"order":"x"}' "$B/api/tasks/$T")"
check "another user's task" 404 "$(code -X PATCH -H "$M" -d '{"title":"x"}' "$B/api/tasks/$T")"

if [ -n "${STOP_DB:-}" ]; then
  $STOP_DB >/dev/null
  check "health with database down" 200 "$(code "$B/health")"
  check "database health with database down" 503 "$(code "$B/health/db")"
  check "login with database down" 503 "$(code -d '{"email":"a@example.com","password":"x"}' "$B/api/auth/login")"
  check "lists with database down" 503 "$(code -H "$A" "$B/api/lists")"
  check "bad input is still 400" 400 "$(code -d '{"email":"nope"}' "$B/api/auth/login")"
fi

exit $failed
