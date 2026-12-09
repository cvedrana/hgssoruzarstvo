-- Tablet u stanici (korak 30 plana): račun „Stanica“ čita opće stanje, ali ništa ne upisuje. Član na tabletu odabere
-- sebe i upiše svoj PIN (4 znamenke); PIN je bcrypt, a pet pogrešnih pokušaja ga zaključa na 15 minuta.

select t.admin_novi('stanica@test.hr', 'lozinka-za-testove');
insert into public.clanovi (id, user_id, email, ime, uloga, aktivan)
select '10000000-0000-4000-8000-0000000000aa', id, 'stanica@test.hr', 'Stanica', 'stanica', true from auth.users where email = 'stanica@test.hr';

select t.kao('stanica@test.hr');
select t.ok(public.ja() is null and public.prijavljen() and public.je_stanica() and not public.je_oruzar(),
  'tablet je prijavljen, ali nije član koji radi u svoje ime');
select t.ok(t.broj($q$ select 1 from public.oprema $q$) > 0 and t.broj($q$ select 1 from public.zone $q$) > 0, 'tablet vidi opremu i zone');
select t.greska($$ select public.zatrazi_vise(array['ZB-RAS-001'], public.danas() + 2, 'Vježba') $$, 'pristup', 'tablet ne traži opremu u svoje ime');
select t.greska($$ select public.postavi_pin('1234') $$, 'na svom računu', 'tablet ne postavlja PIN');
select t.ok(t.broj($q$ select 1 from public.zaduzenja $q$) = 0, 'tablet ne čita tuđa zaduženja (tko ima što vidi kroz vani)');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.greska($$ update public.clanovi set blagajna = true where email = 'stanica@test.hr' $$, 'ne vodi blagajnu', 'tablet ne vodi blagajnu');

-- član postavlja svoj PIN
select t.kao('clan@test.hr');
select t.greska($$ select public.postavi_pin('12a4') $$, '4 znamenke', 'PIN ima točno 4 znamenke');
select t.greska($$ select public.postavi_pin('12345') $$, '4 znamenke', 'ni pet');
select public.postavi_pin('2486');
select t.ok(public.ima_pin(), 'član ima PIN');
select t.greska($$ select * from public.provjeri_pin('10000000-0000-4000-8000-000000000003', '2468') $$, 'samo na tabletu', 'član ne provjerava PIN-ove');
select t.greska($$ select * from public.stanica_clanovi() $$, 'samo za tablet', 'ni popis za tablet');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.ok((select hash like '$2%' and hash <> '2486' from privatno.pinovi where clan_id = t.id('clan@test.hr')), 'PIN je spremljen kao bcrypt');

-- tablet: popis i provjera
select t.kao('stanica@test.hr');
select t.ok((select ima_pin from public.stanica_clanovi() where id = t.id('clan@test.hr')), 'na popisu tableta Ana ima PIN');
select t.ok(not exists (select 1 from public.stanica_clanovi() where ime in ('Stanica', 'Bivši Član')), 'na popisu nema tableta ni isključenih');
select t.ok((select ishod = 'ok' and email = 'clan@test.hr' from public.provjeri_pin(t.id('clan@test.hr'), '2486')), 'ispravan PIN daje e-poštu člana');
select t.ok((select ishod from public.provjeri_pin(t.id('clan2@test.hr'), '0000')) = 'nema_pina', 'član bez PIN-a');
select t.greska($$ select * from public.provjeri_pin('10000000-0000-4000-8000-0000000000aa', '0000') $$, 'nije pronađen', 'tablet se ne prijavljuje kao tablet');
select t.ok((select ishod from public.provjeri_pin(t.id('clan@test.hr'), '0000')) = 'pogresan', 'pogrešan PIN');
select public.provjeri_pin(t.id('clan@test.hr'), '0001');
select public.provjeri_pin(t.id('clan@test.hr'), '0002');
select public.provjeri_pin(t.id('clan@test.hr'), '0003');
select t.ok((select ishod from public.provjeri_pin(t.id('clan@test.hr'), '0004')) = 'pogresan', 'peti pogrešan pokušaj');
select t.ok((select ishod from public.provjeri_pin(t.id('clan@test.hr'), '2486')) = 'zakljucan', 'nakon pet pogrešnih pokušaja ni ispravan PIN ne prolazi');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.ok((select zakljucan_do > now() + interval '14 minutes' from privatno.pinovi where clan_id = t.id('clan@test.hr')), 'PIN je zaključan 15 minuta');

-- član miče PIN; bez prijave nema ničega
select t.kao('clan@test.hr');
select public.makni_pin();
select t.ok(not public.ima_pin(), 'član može maknuti PIN');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.ok(not has_function_privilege('anon', 'public.provjeri_pin(uuid, text)', 'execute')
        and not has_function_privilege('anon', 'public.stanica_clanovi()', 'execute'), 'bez prijave nema popisa ni provjere PIN-a');
select t.ok(not has_table_privilege('authenticated', 'privatno.pinovi', 'select'), 'PIN-ovi nisu dostupni preko API-ja');

-- Ispravci nakon pregleda PR-a #59
-- PIN tek uz svoju lozinku (početnu zna i onaj tko ju je postavio), i ne prelagan
update public.clanovi set mora_promijeniti_lozinku = true where email = 'clan2@test.hr';
select t.kao('clan2@test.hr');
select t.greska($$ select public.postavi_pin('2486') $$, 'zamijeniš svojom', 'PIN tek kad je početna lozinka zamijenjena svojom');
reset role; select set_config('request.jwt.claims', '{}', true);
select set_config('oruzarna.rpc', '1', true);
update public.clanovi set mora_promijeniti_lozinku = false where email = 'clan2@test.hr';
select set_config('oruzarna.rpc', '', true);
select t.kao('clan2@test.hr');
select t.greska($$ select public.postavi_pin('1234') $$, 'lako pogodi', 'najčešći PIN-ovi se ne primaju');
select public.postavi_pin('7395');
reset role; select set_config('request.jwt.claims', '{}', true);
-- tablet ne pušta člana s početnom lozinkom ni kad ima PIN (lozinku je resetirao oružar: PIN se tada i briše)
select t.kao('oruzar@test.hr');
update public.clanovi set mora_promijeniti_lozinku = true where email = 'clan2@test.hr';
reset role; select set_config('request.jwt.claims', '{}', true);
select t.ok(not exists (select 1 from privatno.pinovi where clan_id = t.id('clan2@test.hr')), 'kad oružar postavi početnu lozinku, PIN prestaje vrijediti');
select t.kao('stanica@test.hr');
select t.ok((select ishod from public.provjeri_pin(t.id('clan2@test.hr'), '7395')) = 'pocetna_lozinka', 'član s početnom lozinkom ne ulazi na tablet');
reset role; select set_config('request.jwt.claims', '{}', true);
select set_config('oruzarna.rpc', '1', true);
update public.clanovi set mora_promijeniti_lozinku = false where email = 'clan2@test.hr';
select set_config('oruzarna.rpc', '', true);
-- pravo na blagajnu briše PIN (postavljen je prije, uz prijašnja prava)
select t.kao('clan2@test.hr'); select public.postavi_pin('7395'); reset role; select set_config('request.jwt.claims', '{}', true);
update public.clanovi set blagajna = true where email = 'clan2@test.hr';
select t.ok(not exists (select 1 from privatno.pinovi where clan_id = t.id('clan2@test.hr')), 'pravo na blagajnu briše PIN');
update public.clanovi set blagajna = false where email = 'clan2@test.hr';
-- deset pogrešnih od zadnjeg uspjeha: PIN je zaključan dok ga član ne postavi ponovno, a član dobije obavijest
insert into public.obavijesti_pretplate (clan_id, endpoint, p256dh, auth) values (t.id('clan2@test.hr'), 'https://push.test/clan2', 'kljuc', 'tajna');
select t.kao('clan2@test.hr'); select public.postavi_pin('7395'); reset role; select set_config('request.jwt.claims', '{}', true);
select t.kao('stanica@test.hr');
select public.provjeri_pin(t.id('clan2@test.hr'), lpad(n::text, 4, '0')) from generate_series(1, 5) n;   -- peti zaključa na 15 minuta
reset role; select set_config('request.jwt.claims', '{}', true);
update privatno.pinovi set zakljucan_do = null where clan_id = t.id('clan2@test.hr');   -- kao da je prošlo 15 minuta
select t.kao('stanica@test.hr');
select public.provjeri_pin(t.id('clan2@test.hr'), lpad(n::text, 4, '0')) from generate_series(6, 9) n;
select t.ok((select ishod from public.provjeri_pin(t.id('clan2@test.hr'), '0010')) = 'trajno_zakljucan', 'deseti pogrešan PIN zaključa ga trajno');
select t.ok((select ishod from public.provjeri_pin(t.id('clan2@test.hr'), '7395')) = 'trajno_zakljucan', 'i ispravan PIN tada ne prolazi');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.ok(exists (select 1 from public.obavijesti_red where clan_id = t.id('clan2@test.hr') and oznaka = 'pin'), 'član dobije obavijest da je PIN zaključan');
select t.kao('clan2@test.hr'); select public.postavi_pin('7395'); reset role; select set_config('request.jwt.claims', '{}', true);
select t.kao('stanica@test.hr');
select t.ok((select ishod from public.provjeri_pin(t.id('clan2@test.hr'), '7395')) = 'ok', 'novi PIN otključava');
reset role; select set_config('request.jwt.claims', '{}', true);
-- tablet ne zadužuje opremu i ne dobiva robu; nema ga ni na popisu za blagajnu
select t.kao('oruzar@test.hr');
select t.greska($$ select public.zaduzi_vise(array['ZB-RAS-001'], '10000000-0000-4000-8000-0000000000aa', public.danas() + 3, 'Vježba', false) $$,
  'ne zadužuje opremu', 'tablet ne zadužuje opremu');
reset role; select set_config('request.jwt.claims', '{}', true);
-- prijave s tableta imaju rok: nakon 30 minuta baza ih briše (i kad nitko ne dodirne Gotovo)
create table if not exists auth.sessions (id uuid primary key, user_id uuid);
insert into auth.sessions values ('00000000-0000-4000-8000-00000000b001', '00000000-0000-4000-8000-000000000003'),
                                 ('00000000-0000-4000-8000-00000000b002', '00000000-0000-4000-8000-000000000003');
select public.zapisi_tablet_sesiju('00000000-0000-4000-8000-00000000b001', t.id('clan@test.hr'));
select public.zapisi_tablet_sesiju('00000000-0000-4000-8000-00000000b002', t.id('clan@test.hr'));
update privatno.tablet_sesije set kad = now() - interval '31 minutes' where session_id = '00000000-0000-4000-8000-00000000b001';
select public.ocisti_tablet_sesije();
select t.ok(not exists (select 1 from auth.sessions where id = '00000000-0000-4000-8000-00000000b001')
        and exists (select 1 from auth.sessions where id = '00000000-0000-4000-8000-00000000b002'), 'prijava s tableta starija od 30 minuta je obrisana, novija ostaje');
select t.ok(not has_function_privilege('authenticated', 'public.zapisi_tablet_sesiju(uuid, uuid)', 'execute'), 'prijave s tableta zapisuje samo funkcija');
