#!/usr/bin/env bash
# Zahtjev člana istodobno s prijavom oštećenja istog komada: ne ostaje otvoren zahtjev za komad u karanteni
# (pregled PR-a #73: zahtjev drži komade FOR SHARE, pa prijava čeka njega ili on prijavu). Oba redoslijeda.
set -u; cd "$(dirname "$0")"; source ./zajednicko.sh
for red in zahtjev-prvi prijava-prva; do
  svjeza_baza
  sql "update public.pregledi set datum = public.danas() - 30 where oprema_id = 'ZB-UZE-002'" >/dev/null   # i ZB-UZE-002 je posudiv
  drzi ZB-UZE-002; sleep 0.5
  ZAHTJEV="$(kao $MARKO_AUTH) select public.zatrazi_vise(array['ZB-UZE-003', 'ZB-UZE-002'], current_date + 2, 'Vježba');"
  PRIJAVA="$(kao $ANA_AUTH) select public.prijavi_dogadaj('ZB-UZE-003', current_date, 'Plašt prerezan');"
  if [ $red = zahtjev-prvi ]; then pokreni zahtjev "$ZAHTJEV"; sleep 0.5; pokreni prijava "$PRIJAVA"
  else pokreni prijava "$PRIJAVA"; sleep 0.5; pokreni zahtjev "$ZAHTJEV"; fi
  wait
  bez_zastoja "zahtjev i prijava ($red)"
  [ -z "$(greska prijava)" ] || pao "zahtjev i prijava ($red): prijava nije prošla: $(greska prijava)"
  [ "$(sql "select status from public.oprema where id = 'ZB-UZE-003'")" = KARANTENA ] || pao "zahtjev i prijava ($red): komad nije u karanteni"
  [ "$(sql "select count(*) from public.zaduzenja where oprema_id = 'ZB-UZE-003' and status = 'ZAHTJEV'")" = 0 ] \
    || pao "zahtjev i prijava ($red): zahtjev za komad u karanteni ostao je otvoren"
done
echo "✓ zahtjev člana istodobno s prijavom oštećenja"
