#!/usr/bin/env bash
# Premještanje ili rashod kompleta istodobno sa skupnim pregledom njegova sadržaja (pregled PR-ova #74 i #75): okidač
# koji seli sadržaj s kompletom ili ga izdvaja u karantenu zaključava ga istim redom kao zakljucaj_opremu (po oznaci).
# Dva komada su u tablici upisana obrnutim redom od oznaka, kao često nakon izmjena.
set -u; cd "$(dirname "$0")"; source ./zajednicko.sh
for nacin in premjestanje rashod; do
  svjeza_baza
  "${PSQL[@]}" -d "$DB" >/dev/null <<'SQL'
vacuum full public.oprema;
insert into public.oprema (id, kat, naziv, zona, psa, dat_proiz, vijek, komplet) values
  ('ZB-KAR-012', 'KAR', 'Petzl Am''D Carabiner', 'Z6', true, date '2023-01-01', 0, 'ZB-KPL-001');
insert into public.oprema (id, kat, naziv, zona, psa, dat_proiz, vijek, komplet) values
  ('ZB-KAR-011', 'KAR', 'Petzl Am''D Carabiner', 'Z6', true, date '2023-01-01', 0, 'ZB-KPL-001');
SQL
  [ "$(sql "select (select ctid from public.oprema where id = 'ZB-KAR-012') < (select ctid from public.oprema where id = 'ZB-KAR-011')")" = t ] \
    || pao "komplet i sadržaj: komadi u tablici nisu obrnutim redom"
  if [ $nacin = rashod ]; then
    sql "$(kao $ORUZAR) select public.postavi_status('ZB-KPL-001', 'KARANTENA');" >/dev/null
    KOMPLET="$(kao $ORUZAR) select public.postavi_status('ZB-KPL-001', 'RASHODOVANO');"
  else
    KOMPLET="$(kao $ORUZAR) update public.oprema set mjesto_id = 'R-UZE' where id = 'ZB-KPL-001';"
  fi
  drzi ZB-KAR-012
  pokreni komplet "$KOMPLET"                     # drži komplet i ZB-KAR-001, čeka ZB-KAR-012
  pokreni pregled "$(kao $ADMIN) select public.upisi_preglede(array['ZB-KAR-011', 'ZB-KAR-012'], current_date, 'Petra Pročelnik', 'ISPRAVNO', '');"
  pusti; wait
  bez_zastoja "$nacin kompleta i skupni pregled sadržaja"
done
echo "✓ premještanje i rashod kompleta istodobno sa skupnim pregledom sadržaja"
