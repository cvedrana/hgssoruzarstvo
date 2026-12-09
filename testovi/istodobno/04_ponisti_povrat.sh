#!/usr/bin/env bash
# Poništavanje povrata dvaju komada istodobno sa zahtjevom člana za iste komade obrnutim redom: bez zastoja (pregled
# PR-a #73: poništavanje više ne pojačava zaključavanje komada). Samo na ovoj kopiji baze okidač uspori poništavanje
# nakon prvog komada, kao da je povrat velik.
set -u; cd "$(dirname "$0")"; source ./zajednicko.sh
svjeza_baza
"${PSQL[@]}" -d "$DB" >/dev/null <<SQL
create function public.zz_uspori() returns trigger language plpgsql as \$\$
begin if current_setting('test.uspori', true) = new.id::text then perform pg_sleep(2); end if; return null; end \$\$;
create trigger zz_uspori after update on public.zaduzenja for each row execute function public.zz_uspori();
$(kao $ORUZAR)
select public.zaduzi_vise(array['ZB-UZE-001', 'ZB-UZE-003'], '$ANA', current_date + 3, 'Vježba');
select public.zaprimi_povrat((select jsonb_agg(jsonb_build_object('id', id, 'ispravno', true)) from public.zaduzenja where status = 'AKTIVNO'));
SQL
Z1=$(sql "select id from public.zaduzenja where oprema_id = 'ZB-UZE-001' and status = 'VRACENO'")
Z3=$(sql "select id from public.zaduzenja where oprema_id = 'ZB-UZE-003' and status = 'VRACENO'")
# poništavanje je zaključalo komade i stoji u usporenom okidaču (pg_sleep) kad član pošalje zahtjev
CEKAJ="wait_event = 'PgSleep'" pokreni ponisti "$(kao $ORUZAR) select set_config('test.uspori', '$Z3', false); select public.ponisti_povrat(array[$Z3, $Z1]);"
pokreni zahtjev "$(kao $MARKO_AUTH) select public.zatrazi_vise(array['ZB-UZE-001', 'ZB-UZE-003'], current_date + 2, 'Vježba');"
wait
bez_zastoja "poništavanje povrata i zahtjev"
echo "✓ poništavanje povrata istodobno sa zahtjevom člana"
