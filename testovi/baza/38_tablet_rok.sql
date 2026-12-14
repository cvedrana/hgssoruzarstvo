-- Rok prijave PIN-om (korak 64) i ograničene fotografije zadužnica u stanje().

-- žeton s tablet-prijave starije od 30 minuta više ne daje prava člana
insert into privatno.tablet_sesije (session_id, clan_id, kad) values
  ('aaaaaaaa-0000-4000-8000-000000000001', t.id('oruzar@test.hr'), now() - interval '32 minutes'),
  ('aaaaaaaa-0000-4000-8000-000000000002', t.id('oruzar@test.hr'), now() - interval '5 minutes');
select t.kao('oruzar@test.hr');
select set_config('request.jwt.claims', (current_setting('request.jwt.claims')::jsonb || '{"session_id": "aaaaaaaa-0000-4000-8000-000000000002"}')::text, true);
select t.ok(public.je_oruzar() and public.ja() is not null, 'tablet-prijava mlađa od 30 minuta vrijedi');
select set_config('request.jwt.claims', (current_setting('request.jwt.claims')::jsonb || '{"session_id": "aaaaaaaa-0000-4000-8000-000000000001"}')::text, true);
select t.ok(not public.je_oruzar() and public.ja() is null and not public.prijavljen(), 'tablet-prijava starija od 31 minute ne vrijedi (minuta zaliha za aplikaciju)');
select t.greska($$ select public.postavi_status('ZB-RAS-002', 'NA SERVISU') $$, 'oružar', 'istekla tablet-prijava ništa ne mijenja');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.kao('oruzar@test.hr');
select t.ok(public.je_oruzar(), 'prijava na svom mobitelu (bez tableta) nema rok od 30 minuta');
reset role; select set_config('request.jwt.claims', '{}', true);

-- stanje(): fotografije uz otvorene zadužnice i iz zadnjih 30 dana, ne starije uz zatvorene
insert into public.zaduznice_slike (zaduznica, clan_id, vrsta, put, dodano) values
  ('bbbbbbbb-0000-4000-8000-000000000001', t.id('clan@test.hr'), 'UZETO',
   t.id('clan@test.hr') || '/bbbbbbbb-0000-4000-8000-000000000001/uzeto-1-0.jpg', now() - interval '90 days');
select t.kao('oruzar@test.hr');
select t.ok(not exists (select 1 from jsonb_array_elements(public.stanje()->'slz') x where x->>'zaduznica' = 'bbbbbbbb-0000-4000-8000-000000000001'),
  'stara fotografija zatvorene zadužnice ne ide u stanje()');
reset role; select set_config('request.jwt.claims', '{}', true);
insert into public.zaduzenja (oprema_id, clan_id, clan_ime, status, rok, zaduznica)
  values ('ZB-UZE-003', t.id('clan@test.hr'), 'Ana Članica', 'ZAHTJEV', public.danas() + 3, 'bbbbbbbb-0000-4000-8000-000000000001');
select t.kao('oruzar@test.hr');
select t.ok(exists (select 1 from jsonb_array_elements(public.stanje()->'slz') x where x->>'zaduznica' = 'bbbbbbbb-0000-4000-8000-000000000001'),
  'stara fotografija otvorene zadužnice ide u stanje()');
reset role; select set_config('request.jwt.claims', '{}', true);
