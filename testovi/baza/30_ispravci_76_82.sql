-- Ispravci nakon neovisnog pregleda PR-ova #76 do #82.

-- fotografije: granica 12 vrijedi po zadužnici, a ne za sve članove fotografije; 50 na dan po članu
insert into storage.buckets (id, name) values ('zaduznice', 'zaduznice') on conflict do nothing;
select t.kao('clan@test.hr');
select public.zatrazi_vise(array['ZB-RAS-001'], public.danas() + 3, 'A');
select public.zatrazi_vise(array['ZB-UZE-001'], public.danas() + 3, 'B');
reset role; select set_config('request.jwt.claims', '{}', true);
create temp table zz as select t.id('clan@test.hr')::text ana, t.id('oruzar@test.hr')::text ivo,
  (select zaduznica::text from public.zaduzenja where oprema_id = 'ZB-RAS-001' and status = 'ZAHTJEV') za,
  (select zaduznica::text from public.zaduzenja where oprema_id = 'ZB-UZE-001' and status = 'ZAHTJEV') zb;
grant select on zz to authenticated;
select t.kao('clan@test.hr');
insert into storage.objects (bucket_id, name) select 'zaduznice', ana || '/' || za || '/uzeto-1-' || g || '.jpg' from zz, generate_series(1, 12) g;
insert into storage.objects (bucket_id, name) select 'zaduznice', ana || '/' || zb || '/uzeto-1-0.jpg' from zz;
select t.ok(true, 'nakon 12 fotografija jedne zadužnice član sprema fotografiju uz drugu');
reset role; select set_config('request.jwt.claims', '{}', true);
insert into storage.objects (bucket_id, name) select 'zaduznice', ana || '/x/stara-' || g || '.jpg' from zz, generate_series(1, 37) g;   -- s 13 gore: 50
select t.kao('clan@test.hr');
select t.greska(format('insert into storage.objects (bucket_id, name) values (%L, %L)', 'zaduznice',
  (select ana || '/' || zb || '/uzeto-2-0.jpg' from zz)), 'row-level security', 'najviše 50 fotografija na dan po članu');
reset role; select set_config('request.jwt.claims', '{}', true);

-- zapis fotografije: oružar i uz tuđu otvorenu zadužnicu, najviše 12 po zadužnici
select t.kao('oruzar@test.hr');
insert into public.zaduznice_slike (zaduznica, vrsta, put) select za::uuid, 'UZETO', ivo || '/' || za || '/uzeto-1-0.jpg' from zz;
select t.ok(true, 'oružar zapisuje fotografiju uz članovu otvorenu zadužnicu, kao i spremište');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.kao('clan@test.hr');
insert into public.zaduznice_slike (zaduznica, vrsta, put) select za::uuid, 'UZETO', ana || '/' || za || '/uzeto-3-' || g || '.jpg' from zz, generate_series(1, 11) g;
select t.greska(format('insert into public.zaduznice_slike (zaduznica, vrsta, put) values (%L, %L, %L)', (select za from zz), 'UZETO',
  (select ana || '/' || za || '/uzeto-4-0.jpg' from zz)), 'row-level security', 'najviše 12 zapisa fotografija po zadužnici');
reset role; select set_config('request.jwt.claims', '{}', true);

-- ograničenja duljine su provjerena (ne "not valid"), pa stari red ne zapne
select t.ok((select bool_and(convalidated) from pg_constraint where conname in
  ('zaduzenja_svrha_duljina', 'roba_zahtjevi_duljina', 'obavijesti_pretplate_kljucevi', 'dogadaji_opis_duljina')), 'ograničenja duljine su provjerena');

-- dvije prijave komada na servisu: kad se obje odbace, komad je opet na servisu, a ne na mjestu
select t.kao('oruzar@test.hr');
select public.upisi_pregled('ZB-UZE-002', public.danas(), 'Ivo Oružar', 'ZA SERVIS', 'Treba servis');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.kao('clan@test.hr');
select public.prijavi_dogadaj('ZB-UZE-002', public.danas(), 'Pad');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.kao('clan2@test.hr');
select public.prijavi_dogadaj('ZB-UZE-002', public.danas(), 'Opet pad');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.kao('oruzar@test.hr');
select public.odbaci_prijavu(id, 'Zabuna') from public.dogadaji where oprema_id = 'ZB-UZE-002' and vrsta = 'DOGADAJ' order by id;
reset role; select set_config('request.jwt.claims', '{}', true);
select t.ok((select status = 'NA SERVISU' from public.oprema where id = 'ZB-UZE-002'), 'nakon odbacivanja obiju prijava komad je opet na servisu');

-- odbacuje se samo prijava člana; ručna karantena izlazi pregledom
select t.kao('oruzar@test.hr');
select public.postavi_status('ZB-RAS-002', 'KARANTENA');
select t.greska(format('select public.odbaci_prijavu(%s, %L)', (select id from public.dogadaji where oprema_id = 'ZB-RAS-002' order by id desc limit 1), 'x'),
  'nije prijava člana', 'karantena koju nije prijavio član ne odbacuje se');
-- nalaz KOMPLET POTPUN nije pregled ni kroz upis pregleda
select t.greska($$ select public.upisi_pregled('ZB-KAC-001', public.danas(), 'Ivo Oružar', 'KOMPLET POTPUN', '') $$, 'Nepoznat nalaz',
  'upis pregleda ne prima nalaz KOMPLET POTPUN');
select t.greska($$ select public.upisi_preglede(array['ZB-KAC-001'], public.danas(), 'Ivo Oružar', 'KOMPLET POTPUN', '') $$, 'Nepoznat nalaz',
  'ni skupni pregled');
reset role; select set_config('request.jwt.claims', '{}', true);

-- „Odbaci sve prijave“ uzima i stariju prijavu istog člana na istom komadu
select t.kao('clan@test.hr');
select public.prijavi_dogadaj('ZB-KAC-001', public.danas(), 'Prva');
reset role; select set_config('request.jwt.claims', '{}', true);
select set_config('oruzarna.rpc', '1', true);
update public.oprema set status_od = status_od - interval '2 hours' where id = 'ZB-KAC-001';
update public.dogadaji set upisano = upisano - interval '1 hour' where oprema_id = 'ZB-KAC-001';
select set_config('oruzarna.rpc', '', true);
select t.kao('clan@test.hr');
select public.prijavi_dogadaj('ZB-KAC-001', public.danas(), 'Druga');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.kao('oruzar@test.hr');
select t.ok(public.odbaci_prijave_clana(t.id('clan@test.hr'), now() - interval '1 minute', 'Zabuna') >= 2, 'odbačene su obje prijave člana na tom komadu');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.ok((select status <> 'KARANTENA' from public.oprema where id = 'ZB-KAC-001'), 'komad više nije u karanteni');
