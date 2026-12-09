-- Dodatni probni podaci za test nadogradnje (nadogradnja.sql) moraju se moći upisati u trenutnu shemu: kad ova grana
-- postane stara, test nadogradnje ih upisuje u nju.
\i testovi/baza/nadogradnja.sql
select t.ok((select count(*) from public.zaduzenja) >= 3 and (select count(*) from public.dogadaji) >= 1
  and (select count(*) from public.blagajna) >= 1 and (select count(*) from public.dezurstva) >= 1,
  'dodatni probni podaci za test nadogradnje upisuju se u trenutnu shemu');
