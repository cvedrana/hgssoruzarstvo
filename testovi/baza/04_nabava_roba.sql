-- Zahtjevi za nabavu (oružar šalje, pročelnik odobrava) i roba.

select t.kao('oruzar@test.hr');
insert into public.nabava_plan (naziv, kolicina, cijena, status, dodao) values ('Petzl I''D S Descender', 2, 280, 'STIGLO', 'netko');
reset role;
select t.ok((select status = 'CEKA' and dodao = 'Ivo Oružar' from public.nabava_plan where naziv like 'Petzl I''D%'),
  'novi zahtjev uvijek čeka, a "dodao" je onaj tko šalje');

select t.kao('oruzar@test.hr');
select t.greska($$ update public.nabava_plan set status = 'ODOBRENO' where naziv like 'Petzl I''D%' $$,
  'odobrava pročelnik', 'oružar ne odobrava nabavu');
select t.greska($$ update public.nabava_plan set status = 'NARUCENO' where naziv like 'Petzl I''D%' $$,
  'tek kad pročelnik odobri', 'ne naručuje se prije odobrenja');
reset role;

select t.kao('clan@test.hr');
select t.greska($$ insert into public.nabava_plan (naziv) values ('Nešto') $$, 'row-level security', 'član ne šalje zahtjev za nabavu');
reset role;

select t.kao('procelnik@test.hr');
update public.nabava_plan set status = 'ODOBRENO', odgovor = 'Može' where naziv like 'Petzl I''D%';
reset role;
select t.ok((select status = 'ODOBRENO' and odlucio = 'Petra Pročelnik' from public.nabava_plan where naziv like 'Petzl I''D%'),
  'pročelnik odobrava');

select t.kao('oruzar@test.hr');
select t.greska($$ update public.nabava_plan set kolicina = 5 where naziv like 'Petzl I''D%' $$,
  'više ne mijenja', 'odobren zahtjev se ne mijenja');
update public.nabava_plan set status = 'NARUCENO' where naziv like 'Petzl I''D%';
update public.nabava_plan set status = 'STIGLO' where naziv like 'Petzl I''D%';
select t.greska($$ update public.nabava_plan set status = 'ODUSTALO' where naziv like 'Petzl I''D%' $$,
  'već stigla', 'stigla oprema se ne povlači');
reset role;

-- roba
select t.kao('clan@test.hr');
select public.postavi_velicine('{"majica":"M","kroj":"X","nepoznato":"1"}'::jsonb);
select t.ok((select velicine from public.clanovi where id = public.ja()) = '{"majica":"M"}'::jsonb,
  'član upisuje svoje veličine, a nepoznata polja se odbace');
select public.zatrazi_robu(1, 'M', 'Nova članica');
select t.greska($$ select public.zatrazi_robu(1, 'M', '') $$, 'već čeka', 'isti zahtjev za robu ne ide dvaput');
select t.greska($$ select public.postavi_velicine('{"majica":"S"}'::jsonb, t.id('clan2@test.hr')) $$,
  'samo oružar', 'član ne mijenja tuđe veličine');
reset role;

select t.kao('oruzar@test.hr');
select t.greska($$ select public.izdaj_robu(t.id('clan@test.hr'), 1, 'L', 1, '', null) $$, 'nema dovoljno', 'nema robe koje nema na skladištu');
select public.izdaj_robu(t.id('clan@test.hr'), 1, 'M', 1, '',
  (select id from public.roba_zahtjevi where clan = t.id('clan@test.hr') and status = 'CEKA'));
reset role;
select t.ok((select kolicina from public.roba_zaliha where artikl = 1 and velicina = 'M') = 1, 'izdavanje skida komad sa zalihe');
select t.ok((select status from public.roba_zahtjevi where clan = t.id('clan@test.hr')) = 'IZDANO', 'izdavanje zatvara zahtjev');

select t.kao('oruzar@test.hr');
select public.vrati_robu((select id from public.roba_izdano where clan = t.id('clan@test.hr')), true);
select t.greska($$ select public.vrati_robu((select id from public.roba_izdano where clan = t.id('clan@test.hr')), true) $$,
  'već vraćeno', 'roba se ne vraća dvaput');
select t.greska($$ select public.primi_robu(1, 'M', -10) $$, 'nema toliko', 'zaliha ne ide u minus');
reset role;
select t.ok((select kolicina from public.roba_zaliha where artikl = 1 and velicina = 'M') = 2, 'vraćena roba je opet na zalihi');
