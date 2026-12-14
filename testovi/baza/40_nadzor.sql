-- Nadzor (korak 66): kopija upisuje vrijeme, baza javlja adminu kad je kopija stara, čisti stari red obavijesti.
insert into public.obavijesti_pretplate (clan_id, endpoint, p256dh, auth) values
  (t.id('procelnik@test.hr'), 'https://fcm.googleapis.com/fcm/send/procelnik-nadzor', 'k', 'a');
delete from public.obavijesti_red;
select public.dnevni_nadzor();
select t.ok(exists (select 1 from public.obavijesti_red where naslov = 'Kopija baze kasni' and clan_id = t.id('procelnik@test.hr')),
  'bez zapisane kopije admin dobiva obavijest');
select t.ok(not exists (select 1 from public.obavijesti_red where naslov = 'Kopija baze kasni' and clan_id = t.id('oruzar@test.hr')),
  'obavijest o kopiji ide samo adminu');
delete from public.obavijesti_red;
select public.kopija_napravljena();
select t.ok((select kopija_sati = 0 from public.zdravlje), 'zdravlje pokazuje svježu kopiju');
select public.dnevni_nadzor();
select t.ok(not exists (select 1 from public.obavijesti_red where naslov = 'Kopija baze kasni'), 'uz svježu kopiju nema obavijesti');
update privatno.nadzor set kad = now() - interval '37 hours' where kljuc = 'kopija';
select public.dnevni_nadzor();
select t.ok(exists (select 1 from public.obavijesti_red where naslov = 'Kopija baze kasni'), 'kopija starija od 36 sati: obavijest');
-- čišćenje reda
insert into public.obavijesti_red (clan_id, naslov, tekst, poslano, stvoreno) values
  (t.id('procelnik@test.hr'), 'Staro poslano', '', now() - interval '40 days', now() - interval '40 days'),
  (t.id('procelnik@test.hr'), 'Nedavno poslano', '', now() - interval '2 days', now() - interval '2 days');
select public.dnevni_nadzor();
select t.ok(not exists (select 1 from public.obavijesti_red where naslov = 'Staro poslano')
  and exists (select 1 from public.obavijesti_red where naslov = 'Nedavno poslano'), 'čisti se samo staro poslano');
select t.kao('procelnik@test.hr');
select t.greska($$ select public.kopija_napravljena() $$, 'permission denied', 'aplikacija ne može lažno upisati kopiju');
reset role; select set_config('request.jwt.claims', '{}', true);

-- uloga noćne kopije smije upisati kopiju, ali ne i pokrenuti nadzor
grant usage on schema t to kopija; grant execute on all functions in schema t to kopija;
update privatno.nadzor set kad = now() - interval '10 hours' where kljuc = 'kopija';
set local role kopija;
select public.kopija_napravljena();
select t.greska($$ select public.dnevni_nadzor() $$, 'permission denied', 'uloga kopija ne pokreće nadzor');
reset role;
select t.ok((select kad > now() - interval '1 minute' from privatno.nadzor where kljuc = 'kopija'), 'uloga kopija upisuje da je kopija napravljena');
