# Sigurnost

Ovdje piše kako prijaviti sigurnosni propust u aplikaciji Oružarstvo Zlatar Bistrica i što se zatim događa. Aplikacija vodi opremu i zadužnice HGSS stanice Zlatar Bistrica. U njenoj bazi su osobni podaci članova: imena, adrese e-pošte, veličine odjeće i fotografije uz zadužnice.

[English version below.](#english)

## Kako prijaviti propust

Propust prijavi privatno, preko GitHuba: **[Security, Report a vulnerability](https://github.com/cvedrana/hgssoruzarstvo/security/advisories/new)**. Takvu prijavu vide samo održavatelji repozitorija.

Sigurnosni propust nemoj prijavljivati kao javni issue, u pull requestu ni u komentaru.

U prijavu napiši:

- što je problem i gdje je: stranica, datoteka, funkcija u bazi ili Edge Function
- korake kojima se problem može ponoviti
- s kojom ulogom: član, oružar, admin ili bez prijave
- što napadač time može vidjeti, promijeniti ili obrisati
- jesi li pritom vidio tuđe podatke
- prijedlog ispravka, ako ga imaš

Prijava može biti na hrvatskom ili engleskom.

## Što slijedi nakon prijave

Aplikaciju održavaju volonteri stanice. Sigurnosni propust ipak ide prije svih ostalih poslova.

1. Primitak prijave potvrđujemo u roku od 3 dana.
2. U roku od 7 dana javljamo je li propust potvrđen i koliko je ozbiljan.
3. Ispravak radimo u privatnoj kopiji repozitorija (GitHub security advisory). Uz ispravak ide test koji bez ispravka pada.
4. Ispravak se objavljuje kao i svaka druga izmjena: pull request prema `main`, testovi, pa automatska objava na GitHub Pages. Ako ispravak mijenja bazu, `supabase/schema.sql` se ponovno pokreće na Supabaseu.
5. Kad je propust ispravljen, objavljujemo sigurnosnu obavijest. Ako želiš, u njoj te navodimo kao osobu koja je propust pronašla.

Molimo te da propust ne objavljuješ dok nije ispravljen. Datum objave dogovorit ćemo zajedno.

## Podržana verzija

Aplikacija nema numerirana izdanja. Svaka izmjena koja prođe testove odmah se objavljuje na adresi https://cvedrana.github.io/hgssoruzarstvo/.

| Verzija | Sigurnosni ispravci |
| --- | --- |
| Grana `main`, objavljena aplikacija | da |
| Starije verzije, kopije i forkovi | ne |

Baza treba imati shemu iz iste verzije (`supabase/schema.sql`). Kad je baza starija od aplikacije, oružar u aplikaciji vidi upozorenje.

## Što je propust

Na primjer:

- član vidi ili mijenja ono što smiju samo oružar i admin: nabavu, članove, dnevnik ili tuđu povijest zaduženja
- član sam sebi odobri zadužnicu, upiše povrat ili promijeni ulogu
- netko zaobiđe pravilo koje provodi baza, npr. izda opremu iz Zone 0 ili sigurnosnu opremu bez valjanog pregleda, ili odobri nabavu umjesto admina
- netko vidi tuđe fotografije uz zadužnice
- netko tko nije na popisu članova vidi bilo kakve podatke
- netko preuzme tuđi račun
- tekst iz baze ili iz uvezene tablice pokrene kod u pregledniku (XSS)
- netko šalje obavijesti na mobitel u tuđe ime ili zloupotrijebi Edge Function
- tajni ključ ili osobni podatak nađe se u repozitoriju ili u njegovoj povijesti
- netko preko GitHub Actions objavi izmijenjenu stranicu

## Što nije propust

- Adresa Supabase projekta, javni ključ (`sb_publishable_…`) i javni VAPID ključ u `config.js`. Javni su namjerno. Podatke štite pravila u bazi, a ne skriveni ključ.
- Cijena i vrijednost opreme koje član može pročitati iz baze. To znamo: sučelje ih članu ne pokazuje, ali ih baza zasad ne skriva.
- Propusti u samom Supabaseu, GitHubu ili pregledniku. Njih prijavi tim tvrtkama. Nama ih prijavi ako ih omogućuje naša postavka.
- Zaglavlja koja GitHub Pages ne dopušta postaviti, npr. `X-Frame-Options`.
- Preopterećenje i rušenje usluge, velik broj zahtjeva i neželjena pošta.
- Društveni inženjering, fizički pristup stanici te ukraden ili otključan mobitel člana.

## Pravila za testiranje

- **Ne testiraj na objavljenoj aplikaciji ni na njenoj bazi.** U njoj su podaci stvarnih članova stanice.
- Napravi vlastiti Supabase projekt prema [POSTAVLJANJE.md](POSTAVLJANJE.md) ili pokreni lokalne testove prema [CONTRIBUTING.md](CONTRIBUTING.md). Lokalni testovi ne trebaju ni Supabase ni internet, a imaju probne račune za sve uloge.
- Ako ipak naiđeš na tuđe podatke, stani. Ne spremaj ih i ne dijeli ih, a u prijavi napiši što si vidio.
- Ne pokreći automatsko skeniranje objavljene aplikacije.

Ako se držiš ovih pravila, tvoje istraživanje smatramo pomoći stanici. Hvala ti.

## Kako je aplikacija zaštićena

Kratak pregled, da se lakše procijeni je li nešto propust:

- **Stranica je statična.** GitHub Pages poslužuje samo HTML, CSS i JavaScript. Aplikacija nema vlastiti poslužitelj ni vanjske biblioteke.
- **Pravila provodi baza.** Svaka tablica ima RLS. Prava su dodijeljena izrijekom, a Supabaseova zadana prava su oduzeta. Radnje koje mijenjaju više stvari (odobravanje, povrat, pregled, unos) su funkcije u bazi koje prvo provjere tko ih poziva.
- **Podatke vidi samo aktivni član s popisa članova.** Isključen član odmah gubi pristup. Uloge su član, oružar i admin.
- **Članove i račune za prijavu dodaje oružar**, kroz Edge Function `clanovi`. Funkcija prvo provjeri je li pozivatelj oružar. Član kroz nju mijenja samo svoju lozinku, i to svojom prijavom.
- **Početna lozinka.** Kad lozinku postavi oružar, član je pri prvoj prijavi mora zamijeniti svojom, drukčijom od početne. Aplikacija mu dotad ne pokazuje ništa drugo. Početna lozinka vrijedi dok je ne zamijeni. Oznaku da je lozinka još početna briše samo baza, nakon stvarne promjene lozinke. Svoju lozinku svatko mijenja svojom prijavom, a ne kroz Admin API.
- **Tablet u stanici:** račun „Stanica“ sam ne mijenja ništa. Član se na njemu prijavi PIN-om (5 pogrešnih zaključa PIN na 15 minuta, 10 dok član ne postavi novi) i radi sa svojim pravima najviše 30 minuta, što provjerava i baza; blagajna, odluka o nabavi i promjena lozinke ili PIN-a na tabletu nisu moguće.
- **Blagajna** je samo za admina i člana s pravom na blagajnu, na njegovom uređaju. Upisi se ne mijenjaju ni ne brišu (okidač u bazi); pogreška se ispravlja stornom. Računi su u privatnom spremištu koje vide samo oni koji vode blagajnu.
- **Noćna kopija** je šifrirana (age); privatni ključ nije na GitHubu.
- **Fotografije uz zadužnice** su u privatnoj mapi u Supabase Storageu. Vide ih samo član koji ih je priložio te oružar i admin. Slika se otvara poveznicom koja vrijedi jedan sat.
- **Obavijesti na mobitel** šalje Edge Function `obavijesti`. Poziva je samo baza, s tajnom koja nije u repozitoriju. Privatni VAPID ključ je samo u tajnama te funkcije.
- **Content-Security-Policy** u `index.html` dopušta skripte i stil samo s ove stranice, a mrežne pozive samo prema Supabaseu.
- **Tekst iz baze** ulazi u HTML samo kroz funkciju `esc()`.
- **GitHub:** grana `main` je zaštićena, testovi se pokreću na svakom pull requestu, a stranica se objavljuje tek kad prođu. Uključeni su CodeQL, Dependabot i traženje tajni u kodu.

## Tko što vidi i koliko se čuva

- **Član** vidi opće stanje opreme, svoja zaduženja i zadužnice te tko trenutno ima koji komad (ime i rok). Tuđe adrese e-pošte, tuđa zaduženja u povijesti i dnevnik ne vidi.
- **Tablet u stanici** vidi opće stanje i tko ima što. Član na tabletu radi sa svojim pravima, bez blagajne, najviše 30 minuta.
- **Oružar** vidi sve članove (i adrese), sva zaduženja i dnevnik. Unose blagajne i dežurstava u dnevniku vidi samo onaj tko vodi blagajnu.
- **Bez prijave** vidi se samo verzija baze i koliko je stara noćna kopija (`zdravlje`, za dnevnu provjeru).
- **Čuvanje** (potvrdila vlasnica 14. 12. 2026.):
  - fotografije uz zadužnice brišu se 6 mjeseci nakon što je zadužnica zatvorena;
  - dnevnik izmjena briše se nakon 2 godine, a prijašnje vrijednosti u njemu nakon godine dana;
  - poslane obavijesti brišu se nakon 30 dana, neposlane nakon 7;
  - blagajna, računi, dokumenti uz preglede i servise te povijest opreme ne brišu se.
- U dnevnik ulaze i promjene PIN-a za tablet (postavljen, promijenjen, maknut, zaključan), bez samog PIN-a.

## Tajne

U repozitorij nikad ne idu:

- tajni ključ Supabasea (`sb_secret_…` ili stari `service_role`)
- lozinka baze
- osobni token za Supabase (`sbp_…`)
- privatni VAPID ključ i tajna funkcije `obavijesti`
- stvarni podaci iz baze, tlocrt i fotografije stanice

Lokalni alati i podaci drže se u mapi `supabase/lokalno/`, koju Git ne prati.

## Za održavatelje: kad nešto procuri

- **Ugrožen račun ili izgubljen mobitel:** na kartici Članovi uredi člana pa ga isključi ili mu promijeni lozinku. Isključen član odmah gubi pristup.
- **Procurio tajni ključ Supabasea:** u Supabaseu, Project Settings, API Keys, napravi novi ključ i povuci stari.
- **Procurio privatni VAPID ključ:** napravi novi par ključeva prema [POSTAVLJANJE.md](POSTAVLJANJE.md), korak 9. Članovi zatim ponovno uključe obavijesti.
- **Procurila tajna funkcije `obavijesti`:** upiši novu u tajne funkcije i u tablicu `privatno.tajne`.
- **Procurio osobni token za Supabase:** obriši ga na supabase.com, Account, Access Tokens.
- **Tajna u commitu:** prvo je zamijeni. Brisanje iz povijesti ne pomaže, jer je javni repozitorij možda već netko kopirao.
- **Što se mijenjalo:** kartica Članovi, gumb Prikaži dnevnik. Dnevnik bilježi svaki unos, izmjenu i brisanje, s imenom i vremenom, a uz izmjenu i staro stanje. Može se filtrirati i preuzeti za Excel.
- **Procurili osobni podaci članova:** odmah javi pročelniku stanice. Ako to može ugroziti članove, povreda se u roku od 72 sata prijavljuje Agenciji za zaštitu osobnih podataka (AZOP).

## English

This is the security policy of Oružarstvo Zlatar Bistrica, the equipment-store app of the Croatian Mountain Rescue Service (HGSS) station Zlatar Bistrica. Its database holds personal data of the station's members.

- **Report privately** through GitHub: [Security, Report a vulnerability](https://github.com/cvedrana/hgssoruzarstvo/security/advisories/new). Please do not open a public issue for a security problem.
- **Supported version:** only the `main` branch, which is the live app at https://cvedrana.github.io/hgssoruzarstvo/.
- **Do not test against the live app or its database.** Use your own Supabase project (POSTAVLJANJE.md) or the offline test setup (CONTRIBUTING.md).
- We confirm a report within 3 days and send an assessment within 7 days. Please keep the problem private until it is fixed; we will agree on a disclosure date together.
- The Supabase URL, the publishable key and the public VAPID key in `config.js` are public by design. Access is enforced by row-level security and database functions in `supabase/schema.sql`.
- Reports in English or Croatian are welcome.
