# Kako raditi na kodu

Za svakoga tko mijenja aplikaciju, uključujući AI pomoćnike. Postavljanje Supabasea i objava su u `POSTAVLJANJE.md`.

## Kako je složeno

- **Bez biblioteka i bez builda.** `index.html` učitava `css/aplikacija.css` i skripte iz `js/` redom. To su obične skripte (ne moduli) i dijele isti globalni opseg. Nova datoteka u `js/` dodaje se u `index.html`, na mjesto u redoslijedu prije prve datoteke koja je koristi pri učitavanju.
- **Svako globalno ime samo jednom.** Dvije funkcije istog imena u dvije skripte ne javljaju grešku: kasnija tiho zamijeni raniju. To provjerava `testovi/statika/skripte.test.mjs`.
- **Pravila žive u bazi.** Tko što smije i što je dopušteno (Zona 0, pregledi, kompleti, nabava) provodi `supabase/schema.sql`: RLS, okidači i funkcije. Sučelje samo skriva ono što korisnik ionako ne smije. Novo pravilo ide u bazu, ne samo u JS.
- **Radnja koja mijenja više stvari je jedna funkcija u bazi** (npr. `unesi_opremu`, `odluci_zaduznicu`), da se upiše sve ili ništa.
- **Računi za prijavu** idu kroz Edge Function `clanovi` i Supabaseov Admin API, nikad izravno u tablice `auth`.

## Lokalno

Treba: PostgreSQL 15+ (`psql`), [PostgREST](https://postgrest.org) u PATH-u (`brew install postgrest`), Node 20+.

```sh
npm ci                                   # samo alati za testove; aplikacija nema ovisnosti
npm run test:statika                     # bez baze: dvostruka imena u skriptama, uvjet za objavu
export PGHOST=localhost PGPORT=5432 PGUSER=postgres PGPASSWORD=...
testovi/baza.sh                          # pravila i prava pristupa u bazi
testovi/preglednik.sh                    # aplikacija u pregledniku (Playwright)
testovi/preglednik.sh --lokalno          # aplikacija s probnim podacima na http://127.0.0.1:4173
testovi/brzina.sh                        # brzina osvježavanja s 1000 komada i 5000 zaduženja
testovi/stara-aplikacija.sh              # aplikacija s maina na shemi iz ove grane
```

Probni korisnici: `oruzar@test.hr`, `procelnik@test.hr` (admin), `clan@test.hr`, `clan2@test.hr`, lozinka `lozinka-za-testove`. Račun tableta (`stanica@test.hr`) i PIN-ove testovi tableta stvaraju sami. Podaci su u `testovi/baza/podaci.sql`.

Testovi ne trebaju Supabase ni internet: `testovi/baza/supabase_sloj.sql` glumi ono što shema treba od Supabasea (uloge i zadana prava, `auth.uid()`, Storage, pg_net, pg_cron), a `testovi/preglednik/posluzitelj.mjs` prijavu, Storage i Edge Functions. Baza se svaki put složi iznova.

### Snimke zaslona

`testovi/preglednik/0-zasloni.spec.mjs` uspoređuje osam zaslona u tamnom i svijetlom izgledu sa snimkama u `testovi/preglednik/0-zasloni.spec.mjs-snapshots/`. Snimke su s GitHubovog stroja (Linux), pa se uspoređuju samo u CI-ju. Lokalno se preskaču, a `ZASLONI_LOKALNO=1 testovi/preglednik.sh 0-zasloni.spec.mjs` ih snima i uspoređuje i na Macu (te snimke, `*-darwin.png`, ne idu u repozitorij).

Kad se izgled namjerno promijeni: obriši snimke zaslona koji se mijenjaju (`*-linux.png`) i pošalji promjenu. CI tada padne, a nove snimke stavi u prilog `playwright-izvjestaj`. Pregledaj ih, dodaj u istu mapu i pošalji ponovno.

## Izmjene

1. Nova grana iz `main`, pull request prema `main`. Grana `main` je zaštićena: izmjene ulaze samo kroz PR koji je odobren i koji je prošao testove. PR odobrava Vedrana (`.github/CODEOWNERS`), a opis PR-a prati predložak s popisom za provjeru. Obavezna provjera zove se `testovi`. Ako se taj posao u `.github/workflows/testovi.yml` preimenuje, treba promijeniti i zaštitu grane.
2. Svaka izmjena pravila ili ponašanja dobiva test: u `testovi/baza/` (SQL, svaka datoteka je jedna transakcija koja se poništi) ili u `testovi/preglednik/` (Playwright). Ispravak greške dobiva test koji bez ispravka pada.
3. Kad se PR spoji, GitHub Actions ponovno pokrene testove i tek onda objavi stranicu.

## Baza (`supabase/schema.sql`)

- **Mora se smjeti pokrenuti ponovno**, bez gubitka podataka: `create ... if not exists`, `create or replace`, `drop policy if exists` pa `create policy`. Testovi je pokreću dvaput.
- **Prava su izrijekom dodijeljena.** Supabase novim tablicama i funkcijama zadano daje sva prava; shema ih oduzima i dodjeljuje samo potrebno. Nova tablica: RLS, pravila i `grant` u odjeljku "dozvole za Data API". Nova funkcija koju zove aplikacija: dodaj je na popis `grant execute ... to authenticated`. Unutarnje funkcije ne idu na taj popis.
- **Funkcije koje mijenjaju podatke** su `security definer set search_path = public` i na početku provjeravaju tko zove (`public.je_oruzar()`, `public.ja()`).
- **Status opreme** mijenja se samo kroz funkcije koje postave `oruzarna.rpc` (okidač `oprema_prije` odbija izravnu promjenu).
- **Kad aplikacija počne trebati nešto novo iz baze**, povećaj `verzija_sheme` na kraju `schema.sql` i istu vrijednost upiši u `SHEMA_TREBA` u `js/jezgra.js`. Oružar tada vidi upozorenje dok se shema ne pokrene na Supabaseu.
- Promjena baze ide na Supabase ručno (SQL Editor), **prije** nego što se spoji PR koji je treba.

### Primjena sheme i objava funkcija

- **Redoslijed:** shema se na produkciji pokreće kad CI prođe, a prije spajanja PR-a. Aplikacija s maina zato kratko radi na novoj bazi, što provjerava `testovi/stara-aplikacija.sh` (i CI). Obrnuto (nova aplikacija na staroj bazi) javlja upozorenje „baza treba ažuriranje“, jer `SHEMA_TREBA` je veći od `verzija_sheme`.
- Shema ne čeka zaključavanje dulje od 10 sekundi (`set lock_timeout` na vrhu). Ako primjena padne zbog toga, pokreni je ponovno. Svaka primjena je zapisana u `privatno.primjene`.
- `testovi/baza.sh` nadograđuje i s maina i s najstarije sheme s oznakom verzije (f40d1f8) te uspoređuje strukturu s novom instalacijom (`testovi/baza/struktura.sql`).
- **Edge Functions** (`supabase/functions/clanovi`, `supabase/functions/obavijesti`) objavljuje CI nakon svake objave s main (posao „funkcije“ u `objava.yml`), s provjerom JWT-a iz `supabase/config.toml`. Treba tajnu `SUPABASE_ACCESS_TOKEN`; bez nje posao samo upozori, a funkcije se objavljuju ručno (`supabase functions deploy clanovi`).

## Sigurnost u kodu

- Sve što dolazi od korisnika ili iz baze ide u HTML kroz `esc()`. Bez iznimke.
- U `onclick` i ostalim `on…=` atributima vrijednost ide kroz `js()`: `onclick="otvori(${js(o.id)})"`. Nikad `'${esc(…)}'`, jer preglednik `&#39;` vrati u navodnik prije nego što pokrene kod.
- U `index.html` je Content-Security-Policy: skripte i stil samo s ove stranice, mreža samo prema Supabaseu. Nova vanjska adresa znači promjenu tog pravila, pa dobro razmisli treba li.
- U repozitorij nikad ne ide servisni (secret, service_role) ključ, ni podaci s pravog projekta. Cijeli popis tajni je u [SECURITY.md](SECURITY.md).

## Greške, prijedlozi i propusti

- Greške i prijedlozi idu u Issues, kroz predloške Greška i Prijedlog.
- Sigurnosni propust ne prijavljuje se javno, nego prema [SECURITY.md](SECURITY.md).

## Tekst u aplikaciji

- Prirodan hrvatski, kratke i jednostavne rečenice. Bez žargona i kratica koje član ne bi znao (npr. bez "PSA": piše se "sigurnosna oprema", "pregledi").
- Glagoli u prošlom vremenu slažu se sa spolom osobe: uzeo/uzela, vratio/vratila (`rod()` u kodu). Rečenica bez osobe izbjegava rod.
- Prva kartica je "Početna". Aplikacija se zove "Oružarstvo Zlatar Bistrica".
- Nazivi opreme su točni engleski nazivi proizvođača ("Petzl I'D S Descender"); sučelje je na hrvatskom, a pretraga radi i s hrvatskim riječima.
- Boje: zelena i zlatna (zlatna za pažnju), tamni način je osnovni.
