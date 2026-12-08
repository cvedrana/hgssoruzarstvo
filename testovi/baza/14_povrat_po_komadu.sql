-- Povrat po komadu (korak 22 plana): za svaki komad "u redu" ili "nije u redu", uz napomenu; što nije u redu
-- traži opis i ide u karantenu, s tim opisom kao razlogom. Sve se zaprima zajedno ili ništa.

insert into public.zaduzenja (oprema_id, clan_id, clan_ime, od, rok, status)
values ('ZB-RAS-001', t.id('clan@test.hr'), 'Ana Članica', public.danas() - 3, public.danas() + 4, 'AKTIVNO'),
       ('ZB-RAS-002', t.id('clan@test.hr'), 'Ana Članica', public.danas() - 3, public.danas() + 4, 'AKTIVNO');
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
  'Opiši što nije u redu s ZB-RAS-002', 'komad koji nije u redu traži opis');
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

-- stari skupni povrat i dalje radi (starija aplikacija na mobitelu)
insert into public.zaduzenja (oprema_id, clan_id, clan_ime, od, rok, status)
values ('ZB-UZE-001', t.id('clan@test.hr'), 'Ana Članica', public.danas() - 1, public.danas() + 4, 'AKTIVNO');
select t.kao('oruzar@test.hr');
select public.razduzi_vise(array(select id from public.zaduzenja where oprema_id = 'ZB-UZE-001' and status = 'AKTIVNO'), 'ISPRAVNO');
reset role;
select set_config('request.jwt.claims', '{}', true);
select t.ok((select count(*) = 0 from public.zaduzenja where oprema_id = 'ZB-UZE-001' and status = 'AKTIVNO'), 'razduzi_vise i dalje zaprima povrat');
