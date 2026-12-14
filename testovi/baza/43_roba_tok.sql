-- Roba od zahtjeva do povrata (korak 73): zahtjev, naručeno, izdano, povrat na zalihu; odbijanje i otkazivanje.
reset role;
insert into public.roba_artikli (id, naziv, mjera, velicine) overriding system value values (2, 'ORT jakna', 'jakna', array['M','L']);
insert into public.roba_zaliha (artikl, velicina, kolicina) values (2, 'L', 1);
insert into public.obavijesti_pretplate (clan_id, endpoint, p256dh, auth) values (t.id('clan@test.hr'), 'https://fcm.googleapis.com/fcm/send/roba', 'k', 'a');

-- 1. zahtjev → naručeno → izdano → povrat na zalihu
select t.kao('clan@test.hr');
create temp table z1 as select public.zatrazi_robu(1, 'M', 'Poderana') id;
grant select on z1 to authenticated, service_role;
select t.greska($$ select public.odluci_robu((select id from z1), 'NARUCENO', '') $$, 'samo oružar', 'član ne odlučuje o zahtjevu');
reset role;
select t.kao('oruzar@test.hr');
select public.odluci_robu((select id from z1), 'NARUCENO', 'Stiže idući tjedan');
select t.greska($$ select public.odluci_robu((select id from z1), 'IZDANO', '') $$, 'Nepoznata odluka', 'izdano se ne upisuje odlukom, nego izdavanjem');
reset role;
select t.ok((select status = 'NARUCENO' and odgovor = 'Stiže idući tjedan' and odlucio = 'Ivo Oružar' and odluceno = public.danas()
             from public.roba_zahtjevi where id = (select id from z1)), 'naručeno: odluka, odgovor i tko je odlučio su zapisani');
select t.ok(exists (select 1 from public.obavijesti_red where clan_id = t.id('clan@test.hr') and naslov = 'Roba je naručena'
             and tekst like '%Stiže idući tjedan%'), 'član dobiva obavijest o odluci s odgovorom');
select t.kao('clan@test.hr');
select t.greska($$ select public.zatrazi_robu(1, 'L', '') $$, 'već čeka', 'dok je naručeno, isti artikl se ne traži ponovno');
reset role;
select t.kao('oruzar@test.hr');
-- izdavanje po zahtjevu mora biti tom članu (korak 73: prije bi zatvorilo zahtjev, a robu dobio netko drugi)
select t.greska($$ select public.izdaj_robu(t.id('clan2@test.hr'), 2, 'L', 1, '', (select id from z1)) $$,
  'drugog člana', 'zahtjev se ne zatvara izdavanjem drugom članu');
reset role;
select t.ok((select status from public.roba_zahtjevi where id = (select id from z1)) = 'NARUCENO'
        and (select kolicina from public.roba_zaliha where artikl = 2 and velicina = 'L') = 1, 'pogrešno izdavanje ništa ne mijenja');
select t.kao('oruzar@test.hr');
select public.izdaj_robu(t.id('clan@test.hr'), 1, 'M', 1, 'Zamjena', (select id from z1));   -- veličina smije biti druga od tražene
select t.greska($$ select public.izdaj_robu(t.id('clan@test.hr'), 1, 'M', 1, '', (select id from z1)) $$, 'već riješen', 'izdani zahtjev se ne izdaje dvaput');
select t.greska($$ select public.odluci_robu((select id from z1), 'ODBIJENO', '') $$, 'već riješen', 'izdani zahtjev se ne odbija');
reset role;
select t.ok((select status from public.roba_zahtjevi where id = (select id from z1)) = 'IZDANO', 'izdavanje zatvara naručeni zahtjev');
select t.ok((select kolicina from public.roba_zaliha where artikl = 1 and velicina = 'M') = 1, 'izdavanje skida komad sa zalihe');
select t.ok((select napomena = 'Zamjena' and izdao = 'Ivo Oružar' and vraceno is null from public.roba_izdano where clan = t.id('clan@test.hr')), 'izdano je upisano s napomenom');
select t.kao('clan@test.hr');
select t.greska($$ select public.otkazi_robu((select id from z1)) $$, 'ne može otkazati', 'izdani zahtjev se ne otkazuje');
select t.greska($$ select public.vrati_robu((select id from public.roba_izdano limit 1), true) $$, 'samo oružar', 'član sam ne upisuje povrat');
reset role;
select t.kao('oruzar@test.hr');
select public.vrati_robu((select id from public.roba_izdano where clan = t.id('clan@test.hr')), true);
reset role;
select t.ok((select kolicina from public.roba_zaliha where artikl = 1 and velicina = 'M') = 2
        and (select vraceno = public.danas() from public.roba_izdano where clan = t.id('clan@test.hr')), 'povrat vraća komad na zalihu');
-- istrošeno: povrat se upisuje, zaliha ostaje ista
select t.kao('oruzar@test.hr');
select public.izdaj_robu(t.id('clan2@test.hr'), 2, 'L', 1, '', null);
select public.vrati_robu((select id from public.roba_izdano where clan = t.id('clan2@test.hr')), false);
reset role;
select t.ok((select kolicina from public.roba_zaliha where artikl = 2 and velicina = 'L') = 0
        and (select vraceno is not null from public.roba_izdano where clan = t.id('clan2@test.hr')), 'istrošena roba ne ide na zalihu');

-- 2. odbijanje: s obrazloženjem, nakon toga član smije tražiti ponovno
select t.kao('clan@test.hr');
create temp table z2 as select public.zatrazi_robu(2, 'M', '') id;
grant select on z2 to authenticated;
reset role;
select t.kao('oruzar@test.hr');
select public.odluci_robu((select id from z2), 'ODBIJENO', 'Jakna je izdana prošle godine');
select t.greska($$ select public.izdaj_robu(t.id('clan@test.hr'), 2, 'M', 1, '', (select id from z2)) $$, 'već riješen', 'odbijeni zahtjev se ne izdaje');
reset role;
select t.ok((select status = 'ODBIJENO' and odgovor = 'Jakna je izdana prošle godine' from public.roba_zahtjevi where id = (select id from z2)), 'odbijanje s obrazloženjem');
select t.kao('clan@test.hr');
select t.greska($$ select public.otkazi_robu((select id from z2)) $$, 'ne može otkazati', 'odbijeni zahtjev se ne otkazuje');

-- 3. otkazivanje: član otkazuje svoj zahtjev (i naručeni), tuđi ne
create temp table z3 as select public.zatrazi_robu(2, 'M', 'Ipak') id;
reset role;
grant select on z3 to authenticated;
select t.kao('clan2@test.hr');
select t.greska($$ select public.otkazi_robu((select id from z3)) $$, 'ne može otkazati', 'član ne otkazuje tuđi zahtjev');
reset role;
select t.kao('oruzar@test.hr');
select public.odluci_robu((select id from z3), 'NARUCENO', '');
reset role;
select t.kao('clan@test.hr');
select public.otkazi_robu((select id from z3));
select t.greska($$ select public.otkazi_robu((select id from z3)) $$, 'ne može otkazati', 'otkazani zahtjev se ne otkazuje dvaput');
reset role;
select t.ok((select status = 'OTKAZANO' and odluceno = public.danas() from public.roba_zahtjevi where id = (select id from z3)), 'član otkazuje i naručeni zahtjev');
select t.kao('oruzar@test.hr');
select t.greska($$ select public.izdaj_robu(t.id('clan@test.hr'), 2, 'M', 1, '', (select id from z3)) $$, 'već riješen', 'otkazani zahtjev se ne izdaje');
select t.greska($$ select public.odluci_robu((select id from z3), 'NARUCENO', '') $$, 'već riješen', 'otkazani zahtjev se ne odlučuje');
reset role;

-- 4. artikl koji se više ne izdaje ne može se tražiti
update public.roba_artikli set aktivan = false where id = 2;
select t.kao('clan@test.hr');
select t.greska($$ select public.zatrazi_robu(2, 'M', '') $$, 'više ne izdaje', 'artikl koji se više ne izdaje ne traži se');
select t.greska($$ select public.zatrazi_robu(1, 'XXL', '') $$, 'nema za taj artikl', 'veličina koje nema se ne traži');
reset role;
