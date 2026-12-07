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

Ostale članove kasnije dodaješ u aplikaciji, na kartici Članovi. Tamo im postavljaš i početnu lozinku.

Sebi lozinku postavljaš isto tako: prvi put se prijavi poveznicom iz e-pošte (korak 3), pa u izborniku odaberi "Promijeni lozinku".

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

1. U repozitorij stavi `index.html`, `config.js` i ostale datoteke.
2. **Settings, Pages**: Source "Deploy from a branch", grana `main`, mapa `/ (root)`.
3. Na besplatnom GitHub računu Pages radi samo za javne repozitorije. U repozitoriju nema tajni ni podataka: podaci su u Supabaseu iza prijave.

## 7. Prva prijava

1. Otvori adresu aplikacije, upiši svoju adresu e-pošte i odaberi "Prijava bez lozinke, poveznicom na e-poštu".
2. Otvori poveznicu iz poruke na istom uređaju (ili upiši kod).
3. U izborniku postavi svoju lozinku.
4. Vidiš praznu ploču s uputom za unos. Dodaj članove, pa kreni s opremom.

## 8. Karta stanice

Karta se crta iz dvije stvari u bazi: tablice `mjesta` (regali, zidovi i ormari, svaki sa zonom i oblikom) i retka `tlocrt` u tablici `postavke` (zidovi, vrata, prozori). Bez njih aplikacija radi, samo bez karte. Kad se regali presele, mijenja se oblik mjesta u Table Editoru.

## 9. Obavijesti na mobitel

Obavijesti šalje Edge Function `obavijesti` (mapa `supabase/functions/obavijesti`). Ne trebaju domenu ni vanjsku uslugu.

1. Napravi par VAPID ključeva (P-256), npr. `openssl ecparam -name prime256v1 -genkey -noout`. Javni ključ (65 bajtova, base64url) upiši u `config.js` kao `VAPID_JAVNI`.
2. U Supabaseu, Edge Functions, Secrets dodaj `VAPID_JAVNI`, `VAPID_PRIVATNI` (32 bajta, base64url) i `OBAVIJESTI_TAJNA` (dugi nasumični niz).
3. Objavi funkciju `obavijesti` s isključenom provjerom JWT-a (`verify_jwt: false`). Funkcija odbija svaki poziv bez tajne.
4. U SQL Editoru upiši adresu funkcije i istu tajnu (ne ide u repozitorij):
   `insert into privatno.tajne values ('obavijesti_url', 'https://<projekt>.supabase.co/functions/v1/obavijesti'), ('obavijesti_tajna', '<tajna>');`
5. Jutarnje podsjetnike pokreće `pg_cron` u 7:00 UTC. Raspored se postavlja sam kad se pokrene `schema.sql`.

Član obavijesti uključuje u izborniku Više, Obavijesti na mobitel. Na iPhoneu aplikaciju prvo treba dodati na početni zaslon (Dijeli, Dodaj na početni zaslon) i otvoriti je odande.

## Na što paziti

- **Pauziranje:** besplatni Supabase projekt se pauzira nakon tjedan dana bez aktivnosti. Podaci ostaju, a projekt se ponovno pokreće iz nadzorne ploče. Ako se aplikacija koristi svaki tjedan, do toga ne dolazi. Plaćeni plan se ne pauzira.
- **Sigurnosne kopije:** besplatni plan nema automatske kopije. Povremeno napravi "Izvoz (CSV)" na kartici Oprema.
- **Promjena adrese aplikacije:** treba promijeniti Site URL (korak 4) i ponovno ispisati naljepnice, jer je adresa dio QR koda.
- **Novi oružar ili pročelnik:** na kartici Članovi članu promijeni ulogu. Uvijek mora ostati barem jedan s punim pravima.

## Kad nešto ne radi

| Što se vidi | Uzrok |
|---|---|
| "Aplikacija još nije povezana s bazom" | `config.js` je prazan ili nije učitan na Pages. |
| "Na ovu adresu još ne možemo slati poruke" | Nema vlastitog SMTP-a (korak 3). Član se prijavljuje lozinkom koju mu postavi oružar. |
| "Previše poruka u kratkom vremenu" | Dosegnuto ograničenje slanja (korak 3). |
| Poveznica iz poruke otvara krivu stranicu | Site URL ili Redirect URLs (korak 4). |
| "Ova adresa e-pošte nije na popisu članova" | Član nije dodan, isključen je, ili se prijavljuje drugom adresom. |
| "permission denied" pri učitavanju | `schema.sql` nije pokrenut do kraja. Pokreni ga ponovno. |
| Obavijesti ne stižu | U tablici `obavijesti_red` stupac `greska` kaže što je push servis odgovorio. Na iPhoneu aplikacija mora biti otvorena s početnog zaslona. |
