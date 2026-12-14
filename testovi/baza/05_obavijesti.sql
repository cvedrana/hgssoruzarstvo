-- Obavijesti: događaji pune red, a baza poziva funkciju za slanje.

insert into privatno.tajne(kljuc, vrijednost) values ('obavijesti_url', 'https://primjer.test/obavijesti'), ('obavijesti_tajna', 'tajna');
insert into public.obavijesti_pretplate (clan_id, endpoint, p256dh, auth) values
  (t.id('oruzar@test.hr'), 'https://fcm.googleapis.com/fcm/send/oruzar', 'k', 'a'),
  (t.id('procelnik@test.hr'), 'https://fcm.googleapis.com/fcm/send/procelnik', 'k', 'a'),
  (t.id('clan@test.hr'), 'https://fcm.googleapis.com/fcm/send/clan', 'k', 'a');

select t.kao('clan@test.hr');
select public.zatrazi_vise(array['ZB-RAS-001','ZB-UZE-001'], public.danas() + 3, 'Vježba');
select t.greska($$ select * from public.obavijesti_red $$, 'permission denied', 'član ne čita red obavijesti');
select t.greska($$ select public.obavijest(public.ja(), 'x', 'y') $$, 'permission denied', 'član ne može sam slati obavijesti');
select t.greska($$ select public.spremi_pretplatu('https://zlo.example.com/push', 'k', 'a') $$,
  'nepoznat servis', 'prima se samo poznat push servis');
reset role;
select t.ok((select count(*) from public.obavijesti_red where naslov = 'Nova zadužnica') = 2,
  'nova zadužnica: po jedna obavijest oružaru i adminu, ne po komadu');
select t.ok((select tekst from public.obavijesti_red where naslov = 'Nova zadužnica' limit 1) like 'Ana Članica traži 2 komada za Vježba%',
  'tekst obavijesti ima ime, broj komada i aktivnost');
select t.ok((select count(*) from net.pozivi where url = 'https://primjer.test/obavijesti') >= 1, 'baza poziva funkciju za slanje');

select t.kao('oruzar@test.hr');
select public.odluci_zaduznicu((select zaduznica from public.zaduzenja where status = 'ZAHTJEV' limit 1), true);
select t.ok(public.podsjeti(t.id('clan@test.hr')), 'podsjetnik ide članu koji ima uređaj');
select t.greska($$ select public.podsjeti(t.id('clan2@test.hr')) $$, 'nema opremu', 'podsjetnik samo za člana s opremom');
reset role;
select t.ok(exists (select 1 from public.obavijesti_red where clan_id = t.id('clan@test.hr') and naslov = 'Zadužnica je odobrena'),
  'član dobiva obavijest kad je zadužnica odobrena');

-- jutarnje obavijesti: oprema kasni prvi dan
update public.zaduzenja set rok = public.danas() - 1 where clan_id = t.id('clan@test.hr') and status = 'AKTIVNO';
select public.dnevne_obavijesti();
select t.ok(exists (select 1 from public.obavijesti_red where clan_id = t.id('clan@test.hr') and naslov = 'Oprema kasni'),
  'jutarnja obavijest za opremu koja kasni');
select t.ok((select count(*) from cron.job where jobname = 'obavijesti-dnevno') = 1, 'jutarnje obavijesti su u rasporedu');

-- Ponovno slanje: privremena greška vraća obavijest u red, sve rjeđe, najviše 5 puta.
delete from public.obavijesti_red;
select public.obavijest(t.id('clan@test.hr'), 'Proba', 'Ponovno slanje', '', 'proba-ponovno');
select t.servis();
select t.ok((select count(*) from public.uzmi_obavijesti()) = 1, 'funkcija za slanje preuzima obavijest');
select t.ok(public.vrati_u_red((select id from public.obavijesti_red where oznaka = 'proba-ponovno'), 'fcm 503'), 'privremena greška vraća obavijest u red');
select t.ok((select count(*) from public.uzmi_obavijesti()) = 0, 'vraćena obavijest čeka prije novog pokušaja');
reset role;
select t.ok((select ponovi_nakon > now() + interval '1 minute' and pokusaja = 1 and greska = 'fcm 503'
             from public.obavijesti_red where oznaka = 'proba-ponovno'), 'prvi novi pokušaj za 2 minute, greška zapisana');
update public.obavijesti_red set ponovi_nakon = now() - interval '1 second' where oznaka = 'proba-ponovno';
delete from net.pozivi;
select public.obavijesti_ponovi();
select t.ok((select count(*) from net.pozivi) = 1, 'raspored poziva slanje kad je vrijeme za novi pokušaj');
update public.obavijesti_red set pokusaja = 5, poslano = now() where oznaka = 'proba-ponovno';
select t.servis();
select t.ok(not public.vrati_u_red((select id from public.obavijesti_red where oznaka = 'proba-ponovno'), 'opet 503'), 'nakon petog pokušaja nema novog');
reset role;
select t.ok((select uredaja = 0 from public.obavijesti_red where oznaka = 'proba-ponovno'), 'odustala obavijest je završena, ne izgleda kao zapela');
-- korak 72: funkcija je pala usred slanja (obavijest preuzeta, a nikad završena): ponovno slanje je vraća u red
update public.obavijesti_red set pokusaja = 1, uredaja = null, poslano = now() - interval '11 minutes', ponovi_nakon = now() where oznaka = 'proba-ponovno';
select public.obavijest(t.id('clan@test.hr'), 'Proba', 'Upravo preuzeta', '', 'proba-tek');
update public.obavijesti_red set poslano = now() - interval '2 minutes', pokusaja = 1 where oznaka = 'proba-tek';
select public.obavijest(t.id('clan@test.hr'), 'Proba', 'Isporučena', '', 'proba-gotova');
update public.obavijesti_red set poslano = now() - interval '1 hour', pokusaja = 1, uredaja = 1 where oznaka = 'proba-gotova';
delete from net.pozivi;
select public.obavijesti_ponovi();
select t.ok((select poslano is null and greska like 'Slanje je prekinuto%' from public.obavijesti_red where oznaka = 'proba-ponovno'),
  'obavijest zapela više od 10 minuta vraća se u red');
select t.ok((select count(*) from net.pozivi) = 1, 'i odmah se šalje ponovno');
select t.ok((select poslano is not null from public.obavijesti_red where oznaka = 'proba-tek'), 'obavijest koja se upravo šalje ostaje');
select t.ok((select poslano is not null from public.obavijesti_red where oznaka = 'proba-gotova'), 'isporučena obavijest se ne šalje ponovno');
update public.obavijesti_red set poslano = now() - interval '11 minutes', pokusaja = 5, uredaja = null where oznaka = 'proba-ponovno';
select public.obavijesti_ponovi();
select t.ok((select poslano is not null from public.obavijesti_red where oznaka = 'proba-ponovno'), 'nakon pet pokušaja zapela obavijest se ne vraća');
update public.obavijesti_red set poslano = now() - interval '2 hours', pokusaja = 1, uredaja = null where oznaka = 'proba-ponovno';
select public.obavijesti_ponovi();
select t.ok((select poslano is not null from public.obavijesti_red where oznaka = 'proba-ponovno'), 'stara zapela obavijest (prije nadogradnje) se ne šalje iznenada');
-- zapela, a s istom oznakom već čeka novija: novija ostaje, zapela je zamijenjena (bez greške jedinstvenog indeksa)
delete from public.obavijesti_red;
select public.obavijest(t.id('clan@test.hr'), 'Proba', 'Stara', '', 'proba-ista');
update public.obavijesti_red set poslano = now() - interval '11 minutes', pokusaja = 1;
select public.obavijest(t.id('clan@test.hr'), 'Proba', 'Nova', '', 'proba-ista');
update public.obavijesti_red set ponovi_nakon = now() - interval '1 second', pokusaja = 1 where tekst = 'Nova';   -- čeka novi pokušaj nakon greške
delete from net.pozivi;
select public.obavijesti_ponovi();
select t.ok((select count(*) from public.obavijesti_red where oznaka = 'proba-ista' and poslano is null) = 1
         and (select uredaja = 0 from public.obavijesti_red where tekst = 'Stara'), 'zapela obavijest s novijom koja čeka je zamijenjena');
select t.ok((select count(*) from net.pozivi) = 1, 'ponovno slanje ne pada, pa novija obavijest odlazi');
-- dvije zapele s istom oznakom: ponovno ide samo novija
delete from public.obavijesti_red;
select public.obavijest(t.id('clan@test.hr'), 'Proba', 'Prva', '', 'proba-dvije');
update public.obavijesti_red set poslano = now() - interval '20 minutes', pokusaja = 1;
select public.obavijest(t.id('clan@test.hr'), 'Proba', 'Druga', '', 'proba-dvije');
update public.obavijesti_red set poslano = now() - interval '15 minutes', pokusaja = 1 where tekst = 'Druga';
select public.obavijesti_ponovi();
select t.ok((select poslano is null from public.obavijesti_red where tekst = 'Druga') and (select uredaja = 0 from public.obavijesti_red where tekst = 'Prva'),
  'od dvije zapele s istom oznakom ponovno ide samo novija');
-- vrati_u_red: novija s istom oznakom čeka, pa se starija završava (ne izgleda kao zapela)
delete from public.obavijesti_red;
select public.obavijest(t.id('clan@test.hr'), 'Proba', 'Stara', '', 'proba-zam');
update public.obavijesti_red set poslano = now(), pokusaja = 1;
select public.obavijest(t.id('clan@test.hr'), 'Proba', 'Nova', '', 'proba-zam');
select t.servis();
select t.ok(not public.vrati_u_red((select id from public.obavijesti_red where tekst = 'Stara'), '503'), 'zamijenjena obavijest se ne vraća u red');
reset role;
select t.ok((select uredaja = 0 from public.obavijesti_red where tekst = 'Stara'), 'i označena je kao završena');
select t.ok((select count(*) from cron.job where jobname = 'obavijesti-ponovi') = 1, 'ponovno slanje je u rasporedu');
select t.kao('oruzar@test.hr');
select t.greska($$ select public.vrati_u_red(1, 'x') $$, 'permission denied', 'član ne dira red obavijesti');
reset role;

-- Korak 57: članu ističe pregled ili rok uporabe opreme koju ima (i trajno zadužene): 30 dana prije i na dan isteka.
delete from public.obavijesti_red;
set local session_replication_role = replica;
update public.zaduzenja set rok = public.danas() + 5 where clan_id = t.id('clan@test.hr') and status = 'AKTIVNO';
update public.zaduzenja set trajno = true where clan_id = t.id('clan@test.hr') and status = 'AKTIVNO' and oprema_id = 'ZB-UZE-001';
delete from public.pregledi where oprema_id = 'ZB-UZE-001';
insert into public.pregledi (oprema_id, datum, pregledao, nalaz) values ('ZB-UZE-001', (public.danas() + 30 - interval '12 months')::date, 'Ivo Oružar', 'ISPRAVNO');
set local session_replication_role = origin;
select public.dnevne_obavijesti();
select t.ok((select count(*) from public.obavijesti_red where clan_id = t.id('clan@test.hr') and naslov = 'Za 30 dana ističe pregled') = 1,
  'član dobiva obavijest 30 dana prije isteka pregleda, i za trajno zaduženu opremu');
select t.ok((select tekst from public.obavijesti_red where naslov = 'Za 30 dana ističe pregled') like '%(ZB-UZE-001)%', 'obavijest navodi komad');
select public.dnevne_obavijesti();
select t.ok((select count(*) from public.obavijesti_red where naslov like '%ističe%') = 1, 'ponovno pokretanje istog dana ne dodaje drugu neposlanu obavijest');
select t.ok((select tekst from public.obavijesti_red where naslov = 'Za 30 dana ističe pregled') like 'Donesi opremu oružaru%', 'uputa je prva, prije popisa');

-- na dan isteka: hitna obavijest; javljen povrat ne dobiva obavijest; komad u kompletu da
delete from public.obavijesti_red;
set local session_replication_role = replica;
delete from public.pregledi where oprema_id = 'ZB-UZE-001';
insert into public.pregledi (oprema_id, datum, pregledao, nalaz) values ('ZB-UZE-001', (public.danas() - interval '12 months')::date, 'Ivo Oružar', 'ISPRAVNO');
set local session_replication_role = origin;
select public.dnevne_obavijesti();
select t.ok((select hitno and tekst like 'Do novog pregleda%' from public.obavijesti_red where naslov = 'Danas ističe pregled'), 'na dan isteka obavijest je hitna');
delete from public.obavijesti_red;
set local session_replication_role = replica;
update public.zaduzenja set javljen_povrat = now() where clan_id = t.id('clan@test.hr') and status = 'AKTIVNO';
set local session_replication_role = origin;
select public.dnevne_obavijesti();
select t.ok(not exists (select 1 from public.obavijesti_red where naslov like '%ističe%'), 'za javljen povrat nema obavijesti o isteku');
set local session_replication_role = replica;
update public.zaduzenja set javljen_povrat = null where clan_id = t.id('clan@test.hr') and status = 'AKTIVNO';
delete from public.pregledi where oprema_id in ('ZB-UZE-001', 'ZB-KAR-001');
insert into public.pregledi (oprema_id, datum, pregledao, nalaz) values ('ZB-KAR-001', (public.danas() + 30 - interval '12 months')::date, 'Ivo Oružar', 'ISPRAVNO');
insert into public.zaduzenja (oprema_id, clan_id, clan_ime, status, rok, od) values ('ZB-KPL-001', t.id('clan@test.hr'), 'Ana Članica', 'AKTIVNO', public.danas() + 5, public.danas());
set local session_replication_role = origin;
select public.dnevne_obavijesti();
select t.ok((select tekst from public.obavijesti_red where naslov = 'Za 30 dana ističe pregled') like '%(ZB-KAR-001)%', 'komad u kompletu koji član ima dobiva obavijest');
