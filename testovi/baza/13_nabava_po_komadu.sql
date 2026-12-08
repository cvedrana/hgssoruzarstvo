-- Nabava po komadu (korak 13 plana): dobavljač, račun, narudžba i otpis kroz koliko godina.

select t.kao('oruzar@test.hr');
select public.unesi_opremu('[{"id":"ZB-RAS-201","kat":"RAS","naziv":"AED Philips HeartStart","zona":"Z6","vrijednost":1500,
  "nabava":"2024-05-01","dobavljac":" Medi-Tech d.o.o. ","racun":"R-77/2024","narudzba":"N-12","otpis_godina":8}]'::jsonb);
reset role;
select set_config('request.jwt.claims', '{}', true);
select t.ok((select dobavljac = 'Medi-Tech d.o.o.' and racun = 'R-77/2024' and narudzba = 'N-12' and otpis_godina = 8
               from public.oprema where id = 'ZB-RAS-201'), 'unos sprema dobavljača, račun, narudžbu i otpis po komadu');
select t.ok((select dobavljac = '' and racun = '' and otpis_godina is null from public.oprema where id = 'ZB-UZE-001'),
  'postojeća oprema nema dobavljača, a otpis ide prema postavci');

select t.kao('oruzar@test.hr');
select t.greska($$ update public.oprema set otpis_godina = 0 where id = 'ZB-UZE-001' $$, 'oprema_otpis_godina_raspon', 'otpis kroz 0 godina se odbija');
select t.greska($$ update public.oprema set otpis_godina = 51 where id = 'ZB-UZE-001' $$, 'oprema_otpis_godina_raspon', 'otpis dulji od 50 godina se odbija');
update public.oprema set dobavljac = 'Planinarski centar', racun = 'R-1', otpis_godina = 3 where id = 'ZB-UZE-001';
reset role;
select set_config('request.jwt.claims', '{}', true);
select t.ok((select dobavljac = 'Planinarski centar' and racun = 'R-1' and otpis_godina = 3 from public.oprema_stanje where id = 'ZB-UZE-001'),
  'oružar mijenja dobavljača, račun i otpis, a pogled opreme ih vraća');

select t.kao('clan@test.hr');
update public.oprema set dobavljac = 'Uljez' where id = 'ZB-UZE-001';   -- pravila pristupa to tiho odbiju
reset role;
select set_config('request.jwt.claims', '{}', true);
select t.ok((select dobavljac = 'Planinarski centar' from public.oprema where id = 'ZB-UZE-001'), 'član ne mijenja podatke o nabavi');
