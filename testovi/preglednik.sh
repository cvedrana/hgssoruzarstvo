#!/usr/bin/env bash
# Testovi u pregledniku: prava aplikacija, PostgREST nad testnom bazom, Playwright.
#
#   testovi/preglednik.sh                  # svi testovi
#   testovi/preglednik.sh -g "zadužnica"   # samo oni s tim u nazivu (argumenti idu Playwrightu)
#   testovi/preglednik.sh --lokalno        # samo pokreni aplikaciju s probnim podacima, za ručno isprobavanje
#
# Treba: PostgreSQL (PGHOST, PGPORT, PGUSER, PGPASSWORD), postgrest u PATH-u, Node 20+ i npm ci.
set -euo pipefail
cd "$(dirname "$0")/.."

# Testovi računaju datume kao u stanici (i na GitHubovom stroju, koji je inače u UTC-u).
export TZ=Europe/Zagreb
export TEST_BAZA="${TEST_BAZA:-oruzarstvo_e2e}"
export TEST_PORT="${TEST_PORT:-4173}"
export TEST_JWT_TAJNA="${TEST_JWT_TAJNA:-testna-tajna-za-jwt-najmanje-32-znaka}"
PGRST_PORT="${TEST_POSTGREST_PORT:-3011}"
export TEST_POSTGREST="http://127.0.0.1:$PGRST_PORT"

TEST_SAMO_PRIPREMA=1 testovi/baza.sh >/dev/null

RADNA="$(mktemp -d)"
cleanup() { kill "${PID_PGRST:-}" "${PID_POSL:-}" 2>/dev/null || true; rm -rf "$RADNA"; }
trap cleanup EXIT

cat > "$RADNA/postgrest.conf" <<EOF
db-uri = "postgres://authenticator:testovi@${PGHOST:-localhost}:${PGPORT:-5432}/$TEST_BAZA"
db-schemas = "public,t"
db-anon-role = "anon"
jwt-secret = "$TEST_JWT_TAJNA"
server-host = "127.0.0.1"
server-port = $PGRST_PORT
db-pool = 5
EOF
postgrest "$RADNA/postgrest.conf" > "$RADNA/postgrest.log" 2>&1 & PID_PGRST=$!
node testovi/preglednik/posluzitelj.mjs > "$RADNA/posluzitelj.log" 2>&1 & PID_POSL=$!

for _ in $(seq 1 50); do
  if curl -sf "$TEST_POSTGREST/" >/dev/null && curl -sf "http://127.0.0.1:$TEST_PORT/" >/dev/null; then break; fi
  sleep 0.2
done
curl -sf "$TEST_POSTGREST/" >/dev/null || { echo "PostgREST se nije pokrenuo:"; cat "$RADNA/postgrest.log"; exit 1; }

if [ "${1:-}" = "--lokalno" ]; then
  echo "Aplikacija: http://127.0.0.1:$TEST_PORT  (oruzar@test.hr, procelnik@test.hr, clan@test.hr; lozinka: lozinka-za-testove)"
  echo "Ctrl+C za kraj."
  wait "$PID_POSL"
  exit 0
fi

npx playwright test --config testovi/preglednik/playwright.config.mjs "$@" || { echo "--- poslužitelj:"; tail -20 "$RADNA/posluzitelj.log"; exit 1; }
