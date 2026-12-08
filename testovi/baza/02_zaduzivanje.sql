-- Zadužnica: član traži, oružar odobrava ili izdaje, član javlja povrat, oružar zaprima.

select t.kao('clan@test.hr');
select t.greska($$ select public.zatrazi_vise(array['ZB-RAS-002'], public.danas() + 3, 'vježba') $$,
  'ne posuđuje', 'Zona 0 se ne posuđuje');
select t.greska($$ select public.zatrazi_vise(array['ZB-UZE-002'], public.danas() + 3, '') $$,
  'pregled istekao', 'uže s isteklim pregledom se ne izdaje');
select t.greska($$ select public.zatrazi_vise(array['ZB-KAC-001'], public.danas() + 3, '') $$,
  'nema datuma proizvodnje', 'kaciga bez datuma proizvodnje se ne izdaje');
select t.greska($$ select public.zatrazi_vise(array['ZB-KAR-001'], public.danas() + 3, '') $$,
  'dio kompleta', 'komad iz kompleta se ne zadužuje zasebno');
select t.greska($$ select public.zatrazi_vise(array['ZB-KPL-002'], public.danas() + 3, '') $$,
  'koji nije za uporabu', 'komplet s neispravnim sadržajem se ne izdaje');
select t.greska($$ select public.zatrazi_vise(array['ZB-RAS-001'], public.danas() - 1, '') $$,
  'rok povrata', 'rok povrata ne smije biti u prošlosti');
select t.greska($$ select public.zatrazi_vise('{}'::text[], public.danas() + 1, '') $$, 'prazna', 'prazna zadužnica');

create temp table z on commit drop as
  select public.zatrazi_vise(array['ZB-RAS-001','ZB-UZE-001','ZB-KPL-001'], public.danas() + 3, 'Vježba Ivanščica') as id;
select t.ok(t.broj($q$ select * from public.zaduzenja where status = 'ZAHTJEV' $q$) = 3, 'zadužnica s tri komada je poslana');
select t.greska($$ select public.zatrazi_vise(array['ZB-RAS-001'], public.danas() + 3, '') $$,
  'već imaš otvoren zahtjev', 'isti komad se ne traži dvaput');
select t.greska($$ select public.odluci_zaduznicu((select id from z), true) $$, 'samo oružar', 'član ne odobrava');
reset role;

-- drugi član traži isti komad
select t.kao('clan2@test.hr');
select public.zatrazi_vise(array['ZB-RAS-001'], public.danas() + 2, '');
reset role;

-- oružar odobrava, ali izuzme uže
select t.kao('oruzar@test.hr');
select t.ok(public.odluci_zaduznicu((select id from z), true, '', null,
  array(select id from public.zaduzenja where oprema_id = 'ZB-UZE-001' and status = 'ZAHTJEV')) = 2, 'odobrena su dva komada');
reset role;
select t.ok((select status from public.oprema where id = 'ZB-RAS-001') = 'ZADUŽENO', 'lampa je zadužena');
select t.ok((select status from public.oprema where id = 'ZB-UZE-001') = 'NA STANJU', 'izuzeto uže ostaje na stanju');
select t.ok((select status from public.zaduzenja where oprema_id = 'ZB-RAS-001' and clan_id = t.id('clan2@test.hr')) = 'ODBIJENO',
  'zahtjev drugog člana za isti komad se sam odbija');
select t.ok((select count(*) from public.zaduzenja where status = 'AKTIVNO') = 2, 'dva aktivna zaduženja');

-- drugi član vidi tko ima lampu, ali ne i tuđa zaduženja
select t.kao('clan2@test.hr');
select t.ok((select clan_ime from public.vani() where oprema_id = 'ZB-RAS-001') = 'Ana Članica', 'svi vide tko ima komad');
select t.ok(t.broj($q$ select * from public.zaduzenja where clan_id <> public.ja() $q$) = 0, 'član ne vidi tuđa zaduženja');
reset role;

-- član javlja povrat
select t.kao('clan@test.hr');
select t.ok(public.javi_povrat(array(select id from public.zaduzenja where status = 'AKTIVNO'), 'Vraćeno na regal') = 2, 'član javlja povrat');
select t.greska($$ select public.razduzi_vise(array(select id from public.zaduzenja where status = 'AKTIVNO'), 'ISPRAVNO') $$,
  'povrat zaprima oružar', 'član ne može sam zaprimiti povrat');
reset role;
select t.ok((select status from public.oprema where id = 'ZB-RAS-001') = 'ZADUŽENO', 'nakon javljenog povrata komad je i dalje zadužen');

-- oružar zaprima povrat, lampa ide na servis
select t.kao('oruzar@test.hr');
select public.razduzi_vise(
  array(select id from public.zaduzenja where oprema_id = 'ZB-RAS-001' and status = 'AKTIVNO'), 'ZA SERVIS');
select public.razduzi_vise(
  array(select id from public.zaduzenja where oprema_id = 'ZB-KPL-001' and status = 'AKTIVNO'), 'ISPRAVNO');
reset role;
select t.ok((select status from public.oprema where id = 'ZB-RAS-001') = 'NA SERVISU', 'povrat "za servis" šalje komad na servis');
select t.ok((select status from public.oprema where id = 'ZB-KPL-001') = 'NA STANJU', 'ispravan povrat vraća komad na stanje');

-- trajno zaduženje bez roka
select t.kao('oruzar@test.hr');
select public.zaduzi_vise(array['ZB-UZE-001'], t.id('clan2@test.hr'), null, 'Osobna oprema', true);
reset role;
select t.ok((select trajno and rok is null from public.zaduzenja where oprema_id = 'ZB-UZE-001' and status = 'AKTIVNO'),
  'trajno zaduženje nema rok povrata');
