# Postavljanje

Jednokratni posao, otprilike sat vremena. Nazivi izbornika u Supabaseu i GitHubu povremeno se mijenjaju, pa ako nešto nije točno tamo gdje piše, potraži isti pojam u izborniku.

## 1. Supabase projekt

1. Na supabase.com napravi račun i novi projekt. Za regiju odaberi EU (Frankfurt).
2. Lozinku baze spremi u upravitelj lozinki. Aplikaciji ne treba.

## 2. Baza

1. U projektu otvori **SQL Editor**.
2. Zalijepi cijeli sadržaj datoteke `supabase/schema.sql` i pokreni (Run). Smije se pokrenuti i ponovno, ne briše podatke.
3. U istom editoru dodaj sebe kao prvog oružara, sa svojom adresom e-pošte:

```sql
insert into public.clanovi (email, ime, uloga)
values ('tvoja.adresa@primjer.hr', 'Ime Prezime', 'oruzar');
```

4. Sebi otvori račun za prijavu: **Authentication, Users, Add user**, ista adresa e-pošte, lozinka, i uključi "Auto Confirm User".
   Aplikacija sama ne otvara račune nepoznatim adresama, pa prvi oružar dobiva račun ovdje.

Ostale članove kasnije dodaješ u aplikaciji, na kartici Članovi. Tamo im postavljaš i početnu lozinku (za to treba funkcija `clanovi`, korak 10).

**Kad se aplikacija promijeni**, `schema.sql` treba ponovno pokrenuti. Ako je baza starija od aplikacije, oružar to vidi kao upozorenje na vrhu aplikacije.

## 3. Slanje e-pošte

Članovi se prijavljuju lozinkom koju im postavi oružar, pa slanje e-pošte nije nužno. Treba samo za prijavu poveznicom, bez lozinke.

- **Bez ikakvog postavljanja** Supabase šalje poruke samo na adrese članova tima tvoje Supabase organizacije i najviše 2 poruke na sat. To je dovoljno da ti probaš aplikaciju, ali ne i za članove stanice.
- **Za članove** treba vlastiti SMTP: **Authentication, Emails, SMTP Settings**, uključi "Enable Custom SMTP" i upiši podatke pružatelja (primjerice Resend, Brevo ili poštanski račun stanice). Nakon toga zadano ograničenje je 30 poruka na sat i može se povećati pod **Authentication, Rate Limits**.

Preporuka: u predloške poruka **Magic Link** i **Confirm signup** (Authentication, Emails) dodaj i kod, da se član može prijaviti i kad mu se poveznica otvori u krivom pregledniku:

```html
<p>Ili upiši ovaj kod u aplikaciju: <b>{{ .Token }}</b></p>
```

Na besplatnom planu predlošci se mogu uređivati tek kad je postavljen vlastiti SMTP.

## 4. Adresa aplikacije

Pod **Authentication, URL Configuration**:

- **Site URL**: adresa aplikacije, npr. `https://cvedrana.github.io/hgssoruzarstvo/`
- **Redirect URLs**: dodaj istu adresu.

Bez ovoga poveznica iz e-pošte ne vraća člana u aplikaciju.

## 5. config.js

Pod **Project Settings, API** (ili **API Keys**) nalaze se:

- **Project URL**, oblika `https://abcdefghijkl.supabase.co`
- **Publishable key** (`sb_publishable_...`), ili stariji **anon public** ključ

Upiši ih u `config.js`:

```js
window.ORUZARNA = {
  SUPABASE_URL: "https://abcdefghijkl.supabase.co",
  SUPABASE_KEY: "sb_publishable_..."
};
```

Ovaj ključ je javan po namjeni i smije biti u repozitoriju. **Nikad** ne upisuj "secret" ili "service_role" ključ: on zaobilazi sva prava pristupa.

## 6. GitHub Pages

1. **Settings, Pages**: Source **"GitHub Actions"**.
2. Svaki push na `main` pokreće testove (`.github/workflows/testovi.yml`), a tek kad prođu, stranicu objavljuje `.github/workflows/objava.yml`. Objavljuju se samo datoteke aplikacije, s oznakom verzije u adresama, pa preglednik ne miješa staru i novu verziju.
3. Na besplatnom GitHub računu Pages radi samo za javne repozitorije. U repozitoriju nema tajni ni podataka: podaci su u Supabaseu iza prijave.

## 7. Prva prijava

1. Otvori adresu aplikacije i prijavi se adresom i lozinkom iz koraka 2.
2. Vidiš praznu Početnu s uputom za unos. Dodaj članove, pa kreni s opremom.

## 8. Karta stanice

Karta se crta iz dvije stvari u bazi: tablice `mjesta` (regali, zidovi i ormari, svaki sa zonom i oblikom) i retka `tlocrt` u tablici `postavke` (zidovi, vrata, prozori). Bez njih aplikacija radi, samo bez karte. Kad se regali presele, mijenja se oblik mjesta u Table Editoru.

## 9. Obavijesti na mobitel

Obavijesti šalje Edge Function `obavijesti` (mapa `supabase/functions/obavijesti`). Ne trebaju domenu ni vanjsku uslugu.

1. Napravi par VAPID ključeva (P-256), npr. `openssl ecparam -name prime256v1 -genkey -noout`. Javni ključ (65 bajtova, base64url) upiši u `config.js` kao `VAPID_JAVNI`.
2. U Supabaseu, Edge Functions, Secrets dodaj `VAPID_JAVNI`, `VAPID_PRIVATNI` (32 bajta, base64url) i `OBAVIJESTI_TAJNA` (dugi nasumični niz).
3. Objavi funkciju `obavijesti` s isključenom provjerom JWT-a (`verify_jwt: false`). Funkcija odbija svaki poziv bez tajne. Kad je postavljena tajna `SUPABASE_ACCESS_TOKEN` (korak 13), funkcije objavljuje CI nakon svakog spajanja na `main`.
4. U SQL Editoru upiši adresu funkcije i istu tajnu (ne ide u repozitorij):
   `insert into privatno.tajne values ('obavijesti_url', 'https://<projekt>.supabase.co/functions/v1/obavijesti'), ('obavijesti_tajna', '<tajna>');`
5. Jutarnje podsjetnike pokreće `pg_cron` u 7:00 UTC, a ponovni pokušaj slanja svakih 5 minuta. Raspored se postavlja sam kad se pokrene `schema.sql`.

Ako push servis privremeno ne odgovori, obavijest se vraća u red i šalje ponovno (za 2, 4, 8 i 16 minuta, najviše 5 pokušaja).

## 10. Članovi i lozinke

Oružar dodaje članove i postavlja im lozinku preko Edge Functiona `clanovi` (mapa `supabase/functions/clanovi`). Ona otvara račun za prijavu preko Supabaseovog Admin API-ja, pa aplikacija nikad ne piše izravno u tablice `auth`.

1. Objavi funkciju `clanovi` **s uključenom** provjerom JWT-a (zadano): `supabase functions deploy clanovi`, ili je objavljuje CI (korak 13).
2. Tajne ne treba upisivati: adresu projekta i servisni ključ Supabase daje funkciji sam.

Novi član uvijek dobiva račun za prijavu, i bez lozinke, pa se može prijaviti i poveznicom iz e-pošte kad je SMTP postavljen (korak 3).

Član obavijesti uključuje u izborniku Više, Obavijesti na mobitel. Na iPhoneu aplikaciju prvo treba dodati na početni zaslon (Dijeli, Dodaj na početni zaslon) i otvoriti je odande.

## 11. Vlastita domena

Adresa aplikacije je i u QR kodu na naljepnicama, pa je dobro prijeći na vlastitu domenu (npr. `zaduzi.se` ili `zaduzi.hr`) prije većeg ispisa. Kartica Naljepnice pokazuje adresu koja ide u QR. Već ispisane naljepnice i nakon prelaska rade: GitHub Pages s adrese `cvedrana.github.io/hgssoruzarstvo/` preusmjerava na vlastitu domenu, dok god je repozitorij objavljen na GitHub Pagesu.

1. Kupi domenu kod registrara koji prodaje tu vrstu domene (`.se` ili `.hr`).
2. U DNS-u domene, kod registrara, upiši zapise za GitHub Pages:
   - za glavnu adresu (npr. `zaduzi.se`) četiri A zapisa: `185.199.108.153`, `185.199.109.153`, `185.199.110.153` i `185.199.111.153`, a po želji i AAAA zapise `2606:50c0:8000::153`, `2606:50c0:8001::153`, `2606:50c0:8002::153` i `2606:50c0:8003::153`;
   - za `www` (npr. `www.zaduzi.se`) CNAME na `cvedrana.github.io`.
3. Na GitHubu, pod **Settings, Pages, Custom domain**, upiši domenu i spremi. Kad provjera DNS-a prođe, uključi **Enforce HTTPS**. Stranicu objavljuju GitHub Actions, pa datoteka `CNAME` u repozitoriju nije potrebna.
4. U Supabaseu, pod **Authentication, URL Configuration**, postavi **Site URL** na novu adresu i dodaj je u **Redirect URLs**. Staru adresu ostavi dok svi ne prijeđu.
5. Članovi se na novoj adresi jednom ponovno prijave. Obavijesti treba ponovno uključiti, a prečac na početnom zaslonu ponovno dodati, jer ih preglednik veže uz adresu.

## 12. Tablet u stanici i blagajna

- **Tablet:** admin na kartici Članovi doda račun s ulogom „Tablet u stanici“ i prijavi se njime na tabletu. Svaki član na svom mobitelu postavi PIN (Više, PIN za tablet u stanici). Na tabletu član odabere sebe i upiše PIN; rad mu završava kad dodirne Gotovo, kad tablet miruje ili najkasnije nakon 30 minuta. Pet pogrešnih PIN-ova zaključa PIN na 15 minuta, a deset dok član ne postavi novi.
- **Blagajna i dežurstva:** vodi ih admin, a admin može na kartici Članovi dati pravo na blagajnu i drugom članu, kad je on već postavio svoju lozinku (PIN za tablet tada postavlja iznova). Na tabletu nema blagajne ni dežurstava. Prvi upis je početno stanje gotovine.

## 13. Noćna kopija, nadzor i objava funkcija

- **Kopija:** privatni repozitorij s kopijama (radni tok „Kopija baze“, upute u njegovom README-u) svake noći pokrene `supabase/kopija.sh` ulogom `kopija` i spremi kopiju **šifriranu** javnim ključem age. Privatni ključ čuva admin u upravitelju lozinki; bez njega se kopija ne može vratiti (`KOPIJA_KLJUC=… supabase/obnova.sh …`).
- **Nadzor:** radni tok „Nadzor“ u ovom repozitoriju svaki dan provjeri stranicu, bazu, verzije, funkcije i svježinu kopije; kad padne, GitHub javi e-poštom. Baza svako jutro sama provjeri je li kopija novija od 36 sati i javi adminu na mobitel. Isti promet drži besplatni projekt budnim.
- **Objava Edge Functions:** u GitHubu, Settings, Secrets and variables, Actions dodaj tajnu `SUPABASE_ACCESS_TOKEN` (Supabase, Account, Access Tokens; poseban ključ samo za ovo). Posao „funkcije“ u radnom toku Objava tada nakon svakog spajanja objavi `clanovi` i `obavijesti`.

## Na što paziti

- **Pauziranje:** besplatni Supabase projekt se pauzira nakon tjedan dana bez aktivnosti. Dnevni nadzor (korak 13) ga svaki dan probudi zahtjevom. Ako se ipak pauzira, podaci ostaju, a projekt se ponovno pokreće iz nadzorne ploče.
- **Sigurnosne kopije:** besplatni plan Supabasea nema automatske kopije. Noćnu kopiju baze radi zaseban privatni repozitorij s kopijama: GitHub Actions svake noći pokrene `supabase/kopija.sh` ulogom koja u bazi smije samo čitati. Kopija se vraća u novi Supabase projekt sa `supabase/obnova.sh`, a testovi to provjeravaju na svakom pull requestu.
  - Nije u kopiji: datoteke iz Storagea (fotografije zadužnica i proizvoda, računi, dokumenti), tajne (`privatno.tajne` i tajne Edge Functiona), PIN-ovi za tablet, privremeni zapisi (radnje, nadzor, primjene sheme) i postavke prijave u Supabaseu (SMTP, Site URL). Nakon obnove ponovi korake 3 do 6, 9 i 10 (e-pošta, adresa, `config.js`, Pages, obavijesti, funkcija `clanovi`). Članovi na tabletu postavljaju PIN iznova.
  - Preuzetu kopiju drži **izvan** mape ovog repozitorija (on je javan, a kopija ima osobne podatke); `supabase/obnova.sh` kopiju iz mape repozitorija odbija. Treba `psql` 17.6, 16.10 ili 15.14 ili noviji i repozitorij s cijelom poviješću: kopiju iz starije verzije skripta prvo učita u shemu te verzije, pa je nadogradi.
  - Za obavijesti upiši iste VAPID ključeve kao prije (čuvaj ih i izvan Supabasea). S novima svaki član mora ponovno uključiti obavijesti.
  - Da se noćna kopija nastavi, u novom projektu otvori ulogu `kopija` (upute su u README-u repozitorija s kopijama), **ponovno pokreni `supabase/schema.sql`** (uloga tada dobiva pravo da upiše kad je kopija napravljena, korak 66) i zamijeni tajnu `KOPIJA_DB_URL`.
- **Promjena adrese aplikacije:** treba promijeniti Site URL (korak 4) i ponovno ispisati naljepnice, jer je adresa dio QR koda.
- **Novi oružar ili admin:** na kartici Članovi članu promijeni ulogu. Ulogu admina daje samo admin, a ulogu drugog oružara mijenja samo admin. Uvijek mora ostati barem jedan s punim pravima.
- **Prvi admin:** dok ga nema, postavi ga u SQL Editoru. U bazi se ta uloga zove `procelnik`: `update public.clanovi set uloga = 'procelnik' where email = 'adresa@primjer.hr';`

## Kad nešto ne radi

| Što se vidi | Uzrok |
|---|---|
| "Aplikacija još nije povezana s bazom" | `config.js` je prazan ili nije učitan na Pages. |
| "Na ovu adresu još ne možemo slati poruke" | Nema vlastitog SMTP-a (korak 3). Član se prijavljuje lozinkom koju mu postavi oružar. |
| "Previše poruka u kratkom vremenu" | Dosegnuto ograničenje slanja (korak 3). |
| Poveznica iz poruke otvara krivu stranicu | Site URL ili Redirect URLs (korak 4). |
| "Ova adresa e-pošte nije na popisu članova" | Član nije dodan, isključen je, ili se prijavljuje drugom adresom. |
| "permission denied" pri učitavanju | `schema.sql` nije pokrenut do kraja. Pokreni ga ponovno. |
| "Baza je starija od aplikacije" | Aplikacija je novija od baze. Ponovno pokreni `schema.sql`. |
| Spremanje člana s lozinkom ne radi | Funkcija `clanovi` nije objavljena (korak 10). |
| Na vrhu piše "Nema veze" | Uređaj nema signala. Prikazani su zadnji učitani podaci; izmjene pričekaju vezu. |
| Obavijesti ne stižu | U tablici `obavijesti_red` stupac `greska` kaže što je push servis odgovorio. Na iPhoneu aplikacija mora biti otvorena s početnog zaslona. |
