-- Unos i uvoz opreme jednom radnjom: sve ili ništa.

select t.kao('clan@test.hr');
select t.greska($$ select public.unesi_opremu('[{"id":"ZB-RAS-010","kat":"RAS","naziv":"Lampa","zona":"Z6"}]') $$,
  'samo oružar', 'član ne unosi opremu');
reset role;

select t.kao('oruzar@test.hr');
select t.ok(public.unesi_opremu(
  '[{"id":"ZB-KAR-010","kat":"KAR","naziv":"Petzl Am''D Carabiner","psa":true,"dat_proiz":"2024-01-01","komplet":"ZB-KPL-010"},
    {"id":"zb-kpl-010","kat":"KPL","naziv":"Torba za vježbu","mjesto_id":"R-RAS"}]',
  '[{"oprema_id":"ZB-KAR-010","datum":"2024-02-01"}]') = 2, 'komplet i sadržaj u istom unosu, bilo kojim redom');
reset role;
select t.ok((select zona from public.oprema where id = 'ZB-KAR-010') = 'Z6', 'sadržaj kompleta dobiva zonu kompleta');
select t.ok((select pregledao from public.pregledi where oprema_id = 'ZB-KAR-010') = 'Ivo Oružar', 'prazno ime pregleda je ime oružara');

-- pad usred uvoza ne ostavlja ništa
select t.kao('oruzar@test.hr');
select t.greska($$ select public.unesi_opremu('[{"id":"ZB-RAS-011","kat":"RAS","naziv":"Lampa","zona":"Z6"},
                                               {"id":"ZB-RAS-012","kat":"NEPOSTOJI","naziv":"X","zona":"Z6"}]') $$,
  'foreign key', 'nepoznata kategorija ruši cijeli uvoz');
select t.greska($$ select public.unesi_opremu('[{"id":"ZB-RAS-001","kat":"RAS","naziv":"Dupla","zona":"Z6"}]') $$,
  'već postoji', 'postojeća oznaka se ne upisuje ponovno');
select t.greska($$ select public.unesi_opremu('[{"id":"ZB-UZE-020","kat":"UZE","naziv":"Uže","zona":"Z1","psa":true}]',
                                               '[{"oprema_id":"ZB-UZE-020","datum":"2999-01-01"}]') $$,
  'budućnosti', 'pregled u budućnosti ruši unos');
reset role;
select t.ok(not exists (select 1 from public.oprema where id in ('ZB-RAS-011','ZB-UZE-020')), 'nakon pada nema ni jednog komada');

-- nabava: oprema stiže i zahtjev se zatvara u istoj radnji
select t.kao('oruzar@test.hr');
insert into public.nabava_plan (naziv, kolicina) values ('Petzl Duo S Headlamp', 1);
reset role;
select t.kao('procelnik@test.hr');
update public.nabava_plan set status = 'ODOBRENO' where naziv = 'Petzl Duo S Headlamp';
reset role;
select t.kao('oruzar@test.hr');
select public.unesi_opremu('[{"id":"ZB-RAS-013","kat":"RAS","naziv":"Petzl Duo S Headlamp","zona":"Z6"}]', '[]',
  (select id from public.nabava_plan where naziv = 'Petzl Duo S Headlamp'));
reset role;
select t.ok((select status from public.nabava_plan where naziv = 'Petzl Duo S Headlamp') = 'STIGLO', 'unos zatvara zahtjev za nabavu');
select t.kao('oruzar@test.hr');
insert into public.nabava_plan (naziv, kolicina) values ('Neodobreno', 1);
select t.greska($$ select public.unesi_opremu('[{"id":"ZB-RAS-014","kat":"RAS","naziv":"X","zona":"Z6"}]', '[]',
  (select id from public.nabava_plan where naziv = 'Neodobreno')) $$, 'samo odobrena', 'neodobrena nabava ne može "stići"');
reset role;
select t.ok(not exists (select 1 from public.oprema where id = 'ZB-RAS-014'), 'ni komad se tada ne upisuje');
