-- Servis s rokom (korak 9 plana): istekao servis ne izdaje se, ni u kompletu; servis upisuje samo oružar.

update public.oprema set servis_do = public.danas() - 1 where id = 'ZB-RAS-001';
select t.greska($$ select public.provjeri_posudivost('ZB-RAS-001') $$, 'rok servisa', 'komad s isteklim servisom ne izdaje se');
update public.oprema set servis_do = public.danas() + 10 where id = 'ZB-RAS-001';
select t.ok((select id = 'ZB-RAS-001' from public.provjeri_posudivost('ZB-RAS-001')), 'servis u roku ne smeta izdavanju');

update public.oprema set komplet = 'ZB-KPL-001', servis_do = public.danas() - 1 where id = 'ZB-RAS-002';
select t.greska($$ select public.provjeri_posudivost('ZB-KPL-001') $$, 'istekao rok servisa', 'komplet s dijelom kojemu je istekao servis ne izdaje se');
update public.oprema set komplet = null, servis_do = null where id = 'ZB-RAS-002';

select t.kao('clan@test.hr');
select t.greska($$ select public.upisi_servis('ZB-RAS-001', public.danas(), public.danas() + 365, '') $$, 'samo oružar', 'član ne upisuje servis');
reset role;

select t.kao('oruzar@test.hr');
select t.greska($$ select public.upisi_servis('ZB-RAS-001', public.danas() + 1, null, '') $$, 'budućnosti', 'datum servisa nije u budućnosti');
select t.greska($$ select public.upisi_servis('ZB-RAS-001', public.danas(), public.danas(), '') $$, 'nakon ovoga', 'sljedeći servis je nakon ovoga');
select public.postavi_status('ZB-RAS-001', 'NA SERVISU');
select public.upisi_servis('ZB-RAS-001', public.danas(), public.danas() + 365, 'Zamijenjena baterija');
reset role;
select t.ok((select servis_do = public.danas() + 365 and status = 'NA STANJU' from public.oprema where id = 'ZB-RAS-001'),
  'upis servisa postavlja novi rok i vraća komad sa servisa na mjesto');
select t.ok(exists (select 1 from public.dogadaji where oprema_id = 'ZB-RAS-001' and vrsta = 'SERVIS'
                     and opis = 'Zamijenjena baterija' and prijavio = 'Ivo Oružar'),
  'servis je zapisan u povijest komada, kao servis, a ne kao oštećenje');
