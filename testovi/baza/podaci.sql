-- Probni podaci za testove baze i preglednika. Svaki slučaj iz pravila ima svoj komad.

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select v.id::uuid, 'authenticated', 'authenticated', v.email,
       extensions.crypt('lozinka-za-testove', extensions.gen_salt('bf', 4)), now(),
       '{"provider":"email"}'::jsonb, '{}'::jsonb, now(), now()
from (values
  ('00000000-0000-4000-8000-000000000001', 'oruzar@test.hr'),
  ('00000000-0000-4000-8000-000000000002', 'procelnik@test.hr'),
  ('00000000-0000-4000-8000-000000000003', 'clan@test.hr'),
  ('00000000-0000-4000-8000-000000000004', 'clan2@test.hr'),
  ('00000000-0000-4000-8000-000000000005', 'bivsi@test.hr'),
  ('00000000-0000-4000-8000-000000000006', 'nepoznat@test.hr')   -- ima račun, ali nije na popisu članova
) as v(id, email);

insert into public.clanovi (id, user_id, email, ime, uloga, aktivan, spol) values
  ('10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', 'oruzar@test.hr',    'Ivo Oružar',      'oruzar',    true,  'M'),
  ('10000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000002', 'procelnik@test.hr', 'Petra Pročelnik', 'procelnik', true,  'Z'),
  ('10000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000003', 'clan@test.hr',      'Ana Članica',     'clan',      true,  'Z'),
  ('10000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000004', 'clan2@test.hr',     'Marko Član',      'clan',      true,  'M'),
  ('10000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-000000000005', 'bivsi@test.hr',     'Bivši Član',      'clan',      false, 'M');

insert into public.mjesta (id, zona, naziv, vrsta) values
  ('R-UZE', 'Z1', 'Zid s užadi', 'zid'),
  ('R-RAS', 'Z6', 'Regal tehnika', 'regal'),
  ('R-AKCIJA', 'Z0', 'Regal za akciju', 'regal');

-- Komad se upisuje kroz okidač, pa status uvijek krene od NA STANJU.
insert into public.oprema (id, kat, naziv, proizvodac, zona, mjesto_id, psa, dat_proiz, vijek, vrijednost, nabava) values
  ('ZB-UZE-001', 'UZE', 'Edelrid Performance Static 10.5 mm, 60 m', 'Edelrid', 'Z1', 'R-UZE', true, date '2023-03-01', 10, 180, date '2023-04-01'),
  ('ZB-UZE-002', 'UZE', 'Edelrid Performance Static 10.5 mm, 60 m', 'Edelrid', 'Z1', 'R-UZE', true, date '2022-03-01', 10, 180, date '2022-04-01'),
  ('ZB-UZE-003', 'UZE', 'Beal Industrie 11 mm, 50 m', 'Beal', 'Z1', 'R-UZE', true, date '2023-01-01', 10, 150, null),
  ('ZB-KAC-001', 'KAC', 'Petzl Vertex Vent Helmet', 'Petzl', 'Z1', 'R-UZE', true, null, 10, 120, null),
  ('ZB-RAS-001', 'RAS', 'Petzl Duo S Headlamp', 'Petzl', 'Z6', 'R-RAS', false, null, 0, 300, date '2024-01-01'),
  ('ZB-RAS-002', 'RAS', 'Petzl Duo S Headlamp', 'Petzl', 'Z6', 'R-AKCIJA', false, null, 0, 300, null),
  ('ZB-KPL-001', 'KPL', 'Torba za tehničko spašavanje', '', 'Z6', 'R-RAS', false, null, 0, 0, null),
  ('ZB-KPL-002', 'KPL', 'Torba s neispravnim sadržajem', '', 'Z6', 'R-RAS', false, null, 0, 0, null);
insert into public.oprema (id, kat, naziv, zona, psa, dat_proiz, vijek, komplet) values
  ('ZB-KAR-001', 'KAR', 'Petzl Am''D Carabiner', 'Z6', true, date '2023-01-01', 0, 'ZB-KPL-001'),
  ('ZB-KAR-002', 'KAR', 'Petzl Am''D Carabiner', 'Z6', true, date '2023-01-01', 0, 'ZB-KPL-002');

insert into public.pregledi (oprema_id, datum, pregledao, nalaz) values
  ('ZB-UZE-001', public.danas() - 30,  'Ivo Oružar', 'ISPRAVNO'),
  ('ZB-UZE-002', public.danas() - 430, 'Ivo Oružar', 'ISPRAVNO'),   -- pregled stariji od 12 mjeseci
  ('ZB-UZE-003', public.danas() - 200, 'Ivo Oružar', 'ISPRAVNO'),
  ('ZB-KAR-001', public.danas() - 10,  'Ivo Oružar', 'ISPRAVNO');   -- ZB-KAR-002 nema pregled

insert into public.roba_artikli (id, naziv, mjera, velicine) overriding system value values
  (1, 'HGSS majica kratki rukav', 'majica', array['S','M','L','XL']);
insert into public.roba_zaliha (artikl, velicina, kolicina) values (1, 'M', 2), (1, 'L', 0);

insert into public.potrosno (id, naziv, kol, min_kol, zona) values ('PO-RUKAVICE', 'Rukavice nitrilne', 40, 50, 'Z8');
insert into public.rokovi (id, naziv, vrsta, rok, zona) values ('RK-AED-01', 'AED elektrode', 'lijek', public.danas() + 20, 'Z0');
insert into public.postavke (kljuc, vrijednost) values ('tlocrt', '{"katovi":[]}'::jsonb) on conflict (kljuc) do nothing;
