#!/usr/bin/env bash
# Skupni pregled istodobno s izdavanjem ili zahtjevom za iste komade, kad redoslijed redaka u tablici nije po oznaci
# (npr. nakon premještanja): bez zastoja (pregled PR-a #73: skupni pregled zaključava istim redom kao izdavanje).
set -u; cd "$(dirname "$0")"; source ./zajednicko.sh
for drugo in izdavanje zahtjev; do
  svjeza_baza
  sql "update public.oprema set mjesto_id = 'R-RAS' where id = 'ZB-UZE-001'; update public.oprema set mjesto_id = 'R-UZE' where id = 'ZB-UZE-001'" >/dev/null
  drzi ZB-UZE-001; sleep 0.5
  if [ $drugo = izdavanje ]; then pokreni drugo "$(kao $ADMIN) select public.zaduzi_vise(array['ZB-UZE-001', 'ZB-UZE-003'], '$ANA', current_date + 3, 'Vježba');"
  else pokreni drugo "$(kao $MARKO_AUTH) select public.zatrazi_vise(array['ZB-UZE-001', 'ZB-UZE-003'], current_date + 2, 'Vježba');"; fi
  sleep 0.5
  pokreni pregled "$(kao $ORUZAR) select public.upisi_preglede(array['ZB-UZE-001', 'ZB-UZE-003'], current_date, 'Ivo Oružar', 'ISPRAVNO', '');"
  wait
  bez_zastoja "skupni pregled i $drugo"
done
echo "✓ skupni pregled istodobno s izdavanjem i zahtjevom"
