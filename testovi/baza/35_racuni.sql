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

-- zaključenje predujma s računom; tablet u stanici i blagajnik kojemu je pravo oduzeto ne vide račune (pregled PR-a #105)
select t.kao('procelnik@test.hr');
insert into storage.objects (bucket_id, name) values ('racuni', '44444444-4444-4444-4444-444444444444.jpg');
select public.blagajna_upis('PREDUJAM', 3000, null, '', t.id('clan@test.hr'));
select public.blagajna_upis('ZAKLJUCENJE', 0, null, 'Izgubljen dio računa', null,
  (select id from public.blagajna where vrsta = 'PREDUJAM' order by id desc limit 1), 2500, '44444444-4444-4444-4444-444444444444.jpg');
select t.ok((select racun from public.blagajna where vrsta = 'ZAKLJUCENJE') = '44444444-4444-4444-4444-444444444444.jpg', 'zaključenje pamti račun');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.admin_novi('stanica@test.hr', 'lozinka-za-testove');
insert into public.clanovi (id, user_id, email, ime, uloga, aktivan)
select '10000000-0000-4000-8000-0000000000aa', id, 'stanica@test.hr', 'Stanica', 'stanica', true from auth.users where email = 'stanica@test.hr';
select t.kao('stanica@test.hr');
select t.ok(not exists (select 1 from storage.objects where bucket_id = 'racuni'), 'tablet u stanici ne vidi račune');
reset role; select set_config('request.jwt.claims', '{}', true);
update public.clanovi set blagajna = true where id = t.id('clan@test.hr');
select t.kao('clan@test.hr');
select t.ok(exists (select 1 from storage.objects where bucket_id = 'racuni'), 'član s pravom na blagajnu vidi račune');
reset role; select set_config('request.jwt.claims', '{}', true);
update public.clanovi set blagajna = false where id = t.id('clan@test.hr');
select t.kao('clan@test.hr');
select t.ok(not exists (select 1 from storage.objects where bucket_id = 'racuni'), 'kad mu se pravo oduzme, više ih ne vidi');
reset role; select set_config('request.jwt.claims', '{}', true);
