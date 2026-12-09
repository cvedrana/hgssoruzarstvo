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
}

"${PSQL[@]}" -d postgres -c "drop database if exists $BAZA" -c "create database $BAZA" >/dev/null 2>&1
"${PSQL[@]}" -d "$BAZA" -f testovi/baza/supabase_sloj.sql >/dev/null
shema | "${PSQL[@]}" -d "$BAZA" >/dev/null 2>&1 || { echo "✗ shema se ne može pokrenuti:"; shema | "${PSQL[@]}" -d "$BAZA" 2>&1 | grep -E 'ERROR' | head -5; exit 1; }
# Prava nakon PRVOG pokretanja: funkcija stvorena iza "revoke execute" ostala bi dostupna svima (anon, public).
anon_fn=$("${PSQL[@]}" -d "$BAZA" -tAc "select string_agg(p.proname, ', ') from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute')")
if [ -n "$anon_fn" ]; then echo "✗ funkcije koje anonimni mogu pozvati nakon prvog pokretanja: $anon_fn"; exit 1; fi
# Funkcije koje se pri svakom pokretanju brišu i stvaraju iznova do skupnog "revoke" na kraju imaju zadana prava (i anon).
funkcije() { "${PSQL[@]}" -d "$BAZA" -tAc "select p.oid || ' ' || p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'" | sort; }
prije=$(funkcije)
shema | "${PSQL[@]}" -d "$BAZA" >/dev/null 2>&1 || { echo "✗ shema se ne može pokrenuti drugi put:"; shema | "${PSQL[@]}" -d "$BAZA" 2>&1 | grep -E 'ERROR' | head -5; exit 1; }
poslije=$(funkcije)
if [ -z "$prije" ] || [ -z "$poslije" ]; then echo "✗ popis funkcija nije pročitan"; exit 1; fi
nove=$(comm -13 <(echo "$prije") <(echo "$poslije") | cut -d' ' -f2- | paste -sd, -)
if [ -n "$nove" ]; then echo "✗ funkcije koje se pri ponovnom pokretanju sheme brišu i stvaraju iznova: $nove"; exit 1; fi
echo "✓ shema se pokreće i ponovno"

# Nadogradnja: nova shema mora proći preko one s main (s podacima), kao u pravom Supabaseu.
STARA="${TEST_STARA_SHEMA:-origin/main}"
if git rev-parse -q --verify "$STARA:supabase/schema.sql" >/dev/null 2>&1; then
  N="${BAZA}_nadogradnja"
  "${PSQL[@]}" -d postgres -c "drop database if exists $N" -c "create database $N" >/dev/null 2>&1
  "${PSQL[@]}" -d "$N" -f testovi/baza/supabase_sloj.sql >/dev/null 2>&1
  git show "$STARA:supabase/schema.sql" | sed -E '/^create extension if not exists (pg_net|pg_cron)/d' | "${PSQL[@]}" -d "$N" >/dev/null 2>&1
  # probni podaci kakvi su bili uz staru shemu (pomoćne funkcije i podaci iz iste grane); upis mora uspjeti
  { git show "$STARA:testovi/baza/pomoc.sql"; git show "$STARA:testovi/baza/podaci.sql"; } | "${PSQL[@]}" -d "$N" >/dev/null 2>&1 \
    || { echo "✗ probni podaci ne mogu se upisati u shemu s $STARA"; exit 1; }
  # nadogradnja ne smije izgubiti ni promijeniti podatke: broj redova u glavnim tablicama ostaje isti
  brojevi() { "${PSQL[@]}" -d "$N" -tAc "select string_agg(t || '=' || n, ' ' order by t) from (values
    ('oprema', (select count(*) from public.oprema)), ('clanovi', (select count(*) from public.clanovi)),
    ('zaduzenja', (select count(*) from public.zaduzenja)), ('pregledi', (select count(*) from public.pregledi)),
    ('dogadaji', (select count(*) from public.dogadaji)), ('zone', (select count(*) from public.zone)),
    ('mjesta', (select count(*) from public.mjesta)), ('kategorije', (select count(*) from public.kategorije)),
    ('potrosno', (select count(*) from public.potrosno)), ('rokovi', (select count(*) from public.rokovi)),
    ('roba_artikli', (select count(*) from public.roba_artikli)), ('roba_zaliha', (select count(*) from public.roba_zaliha))) x(t, n)"; }
  prije=$(brojevi)
  if izlaz=$(shema | "${PSQL[@]}" -d "$N" 2>&1); then
    poslije=$(brojevi)
    if [ "$prije" != "$poslije" ]; then echo "✗ nadogradnja s $STARA mijenja podatke: prije $prije, poslije $poslije"; exit 1; fi
    echo "✓ nadogradnja s $STARA (podaci ostaju, $("${PSQL[@]}" -d "$N" -tAc 'select count(*) from public.oprema') komada opreme)"
  else
    echo "✗ nadogradnja s $STARA:"; grep -E 'ERROR' <<<"$izlaz" | head -5; exit 1
  fi
  "${PSQL[@]}" -d postgres -c "drop database if exists $N" >/dev/null 2>&1
fi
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
