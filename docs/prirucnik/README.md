# Priručnik za Oružarstvo

- [Prirucnik-Oruzarstvo.pdf](Prirucnik-Oruzarstvo.pdf): cijeli priručnik za članove, oružare, admina (pročelnika) i tablet u stanici.
- [Prirucnik-za-clanove.pdf](Prirucnik-za-clanove.pdf): samo ono što treba članu (uvod, za sve, član, tablet, česta pitanja).

Priručnik je za aplikaciju od 15. 12. 2026. Snimke zaslona su s lokalne kopije aplikacije s izmišljenim probnim podacima. Karta na snimkama je ilustracija, a ne pravi tlocrt stanice, i u priručniku nema fotografija stanice.

## Kako ga izmijeniti

Tekst je u `izvor/prirucnik-izvor.html`, izgled u `izvor/prirucnik.css`, a snimke u `izvor/snimke/`.

Kad se mijenja samo tekst, dovoljno je ponovno složiti PDF:

```sh
cd docs/prirucnik/izvor/skripte
node gradi.mjs          # oba PDF-a, s brojevima stranica u sadržaju (oko 3 minute)
```

Kad se promijeni izgled aplikacije, snimke se rade iznova:

1. Pokreni aplikaciju s probnim podacima: `TEST_BAZA=prirucnik TEST_PORT=4485 TEST_POSTGREST_PORT=3485 testovi/preglednik.sh --lokalno`.
2. Dodaj probne podatke za snimke: `psql -d prirucnik -f docs/prirucnik/izvor/skripte/seed.sql`, pa `node postava.mjs` u mapi `skripte`.
3. Snimi poglavlja: `node ch1.mjs`, `node ch2.mjs`, … `node ch6.mjs` (i `popravci.mjs`, `popravci2.mjs` za dodatne snimke). Snimke idu u `izvor/snimke/`.
4. Složi PDF: `node gradi.mjs`.

Skripte trebaju Playwright iz `node_modules` i Chrome. Sve radi samo nad lokalnom bazom `prirucnik`, nikad nad produkcijom.
