-- Prijava oštećenja bez zloupotrebe (korak 39): datum nije u budućnosti ni stariji od 30 dana, a loš datum iz starije
-- verzije više ne zaključava opremu zauvijek. Član prijavljuje najviše 5 puta na sat. Oružar odbacuje neosnovanu
-- prijavu: povijest ostaje, a komad se vraća u stanje prije prijave.

-- datum
select t.kao('clan@test.hr');
select t.greska($$ select public.prijavi_dogadaj('ZB-UZE-001', public.danas() + 1, 'Pad') $$, 'budućnosti', 'prijava sa sutrašnjim datumom se odbija');
select t.greska($$ select public.prijavi_dogadaj('ZB-UZE-001', date '2999-12-31', 'Pad') $$, 'budućnosti', 'i prijava s datumom 2999.');
select t.greska($$ select public.prijavi_dogadaj('ZB-UZE-001', public.danas() - 31, 'Pad') $$, '30 dana', 'prijava starija od 30 dana se odbija');
select public.prijavi_dogadaj('ZB-UZE-001', public.danas() - 30, 'Pad s 3 m na vježbi');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.ok((select status = 'KARANTENA' from public.oprema where id = 'ZB-UZE-001'), 'prijava od prije točno 30 dana vrijedi');
select t.ok((select prijavio_id = t.id('clan@test.hr') and status_prije = 'NA STANJU' from public.dogadaji
              where oprema_id = 'ZB-UZE-001' order by id desc limit 1), 'prijava pamti tko je prijavio (id) i stanje prije prijave');

-- prijava s datumom u budućnosti iz starije verzije: pregled je i dalje vraća u uporabu
insert into public.dogadaji(oprema_id, datum, opis, odluka, prijavio) values ('ZB-UZE-003', date '2999-12-31', 'Stara prijava', 'Karantena do pregleda.', 'Netko');
select set_config('oruzarna.rpc', '1', true);
update public.oprema set status = 'KARANTENA' where id = 'ZB-UZE-003';
select set_config('oruzarna.rpc', '', true);
select t.ok((select pregled_od <= public.danas() from public.oprema_stanje where id = 'ZB-UZE-003'),
  'prijava s datumom iza dana upisa ne pomiče datum od kojeg vrijedi pregled');
select t.kao('oruzar@test.hr');
select public.upisi_pregled('ZB-UZE-003', public.danas(), 'Ivo Oružar', 'ISPRAVNO', 'Pregled nakon prijave');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.ok((select status = 'NA STANJU' from public.oprema where id = 'ZB-UZE-003'), 'ispravan pregled vraća i komad sa starom prijavom iz budućnosti');

-- član najviše 5 prijava na sat, oružar bez ograničenja
select t.kao('clan@test.hr');
select public.prijavi_dogadaj(x, public.danas(), 'Oštećenje') from unnest(array['ZB-UZE-002', 'ZB-KAC-001', 'ZB-RAS-001', 'ZB-RAS-002']) x;
select t.greska($$ select public.prijavi_dogadaj('ZB-KPL-002', public.danas(), 'Oštećenje') $$, 'Previše prijava',
  'šesta prijava istog člana u sat vremena se odbija');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.ok((select status <> 'KARANTENA' from public.oprema where id = 'ZB-KPL-002'), 'odbijena prijava ne stavlja komad u karantenu');
select t.kao('oruzar@test.hr');
select public.prijavi_dogadaj('ZB-RAS-002', public.danas(), 'I oružar vidi da ne svijetli');
select public.prijavi_dogadaj('ZB-KPL-002', public.danas(), 'Fali karabiner');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.ok((select status = 'KARANTENA' from public.oprema where id = 'ZB-KPL-002'), 'oružar prijavljuje bez ograničenja');

-- odbacivanje: samo oružar, uz razlog, jednom
select t.kao('clan@test.hr');
select t.greska(format('select public.odbaci_prijavu(%s, %L)', (select id from public.dogadaji where oprema_id = 'ZB-UZE-001' order by id desc limit 1), 'Greška'),
  'oružar', 'član ne odbacuje prijavu');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.kao('oruzar@test.hr');
select t.greska(format('select public.odbaci_prijavu(%s, %L)', (select id from public.dogadaji where oprema_id = 'ZB-UZE-001' order by id desc limit 1), '  '),
  'zašto', 'odbacivanje traži razlog');
select t.ok(public.odbaci_prijavu((select id from public.dogadaji where oprema_id = 'ZB-UZE-001' order by id desc limit 1),
  'Uže nije bilo na vježbi') = 'NA STANJU', 'odbacivanje vraća stanje prije prijave');
select t.greska(format('select public.odbaci_prijavu(%s, %L)', (select id from public.dogadaji where oprema_id = 'ZB-UZE-001' order by id desc limit 1), 'Opet'),
  'već odbačena', 'prijava se odbacuje jednom');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.ok((select status = 'NA STANJU' from public.oprema where id = 'ZB-UZE-001'), 'sigurnosna oprema s odbačenom prijavom vraća se bez pregleda');
select t.ok((select odbaceno is not null and odbacio = 'Ivo Oružar' and odluka = 'Odbačeno (Ivo Oružar): Uže nije bilo na vježbi.' from public.dogadaji
              where oprema_id = 'ZB-UZE-001' order by id desc limit 1), 'odbačena prijava ostaje u povijesti s razlogom i tko ju je odbacio');

-- dvije prijave istog komada: komad ostaje u karanteni dok god je jedna neodbačena
select t.kao('oruzar@test.hr');
select public.odbaci_prijavu((select id from public.dogadaji where oprema_id = 'ZB-RAS-002' and prijavio_id = t.id('clan@test.hr')), 'Član se zabunio');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.ok((select status = 'KARANTENA' from public.oprema where id = 'ZB-RAS-002'), 'druga, neodbačena prijava drži komad u karanteni');

-- sve prijave jednog člana od nekog trenutka odjednom
select t.kao('oruzar@test.hr');
select t.ok(public.odbaci_prijave_clana(t.id('clan@test.hr'), now() - interval '1 hour', 'Prijave s tuđeg mobitela') = 3,
  'odbačene su sve preostale prijave člana od tog trenutka (3)');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.ok((select count(*) = 3 from public.oprema where id in ('ZB-UZE-002', 'ZB-KAC-001', 'ZB-RAS-001') and status = 'NA STANJU'),
  'komadi s odbačenim prijavama vraćeni su u uporabu');
select t.ok((select status = 'KARANTENA' from public.oprema where id = 'ZB-RAS-002'), 'oružareva prijava istog komada ostaje');

-- zadužen komad: odbacivanje ga vraća u zaduženo, a zaduženje ostaje
select t.kao('oruzar@test.hr');
select public.zaduzi_vise(array['ZB-KPL-001'], t.id('clan2@test.hr'), public.danas() + 7, 'Vježba');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.kao('clan2@test.hr');
select public.prijavi_dogadaj('ZB-KPL-001', public.danas(), 'Torba poderana');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.kao('oruzar@test.hr');
select t.ok(public.odbaci_prijavu((select id from public.dogadaji where oprema_id = 'ZB-KPL-001' and prijavio_id = t.id('clan2@test.hr')),
  'Torba je cijela') = 'ZADUŽENO', 'zadužen komad s odbačenom prijavom opet je zadužen');
select t.greska(format('select public.odbaci_prijavu(%s, %L)', (select id from public.dogadaji where oprema_id = 'ZB-UZE-003' and opis = 'Stara prijava'), 'x'),
  'nije', 'prijava komada koji zbog nje više nije u karanteni (i nije prijava člana) ne odbacuje se');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.ok((select status = 'AKTIVNO' from public.zaduzenja where oprema_id = 'ZB-KPL-001' order by id desc limit 1), 'zaduženje ostaje aktivno');
