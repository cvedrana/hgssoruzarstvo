-- Fotografija proizvoda (korak 60).

insert into storage.buckets (id, name) values ('proizvodi', 'proizvodi') on conflict do nothing;
select t.kao('clan@test.hr');
select t.greska($$ insert into storage.objects (bucket_id, name) values ('proizvodi', '11111111-1111-1111-1111-111111111111.jpg') $$,
  'row-level security', 'član ne sprema fotografije proizvoda');
select t.greska($$ select public.postavi_sliku_proizvoda('Kaciga', '', '', '11111111-1111-1111-1111-111111111111.jpg') $$,
  'samo oružar', 'član ne postavlja fotografiju proizvoda');
reset role; select set_config('request.jwt.claims', '{}', true);

select t.kao('oruzar@test.hr');
insert into storage.objects (bucket_id, name) values
  ('proizvodi', '11111111-1111-1111-1111-111111111111.jpg'), ('proizvodi', '22222222-2222-2222-2222-222222222222.jpg');
select t.ok(public.postavi_sliku_proizvoda(' Petzl Vertex Vent Helmet ', 'Petzl', '', '11111111-1111-1111-1111-111111111111.jpg') is null,
  'prva fotografija nema prethodnu');
select t.ok(public.postavi_sliku_proizvoda('petzl vertex vent helmet', 'PETZL', null, '22222222-2222-2222-2222-222222222222.jpg')
  = '11111111-1111-1111-1111-111111111111.jpg', 'isti proizvod (bez obzira na velika slova i razmake) mijenja sliku i vraća staru');
select t.ok((select count(*) from public.proizvodi_slike) = 1, 'jedna fotografija po proizvodu');
select t.greska($$ select public.postavi_sliku_proizvoda('Kaciga', '', '', '33333333-3333-3333-3333-333333333333.jpg') $$,
  'nije spremljena', 'fotografija koje nema u spremištu se ne veže');
reset role; select set_config('request.jwt.claims', '{}', true);

select t.admin_novi('stanica@test.hr', 'lozinka-za-testove');
insert into public.clanovi (id, user_id, email, ime, uloga, aktivan)
select '10000000-0000-4000-8000-0000000000aa', id, 'stanica@test.hr', 'Stanica', 'stanica', true from auth.users where email = 'stanica@test.hr';
select t.kao('stanica@test.hr');
select t.ok((select count(*) from public.proizvodi_slike) = 1 and (select count(*) from storage.objects where bucket_id = 'proizvodi') = 2,
  'tablet u stanici vidi fotografije proizvoda');
reset role; select set_config('request.jwt.claims', '{}', true);

select t.kao('clan@test.hr');
select t.ok((select put from public.proizvodi_slike where kljuc = public.kljuc_proizvoda('Petzl Vertex Vent Helmet', 'Petzl', ''))
  = '22222222-2222-2222-2222-222222222222.jpg', 'član vidi fotografiju proizvoda');
select t.greska($$ insert into public.proizvodi_slike (kljuc, naziv, put) values ('x', 'x', '44444444-4444-4444-4444-444444444444.jpg') $$,
  'permission denied', 'član ne upisuje u tablicu izravno');
reset role; select set_config('request.jwt.claims', '{}', true);

select t.kao('oruzar@test.hr');
select t.ok(public.postavi_sliku_proizvoda('Petzl Vertex Vent Helmet', 'Petzl', '', null) = '22222222-2222-2222-2222-222222222222.jpg',
  'micanje fotografije vraća sliku za brisanje');
select t.ok(not exists (select 1 from public.proizvodi_slike), 'fotografija je maknuta');
reset role; select set_config('request.jwt.claims', '{}', true);
