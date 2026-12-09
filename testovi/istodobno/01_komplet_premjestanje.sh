#!/usr/bin/env bash
# Premještanje kompleta (okidač premješta i njegov sadržaj) istodobno s izdavanjem ili povratom istog kompleta: jedna
# radnja čeka drugu, bez zastoja (pregled PR-a #73: komplet se zaključava odmah prije svog sadržaja).
set -u; cd "$(dirname "$0")"; source ./zajednicko.sh
for drugo in izdavanje povrat; do
  svjeza_baza
  if [ $drugo = povrat ]; then sql "$(kao $ORUZAR) select public.zaduzi_vise(array['ZB-KPL-001'], '$ANA', current_date + 3, 'Vježba');" >/dev/null; fi
  drzi ZB-KPL-001; sleep 0.5
  pokreni premjestanje "$(kao $ORUZAR) update public.oprema set mjesto_id = 'R-UZE' where id = 'ZB-KPL-001';"; sleep 0.5
  if [ $drugo = izdavanje ]; then
    pokreni drugo "$(kao $ADMIN) select public.zaduzi_vise(array['ZB-KPL-001'], '$ANA', current_date + 3, 'Vježba');"
  else
    pokreni drugo "$(kao $ADMIN) select public.zaprimi_povrat(jsonb_build_array(jsonb_build_object('id', (select id from public.zaduzenja where status = 'AKTIVNO'), 'ispravno', true)));"
  fi
  wait
  bez_zastoja "premještanje kompleta i $drugo"
  [ -z "$(greska premjestanje)$(greska drugo)" ] || pao "premještanje kompleta i $drugo: $(greska premjestanje) $(greska drugo)"
  [ "$(sql "select string_agg(mjesto_id, ',' order by id) from public.oprema where id in ('ZB-KPL-001', 'ZB-KAR-001')")" = "R-UZE,R-UZE" ] \
    || pao "premještanje kompleta i $drugo: sadržaj nije premješten s kompletom"
done
echo "✓ premještanje kompleta istodobno s izdavanjem i povratom"
