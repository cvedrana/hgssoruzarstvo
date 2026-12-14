-- Čuvanje podataka (korak 69).
-- fotografije: zadužnica zatvorena prije više od 6 mjeseci da, nedavno zatvorena i otvorena ne
insert into public.zaduzenja (oprema_id, clan_id, clan_ime, status, od, rok, vrat, zaduznica) values
  ('ZB-RAS-001', t.id('clan@test.hr'), 'Ana', 'VRACENO', public.danas() - 300, public.danas() - 290, public.danas() - 250, 'eeeeeeee-0000-4000-8000-000000000001'),
  ('ZB-RAS-002', t.id('clan@test.hr'), 'Ana', 'VRACENO', public.danas() - 60, public.danas() - 50, public.danas() - 40, 'eeeeeeee-0000-4000-8000-000000000002'),
  ('ZB-UZE-003', t.id('clan@test.hr'), 'Ana', 'ZAHTJEV', null, public.danas() + 3, null, 'eeeeeeee-0000-4000-8000-000000000003');
insert into public.zaduznice_slike (zaduznica, clan_id, vrsta, put, dodano)
select z, t.id('clan@test.hr'), 'UZETO', t.id('clan@test.hr') || '/' || z || '/uzeto-1-0.jpg', now() - interval '300 days'
  from unnest(array['eeeeeeee-0000-4000-8000-000000000001', 'eeeeeeee-0000-4000-8000-000000000002', 'eeeeeeee-0000-4000-8000-000000000003']::uuid[]) z;
-- odbijen zahtjev (bez povrata, datum odluke) i djelomično vraćena zadužnica
insert into public.zaduzenja (oprema_id, clan_id, clan_ime, status, od, rok, odluceno, zaduznica) values
  ('ZB-RAS-001', t.id('clan@test.hr'), 'Ana', 'ODBIJENO', null, public.danas() - 280, now() - interval '280 days', 'eeeeeeee-0000-4000-8000-000000000004');
insert into public.zaduzenja (oprema_id, clan_id, clan_ime, status, od, rok, vrat, zaduznica) values
  ('ZB-RAS-002', t.id('clan@test.hr'), 'Ana', 'VRACENO', public.danas() - 300, public.danas() - 290, public.danas() - 250, 'eeeeeeee-0000-4000-8000-000000000005'),
  ('ZB-UZE-002', t.id('clan@test.hr'), 'Ana', 'AKTIVNO', public.danas() - 300, public.danas() + 5, null, 'eeeeeeee-0000-4000-8000-000000000005');
insert into public.zaduznice_slike (zaduznica, clan_id, vrsta, put, dodano)
select z, t.id('clan@test.hr'), 'UZETO', t.id('clan@test.hr') || '/' || z || '/uzeto-1-0.jpg', now() - interval '300 days'
  from unnest(array['eeeeeeee-0000-4000-8000-000000000004', 'eeeeeeee-0000-4000-8000-000000000005']::uuid[]) z;
select t.ok((select array_agg(put order by put) from public.slike_za_brisanje()) = array[
    t.id('clan@test.hr') || '/eeeeeeee-0000-4000-8000-000000000001/uzeto-1-0.jpg', t.id('clan@test.hr') || '/eeeeeeee-0000-4000-8000-000000000004/uzeto-1-0.jpg'],
  'briše se fotografija zadužnice zatvorene (i odbijene) prije više od 6 mjeseci, ne nedavne, otvorene ni djelomično vraćene');
-- dnevnik: stariji od 2 godine briše se, stare vrijednosti starije od godine dana prazne se
insert into public.dnevnik (kad, tablica, radnja, redak, novo, staro) values
  (now() - interval '3 years', 'oprema', 'UPDATE', 'X-STARO', '{}', '{}'),
  (now() - interval '18 months', 'oprema', 'UPDATE', 'X-SREDNJE', '{}', '{"a": 1}'),
  (now() - interval '2 months', 'oprema', 'UPDATE', 'X-NOVO', '{}', '{"a": 1}'),
  (now() - interval '18 months', 'dezurstva', 'DELETE', 'X-BRISANO', null, '{"naziv": "Dežurstvo"}');
select public.dnevni_nadzor();
select t.ok(not exists (select 1 from public.dnevnik where redak = 'X-STARO'), 'unos stariji od 2 godine se briše');
select t.ok((select staro is null from public.dnevnik where redak = 'X-SREDNJE'), 'stara vrijednost starija od godine dana se prazni');
select t.ok((select staro is not null from public.dnevnik where redak = 'X-NOVO'), 'novija stara vrijednost ostaje');
select t.ok((select staro is not null from public.dnevnik where redak = 'X-BRISANO'), 'kod brisanja stara vrijednost ostaje (jedini trag)');
-- PIN u dnevniku, bez sažetka
select t.kao('clan@test.hr');
select public.postavi_pin('8642');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.ok(exists (select 1 from public.dnevnik where tablica = 'pinovi' and radnja = 'PIN postavljen' and redak = t.id('clan@test.hr')::text),
  'postavljanje PIN-a ulazi u dnevnik');
select t.kao('clan@test.hr');
select public.postavi_pin('9753');
select public.makni_pin();
reset role; select set_config('request.jwt.claims', '{}', true);
select t.ok((select count(*) from public.dnevnik where tablica = 'pinovi' and redak = t.id('clan@test.hr')::text
  and radnja in ('PIN promijenjen', 'PIN maknut')) = 2, 'promjena i micanje PIN-a ulaze u dnevnik');
update privatno.pinovi set zakljucan_do = now() + interval '15 minutes' where clan_id = t.id('procelnik@test.hr');
select t.ok(not exists (select 1 from public.dnevnik where tablica = 'pinovi' and (coalesce(novo, '{}') ? 'hash' or coalesce(staro, '{}') ? 'hash')),
  'sažetak PIN-a ne ulazi u dnevnik');
select t.kao('clan@test.hr');
select t.greska($$ select * from public.slike_za_brisanje() $$, 'permission denied', 'popis za brisanje nije dostupan aplikaciji');
reset role; select set_config('request.jwt.claims', '{}', true);
