-- Poništavanje povrata (korak 24 plana): onaj tko je zaprimio može ga poništiti u 10 minuta, ako se komad od tada
-- nije mijenjao. Zaduženje je opet aktivno, komad zadužen, a prijava oštećenja iz povrata nestaje.

insert into public.zaduzenja (oprema_id, clan_id, clan_ime, od, rok, status)
values ('ZB-RAS-001', t.id('clan@test.hr'), 'Ana Članica', public.danas() - 2, public.danas() + 4, 'AKTIVNO'),
       ('ZB-UZE-003', t.id('clan@test.hr'), 'Ana Članica', public.danas() - 2, public.danas() + 4, 'AKTIVNO');
select set_config('oruzarna.rpc', '1', true);
update public.oprema set status = 'ZADUŽENO' where id in ('ZB-RAS-001', 'ZB-UZE-003');
select set_config('oruzarna.rpc', '', true);
create temp table p on commit drop as
  select (select id from public.zaduzenja where oprema_id = 'ZB-RAS-001' and status = 'AKTIVNO') as a,
         (select id from public.zaduzenja where oprema_id = 'ZB-UZE-003' and status = 'AKTIVNO') as b;
grant select on p to authenticated;

select t.kao('oruzar@test.hr');
select public.zaprimi_povrat(jsonb_build_array(jsonb_build_object('id', (select a from p), 'ispravno', true),
  jsonb_build_object('id', (select b from p), 'ispravno', false, 'opis', 'Plašt prerezan')));
reset role;
select set_config('request.jwt.claims', '{}', true);
select t.ok((select status = 'KARANTENA' from public.oprema where id = 'ZB-UZE-003')
        and exists (select 1 from public.dogadaji where oprema_id = 'ZB-UZE-003' and opis like 'Vraćeno oštećeno%'),
  'priprema: uže koje nije u redu je u karanteni, s prijavom');

select t.kao('clan@test.hr');
select t.greska($$ select public.ponisti_povrat(array[(select a from p)]) $$, 'Povrat poništava oružar', 'član ne poništava povrat');
reset role;
select set_config('request.jwt.claims', '{}', true);
select t.kao('procelnik@test.hr');
select t.greska($$ select public.ponisti_povrat(array[(select a from p)]) $$, 'samo onaj tko ga je zaprimio', 'drugi oružar ne poništava tuđi povrat');
reset role;
select set_config('request.jwt.claims', '{}', true);

select t.kao('oruzar@test.hr');
select t.ok(public.ponisti_povrat(array[(select a from p), (select b from p)]) = 2, 'poništavanje vraća broj komada');
reset role;
select set_config('request.jwt.claims', '{}', true);
select t.ok((select bool_and(status = 'AKTIVNO' and vrat is null and zaprimio is null and stanje_povrat is null and povrat_opis = '')
               from public.zaduzenja where id in ((select a from p), (select b from p))), 'zaduženja su opet aktivna, bez podataka o povratu');
select t.ok((select bool_and(status = 'ZADUŽENO') from public.oprema where id in ('ZB-RAS-001', 'ZB-UZE-003')), 'komadi su opet zaduženi');
select t.ok(not exists (select 1 from public.dogadaji where oprema_id = 'ZB-UZE-003' and opis like 'Vraćeno oštećeno%'),
  'prijava oštećenja iz povrata je obrisana');

select t.kao('oruzar@test.hr');
select t.greska($$ select public.ponisti_povrat(array[(select a from p)]) $$, 'već poništen', 'poništeno se ne poništava ponovno');
-- novi povrat, pa promjena komada (servis): poništavanje se odbija. Test je jedna transakcija (now() se ne mijenja),
-- pa se povrat pomakne minutu unatrag, kao da je bio u ranijoj transakciji.
select public.zaprimi_povrat(jsonb_build_array(jsonb_build_object('id', (select a from p), 'ispravno', true)));
reset role;
select set_config('request.jwt.claims', '{}', true);
select set_config('oruzarna.rpc', '1', true);
update public.zaduzenja set zaprimljeno = zaprimljeno - interval '1 minute' where id = (select a from p);
update public.oprema set status_od = status_od - interval '1 minute' where id = 'ZB-RAS-001';
select set_config('oruzarna.rpc', '', true);
select t.kao('oruzar@test.hr');
select public.postavi_status('ZB-RAS-001', 'NA SERVISU');
select t.greska($$ select public.ponisti_povrat(array[(select a from p)]) $$, 'u međuvremenu promijenio', 'komad promijenjen nakon povrata');
reset role;
select set_config('request.jwt.claims', '{}', true);

-- nakon 10 minuta više se ne poništava
select set_config('oruzarna.rpc', '1', true);
update public.oprema set status = 'NA STANJU' where id = 'ZB-RAS-001';
select set_config('oruzarna.rpc', '', true);
select t.kao('oruzar@test.hr');
select public.zaprimi_povrat(jsonb_build_array(jsonb_build_object('id', (select b from p), 'ispravno', true)));
reset role;
select set_config('request.jwt.claims', '{}', true);
update public.zaduzenja set zaprimljeno = zaprimljeno - interval '11 minutes' where id = (select b from p);
select t.kao('oruzar@test.hr');
select t.greska($$ select public.ponisti_povrat(array[(select b from p)]) $$, '10 minuta', 'poništava se samo 10 minuta nakon povrata');
reset role;
select set_config('request.jwt.claims', '{}', true);
select t.ok(not has_function_privilege('anon', 'public.ponisti_povrat(bigint[])', 'execute'), 'bez prijave se ne poništava');
