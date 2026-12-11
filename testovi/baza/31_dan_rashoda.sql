-- Dan rashoda (korak 56): baza ga upisuje kad komad ode u rashod i ne da ga mijenjati.

select t.kao('oruzar@test.hr');
select public.postavi_status('ZB-RAS-002', 'RASHODOVANO');
select t.ok((select rashodovano = public.danas() from public.oprema where id = 'ZB-RAS-002'), 'rashod upisuje današnji dan rashoda');
update public.oprema set rashodovano = public.danas() - 400 where id = 'ZB-RAS-002';
select t.ok((select rashodovano = public.danas() from public.oprema where id = 'ZB-RAS-002'), 'upisan dan rashoda ne mijenja se');
select t.ok((select rashodovano is null from public.oprema where id = 'ZB-UZE-001'), 'komad u uporabi nema dan rashoda');
update public.oprema set rashodovano = public.danas() where id = 'ZB-UZE-001';
select t.ok((select rashodovano is null from public.oprema where id = 'ZB-UZE-001'), 'komad u uporabi ne dobiva dan rashoda ručno');
select t.ok((select rashodovano = public.danas() from public.oprema_stanje where id = 'ZB-RAS-002'), 'aplikacija dan rashoda vidi u oprema_stanje');
reset role; select set_config('request.jwt.claims', '{}', true);

-- Nadogradnja: dan rashoda iz dnevnika. Pravi prijelaz u rashod daje dan (po zagrebačkom vremenu); izmjena komada koji je
-- već na početku dnevnika rashodovan ne daje lažan dan; komad bez zapisa ostaje bez dana (pregled PR-a #97).
set local session_replication_role = replica;
update public.oprema set status = 'RASHODOVANO', rashodovano = null where id in ('ZB-UZE-001', 'ZB-UZE-003', 'ZB-KAC-001');
insert into public.dnevnik (kad, tablica, radnja, redak, novo, staro) values
  ('2026-12-03 10:00+01', 'oprema', 'UPDATE', 'ZB-UZE-001', '{"status": "NA STANJU"}', null),
  ('2026-12-04 23:30+00', 'oprema', 'UPDATE', 'ZB-UZE-001', '{"status": "RASHODOVANO"}', null),
  ('2026-12-05 09:00+01', 'oprema', 'UPDATE', 'ZB-UZE-003', '{"status": "RASHODOVANO", "napomena": "x"}', null),
  ('2026-12-09 09:00+01', 'oprema', 'UPDATE', 'ZB-UZE-003', '{"status": "RASHODOVANO", "napomena": "y"}', '{"status": "RASHODOVANO"}');
set local session_replication_role = origin;
select t.ok(privatno.popuni_dane_rashoda() = 1, 'iz dnevnika dan dobiva samo pravi prijelaz u rashod');
select t.ok((select rashodovano = date '2026-12-05' from public.oprema where id = 'ZB-UZE-001'), 'dan rashoda je po zagrebačkom vremenu');
select t.ok((select rashodovano is null from public.oprema where id = 'ZB-UZE-003'), 'izmjena davno rashodovanog komada nije dan rashoda');
select t.ok(not has_function_privilege('authenticated', 'privatno.popuni_dane_rashoda()', 'execute'), 'popunjavanje nije dostupno aplikaciji');
select t.ok((select rashodovano is null from public.oprema where id = 'ZB-KAC-001'), 'rashod bez zapisa u dnevniku ostaje bez dana');

-- Ispravak prve verzije popunjavanja (20261246): komad rashodovan prije dnevnika, kojem je prva verzija dala dan
-- iz izmjene, ostaje bez dana; pravi prijelaz zadržava dan; rashod upisan okidačem od 11. 12. ne dira se.
set local session_replication_role = replica;
update public.oprema set status = 'RASHODOVANO', rashodovano = date '2026-12-02' where id = 'ZB-RAS-001';
update public.oprema set rashodovano = date '2026-12-01' where id = 'ZB-UZE-001';
insert into public.dnevnik (kad, tablica, radnja, redak, novo, staro) values
  ('2026-12-02 22:09+00', 'oprema', 'UPDATE', 'ZB-RAS-001', '{"status": "RASHODOVANO"}', null),
  ('2026-12-02 22:45+00', 'oprema', 'UPDATE', 'ZB-RAS-001', '{"status": "RASHODOVANO"}', null);
set local session_replication_role = origin;
select privatno.ispravi_dane_rashoda();
select t.ok((select rashodovano is null from public.oprema where id = 'ZB-RAS-001'), 'ispravak briše dan koji je prva verzija dala iz izmjene');
select t.ok((select rashodovano = date '2026-12-05' from public.oprema where id = 'ZB-UZE-001'), 'ispravak pravom prijelazu vraća dan iz dnevnika');
select t.ok((select rashodovano = public.danas() from public.oprema where id = 'ZB-RAS-002'), 'ispravak ne dira dan koji je upisao okidač');
update public.oprema set rashodovano = null where id = 'ZB-RAS-002';
select t.ok((select rashodovano = public.danas() from public.oprema where id = 'ZB-RAS-002'), 'izvan nadogradnje dan rashoda i dalje se ne briše');
