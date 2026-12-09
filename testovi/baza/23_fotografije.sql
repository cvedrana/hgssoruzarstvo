-- Fotografije zadužnica (korak 35 plana): pravila spremišta (storage.objects, kanta "zaduznice"). Član sprema samo u
-- svoju mapu (prva mapa je njegov id) i vidi samo svoje fotografije; oružar vidi sve i jedini briše; neprijavljeni i
-- tablet u stanici ništa. Testni poslužitelj fotografije drži u memoriji, pa se pravila provjeravaju ovdje.

insert into storage.buckets (id, name) values ('zaduznice', 'zaduznice'), ('drugo', 'drugo') on conflict do nothing;
select t.ok((select not public from storage.buckets where id = 'zaduznice'), 'kanta za fotografije zadužnica nije javna');

select t.kao('clan@test.hr');
insert into storage.objects (bucket_id, name) values ('zaduznice', t.id('clan@test.hr') || '/z1/uzeto-1.jpg');
select t.ok(true, 'član sprema fotografiju u svoju mapu');
select t.greska($$ insert into storage.objects (bucket_id, name) values ('zaduznice', t.id('clan2@test.hr') || '/z2/uzeto-1.jpg') $$,
  'row-level security', 'član ne sprema u tuđu mapu');
select t.greska($$ insert into storage.objects (bucket_id, name) values ('zaduznice', 'uzeto-1.jpg') $$, 'row-level security', 'ni izvan mape');
select t.greska($$ insert into storage.objects (bucket_id, name) values ('drugo', t.id('clan@test.hr') || '/z1/x.jpg') $$,
  'row-level security', 'ni u drugu kantu');
reset role; select set_config('request.jwt.claims', '{}', true);

insert into storage.objects (bucket_id, name) values ('zaduznice', t.id('clan2@test.hr') || '/z2/uzeto-1.jpg');
select t.kao('clan@test.hr');
select t.ok(t.broj($q$ select 1 from storage.objects where bucket_id = 'zaduznice' $q$) = 1, 'član vidi samo svoju fotografiju');
delete from storage.objects where bucket_id = 'zaduznice';
reset role; select set_config('request.jwt.claims', '{}', true);
select t.ok((select count(*) from storage.objects where bucket_id = 'zaduznice') = 2, 'član ne briše fotografije, ni svoje');

select t.kao('oruzar@test.hr');
select t.ok(t.broj($q$ select 1 from storage.objects where bucket_id = 'zaduznice' $q$) = 2, 'oružar vidi sve fotografije');
select t.greska($$ insert into storage.objects (bucket_id, name) values ('zaduznice', t.id('clan@test.hr') || '/z1/uzeto-2.jpg') $$,
  'row-level security', 'oružar sprema samo u svoju mapu');
delete from storage.objects where bucket_id = 'zaduznice' and name like '10000000-0000-4000-8000-000000000004/%';
reset role; select set_config('request.jwt.claims', '{}', true);
select t.ok((select count(*) from storage.objects where bucket_id = 'zaduznice') = 1, 'oružar briše fotografiju');

-- tablet u stanici: nije član, pa ništa ne vidi ni ne sprema u svoje ime
select t.admin_novi('stanica@test.hr', 'lozinka-za-testove');
insert into public.clanovi (id, user_id, email, ime, uloga, aktivan)
select '10000000-0000-4000-8000-0000000000aa', id, 'stanica@test.hr', 'Stanica', 'stanica', true from auth.users where email = 'stanica@test.hr';
select t.kao('stanica@test.hr');
select t.ok(t.broj($q$ select 1 from storage.objects $q$) = 0, 'tablet ne vidi fotografije');
select t.greska($$ insert into storage.objects (bucket_id, name) values ('zaduznice', '10000000-0000-4000-8000-0000000000aa/z/x.jpg') $$,
  'row-level security', 'tablet ne sprema fotografije');
reset role; select set_config('request.jwt.claims', '{}', true);

select t.anonimno();
select t.greska($$ select 1 from storage.objects $$, 'permission denied', 'neprijavljeni ne čita spremište');
reset role; select set_config('request.jwt.claims', '{}', true);
