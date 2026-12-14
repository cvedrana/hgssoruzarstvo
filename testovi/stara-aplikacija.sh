#!/usr/bin/env bash
# Stara aplikacija na novoj bazi (korak 67): između primjene sheme i objave produkcija kratko vrti aplikaciju s maina
# na novoj bazi. Ovo složi aplikaciju s maina (ili TEST_STARA_APLIKACIJA) uz shemu iz ove grane (nova instalacija;
# da je nadograđena baza ista, provjerava usporedba strukture u testovi/baza.sh) i pokrene osnovne testove u pregledniku.
#   testovi/stara-aplikacija.sh
set -euo pipefail
cd "$(dirname "$0")/.."
STARA="${TEST_STARA_APLIKACIJA:-origin/main}"
RADNA="$(mktemp -d)"; trap 'git worktree remove --force "$RADNA/app" >/dev/null 2>&1 || true; rm -rf "$RADNA"' EXIT
git worktree add -q --detach "$RADNA/app" "$STARA"
cp supabase/schema.sql "$RADNA/app/supabase/schema.sql"
[ -e node_modules ] && ln -s "$(pwd -P)/node_modules" "$RADNA/app/node_modules"
cd "$RADNA/app"
# stara aplikacija traži staru ili istu verziju: nova baza joj odgovara (SHEMA_TREBA <= verzija_sheme)
TEST_BAZA="${TEST_BAZA:-oruzarstvo_stara_app}" testovi/preglednik.sh osnovno izdavanje povrat --project mobitel
