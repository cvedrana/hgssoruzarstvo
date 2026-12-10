# Zajedničko za testove istodobnih radnji (dva oružara, ili član i oružar, u istoj sekundi). Svaka skripta radi na
# svježoj kopiji pripremljene testne baze (pomoc.sql i podaci.sql), a radnje pokreće u odvojenim vezama na bazu.
# Komad koji treća veza drži zaključanim (drzi) zaustavi radnje, a kad ga pusti, krenu onim redom kojim su pokrenute.
# Redoslijed se ne slaže pauzama nego stanjem veza u bazi (pg_stat_activity): drzi se vraća kad komad stvarno drži, a
# pokreni kad radnja čeka zaključan red ili je već gotova (pregled PR-ova #74 i #75: pauze na sporom stroju ne
# jamče redoslijed). Pokreće ih testovi/baza.sh (BAZA_IZVOR je njegova testna baza).
IZVOR="${BAZA_IZVOR:?}"
DB="${IZVOR}_istodobno"
PSQL=(psql -X -q -w -v ON_ERROR_STOP=1)
export PGOPTIONS="-c lock_timeout=30s"   # pravi zastoj padne za 30 s, a ne tek na kraju posla u CI-ju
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
veza() { "${PSQL[@]}" -d postgres -tAc "select count(*) from pg_stat_activity where datname = '$DB' and application_name = '$1' and $2"; }
# drzi_sql "select … for update": treća veza drži redove dok ih test ne pusti; drzi <komad> drži jedan komad
drzi_sql() {
  PGAPPNAME=zz_drzi "${PSQL[@]}" -d "$DB" -c "begin; $1; select pg_sleep(60); commit;" >/dev/null 2>&1 &
  for _ in $(seq 1 400); do [ "$(veza zz_drzi "query like '%pg_sleep%' and state = 'active'")" = 1 ] && return 0; sleep 0.05; done
  pao "treća veza ne drži: $1"
}
drzi() { drzi_sql "select 1 from public.oprema where id = '$1' for update"; }
pusti() { "${PSQL[@]}" -d postgres -tAc "select pg_cancel_backend(pid) from pg_stat_activity where datname = '$DB' and application_name = 'zz_drzi'" >/dev/null; }
# pokreni <ime> <sql>: vraća se kad radnja čeka zaključan red (ili ono što kaže CEKAJ) ili je već gotova
pokreni() {
  local ime="$1" p; shift
  PGAPPNAME="zz_$ime" "${PSQL[@]}" -d "$DB" -c "$*" >"${RADNA:?}/$ime" 2>&1 & p=$!
  for _ in $(seq 1 400); do
    [ "$(veza "zz_$ime" "${CEKAJ:-wait_event_type = 'Lock'}")" = 1 ] && return 0
    kill -0 "$p" 2>/dev/null || return 0
    sleep 0.05
  done
  pao "radnja $ime ne čeka i ne završava"
}
greska() { grep -m1 '^ERROR' "${RADNA:?}/$1" 2>/dev/null | cut -c9- ; }
pao() { echo "✗ $*"; exit 1; }
bez_zastoja() { if grep -qi 'deadlock' "${RADNA:?}"/* 2>/dev/null; then pao "$1: zastoj (deadlock)"; fi; }
