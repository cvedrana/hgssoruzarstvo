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
select t.ok(not public.moj_racun_iskljucen(), 'aktivan član ne dobiva tuđe isključenje');
reset role; select set_config('request.jwt.claims', '{}', true);
-- član isključen prije prve prijave (račun još nije povezan, prepoznaje se po potvrđenoj adresi)
select t.admin_novi('novi@test.hr', 'lozinka-za-testove');
insert into public.clanovi (email, ime, uloga, aktivan) values ('novi@test.hr', 'Novi Član', 'clan', false);
select t.kao('novi@test.hr');
select t.ok(public.moj_racun_iskljucen(), 'isključen prije prve prijave to saznaje po adresi');
reset role; select set_config('request.jwt.claims', '{}', true);
