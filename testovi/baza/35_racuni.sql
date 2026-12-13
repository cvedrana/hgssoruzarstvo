-- Fotografija računa uz blagajnu (korak 61).

insert into storage.buckets (id, name) values ('racuni', 'racuni') on conflict do nothing;
select t.kao('oruzar@test.hr');
select t.greska($$ insert into storage.objects (bucket_id, name) values ('racuni', '11111111-1111-1111-1111-111111111111.jpg') $$,
  'row-level security', 'oružar bez prava na blagajnu ne sprema račune');
reset role; select set_config('request.jwt.claims', '{}', true);

select t.kao('procelnik@test.hr');
select public.blagajna_upis('POCETNO', 10000);
insert into storage.objects (bucket_id, name) values
  ('racuni', '11111111-1111-1111-1111-111111111111.jpg'), ('racuni', '22222222-2222-2222-2222-222222222222.jpg');
select public.blagajna_upis('TROSAK', 2000, null, 'Gorivo', null, null, null, '11111111-1111-1111-1111-111111111111.jpg');
select t.ok((select racun from public.blagajna where vrsta = 'TROSAK') = '11111111-1111-1111-1111-111111111111.jpg', 'trošak pamti račun');
select t.greska($$ select public.blagajna_upis('TROSAK', 100, null, 'Opet', null, null, null, '11111111-1111-1111-1111-111111111111.jpg') $$,
  'nije spremljena', 'isti račun ne ide uz dva upisa');
select t.greska($$ select public.blagajna_upis('UPLATA', 100, null, '', null, null, null, '22222222-2222-2222-2222-222222222222.jpg') $$,
  'uz trošak ili obračun', 'račun samo uz trošak ili obračun');
select t.greska($$ select public.blagajna_upis('TROSAK', 100, null, 'X', null, null, null, '33333333-3333-3333-3333-333333333333.jpg') $$,
  'nije spremljena', 'račun kojeg nema u spremištu se ne veže');
delete from storage.objects where bucket_id = 'racuni' and name = '11111111-1111-1111-1111-111111111111.jpg';
select t.ok(exists (select 1 from storage.objects where name = '11111111-1111-1111-1111-111111111111.jpg'), 'račun uz upis se ne briše');
delete from storage.objects where bucket_id = 'racuni' and name = '22222222-2222-2222-2222-222222222222.jpg';
select t.ok(not exists (select 1 from storage.objects where name = '22222222-2222-2222-2222-222222222222.jpg'), 'račun koji nije uz upis briše se');
reset role; select set_config('request.jwt.claims', '{}', true);

select t.kao('clan@test.hr');
select t.ok(not exists (select 1 from storage.objects where bucket_id = 'racuni'), 'član bez prava ne vidi račune');
reset role; select set_config('request.jwt.claims', '{}', true);
