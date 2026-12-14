-- Isključen račun (korak 63): baza prijavljenom kaže samo za njegov račun je li isključen.
select t.kao('clan@test.hr');
select t.ok(not public.moj_racun_iskljucen(), 'aktivan član nije isključen');
reset role; select set_config('request.jwt.claims', '{}', true);
update public.clanovi set aktivan = false where id = t.id('clan@test.hr');
select t.kao('clan@test.hr');
select t.ok(public.moj_racun_iskljucen(), 'isključen član to saznaje');
select t.ok(not exists (select 1 from public.moj_profil()), 'isključen član nema profil');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.kao('oruzar@test.hr');
select t.ok(not public.moj_racun_iskljucen(), 'drugi član ne vidi tuđe isključenje');
reset role; select set_config('request.jwt.claims', '{}', true);
