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
select t.ok((select tekst like 'Prijava oštećenja (Marko Član): Plašt prerezan.%vrati ga u oružarstvo.' from public.obavijesti_red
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

-- provjera prije izdavanja zaključava komad i sadržaj kompleta do kraja radnje
select public.provjeri_posudivost('ZB-KPL-001');
\set komplet `psql -X -q -d :DBNAME -v ON_ERROR_STOP=1 -c "select 1 from public.oprema where id = 'ZB-KPL-001' for update nowait" >/dev/null 2>&1 && echo 0 || echo 1`
\set dio `psql -X -q -d :DBNAME -v ON_ERROR_STOP=1 -c "select 1 from public.oprema where id = 'ZB-KAR-001' for update nowait" >/dev/null 2>&1 && echo 0 || echo 1`
\set drugi `psql -X -q -d :DBNAME -v ON_ERROR_STOP=1 -c "select 1 from public.oprema where id = 'ZB-UZE-003' for update nowait" >/dev/null 2>&1 && echo 0 || echo 1`
select t.ok(:komplet = 1 and :dio = 1, 'komplet i njegov sadržaj zaključani su dok traje izdavanje');
select t.ok(:drugi = 0, 'ostali komadi nisu zaključani');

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
