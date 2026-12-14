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
RADNA_T="$(mktemp -d)"; trap 'rm -rf "${RADNA_T:?}"' EXIT
PALO_PRIJE=0   # pale provjere prije numeriranih testova (obnova iz kopije); ne prekidaju ostale testove

# Obnova iz kopije: otisak svake tablice iz kopije (redovi kao jsonb, jer redoslijed stupaca ovisi o tome kako je
# tablica nastala; dnevnik bez vremena, jer svako pokretanje sheme upisuje svoje retke) i brojača.
TABLICE_KOPIJE="select format('%I.%I', n.nspname, c.relname) from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where c.relkind = 'r' and ((n.nspname in ('public', 'privatno')
    and (n.nspname, c.relname) not in (('privatno', 'tajne'), ('privatno', 'pinovi'), ('privatno', 'tablet_sesije'), ('privatno', 'radnje'), ('privatno', 'nadzor'), ('privatno', 'primjene')))
  or (n.nspname, c.relname) in (('auth', 'users'), ('auth', 'identities'))) order by 1"
otisak_obnove() {
  local t r
  for t in $("${PSQL[@]}" -d "$1" -tAc "$TABLICE_KOPIJE"); do
    r="to_jsonb(x)"; [ "$t" = public.dnevnik ] && r="to_jsonb(x) - 'kad'"
    echo "$t=$("${PSQL[@]}" -d "$1" -tAc "select count(*) || ':' || md5(coalesce(string_agg(r, '|' order by r), '')) from (select ($r)::text r from $t x) y")"
  done
  "${PSQL[@]}" -d "$1" -tAc "select 'brojač ' || schemaname || '.' || sequencename || '=' || coalesce(last_value, 0)
    from pg_sequences where schemaname in ('public', 'privatno') and sequencename <> 'primjene_id_seq' order by 1"
}
# obnova <kopija> <baza s kojom se uspoređuje> <opis>: kopija se vraća u novu praznu bazu (supabase/obnova.sh)
obnova() {
  local O="${BAZA}_obnova" izlaz a b
  PGOPTIONS="-c client_min_messages=warning" "${PSQL[@]}" -d postgres -c "drop database if exists $O" -c "create database $O" >/dev/null || return 1
  "${PSQL[@]}" -d "$O" -f testovi/baza/supabase_sloj.sql >/dev/null 2>&1
  if ! izlaz=$(OBNOVA_BEZ_PROSIRENJA=1 supabase/obnova.sh "dbname=$O" "$1" 2>&1); then
    echo "✗ obnova iz kopije ($3):"; grep -E 'ERROR|DETAIL|FATAL|Kopija|Baza nije|nije ispravna|erzij' <<<"$izlaz" | head -5 | sed 's/^/    /'
    return 1
  fi
  a=$(otisak_obnove "$2"); b=$(otisak_obnove "$O")
  if [ "$a" != "$b" ]; then
    echo "✗ obnova iz kopije ($3) ne vraća iste podatke: $(diff <(echo "$a") <(echo "$b") | grep '^>' | cut -c3- | cut -d= -f1 | paste -sd, -)"
    return 1
  fi
  echo "✓ obnova iz kopije ($3): $(grep -vc '^brojač' <<<"$a") tablica i brojači jednaki"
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

# Nadogradnja: nova shema mora proći preko one s main (s podacima), kao u pravom Supabaseu, i preko najstarije sheme s
# oznakom verzije (f40d1f8, 8. 12. 2026.; korak 67). Nakon nadogradnje struktura mora biti ista kao u novoj instalaciji.
STRUKTURA_NOVA=$("${PSQL[@]}" -d "$BAZA" -tA -f testovi/baza/struktura.sql)
for STARA in "${TEST_STARA_SHEMA:-origin/main}" ${TEST_NAJSTARIJA_SHEMA-f40d1f8}; do
rm -f "$RADNA_T/stara.sql.gz"   # kopija prethodnog kruga ne smije se vratiti uz ovu nadogradnju
if ! git rev-parse -q --verify "$STARA:supabase/schema.sql" >/dev/null 2>&1; then
  echo "✗ shema $STARA za test nadogradnje nije pronađena (plitki git clone?)"; PALO_PRIJE=$((PALO_PRIJE + 1))
else
  N="${BAZA}_nadogradnja"
  "${PSQL[@]}" -d postgres -c "drop database if exists $N" -c "create database $N" >/dev/null 2>&1
  "${PSQL[@]}" -d "$N" -f testovi/baza/supabase_sloj.sql >/dev/null 2>&1
  git show "$STARA:supabase/schema.sql" | sed -E '/^create extension if not exists (pg_net|pg_cron)/d' | "${PSQL[@]}" -d "$N" >/dev/null 2>&1
  # probni podaci kakvi su bili uz staru shemu (pomoćne funkcije i podaci iz iste grane); upis mora uspjeti
  { git show "$STARA:testovi/baza/pomoc.sql"; git show "$STARA:testovi/baza/podaci.sql"; } | "${PSQL[@]}" -d "$N" >/dev/null 2>&1 \
    || { echo "✗ probni podaci ne mogu se upisati u shemu s $STARA"; exit 1; }
  # dodatni probni podaci kroz funkcije stare sheme (zaduženja, povrat, prijava, blagajna), ako ih ta grana ima
  if git cat-file -e "$STARA:testovi/baza/nadogradnja.sql" 2>/dev/null; then
    git show "$STARA:testovi/baza/nadogradnja.sql" | "${PSQL[@]}" -d "$N" >/dev/null 2>&1 \
      || { echo "✗ dodatni probni podaci ne mogu se upisati u shemu s $STARA"; exit 1; }
  fi
  # Nadogradnja ne smije izgubiti ni promijeniti podatke: za svaku glavnu tablicu broj redova i otisak sadržaja (stupci
  # stare sheme, redovi poredani) moraju ostati isti. Postavke i dnevnik se ne gledaju (verzija sheme se mijenja).
  # kopija stare baze prije nadogradnje: poslije se vraća sa sadašnjim repozitorijem i mora biti jednaka nadograđenoj
  if [ "${TEST_SAMO_PRIPREMA:-}" != 1 ]; then   # priprema za testove u pregledniku ne treba obnovu
    supabase/kopija.sh "dbname=$N" "$RADNA_T/stara.sql.gz" >/dev/null 2>&1 || { echo "✗ kopija baze sa sheme $STARA"; PALO_PRIJE=$((PALO_PRIJE + 1)); }
  fi
  STUPCI_DAT="$(mktemp)"
  "${PSQL[@]}" -d "$N" -tAc "select table_name || '|' || string_agg(quote_ident(column_name), ',' order by ordinal_position)
    from information_schema.columns where table_schema = 'public' and table_name in ('oprema', 'clanovi', 'zaduzenja', 'pregledi',
      'dogadaji', 'zone', 'mjesta', 'kategorije', 'potrosno', 'rokovi', 'roba_artikli', 'roba_zaliha', 'roba_izdano', 'blagajna', 'dezurstva')
    group by table_name order by table_name" >"$STUPCI_DAT"
  otisci() { while IFS='|' read -r t c; do [ -n "$t" ] && echo "$t=$("${PSQL[@]}" -d "$N" -tAc \
    "select count(*) || ':' || md5(coalesce(string_agg(x::text, '|' order by x::text), '')) from (select $c from public.$t) x")"; done <"$STUPCI_DAT"; }
  prije=$(otisci)
  if izlaz=$(shema | "${PSQL[@]}" -d "$N" 2>&1); then
    poslije=$(otisci)
    if [ "$prije" != "$poslije" ]; then
      echo "✗ nadogradnja s $STARA mijenja podatke u: $(diff <(echo "$prije") <(echo "$poslije") | grep '^>' | cut -c3- | cut -d= -f1 | paste -sd, -)"; exit 1
    fi
    echo "✓ nadogradnja s $STARA (podaci ostaju u $(wc -l <"$STUPCI_DAT" | tr -d ' ') tablica, $("${PSQL[@]}" -d "$N" -tAc 'select count(*) from public.oprema') komada opreme)"
    razlika=$(diff <(echo "$STRUKTURA_NOVA") <("${PSQL[@]}" -d "$N" -tA -f testovi/baza/struktura.sql) || true)
    if [ -n "$razlika" ]; then
      echo "✗ nadogradnja s $STARA daje drukčiju strukturu nego nova instalacija:"; head -12 <<<"$razlika" | sed 's/^/    /'; PALO_PRIJE=$((PALO_PRIJE + 1))
    else echo "✓ nadogradnja s $STARA daje istu strukturu kao nova instalacija"; fi
  else
    echo "✗ nadogradnja s $STARA:"; grep -E 'ERROR' <<<"$izlaz" | head -5; exit 1
  fi
  rm -f "${STUPCI_DAT:?}"
  if [ -s "$RADNA_T/stara.sql.gz" ]; then obnova "$RADNA_T/stara.sql.gz" "$N" "kopija sa sheme $STARA" || PALO_PRIJE=$((PALO_PRIJE + 1)); fi
  "${PSQL[@]}" -d postgres -c "drop database if exists $N" -c "drop database if exists ${BAZA}_obnova" >/dev/null 2>&1
fi
done
"${PSQL[@]}" -d "$BAZA" -f testovi/baza/pomoc.sql -f testovi/baza/podaci.sql >/dev/null
# testovi u pregledniku trebaju samo pripremljenu bazu
if [ "${TEST_SAMO_PRIPREMA:-}" = 1 ]; then exit 0; fi

# Obnova iz kopije iste verzije: kopija baze s probnim podacima (supabase/kopija.sh) vraća se u novu bazu
# (supabase/obnova.sh). Tajne, PIN-ovi i sesije tableta nisu u kopiji, svaka tablica iz kopije ima podatke (inače
# usporedba ne kaže ništa), a obnova ne kreće u bazu koja već ima podatke.
I="${BAZA}_izvor"
PGOPTIONS="-c client_min_messages=warning" "${PSQL[@]}" -d postgres -c "drop database if exists $I" -c "create database $I" >/dev/null
"${PSQL[@]}" -d "$I" -f testovi/baza/supabase_sloj.sql >/dev/null 2>&1
shema >"$RADNA_T/schema.sql"
if ! "${PSQL[@]}" -d "$I" -f "$RADNA_T/schema.sql" -f testovi/baza/pomoc.sql -f testovi/baza/podaci.sql -f testovi/baza/nadogradnja.sql >/dev/null 2>&1; then
  echo "✗ baza za test obnove ne može se pripremiti"; PALO_PRIJE=$((PALO_PRIJE + 1))
elif ! supabase/kopija.sh "dbname=$I" "$RADNA_T/kopija.sql.gz" >/dev/null 2>"$RADNA_T/kopija.err"; then
  echo "✗ kopija probne baze:"; head -3 "$RADNA_T/kopija.err" | sed 's/^/    /'; PALO_PRIJE=$((PALO_PRIJE + 1))
else
  if gzip -dc "$RADNA_T/kopija.sql.gz" | grep -qE '^COPY privatno\.(tajne|pinovi|tablet_sesije) '; then
    echo "✗ u kopiji su tajne, PIN-ovi ili sesije tableta"; PALO_PRIJE=$((PALO_PRIJE + 1))
  fi
  prazne=$(otisak_obnove "$I" | { grep '=0:' || true; } | cut -d= -f1 | paste -sd, -)
  if [ -n "$prazne" ]; then echo "✗ probni podaci za obnovu nemaju redova u: $prazne"; PALO_PRIJE=$((PALO_PRIJE + 1)); fi
  obnova "$RADNA_T/kopija.sql.gz" "$I" "ista verzija" || PALO_PRIJE=$((PALO_PRIJE + 1))
  if OBNOVA_BEZ_PROSIRENJA=1 supabase/obnova.sh "dbname=${BAZA}_obnova" "$RADNA_T/kopija.sql.gz" >/dev/null 2>&1; then
    echo "✗ obnova je krenula u bazu koja nije prazna"; PALO_PRIJE=$((PALO_PRIJE + 1))
  fi
  # šifrirana kopija (korak 44): bez ključa se ne čita, krivim ključem se ne vraća, a pravim vraća iste podatke
  if command -v age-keygen >/dev/null; then
    # klasični ključ: age od 1.3 sam radi postkvantni (treba -pq=false), a stariji (npr. 1.2 na Ubuntuu) tu opciju ne zna
    kljuc() { age-keygen -pq=false -o "$1" 2>/dev/null || age-keygen -o "$1" 2>/dev/null; }
    kljuc "$RADNA_T/kljuc.txt"; kljuc "$RADNA_T/krivi.txt"
    if KOPIJA_PRIMATELJ="" supabase/kopija.sh "dbname=$I" "$RADNA_T/prazan.sql.gz.age" >/dev/null 2>&1 || [ -e "$RADNA_T/prazan.sql.gz.age" ]; then
      echo "✗ kopija s imenom .age i praznim ključem nije odbijena"; PALO_PRIJE=$((PALO_PRIJE + 1))
    fi
    if ! KOPIJA_PRIMATELJ="$(age-keygen -y "$RADNA_T/kljuc.txt")" supabase/kopija.sh "dbname=$I" "$RADNA_T/kopija.sql.gz.age" >/dev/null 2>&1; then
      echo "✗ šifrirana kopija se ne može napraviti"; PALO_PRIJE=$((PALO_PRIJE + 1))
    elif gzip -t "$RADNA_T/kopija.sql.gz.age" 2>/dev/null || grep -aq 'COPY public' "$RADNA_T/kopija.sql.gz.age"; then
      echo "✗ šifrirana kopija nije šifrirana"; PALO_PRIJE=$((PALO_PRIJE + 1))
    else
      "${PSQL[@]}" -d postgres -c "drop database if exists ${BAZA}_obnova" -c "create database ${BAZA}_obnova" >/dev/null 2>&1
      if KOPIJA_KLJUC="$RADNA_T/krivi.txt" OBNOVA_BEZ_PROSIRENJA=1 supabase/obnova.sh "dbname=${BAZA}_obnova" "$RADNA_T/kopija.sql.gz.age" >/dev/null 2>&1; then
        echo "✗ šifrirana kopija se vraća krivim ključem"; PALO_PRIJE=$((PALO_PRIJE + 1))
      fi
      KOPIJA_KLJUC="$RADNA_T/kljuc.txt" obnova "$RADNA_T/kopija.sql.gz.age" "$I" "šifrirana kopija" || PALO_PRIJE=$((PALO_PRIJE + 1))
    fi
  else
    echo "✗ za test šifrirane kopije treba alat age"; PALO_PRIJE=$((PALO_PRIJE + 1))
  fi
fi
"${PSQL[@]}" -d postgres -c "drop database if exists $I" -c "drop database if exists ${BAZA}_obnova" >/dev/null 2>&1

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
# Istodobne radnje (dva oružara, ili član i oružar, u istoj sekundi): bez zastoja i bez izgubljene karantene.
# Svaka skripta radi na kopiji ove baze (pripremljene probnim podacima), u odvojenim vezama.
for f in testovi/istodobno/[0-9]*.sh; do
  [ -e "$f" ] || continue
  if izlaz=$(BAZA_IZVOR="$BAZA" bash "$f" 2>&1); then
    grep '^✓' <<<"$izlaz" || echo "✓ $(basename "$f")"
  else
    echo "✗ $(basename "$f")"; grep -E '✗|ERROR' <<<"$izlaz" | head -3 | sed 's/^/    /'
    palo=$((palo + 1))
  fi
done
"${PSQL[@]}" -d postgres -c "drop database if exists ${BAZA}_istodobno" >/dev/null 2>&1
palo=$((palo + PALO_PRIJE))
echo "Provjera prošlo: $ukupno. Datoteka palo: $palo."
[ "$palo" -eq 0 ]
