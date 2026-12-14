## Što se mijenja

<!-- Kratko: što korisnik vidi drugačije ili što se mijenja u bazi. -->

## Zašto

<!-- Npr. greška, dogovor sa sastanka ili zadatak iz tablice zadataka. -->

## Provjera

- [ ] Testovi prolaze (`npm test` lokalno ili GitHub Actions u ovom PR-u)
- [ ] Novo pravilo ili ispravak greške ima svoj test
- [ ] Promjena baze: `supabase/schema.sql` smije se pokrenuti ponovno, a `verzija_sheme` i `SHEMA_TREBA` su povećani
- [ ] Promjena baze: shema je pokrenuta na produkciji kad je CI prošao, prije spajanja
- [ ] Promjena u `supabase/functions/`: funkcija je objavljena nakon spajanja (`supabase functions deploy …`)
- [ ] Promjena sučelja: provjereno na mobitelu, u tamnom i svijetlom načinu (snimka zaslona ispod)
- [ ] Tekst u aplikaciji je prirodan hrvatski, a glagoli se slažu sa spolom osobe (uzeo, uzela)
- [ ] `CHANGELOG.md` je dopunjen
- [ ] U izmjeni nema tajni ni stvarnih podataka
