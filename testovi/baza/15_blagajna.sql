-- Blagajna i dežurstva (korak 15 plana): vodi ih pročelnik i član s pravom blagajne; iznosi u centima;
-- stanje nikad ispod nule; ništa se ne briše, pogreška se stornira; predujmovi se obračunavaju i zaključuju.

select t.kao('clan@test.hr');
select t.greska($$ select public.blagajna_upis('POCETNO', 10000) $$, 'pročelnik', 'član bez prava ne vodi blagajnu');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.kao('oruzar@test.hr');
select t.greska($$ select public.blagajna_upis('POCETNO', 10000) $$, 'pročelnik', 'ni oružar bez prava na blagajnu');
select t.greska($$ update public.clanovi set blagajna = true where email = 'oruzar@test.hr' $$, 'daje pročelnik', 'oružar ne daje sebi pravo na blagajnu');
reset role; select set_config('request.jwt.claims', '{}', true);

select t.kao('procelnik@test.hr');
select t.greska($$ select public.blagajna_upis('UPLATA', 5000) $$, 'početno stanje', 'prvo se upisuje početno stanje');
select t.greska($$ select public.blagajna_korekcija(500, 'Pronađeno') $$, 'početno stanje', 'ni korekcija prije početnog stanja');
select t.greska($$ select public.blagajna_popis(500, true, 'Popis') $$, 'početno stanje', 'ni popis prije početnog stanja');
select public.blagajna_upis('POCETNO', 10000, public.danas() - 2, 'Stanje iz bilježnice');
select t.greska($$ select public.blagajna_upis('POCETNO', 500) $$, 'već upisano', 'početno stanje samo jednom');
select public.blagajna_upis('UPLATA', 5000, public.danas() - 2, 'Članarine');
select t.greska($$ select public.blagajna_upis('TROSAK', 2000) $$, 'za što', 'trošak traži opis');
select t.greska($$ select public.blagajna_upis('UPLATA', 100, public.danas() + 1) $$, 'budućnosti', 'datum nije u budućnosti');
select public.blagajna_upis('TROSAK', 2000, public.danas() - 1, 'Baterije za svjetiljke');
select t.ok(public.blagajna_stanje() = 13000, 'stanje je zbroj: 100 + 50 − 20 = 130 €');
select t.greska($$ select public.blagajna_upis('TROSAK', 20000, null, 'Nosila') $$, 'nema toliko gotovine', 'stanje ne pada ispod nule');

-- predujam: obračun, povrat i samostalno zaključenje
create temp table pr on commit drop as select public.blagajna_upis('PREDUJAM', 6000, null, 'Gorivo za akciju', t.id('clan@test.hr')) as id;
grant select on pr to authenticated;
select public.blagajna_upis('OBRACUN', 0, null, 'Računi za gorivo', null, (select id from pr), 4500);
select t.ok((select razlika = 1500 and not zakljucen from public.predujam_stanje((select id from pr))), 'nakon obračuna član još treba vratiti 15 €');
select public.blagajna_upis('POVRAT', 1500, null, '', null, (select id from pr));
select t.ok((select zakljucen and razlika = 0 from public.predujam_stanje((select id from pr))), 'povratom ostatka predujam se zaključuje sam');
select t.ok(public.blagajna_stanje() = 8500, 'stanje nakon predujma 60 € i povrata 15 €');
select t.greska($$ select public.blagajna_upis('POVRAT', 100, null, '', null, (select id from pr)) $$, 'već zaključen', 'zaključen predujam se ne mijenja');

-- predujam koji se zaključuje s razlikom traži obrazloženje
create temp table pr2 on commit drop as select public.blagajna_upis('PREDUJAM', 3000, null, 'Hrana na vježbi', t.id('clan@test.hr')) as id;
grant select on pr2 to authenticated;
select t.greska($$ select public.blagajna_upis('ZAKLJUCENJE', 0, null, '', null, (select id from pr2), 3500) $$, 'obrazloži',
  'zaključenje s razlikom traži obrazloženje');
select public.blagajna_upis('OBRACUN', 0, null, '', null, (select id from pr2), 3500);
select public.blagajna_upis('NADOKNADA', 500, null, 'Član je dao svoje', null, (select id from pr2));
select t.ok((select zakljucen from public.predujam_stanje((select id from pr2))), 'nadoknada i obračun koji se poklapaju zaključuju predujam');

-- storno, korekcija i popis
create temp table up on commit drop as select public.blagajna_upis('UPLATA', 700, null, 'Krivo upisano') as id;
grant select on up to authenticated;
select public.blagajna_storno((select id from up), 'Dvaput upisano');
select t.greska($$ select public.blagajna_storno((select id from up), 'opet') $$, 'već storniran', 'upis se stornira samo jednom');
select t.greska($$ select public.blagajna_storno((select max(id) from public.blagajna), 'opet') $$, 'storno se ne stornira', 'storno se ne stornira');
select t.greska($$ select public.blagajna_storno((select id from pr), 'krivo') $$, 'prvo storniraj', 'predujam s povratom ne stornira se prije njih');
select t.greska($$ select public.blagajna_korekcija(100, '') $$, 'razlog', 'korekcija traži razlog');
select t.greska($$ select public.blagajna_korekcija(-1000000, 'nestalo') $$, 'ispod nule', 'korekcija ne spušta stanje ispod nule');
select public.blagajna_korekcija(100, 'Pronađena kovanica u ladici');
select t.greska($$ select public.blagajna_popis(5000, true, '') $$, 'obrazloži', 'popis s razlikom traži obrazloženje');
select public.blagajna_popis(5000, true, 'Izbrojeno nakon vježbe');
select t.ok(public.blagajna_stanje() = 5000, 'popis s korekcijom izjednačuje stanje s izbrojenim');
select t.ok((select razlika < 0 and korekcija_id is not null from public.blagajna_popisi order by id desc limit 1), 'popis pamti razliku i korekciju');
select t.greska($$ update public.blagajna set iznos = 1 $$, 'permission denied', 'upis u blagajnu se ne mijenja izravno');
select t.greska($$ delete from public.blagajna $$, 'permission denied', 'ni ne briše');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.greska($$ update public.blagajna set iznos = 1 where id = (select id from up) $$, 'stornira', 'ni vlasnik baze ne mijenja upis');

select t.kao('clan@test.hr');
select t.ok((select count(*) = 0 from public.blagajna), 'član bez prava ne vidi blagajnu');
select t.ok(public.blagajna_stanje() is null, 'ni stanje blagajne');
reset role; select set_config('request.jwt.claims', '{}', true);

-- pročelnik daje pravo na blagajnu članu
select t.kao('procelnik@test.hr');
update public.clanovi set blagajna = true where email = 'clan@test.hr';
reset role; select set_config('request.jwt.claims', '{}', true);
select t.kao('clan@test.hr');
select t.ok(public.blagajna_upis('UPLATA', 1000, null, 'Donacija') > 0, 'član s pravom blagajne upisuje');

-- dežurstva
insert into public.dezurstva (datum, naziv, sudionici, trosak) values (public.danas() - 3, 'Dežurstvo na Ivanščici', 'Ana, Ivo', 120);
update public.dezurstva set placeno = true where naziv = 'Dežurstvo na Ivanščici';
reset role; select set_config('request.jwt.claims', '{}', true);
select t.ok((select placeno_dana = public.danas() and upisao = 'Ana Članica' from public.dezurstva where naziv = 'Dežurstvo na Ivanščici'),
  'plaćeno dežurstvo dobiva datum plaćanja, a upisao ostaje tko ga je unio');
select t.ok(t.broj($q$ select 1 from public.dnevnik where tablica in ('blagajna', 'dezurstva') $q$) > 5, 'blagajna i dežurstva idu u dnevnik');
select t.kao('oruzar@test.hr');
select t.greska($$ insert into public.dezurstva (datum, naziv, trosak) values (public.danas(), 'Uljez', 1) $$, 'row-level security',
  'bez prava na blagajnu nema ni dežurstava');
reset role; select set_config('request.jwt.claims', '{}', true);

-- Nalazi pregleda PR-a #42.
-- 1. oružar bez prava ne vidi blagajnu ni dežurstva ni kroz dnevnik promjena; ostatak dnevnika vidi
select t.kao('oruzar@test.hr');
select t.ok(t.broj($q$ select 1 from public.dnevnik where tablica in ('blagajna', 'blagajna_popisi', 'dezurstva') $q$) = 0,
  'oružar bez prava ne vidi blagajnu kroz dnevnik');
select t.ok(t.broj($q$ select 1 from public.dnevnik where tablica = 'clanovi' $q$) > 0, 'ostatak dnevnika oružar vidi');
-- 2. oružar ne preuzima račun člana s pravom na blagajnu (adresa ili prijava)
select t.greska($$ update public.clanovi set email = 'oruzar.privatno@test.hr' where email = 'clan@test.hr' $$, 'vodi blagajnu',
  'oružar ne mijenja e-poštu članu koji vodi blagajnu');
select t.greska($$ update public.clanovi set user_id = null where email = 'clan@test.hr' $$, 'vodi blagajnu', 'ni prijavu');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.kao('procelnik@test.hr');
select t.ok(t.broj($q$ select 1 from public.dnevnik where tablica in ('blagajna', 'dezurstva') $q$) > 5, 'pročelnik vidi blagajnu u dnevniku');
-- 3. knjiga ide redom po datumu, pa se stanje po danima i izvještaj za razdoblje zbrajaju
select t.greska($$ select public.blagajna_upis('UPLATA', 100, public.danas() - 5, 'Zaboravljena uplata') $$, 'prije zadnjeg upisa',
  'upis ne ide prije zadnjeg upisa');
-- 7. povrat najviše koliko je kod člana; isplata tek nakon obračuna i najviše koliko se duguje
create temp table pr3 on commit drop as select public.blagajna_upis('PREDUJAM', 3000, null, 'Tečaj', t.id('clan@test.hr')) as id;
grant select on pr3 to authenticated;
select t.greska($$ select public.blagajna_upis('POVRAT', 5000, null, '', null, (select id from pr3)) $$, 'najviše', 'član ne vraća više nego što ima');
select t.greska($$ select public.blagajna_upis('NADOKNADA', 500, null, '', null, (select id from pr3)) $$, 'Prvo upiši obračun', 'isplata tek nakon obračuna');
select public.blagajna_upis('OBRACUN', 0, null, 'Računi', null, (select id from pr3), 3500);
select t.greska($$ select public.blagajna_upis('NADOKNADA', 1000, null, '', null, (select id from pr3)) $$, 'duguje najviše', 'isplata najviše koliko se duguje');
select public.blagajna_upis('NADOKNADA', 500, null, '', null, (select id from pr3));
select t.ok((select zakljucen from public.predujam_stanje((select id from pr3))), 'isplatom razlike predujam se zaključuje');
reset role; select set_config('request.jwt.claims', '{}', true);
-- dežurstvo upisano greškom briše tko smije blagajnu; oružar bez prava ne
select t.kao('oruzar@test.hr');
delete from public.dezurstva where naziv = 'Dežurstvo na Ivanščici';
reset role; select set_config('request.jwt.claims', '{}', true);
select t.ok(t.broj($q$ select 1 from public.dezurstva where naziv = 'Dežurstvo na Ivanščici' $q$) = 1, 'oružar bez prava ne briše dežurstvo');
select t.kao('procelnik@test.hr');
delete from public.dezurstva where naziv = 'Dežurstvo na Ivanščici';
reset role; select set_config('request.jwt.claims', '{}', true);
select t.ok(t.broj($q$ select 1 from public.dezurstva where naziv = 'Dežurstvo na Ivanščici' $q$) = 0, 'pročelnik briše dežurstvo upisano greškom');

-- Nalazi pregleda PR-a #48.
-- pravo na blagajnu tek nakon vlastite lozinke: početnu lozinku zna i onaj tko ju je postavio
update public.clanovi set mora_promijeniti_lozinku = true where email = 'clan2@test.hr';
select t.kao('procelnik@test.hr');
select t.greska($$ update public.clanovi set blagajna = true where email = 'clan2@test.hr' $$, 'još nije postavio svoju lozinku',
  'pravo se ne daje dok član ima početnu lozinku');
reset role; select set_config('request.jwt.claims', '{}', true);
update public.clanovi set mora_promijeniti_lozinku = true where email = 'clan@test.hr';
select t.kao('clan@test.hr');
select t.greska($$ select public.blagajna_upis('UPLATA', 100, null, 'Pokušaj') $$, 'član s pravom', 's početnom lozinkom nema blagajne ni s pravom');
reset role; select set_config('request.jwt.claims', '{}', true);
update public.clanovi set mora_promijeniti_lozinku = false where email = 'clan@test.hr';
-- odjava starih prijava pri dodjeli smije samo pročelnik
select t.kao('oruzar@test.hr');
select t.greska($$ select public.odjavi_racun_clana(t.id('clan@test.hr')) $$, 'samo kad pročelnik daje pravo', 'oružar ne odjavljuje tuđe račune');
-- tuđi oružar ne isključuje člana koji vodi blagajnu
select t.greska($$ update public.clanovi set aktivan = false where email = 'clan@test.hr' $$, 'vodi blagajnu', 'oružar ne isključuje blagajnika');
reset role; select set_config('request.jwt.claims', '{}', true);
-- povrat nakon obračuna: najviše koliko je član dužan; iznos u poruci kao u aplikaciji
select t.kao('procelnik@test.hr');
create temp table pr4 on commit drop as select public.blagajna_upis('PREDUJAM', 500, null, 'Gorivo', t.id('clan@test.hr')) as id;
grant select on pr4 to authenticated;
select public.blagajna_upis('OBRACUN', 0, null, 'Računi', null, (select id from pr4), 300);
select t.greska($$ select public.blagajna_upis('POVRAT', 500, null, '', null, (select id from pr4)) $$, 'najviše 2,00 €',
  'nakon obračuna član vraća najviše ono što je dužan');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.ok(public.eur_tekst(123456) = '1.234,56' and public.eur_tekst(5) = '0,05', 'iznos u porukama kao u aplikaciji: 1.234,56');
-- Ispravci nakon pregleda PR-a #52 (manji nalazi)
-- prijava koja više ne postoji (odjava sa svih uređaja, nova lozinka) ne otvara blagajnu ni sa žetonom koji još vrijedi
create table if not exists auth.sessions (id uuid primary key, user_id uuid);
insert into auth.sessions values ('00000000-0000-4000-8000-00000000a001', (select id from auth.users where email = 'clan@test.hr'));
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'clan@test.hr'), 'role', 'authenticated',
  'session_id', '00000000-0000-4000-8000-00000000a001')::text, true);
set local role authenticated;
select t.ok(public.smije_blagajnu(), 'blagajnik sa živom prijavom vidi blagajnu');
reset role;
delete from auth.sessions where id = '00000000-0000-4000-8000-00000000a001';
set local role authenticated;
select t.ok(not public.smije_blagajnu(), 'ista prijava nakon odjave više ne otvara blagajnu, iako žeton još vrijedi');
reset role; select set_config('request.jwt.claims', '{}', true);
-- davanje prava odjavljuje prijave člana, ali ne i pročelnika (on blagajnu ionako vidi)
update public.clanovi set blagajna = false where email in ('clan@test.hr', 'procelnik@test.hr');
insert into auth.sessions values ('00000000-0000-4000-8000-00000000a002', (select id from auth.users where email = 'clan@test.hr')),
                                 ('00000000-0000-4000-8000-00000000a003', (select id from auth.users where email = 'procelnik@test.hr'));
select t.kao('procelnik@test.hr');
update public.clanovi set blagajna = true where email in ('clan@test.hr', 'procelnik@test.hr');
select t.greska($$ select public.odjavi_racun_clana('00000000-0000-4000-8000-000000000000') $$, 'samo kad pročelnik daje pravo',
  'pročelnik ne odjavljuje tuđe prijave izravnim pozivom (bez traga u dnevniku)');
-- novo pravo zajedno s novom početnom lozinkom: poruka kaže što se događa
select t.greska($$ update public.clanovi set blagajna = true, mora_promijeniti_lozinku = true where email = 'oruzar@test.hr' $$,
  'sad dobiva početnu lozinku', 'pravo i nova početna lozinka u istom spremanju: jasna poruka');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.ok(not exists (select 1 from auth.sessions where id = '00000000-0000-4000-8000-00000000a002'), 'kad član dobije pravo na blagajnu, njegove prijave su odjavljene');
select t.ok(exists (select 1 from auth.sessions where id = '00000000-0000-4000-8000-00000000a003'), 'pročelnik se ne odjavljuje kad dobije pravo');
-- oružar blagajniku, pročelniku ni drugom oružaru ne postavlja oznaku početne lozinke (time bi blagajniku zatvorio blagajnu)
select t.kao('oruzar@test.hr');
select t.greska($$ update public.clanovi set mora_promijeniti_lozinku = true where email = 'clan@test.hr' $$, 'postavlja samo pročelnik',
  'oružar blagajniku ne postavlja oznaku početne lozinke');
select t.greska($$ update public.clanovi set mora_promijeniti_lozinku = true where email = 'procelnik@test.hr' $$, 'postavlja samo pročelnik',
  'ni pročelniku');
-- oružar koji daje pravo članu s početnom lozinkom čuje da pravo daje pročelnik
select t.greska($$ update public.clanovi set blagajna = true where email = 'clan2@test.hr' $$, 'daje pročelnik',
  'oružaru se kaže da pravo daje pročelnik, a ne da član nema svoju lozinku');
reset role; select set_config('request.jwt.claims', '{}', true);
-- probni član s predujmom: brisanje probnih podataka ne pada, a član ostaje isključen (blagajna se ne briše)
insert into public.clanovi (ime, email, uloga, aktivan) values ('Probni Član', 'probni@primjer.test', 'clan', true);
select t.kao('procelnik@test.hr');
select public.blagajna_upis('PREDUJAM', 100, null, 'Probni predujam', t.id('probni@primjer.test'));
reset role; select set_config('request.jwt.claims', '{}', true);

-- brisanje probnih podataka ne briše dnevnik blagajne
update public.postavke set vrijednost = 'true'::jsonb where kljuc = 'probni_podaci';
select t.kao('oruzar@test.hr');
select public.obrisi_probne_podatke();
reset role; select set_config('request.jwt.claims', '{}', true);
select t.ok(t.broj($q$ select 1 from public.dnevnik where tablica in ('blagajna', 'dezurstva') $q$) > 5, 'dnevnik blagajne ostaje nakon brisanja probnih podataka');
select t.ok((select not aktivan from public.clanovi where email = 'probni@primjer.test'), 'probni član s upisom u blagajni ostaje, isključen');
