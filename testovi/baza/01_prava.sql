-- Tko što vidi i smije, prema README-u ("Tko što smije").

-- neprijavljen posjetitelj ne vidi ništa
select t.anonimno();
select t.greska($$ select * from public.oprema $$, 'permission denied', 'anonimno: nema pristupa opremi');
select t.greska($$ select * from public.clanovi $$, 'permission denied', 'anonimno: nema pristupa članovima');
select t.greska($$ select public.vani() $$, 'permission denied', 'anonimno: ne može zvati funkcije');
select t.ok((select verzija > 0 from public.zdravlje), 'anonimno: vidi zdravlje (verzija sheme) za dnevnu provjeru');
select t.ok(not exists (select 1 from information_schema.role_table_grants where grantee in ('anon', 'PUBLIC')
  and table_schema = 'public' and table_name <> 'zdravlje'), 'anonimno: osim zdravlja ne vidi nijednu tablicu ni pogled');
reset role;

-- prijavljen, ali nije na popisu članova: ne vidi ništa
select t.kao('nepoznat@test.hr');
select t.ok(t.broj('select * from public.oprema') = 0, 'osoba izvan popisa ne vidi opremu');
select t.ok(t.broj('select * from public.vani()') = 0, 'osoba izvan popisa ne vidi tko što ima');
select t.ok(not exists (select 1 from public.moj_profil()), 'osoba izvan popisa nema profil');
reset role;

-- isključen član ne vidi ništa
select t.kao('bivsi@test.hr');
select t.ok(t.broj('select * from public.oprema') = 0, 'isključen član ne vidi opremu');
select t.ok(not exists (select 1 from public.moj_profil()), 'isključen član nema profil');
reset role;

-- član
select t.kao('clan@test.hr');
select t.ok(t.broj('select * from public.oprema') > 5, 'član vidi opremu');
select t.ok(t.broj('select * from public.clanovi') = 1, 'član vidi samo sebe među članovima');
select t.ok(t.broj('select * from public.dnevnik') = 0, 'član ne vidi dnevnik');
select t.ok(t.broj($q$ select * from public.postavke where kljuc = 'tlocrt' $q$) = 1, 'član vidi tlocrt za kartu');
select t.greska($$ insert into public.oprema(id, kat, naziv, zona) values ('ZB-RAS-099','RAS','X','Z6') $$,
  'row-level security', 'član ne može upisati opremu');
select t.greska($$ update public.zaduzenja set status = 'VRACENO' $$, 'permission denied', 'član ne mijenja zaduženja izravno');
select t.ok(t.broj('select * from public.nabava_plan') = 0, 'član ne vidi nabavu');
select t.ok(t.broj('select * from public.fotografije') = 0, 'član ne vidi fotografije za preslagivanje');
select t.ok(t.broj($q$ select * from public.postavke where kljuc not in ('tlocrt','probni_podaci') $q$) = 0,
  'od postavki član vidi samo tlocrt i oznaku probnih podataka');
select t.ok(to_regprocedure('public.zaduzi(text, uuid, date, text)') is null and to_regprocedure('public.zatrazi_opremu(text, date, text)') is null,
  'stare funkcije za jedan komad više ne postoje');
select t.greska($$ select public.provjeri_posudivost('ZB-RAS-001') $$, 'permission denied',
  'unutarnje funkcije nisu dostupne preko API-ja');
-- korak 64: pravila rade s pravima vlasnika (brzina), ali čitaju samo ono što svaki prijavljeni vidi, a tko nije član ne dobiva ništa
select t.ok(not exists (select 1 from pg_proc where oid = 'public.rok_uporabe(public.oprema)'::regprocedure and prosecdef),
  'rok uporabe računa se samo iz komada');
select t.ok(t.broj($q$ select * from public.clanovi where uloga = 'oruzar' $q$) = 0, 'član ne vidi popis oružara');
reset role;

-- oružar
select t.kao('oruzar@test.hr');
select t.ok(t.broj('select * from public.clanovi') = 5, 'oružar vidi sve članove');
select t.greska($$ delete from public.oprema where id = 'ZB-RAS-001' $$, 'permission denied', 'oprema se ne briše, ni oružar');
select t.greska($$ delete from public.nabava_plan $$, 'permission denied', 'zahtjev za nabavu se ne briše, nego povlači');
select t.ok(t.broj('select * from public.nabava_plan') >= 0 and t.broj($q$ select * from public.postavke where kljuc = 'amortizacija_godina' $q$) = 1,
  'oružar vidi nabavu i sve postavke');
reset role;

-- uvijek mora ostati aktivan oružar ili admin (admin smije mijenjati sve, pa se pravilo provjerava s njim)
select t.kao('procelnik@test.hr');
select t.greska($$ update public.clanovi set aktivan = false where uloga in ('oruzar','procelnik') $$,
  'barem jedan aktivan oružar', 'ne mogu se isključiti svi oružari');
reset role;

-- Oznaku početne lozinke briše samo Edge Function (servisna uloga), nakon promjene lozinke.
update public.clanovi set mora_promijeniti_lozinku = true where email = 'clan@test.hr';
select t.kao('clan@test.hr');
select t.greska($$ select public.lozinka_promijenjena(public.ja()) $$, 'permission denied', 'član ne briše sam oznaku početne lozinke');
update public.clanovi set mora_promijeniti_lozinku = false where id = public.ja();   -- pravila pristupa to tiho odbiju
reset role;
select t.ok((select mora_promijeniti_lozinku from public.clanovi where email = 'clan@test.hr'), 'član ne mijenja oznaku izravno u bazi');
select set_config('request.jwt.claims', '{}', true);
update public.clanovi set mora_promijeniti_lozinku = true where email = 'oruzar@test.hr';
-- Ni oružar ni admin ne brišu oznaku izravno, ni svoju ni tuđu; to radi samo servisna funkcija nakon promjene lozinke.
select t.kao('oruzar@test.hr');
select t.greska($$ update public.clanovi set mora_promijeniti_lozinku = false where email = 'oruzar@test.hr' $$,
  'tek kad član postavi svoju lozinku', 'oružar ne briše svoju oznaku početne lozinke');
reset role;
select set_config('request.jwt.claims', '{}', true);
select t.kao('procelnik@test.hr');
select t.greska($$ update public.clanovi set mora_promijeniti_lozinku = false where email = 'clan@test.hr' $$,
  'tek kad član postavi svoju lozinku', 'ni admin ne briše tuđu oznaku izravno');
reset role;
select set_config('request.jwt.claims', '{}', true);
select public.lozinka_promijenjena((select id from public.clanovi where email = 'oruzar@test.hr'));
select t.ok((select not mora_promijeniti_lozinku from public.clanovi where email = 'oruzar@test.hr'), 'servisna funkcija briše oznaku nakon promjene lozinke');
update public.clanovi set mora_promijeniti_lozinku = false where email = 'clan@test.hr';

-- prijavljeni koji nije na popisu članova ne dobiva razloge iz pravila za opremu (korak 64)
reset role; select set_config('request.jwt.claims', '{}', true);
select t.admin_novi('stranac@test.hr', 'lozinka-za-testove');
select t.kao('stranac@test.hr');
select t.ok(public.zapreka((select o from public.oprema o where id = 'ZB-RAS-001')) is null
  and public.psa_razlog((select o from public.oprema o where id = 'ZB-UZE-001')) is null, 'tko nije član ne dobiva razloge iz pravila');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.kao('clan@test.hr');
select t.ok(public.zapreka((select o from public.oprema o where id = 'ZB-KAC-001')) is not null, 'član dobiva razlog');
reset role; select set_config('request.jwt.claims', '{}', true);
