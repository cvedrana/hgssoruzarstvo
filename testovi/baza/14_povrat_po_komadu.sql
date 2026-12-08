-- Povrat po komadu (korak 22 plana): za svaki komad "u redu" ili "nije u redu", uz napomenu; što nije u redu
-- traži opis i ide u karantenu, s tim opisom kao razlogom. Sve se zaprima zajedno ili ništa.

insert into public.zaduzenja (oprema_id, clan_id, clan_ime, od, rok, status)
values ('ZB-RAS-001', t.id('clan@test.hr'), 'Ana Članica', public.danas() - 3, public.danas() + 4, 'AKTIVNO'),
       ('ZB-RAS-002', t.id('clan@test.hr'), 'Ana Članica', public.danas() - 3, public.danas() + 4, 'AKTIVNO');
-- komadi su stvarno vani, kao nakon izdavanja, pa povrat mora promijeniti njihovo stanje
select set_config('oruzarna.rpc', '1', true);
update public.oprema set status = 'ZADUŽENO' where id in ('ZB-RAS-001', 'ZB-RAS-002');
select set_config('oruzarna.rpc', '', true);
create temp table p on commit drop as
  select (select id from public.zaduzenja where oprema_id = 'ZB-RAS-001' and status = 'AKTIVNO') as a,
         (select id from public.zaduzenja where oprema_id = 'ZB-RAS-002' and status = 'AKTIVNO') as b;
grant select on p to authenticated;

select t.kao('clan@test.hr');
select t.greska($$ select public.zaprimi_povrat(jsonb_build_array(jsonb_build_object('id', (select a from p), 'ispravno', true))) $$,
  'povrat zaprima oružar', 'član ne zaprima povrat');
reset role;
select set_config('request.jwt.claims', '{}', true);

select t.kao('oruzar@test.hr');
select t.greska($$ select public.zaprimi_povrat(jsonb_build_array(
    jsonb_build_object('id', (select a from p), 'ispravno', true, 'opis', 'Malo prljavo'),
    jsonb_build_object('id', (select b from p), 'ispravno', false, 'opis', '  '))) $$,
  'Opiši što nije u redu sa ZB-RAS-002', 'komad koji nije u redu traži opis');
reset role;
select set_config('request.jwt.claims', '{}', true);
select t.ok((select count(*) = 2 from public.zaduzenja where status = 'AKTIVNO' and id in ((select a from p), (select b from p))),
  'bez opisa se ne zaprima ništa, ni komad koji je u redu');

select t.kao('oruzar@test.hr');
select t.ok(public.zaprimi_povrat(jsonb_build_array(
    jsonb_build_object('id', (select a from p), 'ispravno', true, 'opis', 'Malo prljavo'),
    jsonb_build_object('id', (select b from p), 'ispravno', false, 'opis', 'Puknuto kućište'))) = 2, 'povrat po komadu vraća broj komada');
reset role;
select set_config('request.jwt.claims', '{}', true);
select t.ok((select status = 'VRACENO' and stanje_povrat = 'ISPRAVNO S NAPOMENOM' and povrat_opis = 'Malo prljavo'
               from public.zaduzenja where id = (select a from p)), 'komad u redu s napomenom');
select t.ok((select status = 'NA STANJU' from public.oprema where id = 'ZB-RAS-001'), 'komad u redu vraća se na mjesto');
select t.ok((select stanje_povrat = 'OŠTEĆENO' and povrat_opis = 'Puknuto kućište' from public.zaduzenja where id = (select b from p)),
  'komad koji nije u redu ima opis oštećenja');
select t.ok((select status = 'KARANTENA' and prijava_opis = 'Vraćeno oštećeno: Puknuto kućište' from public.oprema_stanje where id = 'ZB-RAS-002'),
  'komad koji nije u redu je u karanteni, a opis je razlog');

-- Provjere ulaza (nalazi pregleda PR-a #34): bez oznake "ispravno" komad se ne vodi kao ispravan, opis od samih
-- razmaka i novih redova ne vrijedi, a isti komad dvaput i prevelik popis odbijaju se cijeli.
insert into public.zaduzenja (oprema_id, clan_id, clan_ime, od, rok, status)
values ('ZB-UZE-003', t.id('clan@test.hr'), 'Ana Članica', public.danas() - 2, public.danas() + 4, 'AKTIVNO'),
       ('ZB-KPL-001', t.id('clan@test.hr'), 'Ana Članica', public.danas() - 2, public.danas() + 4, 'AKTIVNO');
select set_config('oruzarna.rpc', '1', true);
update public.oprema set status = 'ZADUŽENO' where id in ('ZB-UZE-003', 'ZB-KPL-001');
select set_config('oruzarna.rpc', '', true);
create temp table q on commit drop as
  select (select id from public.zaduzenja where oprema_id = 'ZB-UZE-003' and status = 'AKTIVNO') as u,
         (select id from public.zaduzenja where oprema_id = 'ZB-KPL-001' and status = 'AKTIVNO') as k;
grant select on q to authenticated;

select t.kao('oruzar@test.hr');
select t.greska($$ select public.zaprimi_povrat(jsonb_build_array(jsonb_build_object('id', (select u from q)))) $$,
  'Za svaki komad treba reći je li u redu', 'bez oznake "ispravno" komad se ne zaprima kao ispravan');
select t.greska($$ select public.zaprimi_povrat(jsonb_build_array(jsonb_build_object('id', (select u from q), 'ispravno', null))) $$,
  'Za svaki komad treba reći je li u redu', 'ispravno: null se odbija');
select t.greska($$ select public.zaprimi_povrat(jsonb_build_array(jsonb_build_object('id', (select u from q), 'ispravno', false, 'opis', E'\n\t '))) $$,
  'Opiši što nije u redu sa ZB-UZE-003', 'opis od samih razmaka i novih redova ne vrijedi');
select t.greska($$ select public.zaprimi_povrat(jsonb_build_array(
    jsonb_build_object('id', (select u from q), 'ispravno', true), jsonb_build_object('id', (select u from q), 'ispravno', true))) $$,
  'Isti komad je u povratu dvaput', 'isti komad dvaput odbija se jasnom porukom');
select t.greska($$ select public.zaprimi_povrat((select jsonb_agg(jsonb_build_object('id', g, 'ispravno', true)) from generate_series(1, 501) g)) $$,
  'najviše 500 komada', 'prevelik povrat se odbija');
select t.ok(public.zaprimi_povrat(jsonb_build_array(
    jsonb_build_object('id', (select u from q), 'ispravno', false, 'opis', 'Oplet oštećen'),
    jsonb_build_object('id', (select k from q), 'ispravno', false, 'opis', 'Torba poderana'))) = 2,
  'sigurnosna oprema i komplet koji nisu u redu se zaprimaju');
reset role;
select set_config('request.jwt.claims', '{}', true);
select t.ok((select status = 'KARANTENA' and public.pregled_od(o) = public.danas() from public.oprema o where id = 'ZB-UZE-003'),
  'sigurnosna oprema koja nije u redu u karanteni je do pregleda od danas');
select t.ok((select status = 'KARANTENA' and public.nepregledani_sadrzaj(o) = 'ZB-KAR-001' from public.oprema o where id = 'ZB-KPL-001'),
  'komplet koji nije u redu je u karanteni, a sigurnosna oprema u njemu čeka pregled');
select t.ok((select count(*) = 0 from pg_proc where proname = 'razduzi' and pronamespace = 'public'::regnamespace),
  'nema stare funkcije razduzi: starija shema stvori samo svoju, pa poziv ne može biti dvosmislen');
select t.ok(not has_function_privilege('authenticated', 'public.razduzi_komad(bigint, text, text)', 'execute'),
  'povrat jednog komada nije dostupan izravno iz aplikacije');

-- Nalazi pregleda PR-a #40: tip i oblik svake stavke, šire praznine u opisu, stanje NULL u starom skupnom povratu.
insert into public.zaduzenja (oprema_id, clan_id, clan_ime, od, rok, status)
values ('ZB-RAS-002', t.id('clan@test.hr'), 'Ana Članica', public.danas() - 1, public.danas() + 4, 'AKTIVNO');
create temp table r on commit drop as select (select id from public.zaduzenja where oprema_id = 'ZB-RAS-002' and status = 'AKTIVNO') as a;
grant select on r to authenticated;
select t.kao('oruzar@test.hr');
select t.greska($$ select public.zaprimi_povrat('[null]'::jsonb) $$, 'Popis za povrat nije ispravan', 'stavka koja nije objekt se odbija');
select t.greska($$ select public.zaprimi_povrat(jsonb_build_array(jsonb_build_object('id', (select a from r)::text, 'ispravno', true))) $$,
  'Oznaka zaduženja nije ispravna', 'oznaka kao tekst se odbija jasnom porukom');
select t.greska($$ select public.zaprimi_povrat(jsonb_build_array(jsonb_build_object('id', (select a from r) + 0.5, 'ispravno', true))) $$,
  'Oznaka zaduženja nije ispravna', 'decimalna oznaka se odbija jasnom porukom');
select t.greska($$ select public.zaprimi_povrat(jsonb_build_array(jsonb_build_object('id', (select a from r), 'ispravno', false, 'opis', '{}'::jsonb))) $$,
  'Opis mora biti tekst', 'opis koji nije tekst se odbija');
select t.greska($$ select public.zaprimi_povrat(jsonb_build_array(jsonb_build_object('id', (select a from r), 'ispravno', false, 'opis', E'\r\u00a0\u200b'))) $$,
  'Opiši što nije u redu sa ZB-RAS-002', 'opis od CR, NBSP i nevidljivog razmaka ne vrijedi');
select t.greska($$ select public.zaprimi_povrat(jsonb_build_array(jsonb_build_object('id', (select a from r), 'ispravno', true),
    ('{"ispravno": true, "id": ' || (select a from r) || '.0}')::jsonb)) $$,
  'Isti komad je u povratu dvaput', '12 i 12.0 su isti komad');
select t.greska($$ select public.zaprimi_povrat((select jsonb_agg(jsonb_build_object('id', g, 'ispravno', true)) from generate_series(1, 500) g)) $$,
  'Otvoreno zaduženje nije pronađeno', '500 komada prolazi provjeru veličine');
select t.greska($$ select public.razduzi_vise(array[(select a from r)], null) $$, 'Nepoznato stanje pri povratu', 'bez stanja komad se ne vraća kao ispravan');
reset role;
select set_config('request.jwt.claims', '{}', true);
select t.ok((select status = 'AKTIVNO' from public.zaduzenja where id = (select a from r)), 'nakon odbijenih poziva zaduženje je i dalje aktivno');

-- stari skupni povrat i dalje radi (starija aplikacija na mobitelu)
insert into public.zaduzenja (oprema_id, clan_id, clan_ime, od, rok, status)
values ('ZB-UZE-001', t.id('clan@test.hr'), 'Ana Članica', public.danas() - 1, public.danas() + 4, 'AKTIVNO');
select t.kao('oruzar@test.hr');
select public.razduzi_vise(array(select id from public.zaduzenja where oprema_id = 'ZB-UZE-001' and status = 'AKTIVNO'), 'ISPRAVNO');
reset role;
select set_config('request.jwt.claims', '{}', true);
select t.ok((select count(*) = 0 from public.zaduzenja where oprema_id = 'ZB-UZE-001' and status = 'AKTIVNO'), 'razduzi_vise i dalje zaprima povrat');
