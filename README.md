# Oružarna HGSS Zlatar Bistrica

Aplikacija za vođenje opremišta: inventar, zaduženja, životni vijek PSA opreme, potrošni materijal, rokovi trajanja, zone i naljepnice s QR kodom.

Aplikacija je statična stranica (GitHub Pages). Podaci, prijava i pravila žive u Supabase projektu, pa svi članovi rade nad istim podacima.

## Tko što smije

| | Oružar / pročelnik | Član |
|---|---|---|
| Pregled opreme, PSA kartona, zona, potrošnog | da | da |
| Svoja zaduženja i zahtjevi | da | da |
| Zahtjev za opremu | izdaje izravno | šalje zahtjev, vrijedi kad oružar odobri |
| Prijava značajnog događaja (karantena) | da | da |
| Unos, uređivanje i uvoz opreme | da | ne |
| Odobravanje zahtjeva, povrat, pregled, rashod | da | ne |
| Tuđa zaduženja, vrijednost opreme, članovi, dnevnik | da | ne |

Pročelnik ima ista prava kao oružar. Tko nije na popisu članova, ne vidi ništa, čak i ako se prijavi. Ta prava provodi baza (`supabase/schema.sql`), ne samo sučelje.

## Što je u repozitoriju

| Datoteka | Opis |
|---|---|
| `index.html` | Cijela aplikacija u jednoj datoteci, bez vanjskih biblioteka. |
| `fonts/` | Fontovi aplikacije, da se ništa ne učitava s vanjskih poslužitelja. |
| `config.js` | Adresa Supabase projekta i javni ključ. Jedino mjesto koje treba urediti. |
| `supabase/schema.sql` | Tablice, prava pristupa i poslovna pravila. Pokreće se jednom u Supabase SQL Editoru. |
| `POSTAVLJANJE.md` | Postavljanje korak po korak. |
| `CHANGELOG.md` | Popis promjena. |

## Pravila koja provodi baza

- Zona označena kao neposudiva (Zona 0, oprema za akciju) ne može se ni tražiti ni izdati.
- PSA bez važećeg pregleda, bez datuma proizvodnje ili s isteklim vijekom ne može se izdati.
- Rok rashoda teče od datuma proizvodnje. Godišnji pregled vrijedi 12 mjeseci.
- Jedan komad može biti izdan samo jednom osobi. Kad se jedan zahtjev odobri, ostali za isti komad se sami odbijaju.
- Prijava značajnog događaja odmah stavlja opremu u karantenu i zatvara zaduženje.
- Oprema se nikad ne briše, nego rashoduje, pa se oznaka (`ZB-KKK-NNN`) ne može reciklirati.
- Uvijek mora postojati barem jedan aktivan oružar ili pročelnik.
- Svaki unos i izmjena zapisuju se u dnevnik s imenom i vremenom.

## Popunjavanje inventara

Inventar kreće prazan. Zone i kategorije su unaprijed upisane.

- **Komad po komad:** kartica Unos. "Spremi i dodaj sljedeći" zadržava polja i povećava broj, za više jednakih komada.
- **Odjednom:** kartica Unos, "Uvoz iz tablice (CSV)". Preuzmi predložak, popuni ga u Excelu ili Google tablicama, spremi kao CSV i učitaj. Aplikacija prije uvoza pokaže koji se redovi preskaču i zašto.

## Naljepnice i skeniranje

QR na naljepnici je poveznica na karticu opreme (`.../#o=ZB-UZE-001`), pa ga čita i obična kamera mobitela, uključujući iPhone. Skeniranje unutar aplikacije radi u preglednicima s ugrađenim čitačem QR koda (Chrome na Androidu).

Naljepnice ispisuj tek kad je aplikacija na konačnoj adresi, jer je adresa dio QR koda.

## Što još nije napravljeno

- Obavijest oružaru e-poštom kad stigne zahtjev. Zahtjevi se vide na ploči i u brojaču na kartici.
- Rad bez mreže. Aplikacija treba vezu za svaku radnju.
- Dodavanje novih zona i kategorija iz aplikacije. Postojeće zone se uređuju u aplikaciji, a nove se dodaju u Supabase Table Editoru.
