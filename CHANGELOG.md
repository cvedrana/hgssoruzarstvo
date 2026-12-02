# Promjene

## 2026-11-26: prava aplikacija

Aplikacija je napisana ispočetka nad pravom bazom (Supabase). Demo sa simuliranim poslužiteljem i izmišljenim podacima je uklonjen.

- Zajednička baza za sve članove, s pravima pristupa koja provodi sama baza.
- Prijava poveznicom na e-poštu, uz kod kao rezervu. Pristup imaju samo članovi s popisa.
- Dvije uloge: oružar (unos, izmjene, odluke) i član (pregled, svoja zaduženja, zahtjevi).
- Član šalje zahtjev za opremu, oružar odobrava ili odbija uz obrazloženje.
- Inventar kreće prazan. Unos komad po komad, "Spremi i dodaj sljedeći" i uvoz iz CSV-a s provjerom redova.
- Uređivanje opreme, potrošnog materijala, rokova trajanja i zona.
- Upravljanje članovima i dnevnik promjena.
- QR na naljepnici je poveznica na karticu opreme, pa radi i s običnom kamerom mobitela.

Provjereno prije objave: 60 provjera pravila i prava pristupa na lokalnoj bazi te 46 provjera cijelog toka kroz sučelje (prijava, unos, uvoz, zahtjev, odobrenje, povrat, karantena, istek sesije). Nije provjereno na stvarnom Supabase projektu, jer on još ne postoji.
