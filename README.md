# Oružarstvo Zlatar Bistrica

[![Testovi](https://github.com/cvedrana/hgssoruzarstvo/actions/workflows/testovi.yml/badge.svg?branch=main)](https://github.com/cvedrana/hgssoruzarstvo/actions/workflows/testovi.yml)

Aplikacija za oružarstvo HGSS stanice Zlatar Bistrica. Vodi opremu komad po komad, zadužnice, preglede sigurnosne opreme, komplete za akciju, robu, nabavu, potrošni materijal i rokove. Ima kartu stanice, naljepnice s QR kodom i obavijesti na mobitel.

**Priručnik za korisnike** (PDF sa snimkama zaslona): [cijeli](docs/prirucnik/Prirucnik-Oruzarstvo.pdf) i [samo za članove](docs/prirucnik/Prirucnik-za-clanove.pdf).

**Aplikacija:** https://cvedrana.github.io/hgssoruzarstvo/ (prijava samo za članove stanice)

[Postavljanje](POSTAVLJANJE.md) · [Kako raditi na kodu](CONTRIBUTING.md) · [Promjene](CHANGELOG.md) · [Sigurnost](SECURITY.md)

> **English.** Equipment-store app of the Croatian Mountain Rescue Service (HGSS) station Zlatar Bistrica: equipment tracked piece by piece, loans, safety-gear inspections, kits, clothing by size, procurement, a station map, QR labels and push notifications. A static site on GitHub Pages backed by Supabase (Postgres with row-level security, Auth, Storage, Edge Functions), with no build step and no runtime dependencies. The app and its documentation are in Croatian.

## Što aplikacija radi

- **Oprema** komad po komad, s oznakom `ZB-KKK-NNN`. Vidi se po kategoriji, zoni, mjestu na karti i vrsti spašavanja. Pretraga radi i s hrvatskim riječima.
- **Zadužnice.** Član složi popis i pošalje ga, a oružar ga odobri. Uz zadužnicu idu fotografije. Kad oružar nije na stanici, član može sam javiti povrat. Za opremu koja kasni stiže podsjetnik.
- **Sigurnosna oprema** s datumom proizvodnje, godišnjim pregledom i rokom rashoda. Bez valjanog pregleda ne izdaje se.
- **Servis s rokom** za opremu kojoj ga proizvođač propisuje, npr. sprave, nosila i AED. Kad rok prođe, oprema se ne izdaje, a Početna to javlja.
- **Kompleti i Zona 0.** Sadržaj kompleta seli se s kompletom. Početna pokazuje je li oprema za akciju spremna.
- **Roba:** odjeća i obuća po kroju i veličini, zahtjevi članova, izdavanje i skladište po policama.
- **Nabava:** oružar šalje zahtjev, admin ga odobrava, a kad oprema stigne, upisuje se u inventar.
- **Potrošni materijal i rokovi**, npr. lijekovi i baterije.
- **Karta stanice** u mjerilu, **naljepnice s QR kodom** za opremu i police, skeniranje.
- **Obavijesti na mobitel**, rad bez signala i ikona na početnom zaslonu.
- **Tamni izgled**, a za jako sunce svijetli, s jačim kontrastom. Bira se u izborniku.
- **Vrijednost opreme i dnevnik** svih promjena, za oružara i admina. Inventar, vrijednost i dnevnik izvoze se u Excel (.xlsx), s pravim datumima i iznosima. Uz svaki komad dobavljač, broj računa i narudžbe i otpis kroz zadani broj godina, a otpis se računa za bilo koje razdoblje.
- **Izvještaji za ispis i PDF:** zaduženja u razdoblju, inventar i vrijednost opreme (s rashodovanim u razdoblju), na A4.
- **Blagajna:** gotovina stanice, uplate i troškovi s fotografijom računa, predujmovi članovima s obračunom, popis gotovine, pregled po mjesecima. Ništa se ne briše: pogrešan upis poništava se stornom. Vode je admin i član kojemu admin da pravo.
- **Dežurstva:** popis dežurstava s troškom i plaćanjem, izvoz i ispis.
- **Tablet u stanici:** zajednički tablet na kojem član odabere sebe i upiše PIN, pa radi sa svojim pravima najviše 30 minuta (bez blagajne). Ploča pokazuje spremnost Zone 0 i tko što ima vani.
- **Uz opremu:** fotografija proizvoda (jedna za sve komade istog modela), dokument uz pregled i servis (zapisnik, certifikat), provjera kompleta komad po komad i upozorenje članu kojemu ističe pregled osobne opreme.
- **Noćna kopija i nadzor:** baza se svake noći kopira šifrirano u privatni repozitorij, a dnevna provjera javlja kad stranica, baza ili kopija stanu.

## Tko što smije

| | Oružar i admin | Član |
|---|---|---|
| Pregled opreme i karte stanice | da | da |
| Pregledi, potrošno, nabava i rokovi | da | ne |
| Tko trenutno ima koji komad (ime i rok) | da | da |
| Svoja zaduženja i zahtjevi | da | da |
| Zadužnica | izdaje izravno | šalje je, vrijedi kad je oružar odobri |
| Prijava događaja (komad ide u karantenu) | da | da |
| Unos, uređivanje i uvoz opreme | da | ne |
| Odobravanje, povrat, pregled, rashod | da | ne |
| Tuđa povijest zaduženja, vrijednost opreme, članovi, dnevnik | da | ne |
| Zahtjev za nabavu opreme | oružar šalje, admin odobrava | ne |
| Blagajna i dežurstva | admin; oružar samo uz pravo koje mu da admin | samo uz to pravo |

Admin ima ista prava kao oružar, a uz to odobrava zahtjeve za nabavu. Tablet u stanici sam ne mijenja ništa: član na njemu odabere sebe i upiše PIN, pa radi sa svojim pravima, ali bez blagajne i odluke o nabavi. Tko nije na popisu članova, ne vidi ništa, čak i ako se prijavi. Ta prava provodi baza (`supabase/schema.sql`), ne samo sučelje. Iznimka su cijena i vrijednost opreme: sučelje ih članu ne pokazuje, ali ih baza zasad ne skriva.

## Glavni pojmovi

- **Zadužnica.** Više komada u jednom zahtjevu. Član je složi plusom na popisu opreme i pošalje, a oružar je odobri cijelu ili iz nje makne pojedini komad. Na kartici Zadužnice sve je složeno po članu: što je kod koga i do kada.
- **Trajno zaduženje.** Osobna oprema (odjeća, radio stanica) koju član nosi stalno. Nema rok povrata.
- **Sigurnosna oprema.** Užad, pojasevi, karabineri, sprave, trake i kacige. Za nju se prati datum proizvodnje, godišnji pregled i rok rashoda. Bez važećeg pregleda ne može se izdati.
- **Komplet.** Torba ili akija sa svojim sadržajem. Sadržaj živi tamo gdje i komplet, a zadužuje se samo cijeli komplet.
- **Zona i mjesto.** Zona kaže kamo oprema pripada. Mjesto je regal, zid ili ormar na karti stanice. Polica, kuka ili ladica upisuje se uz komad.
- **Zona 0.** Oprema za akciju. Ne posuđuje se, a Početna oružara pokazuje je li spremna: sve na mjestu, pregledano i u roku.
- **Vrsta spašavanja.** Tehničko, prva pomoć, transport, speleo, voda, zima i druge. Kategorija daje zadanu vrstu, a komad je može promijeniti. Oprema se po njoj prikazuje u pločicama.
- **Roba.** Odjeća i obuća koju član dobiva trajno. Vodi se po veličini i količini, bez naljepnice na svakom komadu. Član ima upisane veličine i šalje zahtjeve, oružar izdaje i vodi skladište.
- **Zahtjev za nabavu.** Oružar šalje zahtjev za opremu koju treba kupiti, admin ga odobrava ili odbija s obrazloženjem. Odobreno se naruči, a kad stigne, upisuje se u inventar s već upisanim podacima. Odobren zahtjev se više ne mijenja.
- **Preslagivanje.** Prijedlog za razgovor u stanici: karta danas i prijedlog, fotografije regala i koraci redom. Oružar označava napravljene korake. Poveznica `#t=preslagivanje` otvara karticu nakon prijave.

## Pravila koja provodi baza

- Zona označena kao neposudiva (Zona 0) ne može se ni tražiti ni izdati.
- Sigurnosna oprema bez važećeg pregleda, bez datuma proizvodnje ili s isteklim rokom uporabe ne može se izdati. Isto vrijedi za komplet koji takav komad sadrži.
- Rok rashoda teče od datuma proizvodnje. Godišnji pregled vrijedi 12 mjeseci.
- Oprema kojoj je istekao rok servisa ne može se izdati, ni kao dio kompleta.
- Jedan komad može biti izdan samo jednoj osobi. Kad se izda, ostali zahtjevi za njega sami se odbijaju.
- Komad koji je dio kompleta ne zadužuje se zasebno. Kad se komplet preseli, sadržaj ide s njim.
- Povrat zaprima oružar. Član ga ne može sam upisati.
- Prijava događaja odmah stavlja opremu u karantenu i zatvara zaduženje. Sigurnosna oprema iz karantene ili s pregleda vraća se u uporabu samo ispravnim pregledom koji nije stariji od izlaska iz uporabe, prijave ni servisa; sa servisa se vraća upisom servisa pa pregledom. Komplet iz karantene vraća se tek kad je pregledana sigurnosna oprema u njemu, a iz rashodovanog kompleta ona ide u karantenu. Rashod je konačan.
- Oprema se nikad ne briše, nego rashoduje, pa se oznaka (`ZB-KKK-NNN`) ne koristi dvaput.
- Uvijek mora postojati barem jedan aktivan oružar ili admin.
- Ulogu admina daje i oduzima samo admin. Račun admina mijenja samo on, a ulogu, e-poštu i lozinku oružara samo admin ili taj oružar.
- Probni podaci uključuju se samo u bazi, ne iz aplikacije, a njihovo brisanje zapisuje se u dnevnik.
- Svaki unos, izmjena i brisanje zapisuje se u dnevnik s imenom i vremenom, a uz izmjenu i staro stanje. Iznimka su fotografije stanice.

## Kako je složena

Aplikacija je statična stranica, bez builda i bez vanjskih biblioteka. Podaci, prijava i pravila žive u Supabaseu, pa svi članovi rade nad istim podacima.

```mermaid
flowchart LR
  A["GitHub Actions<br>testovi"] -- "objava kad testovi prođu" --> P["GitHub Pages<br>stranica aplikacije"]
  P -- "HTML, CSS, JS" --> U["Mobitel, tablet<br>ili računalo"]
  U -- "podaci i fotografije" --> S["Supabase<br>prijava, baza s pravilima,<br>fotografije"]
  U -- "oružar dodaje članove" --> C["Edge Function<br>clanovi"]
  C -- "Admin API" --> S
  S -- "zadužnica, povrat, roba,<br>nabava, podsjetnik" --> O["Edge Function<br>obavijesti"]
  O -- "Web Push" --> U
```

- `supabase/schema.sql` je cijela baza: tablice, prava pristupa (RLS) i pravila. Smije se pokrenuti ponovno.
- Testovi se pokreću na svakom pull requestu. Stranica se objavljuje tek kad testovi na grani `main` prođu.
- Ključ u `config.js` javan je namjerno. Podatke štite pravila u bazi.

## Prijava

Član se prijavljuje e-poštom i lozinkom (najmanje 10 znakova). Početnu lozinku postavlja oružar na kartici Članovi, a član je pri prvoj prijavi mora zamijeniti svojom. Poslije je mijenja u izborniku. Prijava poveznicom iz e-pošte radi kad je u Supabaseu postavljeno slanje pošte (vidi [POSTAVLJANJE.md](POSTAVLJANJE.md)). Tko nije na popisu članova, ne može se prijaviti poveznicom i ne vidi nikakve podatke.

## Bez signala

Aplikacija se otvara i bez signala, s podacima od zadnjeg učitavanja na tom uređaju. Na vrhu tada piše od kada su podaci, a izmjene se ne mogu spremiti dok se veza ne vrati. Spremljeni podaci brišu se pri odjavi.

## Popunjavanje inventara

- **Nazivi:** točan engleski naziv proizvoda, kako ga piše proizvođač ili webshop: marka, model i vrsta, a varijanta iza zareza (npr. "Edelrid Performance Static 10.5 mm, 100 m"). Unos nudi nazive koji već postoje.
- **Komad po komad:** kartica Unos. Za više jednakih komada upiše se koliko ih je, a oznake se dodjeljuju redom.
- **Odjednom:** kartica Unos, "Uvoz iz tablice". Preuzmi predložak, popuni ga u Excelu ili Google tablicama, spremi kao CSV i učitaj. Aplikacija prije uvoza pokaže koji se redovi preskaču i zašto.

Probni podaci, ako su uključeni, brišu se u izborniku ("Obriši probne podatke"). Zone, mjesta na karti i pravi članovi ostaju.

## Naljepnice i skeniranje

QR na naljepnici je poveznica na karticu opreme (`.../#o=ZB-UZE-001`) ili na popis onoga što živi na polici (`.../#m=...`), pa ga čita i obična kamera mobitela. Naljepnica mjesta rješava sitnu opremu na koju naljepnica ne može: lijepi se na kuku ili policu. Skeniranje unutar aplikacije radi u preglednicima s ugrađenim čitačem QR koda (Chrome na Androidu).

Naljepnice ispisuj tek kad je aplikacija na konačnoj adresi, jer je adresa dio QR koda.

## Što je u repozitoriju

| Datoteka | Opis |
|---|---|
| `index.html` | Kostur stranice. Učitava stil i skripte, bez vanjskih biblioteka. |
| `css/aplikacija.css` | Sav izgled. |
| `docs/prirucnik/` | Priručnik za članove, oružare i admina (PDF), s izvorom teksta, snimkama i skriptama za snimanje. |
| `js/` | Aplikacija po cjelinama (prijava, oprema, karta, zadužnice, roba...). Obične skripte, učitavaju se redom iz `index.html`. |
| `fonts/` | Fontovi aplikacije, da se ništa ne učitava s vanjskih poslužitelja. |
| `config.js` | Adresa Supabase projekta, javni ključ i javni ključ za obavijesti. Jedino mjesto koje treba urediti. |
| `sw.js`, `manifest.webmanifest`, `ikone/` | Obavijesti na mobitel, rad bez signala i ikona za početni zaslon. |
| `supabase/functions/obavijesti/` | Edge Function koja šalje obavijesti (Web Push, bez vanjskih biblioteka). |
| `supabase/functions/clanovi/` | Edge Function kojom oružar dodaje članove i postavlja lozinke. |
| `supabase/schema.sql` | Tablice, prava pristupa i poslovna pravila. Pokreće se u Supabase SQL Editoru, smije i ponovno. |
| `supabase/kopija.sh`, `supabase/obnova.sh` | Noćna kopija baze (šifrirana) i vraćanje u novi projekt. |
| `supabase/config.toml` | Postavke za objavu Edge Functions iz CI-ja. |
| `testovi/` | Testovi baze, testovi u pregledniku, brzina osvježavanja i stara aplikacija na novoj bazi. Pokreću se na svakom pull requestu. |
| `.github/` | GitHub Actions (testovi, objava stranice i Edge Functions, dnevni nadzor), predlošci za prijavu greške i pull request, Dependabot i CODEOWNERS. |
| `POSTAVLJANJE.md` | Postavljanje korak po korak. |
| `CONTRIBUTING.md` | Kako raditi na kodu: lokalno pokretanje, testovi, pravila za izmjene. |
| `CHANGELOG.md` | Popis promjena. |
| `SECURITY.md` | Kako prijaviti sigurnosni propust. |

Tlocrt stanice, mjesta na karti, prijedlog preslagivanja i fotografije stanice nisu u repozitoriju. Čuvaju se u bazi, iza prijave.

## Što još nije napravljeno

- Obavijesti e-poštom. Obavijesti zasad stižu na mobitel, a zadužnice se vide i na Početnoj.
- Izmjene bez mreže. Bez signala aplikacija samo prikazuje zadnje učitane podatke.
- Uređivanje karte iz aplikacije. Mjesta i tlocrt mijenjaju se u Supabase Table Editoru (tablice `mjesta` i `postavke`).
- Inventura po zoni.
