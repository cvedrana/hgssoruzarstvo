-- Sigurnost i podaci (korak 2, 3, 5 i 6 plana poboljšanja, 8. 12. 2026.).

-- Pročelnik: ulogu i njegov račun mijenja samo pročelnik.
select t.kao('oruzar@test.hr');
select t.greska($$ update public.clanovi set uloga = 'procelnik' where email = 'oruzar@test.hr' $$,
  'samo pročelnik', 'oružar si ne može dati ulogu pročelnika');
select t.greska($$ update public.clanovi set uloga = 'procelnik' where email = 'clan@test.hr' $$,
  'samo pročelnik', 'oružar ne daje ulogu pročelnika ni drugome');
select t.greska($$ insert into public.clanovi (ime, email, uloga) values ('Novi Pročelnik', 'novi.procelnik@test.hr', 'procelnik') $$,
  'samo pročelnik', 'oružar ne dodaje pročelnika');
select t.greska($$ update public.clanovi set uloga = 'clan' where email = 'procelnik@test.hr' $$,
  'samo pročelnik', 'oružar ne oduzima ulogu pročelniku');
select t.greska($$ update public.clanovi set email = 'oruzar.drugi@test.hr' where email = 'procelnik@test.hr' $$,
  'samo pročelnik', 'oružar ne mijenja e-poštu pročelnika (preuzimanje računa)');
select t.greska($$ update public.clanovi set aktivan = false where email = 'procelnik@test.hr' $$,
  'samo pročelnik', 'oružar ne isključuje pročelnika');
update public.clanovi set ime = 'Ivo Oružar' where email = 'oruzar@test.hr';
update public.clanovi set velicine = '{"majica":"L"}'::jsonb where email = 'procelnik@test.hr';
reset role;
select t.ok((select velicine = '{"majica":"L"}'::jsonb from public.clanovi where email = 'procelnik@test.hr'),
  'oružar i dalje upisuje pročelnikove veličine');

select set_config('request.jwt.claims', '{}', true);
insert into auth.users (id, email) values ('00000000-0000-4000-8000-000000000007', 'oruzar2@test.hr');
insert into public.clanovi (id, ime, email, uloga, aktivan) values ('10000000-0000-4000-8000-000000000007', 'Drugi Oružar', 'oruzar2@test.hr', 'oruzar', true);
select t.kao('oruzar@test.hr');
select t.greska($$ update public.clanovi set email = 'moja.adresa@test.hr' where email = 'oruzar2@test.hr' $$,
  'samo pročelnik ili taj oružar', 'oružar ne mijenja e-poštu drugom oružaru');
reset role;

select t.kao('procelnik@test.hr');
update public.clanovi set uloga = 'procelnik' where email = 'oruzar@test.hr';
update public.clanovi set uloga = 'oruzar' where email = 'oruzar@test.hr';
update public.clanovi set email = 'oruzar2.nova@test.hr' where email = 'oruzar2@test.hr';
reset role;
select t.ok((select uloga = 'oruzar' from public.clanovi where email = 'oruzar@test.hr'), 'pročelnik daje i oduzima ulogu pročelnika');
select t.ok(exists (select 1 from public.clanovi where email = 'oruzar2.nova@test.hr'), 'pročelnik mijenja e-poštu oružaru');

-- prva prijava novog pročelnika i dalje radi (moj_profil povezuje račun s redom)
select set_config('request.jwt.claims', '{}', true);
insert into auth.users (id, email, email_confirmed_at) values ('00000000-0000-4000-8000-000000000008', 'novi.p@test.hr', now());
insert into public.clanovi (id, ime, email, uloga, aktivan) values ('10000000-0000-4000-8000-000000000008', 'Nova Pročelnica', 'novi.p@test.hr', 'procelnik', true);
select t.kao('novi.p@test.hr');
select t.ok((select count(*) = 1 from public.moj_profil()), 'novi pročelnik se prvi put prijavljuje i povezuje račun');
reset role;

-- Probni podaci: oznaku iz aplikacije nitko ne uključuje, a brisanje ostavlja trag u dnevniku.
select t.kao('oruzar@test.hr');
select t.greska($$ update public.postavke set vrijednost = 'true'::jsonb where kljuc = 'probni_podaci' $$,
  'samo u bazi', 'oružar ne uključuje probne podatke (inače bi mogao obrisati inventar)');
reset role;
select set_config('request.jwt.claims', '{}', true);   -- kao SQL Editor: bez prijavljenog korisnika
update public.postavke set vrijednost = 'true'::jsonb where kljuc = 'probni_podaci';
select t.kao('oruzar@test.hr');
select public.obrisi_probne_podatke();
reset role;
select t.ok((select count(*) = 0 from public.oprema), 'brisanje probnih podataka briše cijeli inventar');
select t.ok(exists (select 1 from public.dnevnik where redak = 'Obrisani probni podaci' and tko_ime = 'Ivo Oružar'),
  'u dnevniku piše tko je obrisao probne podatke');

-- Roba: veličina samo s popisa artikla; isti zahtjev se ne izdaje dvaput.
select t.kao('clan2@test.hr');
select t.greska($$ select public.zatrazi_robu(1, 'x'');alert(1);//', '') $$, 'te veličine nema', 'veličina mora biti s popisa artikla');
select public.zatrazi_robu(1, 'S', 'Novi član');
reset role;
select set_config('request.jwt.claims', '{}', true);
insert into public.roba_zaliha (artikl, velicina, kolicina) values (1, 'S', 5)
  on conflict (artikl, velicina) do update set kolicina = 5;
select t.kao('oruzar@test.hr');
select public.izdaj_robu(t.id('clan2@test.hr'), 1, 'S', 1, '',
  (select id from public.roba_zahtjevi where clan = t.id('clan2@test.hr') and status = 'CEKA'));
select t.greska($$ select public.izdaj_robu(t.id('clan2@test.hr'), 1, 'S', 1, '',
  (select id from public.roba_zahtjevi where clan = t.id('clan2@test.hr') order by id desc limit 1)) $$,
  'već riješen', 'isti zahtjev se ne izdaje dvaput (dvostruki dodir)');
reset role;
select t.ok((select kolicina from public.roba_zaliha where artikl = 1 and velicina = 'S') = 4, 'zaliha je skinuta samo jednom');

-- Fotografija uz zadužnicu: putanja samo u obliku koji slaže aplikacija.
select t.greska($$ insert into public.zaduznice_slike (zaduznica, clan_id, vrsta, put)
  values (gen_random_uuid(), t.id('clan@test.hr'), 'UZETO', t.id('clan@test.hr') || '/x'');alert(1);//.jpg') $$,
  'zaduznice_slike_put_oblik', 'putanja fotografije ne može sadržavati navodnike ni kod');

-- Nabava: poveznica samo kao web adresa.
select t.kao('oruzar@test.hr');
select t.greska($$ insert into public.nabava_plan (naziv, poveznica) values ('Nešto', 'javascript:alert(1)') $$,
  'nabava_plan_poveznica_web', 'poveznica ne može biti javascript:');
insert into public.nabava_plan (naziv, poveznica) values ('Petzl Grigri', 'https://www.petzl.com/');
reset role;
select t.ok(exists (select 1 from public.nabava_plan where poveznica = 'https://www.petzl.com/'), 'obična web adresa prolazi');

-- Nalazi neovisnog pregleda (8. 12.): zaobilaženja koja su ostala nakon prvog ispravka.
-- 1. Preimenovanjem ključeva oružar je mogao ipak uključiti probne podatke.
select set_config('request.jwt.claims', '{}', true);
update public.postavke set vrijednost = 'false'::jsonb where kljuc = 'probni_podaci';
select t.kao('oruzar@test.hr');
insert into public.postavke (kljuc, vrijednost) values ('pomocna', 'true'::jsonb);
select t.greska($$ update public.postavke set kljuc = 'probni_podaci_stari' where kljuc = 'probni_podaci' $$,
  'ključ postavke', 'oružar ne preimenuje postavke (zaobilaženje zaštite probnih podataka)');
reset role;

-- 2. Nepovezan red pročelnika nitko ne povezuje sa svojim računom, osim prve prijave kroz moj_profil().
select set_config('request.jwt.claims', '{}', true);
insert into public.clanovi (id, ime, email, uloga, aktivan) values ('10000000-0000-4000-8000-000000000009', 'Treći Pročelnik', 'p3@test.hr', 'procelnik', true);
select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-000000000001', 'role', 'authenticated')::text, true);
select t.greska($$ update public.clanovi set user_id = '00000000-0000-4000-8000-000000000001' where email = 'p3@test.hr' $$,
  'samo pročelnik', 'oružar ne povezuje nepovezan red pročelnika sa svojim računom');
select set_config('request.jwt.claims', '{}', true);

-- 3. Spuštanjem drugog oružara u člana zaobilazila se zaštita njegove e-pošte i lozinke.
select set_config('request.jwt.claims', '{}', true);
insert into public.clanovi (id, ime, email, uloga, aktivan) values ('10000000-0000-4000-8000-000000000010', 'Četvrti Oružar', 'o4@test.hr', 'oruzar', true);
select t.kao('oruzar@test.hr');
select t.greska($$ update public.clanovi set uloga = 'clan' where email = 'o4@test.hr' $$,
  'samo pročelnik ili on sam', 'oružar ne spušta drugog oružara u člana');
reset role;

-- 5. Izdavanje zamjenskog artikla zatvara zahtjev.
select set_config('request.jwt.claims', '{}', true);
insert into public.roba_artikli (id, naziv, mjera, velicine, kroj) overriding system value values (2, 'HGSS majica kratki rukav, ženski kroj', 'majica', array['S','M'], 'Z');
insert into public.roba_zaliha (artikl, velicina, kolicina) values (2, 'M', 3);
select t.kao('clan2@test.hr');
select public.zatrazi_robu(1, 'M', 'Zamjena');
reset role;
select t.kao('oruzar@test.hr');
select public.izdaj_robu(t.id('clan2@test.hr'), 2, 'M', 1, 'Muške nema',
  (select id from public.roba_zahtjevi where clan = t.id('clan2@test.hr') and status = 'CEKA'));
reset role;
select t.ok((select count(*) = 0 from public.roba_zahtjevi where clan = t.id('clan2@test.hr') and status = 'CEKA'),
  'izdavanje zamjenskog artikla zatvara zahtjev');
