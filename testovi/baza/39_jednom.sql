-- Radnja se ne knjiži dvaput (korak 65): isti ključ istog člana knjiži se jednom.
select t.kao('procelnik@test.hr');
select public.blagajna_upis('POCETNO', 10000);
create temp table jj as select public.blagajna_upis('UPLATA', 500, null, 'Članarina', null, null, null, null, 'kljuc-1') a,
                               public.blagajna_upis('UPLATA', 500, null, 'Članarina', null, null, null, null, 'kljuc-1') b;
select t.ok((select a = b from jj), 'ponovljena uplata s istim ključem vraća isti upis');
select t.ok((select count(*) from public.blagajna where vrsta = 'UPLATA') = 1, 'ponovljena uplata s istim ključem knjiži se jednom');
select public.blagajna_upis('UPLATA', 500, null, 'Članarina', null, null, null, null, 'kljuc-2');
select t.ok((select count(*) from public.blagajna where vrsta = 'UPLATA') = 2, 'drugi ključ je nova uplata');
select public.blagajna_upis('UPLATA', 500, null, 'Članarina');
select t.ok((select count(*) from public.blagajna where vrsta = 'UPLATA') = 3, 'bez ključa radi kao prije');
reset role; select set_config('request.jwt.claims', '{}', true);

select t.kao('oruzar@test.hr');
select public.upisi_servis('ZB-KPL-001', public.danas(), null, 'Servis', null, 'kljuc-s');
select public.upisi_servis('ZB-KPL-001', public.danas(), null, 'Servis', null, 'kljuc-s');
select t.ok((select count(*) from public.dogadaji where oprema_id = 'ZB-KPL-001' and vrsta = 'SERVIS') = 1, 'servis s istim ključem upisuje se jednom');
select public.primi_robu((select min(id) from public.roba_artikli), coalesce((select velicine[1] from public.roba_artikli order by id limit 1), ''), 3, 'kljuc-r');
create temp table rr as select coalesce(sum(kolicina), 0) k from public.roba_zaliha where artikl = (select min(id) from public.roba_artikli);
select public.primi_robu((select min(id) from public.roba_artikli), coalesce((select velicine[1] from public.roba_artikli order by id limit 1), ''), 3, 'kljuc-r');
select t.ok((select coalesce(sum(kolicina), 0) from public.roba_zaliha where artikl = (select min(id) from public.roba_artikli)) = (select k from rr),
  'primitak robe s istim ključem knjiži se jednom');
reset role; select set_config('request.jwt.claims', '{}', true);

-- isti ključ drugog člana nije ista radnja
select t.kao('clan@test.hr');
select public.prijavi_dogadaj('ZB-RAS-002', public.danas(), 'Ne svijetli', 'kljuc-1');
select public.prijavi_dogadaj('ZB-RAS-002', public.danas(), 'Ne svijetli', 'kljuc-1');
select t.ok((select count(*) from public.dogadaji where oprema_id = 'ZB-RAS-002' and opis = 'Ne svijetli') = 1, 'prijava s istim ključem jednom, i kad drugi član ima isti ključ');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.greska($$ select privatno.radnja_bila('x') $$, 'permission denied', 'pomoćne funkcije nisu dostupne aplikaciji') from (select set_config('role', 'authenticated', true)) x;
reset role;
