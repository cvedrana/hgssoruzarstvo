-- Obavijesti: događaji pune red, a baza poziva funkciju za slanje.

insert into privatno.tajne(kljuc, vrijednost) values ('obavijesti_url', 'https://primjer.test/obavijesti'), ('obavijesti_tajna', 'tajna');
insert into public.obavijesti_pretplate (clan_id, endpoint, p256dh, auth) values
  (t.id('oruzar@test.hr'), 'https://fcm.googleapis.com/fcm/send/oruzar', 'k', 'a'),
  (t.id('procelnik@test.hr'), 'https://fcm.googleapis.com/fcm/send/procelnik', 'k', 'a'),
  (t.id('clan@test.hr'), 'https://fcm.googleapis.com/fcm/send/clan', 'k', 'a');

select t.kao('clan@test.hr');
select public.zatrazi_vise(array['ZB-RAS-001','ZB-UZE-001'], public.danas() + 3, 'Vježba');
select t.greska($$ select * from public.obavijesti_red $$, 'permission denied', 'član ne čita red obavijesti');
select t.greska($$ select public.obavijest(public.ja(), 'x', 'y') $$, 'permission denied', 'član ne može sam slati obavijesti');
select t.greska($$ select public.spremi_pretplatu('https://zlo.example.com/push', 'k', 'a') $$,
  'nepoznat servis', 'prima se samo poznat push servis');
reset role;
select t.ok((select count(*) from public.obavijesti_red where naslov = 'Nova zadužnica') = 2,
  'nova zadužnica: po jedna obavijest oružaru i pročelniku, ne po komadu');
select t.ok((select tekst from public.obavijesti_red where naslov = 'Nova zadužnica' limit 1) like 'Ana Članica traži 2 komada za Vježba%',
  'tekst obavijesti ima ime, broj komada i aktivnost');
select t.ok((select count(*) from net.pozivi where url = 'https://primjer.test/obavijesti') >= 1, 'baza poziva funkciju za slanje');

select t.kao('oruzar@test.hr');
select public.odluci_zaduznicu((select zaduznica from public.zaduzenja where status = 'ZAHTJEV' limit 1), true);
select t.ok(public.podsjeti(t.id('clan@test.hr')), 'podsjetnik ide članu koji ima uređaj');
select t.greska($$ select public.podsjeti(t.id('clan2@test.hr')) $$, 'nema opremu', 'podsjetnik samo za člana s opremom');
reset role;
select t.ok(exists (select 1 from public.obavijesti_red where clan_id = t.id('clan@test.hr') and naslov = 'Zadužnica je odobrena'),
  'član dobiva obavijest kad je zadužnica odobrena');

-- jutarnje obavijesti: oprema kasni prvi dan
update public.zaduzenja set rok = public.danas() - 1 where clan_id = t.id('clan@test.hr') and status = 'AKTIVNO';
select public.dnevne_obavijesti();
select t.ok(exists (select 1 from public.obavijesti_red where clan_id = t.id('clan@test.hr') and naslov = 'Oprema kasni'),
  'jutarnja obavijest za opremu koja kasni');
select t.ok((select count(*) from cron.job where jobname = 'obavijesti-dnevno') = 1, 'jutarnje obavijesti su u rasporedu');
