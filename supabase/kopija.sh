#!/usr/bin/env bash
# Kopija baze Oružarstva: podaci aplikacije i računi za prijavu, u jednoj gzip datoteci.
# Noćnu kopiju radi privatni repozitorij s kopijama (GitHub Actions) ovom skriptom; vraća se sa supabase/obnova.sh.
#
#   supabase/kopija.sh "postgresql://kopija.<ref>:<lozinka>@<host>:5432/postgres" kopije/GGGG-MM-DD.sql.gz
#
# Nije u kopiji: tajne (privatno.tajne), PIN-ovi za tablet (privatno.pinovi; nakon obnove članovi ih postavljaju
# iznova), sesije tableta i fotografije (Supabase Storage). Treba pg_dump iste ili novije glavne verzije od baze.
set -euo pipefail
BAZA="${1:?Upotreba: supabase/kopija.sh <adresa baze> <datoteka.sql.gz>}"
IZLAZ="${2:?Upotreba: supabase/kopija.sh <adresa baze> <datoteka.sql.gz>}"
PG_DUMP="${PG_DUMP:-pg_dump}"; PSQL_BIN="${PSQL_BIN:-psql}"
RADNA="$(mktemp -d)"; trap 'rm -rf "${RADNA:?}"' EXIT

# pg_dump upozorava na kružne strane ključeve (oprema, blagajna): obnova zato učitava s isključenim okidačima
dump() { "$PG_DUMP" "$BAZA" --data-only --no-owner --no-privileges "$@" 2>>"$RADNA/upozorenja.txt" || { cat "$RADNA/upozorenja.txt" >&2; exit 1; }; }
dump --table=auth.users --table=auth.identities -f "$RADNA/racuni.sql"
dump --schema=public --schema=privatno -f "$RADNA/podaci.sql" \
  --exclude-table-data=privatno.tajne --exclude-table-data=privatno.pinovi --exclude-table-data=privatno.tablet_sesije
verzija=$("$PSQL_BIN" "$BAZA" -XAtc "select vrijednost from public.postavke where kljuc = 'verzija_sheme'")
{ echo "-- Kopija baze Oružarstva, $(date -u '+%F %H:%M') UTC. Vraćanje: supabase/obnova.sh u glavnom repozitoriju."
  echo "-- verzija_sheme: $verzija"
  cat "$RADNA/racuni.sql" "$RADNA/podaci.sql"; } | gzip -9 >"$RADNA/kopija.sql.gz"
# prazna ili okrnjena kopija ne smije tiho zamijeniti dobru
tablice=$(gzip -dc "$RADNA/kopija.sql.gz" | grep -c '^COPY public\.' || true)
if [ "$tablice" -le 10 ]; then echo "Kopija je sumnjivo mala ($tablice tablica)." >&2; exit 1; fi
mv "$RADNA/kopija.sql.gz" "$IZLAZ"
echo "Kopija: $IZLAZ ($tablice tablica, verzija sheme $verzija)."
