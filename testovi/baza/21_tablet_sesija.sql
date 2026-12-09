-- Pregled PR-a #65: član na tabletu radi sve što smije, ali lozinku i PIN mijenja samo na svom mobitelu, inače bi PIN od
-- 4 znamenke otvarao cijeli račun. Baza zna koja je prijava s tableta (privatno.tablet_sesije) i dok žeton vrijedi.

-- Marko radi na tabletu: prijava s tableta je zapisana
insert into privatno.tablet_sesije (session_id, clan_id) values ('20000000-0000-4000-8000-000000000001', t.id('clan2@test.hr'));
select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-000000000004', 'role', 'authenticated',
  'session_id', '20000000-0000-4000-8000-000000000001')::text, true);
set local role authenticated;
select t.ok(public.tablet_sesija(), 'baza zna da je prijava s tableta');
select t.greska($$ select public.postavi_pin('9753') $$, 'ne na tabletu', 'na tabletu se PIN ne postavlja');
select t.greska($$ select public.makni_pin() $$, 'svom mobitelu', 'ni ne miče');
reset role; select set_config('request.jwt.claims', '{}', true);

-- ista osoba na svom mobitelu
select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-000000000004', 'role', 'authenticated',
  'session_id', '20000000-0000-4000-8000-000000000002')::text, true);
set local role authenticated;
select t.ok(not public.tablet_sesija(), 'prijava s mobitela nije s tableta');
select public.postavi_pin('9753');
select t.ok(public.ima_pin(), 'na svom mobitelu član postavlja PIN');
reset role; select set_config('request.jwt.claims', '{}', true);

-- promaknuće u oružara ili admina briše PIN: postavljen je kad je član imao manje prava
update public.clanovi set uloga = 'oruzar' where email = 'clan2@test.hr';
select t.ok(not exists (select 1 from privatno.pinovi where clan_id = t.id('clan2@test.hr')), 'promaknuće u oružara briše PIN');
insert into privatno.pinovi (clan_id, hash) values (t.id('clan2@test.hr'), extensions.crypt('9753', extensions.gen_salt('bf', 4)));
update public.clanovi set ime = 'Marko Oružar' where email = 'clan2@test.hr';
select t.ok(exists (select 1 from privatno.pinovi where clan_id = t.id('clan2@test.hr')), 'obična izmjena ne briše PIN');
update public.clanovi set uloga = 'procelnik' where email = 'clan2@test.hr';
select t.ok(not exists (select 1 from privatno.pinovi where clan_id = t.id('clan2@test.hr')), 'promaknuće u admina briše PIN');

-- zapis o prijavi s tableta ostaje dva sata (žeton vrijedi do sat vremena), a prijava se gasi nakon 30 minuta
update privatno.tablet_sesije set kad = now() - interval '45 minutes' where session_id = '20000000-0000-4000-8000-000000000001';
insert into privatno.tablet_sesije (session_id, clan_id, kad) values ('20000000-0000-4000-8000-000000000003', t.id('clan@test.hr'), now() - interval '3 hours');
select public.ocisti_tablet_sesije();
select t.ok(exists (select 1 from privatno.tablet_sesije where session_id = '20000000-0000-4000-8000-000000000001'),
  'zapis stariji od 30 minuta ostaje dok žeton može vrijediti');
select t.ok(not exists (select 1 from privatno.tablet_sesije where session_id = '20000000-0000-4000-8000-000000000003'), 'stariji od dva sata se briše');

-- tablet_sesija smije zvati prijavljeni (Edge Function s članovom prijavom), anonimni ne
select t.anonimno();
select t.greska($$ select public.tablet_sesija() $$, 'permission denied', 'anonimni ne pita');
reset role; select set_config('request.jwt.claims', '{}', true);

-- Pregled PR-ova #67 do #69: s prijave s tableta oružar ne mijenja račune, e-poštu, uloge ni prava (ni svoje)
insert into privatno.tablet_sesije (session_id, clan_id) values ('20000000-0000-4000-8000-000000000009', t.id('oruzar@test.hr'));
select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-000000000001', 'role', 'authenticated',
  'session_id', '20000000-0000-4000-8000-000000000009')::text, true);
set local role authenticated;
select t.greska($$ update public.clanovi set email = 'ivo-novi@test.hr' where email = 'oruzar@test.hr' $$, 'svom mobitelu', 'ni svoju e-poštu');
select t.greska($$ update public.clanovi set user_id = null where email = 'oruzar@test.hr' $$, 'svom mobitelu', 'ni svoj račun');
select t.greska($$ update public.clanovi set uloga = 'oruzar' where email = 'clan@test.hr' $$, 'svom mobitelu', 'ni tuđu ulogu');
select t.greska($$ update public.clanovi set mora_promijeniti_lozinku = true where email = 'clan@test.hr' $$, 'svom mobitelu', 'ni oznaku početne lozinke');
select t.greska($$ update public.clanovi set aktivan = false where email = 'clan@test.hr' $$, 'svom mobitelu', 'ni ne isključuje člana');
select t.greska($$ update public.clanovi set blagajna = true where email = 'clan2@test.hr' $$, 'svom mobitelu', 'ni ne daje pravo na blagajnu');
select t.greska($$ update public.clanovi set email = 'IVO@TEST.HR' where email = 'oruzar@test.hr' $$, 'svom mobitelu', 'ni samo velikim slovima');
select t.greska($$ insert into public.clanovi (email, ime, uloga, aktivan) values ('novi@test.hr', 'Novi Član', 'clan', true) $$, 'svom mobitelu',
  'ni ne dodaje članove');
update public.clanovi set ime = 'Ivo Oružar' where email = 'oruzar@test.hr';
select t.ok(true, 'ime se smije mijenjati');
reset role; select set_config('request.jwt.claims', '{}', true);

-- PIN prestaje vrijediti samo kad prava rastu: degradacija admina u oružara ga ne briše
insert into privatno.pinovi (clan_id, hash) values (t.id('clan2@test.hr'), extensions.crypt('9753', extensions.gen_salt('bf', 4)))
on conflict (clan_id) do nothing;
update public.clanovi set uloga = 'oruzar' where email = 'clan2@test.hr';
select t.ok(exists (select 1 from privatno.pinovi where clan_id = t.id('clan2@test.hr')), 'degradacija admina u oružara ne briše PIN');
