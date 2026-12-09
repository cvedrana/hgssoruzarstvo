#!/usr/bin/env bash
# Član javlja povrat dok ga oružar zaprima (pregled PR-ova #74 i #75): javi_povrat zaključava komade prije zaduženja,
# kao i zaprimanje, pa redoslijed na zaslonu oružara (po roku, ne po broju zaduženja) ne dovodi do zastoja.
set -u; cd "$(dirname "$0")"; source ./zajednicko.sh
svjeza_baza
sql "vacuum full public.zaduzenja" >/dev/null
sql "$(kao $ORUZAR) select public.zaduzi_vise(array['ZB-UZE-003', 'ZB-RAS-001'], '$ANA', current_date + 3, 'Vježba');" >/dev/null
Z1=$(sql "select id from public.zaduzenja where oprema_id = 'ZB-UZE-003' and status = 'AKTIVNO'")
Z2=$(sql "select id from public.zaduzenja where oprema_id = 'ZB-RAS-001' and status = 'AKTIVNO'")
[ "$(sql "select (select ctid from public.zaduzenja where id = $Z1) < (select ctid from public.zaduzenja where id = $Z2)")" = t ] \
  || pao "javi povrat: zaduženja u tablici nisu po redu"
drzi_sql "select 1 from public.zaduzenja where id = $Z2 for update"
pokreni zaprimi "$(kao $ORUZAR) select public.zaprimi_povrat(jsonb_build_array(jsonb_build_object('id', $Z2, 'ispravno', true), jsonb_build_object('id', $Z1, 'ispravno', true)));"
pokreni javi "$(kao $ANA_AUTH) select public.javi_povrat(array[$Z1, $Z2], 'Vraćeno na policu');"
pusti; wait
bez_zastoja "član javlja povrat dok ga oružar zaprima"
[ -z "$(greska zaprimi)" ] || pao "član javlja povrat dok ga oružar zaprima: zaprimanje nije prošlo: $(greska zaprimi)"
[ "$(sql "select count(*) from public.zaduzenja where id in ($Z1, $Z2) and status = 'VRACENO'")" = 2 ] || pao "član javlja povrat dok ga oružar zaprima: povrat nije zaprimljen"
echo "✓ član javlja povrat dok ga oružar zaprima"
