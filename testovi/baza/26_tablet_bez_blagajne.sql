-- Tablet bez blagajne i odluka admina (korak 40): PIN od 4 znamenke na tabletu ne otvara blagajnu, dežurstva ni
-- odobravanje nabave (tko vidi PIN, ne bi smio raditi s novcem ni odlukama u tuđe ime). Na svom mobitelu sve ostaje.
-- Račun tableta otvara i mijenja samo admin.

update public.clanovi set blagajna = true where email = 'clan2@test.hr';
select t.kao('procelnik@test.hr');
select public.blagajna_upis('POCETNO', 10000, null, 'Stanje iz bilježnice');
reset role; select set_config('request.jwt.claims', '{}', true);
insert into public.nabava_plan (naziv, kolicina, cijena) values ('Uže 60 m', 1, 180);
select id as nabava from public.nabava_plan where naziv = 'Uže 60 m' \gset

-- admin PIN-om na tabletu
insert into privatno.tablet_sesije (session_id, clan_id) values ('20000000-0000-4000-8000-000000000011', t.id('procelnik@test.hr'));
select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-000000000002', 'role', 'authenticated',
  'session_id', '20000000-0000-4000-8000-000000000011')::text, true);
set local role authenticated;
select t.ok(not public.smije_blagajnu(), 'admin na tabletu nema blagajnu');
select t.greska($$ select public.blagajna_upis('UPLATA', 500, null, 'Donacija') $$, 'Blagajnu vode', 'ni ne upisuje u nju');
select t.ok((select count(*) = 0 from public.blagajna), 'ni ne vidi knjigu');
select t.greska($$ insert into public.dezurstva (datum, naziv, sudionici, trosak) values (public.danas(), 'Dežurstvo', 'A, B', 100) $$, null,
  'ni ne upisuje dežurstvo');
select t.greska(format($$ update public.nabava_plan set status = 'ODOBRENO' where id = %s $$, :nabava), 'tabletu', 'ni ne odobrava nabavu');
select t.greska(format($$ update public.nabava_plan set status = 'ODBIJENO', odgovor = 'Nema novca' where id = %s $$, :nabava), 'tabletu', 'ni ne odbija');
reset role; select set_config('request.jwt.claims', '{}', true);

-- blagajnik PIN-om na tabletu
insert into privatno.tablet_sesije (session_id, clan_id) values ('20000000-0000-4000-8000-000000000013', t.id('clan2@test.hr'));
select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-000000000004', 'role', 'authenticated',
  'session_id', '20000000-0000-4000-8000-000000000013')::text, true);
set local role authenticated;
select t.ok(not public.smije_blagajnu(), 'član s pravom na blagajnu na tabletu nema blagajnu');
select t.greska($$ select public.blagajna_upis('UPLATA', 500, null, 'Članarine') $$, 'Blagajnu vode', 'ni ne upisuje u nju');
reset role; select set_config('request.jwt.claims', '{}', true);

-- isti ljudi na svom mobitelu: sve kao prije
select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-000000000004', 'role', 'authenticated',
  'session_id', '20000000-0000-4000-8000-000000000014')::text, true);
set local role authenticated;
select t.ok(public.smije_blagajnu(), 'na svom mobitelu blagajnik ima blagajnu');
select public.blagajna_upis('UPLATA', 500, null, 'Članarine');
reset role; select set_config('request.jwt.claims', '{}', true);
select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-000000000002', 'role', 'authenticated',
  'session_id', '20000000-0000-4000-8000-000000000012')::text, true);
set local role authenticated;
select t.ok(public.smije_blagajnu() and (select count(*) = 2 from public.blagajna), 'admin na svom mobitelu vidi knjigu');
update public.nabava_plan set status = 'ODOBRENO' where id = :nabava;
reset role; select set_config('request.jwt.claims', '{}', true);
select t.ok((select status = 'ODOBRENO' from public.nabava_plan where id = :nabava), 'i odobrava nabavu');

-- račun tableta: samo admin
select t.kao('oruzar@test.hr');
select t.greska($$ insert into public.clanovi (email, ime, uloga) values ('tablet2@test.hr', 'Tablet 2', 'stanica') $$, 'admin',
  'oružar ne otvara račun tableta');
select t.greska($$ update public.clanovi set uloga = 'stanica' where email = 'clan@test.hr' $$, 'admin', 'ni ne pretvara člana u tablet');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.kao('procelnik@test.hr');
insert into public.clanovi (email, ime, uloga) values ('tablet2@test.hr', 'Tablet 2', 'stanica');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.ok(exists (select 1 from public.clanovi where email = 'tablet2@test.hr' and uloga = 'stanica'), 'admin otvara račun tableta');
select t.kao('oruzar@test.hr');
select t.greska($$ update public.clanovi set email = 'moj-tablet@test.hr' where email = 'tablet2@test.hr' $$, 'admin',
  'oružar ne mijenja adresu računa tableta');
select t.greska($$ update public.clanovi set uloga = 'clan' where email = 'tablet2@test.hr' $$, 'admin', 'ni mu ne mijenja ulogu');
select t.greska($$ update public.clanovi set aktivan = false where email = 'tablet2@test.hr' $$, 'admin', 'ni ga ne isključuje');
reset role; select set_config('request.jwt.claims', '{}', true);
