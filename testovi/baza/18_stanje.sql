-- Jedan poziv za cijelo stanje (korak 32 plana): public.stanje() vraća sve što aplikacija učitava nakon radnje,
-- u jednom upitu i iz istog trenutka. Prava su ista kao kad se tablice čitaju jedna po jedna.

select t.ok((select not prosecdef from pg_proc where oid = 'public.stanje()'::regprocedure),
  'stanje() radi s pravima korisnika, a ne vlasnika baze');

-- otvorena zaduženja dvoje članova
select t.kao('clan@test.hr');
select public.zatrazi_vise(array['ZB-RAS-001'], public.danas() + 2, 'Vježba');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.kao('clan2@test.hr');
select public.zatrazi_vise(array['ZB-UZE-001'], public.danas() + 2, 'Vježba');
reset role; select set_config('request.jwt.claims', '{}', true);

select t.anonimno();
select t.greska($$ select public.stanje() $$, 'permission denied', 'neprijavljen ne čita stanje');
reset role; select set_config('request.jwt.claims', '{}', true);

-- član
select t.kao('clan@test.hr');
with x as (select public.stanje() s)
select t.ok(jsonb_array_length(s->'oprema') > 0 and jsonb_array_length(s->'oprema') = t.broj('select 1 from public.oprema_stanje'),
  'član dobiva istu opremu kao kad čita tablicu') from x;
with x as (select public.stanje() s)
select t.ok(jsonb_array_length(s->'otvorena') = 1
  and (s->'otvorena'->0->>'clan_id')::uuid = t.id('clan@test.hr')
  and (s->'otvorena'->0->>'oprema_id') = 'ZB-RAS-001', 'član dobiva samo svoja otvorena zaduženja') from x;
with x as (select public.stanje() s)
select t.ok(s->'cl' = '[]'::jsonb, 'član ne dobiva popis članova') from x;
with x as (select public.stanje() s)
select t.ok(jsonb_typeof(s->'bl') = 'null', 'član bez prava ne dobiva blagajnu') from x;
with x as (select public.stanje() s)
select t.ok(s->'ja'->>'blagajna' = 'false' and s->'ja' ? 'velicine' and s->'ja' ? 'mora_promijeniti_lozinku',
  'član dobiva svoje podatke: veličine, oznaku početne lozinke i pravo blagajne') from x;
reset role; select set_config('request.jwt.claims', '{}', true);

-- oružar
select t.kao('oruzar@test.hr');
with x as (select public.stanje() s)
select t.ok(jsonb_array_length(s->'otvorena') = 2
  and jsonb_array_length(s->'otvorena') = t.broj($q$ select 1 from public.zaduzenja where status in ('ZAHTJEV', 'AKTIVNO') $q$),
  'oružar dobiva sva otvorena zaduženja') from x;
with x as (select public.stanje() s)
select t.ok(jsonb_array_length(s->'cl') > 1 and jsonb_array_length(s->'cl') = t.broj('select 1 from public.clanovi'),
  'oružar dobiva sve članove') from x;
with x as (select public.stanje() s)
select t.ok(jsonb_typeof(s->'bl') = 'null', 'oružar bez prava blagajne ne dobiva blagajnu') from x;
with x as (select public.stanje() s)
select t.ok(jsonb_array_length(s->'zone') = t.broj('select 1 from public.zone')
  and jsonb_array_length(s->'mj') = t.broj('select 1 from public.mjesta')
  and jsonb_array_length(s->'kat') = t.broj('select 1 from public.kategorije')
  and jsonb_array_length(s->'pot') = t.broj('select 1 from public.potrosno')
  and jsonb_array_length(s->'rok') = t.broj('select 1 from public.rokovi')
  and jsonb_array_length(s->'post') = t.broj('select 1 from public.postavke')
  and jsonb_array_length(s->'vani') = t.broj('select 1 from public.vani()')
  and jsonb_array_length(s->'vrste') = t.broj('select 1 from public.vrste')
  and jsonb_array_length(s->'rArt') = t.broj('select 1 from public.roba_artikli')
  and jsonb_array_length(s->'rZal') = t.broj('select 1 from public.roba_zaliha')
  and jsonb_array_length(s->'rIzd') = t.broj('select 1 from public.roba_izdano where vraceno is null')
  and jsonb_array_length(s->'slz') = t.broj('select 1 from public.zaduznice_slike'),
  'svi popisi imaju jednako redaka kao tablice') from x;
with x as (select public.stanje() s)
select t.ok(s->'oprema'->0->>'id' = (select min(id) from public.oprema_stanje)
  and s->'zone'->0->>'id' = (select id from public.zone order by redoslijed, id limit 1),
  'popisi su poredani kao prije') from x;
reset role; select set_config('request.jwt.claims', '{}', true);

-- admin: blagajna, popisi i dežurstva; popis članova za blagajnu mu ne treba jer ima sve članove
select t.kao('procelnik@test.hr');
with x as (select public.stanje() s)
select t.ok(jsonb_array_length(s->'bl') = 4 and jsonb_typeof(s->'bl'->0) = 'array' and jsonb_typeof(s->'bl'->1) = 'array'
  and jsonb_typeof(s->'bl'->2) = 'array' and jsonb_typeof(s->'bl'->3) = 'null', 'admin dobiva blagajnu') from x;
update public.clanovi set blagajna = true where email = 'clan@test.hr';
reset role; select set_config('request.jwt.claims', '{}', true);

-- član s pravom blagajne
select t.kao('clan@test.hr');
with x as (select public.stanje() s)
select t.ok(jsonb_typeof(s->'bl'->0) = 'array' and jsonb_array_length(s->'bl'->3) > 0 and s->'cl' = '[]'::jsonb
  and s->'ja'->>'blagajna' = 'true', 'član s pravom blagajne dobiva knjigu i imena za blagajnu, ali ne sve podatke o članovima') from x;
reset role; select set_config('request.jwt.claims', '{}', true);

-- tablet u stanici
select t.admin_novi('stanica@test.hr', 'lozinka-za-testove');
insert into public.clanovi (id, user_id, email, ime, uloga, aktivan)
select '10000000-0000-4000-8000-0000000000aa', id, 'stanica@test.hr', 'Stanica', 'stanica', true from auth.users where email = 'stanica@test.hr';
select t.kao('stanica@test.hr');
with x as (select public.stanje() s)
select t.ok(jsonb_array_length(s->'oprema') > 0 and s->'otvorena' = '[]'::jsonb and s->'cl' = '[]'::jsonb and jsonb_typeof(s->'bl') = 'null',
  'tablet dobiva opće stanje, ali ne tuđa zaduženja, članove ni blagajnu') from x;
reset role; select set_config('request.jwt.claims', '{}', true);

-- ograničenja i redoslijed (pregled PR-a #64): povijest, zahtjevi za robu i nabava zadnjih 300, popisi blagajne zadnjih 30
insert into public.zaduzenja (oprema_id, clan_id, clan_ime, status, rok)
select 'ZB-RAS-001', t.id('clan@test.hr'), 'Ana Članica', (array['VRACENO', 'ODBIJENO', 'OTKAZANO'])[1 + g % 3], public.danas() - g % 50
from generate_series(1, 305) g;
insert into public.roba_zahtjevi (clan, artikl, velicina, razlog, status)
select t.id('clan@test.hr'), (select min(id) from public.roba_artikli), 'M', 'zahtjev ' || g, 'CEKA' from generate_series(1, 305) g;
insert into public.nabava_plan (naziv, kolicina, cijena) select 'Stavka ' || g, 1, 10 from generate_series(1, 305) g;
insert into public.blagajna_popisi (ocekivano, stvarno, opis, upisao) select 1000, 1000 + g, 'popis ' || g, 'Petra Pročelnik' from generate_series(1, 35) g;

select t.kao('procelnik@test.hr');
with x as (select public.stanje() s)
select t.ok(jsonb_array_length(s->'povijest') = 300 and jsonb_array_length(s->'rZah') = 300 and jsonb_array_length(s->'plan') = 300
  and jsonb_array_length(s->'bl'->1) = 30, 'povijest, zahtjevi za robu i nabava: zadnjih 300, popisi blagajne: zadnjih 30') from x;
with x as (select public.stanje() s)
select t.ok((s->'povijest'->0->>'id')::bigint = (select max(id) from public.zaduzenja where status in ('VRACENO', 'ODBIJENO', 'OTKAZANO'))
  and (s->'povijest'->0->>'id')::bigint > (s->'povijest'->299->>'id')::bigint
  and (s->'rZah'->0->>'id')::bigint = (select max(id) from public.roba_zahtjevi)
  and (s->'plan'->0->>'id')::bigint = (select max(id) from public.nabava_plan)
  and (s->'bl'->1->0->>'id')::bigint = (select max(id) from public.blagajna_popisi), 'najnovije je prvo') from x;
reset role; select set_config('request.jwt.claims', '{}', true);
