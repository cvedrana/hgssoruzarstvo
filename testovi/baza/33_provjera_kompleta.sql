-- Provjera kompleta po komadu (korak 59).

select t.kao('oruzar@test.hr');
select public.provjeri_komplet('ZB-KPL-001', array['ZB-KAR-001'], 'Posuđen za vježbu');
select t.ok((select nalaz = 'KOMPLET NEPOTPUN' and nedostaje = array['ZB-KAR-001'] and napomena like 'Fali: % (ZB-KAR-001). Posuđen za vježbu'
  from public.pregledi where oprema_id = 'ZB-KPL-001' order by id desc limit 1), 'nepotpun komplet pamti što fali, uz napomenu');
select t.ok((select nedostaje_u_kompletu = array['ZB-KAR-001'] from public.oprema_stanje where id = 'ZB-KPL-001'), 'aplikacija vidi što fali');
select t.greska($$ select public.provjeri_komplet('ZB-KPL-001', array['ZB-UZE-001']) $$, 'Nije u kompletu', 'komad iz drugog kompleta se ne prima');
select public.provjeri_komplet('ZB-KPL-001');
select t.ok((select nalaz = 'KOMPLET POTPUN' and nedostaje is null from public.pregledi where oprema_id = 'ZB-KPL-001' order by id desc limit 1),
  'bez nedostataka je komplet potpun');
select t.ok((select nedostaje_u_kompletu is null from public.oprema_stanje where id = 'ZB-KPL-001'), 'potpuna provjera briše nedostatke');
select t.ok((select zadnja_provjera_kompleta = public.danas() from public.oprema_stanje where id = 'ZB-KPL-001'), 'potpuna provjera je zadnja provjera kompleta');
select public.potvrdi_komplet('ZB-KPL-001');
select t.ok((select nalaz = 'KOMPLET POTPUN' from public.pregledi where oprema_id = 'ZB-KPL-001' order by id desc limit 1), 'stari gumb i dalje radi');
-- pregled nakon PR-a #101: popis mora biti cijeli sadašnji sadržaj; komad izvan uporabe nije prisutan;
-- ispravan pregled same torbe ne briše što je falilo
select t.greska($$ select public.provjeri_komplet('ZB-KPL-001', '{}', '', '{}') $$, 'Sadržaj kompleta se promijenio',
  'komad koji nije bio na popisu ne zapisuje se kao prisutan');
select public.provjeri_komplet('ZB-KPL-001', '{}', '', array['ZB-KAR-001']);
select t.ok((select nalaz = 'KOMPLET POTPUN' from public.pregledi where oprema_id = 'ZB-KPL-001' order by id desc limit 1), 'cijeli popis je potpun');
reset role; select set_config('request.jwt.claims', '{}', true);
set local session_replication_role = replica;
update public.oprema set status = 'KARANTENA' where id = 'ZB-KAR-001';
set local session_replication_role = origin;
select t.kao('oruzar@test.hr');
select t.greska($$ select public.provjeri_komplet('ZB-KPL-001', '{}', '', array['ZB-KAR-001']) $$, 'Izvan uporabe',
  'komad u karanteni nije prisutan u kompletu');
reset role; select set_config('request.jwt.claims', '{}', true);
set local session_replication_role = replica;
update public.oprema set status = 'NA STANJU' where id = 'ZB-KAR-001';
update public.oprema set psa = true where id = 'ZB-KPL-001';
set local session_replication_role = origin;
select t.kao('oruzar@test.hr');
select public.provjeri_komplet('ZB-KPL-001', array['ZB-KAR-001'], '', '{}');
select public.upisi_pregled('ZB-KPL-001', public.danas(), 'Ivo', 'ISPRAVNO');
select t.ok((select nedostaje_u_kompletu = array['ZB-KAR-001'] from public.oprema_stanje where id = 'ZB-KPL-001'),
  'ispravan pregled torbe ne briše što je falilo');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.kao('clan@test.hr');
select t.greska($$ select public.provjeri_komplet('ZB-KPL-001') $$, 'samo oružar', 'član ne provjerava komplet');
reset role; select set_config('request.jwt.claims', '{}', true);
