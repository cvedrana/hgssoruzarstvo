# Priručnik za Oružarstvo

- [Prirucnik-Oruzarstvo.pdf](Prirucnik-Oruzarstvo.pdf): cijeli priručnik za članove, oružare, admina (pročelnika) i tablet u stanici.
- [Prirucnik-za-clanove.pdf](Prirucnik-za-clanove.pdf): samo ono što treba članu (uvod, za sve, član, tablet, česta pitanja).

Priručnik je za aplikaciju od 15. 12. 2026. Snimke zaslona su s lokalno pokrenute aplikacije s izmišljenim probnim podacima. Karta na snimkama je ilustracija, a ne pravi tlocrt stanice, i u priručniku nema fotografija stanice.

## Kako ga izmijeniti

Tekst je u `izvor/prirucnik-izvor.html`, izgled u `izvor/prirucnik.css`, a snimke u `izvor/snimke/`.

Kad se mijenja samo tekst, dovoljno je ponovno složiti PDF:

```sh
cd docs/prirucnik/izvor/skripte
node gradi.mjs          # oba PDF-a, s brojevima stranica u sadržaju (oko 3 minute)
```

Kad se promijeni izgled aplikacije, snimke se rade iznova:

1. U jednom terminalu pokreni aplikaciju s probnim podacima i ostavi je upaljenu: `TEST_BAZA=prirucnik TEST_PORT=4485 TEST_POSTGREST_PORT=3485 testovi/preglednik.sh --lokalno`. Svako novo pokretanje slaže bazu iznova i briše podatke iz koraka 2.
2. U drugom terminalu dodaj probne podatke za snimke: `psql -d prirucnik -f docs/prirucnik/izvor/skripte/seed.sql`, pa u mapi `skripte` `node postava.mjs`.
3. Snimi poglavlja, jednom i ovim redom (mijenjaju bazu): `node ch1.mjs`, `ch2`, `ch3`, `ch3b`, `ch4a`, `ch4b`, `ch5`, `ch5b`, `ch6`, pa `popravci.mjs` i `popravci2.mjs`. Snimke idu u `izvor/snimke/`.
4. Složi PDF: `node gradi.mjs`.

Ostale skripte: `slike.mjs` crta probne slike (ilustracije u `skripte/slike/`), `samo-pdf.mjs` brzo složi PDF iz već složenih stranica (bez novih brojeva u sadržaju), a `montaza.mjs` i `pdfpng.swift` su pomoć za pregled stranica na Macu.

Skripte trebaju Playwright iz `node_modules` i Chrome. Sve radi samo nad lokalnom bazom `prirucnik`, nikad nad produkcijom.
