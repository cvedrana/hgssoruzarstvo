#!/usr/bin/env bash
# Testovi baze: pravila, prava pristupa i radnje iz supabase/schema.sql na običnom PostgreSQL-u.
#
#   testovi/baza.sh                 # koristi PGHOST, PGPORT, PGUSER, PGPASSWORD iz okoline
#   TEST_BAZA=druga testovi/baza.sh
#
# Baza se svaki put složi iznova. Shema se pokreće dvaput, jer se mora smjeti pokrenuti i ponovno.
set -euo pipefail
cd "$(dirname "$0")/.."

BAZA="${TEST_BAZA:-oruzarstvo_test}"
PSQL=(psql -X -q -v ON_ERROR_STOP=1)

shema() {
  # pg_net i pg_cron postoje samo na Supabaseu; ovdje ih glumi testovi/baza/supabase_sloj.sql
  sed -E '/^create extension if not exists (pg_net|pg_cron)/d' supabase/schema.sql
  # migracije koje još nisu u schema.sql (vidi supabase/migrations/README.md)
  for m in supabase/migrations/[0-9]*.sql; do
    if [ -e "$m" ]; then cat "$m"; fi
  done
}

"${PSQL[@]}" -d postgres -c "drop database if exists $BAZA" -c "create database $BAZA" >/dev/null 2>&1
"${PSQL[@]}" -d "$BAZA" -f testovi/baza/supabase_sloj.sql >/dev/null
shema | "${PSQL[@]}" -d "$BAZA" >/dev/null 2>&1 || { echo "✗ shema se ne može pokrenuti:"; shema | "${PSQL[@]}" -d "$BAZA" 2>&1 | grep -E 'ERROR' | head -5; exit 1; }
shema | "${PSQL[@]}" -d "$BAZA" >/dev/null 2>&1 || { echo "✗ shema se ne može pokrenuti drugi put:"; shema | "${PSQL[@]}" -d "$BAZA" 2>&1 | grep -E 'ERROR' | head -5; exit 1; }
echo "✓ shema se pokreće i ponovno"
"${PSQL[@]}" -d "$BAZA" -f testovi/baza/pomoc.sql -f testovi/baza/podaci.sql >/dev/null
# testovi u pregledniku trebaju samo pripremljenu bazu
if [ "${TEST_SAMO_PRIPREMA:-}" = 1 ]; then exit 0; fi

ukupno=0; palo=0
for f in testovi/baza/[0-9]*.sql; do
  if izlaz=$({ echo 'begin;'; cat "$f"; echo; echo 'rollback;'; } | "${PSQL[@]}" -d "$BAZA" 2>&1); then
    n=$(grep -c 'ok: ' <<<"$izlaz" || true)
    echo "✓ $(basename "$f"): $n"
    ukupno=$((ukupno + n))
  else
    echo "✗ $(basename "$f")"
    grep -E 'NIJE PROŠLO|ERROR' <<<"$izlaz" | sed 's/^/    /' | head -5
    palo=$((palo + 1))
  fi
done
echo "Provjera prošlo: $ukupno. Datoteka palo: $palo."
[ "$palo" -eq 0 ]
