-- =====================================================================
-- Oružarstvo Zlatar Bistrica (HGSS): baza, prava pristupa i poslovna pravila
-- Pokreće se u Supabase SQL Editoru. Smije se pokrenuti i ponovno
-- (ne briše podatke).
--
-- Uloge:
--   oruzar, procelnik  unose i ažuriraju sve, odobravaju zadužnice, zaprimaju povrate
--   clan               vidi opće stanje i svoja zaduženja, šalje zadužnicu,
--                      prijavljuje značajan događaj
-- Tko nije upisan u tablicu clanovi, ne vidi ništa, čak i ako se prijavi.
-- =====================================================================

-- ---------- tablice ----------
create table if not exists public.clanovi (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid unique references auth.users(id) on delete set null,
  email      text not null unique,
  ime        text not null check (length(trim(ime)) > 0),
  uloga      text not null default 'clan' check (uloga in ('oruzar','procelnik','clan')),
  aktivan    boolean not null default true,
  created_at timestamptz not null default now()
);
-- Za bazu postavljenu prije uloge pročelnika.
alter table public.clanovi drop constraint if exists clanovi_uloga_check;
alter table public.clanovi add constraint clanovi_uloga_check check (uloga in ('oruzar','procelnik','clan'));

create table if not exists public.zone (
  id         text primary key,
  naziv      text not null,
  lokacija   text not null default '',
  zabrana    text not null default '',
  posudiva   boolean not null default true,
  redoslijed int not null default 0
);

-- Mjesto je fizička jedinica u stanici (regal, zid, ormar) i pripada jednoj zoni.
-- Oblik i natpis služe za crtanje karte oružarstva.
create table if not exists public.mjesta (
  id         text primary key check (id ~ '^[A-Z0-9][A-Z0-9-]{1,23}$'),
  zona       text not null references public.zone(id),
  naziv      text not null check (length(trim(naziv)) > 0),
  opis       text not null default '',
  vrsta      text not null default 'regal',
  oblik      jsonb not null default '[]'::jsonb,
  natpis     jsonb not null default '{}'::jsonb,
  redoslijed int not null default 0
);

-- Postavke aplikacije (tlocrt, probni podaci, amortizacija).
create table if not exists public.postavke (
  kljuc      text primary key,
  vrijednost jsonb not null
);

create table if not exists public.kategorije (
  kod   text primary key check (kod ~ '^[A-Z0-9]{2,5}$'),
  naziv text not null,
  psa   boolean not null default false
);

create table if not exists public.oprema (
  id           text primary key check (id ~ '^[A-Z0-9][A-Z0-9-]{2,31}$'),
  kat          text not null references public.kategorije(kod),
  naziv        text not null check (length(trim(naziv)) > 0),
  proizvodac   text not null default '',
  model        text not null default '',
  serijski     text not null default '',
  zona         text not null references public.zone(id),
  mjesto       text not null default '',
  status       text not null default 'NA STANJU' check (status in
               ('NA STANJU','ZADUŽENO','U AKCIJI','NA SERVISU','NA PREGLEDU','KARANTENA','RASHODOVANO')),
  psa          boolean not null default false,
  norma        text not null default '',
  dat_proiz    date,
  prva_uporaba date,
  vijek        int not null default 0 check (vijek between 0 and 50),
  vrijednost   numeric(10,2) not null default 0 check (vrijednost >= 0),
  napomena     text not null default '',
  created_at   timestamptz not null default now()
);

alter table public.oprema add column if not exists mjesto_id text references public.mjesta(id);
alter table public.oprema add column if not exists komplet   text references public.oprema(id);
alter table public.oprema add column if not exists nabava    date;
create index if not exists oprema_komplet on public.oprema(komplet) where komplet is not null;
create index if not exists oprema_mjesto on public.oprema(mjesto_id);

create table if not exists public.pregledi (
  id        bigint generated always as identity primary key,
  oprema_id text not null references public.oprema(id),
  datum     date not null,
  pregledao text not null default '',
  nalaz     text not null default 'ISPRAVNO' check (nalaz in
            ('ISPRAVNO','ISPRAVNO S NAPOMENOM','ZA SERVIS','ZA RASHOD')),
  napomena  text not null default '',
  upisano   timestamptz not null default now()
);
create index if not exists pregledi_oprema on public.pregledi(oprema_id, datum desc);

create table if not exists public.dogadaji (
  id        bigint generated always as identity primary key,
  oprema_id text not null references public.oprema(id),
  datum     date not null,
  opis      text not null check (length(trim(opis)) > 0),
  odluka    text not null default '',
  prijavio  text not null default '',
  upisano   timestamptz not null default now()
);
create index if not exists dogadaji_oprema on public.dogadaji(oprema_id);

create table if not exists public.zaduzenja (
  id            bigint generated always as identity primary key,
  oprema_id     text not null references public.oprema(id),
  clan_id       uuid not null references public.clanovi(id),
  clan_ime      text not null,
  status        text not null check (status in ('ZAHTJEV','AKTIVNO','ODBIJENO','VRACENO','OTKAZANO')),
  svrha         text not null default '',
  zatrazeno     timestamptz not null default now(),
  rok           date not null,
  od            date,
  odlucio       text,
  odluceno      timestamptz,
  razlog        text,
  vrat          date,
  zaprimio      text,
  stanje_povrat text
);
-- Zadužnica povezuje više komada traženih ili izdanih zajedno.
-- Trajno zaduženje (osobna oprema) nema rok povrata.
alter table public.zaduzenja add column if not exists zaduznica uuid;
alter table public.zaduzenja add column if not exists trajno boolean not null default false;
alter table public.zaduzenja alter column rok drop not null;
alter table public.zaduzenja drop constraint if exists zaduzenja_rok_ili_trajno;
alter table public.zaduzenja add constraint zaduzenja_rok_ili_trajno check (trajno or rok is not null);
create index if not exists zaduzenja_zaduznica on public.zaduzenja(zaduznica);
-- jedan komad može biti izdan samo jednom, a član za isti komad ima najviše jedan otvoren zahtjev
create unique index if not exists zaduzenja_jedno_aktivno on public.zaduzenja(oprema_id) where status = 'AKTIVNO';
create unique index if not exists zaduzenja_jedan_zahtjev on public.zaduzenja(oprema_id, clan_id) where status = 'ZAHTJEV';
create index if not exists zaduzenja_clan on public.zaduzenja(clan_id, status);

create table if not exists public.potrosno (
  id      text primary key check (id ~ '^[A-Z0-9][A-Z0-9-]{2,31}$'),
  naziv   text not null check (length(trim(naziv)) > 0),
  jed     text not null default 'kom',
  kol     int not null default 0 check (kol >= 0),
  min_kol int not null default 0 check (min_kol >= 0),
  zona    text references public.zone(id),
  mjesto  text not null default ''
);

create table if not exists public.rokovi (
  id    text primary key check (id ~ '^[A-Z0-9][A-Z0-9-]{2,31}$'),
  naziv text not null check (length(trim(naziv)) > 0),
  vrsta text not null default '',
  kol   int not null default 1 check (kol >= 0),
  rok   date not null,
  zona  text references public.zone(id)
);

-- Rok može pripadati kompletu ili komadu (npr. elektrode AED-a).
alter table public.rokovi add column if not exists oprema_id text references public.oprema(id);

create table if not exists public.dnevnik (
  id      bigint generated always as identity primary key,
  kad     timestamptz not null default now(),
  tko     uuid,
  tko_ime text,
  tablica text not null,
  radnja  text not null,
  redak   text,
  novo    jsonb
);

-- ---------- pomoćne funkcije ----------
create or replace function public.danas() returns date
language sql stable as $$ select (now() at time zone 'Europe/Zagreb')::date $$;

create or replace function public.ja() returns uuid
language sql stable security definer set search_path = public as
$$ select id from public.clanovi where user_id = auth.uid() and aktivan $$;

create or replace function public.je_oruzar() returns boolean
language sql stable security definer set search_path = public as
$$ select exists (select 1 from public.clanovi
                  where user_id = auth.uid() and aktivan and uloga in ('oruzar','procelnik')) $$;

create or replace function public.moje_ime() returns text
language sql stable security definer set search_path = public as
$$ select ime from public.clanovi where user_id = auth.uid() and aktivan $$;

-- Prva prijava: račun se povezuje s članom po potvrđenoj adresi e-pošte.
-- Vraća red člana, ili ništa ako adresa nije na popisu ili je član isključen.
create or replace function public.moj_profil() returns setof public.clanovi
language plpgsql security definer set search_path = public as $$
declare
  v public.clanovi;
  v_email text;
begin
  if auth.uid() is null then
    raise exception 'Nisi prijavljen.';
  end if;
  select * into v from public.clanovi where user_id = auth.uid();
  if not found then
    select lower(u.email) into v_email from auth.users u
     where u.id = auth.uid() and u.email_confirmed_at is not null;
    if v_email is not null then
      update public.clanovi set user_id = auth.uid()
       where email = v_email and user_id is null
       returning * into v;
    end if;
  end if;
  if v.id is not null and v.aktivan then
    return next v;
  end if;
  return;
end $$;

-- Razlog zbog kojeg sigurnosna oprema (stupac psa) nije za uporabu, ili null ako je u redu.
create or replace function public.psa_razlog(o public.oprema) returns text
language plpgsql stable security definer set search_path = public as $$
declare zp date;
begin
  if not o.psa then return null; end if;
  if o.vijek > 0 and o.dat_proiz is null then return 'Nema datuma proizvodnje'; end if;
  if o.vijek > 0 and (o.dat_proiz + make_interval(years => o.vijek))::date <= public.danas() then
    return 'Istekao rok uporabe';
  end if;
  select max(datum) into zp from public.pregledi where oprema_id = o.id;
  if zp is null then return 'Nema pregleda'; end if;
  if (zp + interval '12 months')::date < public.danas() then return 'Pregled istekao'; end if;
  return null;
end $$;

-- Zajednička provjera prije zahtjeva, odobrenja i izdavanja.
create or replace function public.provjeri_posudivost(p_oprema text) returns public.oprema
language plpgsql stable security definer set search_path = public as $$
declare o public.oprema; z public.zone; r text; dio public.oprema;
begin
  select * into o from public.oprema where id = p_oprema;
  if not found then raise exception 'Oprema % ne postoji.', p_oprema; end if;
  if o.komplet is not null then
    raise exception '% je dio kompleta %. Zadužuje se cijeli komplet.', o.id, o.komplet;
  end if;
  select * into z from public.zone where id = o.zona;
  if found and not z.posudiva then
    raise exception 'Zona % (%): oprema za akciju se ne posuđuje. Ni za vježbu, ni za vikend.', z.id, z.naziv;
  end if;
  if o.status <> 'NA STANJU' then
    raise exception '% trenutno nije dostupno (%).', o.id, lower(o.status);
  end if;
  r := public.psa_razlog(o);
  if r is not null then raise exception '% nije za uporabu: %.', o.id, lower(r); end if;
  for dio in select * from public.oprema where komplet = o.id and status <> 'RASHODOVANO' loop
    r := public.psa_razlog(dio);
    if r is not null then
      raise exception 'U kompletu % je % koji nije za uporabu: %.', o.id, dio.id, lower(r);
    end if;
  end loop;
  return o;
end $$;

-- ---------- okidači ----------
create or replace function public.clanovi_prije() returns trigger
language plpgsql as $$
begin
  new.email := lower(trim(new.email));
  new.ime := trim(new.ime);
  return new;
end $$;
drop trigger if exists clanovi_prije on public.clanovi;
create trigger clanovi_prije before insert or update on public.clanovi
  for each row execute function public.clanovi_prije();

-- Uvijek mora ostati barem jedan aktivan oružar ili pročelnik, inače nitko ne može upravljati.
create or replace function public.clanovi_poslije() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.clanovi where aktivan and uloga in ('oruzar','procelnik')) then
    raise exception 'Mora ostati barem jedan aktivan oružar ili pročelnik.';
  end if;
  return null;
end $$;
drop trigger if exists clanovi_poslije on public.clanovi;
create trigger clanovi_poslije after update on public.clanovi
  for each statement execute function public.clanovi_poslije();

-- Status opreme mijenja se samo kroz funkcije ispod, da pravila uvijek vrijede.
-- Komad u kompletu živi tamo gdje i komplet. Zona prati mjesto.
create or replace function public.oprema_prije() returns trigger
language plpgsql as $$
declare kroz_funkciju boolean := coalesce(current_setting('oruzarna.rpc', true), '') = '1';
        k public.oprema; v_zona text;
begin
  new.id := upper(trim(new.id));
  if tg_op = 'INSERT' then
    if not kroz_funkciju then new.status := 'NA STANJU'; end if;
  else
    if new.id <> old.id then raise exception 'Oznaka opreme se ne mijenja.'; end if;
    if new.status is distinct from old.status and not kroz_funkciju then
      raise exception 'Status se mijenja kroz zaduženje, povrat, pregled ili karantenu.';
    end if;
  end if;
  if not new.psa then new.vijek := 0; end if;
  if new.komplet is not null then
    new.komplet := upper(trim(new.komplet));
    if new.komplet = new.id then raise exception 'Komad ne može biti dio samog sebe.'; end if;
    select * into k from public.oprema where id = new.komplet;
    if not found then raise exception 'Komplet % ne postoji.', new.komplet; end if;
    if k.komplet is not null then
      raise exception '% je i sam dio kompleta. Komplet u kompletu nije podržan.', k.id;
    end if;
    if exists (select 1 from public.oprema where komplet = new.id) then
      raise exception '% ima svoj sadržaj i ne može biti dio drugog kompleta.', new.id;
    end if;
    new.zona := k.zona; new.mjesto_id := k.mjesto_id;
  end if;
  if new.mjesto_id is not null then
    select zona into v_zona from public.mjesta where id = new.mjesto_id;
    if found then new.zona := v_zona; end if;
  end if;
  return new;
end $$;
drop trigger if exists oprema_prije on public.oprema;
create trigger oprema_prije before insert or update on public.oprema
  for each row execute function public.oprema_prije();

-- Kad se komplet preseli, sadržaj ide s njim.
create or replace function public.oprema_poslije() returns trigger
language plpgsql as $$
begin
  if new.zona is distinct from old.zona or new.mjesto_id is distinct from old.mjesto_id then
    update public.oprema set zona = new.zona, mjesto_id = new.mjesto_id where komplet = new.id;
  end if;
  return null;
end $$;
drop trigger if exists oprema_poslije on public.oprema;
create trigger oprema_poslije after update on public.oprema
  for each row execute function public.oprema_poslije();

create or replace function public.zapisi_dnevnik() returns trigger
language plpgsql security definer set search_path = public as $$
declare j jsonb := to_jsonb(new);
begin
  insert into public.dnevnik(tko, tko_ime, tablica, radnja, redak, novo)
  values (public.ja(), public.moje_ime(), tg_table_name, tg_op, j->>'id', j);
  return null;
end $$;
do $$
declare t text;
begin
  foreach t in array array['clanovi','oprema','pregledi','dogadaji','zaduzenja','potrosno','rokovi','zone','kategorije','mjesta'] loop
    execute format('drop trigger if exists dnevnik_%1$s on public.%1$I', t);
    execute format('create trigger dnevnik_%1$s after insert or update on public.%1$I
                    for each row execute function public.zapisi_dnevnik()', t);
  end loop;
end $$;

-- ---------- pogled: oprema sa zadnjim pregledom ----------
drop view if exists public.oprema_stanje;
create view public.oprema_stanje with (security_invoker = true) as
select o.*, p.datum as zadnji_pregled, p.pregledao
from public.oprema o
left join lateral (
  select datum, pregledao from public.pregledi
  where oprema_id = o.id order by datum desc, id desc limit 1
) p on true;

-- ---------- radnje (pozivaju se iz aplikacije) ----------

-- Član traži opremu. Zaduženje vrijedi tek kad ga oružar odobri.
create or replace function public.zatrazi_opremu(p_oprema text, p_rok date, p_svrha text default '')
returns bigint language plpgsql security definer set search_path = public as $$
declare v_ja uuid := public.ja(); o public.oprema; v_id bigint;
begin
  if v_ja is null then raise exception 'Nemaš pristup oružarstvu.'; end if;
  if p_rok is null or p_rok < public.danas() then
    raise exception 'Rok povrata mora biti danas ili kasnije.';
  end if;
  o := public.provjeri_posudivost(upper(trim(p_oprema)));
  if exists (select 1 from public.zaduzenja
             where oprema_id = o.id and clan_id = v_ja and status = 'ZAHTJEV') then
    raise exception 'Već imaš otvoren zahtjev za %.', o.id;
  end if;
  insert into public.zaduzenja(oprema_id, clan_id, clan_ime, status, svrha, rok)
  values (o.id, v_ja, public.moje_ime(), 'ZAHTJEV', coalesce(trim(p_svrha), ''), p_rok)
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.otkazi_zahtjev(p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.zaduzenja set status = 'OTKAZANO', odluceno = now()
   where id = p_id and status = 'ZAHTJEV' and (clan_id = public.ja() or public.je_oruzar());
  if not found then raise exception 'Otvoren zahtjev nije pronađen.'; end if;
end $$;

-- Oružar odobrava ili odbija zahtjev.
create or replace function public.odluci_zahtjev(p_id bigint, p_odobri boolean,
                                                 p_razlog text default '', p_rok date default null)
returns void language plpgsql security definer set search_path = public as $$
declare z public.zaduzenja; o public.oprema; v_rok date;
begin
  if not public.je_oruzar() then raise exception 'Ovo smije samo oružar.'; end if;
  select * into z from public.zaduzenja where id = p_id and status = 'ZAHTJEV' for update;
  if not found then raise exception 'Otvoren zahtjev nije pronađen.'; end if;

  if not p_odobri then
    update public.zaduzenja set status = 'ODBIJENO', odlucio = public.moje_ime(),
           odluceno = now(), razlog = coalesce(trim(p_razlog), '')
     where id = p_id;
    return;
  end if;

  v_rok := coalesce(p_rok, z.rok);
  if v_rok < public.danas() then
    raise exception 'Traženi rok povrata je već prošao. Upiši novi rok.';
  end if;
  o := public.provjeri_posudivost(z.oprema_id);
  perform set_config('oruzarna.rpc', '1', true);
  update public.zaduzenja set status = 'AKTIVNO', od = public.danas(), rok = v_rok,
         odlucio = public.moje_ime(), odluceno = now()
   where id = p_id;
  update public.oprema set status = 'ZADUŽENO' where id = o.id;
  update public.zaduzenja set status = 'ODBIJENO', odlucio = public.moje_ime(),
         odluceno = now(), razlog = 'Izdano drugom članu.'
   where oprema_id = o.id and status = 'ZAHTJEV';
end $$;

-- Oružar izdaje opremu izravno, bez zahtjeva.
create or replace function public.zaduzi(p_oprema text, p_clan uuid, p_rok date, p_svrha text default '')
returns bigint language plpgsql security definer set search_path = public as $$
declare o public.oprema; c public.clanovi; v_id bigint;
begin
  if not public.je_oruzar() then raise exception 'Ovo smije samo oružar.'; end if;
  select * into c from public.clanovi where id = p_clan and aktivan;
  if not found then raise exception 'Član nije pronađen ili nije aktivan.'; end if;
  if p_rok is null or p_rok < public.danas() then
    raise exception 'Rok povrata mora biti danas ili kasnije.';
  end if;
  o := public.provjeri_posudivost(upper(trim(p_oprema)));
  perform set_config('oruzarna.rpc', '1', true);
  insert into public.zaduzenja(oprema_id, clan_id, clan_ime, status, svrha, rok, od, odlucio, odluceno)
  values (o.id, c.id, c.ime, 'AKTIVNO', coalesce(trim(p_svrha), ''), p_rok, public.danas(),
          public.moje_ime(), now())
  returning id into v_id;
  update public.oprema set status = 'ZADUŽENO' where id = o.id;
  update public.zaduzenja
     set status = case when clan_id = c.id then 'OTKAZANO' else 'ODBIJENO' end,
         odlucio = public.moje_ime(), odluceno = now(),
         razlog = case when clan_id = c.id then 'Izdano izravno.' else 'Izdano drugom članu.' end
   where oprema_id = o.id and status = 'ZAHTJEV';
  return v_id;
end $$;

-- Oružar zaprima povrat.
create or replace function public.razduzi(p_id bigint, p_stanje text default 'ISPRAVNO')
returns text language plpgsql security definer set search_path = public as $$
declare z public.zaduzenja; o public.oprema; v_novi text;
begin
  if not public.je_oruzar() then raise exception 'Povrat zaprima oružar.'; end if;
  if p_stanje not in ('ISPRAVNO','ISPRAVNO S NAPOMENOM','ZA SERVIS','ZA RASHOD') then
    raise exception 'Nepoznato stanje pri povratu: %.', p_stanje;
  end if;
  select * into z from public.zaduzenja where id = p_id and status = 'AKTIVNO' for update;
  if not found then raise exception 'Otvoreno zaduženje nije pronađeno.'; end if;
  select * into o from public.oprema where id = z.oprema_id;
  v_novi := case
    when o.status in ('RASHODOVANO','KARANTENA') then o.status
    when p_stanje = 'ZA SERVIS' then 'NA SERVISU'
    when p_stanje = 'ZA RASHOD' then 'KARANTENA'
    else 'NA STANJU' end;
  perform set_config('oruzarna.rpc', '1', true);
  update public.zaduzenja set status = 'VRACENO', vrat = public.danas(),
         zaprimio = public.moje_ime(), stanje_povrat = p_stanje
   where id = p_id;
  update public.oprema set status = v_novi where id = o.id;
  return v_novi;
end $$;

-- Oružar upisuje pregled sigurnosne opreme.
create or replace function public.upisi_pregled(p_oprema text, p_datum date, p_pregledao text,
    p_nalaz text, p_napomena text default '', p_dat_proiz date default null, p_vijek int default null)
returns void language plpgsql security definer set search_path = public as $$
declare o public.oprema;
begin
  if not public.je_oruzar() then raise exception 'Ovo smije samo oružar.'; end if;
  select * into o from public.oprema where id = p_oprema;
  if not found then raise exception 'Oprema % ne postoji.', p_oprema; end if;
  if not o.psa then raise exception 'Pregled se vodi samo za sigurnosnu opremu.'; end if;
  if p_datum is null or p_datum > public.danas() then
    raise exception 'Datum pregleda ne može biti u budućnosti.';
  end if;
  perform set_config('oruzarna.rpc', '1', true);
  if p_dat_proiz is not null or p_vijek is not null then
    update public.oprema set dat_proiz = coalesce(p_dat_proiz, dat_proiz),
                             vijek = coalesce(p_vijek, vijek)
     where id = o.id;
  end if;
  insert into public.pregledi(oprema_id, datum, pregledao, nalaz, napomena)
  values (o.id, p_datum, coalesce(nullif(trim(p_pregledao), ''), public.moje_ime()),
          p_nalaz, coalesce(trim(p_napomena), ''));
  if p_nalaz in ('ZA RASHOD', 'ZA SERVIS') then
    update public.oprema
       set status = case when p_nalaz = 'ZA RASHOD' then 'RASHODOVANO' else 'NA SERVISU' end
     where id = o.id;
    update public.zaduzenja set status = 'VRACENO', vrat = public.danas(),
           zaprimio = public.moje_ime(), stanje_povrat = p_nalaz
     where oprema_id = o.id and status = 'AKTIVNO';
    update public.zaduzenja set status = 'ODBIJENO', odlucio = public.moje_ime(),
           odluceno = now(), razlog = 'Oprema povučena nakon pregleda.'
     where oprema_id = o.id and status = 'ZAHTJEV';
  end if;
end $$;

-- Svaki član može prijaviti značajan događaj. Oprema odmah ide u karantenu.
create or replace function public.prijavi_dogadaj(p_oprema text, p_datum date, p_opis text)
returns void language plpgsql security definer set search_path = public as $$
declare o public.oprema;
begin
  if public.ja() is null then raise exception 'Nemaš pristup oružarstvu.'; end if;
  select * into o from public.oprema where id = p_oprema;
  if not found then raise exception 'Oprema % ne postoji.', p_oprema; end if;
  if coalesce(trim(p_opis), '') = '' then raise exception 'Opiši što se dogodilo.'; end if;
  insert into public.dogadaji(oprema_id, datum, opis, odluka, prijavio)
  values (o.id, coalesce(p_datum, public.danas()), trim(p_opis), 'Karantena do pregleda.', public.moje_ime());
  if o.status <> 'RASHODOVANO' then
    perform set_config('oruzarna.rpc', '1', true);
    update public.oprema set status = 'KARANTENA' where id = o.id;
    update public.zaduzenja set status = 'VRACENO', vrat = public.danas(),
           zaprimio = public.moje_ime(), stanje_povrat = 'PRIJAVLJEN DOGAĐAJ'
     where oprema_id = o.id and status = 'AKTIVNO';
    update public.zaduzenja set status = 'ODBIJENO', odluceno = now(),
           razlog = 'Oprema je u karanteni.'
     where oprema_id = o.id and status = 'ZAHTJEV';
  end if;
end $$;

-- Oružar ručno mijenja status (servis, pregled, karantena, rashod, povratak u uporabu).
create or replace function public.postavi_status(p_oprema text, p_status text)
returns void language plpgsql security definer set search_path = public as $$
declare o public.oprema;
begin
  if not public.je_oruzar() then raise exception 'Ovo smije samo oružar.'; end if;
  select * into o from public.oprema where id = p_oprema for update;
  if not found then raise exception 'Oprema % ne postoji.', p_oprema; end if;
  if p_status = 'ZADUŽENO' then raise exception 'Status ZADUŽENO postavlja se zaduživanjem.'; end if;
  if o.status = 'ZADUŽENO' then raise exception 'Oprema je zadužena. Prvo je zaprimi natrag.'; end if;
  perform set_config('oruzarna.rpc', '1', true);
  update public.oprema set status = p_status where id = o.id;
  if p_status <> 'NA STANJU' then
    update public.zaduzenja set status = 'ODBIJENO', odlucio = public.moje_ime(),
           odluceno = now(), razlog = 'Oprema trenutno nije dostupna (' || p_status || ').'
     where oprema_id = o.id and status = 'ZAHTJEV';
  end if;
end $$;

create or replace function public.potrosno_promjena(p_id text, p_delta int)
returns int language plpgsql security definer set search_path = public as $$
declare v int;
begin
  if not public.je_oruzar() then raise exception 'Ovo smije samo oružar.'; end if;
  update public.potrosno set kol = greatest(0, kol + p_delta) where id = p_id returning kol into v;
  if not found then raise exception 'Stavka ne postoji.'; end if;
  return v;
end $$;

-- ---------- zadužnice: više komada odjednom ----------

-- Član šalje zadužnicu s više komada. Vrijedi tek kad je oružar odobri.
create or replace function public.zatrazi_vise(p_oprema text[], p_rok date, p_svrha text default '')
returns uuid language plpgsql security definer set search_path = public as $$
declare v_ja uuid := public.ja(); v_z uuid := gen_random_uuid(); v_id text; o public.oprema;
begin
  if v_ja is null then raise exception 'Nemaš pristup oružarstvu.'; end if;
  if p_oprema is null or coalesce(array_length(p_oprema, 1), 0) = 0 then
    raise exception 'Zadužnica je prazna.';
  end if;
  if array_length(p_oprema, 1) > 80 then raise exception 'Najviše 80 komada na jednoj zadužnici.'; end if;
  if p_rok is null or p_rok < public.danas() then
    raise exception 'Rok povrata mora biti danas ili kasnije.';
  end if;
  foreach v_id in array p_oprema loop
    o := public.provjeri_posudivost(upper(trim(v_id)));
    if exists (select 1 from public.zaduzenja
               where oprema_id = o.id and clan_id = v_ja and status = 'ZAHTJEV') then
      raise exception 'Već imaš otvoren zahtjev za %.', o.id;
    end if;
    insert into public.zaduzenja(oprema_id, clan_id, clan_ime, status, svrha, rok, zaduznica)
    values (o.id, v_ja, public.moje_ime(), 'ZAHTJEV', coalesce(trim(p_svrha), ''), p_rok, v_z);
  end loop;
  return v_z;
end $$;

create or replace function public.otkazi_zaduznicu(p_zaduznica uuid)
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update public.zaduzenja set status = 'OTKAZANO', odluceno = now()
   where zaduznica = p_zaduznica and status = 'ZAHTJEV'
     and (clan_id = public.ja() or public.je_oruzar());
  get diagnostics n = row_count;
  if n = 0 then raise exception 'Otvorena zadužnica nije pronađena.'; end if;
  return n;
end $$;

-- Oružar odobrava ili odbija cijelu zadužnicu. Pojedine komade može izuzeti.
create or replace function public.odluci_zaduznicu(p_zaduznica uuid, p_odobri boolean,
    p_razlog text default '', p_rok date default null, p_izuzmi bigint[] default '{}')
returns int language plpgsql security definer set search_path = public as $$
declare z record; n int := 0; nadeno boolean := false;
begin
  if not public.je_oruzar() then raise exception 'Ovo smije samo oružar.'; end if;
  for z in select id from public.zaduzenja
            where zaduznica = p_zaduznica and status = 'ZAHTJEV' order by id loop
    nadeno := true;
    -- zahtjev je možda već odbijen jer je isti komad izdan u ovom prolazu
    if not exists (select 1 from public.zaduzenja where id = z.id and status = 'ZAHTJEV') then
      continue;
    end if;
    if p_odobri and not (z.id = any(coalesce(p_izuzmi, '{}'))) then
      perform public.odluci_zahtjev(z.id, true, '', p_rok);
      n := n + 1;
    else
      perform public.odluci_zahtjev(z.id, false,
        coalesce(nullif(trim(p_razlog), ''), case when p_odobri then 'Izuzeto pri odobrenju.' else '' end), null);
    end if;
  end loop;
  if not nadeno then raise exception 'Otvorena zadužnica nije pronađena.'; end if;
  return n;
end $$;

-- Oružar izdaje više komada izravno. Trajno zaduženje (osobna oprema) nema rok.
create or replace function public.zaduzi_vise(p_oprema text[], p_clan uuid, p_rok date,
    p_svrha text default '', p_trajno boolean default false)
returns uuid language plpgsql security definer set search_path = public as $$
declare o public.oprema; c public.clanovi; v_z uuid := gen_random_uuid(); v_id text;
        v_trajno boolean := coalesce(p_trajno, false);
begin
  if not public.je_oruzar() then raise exception 'Ovo smije samo oružar.'; end if;
  select * into c from public.clanovi where id = p_clan and aktivan;
  if not found then raise exception 'Član nije pronađen ili nije aktivan.'; end if;
  if p_oprema is null or coalesce(array_length(p_oprema, 1), 0) = 0 then
    raise exception 'Zadužnica je prazna.';
  end if;
  if not v_trajno and (p_rok is null or p_rok < public.danas()) then
    raise exception 'Rok povrata mora biti danas ili kasnije.';
  end if;
  perform set_config('oruzarna.rpc', '1', true);
  foreach v_id in array p_oprema loop
    o := public.provjeri_posudivost(upper(trim(v_id)));
    insert into public.zaduzenja(oprema_id, clan_id, clan_ime, status, svrha, rok, od,
                                 odlucio, odluceno, zaduznica, trajno)
    values (o.id, c.id, c.ime, 'AKTIVNO', coalesce(trim(p_svrha), ''),
            case when v_trajno then null else p_rok end, public.danas(),
            public.moje_ime(), now(), v_z, v_trajno);
    update public.oprema set status = 'ZADUŽENO' where id = o.id;
    update public.zaduzenja
       set status = case when clan_id = c.id then 'OTKAZANO' else 'ODBIJENO' end,
           odlucio = public.moje_ime(), odluceno = now(),
           razlog = case when clan_id = c.id then 'Izdano izravno.' else 'Izdano drugom članu.' end
     where oprema_id = o.id and status = 'ZAHTJEV';
  end loop;
  return v_z;
end $$;

-- Oružar zaprima više komada odjednom, svi u istom stanju.
create or replace function public.razduzi_vise(p_ids bigint[], p_stanje text default 'ISPRAVNO')
returns int language plpgsql security definer set search_path = public as $$
declare v_id bigint; n int := 0;
begin
  if not public.je_oruzar() then raise exception 'Povrat zaprima oružar.'; end if;
  if p_ids is null or coalesce(array_length(p_ids, 1), 0) = 0 then
    raise exception 'Nije odabran nijedan komad.';
  end if;
  foreach v_id in array p_ids loop
    perform public.razduzi(v_id, p_stanje);
    n := n + 1;
  end loop;
  return n;
end $$;

-- Oružar potvrđuje da je komplet potpun i spreman (nakon akcije ili redovito).
create or replace function public.potvrdi_komplet(p_oprema text, p_napomena text default '')
returns void language plpgsql security definer set search_path = public as $$
declare o public.oprema;
begin
  if not public.je_oruzar() then raise exception 'Ovo smije samo oružar.'; end if;
  select * into o from public.oprema where id = p_oprema;
  if not found then raise exception 'Oprema % ne postoji.', p_oprema; end if;
  if not exists (select 1 from public.oprema where komplet = o.id) then
    raise exception '% nema sadržaj, pa nije komplet.', o.id;
  end if;
  insert into public.pregledi(oprema_id, datum, pregledao, nalaz, napomena)
  values (o.id, public.danas(), public.moje_ime(), 'ISPRAVNO',
          coalesce(nullif(trim(p_napomena), ''), 'Komplet provjeren i potpun.'));
end $$;

-- Tko trenutno ima što. Vide svi aktivni članovi (ime i rok), ne i povijest.
create or replace function public.vani()
returns table(oprema_id text, clan_ime text, rok date, trajno boolean)
language sql stable security definer set search_path = public as
$$ select z.oprema_id, z.clan_ime, z.rok, z.trajno
     from public.zaduzenja z
    where z.status = 'AKTIVNO' and public.ja() is not null $$;

-- Briše probne podatke. Radi samo dok je u postavkama uključena oznaka probni_podaci.
create or replace function public.obrisi_probne_podatke()
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.je_oruzar() then raise exception 'Ovo smije samo oružar.'; end if;
  if not exists (select 1 from public.postavke
                 where kljuc = 'probni_podaci' and vrijednost = 'true'::jsonb) then
    raise exception 'Probnih podataka više nema.';
  end if;
  delete from public.zaduzenja;
  delete from public.pregledi;
  delete from public.dogadaji;
  delete from public.rokovi;
  delete from public.potrosno;
  update public.oprema set komplet = null where komplet is not null;
  delete from public.oprema;
  delete from public.clanovi where email like '%@primjer.test';
  delete from auth.users where email like '%@primjer.test';
  delete from public.dnevnik where tablica not in ('zone', 'kategorije', 'mjesta');
  update public.postavke set vrijednost = 'false'::jsonb where kljuc = 'probni_podaci';
end $$;

-- Oružar postavlja članu lozinku, a ako član još nema račun za prijavu, i račun.
-- Služi dok slanje e-pošte nije postavljeno ili kad član ne može do svoje pošte.
-- Član lozinku poslije mijenja sam. Funkcija piše u Supabase tablice auth.users i auth.identities.
create or replace function public.postavi_lozinku(p_clan uuid, p_lozinka text)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare c public.clanovi; v_id uuid; v_hash text; v_inst uuid;
begin
  if not public.je_oruzar() then raise exception 'Ovo smije samo oružar.'; end if;
  if p_lozinka is null or length(p_lozinka) < 8 then
    raise exception 'Lozinka mora imati najmanje 8 znakova.';
  end if;
  select * into c from public.clanovi where id = p_clan;
  if not found then raise exception 'Član nije pronađen.'; end if;
  v_hash := extensions.crypt(p_lozinka, extensions.gen_salt('bf', 10));
  select id into v_id from auth.users where lower(email) = c.email limit 1;
  if v_id is null then
    v_id := gen_random_uuid();
    select coalesce((select instance_id from auth.users limit 1), '00000000-0000-0000-0000-000000000000'::uuid) into v_inst;
    insert into auth.users(instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                           confirmation_token, recovery_token, email_change_token_new, email_change,
                           raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
    values (v_inst, v_id, 'authenticated', 'authenticated', c.email, v_hash, now(), '', '', '', '',
            '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now());
    insert into auth.identities(provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (v_id::text, v_id,
            jsonb_build_object('sub', v_id::text, 'email', c.email, 'email_verified', true, 'phone_verified', false),
            'email', now(), now(), now());
  else
    update auth.users
       set encrypted_password = v_hash, email_confirmed_at = coalesce(email_confirmed_at, now()), updated_at = now()
     where id = v_id;
  end if;
end $$;

-- ---------- prava pristupa (RLS) ----------
alter table public.clanovi    enable row level security;
alter table public.zone       enable row level security;
alter table public.kategorije enable row level security;
alter table public.oprema     enable row level security;
alter table public.pregledi   enable row level security;
alter table public.dogadaji   enable row level security;
alter table public.zaduzenja  enable row level security;
alter table public.potrosno   enable row level security;
alter table public.rokovi     enable row level security;
alter table public.dnevnik    enable row level security;
alter table public.mjesta     enable row level security;
alter table public.postavke   enable row level security;

do $$
declare t text;
begin
  -- svi aktivni članovi čitaju opće stanje, oružar upisuje i mijenja
  foreach t in array array['zone','kategorije','oprema','pregledi','dogadaji','potrosno','rokovi','mjesta','postavke'] loop
    execute format('drop policy if exists citanje on public.%I', t);
    execute format('create policy citanje on public.%I for select to authenticated using (public.ja() is not null)', t);
    execute format('drop policy if exists unos on public.%I', t);
    execute format('create policy unos on public.%I for insert to authenticated with check (public.je_oruzar())', t);
    execute format('drop policy if exists izmjena on public.%I', t);
    execute format('create policy izmjena on public.%I for update to authenticated using (public.je_oruzar()) with check (public.je_oruzar())', t);
  end loop;
  -- potrošno, rokovi i mjesta smiju se i brisati; oprema se nikad ne briše, nego rashoduje
  foreach t in array array['potrosno','rokovi','mjesta'] loop
    execute format('drop policy if exists brisanje on public.%I', t);
    execute format('create policy brisanje on public.%I for delete to authenticated using (public.je_oruzar())', t);
  end loop;
end $$;

-- članovi: svatko vidi sebe, oružar vidi i uređuje sve
drop policy if exists citanje on public.clanovi;
create policy citanje on public.clanovi for select to authenticated
  using (user_id = auth.uid() or public.je_oruzar());
drop policy if exists unos on public.clanovi;
create policy unos on public.clanovi for insert to authenticated with check (public.je_oruzar());
drop policy if exists izmjena on public.clanovi;
create policy izmjena on public.clanovi for update to authenticated
  using (public.je_oruzar()) with check (public.je_oruzar());

-- zaduženja: član vidi samo svoja, oružar sva. Upis ide isključivo kroz funkcije.
drop policy if exists citanje on public.zaduzenja;
create policy citanje on public.zaduzenja for select to authenticated
  using (clan_id = public.ja() or public.je_oruzar());

-- dnevnik čita samo oružar
drop policy if exists citanje on public.dnevnik;
create policy citanje on public.dnevnik for select to authenticated using (public.je_oruzar());

-- ---------- dozvole za Data API ----------
revoke all on all tables in schema public from anon;
grant usage on schema public to authenticated;
grant select, insert, update on public.clanovi, public.zone, public.kategorije, public.oprema,
      public.pregledi, public.dogadaji, public.postavke to authenticated;
grant select, insert, update, delete on public.potrosno, public.rokovi, public.mjesta to authenticated;
grant select on public.zaduzenja, public.dnevnik, public.oprema_stanje to authenticated;

revoke execute on all functions in schema public from public, anon;
grant execute on function
  public.danas(), public.ja(), public.je_oruzar(), public.moje_ime(), public.moj_profil(),
  public.zatrazi_opremu(text, date, text), public.otkazi_zahtjev(bigint),
  public.odluci_zahtjev(bigint, boolean, text, date), public.zaduzi(text, uuid, date, text),
  public.razduzi(bigint, text), public.upisi_pregled(text, date, text, text, text, date, int),
  public.prijavi_dogadaj(text, date, text), public.postavi_status(text, text),
  public.potrosno_promjena(text, int),
  public.zatrazi_vise(text[], date, text), public.otkazi_zaduznicu(uuid),
  public.odluci_zaduznicu(uuid, boolean, text, date, bigint[]),
  public.zaduzi_vise(text[], uuid, date, text, boolean), public.razduzi_vise(bigint[], text),
  public.potvrdi_komplet(text, text), public.vani(), public.obrisi_probne_podatke(),
  public.postavi_lozinku(uuid, text)
to authenticated;

-- ---------- početne postavke: zone i kategorije (inventar ostaje prazan) ----------
-- Mjesta i tlocrt za kartu upisuju se zasebno, jer ovise o prostoru stanice.
insert into public.zone(id, naziv, lokacija, zabrana, posudiva, redoslijed) values
  ('Z0',  'Izlaz / akcija',               'Regal uz garažna vrata',       'Ništa se odavde ne posuđuje. Ni za vježbu, ni za vikend.', false, 0),
  ('Z1',  'Zid s užadi i spravama',       'Perforirani zid',              'Ništa kemijsko u istoj prostoriji.', true, 1),
  ('Z2',  'Transport unesrećenog',        'Sivi regali i garaža',         'Rastavljeni kompleti. Kotač ide uz svoju akiju.', true, 2),
  ('Z3',  'Voda',                         'Prostorija s plavim regalima', 'Mokra oprema na čuvanju. Prvo se suši.', true, 3),
  ('Z4',  'Zima i visina',                'Zid i gornje police',          'Ljetna oprema.', true, 4),
  ('Z5',  'Speleo',                       'Odvojeni regal',               'Opća planinarska oprema.', true, 5),
  ('Z6',  'Tehnika i energija',           'Sivi regal uz ured',           'Tekstilna oprema.', true, 6),
  ('Z7',  'Održavanje i kemikalije',      'Regal uz ulaz',                'NIŠTA TEKSTILNO. Nikakva užad, trake, pojasevi, odijela ni kacige.', true, 7),
  ('Z8',  'Potrošno i rezervni dijelovi', 'Plastični ladičari',           'Oprema koja se zadužuje.', true, 8),
  ('Z9',  'Administracija',               'Stol i medicinski ormarić',    'Skladištenje opreme.', true, 9),
  ('Z10', 'Garaža',                       'Garaža',                       'Prikolica nije skladište. Ljestve ne žive u prikolici.', true, 10)
on conflict (id) do nothing;

insert into public.kategorije(kod, naziv, psa) values
  ('UZE','Užad',true), ('POJ','Pojasevi',true), ('KAR','Karabineri i spojnice',true),
  ('OSI','Osiguravala, spuštalice, penjalice',true), ('KOL','Koloturi',true),
  ('TRA','Trake i omče',true), ('KAC','Kacige',true), ('SID','Sidrišta, klinovi, vijci',true),
  ('AKI','Akija i nosila',false), ('IMO','Imobilizacija',false), ('PPO','Prva pomoć',false),
  ('VOD','Voda i ronjenje',false), ('ZIM','Zima i snijeg',false), ('SPE','Speleologija',false),
  ('RAS','Rasvjeta',false), ('KOM','Komunikacije i navigacija',false),
  ('ELE','Elektro, agregati, baterije',false), ('ALA','Alat',false),
  ('VOZ','Vozila i prikolice',false), ('KAM','Kamp, bivak, hrana',false),
  ('POT','Potrošni materijal',false), ('ODJ','Odjeća i osobna oprema',false),
  ('KPL','Kompleti i torbe',false)
on conflict (kod) do nothing;

insert into public.postavke(kljuc, vrijednost) values
  ('probni_podaci', 'false'::jsonb), ('amortizacija_godina', '5'::jsonb)
on conflict (kljuc) do nothing;
