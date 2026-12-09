-- Ograničenja protiv zatrpavanja (korak 43): tekst koji upisuje član ima najveću duljinu (zadnju prijavu svi dobivaju
-- pri svakom učitavanju, a zahtjevi ostaju u povijesti), član ima najviše 5 pretplata na obavijesti, a zahtjev i
-- otkazivanje u krugu ne šalju oružarima obavijest za obaviješću.

-- tekst
select t.kao('clan@test.hr');
select t.greska(format('select public.prijavi_dogadaj(%L, public.danas(), %L)', 'ZB-RAS-001', repeat('x', 501)), 'najviše 500', 'opis prijave najviše 500 znakova');
select public.prijavi_dogadaj('ZB-RAS-001', public.danas(), repeat('o', 500));
select t.greska(format('select public.zatrazi_vise(array[%L], public.danas() + 2, %L)', 'ZB-UZE-001', repeat('s', 201)), 'najviše 200', 'svrha zahtjeva najviše 200 znakova');
select t.greska(format('select public.zatrazi_robu(1, %L, %L)', 'M', repeat('r', 301)), 'najviše 300', 'razlog za robu najviše 300 znakova');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.ok((select length(prijava_opis) = 300 from public.oprema_stanje where id = 'ZB-RAS-001'), 'zadnja prijava u pregledu opreme ima najviše 300 znakova');
select t.greska($$ insert into public.zaduzenja (oprema_id, clan_id, clan_ime, status, svrha, rok) values ('ZB-UZE-002', t.id('clan@test.hr'), 'Ana', 'ZAHTJEV', repeat('s', 201), public.danas() + 2) $$,
  'zaduzenja_svrha_duljina', 'i baza odbija predugu svrhu upisanu mimo funkcije');

-- pretplate: duljina ključeva i najviše 5 uređaja po članu (ostaju najnoviji)
select t.kao('clan@test.hr');
select t.greska(format('select public.spremi_pretplatu(%L, %L, %L)', 'https://fcm.googleapis.com/fcm/send/a', repeat('k', 101), 'auth'), 'nije ispravna', 'predug ključ pretplate se odbija');
select public.spremi_pretplatu('https://fcm.googleapis.com/fcm/send/uredaj-' || g, 'BKljuc' || g, 'auth' || g) from generate_series(1, 7) g;
reset role; select set_config('request.jwt.claims', '{}', true);
select t.ok((select count(*) = 5 from public.obavijesti_pretplate where clan_id = t.id('clan@test.hr')), 'član ima najviše 5 pretplata');
select t.ok((select bool_and(endpoint not like '%uredaj-1' and endpoint not like '%uredaj-2') from public.obavijesti_pretplate where clan_id = t.id('clan@test.hr')),
  'ostaju najnovije pretplate');

-- obavijest oružarima o zahtjevu: jedna po članu, nova tek 10 minuta nakon poslane
insert into public.obavijesti_pretplate (clan_id, endpoint, p256dh, auth) values (t.id('oruzar@test.hr'), 'https://fcm.googleapis.com/fcm/send/oruzar', 'BKljuc', 'auth');
select t.kao('clan2@test.hr');
select public.zatrazi_vise(array['ZB-UZE-001'], public.danas() + 2, 'Vježba');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.ok((select count(*) = 1 from public.obavijesti_red where clan_id = t.id('oruzar@test.hr') and oznaka = 'zad-' || t.id('clan2@test.hr')),
  'oružar dobiva obavijest o zahtjevu');
update public.obavijesti_red set poslano = now() where clan_id = t.id('oruzar@test.hr');
select t.kao('clan2@test.hr');
select public.otkazi_zaduznicu((select zaduznica from public.zaduzenja where clan_id = t.id('clan2@test.hr') and status = 'ZAHTJEV' limit 1));
select public.zatrazi_vise(array['ZB-UZE-001'], public.danas() + 2, 'Opet');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.ok((select count(*) = 1 from public.obavijesti_red where clan_id = t.id('oruzar@test.hr')),
  'novi zahtjev istog člana unutar 10 minuta ne šalje novu obavijest');
update public.obavijesti_red set poslano = now() - interval '11 minutes' where clan_id = t.id('oruzar@test.hr');
select t.kao('clan2@test.hr');
select public.otkazi_zaduznicu((select zaduznica from public.zaduzenja where clan_id = t.id('clan2@test.hr') and status = 'ZAHTJEV' limit 1));
select public.zatrazi_vise(array['ZB-UZE-001'], public.danas() + 2, 'Nakon pauze');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.ok((select count(*) = 2 from public.obavijesti_red where clan_id = t.id('oruzar@test.hr')), 'nakon 10 minuta stiže nova obavijest');
