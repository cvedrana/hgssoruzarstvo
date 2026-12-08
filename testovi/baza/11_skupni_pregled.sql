-- Skupni pregled (korak 12 plana): jedan nalaz za više komada, upisan sav ili nikako.

select t.kao('clan@test.hr');
select t.greska($$ select public.upisi_preglede(array['ZB-UZE-002'], public.danas(), '', 'ISPRAVNO') $$,
  'samo oružar', 'član ne upisuje skupni pregled');
reset role;
select set_config('request.jwt.claims', '{}', true);

select t.kao('oruzar@test.hr');
select t.greska($$ select public.upisi_preglede(array[]::text[], public.danas(), '', 'ISPRAVNO') $$,
  'barem jedan komad', 'prazan popis se odbija');
select t.greska($$ select public.upisi_preglede(array['ZB-UZE-002', null], public.danas(), '', 'ISPRAVNO') $$,
  'barem jedan komad', 'popis s praznim mjestom se odbija');
select t.greska($$ select public.upisi_preglede(array['ZB-UZE-002', 'ZB-UZE-002'], public.danas(), '', 'ISPRAVNO') $$,
  'dvaput', 'isti komad dvaput se odbija');
select t.greska($$ select public.upisi_preglede(array['ZB-UZE-002', 'ZB-KAR-002'], public.danas() + 1, '', 'ISPRAVNO') $$,
  'budućnosti', 'datum u budućnosti se odbija');

-- Jedan neispravan komad na popisu: ne upisuje se ništa, ni komadi prije njega.
select t.greska($$ select public.upisi_preglede(array['ZB-UZE-002', 'ZB-KAR-002', 'ZB-RAS-001'], public.danas(), '', 'ISPRAVNO') $$,
  'samo za sigurnosnu opremu', 'komad koji nije sigurnosna oprema ruši cijeli upis');
select t.greska($$ select public.upisi_preglede(array['ZB-UZE-002', 'ZB-NEMA-999'], public.danas(), '', 'ISPRAVNO') $$,
  'ne postoji', 'nepostojeći komad ruši cijeli upis');
reset role;
select set_config('request.jwt.claims', '{}', true);
select t.ok((select count(*) = 0 from public.pregledi where datum = public.danas() and oprema_id in ('ZB-UZE-002', 'ZB-KAR-002')),
  'nakon neuspjelog skupnog upisa nema nijednog novog pregleda');

select t.kao('oruzar@test.hr');
select t.ok(public.upisi_preglede(array['ZB-UZE-002', 'ZB-KAR-002', 'ZB-KAC-001'], public.danas(), 'Ivo Oružar', 'ISPRAVNO', 'Dan pregleda') = 3,
  'skupni upis vraća broj upisanih komada');
reset role;
select set_config('request.jwt.claims', '{}', true);
select t.ok((select count(*) = 3 from public.pregledi where datum = public.danas() and nalaz = 'ISPRAVNO'
              and pregledao = 'Ivo Oružar' and napomena = 'Dan pregleda'
              and oprema_id in ('ZB-UZE-002', 'ZB-KAR-002', 'ZB-KAC-001')),
  'svaki komad ima svoj pregled s istim datumom, nalazom i napomenom');

-- Nalaz "za servis" za sve: komadi idu na servis, a otvorene zadužnice se zatvaraju kao kod pojedinačnog pregleda.
insert into public.zaduzenja (oprema_id, clan_id, clan_ime, od, rok, status)
values ('ZB-UZE-003', t.id('clan@test.hr'), 'Ana Članica', public.danas() - 3, public.danas() + 4, 'AKTIVNO');
select t.kao('oruzar@test.hr');
select public.upisi_preglede(array['ZB-UZE-003', 'ZB-KAR-001'], public.danas(), '', 'ZA SERVIS', 'Treba servis');
reset role;
select set_config('request.jwt.claims', '{}', true);
select t.ok((select count(*) = 2 from public.oprema where id in ('ZB-UZE-003', 'ZB-KAR-001') and status = 'NA SERVISU'),
  'nalaz za servis šalje sve označene komade na servis');
select t.ok((select status = 'VRACENO' from public.zaduzenja where oprema_id = 'ZB-UZE-003' order by id desc limit 1),
  'zadužnica komada poslanog na servis se zatvara');

-- Komad u karanteni ne ulazi u skupni pregled: vraća se u uporabu samo pregledom na svojoj kartici.
select t.kao('clan@test.hr');
select public.prijavi_dogadaj('ZB-UZE-001', public.danas(), 'Pad na vježbi');
reset role;
select set_config('request.jwt.claims', '{}', true);
select t.kao('oruzar@test.hr');
select t.greska($$ select public.upisi_preglede(array['ZB-UZE-002', 'ZB-UZE-001'], public.danas(), '', 'ISPRAVNO') $$,
  'u karanteni: zb-uze-001', 'komad u karanteni ne ulazi u skupni pregled');
reset role;
select set_config('request.jwt.claims', '{}', true);
select t.ok((select status = 'KARANTENA' from public.oprema where id = 'ZB-UZE-001'), 'komad iz odbijenog skupnog upisa ostaje u karanteni');

-- Rashodovan komad ne vraća se skupnim pregledom (npr. "za servis" dok je obrazac bio otvoren).
select t.kao('oruzar@test.hr');
select public.postavi_status('ZB-UZE-002', 'RASHODOVANO');
select t.greska($$ select public.upisi_preglede(array['ZB-KAC-001', 'ZB-UZE-002'], public.danas(), '', 'ZA SERVIS') $$,
  'rashodovan', 'rashodovan komad ruši skupni upis');
reset role;
select set_config('request.jwt.claims', '{}', true);
select t.ok((select status = 'RASHODOVANO' from public.oprema where id = 'ZB-UZE-002'), 'rashodovan komad ostaje rashodovan');
