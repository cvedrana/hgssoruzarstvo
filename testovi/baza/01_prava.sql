-- Tko što vidi i smije, prema README-u ("Tko što smije").

-- neprijavljen posjetitelj ne vidi ništa
select t.anonimno();
select t.greska($$ select * from public.oprema $$, 'permission denied', 'anonimno: nema pristupa opremi');
select t.greska($$ select * from public.clanovi $$, 'permission denied', 'anonimno: nema pristupa članovima');
select t.greska($$ select public.vani() $$, 'permission denied', 'anonimno: ne može zvati funkcije');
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
update public.zaduzenja set status = 'VRACENO';
reset role;
select t.ok(not exists (select 1 from public.zaduzenja where status = 'VRACENO'), 'član ne mijenja zaduženja izravno');
select t.kao('clan@test.hr');
select t.ok(t.broj($q$ select * from public.clanovi where uloga = 'oruzar' $q$) = 0, 'član ne vidi popis oružara');
reset role;

-- oružar
select t.kao('oruzar@test.hr');
select t.ok(t.broj('select * from public.clanovi') = 5, 'oružar vidi sve članove');
delete from public.oprema where id = 'ZB-RAS-001';
select t.ok(t.broj($q$ select * from public.oprema where id = 'ZB-RAS-001' $q$) = 1, 'oprema se ne briše, ni oružar');
reset role;

-- uvijek mora ostati aktivan oružar ili pročelnik
select t.kao('oruzar@test.hr');
select t.greska($$ update public.clanovi set aktivan = false where uloga in ('oruzar','procelnik') $$,
  'barem jedan aktivan oružar', 'ne mogu se isključiti svi oružari');
reset role;
