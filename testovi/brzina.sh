#!/usr/bin/env bash
# Brzina osvježavanja (korak 64): stanje() s 1000 komada i 5000 zaduženja, kao oružar i kao član.
# Pada kad je stanje() sporije od BRZINA_MS (zadano 400 ms, prosjek pet poziva) ili veće od BRZINA_KB (zadano 2000 KB).
#   TEST_BAZA=oruzarstvo_brzina testovi/brzina.sh
set -euo pipefail
cd "$(dirname "$0")/.."
BAZA="${TEST_BAZA:-oruzarstvo_brzina}"; MS="${BRZINA_MS:-400}"; KB="${BRZINA_KB:-2000}"
PSQL=(psql -X -q -v ON_ERROR_STOP=1)
shema() { sed -E '/^create extension if not exists (pg_net|pg_cron)/d' supabase/schema.sql; }
"${PSQL[@]}" -d postgres -c "drop database if exists $BAZA" -c "create database $BAZA" >/dev/null 2>&1
"${PSQL[@]}" -d "$BAZA" -f testovi/baza/supabase_sloj.sql >/dev/null 2>&1
shema | "${PSQL[@]}" -d "$BAZA" >/dev/null 2>&1
"${PSQL[@]}" -d "$BAZA" -f testovi/baza/pomoc.sql -f testovi/baza/podaci.sql >/dev/null 2>&1
# 1000 komada (pola sigurnosne opreme s pregledom, 50 kompleta po 4 komada) i 5000 zaduženja (100 otvorenih)
"${PSQL[@]}" -d "$BAZA" >/dev/null <<'SQL'
insert into public.oprema (id, kat, naziv, proizvodac, zona, psa, dat_proiz, vijek, vrijednost, nabava)
select 'ZB-B-' || lpad(g::text, 4, '0'), case when g % 2 = 0 then 'UZE' else 'RAS' end, 'Komad ' || (g % 40), 'Proizvođač',
       'Z1', g % 2 = 0, date '2022-01-01' + (g % 300), case when g % 2 = 0 then 10 else 0 end, 100, date '2022-01-01'
  from generate_series(1, 1000) g;
update public.oprema set komplet = 'ZB-B-' || lpad((((substring(id from 6)::int - 801) / 4) * 4 + 801)::text, 4, '0')
 where id like 'ZB-B-%' and substring(id from 6)::int > 800 and (substring(id from 6)::int - 801) % 4 <> 0;
insert into public.pregledi (oprema_id, datum, pregledao, nalaz)
select id, public.danas() - (substring(id from 6)::int % 400), 'Ivo Oružar', 'ISPRAVNO' from public.oprema where id like 'ZB-B-%' and psa;
insert into public.zaduzenja (oprema_id, clan_id, clan_ime, status, od, rok, vrat)
select 'ZB-B-' || lpad((1 + g % 800)::text, 4, '0'), '10000000-0000-4000-8000-000000000003', 'Ana Članica',
       case when g <= 100 then 'AKTIVNO' else 'VRACENO' end, public.danas() - 30 - g % 300, public.danas() + 5,
       case when g <= 100 then null else public.danas() - g % 300 end
  from generate_series(1, 5000) g;
analyze;
SQL
mjeri() {
  "${PSQL[@]}" -d "$BAZA" -tA <<SQL
select t.kao('$1');
do \$\$ declare t0 timestamptz; j jsonb; n int := 5; ms numeric := 0; begin
  perform public.stanje();   -- zagrijavanje
  for i in 1..n loop t0 := clock_timestamp(); j := public.stanje(); ms := ms + extract(epoch from clock_timestamp() - t0) * 1000; end loop;
  raise notice 'MJERA % % %', '$1', round(ms / n), round(octet_length(j::text) / 1024.0);
end \$\$;
SQL
}
palo=0
for tko in oruzar@test.hr clan@test.hr; do
  red=$(mjeri "$tko" 2>&1 | grep -o 'MJERA.*' || true)
  read -r _ _ ms kb <<<"$red"
  if [ -z "${ms:-}" ]; then echo "✗ stanje() za $tko se ne može izmjeriti"; palo=1; continue; fi
  if [ "$ms" -gt "$MS" ] || [ "$kb" -gt "$KB" ]; then echo "✗ stanje() za $tko: $ms ms, $kb KB (granica $MS ms, $KB KB)"; palo=1
  else echo "✓ stanje() za $tko: $ms ms, $kb KB (granica $MS ms, $KB KB)"; fi
done
"${PSQL[@]}" -d postgres -c "drop database if exists $BAZA" >/dev/null 2>&1
exit $palo
