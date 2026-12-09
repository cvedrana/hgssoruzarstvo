-- Točna povijest (korak 34 plana): prijava oštećenja ne zatvara zaduženje (zna se kod koga je komad dok ga oružar ne
-- zaprimi), provjera prije izdavanja zaključava komad, a preslagivanje se mijenja korak po korak.

insert into public.obavijesti_pretplate (clan_id, endpoint, p256dh, auth) values
  (t.id('clan@test.hr'), 'https://fcm.googleapis.com/fcm/send/ana', 'k', 'a');
select t.kao('oruzar@test.hr');
select public.zaduzi_vise(array['ZB-RAS-001', 'ZB-UZE-001'], t.id('clan@test.hr'), public.danas() + 7, 'Vježba');
reset role; select set_config('request.jwt.claims', '{}', true);

-- Ana prijavi oštećenje svoje svjetiljke: karantena, a zaduženje ostaje dok je oružar ne zaprimi
select t.kao('clan@test.hr');
select public.prijavi_dogadaj('ZB-RAS-001', public.danas(), 'Ne pali se');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.ok((select status from public.oprema where id = 'ZB-RAS-001') = 'KARANTENA', 'prijavljeni komad je u karanteni');
select t.ok((select status = 'AKTIVNO' and zaprimio is null from public.zaduzenja where oprema_id = 'ZB-RAS-001' and clan_id = t.id('clan@test.hr')),
  'zaduženje ostaje otvoreno: komad je i dalje kod Ane');
select t.ok(not exists (select 1 from public.obavijesti_red where clan_id = t.id('clan@test.hr') and naslov like 'ZB-RAS-001%'),
  'Ana ne dobiva obavijest za svoju prijavu');

-- Marko prijavi oštećenje Anina užeta: Ana dobiva obavijest da ga vrati
select t.kao('clan2@test.hr');
select public.prijavi_dogadaj('ZB-UZE-001', public.danas(), 'Plašt prerezan');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.ok((select status = 'AKTIVNO' from public.zaduzenja where oprema_id = 'ZB-UZE-001' and clan_id = t.id('clan@test.hr')),
  'ni tuđa prijava ne zatvara Anino zaduženje');
select t.ok((select tekst = 'Ne koristi ga i vrati ga u oružarstvo. Plašt prerezan (prijava: Marko Član).' from public.obavijesti_red
              where clan_id = t.id('clan@test.hr') and naslov = 'ZB-UZE-001 je u karanteni'), 'Ana dobiva obavijest da vrati uže');

-- dok je komad kod člana, ne mijenja se status: ni rashod, ni pregled, ni ručno
select t.kao('oruzar@test.hr');
select t.greska($$ select public.postavi_status('ZB-RAS-001', 'RASHODOVANO') $$, 'još zadužen', 'ne rashoduje se komad koji je još vani');
select t.greska($$ select public.upisi_pregled('ZB-UZE-001', public.danas(), 'Ivo Oružar', 'ISPRAVNO', '', null, null) $$, 'još zadužen',
  'ne vraća se u uporabu pregledom dok je vani');
-- oružar zaprimi svjetiljku: tek sada je zaduženje zatvoreno, a komad ostaje u karanteni do pregleda
select public.zaprimi_povrat(jsonb_build_array(jsonb_build_object('id',
  (select id from public.zaduzenja where oprema_id = 'ZB-RAS-001' and status = 'AKTIVNO'), 'ispravno', true)));
reset role; select set_config('request.jwt.claims', '{}', true);
select t.ok((select status = 'VRACENO' and zaprimio = 'Ivo Oružar' from public.zaduzenja where oprema_id = 'ZB-RAS-001' and clan_id = t.id('clan@test.hr')),
  'povrat je zapisao oružar koji je komad zaprimio');
select t.ok((select status from public.oprema where id = 'ZB-RAS-001') = 'KARANTENA', 'nakon povrata komad ostaje u karanteni');
select t.kao('oruzar@test.hr');
select public.postavi_status('ZB-RAS-001', 'NA STANJU');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.ok((select status from public.oprema where id = 'ZB-RAS-001') = 'NA STANJU', 'zaprimljeni komad oružar vraća u uporabu');

-- izdavanje zaključava komade i sadržaj kompleta do kraja radnje (svi odjednom, istim redom); zahtjev člana komade drži
-- FOR SHARE, pa dva zahtjeva ne čekaju jedan drugoga, a izdavanje i prijava čekaju zahtjev (pregledi PR-ova #70 i #73).
-- Provjerava druga veza na bazu, kroz same funkcije.
\set drugi `psql -X -q -w -d :'DBNAME' -v ON_ERROR_STOP=1 -c "select 1 from public.oprema where id = 'ZB-UZE-003' for no key update nowait" </dev/null >/dev/null 2>&1 && echo 0 || echo 1`
select t.ok(:drugi = 0, 'druga veza na bazu radi i nezaključan komad može zaključati');
select t.kao('clan2@test.hr');
select public.zatrazi_vise(array['ZB-UZE-003'], public.danas() + 2, 'Vježba');
reset role; select set_config('request.jwt.claims', '{}', true);
\set zahtjev_dijeli `psql -X -q -w -d :'DBNAME' -v ON_ERROR_STOP=1 -c "select 1 from public.oprema where id = 'ZB-UZE-003' for share nowait" </dev/null >/dev/null 2>&1 && echo 0 || echo 1`
\set zahtjev_izdavanje `psql -X -q -w -d :'DBNAME' -v ON_ERROR_STOP=1 -c "select 1 from public.oprema where id = 'ZB-UZE-003' for no key update nowait" </dev/null >/dev/null 2>&1 && echo 0 || echo 1`
select t.ok(:zahtjev_dijeli = 0, 'zahtjev člana ne priječi drugi zahtjev za isti komad');
select t.ok(:zahtjev_izdavanje = 1, 'izdavanje i prijava čekaju da zahtjev člana završi');
select t.kao('oruzar@test.hr');
select public.zaduzi_vise(array['ZB-KPL-001'], t.id('clan@test.hr'), public.danas() + 7, 'Akcija');
reset role; select set_config('request.jwt.claims', '{}', true);
\set komplet `psql -X -q -w -d :'DBNAME' -v ON_ERROR_STOP=1 -c "select 1 from public.oprema where id = 'ZB-KPL-001' for no key update nowait" </dev/null >/dev/null 2>&1 && echo 0 || echo 1`
\set dio `psql -X -q -w -d :'DBNAME' -v ON_ERROR_STOP=1 -c "select 1 from public.oprema where id = 'ZB-KAR-001' for no key update nowait" </dev/null >/dev/null 2>&1 && echo 0 || echo 1`
select t.ok(:komplet = 1 and :dio = 1, 'izdavanje zaključava komplet i njegov sadržaj (sadržaj se inače ne mijenja)');

-- preslagivanje: svaki korak posebno, pa se oznake dvaju oružara ne brišu
select t.kao('oruzar@test.hr');
select public.preslagivanje_korak(1, true);
select public.preslagivanje_korak(2, true);
select public.preslagivanje_korak(1, false);
reset role; select set_config('request.jwt.claims', '{}', true);
select t.ok((select not (vrijednost ? '1') and vrijednost->'2'->>'tko' = 'Ivo Oružar' and vrijednost->'2'->>'d' = public.danas()::text
             from public.postavke where kljuc = 'preslagivanje_stanje'), 'mijenja se samo taj korak');
select t.kao('clan@test.hr');
select t.greska($$ select public.preslagivanje_korak(3, true) $$, 'samo oružar', 'član ne označava korake');
reset role; select set_config('request.jwt.claims', '{}', true);

-- poruka o isteklom servisu ima jednu točku na kraju (pregled PR-a #66)
update public.oprema set servis_do = public.danas() - 1 where id = 'ZB-UZE-003';
select t.ok((select public.zapreka(o, true) from public.oprema o where id = 'ZB-UZE-003') not like '%..', 'datum na kraju poruke nema dvije točke');

-- povrat komada koji je u karanteni zbog prijave dok je bio vani: bilježi prijavu, a ne "ispravno", i ne poništava se
select t.kao('oruzar@test.hr');
select public.zaprimi_povrat(jsonb_build_array(jsonb_build_object('id',
  (select id from public.zaduzenja where oprema_id = 'ZB-UZE-001' and status = 'AKTIVNO'), 'ispravno', true)));
reset role; select set_config('request.jwt.claims', '{}', true);
select t.ok((select stanje_povrat from public.zaduzenja where oprema_id = 'ZB-UZE-001' and status = 'VRACENO' order by id desc limit 1)
  = 'PRIJAVLJEN DOGAĐAJ', 'povrat komada u karanteni bilježi prijavu oštećenja');
select t.kao('oruzar@test.hr');
select t.greska($$ select public.ponisti_povrat(array[(select id from public.zaduzenja where oprema_id = 'ZB-UZE-001' and status = 'VRACENO'
  order by id desc limit 1)]) $$, 'zbog prijave oštećenja', 'takav se povrat ne poništava, uz jasnu poruku');
reset role; select set_config('request.jwt.claims', '{}', true);

-- prijava dijela kompleta koji je zadužen javlja članu koji ima komplet
select set_config('oruzarna.rpc', '1', true);
update public.oprema set servis_do = null where id = 'ZB-UZE-003';
select set_config('oruzarna.rpc', '', true);
select t.kao('clan2@test.hr');   -- komplet je Ani izdan gore, kod provjere zaključavanja
select public.prijavi_dogadaj('ZB-KAR-001', public.danas(), 'Oštećenje: puknuta opruga.');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.ok((select tekst = 'Ne koristi ga i vrati ga u oružarstvo. Oštećenje: puknuta opruga (prijava: Marko Član).' from public.obavijesti_red
              where clan_id = t.id('clan@test.hr') and naslov = 'ZB-KAR-001 (u kompletu ZB-KPL-001) je u karanteni'),
  'član koji ima komplet dobiva obavijest kad je prijavljen dio kompleta');

-- prvo označavanje koraka preslagivanja zapisuje se jednom
select set_config('oruzarna.rpc', '', true);
delete from public.postavke where kljuc = 'preslagivanje_stanje';
select coalesce(max(id), 0) as dnevnik_prije from public.dnevnik \gset
select t.kao('oruzar@test.hr');
select public.preslagivanje_korak(5, true);
reset role; select set_config('request.jwt.claims', '{}', true);
select t.ok((select count(*) from public.dnevnik where tablica = 'postavke' and redak = 'preslagivanje_stanje' and id > :dnevnik_prije) = 1,
  'prvo označavanje koraka jedan je zapis u dnevniku');

-- brisanje probnih podataka radi i kad je komplet sa sigurnosnom opremom u karanteni (pregled PR-a #70)
select set_config('oruzarna.rpc', '1', true);
update public.zaduzenja set status = 'VRACENO', vrat = public.danas() where status = 'AKTIVNO';
update public.oprema set status = 'KARANTENA' where id = 'ZB-KPL-001';
update public.postavke set vrijednost = 'true'::jsonb where kljuc = 'probni_podaci';
select set_config('oruzarna.rpc', '', true);
select t.kao('oruzar@test.hr');
select public.obrisi_probne_podatke();
reset role; select set_config('request.jwt.claims', '{}', true);
select t.ok(not exists (select 1 from public.oprema), 'probni podaci brišu se i kad je komplet sa sigurnosnom opremom u karanteni');
