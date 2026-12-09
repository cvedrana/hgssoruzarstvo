#!/usr/bin/env bash
# Parovi radnji nad istim komadima, oba redoslijeda: bez zastoja, a karantena iz prijave se nikad ne izgubi
# (pregledi PR-ova #70 i #73).
set -u; cd "$(dirname "$0")"; source ./zajednicko.sh
par() {   # opis, priprema (kao vlasnik), komad koji drži treća radnja, prva radnja, druga radnja, provjera (prazno = u redu)
  local opis="$1" prip="$2" drzi_komad="$3" r1="$4" r2="$5" prov="$6" r
  for red in 12 21; do
    svjeza_baza; sql "$prip" >/dev/null || pao "$opis: priprema nije prošla"
    drzi "$drzi_komad"; sleep 0.5
    if [ $red = 12 ]; then pokreni a "$r1"; sleep 0.5; pokreni b "$r2"; else pokreni b "$r2"; sleep 0.5; pokreni a "$r1"; fi
    wait
    bez_zastoja "$opis [$red]"
    if [ -n "$prov" ]; then r=$(sql "$prov"); [ -z "$r" ] || pao "$opis [$red]: $r"; fi
  done
}
O="$(kao $ORUZAR)"; A="$(kao $ADMIN)"; M="$(kao $MARKO_AUTH)"; N="$(kao $ANA_AUTH)"
IZDANO3="$O select public.zaduzi_vise(array['ZB-UZE-003'], '$ANA', current_date + 3, 'Vježba');"
IZDAN_KPL="$O select public.zaduzi_vise(array['ZB-KPL-001'], '$ANA', current_date + 3, 'Vježba');"
POVRAT="select public.zaprimi_povrat(jsonb_build_array(jsonb_build_object('id', (select id from public.zaduzenja where status = 'AKTIVNO'), 'ispravno', true)));"
karantena() { echo "select case when (select status from public.oprema where id = '$1') <> 'KARANTENA' then 'karantena je izgubljena' end"; }
par "dva izravna izdavanja obrnutim redom" "select 1" ZB-UZE-001 \
  "$O select public.zaduzi_vise(array['ZB-UZE-001', 'ZB-UZE-003'], '$ANA', current_date + 3, 'A');" \
  "$A select public.zaduzi_vise(array['ZB-UZE-003', 'ZB-UZE-001'], '$MARKO', current_date + 3, 'B');" ""
par "izdavanje i zahtjev obrnutim redom" "select 1" ZB-UZE-001 \
  "$O select public.zaduzi_vise(array['ZB-UZE-001', 'ZB-UZE-003'], '$ANA', current_date + 3, 'A');" \
  "$M select public.zatrazi_vise(array['ZB-UZE-003', 'ZB-UZE-001'], current_date + 2, 'B');" ""
par "dva zahtjeva obrnutim redom" "select 1" ZB-UZE-001 \
  "$M select public.zatrazi_vise(array['ZB-UZE-001', 'ZB-UZE-003'], current_date + 2, 'A');" \
  "$N select public.zatrazi_vise(array['ZB-UZE-003', 'ZB-UZE-001'], current_date + 2, 'B');" ""
par "povrat i prijava istog komada" "$IZDANO3" ZB-UZE-003 "$O $POVRAT" \
  "$M select public.prijavi_dogadaj('ZB-UZE-003', current_date, 'Plašt prerezan');" "$(karantena ZB-UZE-003)"
par "povrat kompleta i prijava dijela" "$IZDAN_KPL" ZB-KPL-001 "$O $POVRAT" \
  "$M select public.prijavi_dogadaj('ZB-KAR-001', current_date, 'Opruga');" "$(karantena ZB-KAR-001)"
par "povrat kompleta i prijava kompleta" "$IZDAN_KPL" ZB-KAR-001 "$O $POVRAT" \
  "$M select public.prijavi_dogadaj('ZB-KPL-001', current_date, 'Torba poderana');" "$(karantena ZB-KPL-001)"
echo "✓ parovi istodobnih radnji: bez zastoja, a karantena se ne gubi"
