-- Dodatni probni podaci za test nadogradnje i obnove iz kopije (testovi/baza.sh): zaduženja, povrat, zahtjev, prijava
-- oštećenja, roba, nabava, obavijesti, fotografije, blagajna i dežurstvo, upisani kroz funkcije ove sheme kao u
-- aplikaciji. Obnova iz kopije traži da svaka tablica iz kopije ima barem jedan red. Test nadogradnje ovu datoteku
-- uzima iz stare grane, pa uvijek odgovara staroj shemi. Test 24_nadogradnja_podaci.sql pazi da radi s trenutnom.

-- prijave računa kakve vodi Supabase Auth, i fotografija stanice
insert into auth.identities (provider_id, user_id, identity_data, provider)
  select id::text, id, jsonb_build_object('sub', id::text, 'email', email), 'email' from auth.users;
insert into public.fotografije (opis, slika) values ('Polica s užadi, „oznake“ i navodnici', 'data:image/png;base64,iVBORw0KGgo=');

select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-000000000001', 'role', 'authenticated')::text, false);
set role authenticated;
select public.zaduzi_vise(array['ZB-RAS-001'], '10000000-0000-4000-8000-000000000003', public.danas() + 7, 'Vježba');
select public.zaduzi_vise(array['ZB-UZE-001'], '10000000-0000-4000-8000-000000000004', public.danas() + 7, 'Akcija');
select public.zaprimi_povrat(jsonb_build_array(jsonb_build_object('id',
  (select id from public.zaduzenja where oprema_id = 'ZB-RAS-001' and status = 'AKTIVNO'), 'ispravno', true)));
insert into public.nabava_plan (naziv, kolicina, cijena) values ('Uže 60 m', 1, 180);
reset role;
select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-000000000003', 'role', 'authenticated')::text, false);
set role authenticated;
select public.zatrazi_vise(array['ZB-RAS-001'], public.danas() + 3, 'Vikend na Ivanščici');
select public.zatrazi_robu(1, 'M', 'Nova majica za vježbu');
reset role;
select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-000000000004', 'role', 'authenticated')::text, false);
set role authenticated;
select public.prijavi_dogadaj('ZB-UZE-001', public.danas(), 'Oštećenje: plašt prerezan');
select public.spremi_pretplatu('https://fcm.googleapis.com/fcm/send/proba-nadogradnja', 'BProbniKljuc', 'probniAuth', 'Probni mobitel');
select public.probna_obavijest();
reset role;
select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-000000000001', 'role', 'authenticated')::text, false);
set role authenticated;
select public.izdaj_robu('10000000-0000-4000-8000-000000000003', 1, 'M', 1, 'Izdano uz zahtjev',
  (select id from public.roba_zahtjevi order by id desc limit 1));
reset role;
select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-000000000002', 'role', 'authenticated')::text, false);
set role authenticated;
select public.blagajna_upis('POCETNO', 50000, null, 'Stanje iz bilježnice');
select public.blagajna_upis('UPLATA', 10000, null, 'Donacija');
select public.blagajna_popis(60000, false, 'Popis gotovine');
insert into public.dezurstva (datum, naziv, sudionici, trosak) values (public.danas() - 3, 'Dežurstvo na Ivanščici', 'Ana, Marko', 120);
reset role;
select set_config('request.jwt.claims', '{}', false);

-- fotografija uz zadužnicu (aplikacija je upisuje nakon prijenosa u Storage)
insert into public.zaduznice_slike (zaduznica, clan_id, vrsta, put)
  select z, clan_id, 'UZETO', clan_id || '/' || z || '/uzeto-1-1.jpg'
    from (select coalesce(zaduznica, gen_random_uuid()) z, clan_id from public.zaduzenja where oprema_id = 'ZB-UZE-001' order by id limit 1) x;

-- fotografija proizvoda (korak 60; aplikacija je upisuje nakon prijenosa u Storage)
insert into public.proizvodi_slike (kljuc, naziv, proiz, put, dodao)
  values (public.kljuc_proizvoda('Petzl Vertex Vent Helmet', 'Petzl', ''), 'Petzl Vertex Vent Helmet', 'Petzl', '11111111-1111-1111-1111-111111111111.jpg', 'Ivo Oružar');
