-- Pregled PR-a #63: PIN za tablet prestaje vrijediti kad član sam promijeni lozinku, i kad oznake početne lozinke više
-- nema. Oružar koji je postavio početnu lozinku mogao se prijaviti kao član, sam je zamijeniti i postaviti PIN; član
-- se poslije prijavi poveznicom i promijeni lozinku, a oružarov PIN je i dalje otvarao njegov račun na tabletu.

select t.admin_novi('stanica@test.hr', 'lozinka-za-testove');
insert into public.clanovi (id, user_id, email, ime, uloga, aktivan)
select '10000000-0000-4000-8000-0000000000aa', id, 'stanica@test.hr', 'Stanica', 'stanica', true from auth.users where email = 'stanica@test.hr';

-- oružar postavlja početnu lozinku, prijavi se kao član, sam je zamijeni (Edge Function, servisna uloga) i postavi PIN
select t.kao('oruzar@test.hr');
update public.clanovi set mora_promijeniti_lozinku = true where email = 'clan2@test.hr';
reset role; select set_config('request.jwt.claims', '{}', true);
select public.lozinka_promijenjena(t.id('clan2@test.hr'));
select t.kao('clan2@test.hr');
select public.postavi_pin('8642');
reset role; select set_config('request.jwt.claims', '{}', true);

-- član se prijavi poveznicom i sam promijeni lozinku: oznake više nema, ali PIN prestaje vrijediti
select public.lozinka_promijenjena(t.id('clan2@test.hr'));
select t.ok(not (select mora_promijeniti_lozinku from public.clanovi where email = 'clan2@test.hr'), 'oznaka ostaje obrisana');
select t.kao('stanica@test.hr');
select t.ok((select ishod from public.provjeri_pin(t.id('clan2@test.hr'), '8642')) = 'nema_pina', 'stari PIN više ne otvara članov račun');
reset role; select set_config('request.jwt.claims', '{}', true);

-- član postavi novi PIN i on radi
select t.kao('clan2@test.hr');
select public.postavi_pin('9753');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.kao('stanica@test.hr');
select t.ok((select ishod from public.provjeri_pin(t.id('clan2@test.hr'), '9753')) = 'ok', 'novi PIN radi');
reset role; select set_config('request.jwt.claims', '{}', true);

-- Edge Function javlja članu je li PIN obrisan (poruka da ga postavi ponovno)
select t.ok(public.lozinka_promijenjena(t.id('clan2@test.hr'))::text = 'true', 'promjena lozinke javlja da je PIN obrisan');
select t.ok(public.lozinka_promijenjena(t.id('clan2@test.hr'))::text = 'false', 'a bez PIN-a da ga nije bilo');

-- brisanje oznake i PIN-a zove samo Edge Function (servisna uloga), nikad član ni oružar
select t.kao('clan2@test.hr');
select t.greska($$ select public.lozinka_promijenjena(public.ja()) $$, 'permission denied', 'član ne briše oznaku ni PIN sam');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.kao('oruzar@test.hr');
select t.greska($$ select public.lozinka_promijenjena(t.id('clan2@test.hr')) $$, 'permission denied', 'ni oružar');
reset role; select set_config('request.jwt.claims', '{}', true);
