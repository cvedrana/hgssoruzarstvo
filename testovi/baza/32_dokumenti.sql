-- Dokument uz pregled i servis (korak 58).

insert into storage.buckets (id, name) values ('dokumenti', 'dokumenti') on conflict do nothing;
select t.kao('clan@test.hr');
select t.greska($$ insert into storage.objects (bucket_id, name) values ('dokumenti', 'ZB-UZE-001/11111111-1111-1111-1111-111111111111.pdf') $$,
  'row-level security', 'član ne sprema dokumente');
reset role; select set_config('request.jwt.claims', '{}', true);

select t.kao('oruzar@test.hr');
select t.greska($$ insert into storage.objects (bucket_id, name) values ('dokumenti', 'NEMA-TOGA/11111111-1111-1111-1111-111111111111.pdf') $$,
  'row-level security', 'dokument samo pod oznakom postojećeg komada');
insert into storage.objects (bucket_id, name) values
  ('dokumenti', 'ZB-UZE-001/11111111-1111-1111-1111-111111111111.pdf'),
  ('dokumenti', 'ZB-KPL-001/22222222-2222-2222-2222-222222222222.jpg');
select public.upisi_pregled('ZB-UZE-001', public.danas(), 'Ivo', 'ISPRAVNO', '', null, null, 'ZB-UZE-001/11111111-1111-1111-1111-111111111111.pdf');
select t.ok((select dokument from public.pregledi where oprema_id = 'ZB-UZE-001' order by id desc limit 1)
  = 'ZB-UZE-001/11111111-1111-1111-1111-111111111111.pdf', 'pregled pamti dokument');
select t.greska($$ select public.upisi_pregled('ZB-UZE-002', public.danas(), 'Ivo', 'ISPRAVNO', '', null, null,
  'ZB-UZE-001/11111111-1111-1111-1111-111111111111.pdf') $$, 'Dokument nije spremljen', 'dokument drugog komada se ne veže');
select t.greska($$ select public.upisi_servis('ZB-KPL-001', public.danas(), null, '', 'ZB-KPL-001/33333333-3333-3333-3333-333333333333.jpg') $$,
  'Dokument nije spremljen', 'dokument kojeg nema u spremištu se ne veže');
select public.upisi_servis('ZB-KPL-001', public.danas(), null, 'Servis', 'ZB-KPL-001/22222222-2222-2222-2222-222222222222.jpg');
select t.ok((select dokument from public.dogadaji where oprema_id = 'ZB-KPL-001' and vrsta = 'SERVIS' order by id desc limit 1)
  = 'ZB-KPL-001/22222222-2222-2222-2222-222222222222.jpg', 'servis pamti dokument');
select public.upisi_servis('ZB-KPL-001', public.danas(), null, 'Bez dokumenta');
select t.ok((select dokument is null from public.dogadaji where oprema_id = 'ZB-KPL-001' and opis = 'Bez dokumenta'), 'dokument nije obavezan');
reset role; select set_config('request.jwt.claims', '{}', true);

select t.kao('clan@test.hr');
select t.ok((select count(*) from storage.objects where bucket_id = 'dokumenti') = 2, 'član čita dokumente u povijesti komada');
select t.greska($$ select public.provjeri_dokument('ZB-UZE-001', 'x') $$, 'permission denied', 'provjera dokumenta nije dostupna aplikaciji');
reset role; select set_config('request.jwt.claims', '{}', true);
