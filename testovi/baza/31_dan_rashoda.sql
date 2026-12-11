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
