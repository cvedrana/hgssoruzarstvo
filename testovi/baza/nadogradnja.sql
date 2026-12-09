-- Dodatni probni podaci za test nadogradnje (testovi/baza.sh): zaduženja, povrat, zahtjev, prijava oštećenja,
-- blagajna i dežurstvo, upisani kroz funkcije ove sheme kao u aplikaciji. Test nadogradnje ovu datoteku uzima iz
-- stare grane, pa uvijek odgovara staroj shemi. Test 24_nadogradnja_podaci.sql pazi da radi s trenutnom.
select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-000000000001', 'role', 'authenticated')::text, false);
set role authenticated;
select public.zaduzi_vise(array['ZB-RAS-001'], '10000000-0000-4000-8000-000000000003', public.danas() + 7, 'Vježba');
select public.zaduzi_vise(array['ZB-UZE-001'], '10000000-0000-4000-8000-000000000004', public.danas() + 7, 'Akcija');
select public.zaprimi_povrat(jsonb_build_array(jsonb_build_object('id',
  (select id from public.zaduzenja where oprema_id = 'ZB-RAS-001' and status = 'AKTIVNO'), 'ispravno', true)));
reset role;
select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-000000000003', 'role', 'authenticated')::text, false);
set role authenticated;
select public.zatrazi_vise(array['ZB-RAS-001'], public.danas() + 3, 'Vikend na Ivanščici');
reset role;
select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-000000000004', 'role', 'authenticated')::text, false);
set role authenticated;
select public.prijavi_dogadaj('ZB-UZE-001', public.danas(), 'Oštećenje: plašt prerezan');
reset role;
select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-000000000002', 'role', 'authenticated')::text, false);
set role authenticated;
select public.blagajna_upis('POCETNO', 50000, null, 'Stanje iz bilježnice');
select public.blagajna_upis('UPLATA', 10000, null, 'Donacija');
insert into public.dezurstva (datum, naziv, sudionici, trosak) values (public.danas() - 3, 'Dežurstvo na Ivanščici', 'Ana, Marko', 120);
reset role;
select set_config('request.jwt.claims', '{}', false);
