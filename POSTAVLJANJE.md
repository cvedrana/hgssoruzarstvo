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

Ostale članove kasnije dodaješ u aplikaciji, na kartici Članovi.

## 3. Slanje e-pošte

Prijava ide poveznicom na e-poštu, pa Supabase mora moći slati poruke.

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

1. Otvori adresu aplikacije i upiši svoju adresu e-pošte.
2. Otvori poveznicu iz poruke na istom uređaju (ili upiši kod).
3. Vidiš praznu ploču s uputom za unos. Dodaj članove, pa kreni s opremom.

## Na što paziti

- **Pauziranje:** besplatni Supabase projekt se pauzira nakon tjedan dana bez aktivnosti. Podaci ostaju, a projekt se ponovno pokreće iz nadzorne ploče. Ako se aplikacija koristi svaki tjedan, do toga ne dolazi. Plaćeni plan se ne pauzira.
- **Sigurnosne kopije:** besplatni plan nema automatske kopije. Povremeno napravi "Izvoz (CSV)" na kartici Oprema.
- **Promjena adrese aplikacije:** treba promijeniti Site URL (korak 4) i ponovno ispisati naljepnice, jer je adresa dio QR koda.
- **Novi oružar:** na kartici Članovi članu promijeni ulogu u "Oružar". Uvijek mora ostati barem jedan.

## Kad nešto ne radi

| Što se vidi | Uzrok |
|---|---|
| "Aplikacija još nije povezana s bazom" | `config.js` je prazan ili nije učitan na Pages. |
| "Slanje e-pošte još nije postavljeno za ovu adresu" | Nema vlastitog SMTP-a, a adresa nije u Supabase timu (korak 3). |
| "Previše poruka u kratkom vremenu" | Dosegnuto ograničenje slanja (korak 3). |
| Poveznica iz poruke otvara krivu stranicu | Site URL ili Redirect URLs (korak 4). |
| "Ova adresa e-pošte nije na popisu članova" | Član nije dodan, isključen je, ili se prijavljuje drugom adresom. |
| "permission denied" pri učitavanju | `schema.sql` nije pokrenut do kraja. Pokreni ga ponovno. |
