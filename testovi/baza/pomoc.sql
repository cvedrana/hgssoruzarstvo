-- Pomoćne funkcije za testove baze. Svaki test se izvodi u transakciji koja se na kraju poništi.
--
--   select t.kao('clan@test.hr');   -- dalje radi kao taj korisnik (uloga authenticated, kao u aplikaciji)
--   select t.anonimno();            -- kao neprijavljen posjetitelj
--   reset role;                     -- natrag kao vlasnik baze (za pripremu podataka i provjere)
--   select t.ok(uvjet, 'opis');
--   select t.greska($$ sql $$, 'dio poruke', 'opis');   -- naredba mora pasti s tom porukom

create schema if not exists t;
grant usage on schema t to anon, authenticated;

create or replace function t.kao(p_email text) returns void language plpgsql as $$
declare v uuid;
begin
  select id into v from auth.users where email = lower(p_email);
  if v is null then raise exception 'Test: nema korisnika %', p_email; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', v, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;

create or replace function t.anonimno() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
end $$;

create or replace function t.ok(p_uvjet boolean, p_opis text) returns void language plpgsql as $$
begin
  if p_uvjet is not true then raise exception 'NIJE PROŠLO: %', p_opis; end if;
  raise notice 'ok: %', p_opis;
end $$;

create or replace function t.greska(p_sql text, p_poruka text, p_opis text) returns void language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    if p_poruka is not null and position(lower(p_poruka) in lower(sqlerrm)) = 0 then
      raise exception 'NIJE PROŠLO: % (očekivano "%", dobiveno "%")', p_opis, p_poruka, sqlerrm;
    end if;
    raise notice 'ok: %', p_opis;
    return;
  end;
  raise exception 'NIJE PROŠLO: % (naredba je prošla, a trebala je pasti)', p_opis;
end $$;

create or replace function t.broj(p_sql text) returns bigint language plpgsql as $$
declare n bigint;
begin
  execute 'select count(*) from (' || p_sql || ') x' into n;
  return n;
end $$;

create or replace function t.id(p_email text) returns uuid language sql stable security definer as
$$ select id from public.clanovi where email = lower(p_email) $$;

grant execute on all functions in schema t to anon, authenticated;

-- Za testove u pregledniku: testni poslužitelj provjerava lozinku kao pravi Supabase Auth.
create or replace function t.prijava(p_email text, p_lozinka text) returns table(id uuid, email text)
language sql stable security definer set search_path = public, extensions as $$
  select u.id, u.email from auth.users u
   where u.email = lower(trim(p_email)) and u.encrypted_password = extensions.crypt(p_lozinka, u.encrypted_password)
$$;
create or replace function t.korisnik(p_id uuid) returns table(id uuid, email text)
language sql stable security definer as $$ select u.id, u.email from auth.users u where u.id = p_id $$;
create or replace function t.korisnik_email(p_email text) returns table(id uuid, email text)
language sql stable security definer as $$ select u.id, u.email from auth.users u where u.email = lower(p_email) $$;
create or replace function t.nova_lozinka(p_id uuid, p_lozinka text) returns void
language sql security definer set search_path = public, extensions as $$
  update auth.users set encrypted_password = extensions.crypt(p_lozinka, extensions.gen_salt('bf', 4)) where id = p_id
$$;
revoke execute on function t.prijava(text, text), t.korisnik(uuid), t.nova_lozinka(uuid, text) from public, anon, authenticated;
grant usage on schema t to service_role;
grant execute on function t.prijava(text, text), t.korisnik(uuid), t.nova_lozinka(uuid, text) to service_role;

-- Za testni Admin API (/auth/v1/admin/users) u testovi/preglednik/posluzitelj.mjs
create or replace function t.admin_novi(p_email text, p_lozinka text) returns uuid
language sql security definer set search_path = public, extensions as $$
  insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
  values (gen_random_uuid(), 'authenticated', 'authenticated', lower(trim(p_email)),
          extensions.crypt(p_lozinka, extensions.gen_salt('bf', 4)), now(), now(), now())
  returning id
$$;
create or replace function t.admin_brisi(p_id uuid) returns void
language sql security definer as $$ delete from auth.users where id = p_id $$;
revoke execute on function t.admin_novi(text, text), t.admin_brisi(uuid) from public, anon, authenticated;
grant execute on function t.admin_novi(text, text), t.admin_brisi(uuid) to service_role;

create or replace function t.servis() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  set local role service_role;
end $$;
grant execute on function t.servis() to service_role;
