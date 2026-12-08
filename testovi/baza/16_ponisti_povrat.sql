-- Poništavanje povrata (korak 24 plana i nalazi pregleda PR-a #45): onaj tko je zaprimio (po oznaci člana, ne po imenu)
-- može ga poništiti u 10 minuta, ako se od tada ništa nije dogodilo ni komadu ni sadržaju kompleta. Sigurnosna oprema
-- vraćena kao neispravna izlazi iz karantene pregledom, pa se njezin povrat ne poništava. Prijava oštećenja iz povrata
-- nestaje, a starije prijave ostaju.
--
-- Svaka datoteka testova je jedna transakcija (now() se ne mijenja). Kad test treba "kasniju" radnju, povrat se pomakne
-- minutu unatrag (zaprimljeno, status_od komada i dnevnik), kao da je bio u ranijoj transakciji.

insert into public.dogadaji (oprema_id, datum, opis, odluka, prijavio)
values ('ZB-RAS-001', public.danas() - 40, 'Stara prijava: ogrebotina', 'Ispravno nakon provjere', 'Ivo Oružar');
insert into public.zaduzenja (oprema_id, clan_id, clan_ime, od, rok, status)
values ('ZB-RAS-001', t.id('clan@test.hr'), 'Ana Članica', public.danas() - 2, public.danas() + 4, 'AKTIVNO'),
       ('ZB-UZE-003', t.id('clan@test.hr'), 'Ana Članica', public.danas() - 2, public.danas() + 4, 'AKTIVNO'),
       ('ZB-RAS-002', t.id('clan@test.hr'), 'Ana Članica', public.danas() - 2, public.danas() + 4, 'AKTIVNO'),
       ('ZB-KPL-001', t.id('clan@test.hr'), 'Ana Članica', public.danas() - 2, public.danas() + 4, 'AKTIVNO');
select set_config('oruzarna.rpc', '1', true);
update public.oprema set status = 'ZADUŽENO' where id in ('ZB-RAS-001', 'ZB-UZE-003', 'ZB-RAS-002', 'ZB-KPL-001');
select set_config('oruzarna.rpc', '', true);
create temp table p on commit drop as
  select (select id from public.zaduzenja where oprema_id = 'ZB-RAS-001' and status = 'AKTIVNO') as a,
         (select id from public.zaduzenja where oprema_id = 'ZB-UZE-003' and status = 'AKTIVNO') as b,
         (select id from public.zaduzenja where oprema_id = 'ZB-RAS-002' and status = 'AKTIVNO') as c,
         (select id from public.zaduzenja where oprema_id = 'ZB-KPL-001' and status = 'AKTIVNO') as k;
grant select on p to authenticated;

-- 1. svjetiljka nije u redu (karantena, prijava), uže u redu; poništava samo onaj tko je zaprimio
select t.kao('oruzar@test.hr');
select public.zaprimi_povrat(jsonb_build_array(jsonb_build_object('id', (select a from p), 'ispravno', false, 'opis', 'Ne pali se'),
  jsonb_build_object('id', (select b from p), 'ispravno', true)));
reset role; select set_config('request.jwt.claims', '{}', true);
select t.ok((select status = 'KARANTENA' from public.oprema where id = 'ZB-RAS-001')
        and exists (select 1 from public.dogadaji where oprema_id = 'ZB-RAS-001' and opis = 'Vraćeno oštećeno: Ne pali se'),
  'priprema: svjetiljka koja nije u redu je u karanteni, s prijavom');

select t.kao('clan@test.hr');
select t.greska($$ select public.ponisti_povrat(array[(select a from p)]) $$, 'Povrat poništava oružar', 'član ne poništava povrat');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.kao('procelnik@test.hr');
select t.greska($$ select public.ponisti_povrat(array[(select a from p)]) $$, 'samo onaj tko ga je zaprimio', 'drugi oružar ne poništava tuđi povrat');
update public.clanovi set ime = 'Ivo Oružar' where email = 'procelnik@test.hr';
select t.greska($$ select public.ponisti_povrat(array[(select a from p)]) $$, 'samo onaj tko ga je zaprimio',
  'ni kad se preimenuje u onoga tko je zaprimio');
reset role; select set_config('request.jwt.claims', '{}', true);

select t.kao('oruzar@test.hr');
select t.ok(public.ponisti_povrat(array[(select a from p), (select b from p)]) = 2, 'poništavanje vraća broj komada');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.ok((select bool_and(status = 'AKTIVNO' and vrat is null and zaprimio is null and stanje_povrat is null and povrat_opis = ''
                             and zaprimljeno is null and zaprimio_id is null)
               from public.zaduzenja where id in ((select a from p), (select b from p))), 'zaduženja su opet aktivna, bez podataka o povratu');
select t.ok((select bool_and(status = 'ZADUŽENO') from public.oprema where id in ('ZB-RAS-001', 'ZB-UZE-003')), 'komadi su opet zaduženi');
select t.ok(not exists (select 1 from public.dogadaji where oprema_id = 'ZB-RAS-001' and opis like 'Vraćeno oštećeno%'),
  'prijava oštećenja iz povrata je obrisana');
select t.ok(exists (select 1 from public.dogadaji where oprema_id = 'ZB-RAS-001' and opis = 'Stara prijava: ogrebotina'),
  'starija prijava istog komada ostaje');
select t.kao('oruzar@test.hr');
select t.greska($$ select public.ponisti_povrat(array[(select a from p)]) $$, 'već poništen', 'poništeno se ne poništava ponovno');

-- 2. sigurnosna oprema vraćena kao neispravna izlazi iz karantene pregledom, pa se povrat ne poništava
select public.zaprimi_povrat(jsonb_build_array(jsonb_build_object('id', (select b from p), 'ispravno', false, 'opis', 'Plašt prerezan')));
select t.greska($$ select public.ponisti_povrat(array[(select b from p)]) $$, 'sigurnosna oprema', 'sigurnosna oprema koja nije u redu ne vraća se poništavanjem');
reset role; select set_config('request.jwt.claims', '{}', true);

-- 3. nakon povrata nešto se dogodilo: poništavanje se odbija. Povrati su minutu raniji (vidi uvod).
select t.kao('oruzar@test.hr');
select public.zaprimi_povrat(jsonb_build_array(jsonb_build_object('id', (select a from p), 'ispravno', true),
  jsonb_build_object('id', (select c from p), 'ispravno', false, 'opis', 'Kućište puklo'),
  jsonb_build_object('id', (select k from p), 'ispravno', true)));
reset role; select set_config('request.jwt.claims', '{}', true);
select set_config('oruzarna.rpc', '1', true);
update public.zaduzenja set zaprimljeno = zaprimljeno - interval '1 minute' where id in ((select a from p), (select c from p), (select k from p));
update public.oprema set status_od = status_od - interval '1 minute' where id in ('ZB-RAS-001', 'ZB-RAS-002', 'ZB-KPL-001');
update public.dogadaji set upisano = upisano - interval '1 minute' where upisano = now();
update public.dnevnik set kad = kad - interval '1 minute' where kad = now();
select set_config('oruzarna.rpc', '', true);
-- 3a. član je u međuvremenu zatražio svjetiljku
select t.kao('clan2@test.hr');
select public.zatrazi_vise(array['ZB-RAS-001'], public.danas() + 2, 'Vježba');
reset role; select set_config('request.jwt.claims', '{}', true);
-- 3b. svjetiljka 2 premještena iz karantene na servis (status_od se pritom ne mijenja)
select t.kao('oruzar@test.hr');
select public.postavi_status('ZB-RAS-002', 'NA SERVISU');
-- 3c. u kompletu je karabiner prijavljen kao oštećen
select public.prijavi_dogadaj('ZB-KAR-001', public.danas(), 'Pao s police');
select t.greska($$ select public.ponisti_povrat(array[(select a from p)]) $$, 'u međuvremenu promijenio', 'komad je u međuvremenu tražen');
select t.greska($$ select public.ponisti_povrat(array[(select c from p)]) $$, 'u međuvremenu promijenio', 'komad je premješten iz karantene na servis');
select t.greska($$ select public.ponisti_povrat(array[(select k from p)]) $$, 'u međuvremenu promijenio', 'sadržaj kompleta se promijenio');
reset role; select set_config('request.jwt.claims', '{}', true);

-- 4. nakon 10 minuta više se ne poništava
select set_config('oruzarna.rpc', '1', true);
update public.zaduzenja set status = 'AKTIVNO', vrat = null, zaprimio = null, stanje_povrat = null, zaprimljeno = null, zaprimio_id = null
 where id = (select a from p);
update public.zaduzenja set status = 'OTKAZANO' where oprema_id = 'ZB-RAS-001' and status = 'ZAHTJEV';
update public.oprema set status = 'ZADUŽENO' where id = 'ZB-RAS-001';
select set_config('oruzarna.rpc', '', true);
select t.kao('oruzar@test.hr');
select public.zaprimi_povrat(jsonb_build_array(jsonb_build_object('id', (select a from p), 'ispravno', true)));
reset role; select set_config('request.jwt.claims', '{}', true);
update public.zaduzenja set zaprimljeno = zaprimljeno - interval '11 minutes' where id = (select a from p);
select t.kao('oruzar@test.hr');
select t.greska($$ select public.ponisti_povrat(array[(select a from p)]) $$, '10 minuta', 'poništava se samo 10 minuta nakon povrata');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.ok(not has_function_privilege('anon', 'public.ponisti_povrat(bigint[])', 'execute'), 'bez prijave se ne poništava');

-- 5. komplet čija je jedina sigurnosna oprema rashodovana: rashodovani komad više nije dio kompleta (aplikacija ga ne broji
--    ni u sadržaj), pa se povrat kompleta koji nije u redu poništava kao obična oprema (pregled PR-a #50)
select set_config('oruzarna.rpc', '1', true);
update public.oprema set status = 'RASHODOVANO' where id = 'ZB-KAR-002';
insert into public.zaduzenja (oprema_id, clan_id, clan_ime, od, rok, status)
values ('ZB-KPL-002', t.id('clan@test.hr'), 'Ana Članica', public.danas() - 1, public.danas() + 4, 'AKTIVNO');
update public.oprema set status = 'ZADUŽENO' where id = 'ZB-KPL-002';
select set_config('oruzarna.rpc', '', true);
create temp table p2 on commit drop as
  select (select id from public.zaduzenja where oprema_id = 'ZB-KPL-002' and status = 'AKTIVNO') as k;
grant select on p2 to authenticated;
select t.kao('oruzar@test.hr');
select public.zaprimi_povrat(jsonb_build_array(jsonb_build_object('id', (select k from p2), 'ispravno', false, 'opis', 'Torba poderana')));
select t.ok(public.ponisti_povrat(array[(select k from p2)]) = 1,
  'komplet čija je jedina sigurnosna oprema rashodovana poništava se kao obična oprema');
reset role; select set_config('request.jwt.claims', '{}', true);

-- 6. poništavanje ne prelazi na opći plan, pa dnevnik ne pretražuje cijeli (pregled PR-a #50)
select t.ok((select proconfig from pg_proc where oid = 'public.ponisti_povrat(bigint[])'::regprocedure)
            @> array['plan_cache_mode=force_custom_plan'], 'poništavanje povrata uvijek koristi plan s indeksom');
