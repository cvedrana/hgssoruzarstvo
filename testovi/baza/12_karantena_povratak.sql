-- Povratak u uporabu (nalazi pregleda PR-a #19): sigurnosna oprema vraća se samo ispravnim pregledom koji nije
-- stariji od prijave ili servisa, a komplet iz karantene tek kad je pregledana i sigurnosna oprema u njemu.
-- Cijela datoteka je jedna transakcija, pa su sva vremena upisa ista; redoslijed se provjerava po datumima.

-- 1. Iz karantene nema zaobilaznog puta: ni u akciju, ni preko servisa, ni s pregleda bez pregleda.
select t.kao('clan@test.hr');
select public.prijavi_dogadaj('ZB-UZE-001', public.danas(), 'Pad na vježbi');
reset role;
select set_config('request.jwt.claims', '{}', true);
select t.kao('oruzar@test.hr');
select t.greska($$ select public.postavi_status('ZB-UZE-001', 'U AKCIJI') $$, 'ispravnim pregledom',
  'sigurnosna oprema iz karantene ne ide ravno u akciju');
select t.greska($$ select public.postavi_status('ZB-UZE-001', 'NA PREGLEDU') $$, 'pregledom na svojoj kartici ili rashodom',
  'iz karantene ni ručno na pregled (pa skupnim pregledom natrag)');
select t.greska($$ select public.postavi_status('ZB-UZE-001', 'NA SERVISU') $$, 'pregledom na svojoj kartici ili rashodom',
  'iz karantene ni ručno na servis');
select public.upisi_pregled('ZB-UZE-001', public.danas(), 'Ivo Oružar', 'ZA SERVIS', 'Plašt oštećen');
select t.greska($$ select public.postavi_status('ZB-UZE-001', 'NA STANJU') $$, 'ispravnim pregledom',
  'ni preko servisa natrag u uporabu bez pregleda');
select public.upisi_servis('ZB-UZE-001', public.danas(), null, 'Zamijenjen plašt');
reset role;
select set_config('request.jwt.claims', '{}', true);
select t.ok((select status = 'NA PREGLEDU' from public.oprema where id = 'ZB-UZE-001'), 'nakon servisa sigurnosna oprema čeka pregled');
select t.ok((select pregled_od = public.danas() from public.oprema_stanje where id = 'ZB-UZE-001'),
  'pogled kaže od kojeg datuma pregled vraća komad u uporabu');
select t.kao('oruzar@test.hr');
select t.greska($$ select public.postavi_status('ZB-UZE-001', 'NA STANJU') $$, 'ispravnim pregledom',
  'komad koji čeka pregled ne vraća se bez pregleda');

-- 2. Pregled stariji od servisa ostaje u povijesti, ali ne vraća komad u uporabu.
select public.upisi_pregled('ZB-UZE-001', public.danas() - 3, 'Ivo Oružar', 'ISPRAVNO', 'Upis s papira');
reset role;
select set_config('request.jwt.claims', '{}', true);
select t.ok((select status = 'NA PREGLEDU' from public.oprema where id = 'ZB-UZE-001'), 'stariji pregled ne vraća komad u uporabu');
select t.ok(t.broj($q$ select 1 from public.pregledi where oprema_id = 'ZB-UZE-001' and napomena = 'Upis s papira' $q$) = 1,
  'stariji pregled je ipak upisan u povijest');
select t.kao('oruzar@test.hr');
select public.upisi_pregled('ZB-UZE-001', public.danas(), 'Ivo Oružar', 'ISPRAVNO S NAPOMENOM', 'Plašt nov');
reset role;
select set_config('request.jwt.claims', '{}', true);
select t.ok((select status = 'NA STANJU' from public.oprema where id = 'ZB-UZE-001'), 'ispravan pregled s napomenom vraća komad u uporabu');

-- 3. Nalaz "za servis": nema povratka u uporabu bez novog pregleda, iako stari pregled još vrijedi.
select t.kao('oruzar@test.hr');
select public.upisi_pregled('ZB-UZE-003', public.danas(), 'Ivo Oružar', 'ZA SERVIS', 'Zapinje');
select t.greska($$ select public.postavi_status('ZB-UZE-003', 'NA STANJU') $$, 'ispravnim pregledom',
  'nakon nalaza za servis nema povratka u uporabu bez pregleda');
reset role;
select set_config('request.jwt.claims', '{}', true);

-- 4. Povrat "za rashod" stavlja komad u karantenu s razlogom, a ručna karantena također.
insert into public.zaduzenja (oprema_id, clan_id, clan_ime, od, rok, status)
values ('ZB-RAS-001', t.id('clan@test.hr'), 'Ana Članica', public.danas() - 2, public.danas() + 2, 'AKTIVNO');
select t.kao('oruzar@test.hr');
select public.razduzi_vise(array(select id from public.zaduzenja where oprema_id = 'ZB-RAS-001' and status = 'AKTIVNO'), 'ZA RASHOD');
select public.postavi_status('ZB-RAS-002', 'KARANTENA');
reset role;
select set_config('request.jwt.claims', '{}', true);
select t.ok((select status = 'KARANTENA' and prijava_opis = 'Vraćeno kao za rashod.' from public.oprema_stanje where id = 'ZB-RAS-001'),
  'povrat za rashod stavlja komad u karantenu i to piše kao razlog');
select t.ok((select prijava_opis like 'Oružar je komad izdvojio%' from public.oprema_stanje where id = 'ZB-RAS-002'),
  'ručna karantena ima svoj razlog');
select t.ok((select prijava_opis is null from public.oprema_stanje where id = 'ZB-UZE-001'),
  'komad koji više nije u karanteni nema razlog karantene');

-- 5. Komplet iz karantene vraća se tek kad je pregledana sigurnosna oprema u njemu.
select t.kao('clan@test.hr');
select public.prijavi_dogadaj('ZB-KPL-001', public.danas(), 'Torba pala u potok');
reset role;
select set_config('request.jwt.claims', '{}', true);
select t.kao('oruzar@test.hr');
select t.greska($$ select public.potvrdi_komplet('ZB-KPL-001') $$, 'u karanteni',
  '"Komplet je potpun" ne vrijedi za komplet u karanteni');
select t.greska($$ select public.postavi_status('ZB-KPL-001', 'NA STANJU') $$, 'ZB-KAR-001',
  'komplet iz karantene čeka pregled sigurnosne opreme u njemu (stari pregled od prije 10 dana ne vrijedi)');
select public.upisi_preglede(array['ZB-KAR-001'], public.danas(), 'Ivo Oružar', 'ISPRAVNO', 'Nakon pada torbe');
select public.postavi_status('ZB-KPL-001', 'NA STANJU');
reset role;
select set_config('request.jwt.claims', '{}', true);
select t.ok((select status = 'NA STANJU' from public.oprema where id = 'ZB-KPL-001'), 'nakon pregleda sadržaja komplet se vraća u uporabu');

-- 6. Komplet s dijelom u karanteni ne izdaje se.
select t.kao('clan@test.hr');
select public.prijavi_dogadaj('ZB-KAR-001', public.danas(), 'Karabiner pao s visine');
select t.greska($$ select public.zatrazi_vise(array['ZB-KPL-001'], public.danas() + 3, '') $$, 'karantena',
  'komplet s dijelom u karanteni ne izdaje se');
reset role;
select set_config('request.jwt.claims', '{}', true);

-- 7. Vrijeme ulaska u status postavlja samo baza. (U aplikaciji je svaki zahtjev zasebna transakcija,
--    pa oznaku radnje kroz funkciju ovdje treba ugasiti ručno.)
select set_config('oruzarna.rpc', '', true);
select t.kao('oruzar@test.hr');
update public.oprema set status_od = now() - interval '30 days' where id = 'ZB-KAC-001';
reset role;
select set_config('request.jwt.claims', '{}', true);
select t.ok((select status_od > now() - interval '1 day' from public.oprema where id = 'ZB-KAC-001'),
  'oružar ne može izravno pomaknuti vrijeme ulaska u status');
