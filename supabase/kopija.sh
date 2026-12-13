#!/usr/bin/env bash
# Kopija baze Oružarstva: podaci aplikacije i računi za prijavu, u jednoj gzip datoteci, iz jednog trenutka (jedan pg_dump).
# Noćnu kopiju radi privatni repozitorij s kopijama (GitHub Actions) ovom skriptom; vraća se sa supabase/obnova.sh.
#
#   supabase/kopija.sh "postgresql://kopija.<ref>:<lozinka>@<host>:5432/postgres" kopije/GGGG-MM-DD.sql.gz
#   KOPIJA_PRIMATELJ=age1… supabase/kopija.sh … kopije/GGGG-MM-DD.sql.gz.age   (šifrirano, korak 44)
#
# Nije u kopiji: tajne (privatno.tajne), PIN-ovi za tablet (privatno.pinovi; nakon obnove članovi ih postavljaju
# iznova), sesije tableta te datoteke iz Supabase Storagea: fotografije zadužnica i proizvoda i dokumenti uz preglede i servise. Te se tablice uopće ne čitaju. Treba pg_dump iste ili novije
# glavne verzije od baze.
set -euo pipefail
BAZA="${1:?Upotreba: supabase/kopija.sh <adresa baze> <datoteka.sql.gz>}"
IZLAZ="${2:?Upotreba: supabase/kopija.sh <adresa baze> <datoteka.sql.gz>}"
PG_DUMP="${PG_DUMP:-pg_dump}"; PSQL_BIN="${PSQL_BIN:-psql}"
RADNA="$(mktemp -d)"; trap 'rm -rf "${RADNA:?}"' EXIT

verzija=$("$PSQL_BIN" "$BAZA" -XAtc "select vrijednost from public.postavke where kljuc = 'verzija_sheme'")
# pg_dump upozorava na kružne strane ključeve (oprema, blagajna): obnova zato učitava s isključenim okidačima
"$PG_DUMP" "$BAZA" --data-only --no-owner --no-privileges -f "$RADNA/podaci.sql" \
  --table='public.*' --table='privatno.*' --table=auth.users --table=auth.identities \
  --exclude-table=privatno.tajne --exclude-table=privatno.pinovi --exclude-table=privatno.tablet_sesije \
  2>"$RADNA/upozorenja.txt" || { cat "$RADNA/upozorenja.txt" >&2; exit 1; }
{ echo "-- Kopija baze Oružarstva, $(date -u '+%F %H:%M') UTC. Vraćanje: supabase/obnova.sh u glavnom repozitoriju."
  echo "-- verzija_sheme: $verzija"
  cat "$RADNA/podaci.sql"; } | gzip -9 >"$RADNA/kopija.sql.gz"
# prazna ili okrnjena kopija ne smije tiho zamijeniti dobru: tablice aplikacije i barem jedan član
tablice=$(gzip -dc "$RADNA/kopija.sql.gz" | grep -c '^COPY public\.' || true)
clanova=$(gzip -dc "$RADNA/kopija.sql.gz" | awk '/^COPY public\.clanovi /{u=1; next} u && /^\\\.$/{u=0} u{n++} END{print n+0}')
if [ "$tablice" -le 10 ] || [ "$clanova" -lt 1 ]; then
  echo "Kopija je sumnjivo mala ($tablice tablica, $clanova članova)." >&2; exit 1
fi
# Šifriranje (korak 44): s KOPIJA_PRIMATELJ (javni ključ age) kopija se sprema šifrirana, pa je bez privatnog ključa
# nitko ne može pročitati, ni s pristupom repozitoriju s kopijama. Privatni ključ nije na GitHubu; čuva ga admin.
if [ -n "${KOPIJA_PRIMATELJ:-}" ]; then
  command -v age >/dev/null || { echo "Za šifriranu kopiju treba alat age." >&2; exit 1; }
  age -r "$KOPIJA_PRIMATELJ" -o "$RADNA/kopija.sql.gz.age" "$RADNA/kopija.sql.gz"
  mv "$RADNA/kopija.sql.gz.age" "$IZLAZ"; sif=", šifrirana"
else
  mv "$RADNA/kopija.sql.gz" "$IZLAZ"; sif=""
fi
echo "Kopija: $IZLAZ ($tablice tablica, $clanova članova, verzija sheme $verzija$sif)."
