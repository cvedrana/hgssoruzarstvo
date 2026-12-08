-- Karantena (korak 18 plana): sigurnosna oprema iz karantene vraća se u uporabu tek ispravnim pregledom.

select t.kao('clan@test.hr');
select public.prijavi_dogadaj('ZB-UZE-001', public.danas(), 'Udar kamena na vježbi');
reset role;
select t.ok((select status = 'KARANTENA' from public.oprema where id = 'ZB-UZE-001'), 'prijava oštećenja stavlja komad u karantenu');

select t.kao('oruzar@test.hr');
select t.greska($$ select public.postavi_status('ZB-UZE-001', 'NA STANJU') $$, 'tek nakon ispravnog pregleda',
  'sigurnosna oprema iz karantene ne vraća se u uporabu bez pregleda');
select public.upisi_pregled('ZB-UZE-001', public.danas(), 'Ivo Oružar', 'ISPRAVNO', 'Pregledano nakon udara');
reset role;
select t.ok((select status = 'NA STANJU' from public.oprema where id = 'ZB-UZE-001'), 'ispravan pregled vraća komad iz karantene u uporabu');

select t.kao('clan@test.hr');
select public.prijavi_dogadaj('ZB-RAS-001', public.danas(), 'Ne svijetli');
reset role;
select t.kao('oruzar@test.hr');
select public.postavi_status('ZB-RAS-001', 'NA STANJU');
reset role;
select t.ok((select status = 'NA STANJU' from public.oprema where id = 'ZB-RAS-001'), 'ostala oprema vraća se iz karantene i bez pregleda');
