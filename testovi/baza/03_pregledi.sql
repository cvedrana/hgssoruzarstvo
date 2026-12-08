-- Pregledi sigurnosne opreme, prijava događaja i ručni status.

select t.ok(public.psa_razlog(o) is null, 'uže s pregledom od prije mjesec dana je ispravno') from public.oprema o where id = 'ZB-UZE-001';
select t.ok(public.psa_razlog(o) = 'Pregled istekao', 'pregled stariji od 12 mjeseci je istekao') from public.oprema o where id = 'ZB-UZE-002';
select t.ok(public.psa_razlog(o) = 'Nema pregleda', 'karabiner bez pregleda') from public.oprema o where id = 'ZB-KAR-002';

select t.kao('oruzar@test.hr');
select t.greska($$ select public.upisi_pregled('ZB-UZE-002', public.danas() + 1, 'Ivo', 'ISPRAVNO') $$,
  'budućnosti', 'pregled ne može biti u budućnosti');
select t.greska($$ select public.upisi_pregled('ZB-RAS-001', public.danas(), 'Ivo', 'ISPRAVNO') $$,
  'samo za sigurnosnu', 'pregled se vodi samo za sigurnosnu opremu');
select public.upisi_pregled('ZB-UZE-002', public.danas(), '', 'ISPRAVNO', 'Redovni godišnji');
reset role;
select t.ok(public.psa_razlog(o) is null, 'novi pregled vraća uže u uporabu') from public.oprema o where id = 'ZB-UZE-002';
select t.ok((select pregledao from public.pregledi where oprema_id = 'ZB-UZE-002' order by id desc limit 1) = 'Ivo Oružar',
  'prazan "pregledao" upisuje ime oružara');

-- nalaz "za rashod" povlači komad i zatvara zaduženje
select t.kao('oruzar@test.hr');
select public.zaduzi_vise(array['ZB-UZE-003'], t.id('clan@test.hr'), public.danas() + 5);
select public.upisi_pregled('ZB-UZE-003', public.danas(), 'Ivo', 'ZA RASHOD', 'Oštećen plašt');
reset role;
select t.ok((select status from public.oprema where id = 'ZB-UZE-003') = 'RASHODOVANO', 'nalaz za rashod rashoduje komad');
select t.ok((select status from public.zaduzenja where oprema_id = 'ZB-UZE-003' order by id desc limit 1) = 'VRACENO',
  'nalaz za rashod zatvara zaduženje');

-- član prijavljuje događaj: komad odmah u karantenu
select t.kao('clan@test.hr');
select public.prijavi_dogadaj('ZB-UZE-001', public.danas(), 'Pad na oštar brid');
select t.greska($$ select public.postavi_status('ZB-UZE-001', 'NA STANJU') $$, 'samo oružar', 'član ne mijenja status');
select t.greska($$ select public.upisi_pregled('ZB-UZE-001', public.danas(), '', 'ISPRAVNO') $$, 'samo oružar', 'član ne upisuje pregled');
reset role;
select t.ok((select status from public.oprema where id = 'ZB-UZE-001') = 'KARANTENA', 'prijava događaja stavlja komad u karantenu');

-- status se ne mijenja izravno, samo kroz radnje
select t.kao('oruzar@test.hr');
-- u aplikaciji je svaki zahtjev svoja transakcija; ovdje zastavicu radnje treba ručno ugasiti
select set_config('oruzarna.rpc', '', true);
select t.greska($$ update public.oprema set status = 'NA STANJU' where id = 'ZB-UZE-001' $$,
  'status se mijenja kroz', 'status se ne mijenja izravnim upisom');
select t.greska($$ update public.oprema set id = 'ZB-UZE-099' where id = 'ZB-UZE-001' $$,
  'oznaka opreme se ne mijenja', 'oznaka se ne mijenja');
-- sigurnosna oprema iz karantene vraća se u uporabu ispravnim pregledom (vidi 10_karantena.sql)
select public.upisi_pregled('ZB-UZE-001', public.danas(), 'Ivo Oružar', 'ISPRAVNO', 'Pregledano nakon pada');
reset role;
select t.ok((select status from public.oprema where id = 'ZB-UZE-001') = 'NA STANJU', 'oružar vraća komad u uporabu ispravnim pregledom');

-- komplet: sadržaj ide s kompletom
select t.kao('oruzar@test.hr');
update public.oprema set mjesto_id = 'R-UZE' where id = 'ZB-KPL-001';
reset role;
select t.ok((select mjesto_id from public.oprema where id = 'ZB-KAR-001') = 'R-UZE', 'sadržaj kompleta seli s kompletom');
select t.ok((select zona from public.oprema where id = 'ZB-KAR-001') = 'Z1', 'zona prati mjesto');
select t.kao('oruzar@test.hr');
select t.greska($$ update public.oprema set komplet = 'ZB-KPL-001' where id = 'ZB-KPL-002' $$,
  'ima svoj sadržaj', 'komplet u kompletu nije dopušten');
reset role;

-- Nalaz "za servis" nije valjan pregled: kad se komad poslije vrati u uporabu, treba novi pregled.
select t.kao('oruzar@test.hr');
select public.upisi_pregled('ZB-KAR-002', public.danas() - 400, 'Ivo', 'ISPRAVNO');
select public.upisi_pregled('ZB-KAR-002', public.danas() - 5, 'Ivo', 'ZA SERVIS', 'Zapinje zatvarač');
select t.greska($$ select public.postavi_status('ZB-KAR-002', 'NA STANJU') $$, 'ispravnim pregledom',
  'nakon nalaza "za servis" komad se ne vraća u uporabu bez novog pregleda');
reset role;
select t.ok(public.psa_razlog(o) is not null, 'nalaz "za servis" se ne broji kao valjan pregled') from public.oprema o where id = 'ZB-KAR-002';
select t.ok((select zadnji_pregled from public.oprema_stanje where id = 'ZB-KAR-002') = public.danas() - 400,
  'zadnji valjan pregled u pregledu opreme preskače nalaz "za servis"');
select t.kao('oruzar@test.hr');
select public.upisi_pregled('ZB-KAR-002', public.danas(), 'Ivo', 'ISPRAVNO S NAPOMENOM', 'Zatvarač očišćen');
reset role;
select t.ok(public.psa_razlog(o) is null, 'ispravan pregled s napomenom vrijedi') from public.oprema o where id = 'ZB-KAR-002';
select t.ok((select status = 'NA SERVISU' from public.oprema where id = 'ZB-KAR-002'),
  'pregled ne vraća komad sa servisa; to radi upis servisa (pa pregled)');
