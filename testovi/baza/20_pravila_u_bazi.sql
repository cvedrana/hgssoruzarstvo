-- Pravila samo u bazi (korak 33 plana): pogled oprema_stanje daje aplikaciji datum sljedećeg pregleda, rok uporabe,
-- razlog zbog kojeg sigurnosna oprema nije za uporabu i razlog zbog kojeg se komad ne može posuditi. Isto pravilo
-- (zapreka) vrijedi i za provjeru prije zahtjeva, odobrenja i izdavanja.

create function pg_temp.posudivo(p text) returns boolean language plpgsql as $$
begin perform public.provjeri_posudivost(p); return true; exception when others then return false; end $$;

-- razna stanja: istekao servis, zaduženo, karantena i pregled od 29. 2. (prijestupna godina)
select set_config('oruzarna.rpc', '1', true);
update public.oprema set servis_do = public.danas() - 1 where id = 'ZB-UZE-003';
update public.oprema set status = 'ZADUŽENO' where id = 'ZB-RAS-001';
update public.oprema set status = 'KARANTENA', status_od = now() where id = 'ZB-UZE-001';
insert into public.oprema (id, kat, naziv, proizvodac, zona, mjesto_id, psa, dat_proiz, vijek, vrijednost, nabava)
values ('ZB-KAC-029', 'KAC', 'Kaciga s pregledom na prijestupni dan', 'Petzl', 'Z1', 'R-UZE', true, date '2024-02-29', 10, 0, null);
insert into public.pregledi (oprema_id, datum, pregledao, nalaz) values ('ZB-KAC-029', date '2024-02-29', 'Ivo Oružar', 'ISPRAVNO');
select set_config('oruzarna.rpc', '', true);

select t.ok((select bool_and((s.zapreka is null) = pg_temp.posudivo(s.id)) from public.oprema_stanje s),
  'za svaki komad aplikacija i provjera prije izdavanja kažu isto: posudiv je ili nije');
select t.ok((select count(*) from public.oprema_stanje where zapreka is null) > 0 and (select count(*) from public.oprema_stanje where zapreka is not null) >= 6,
  'u probnim podacima ima i posudivih i neposudivih komada');

-- kratki razlozi za aplikaciju
select t.ok((select zapreka from public.oprema_stanje where id = 'ZB-KAR-001') = 'Dio kompleta ZB-KPL-001', 'dio kompleta');
select t.ok((select zapreka from public.oprema_stanje where id = 'ZB-RAS-002') like 'Zona % se ne posuđuje', 'oprema za akciju');
select t.ok((select zapreka from public.oprema_stanje where id = 'ZB-RAS-001') = 'Zaduženo', 'zaduženo');
select t.ok((select zapreka from public.oprema_stanje where id = 'ZB-UZE-001') = 'Karantena', 'karantena');
select t.ok((select zapreka = psa_razlog and psa_razlog = 'Pregled istekao' from public.oprema_stanje where id = 'ZB-UZE-002'), 'istekao pregled');
select t.ok((select zapreka = 'Nema datuma proizvodnje' from public.oprema_stanje where id = 'ZB-KAC-001'), 'sigurnosna oprema s vijekom, a bez datuma proizvodnje');
select t.ok((select psa_razlog = 'Nema pregleda' and zapreka = 'Dio kompleta ZB-KPL-002' from public.oprema_stanje where id = 'ZB-KAR-002'),
  'sigurnosna oprema bez pregleda (u kompletu: razlog za posudbu je komplet)');
select t.ok((select zapreka = 'Rok servisa je istekao' from public.oprema_stanje where id = 'ZB-UZE-003'), 'istekao servis');
select t.ok((select zapreka = 'U kompletu je oprema koja nije za uporabu' from public.oprema_stanje where id = 'ZB-KPL-002'), 'komplet s neispravnim sadržajem');

-- datumi: pregled vrijedi 12 mjeseci (i od 29. 2.), rok uporabe je vijek u godinama od proizvodnje
select t.ok((select slj_pregled = date '2025-02-28' and rok_rashoda = date '2034-02-28' and psa_razlog = 'Pregled istekao'
             from public.oprema_stanje where id = 'ZB-KAC-029'), 'pregled od 29. 2. vrijedi do 28. 2. iduće godine, a rok uporabe isto');
select t.ok((select slj_pregled = zadnji_pregled + interval '12 months' from public.oprema_stanje where id = 'ZB-UZE-001'), 'sljedeći pregled je 12 mjeseci od zadnjeg');
select t.ok((select rok_rashoda is null from public.oprema_stanje where id = 'ZB-RAS-001'), 'oprema koja nije sigurnosna nema rok uporabe');

-- član vidi iste razloge (pravila rade s njegovim pravima)
select t.kao('clan@test.hr');
select t.ok((select count(*) from public.oprema_stanje where zapreka is not null) >= 6
  and (select zapreka from public.oprema_stanje where id = 'ZB-KPL-002') = 'U kompletu je oprema koja nije za uporabu'
  and (select psa_razlog from public.oprema_stanje where id = 'ZB-UZE-002') = 'Pregled istekao', 'član vidi iste razloge kao oružar');
reset role; select set_config('request.jwt.claims', '{}', true);
