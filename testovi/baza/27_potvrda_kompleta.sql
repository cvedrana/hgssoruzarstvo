-- Potvrda kompleta nije pregled (korak 41): „Komplet je potpun“ bilježi se kao provjera kompleta (nalaz KOMPLET POTPUN).
-- Kompletu koji je i sam sigurnosna oprema ne produljuje godišnji pregled, a spremnost Zone 0 je vidi kao provjeru.

-- torba koja je i sama sigurnosna oprema (npr. torba s užetom), s pregledom starijim od 12 mjeseci
update public.oprema set psa = true, dat_proiz = date '2023-01-01', vijek = 10 where id = 'ZB-KPL-001';
insert into public.pregledi (oprema_id, datum, pregledao, nalaz) values ('ZB-KPL-001', public.danas() - 430, 'Ivo Oružar', 'ISPRAVNO');
select t.ok((select psa_razlog is not null and zapreka is not null from public.oprema_stanje where id = 'ZB-KPL-001'),
  'torba s isteklim pregledom ne izdaje se');

select t.kao('oruzar@test.hr');
select public.potvrdi_komplet('ZB-KPL-001');
select public.potvrdi_komplet('ZB-KPL-002');
reset role; select set_config('request.jwt.claims', '{}', true);

select t.ok((select nalaz = 'KOMPLET POTPUN' from public.pregledi where oprema_id = 'ZB-KPL-001' order by id desc limit 1),
  'potvrda kompleta bilježi se kao provjera kompleta, ne kao ispravan pregled');
select t.ok((select psa_razlog is not null and zapreka is not null from public.oprema_stanje where id = 'ZB-KPL-001'),
  'potvrda kompleta ne produljuje istekli pregled sigurnosne opreme');
select t.ok((select zadnji_pregled = public.danas() - 430 from public.oprema_stanje where id = 'ZB-KPL-001'),
  'zadnji pregled ostaje stvarni pregled');
select t.ok((select zadnja_provjera_kompleta = public.danas() from public.oprema_stanje where id = 'ZB-KPL-001'),
  'pogled daje datum zadnje provjere kompleta (za spremnost Zone 0)');
select t.ok((select zadnja_provjera_kompleta = public.danas() from public.oprema_stanje where id = 'ZB-KPL-002'),
  'i za komplet koji nije sigurnosna oprema');

-- pravi pregled i dalje vraća torbu u uporabu, a vrijedi i kao provjera kompleta
select t.kao('oruzar@test.hr');
select public.upisi_pregled('ZB-KPL-001', public.danas(), 'Ivo Oružar', 'ISPRAVNO', 'Godišnji pregled');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.ok((select psa_razlog is null from public.oprema_stanje where id = 'ZB-KPL-001'), 'ispravan pregled produljuje pregled');
