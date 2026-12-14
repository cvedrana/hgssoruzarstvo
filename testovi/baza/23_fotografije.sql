-- Fotografije zadužnica (korak 35 plana): pravila spremišta (storage.objects, kanta "zaduznice"). Član sprema samo u
-- svoju mapu (prva mapa je njegov id) i vidi samo svoje fotografije; oružar vidi sve i jedini briše; neprijavljeni i
-- tablet u stanici ništa. Korak 43: naziv kakav daje aplikacija, otvorena zadužnica toga člana (oružar sprema i za
-- druge) i najviše 12 fotografija po zadužnici. Testni poslužitelj fotografije drži u memoriji, pa se pravila
-- provjeravaju ovdje.

insert into storage.buckets (id, name) values ('zaduznice', 'zaduznice'), ('drugo', 'drugo') on conflict do nothing;
select t.ok((select not public from storage.buckets where id = 'zaduznice'), 'kanta za fotografije zadužnica nije javna');

-- otvorene zadužnice: Ana traži svjetiljku, Marko uže
select t.kao('clan@test.hr');
select public.zatrazi_vise(array['ZB-RAS-001'], public.danas() + 3, 'Vježba');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.kao('clan2@test.hr');
select public.zatrazi_vise(array['ZB-UZE-001'], public.danas() + 3, 'Vježba');
reset role; select set_config('request.jwt.claims', '{}', true);
select zaduznica as z_ana from public.zaduzenja where clan_id = t.id('clan@test.hr') and status = 'ZAHTJEV' \gset
select zaduznica as z_marko from public.zaduzenja where clan_id = t.id('clan2@test.hr') and status = 'ZAHTJEV' \gset
create temp table nazivi as select t.id('clan@test.hr')::text as ana, t.id('clan2@test.hr')::text as marko, t.id('oruzar@test.hr')::text as oruzar,
  :'z_ana'::text as z_ana, :'z_marko'::text as z_marko;
grant select on nazivi to authenticated, anon;

select t.kao('clan@test.hr');
insert into storage.objects (bucket_id, name) select 'zaduznice', ana || '/' || z_ana || '/uzeto-1-0.jpg' from nazivi;
select t.ok(true, 'član sprema fotografiju u svoju mapu, uz svoju otvorenu zadužnicu');
select t.greska(format('insert into storage.objects (bucket_id, name) values (%L, %L)', 'zaduznice',
  (select marko || '/' || z_marko || '/uzeto-1-0.jpg' from nazivi)), 'row-level security', 'član ne sprema u tuđu mapu');
select t.greska($$ insert into storage.objects (bucket_id, name) values ('zaduznice', 'uzeto-1-0.jpg') $$, 'row-level security', 'ni izvan mape');
select t.greska(format('insert into storage.objects (bucket_id, name) values (%L, %L)', 'drugo',
  (select ana || '/' || z_ana || '/uzeto-1-1.jpg' from nazivi)), 'row-level security', 'ni u drugu kantu');
select t.greska(format('insert into storage.objects (bucket_id, name) values (%L, %L)', 'zaduznice',
  (select ana || '/' || z_ana || '/slika.png' from nazivi)), 'row-level security', 'ni s nazivom kakav aplikacija ne daje');
select t.greska(format('insert into storage.objects (bucket_id, name) values (%L, %L)', 'zaduznice',
  (select ana || '/' || z_marko || '/uzeto-1-0.jpg' from nazivi)), 'row-level security', 'ni uz tuđu zadužnicu u svojoj mapi');
select t.greska(format('insert into storage.objects (bucket_id, name) values (%L, %L)', 'zaduznice',
  (select ana || '/' || gen_random_uuid() || '/uzeto-1-0.jpg' from nazivi)), 'row-level security', 'ni uz zadužnicu koja ne postoji');
-- najviše 12 po zadužnici
insert into storage.objects (bucket_id, name) select 'zaduznice', ana || '/' || z_ana || '/uzeto-2-' || g || '.jpg' from nazivi, generate_series(1, 11) g;
select t.greska(format('insert into storage.objects (bucket_id, name) values (%L, %L)', 'zaduznice',
  (select ana || '/' || z_ana || '/vraceno-3-0.jpg' from nazivi)), 'row-level security', 'trinaesta fotografija iste zadužnice se ne sprema');
reset role; select set_config('request.jwt.claims', '{}', true);
delete from storage.objects where bucket_id = 'zaduznice' and name like '%/uzeto-2-%';

-- zatvorena zadužnica: Ana otkaže zahtjev
select t.kao('clan@test.hr');
select public.otkazi_zaduznicu(:'z_ana'::uuid);
select t.greska(format('insert into storage.objects (bucket_id, name) values (%L, %L)', 'zaduznice',
  (select ana || '/' || z_ana || '/uzeto-4-0.jpg' from nazivi)), 'row-level security', 'ni uz zadužnicu koja više nije otvorena');
reset role; select set_config('request.jwt.claims', '{}', true);

insert into storage.objects (bucket_id, name) select 'zaduznice', marko || '/' || z_marko || '/uzeto-1-0.jpg' from nazivi;
-- Anina fotografija ima zapis (prava fotografija uz zadužnicu)
insert into public.zaduznice_slike (zaduznica, clan_id, vrsta, put)
select z_ana::uuid, ana::uuid, 'UZETO', o.name from nazivi, storage.objects o where o.bucket_id = 'zaduznice' and o.name like ana || '/%'
on conflict (put) do nothing;
select t.kao('clan@test.hr');
select t.ok(t.broj($q$ select 1 from storage.objects where bucket_id = 'zaduznice' $q$) = 1, 'član vidi samo svoju fotografiju');
delete from storage.objects where bucket_id = 'zaduznice';
reset role; select set_config('request.jwt.claims', '{}', true);
select t.ok((select count(*) from storage.objects where bucket_id = 'zaduznice') = 2, 'član ne briše fotografije sa zapisom, ni svoje');
-- korak 69: svoju fotografiju bez zapisa (prijenos uspio, zapis nije) član smije obrisati, tuđu ne
delete from public.zaduznice_slike where put like (select ana from nazivi) || '/%';
select t.kao('clan@test.hr');
delete from storage.objects where bucket_id = 'zaduznice';
reset role; select set_config('request.jwt.claims', '{}', true);
select t.ok((select count(*) from storage.objects where bucket_id = 'zaduznice') = 1
  and not exists (select 1 from storage.objects o, nazivi where o.name like ana || '/%'), 'član briše svoju fotografiju bez zapisa, a tuđu ne');
insert into storage.objects (bucket_id, name) select 'zaduznice', ana || '/' || z_ana || '/uzeto-1-0.jpg' from nazivi;   -- Anina fotografija se vraća za provjere ispod

select t.kao('oruzar@test.hr');
select t.ok(t.broj($q$ select 1 from storage.objects where bucket_id = 'zaduznice' $q$) = 2, 'oružar vidi sve fotografije');
select t.greska(format('insert into storage.objects (bucket_id, name) values (%L, %L)', 'zaduznice',
  (select marko || '/' || z_marko || '/uzeto-2-0.jpg' from nazivi)), 'row-level security', 'oružar sprema samo u svoju mapu');
insert into storage.objects (bucket_id, name) select 'zaduznice', oruzar || '/' || z_marko || '/uzeto-3-0.jpg' from nazivi;
select t.ok(true, 'oružar sprema u svoju mapu fotografiju uz zadužnicu člana');
delete from storage.objects where bucket_id = 'zaduznice' and name like '10000000-0000-4000-8000-000000000004/%';
reset role; select set_config('request.jwt.claims', '{}', true);
select t.ok((select count(*) from storage.objects where bucket_id = 'zaduznice') = 2, 'oružar briše fotografiju');

-- tablet u stanici: nije član, pa ništa ne vidi ni ne sprema u svoje ime
select t.admin_novi('stanica@test.hr', 'lozinka-za-testove');
insert into public.clanovi (id, user_id, email, ime, uloga, aktivan)
select '10000000-0000-4000-8000-0000000000aa', id, 'stanica@test.hr', 'Stanica', 'stanica', true from auth.users where email = 'stanica@test.hr';
select t.kao('stanica@test.hr');
select t.ok(t.broj($q$ select 1 from storage.objects $q$) = 0, 'tablet ne vidi fotografije');
select t.greska(format('insert into storage.objects (bucket_id, name) values (%L, %L)', 'zaduznice',
  '10000000-0000-4000-8000-0000000000aa/' || :'z_marko' || '/uzeto-1-0.jpg'), 'row-level security', 'tablet ne sprema fotografije');
reset role; select set_config('request.jwt.claims', '{}', true);

select t.anonimno();
select t.greska($$ select 1 from storage.objects $$, 'permission denied', 'neprijavljeni ne čita spremište');
reset role; select set_config('request.jwt.claims', '{}', true);
