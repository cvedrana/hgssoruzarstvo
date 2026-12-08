-- Dnevnik (korak 8 plana): brisanja, staro stanje uz izmjenu, postavke; izmjena bez promjene se ne zapisuje.

select t.kao('oruzar@test.hr');
update public.potrosno set kol = 55 where id = 'PO-RUKAVICE';
reset role;
select t.ok((select staro->>'kol' = '40' and novo->>'kol' = '55' and tko_ime = 'Ivo Oružar' from public.dnevnik
              where tablica = 'potrosno' and radnja = 'UPDATE' order by id desc limit 1),
  'uz izmjenu se čuva i staro stanje');

select t.kao('oruzar@test.hr');
select set_config('test.prije', (select count(*)::text from public.dnevnik), true);
update public.potrosno set kol = 55 where id = 'PO-RUKAVICE';
reset role;
select t.ok((select count(*) from public.dnevnik) = current_setting('test.prije')::bigint,
  'izmjena koja ništa ne mijenja ne ide u dnevnik');

select t.kao('oruzar@test.hr');
delete from public.potrosno where id = 'PO-RUKAVICE';
reset role;
select t.ok((select novo is null and staro->>'naziv' = 'Rukavice nitrilne' and redak = 'PO-RUKAVICE' from public.dnevnik
              where tablica = 'potrosno' and radnja = 'DELETE' order by id desc limit 1),
  'brisanje se zapisuje, sa starim stanjem');

select t.kao('oruzar@test.hr');
insert into public.postavke (kljuc, vrijednost) values ('preslagivanje_stanje', '{"1": true}'::jsonb)
  on conflict (kljuc) do update set vrijednost = excluded.vrijednost;
reset role;
select t.ok(exists (select 1 from public.dnevnik where tablica = 'postavke' and redak = 'preslagivanje_stanje' and tko_ime = 'Ivo Oružar'),
  'promjena postavki ide u dnevnik, s ključem kao stavkom');

select t.kao('clan@test.hr');
select t.ok((select count(*) from public.dnevnik) = 0, 'član ne vidi dnevnik');
reset role;
