#!/usr/bin/env bash
# Vraća kopiju baze (supabase/kopija.sh) u NOVI Supabase projekt: sve ili ništa.
#
#   supabase/obnova.sh "postgresql://postgres.<ref>:<lozinka>@<host>:5432/postgres" kopije/GGGG-MM-DD.sql.gz
#
# Prije: novi projekt bez ijednog računa (Authentication, Users je prazan). Treba psql 15 ili noviji.
# Redom: shema, pa se prazni ono što je shema upisala (zone, kategorije, postavke, dnevnik…), pa se kopija učita u
# jednoj transakciji (s isključenim okidačima, jer kopija ima i stare statuse), pa shema još jednom, za jednokratne
# ispravke podataka ako je kopija iz starije verzije. Poslije: POSTAVLJANJE.md (tajne, Edge Functions, config.js).
set -euo pipefail
cd "$(dirname "$0")/.."
BAZA="${1:?Upotreba: supabase/obnova.sh <adresa nove baze> <kopija.sql.gz>}"
KOPIJA="${2:?Upotreba: supabase/obnova.sh <adresa nove baze> <kopija.sql.gz>}"
SHEMA="${OBNOVA_SHEMA:-supabase/schema.sql}"
PSQL=(psql -X -q -v ON_ERROR_STOP=1 "$BAZA")

gzip -t "$KOPIJA" || { echo "Kopija $KOPIJA nije ispravna gzip datoteka." >&2; exit 1; }
racuni=$("${PSQL[@]}" -tAc "select count(*) from auth.users")
oprema=0
if [ "$("${PSQL[@]}" -tAc "select to_regclass('public.oprema') is not null")" = t ]; then oprema=$("${PSQL[@]}" -tAc "select count(*) from public.oprema"); fi
if [ "$racuni" != 0 ] || [ "$oprema" != 0 ]; then
  echo "Baza nije prazna ($racuni računa, $oprema komada opreme). Kopija se vraća samo u novi projekt." >&2; exit 1
fi
echo "Kopija: $(gzip -dc "$KOPIJA" | sed -n 2p | sed 's/^-- //')"

"${PSQL[@]}" -f "$SHEMA" >/dev/null
{ cat <<'SQL'
do $$ declare t text; begin
  select string_agg(format('%I.%I', n.nspname, c.relname), ', ') into t
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where c.relkind in ('r', 'p') and n.nspname in ('public', 'privatno') and (n.nspname, c.relname) <> ('privatno', 'tajne');
  execute 'truncate ' || t || ' restart identity cascade';
end $$;
set session_replication_role = replica;
SQL
  gzip -dc "$KOPIJA"; } | "${PSQL[@]}" --single-transaction -f - >/dev/null
"${PSQL[@]}" -f "$SHEMA" >/dev/null
echo "Vraćeno: $("${PSQL[@]}" -tAc "select (select count(*) from auth.users) || ' računa, ' || (select count(*) from public.clanovi) || ' članova, ' || (select count(*) from public.oprema) || ' komada opreme, ' || (select count(*) from public.zaduzenja) || ' zaduženja'")."
