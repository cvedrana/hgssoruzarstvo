# Zajedničko za testove istodobnih radnji (dva oružara, ili član i oružar, u istoj sekundi). Svaka skripta radi na
# svježoj kopiji pripremljene testne baze (pomoc.sql i podaci.sql), a radnje pokreće u odvojenim vezama na bazu.
# Komad koji neka treća radnja upravo drži zaključanim (drzi) zaustavi obje radnje, pa one krenu istodobno, onim
# redom kojim su pokrenute. Pokreće ih testovi/baza.sh (BAZA_IZVOR je njegova testna baza).
IZVOR="${BAZA_IZVOR:?}"
DB="${IZVOR}_istodobno"
PSQL=(psql -X -q -w -v ON_ERROR_STOP=1)
RADNA="$(mktemp -d)"
trap 'rm -rf "${RADNA:?}"' EXIT
ORUZAR=00000000-0000-4000-8000-000000000001       # Ivo Oružar (račun)
ADMIN=00000000-0000-4000-8000-000000000002        # Petra Pročelnik
ANA_AUTH=00000000-0000-4000-8000-000000000003     # Ana Članica
MARKO_AUTH=00000000-0000-4000-8000-000000000004   # Marko Član
ANA=10000000-0000-4000-8000-000000000003          # Ana (red u clanovi)
MARKO=10000000-0000-4000-8000-000000000004
svjeza_baza() { "${PSQL[@]}" -d postgres -c "drop database if exists $DB" -c "create database $DB template $IZVOR" >/dev/null; rm -f "${RADNA:?}"/*; }
kao() { echo "select set_config('request.jwt.claims', json_build_object('sub', '$1', 'role', 'authenticated')::text, false); set role authenticated;"; }
sql() { "${PSQL[@]}" -d "$DB" -tA -c "$1"; }
drzi() { "${PSQL[@]}" -d "$DB" -c "begin; select 1 from public.oprema where id = '$1' for update; select pg_sleep(${2:-2.5}); commit;" >/dev/null 2>&1 & }
pokreni() { local ime="$1"; shift; "${PSQL[@]}" -d "$DB" -c "$*" >"${RADNA:?}/$ime" 2>&1 & }
greska() { grep -m1 '^ERROR' "${RADNA:?}/$1" 2>/dev/null | cut -c9- ; }
pao() { echo "✗ $*"; exit 1; }
bez_zastoja() { if grep -qi 'deadlock' "${RADNA:?}"/* 2>/dev/null; then pao "$1: zastoj (deadlock)"; fi; }
