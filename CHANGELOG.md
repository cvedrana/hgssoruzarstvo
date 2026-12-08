# Promjene

## 2026-12-08: testovi, sigurnost, rad bez signala, kod po datotekama

- Testovi: 140 provjera pravila i prava u bazi, 26 testova u pregledniku i statičke provjere (sve kartice za svaku ulogu, cijeli put zadužnice, unos i uvoz, članovi, rad bez signala). GitHub Actions ih pokreće na svakom pull requestu, a stranica se objavljuje tek kad prođu.
- Nalaz pregleda "za servis" ili "za rashod" više ne vrijedi kao valjan pregled.
- Datum se osvježava i kad je aplikacija otvorena preko ponoći.
- Dodir na obavijest otvara pravu karticu i kad aplikacija nije bila otvorena.
- Unos i uvoz opreme jednom radnjom u bazi: oprema, pregledi i zatvaranje nabave upišu se zajedno ili nikako.
- Stroža prava: član više ne vidi nabavu ni fotografije za preslagivanje; vrijede samo izrijekom dodijeljena prava.
- Članovi i lozinke preko Edge Functiona `clanovi` i Supabaseovog Admin API-ja. Nepoznata adresa više ne može otvoriti račun. Lozinka najmanje 10 znakova.
- Rad bez signala: aplikacija se otvara sa zadnjim podacima s uređaja i jasno kaže od kada su.
- Obavijesti koje privremeno ne prođu šalju se ponovno (najviše 5 puta).
- Upozorenje oružaru kad je baza starija od aplikacije.
- Traka „Probni podaci“ više se ne prikazuje ispod zaglavlja. Probni podaci i dalje se brišu u izborniku.
- Micanje fotografije iz nove zadužnice opet radi.
- Stranica se objavljuje samo nakon testova na grani main. Pull request iz tuđeg forka više je ne može objaviti.
- Podaci više ne mogu postati kod: navodnik u veličini robe ili u nazivu fotografije nije mogao ubaciti naredbu koja bi se izvršila oružaru. Baza takve vrijednosti više ne prima, a objavljena stranica spaja se samo na naš Supabase.
- Ulogu pročelnika daje i oduzima samo pročelnik. Račun pročelnika mijenja samo on, a e-poštu i lozinku oružara samo pročelnik ili taj oružar.
- Probni podaci uključuju se samo u bazi. Unos opreme upozorava dok su uključeni, dijalog za brisanje kaže da se briše cijeli inventar, a brisanje se zapisuje u dnevnik.
- Dvostruki dodir ne šalje istu radnju dvaput, a ista roba se ne izdaje dvaput. Kad radnja uspije, a osvježavanje ne, aplikacija javlja uspjeh.
- Dnevnik na kartici Članovi: sva povijest, filtri po osobi, vrsti i datumu, „Učitaj još“ i izvoz za Excel. Bilježe se i brisanja i promjene postavki, a uz izmjenu i staro stanje, pa se vidi što se promijenilo.
- Servis s rokom: uz komad se upisuje „Sljedeći servis do“ (i u uvozu iz tablice). Kad rok prođe, komad se ne izdaje, ni u kompletu. Početna i Pregledi pokazuju što ide na servis, a „Upiši servis“ postavlja novi rok i zapisuje servis u povijest komada. Komad koji je bio na servisu tada se vraća na mjesto.
- Ispravci nakon neovisnog pregleda: oružar više ne može preimenovanjem postavki uključiti probne podatke, povezati nepovezan red pročelnika sa svojim računom ni spustiti drugog oružara u člana da bi mu promijenio e-poštu ili lozinku. Kad se članu mijenja e-pošta, račun za novu adresu otvara se sam. Izdavanje zamjenskog artikla zatvara zahtjev za robu. Dnevnik: stranice se ne preklapaju, filtri i popis ostaju nakon povratka u aplikaciju, stavka zalihe robe ima artikl i veličinu, a brisanje probnih podataka zapisuje se jednom.
- Izgled: tamni je osnovni i na mobitelima sa svijetlom postavkom. U izborniku (Više, Izgled) bira se tamni, svijetli za jako sunce ili kao mobitel; izbor se pamti na uređaju. Svijetli izgled ima jači kontrast: aktivna kartica, poveznice i ikone su tamnozelene, a znakovi za pažnju tamnozlatni.
- Karantena je zaseban posao na Početnoj i na vrhu Pregleda, s prijavom (kada, tko, što). Komad u karanteni više se ne vodi kao „bez važećeg pregleda“. Sigurnosna oprema iz karantene vraća se u uporabu samo ispravnim pregledom, što provjerava i baza; ostala oprema uz potvrdu. Na kartici komada u karanteni nema ponovne prijave oštećenja.
- Izvještaji (Više, Izvještaji) za ispis na A4 i PDF iz ispisa preglednika: zaduženja u razdoblju (po članu ili za sve), inventar po zonama i vrijednost opreme po kategorijama, sa znakom stanice, datumom i tko ih je izradio. Na papiru uvijek vrijede svijetle boje.
- Obavezna promjena početne lozinke: član kojemu je lozinku postavio oružar pri prvoj prijavi prvo postavlja svoju. Oznaka se briše tek kad je lozinka stvarno promijenjena (kroz funkciju `clanovi`), pa se ne može zaobići.
- Skupni pregled jednom radnjom u bazi: na Pregledima se kvačicom označe bilo koji komadi i upiše im se isti pregled, sve ili ništa. Pločice Sigurnosna oprema, Hitno i Uskoro služe kao filtri. Skupina jednakih komada (Oprema, Upiši pregled za sve) koristi istu radnju. Komad u karanteni ne ulazi u skupni pregled ni u bazi ni u aplikaciji; pregledava se na svojoj kartici.
- Karantena, ispravci nakon neovisnog pregleda:
  - Sigurnosna oprema iz karantene, s pregleda ili sa servisa vraća se u uporabu samo ispravnim pregledom. Zaobilazni put preko servisa ili akcije više ne postoji.
  - Pregled stariji od prijave ili servisa upisuje se u povijest, ali komad ne vraća u uporabu.
  - Komplet iz karantene vraća se tek kad je pregledana sigurnosna oprema u njemu (gumb Pregledaj sadržaj). Komplet kojemu je dio u karanteni, na pregledu ili na servisu ne izdaje se.
  - Povrat „za rashod“ i ručna karantena upisuju razlog.
  - Razlog karantene stiže s podacima o opremi, pa se prijave više ne učitavaju zasebno.
  - Glavni gumb na kartici odgovara stanju: Upiši pregled, Pregledaj sadržaj ili Vrati u uporabu.
- Promjena lozinke, ispravci nakon neovisnog pregleda:
  - Početna lozinka više ne prolazi kao nova.
  - Promjena lozinke više ne odjavljuje člana nakon sat vremena: funkcija `clanovi` lozinku mijenja članovom prijavom, a ne Admin API-jem.
  - Oznaku početne lozinke ne može obrisati ni oružar ni pročelnik, nego samo baza nakon stvarne promjene.
  - Obrazac za prvu lozinku je pravi obrazac: Enter sprema, upravitelj lozinki ga prepoznaje, a osvježavanje ne briše upisano. Dok je otvoren, nema izbornika ni skeniranja, a poveznica iz QR naljepnice čeka dok se lozinka ne spremi.
  - Oznaka se uvijek čita iz baze, pa se obrazac ne vraća nakon rada bez signala.
- Izvještaji i svijetli izgled, ispravci nakon neovisnog pregleda:
  - Izvještaj o zaduženjima vodi člana pod sadašnjim imenom, i kad se u međuvremenu preimenovao.
  - „Na kraju razdoblja kod članova“ broji ono što nije vraćeno do kraja razdoblja.
  - Inventar ide po zonama redom (Z0, Z1 … Z10).
  - Inventar i vrijednost prvo osvježe podatke, a bez veze na izvještaju piše od kada su podaci.
  - Na mobitelu izvještaj ostaje tablica s naslovima stupaca.
  - U svijetlom izgledu sitni tekst, oznake stanja (trokutići, točke na karti i u povijesti pregleda) i obrub fokusa tamniji su, da se vide na suncu.
  - Izbor izgleda stane i na uski mobitel, a izbornik pri izboru više ne skače na vrh.
  - Na iPhoneu s početnog zaslona sat i baterija vide se i u svijetlom izgledu.
- Skupni pregled, ispravci nakon neovisnog pregleda:
  - Zadužen komad, kao i onaj u akciji ili na servisu, na Pregledima pokazuje gdje je (npr. „zaduženo, Ana“). „Označi sve u oružarstvu“ i skupina jednakih komada ga preskaču, a obrazac upozorava ako je označen pojedinačno.
  - Rashodovan komad ne vraća se skupnim pregledom. Sigurnosna oprema iz karantene izlazi samo pregledom na svojoj kartici ili rashodom.
  - Svaki filtar ima svoju poruku kad je prazan, a Početna vodi ravno na hitne preglede.
  - Promjena filtra i odjava brišu označeno, a gumb za upis uvijek je na istom mjestu.
  - Isti popis ne može se poslati dvaput dok se podaci osvježavaju. Ako se popis u međuvremenu promijenio, obrazac se osvježi i ništa se ne sprema.
  - Za rashod svih označenih gumb je upozoravajući, zlatni („Rashoduj 3 komada“), a upozorenje kaže što se događa sa zaduženim komadom.
  - Kvačice su veće, za dodir rukavicom, a fokus tipkovnice ostaje na istom mjestu.
- Karantena, drugi krug ispravaka nakon neovisnog pregleda:
  - Sigurnosna oprema iz kompleta u karanteni ne može se izdvojiti iz njega bez pregleda. Ne može se ni prebaciti u „ostalu opremu“ dok je u karanteni, na pregledu ili na servisu.
  - Rashod je konačan.
  - Kad se komplet rashoduje iz karantene, sigurnosna oprema iz njega ide u karantenu.
  - Pregled više ne vraća komad sa servisa. Sa servisa se vraća upisom servisa, a sigurnosna oprema zatim pregledom. Skupni pregled ne uzima komad na servisu.
  - Komplet se ni preko servisa ni preko pregleda ne vraća dok mu sigurnosna oprema nije pregledana.
  - Rok za pregled računa se od dana kad je komad izašao iz uporabe. Kasnija prijava starijeg pada ili stariji datum servisa ga ne pomiču unatrag.
  - Komadi koji su već bili u karanteni, na pregledu ili na servisu dobili su vrijeme ulaska iz zadnje prijave ili dnevnika.
  - Povijest pregleda i prijava piše samo baza. Aplikacija je samo čita, a unos opreme upisuje prvi pregled samo za novu opremu.
  - Kartica kompleta pokazuje sadržaj koji baza još traži na pregled.
  - Tekstovi: bez dvostrukih točaka, a „Ručno izdvojeno u karantenu“ umjesto „Oružar je komad izdvojio“.
- Vrijednost i nabava po komadu:
  - Uz komad se upisuju dobavljač (s prijedlozima već upisanih), broj računa i broj narudžbe. Upisuje se i otpis kroz koliko godina, ako je drukčiji nego za svu opremu, npr. za AED.
  - Kartica komada pokazuje dobavljača, račun i narudžbu, a uz procjenu vrijednosti i rok otpisa.
  - Na kartici Vrijednost dodano je „Otpis u razdoblju“ za bilo koje razdoblje: vrijednost na početku, nabavljeno, otpis i vrijednost na kraju, po kategorijama.
  - Izvoz vrijednosti sadrži nova polja i odabrano razdoblje. Predložak, izvoz i uvoz iz tablice imaju nove stupce.
- Izvoz u tablicu otvara se u Excelu bez muke:
  - Inventar (Oprema), vrijednost i dnevnik preuzimaju se kao .xlsx, a ne kao CSV.
  - Datumi i iznosi su pravi datumi i brojevi, s hrvatskim oblikom (8.12.2026., 180,50 €), pa se odmah mogu zbrajati i slagati.
  - Naslovi su podebljani i ostaju na vrhu, a filtar je uključen.
  - Excel ne pita za kodnu stranicu i ne stavlja sve u jedan stupac.
  - Predložak za uvoz ostaje CSV. Izvoz inventara ima iste naslove stupaca, pa se spremljen kao CSV može opet uvesti.
- Pročelnik odobrava nabavu s cijenom pred sobom:
  - „Odluči“ otvara cijeli zahtjev: količinu, cijenu po komadu i ukupno, zašto se traži, poveznicu na proizvod i tko ga je poslao.
  - Gumb ponavlja što se odobrava („Odobri · 3 komada · 540 €“). Uz odluku se može napisati poruka oružaru.
  - Zahtjevi koji čekaju pročelnika prvi su na njegovoj Početnoj. „Kreni od prvog“ ih otvara redom kako su poslani, jedan za drugim.
- Skupni pregled, izvještaji i svijetli izgled: ispravci nakon drugog neovisnog pregleda:
  - Kad baza odbije skupni pregled (npr. komad je u međuvremenu prijavljen), osvježeni obrazac zadržava datum, nalaz i napomenu. Prije se vraćao na „Ispravno“, pa bi komad predviđen za rashod drugim dodirom prošao kao ispravan.
  - Sadržaj zaduženog kompleta, ili kompleta u akciji ili na servisu, nije „u oružarstvu“: pokazuje gdje je i „Označi sve“ ga preskače.
  - Istekla prijava, kao i odjava, briše označeno i filtar. Fokus ostaje na gumbu i nakon „Poništi filtar“ i „Odznači sve“.
  - Izvještaji javljaju kad se podaci nisu osvježili i tada pišu od kada su. Promjena vrste izvještaja dok se učitava više ne prikaže krivi izvještaj. Na mobitelu datumi i oznake ne lome se u više redaka.
  - U svijetlom izgledu tamnije su i točke na karti i u legendi, strelice preslagivanja, kvačica „u redu“ i promijenjeno mjesto Zone 0. Poveznica pri prelasku mišem opet mijenja boju u oba izgleda. Onemogućeni + i − izgledaju onemogućeno.
- Natrag na Androidu (i u pregledniku) više ne zatvara cijelu aplikaciju:
  - Zatvara otvorenu karticu komada, zadužnicu ili izbornik.
  - S druge kartice vraća na Početnu.
  - Tek s Početne izlazi.
  - Kartica zatvorena gumbom ne ostavlja suvišan korak, pa jedan Natrag ne „propadne“.
- Povrat po komadu:
  - Pri zaprimanju povrata za svaki komad se bira „U redu“ ili „Nije u redu“, uz napomenu.
  - Za komad koji nije u redu opis je obavezan. Takav komad ide u karantenu, a opis postaje razlog karantene i ostaje u povijesti zadužnice.
  - Članova napomena uz javljeni povrat vidi se u obrascu.
  - Sve se zaprima zajedno ili ništa.
- Promjena lozinke, drugi krug ispravaka nakon neovisnog pregleda:
  - Nakon odjave sljedeći član više ne vidi obrazac prethodnog, ni njegovu adresu ni upisanu lozinku.
  - Promjena lozinke u izborniku ima svoja polja, pa ne smeta obrascu za prvu lozinku.
  - Istekla prijava više ne daje englesku poruku, nego vodi na prijavu. Preslaba, procurjela ili prečesto mijenjana lozinka imaju jasnu poruku na hrvatskom.
  - Dvostruki Enter ili dodir ne šalju lozinku dvaput. Traka zadužnice skrivena je dok je otvoren obrazac za prvu lozinku.
  - Oznaka početne lozinke briše se samo kad je postavljena, a ako baza zakaže, pokušava se još jednom.
  - Svoju lozinku oružar mijenja u izborniku, ne u obrascu člana. Tako ga promjena ne odjavljuje i ne prihvaća dosadašnju lozinku.
- Lozinka i izvoz, ispravci nakon trećeg neovisnog pregleda:
  - Tko promijeni svoju adresu e-pošte, novoj adresi opet može postaviti lozinku.
  - Poruke o lozinci su točnije: samo stvarno istekla prijava vodi na prijavu, a kad Supabase privremeno ne radi, to i piše. Ako se oznaka ne zapiše, poruka kaže što napraviti.
  - Zadužnica u pripremi i odabir na Pregledima ne prelaze na drugog korisnika ni nakon isteka prijave.
  - Uvoz iz tablice čita i cijene kakve Excel sprema („1.234,56 €“) te CSV u kodnoj stranici windows-1250. Cijena koja nije broj više ne postaje tiho 0: red se preskače s porukom.
  - Izvoz: datum „8.12.2026.“, a vrlo dug tekst skraćuje se na Excelovu granicu.
- Skeniranje u nizu:
  - Okrugli gumb odmah pali kameru, gdje preglednik ima čitač QR koda (Chrome na Androidu).
  - U istom prozoru bira se što se skenira: otvori komad, na zadužnicu ili dan pregleda.
  - Zadužnica, povrat i dan pregleda skeniraju se komad po komad, a kamera ostaje otvorena. Ispod kamere vidi se brojač i zadnje skenirano. Isti kod ne broji se dvaput, a komad koji ne može na zadužnicu ili na pregled javlja zašto.
  - „Gotovo“ vraća u zadužnicu, skupni pregled ili obrazac povrata, s označenim skeniranim komadima.
  - Na iPhoneu Safari nema čitač QR koda, pa se tamo i dalje skenira kamerom telefona.
- Izohipse (kota Ivanščice) više se ne ponavljaju i nisu odrezane:
  - Crtež je jednom, u zaglavlju, oko oznake „▲ Ivanščica 1060 m“, s vrhom iza oznake.
  - Rubovi se blago gube umjesto da ih reže okvir.
  - Na Početnoj i na Preslagivanju više ga nema, a na prijavi je cijeli.
- Novi izgled „Greben“ umjesto izohipsi:
  - Zaglavlje i izbornik su na tamnijem nebu, a na dnu je jedan obris planine, od ruba do ruba zaslona. Obris je boje stranice, pa planina prelazi u stranicu.
  - Nema više izohipsi ni oznake „▲ Ivanščica 1060 m“.
  - Isti obris je na dnu zaslona za prijavu.
  - Brojke na pločicama su veće.
- Ispravci nakon neovisnog pregleda PR-ova #30–#34:
  - Natrag više ne zatvara aplikaciju kad se kartica otvori preko izbornika Više.
  - Natrag ne zapinje ni nakon obavijesti, odjave, ponovnog učitavanja ili poveznice. Na računalu Naprijed ne mijenja zaslon.
  - Nakon odjave sljedeći korisnik kreće s Početne.
  - U nizu odluka o nabavi odlučeni zahtjev ne otvara se ponovno, ni kad se popis ne osvježi. Fokus prelazi na sljedeći zahtjev.
  - Izvještaj Zaduženja više ne prepisuje drugi izvještaj odabran dok se čekalo.
  - Poruka „Zadužnica je ispražnjena“ ima gumb „Poništi“ i fokus je na njemu. Čitač zaslona čuje poruku, a ona ne nestaje dok je na njoj pokazivač ili fokus. Poništi zadržava i ono što je u međuvremenu dodano.
  - Kod povrata se vide sve napomene člana, a polje za opis kaže da je obavezno.
- Povrat u bazi, ispravci nakon pregleda PR-a #34:
  - Povrat jednog komada je funkcija `razduzi_komad`, a `razduzi(bigint, text)` ostaje kao omotač. Pokretanje starije sheme (npr. pri vraćanju na raniju verziju) više ne kvari povrat.
  - `zaprimi_povrat` za svaki komad traži je li u redu. Ne prima opis od samih razmaka i novih redova, isti komad dvaput ni više od 500 komada.
  - Za postojeću bazu ponovno pokreni `supabase/schema.sql`.
- Greben, ispravci nakon pregleda PR-a #38:
  - Naljepnice se opet ispisuju od samog ruba papira, sedam redova na listu. Novi razmak ispod neba vrijedi samo na zaslonu.
  - Na iPhoneu, s aplikacijom na početnom zaslonu i u svijetlom izgledu, sat i baterija opet se vide na zaslonu za prijavu.
  - Upozorenje „Nema veze“ ili „Baza je starija“ ima razmak do sadržaja.
  - Okvir za prijavu na niskom zaslonu više nije odrezan na vrhu.
  - Veće brojke na pločicama ne lome se ni na uskom mobitelu.
  - Boja aplikacije pri pokretanju jednaka je nebu.
  - Naljepnice počinju na rubu papira i kad je prikazano upozorenje „Nema veze“ ili „Baza je starija“. Na iPadu list ne zalazi pod traku sa satom.
- Blagajna i dežurstva:
  - Blagajna: početno stanje, uplate, troškovi i predujmovi članovima. Predujam se obračuna s računima i zaključi se sam kad se gotovina i računi poklope.
  - Ništa se ne briše. Pogrešan upis poništava se stornom, uz razlog. Stanje gotovine nikad ne pada ispod nule.
  - Popis gotovine uspoređuje izbrojeno s knjigom. Razlika se obrazlaže i po želji odmah ispravlja korekcijom.
  - Dežurstva: datum, naziv, sudionici, trošak i plaćeno. Datum plaćanja upisuje se sam.
  - Izvoz u tablicu za oboje, a za blagajnu i ispis blagajničkog izvještaja za odabrano razdoblje.
  - Vodi ih pročelnik ili član kojemu pročelnik da pravo (Članovi, Uredi, „Vodi blagajnu i dežurstva“). Ostali ih ne vide, ni oružar.
  - Za postojeću bazu ponovno pokreni `supabase/schema.sql` i objavi funkciju `clanovi`.
- Poruke:
  - Greška stoji uz polje koje fali: zlatna poruka ispod polja, polje je označeno i u fokusu. Poruka nestaje čim se polje ispravi. Čitač zaslona je čuje.
  - Uspjeh ima kvačicu i svijetlu podlogu u tamnom izgledu, odnosno tamnu u svijetlom, pa se uvijek vidi. Na mobitelu stoji odmah iznad donje trake.
  - Dok je list otvoren, poruka je na vrhu, da ne prekrije gumbe na dnu lista.
  - „Na servis“ greškom poništava se gumbom „Poništi“, osim za sigurnosnu opremu, koja sa servisa izlazi pregledom.
- Blagajna, ispravci nakon neovisnog pregleda:
  - Oružar bez prava na blagajnu više ne vidi upise blagajne, popise gotovine ni dežurstva u dnevniku promjena.
  - Račun člana koji vodi blagajnu zaštićen je kao račun oružara: lozinku, e-poštu i prijavu mijenja samo pročelnik ili taj član.
  - Knjiga ide redom po datumu: upis ne može biti prije zadnjeg upisa, pa se stanje i izvještaj za razdoblje uvijek zbrajaju.
  - Član ne može vratiti više nego što ima iz predujma, a isplata članu dolazi nakon obračuna, najviše koliko mu se duguje.
  - Korekcija i popis gotovine traže prvo početno stanje. Dežurstvo upisano greškom može se obrisati.
  - Iznos se više ne pogađa: „0.500“ ili „12,5,3“ se odbijaju, a prazno polje nije 0 €. Gumb za početno stanje ponavlja iznos.
  - Ako se blagajna ne učita, piše to umjesto praznog obrasca za početno stanje. Pravo na blagajnu osvježava se pri učitavanju.
  - Zbroj u tablici na mobitelu ima ispravne naslove, a ispis kaže i odabrane filtre. Nakon odjave filtri se brišu.
  - Tekst: „Povrat predujma“, „Isplata članu“, „Zaključenje predujma“, „Povrat je upisan.“ i slično, bez „Upisao/la“.
  - Za postojeću bazu ponovno pokreni `supabase/schema.sql` i objavi funkciju `clanovi`.
- Blagajna, drugi krug ispravaka nakon pregleda PR-a #48:
  - Pravo na blagajnu daje se tek kad član postavi svoju lozinku. Početnu lozinku zna i oružar koji ju je postavio. Kad član dobije pravo, odjavljuje se sa svih uređaja i prijavljuje ponovno.
  - Član s početnom lozinkom nema pristup blagajni ni kad ima pravo.
  - Tuđi oružar više ne može isključiti ni uključiti člana koji vodi blagajnu, a u obrascu takvog člana nema polja za lozinku.
  - Povrat predujma nakon obračuna je najviše onoliko koliko je član dužan. Iznosi u porukama baze pišu se kao u aplikaciji (1.234,56 €).
  - Iznos razumije i „12,-“, „12 eura“ i „,50“. Trošak dežurstva upisuje se isto kao iznos u blagajni.
  - Brisanje probnih podataka ne briše dnevnik blagajne. Ako se ne učitaju samo dežurstva, blagajna i dalje radi.
  - Za postojeću bazu ponovno pokreni `supabase/schema.sql`.
- Dobre ideje iz Ozrenove aplikacije:
  - Kad se otvori list, fokus ide na njegov naslov, Tab ostaje u listu, a kad se list zatvori, fokus se vraća na gumb ili redak koji ga je otvorio. Aktivna kartica ima `aria-current`.
  - Kad mobitel nije na hrvatskom, uz svako polje za datum piše i datum riječima („srijeda, 9. prosinca 2026.“). Izbornik datuma tada piše po pravilima mobitela, npr. 12/09/2026.
  - „Plaćeno“ na dežurstvu poništava se gumbom „Poništi“. Potvrda otkazivanja zahtjeva za robu kaže koji se artikl i veličina otkazuju.
- Poništavanje povrata, ispravci nakon pregleda PR-a #45:
  - Poništava samo onaj tko je zaprimio, prema oznaci člana, a ne prema imenu (ime se može promijeniti).
  - Sigurnosna oprema vraćena kao neispravna izlazi iz karantene pregledom, pa se njezin povrat ne poništava. Isto vrijedi za komplet sa sigurnosnom opremom.
  - Povrat se ne poništava ni kad se komad u međuvremenu premjesti između karantene, servisa i pregleda, ni kad se promijeni sadržaj kompleta.
  - Za postojeću bazu ponovno pokreni `supabase/schema.sql`.
- Ispravci nakon neovisnih pregleda PR-ova #39 i #43:
  - Poveznica s naljepnice otvorena dok je na zaslonu prijava: komad se otvori nakon prijave, a Natrag radi korak po korak.
  - Kartica otvorena iz izbornika Više počinje na vrhu, a ne na mjestu prethodnog zaslona.
  - Kamera se gasi i kad se skener zatvori dok se još palila.
  - Izvještaj: odgovor koji kasni ne prepisuje noviji izvještaj.
  - Izmjena komada dok je otvorena kartica Novo sprema upisano u listu, a ne obrazac s kartice iza njega.
  - Greška stoji odmah ispod polja, a u retku povrata ispod cijelog retka. Nestaje i kad se promijeni drugo polje u obrascu. Oznaka koja nije u inventaru, upisana u skeneru, javlja se uz polje.
  - Dok je list otvoren, poruke su na vrhu na svakoj širini, a dodir prolazi kroz njih do ×. Poruka je iznad trake zadužnice i kad je ona viša. Upozorenje se razlikuje od stranice i u tamnom izgledu. Gumb Poništi je velik kao ostali, ne nestaje dok druga radnja traje i ne zatvara otvoreni list.
  - „Na servis“ poništava se samo ako komad nitko nije tražio i ako se u međuvremenu nije promijenio.
  - Čitač zaslona čuje i prvu poruku, a greške odmah. Poruke se ne ispisuju. Na Početnoj se vide sve napomene člana uz javljeni povrat.
- Hrvatski bez zapinjanja:
  - Nema više dvije točke iza datuma („rok 22. 12. 2026.“).
  - Imena se ne sklanjaju krivo: „Zaduženo: 3 komada · Ana Perić · rok …“ i „Izdano: … · Ana Perić“.
  - Oznake uz polja slažu se s njima: „Napomena (nije obavezna)“, „Fotografija (nije obavezna)“.
  - Zadužnica koja čeka pokazuje korak „Čeka odobrenje“ umjesto „Odobrena“. Uputa članu više ne proturječi sama sebi.
  - Spol je obavezan za novog člana, jer prema njemu aplikacija piše uzeo ili uzela.
- Slab signal:
  - Kad na mobitelu postoje zadnji podaci, aplikacija se odmah otvara s njima i osvježava ih u pozadini.
  - Zahtjev koji ne stigne odustaje: čitanje nakon 12 sekundi, spremanje nakon 25. Kad ne stigne odgovor na spremanje, poruka kaže da se prije ponovnog pokušaja provjeri je li se spremilo.
  - Spremljeni podaci na uređaju više se ne prepisuju praznim popisima kad dio podataka ne stigne zbog veze.
  - Bez veze gumb za spremanje kaže „čeka vezu“. Ništa se ne šalje, a upisano ostaje u obrascu.
  - Starije učitavanje koje stigne zadnje više ne vraća stanje od prije radnje.
  - Povrat zaprimljen greškom poništava se gumbom „Poništi“ u poruci odmah nakon zaprimanja, ako se komad od tada nije mijenjao. Zaduženje je opet aktivno, a prijava oštećenja iz povrata se briše. Poništava samo onaj tko je zaprimio.
- Povrat u bazi, nalazi pregleda PR-a #40: stari skupni povrat bez stanja više ne vraća komad kao ispravan. Opis mora biti tekst, a praznine (i NBSP ili nevidljivi razmak) ne vrijede kao opis. Decimalna ili tekstualna oznaka dobiva jasnu poruku, a 12 i 12.0 su isti komad. Stara funkcija `razduzi` je uklonjena.
- Za postojeću bazu ponovno pokreni `supabase/schema.sql`.
- Za postojeću bazu ponovno pokreni `supabase/schema.sql` i objavi funkciju `clanovi`.
- `index.html` razdvojen na `css/` i `js/`; ponašanje se nije promijenilo.
- Za postojeću bazu: ponovno pokreni `supabase/schema.sql`, objavi funkcije `clanovi` i `obavijesti`, a u GitHubu Pages prebaci na "GitHub Actions" (POSTAVLJANJE.md).

## 2026-12-07: karta po izmjerenoj skici, Početna, jednostavniji pogled člana

- Karta je nacrtana prema izmjerenoj skici prizemlja (garaža 10,6 × 7 m, glavna prostorija 6,4 × 3,9 m) i videu stanice, s mjerilom u metrima. Ucrtani su i hodnik s ulazom, stubište i skladište robe kao zasebna prostorija.
- Prijedlog preslagivanja prenesen je na novi tlocrt. Zona 0 ide u garažu, kako je dogovoreno na sastanku.
- Izbor dijela stanice na karti više ne širi stranicu na mobitelu.
- „Ploča“ se zove „Početna“.
- Član vidi Početnu, Opremu, Moje zadužnice i Robu. Pregledi, nabava i preslagivanje ostaju oružarima i pročelniku, a Početna člana više ne prikazuje karantenu ni kartu.
- Karta i unos opreme dio su Opreme i nemaju svoju karticu u izborniku.
- Polje „Za što“ u zadužnici zove se „Aktivnost“, kao na papirnatoj izdatnici.
- Zadužnica kad oružar nije na stanici: član uz zadužnicu može priložiti do tri fotografije onoga što uzima, a oružar je odobri na daljinu. Fotografija se može dodati i naknadno.
- Javi povrat: član označi što je vratio na mjesto, doda napomenu i fotografiju. Oprema ostaje zadužena dok oružar ne zaprimi povrat i stanje, ali se više ne vodi kao kašnjenje. Oružar to vidi na Početnoj kao „Povrat čeka potvrdu“.
- Fotografije su u privatnoj mapi baze (Supabase Storage). Vide ih samo taj član i oružari.
- Nova zadužnica slaže opremu po mjestu u stanici, redom za skupljanje.
- Obavijesti na mobitel (Web Push), bez WhatsAppa i bez domene. Oružar dobiva obavijest za novu zadužnicu, javljeni povrat i zahtjev za robu, a pročelnik za zahtjev za nabavu. Član dobiva obavijest kad mu je zadužnica odobrena ili odbijena, kad je roba izdana, dan prije roka povrata i kad oprema kasni.
- Gumb „Podsjeti“ uz opremu koja kasni šalje članu podsjetnik na mobitel.
- Aplikacija se može dodati na početni zaslon, s vlastitom ikonom. Na iPhoneu obavijesti rade samo tako.
- Roba prema policama u skladištu robe: artikl ima kroj (muški ili ženski), mjesto i policu. Veličine člana imaju kroj te jaknu i hlače slovima (ORT) i brojem (Goretex, kombinezon). Aplikacija predlaže veličinu prema tome kako artikl ide.
- Popis robe upisan je s natpisa na policama, a probne količine brišu se s probnim podacima. Popis artikala pri brisanju ostaje.
- Na Početnoj oružara zahtjevi za robu idu po osobi, s gumbom za izdavanje.
- Na karti, u skladištu robe, regal pokazuje robu na sebi i količine po veličinama.
- Član ima polje „Spol“. Prema njemu aplikacija piše uzeo ili uzela, vratio ili vratila, poslao ili poslala. Dok spol nije upisan, piše uzeo/la.
- Fotografije uz zadužnicu vide se i na kartici člana u Zadužnicama i u kartonu člana, a ne samo dok zadužnica čeka odobrenje.
- Za postojeću bazu ponovno pokreni `supabase/schema.sql`, a za obavijesti slijedi korak 9 u POSTAVLJANJE.md.

## 2026-12-03: novi izgled "Topografska karta" i plan nabave

- Novi izgled: slova Signika (rađena za putokaze i označavanje prostora) i IBM Plex Mono za oznake, smirenija zelena (Lišaj), zlatna samo za pažnju i kote.
- Stanje je znak iz legende i riječ umjesto pilule. Popisi su redovi s tankim crtama, bez kartica u karticama i bez obojenih traka s lijeve strane.
- Kartice na vrhu su podcrtani tekst. Zaglavlje je bez okvira, sa zlatnom kotom i tihim izohipsama.
- Pregledi na kartici opreme prikazani su kao mjerilo na karti, godinu po godinu.
- Svijetli način služi za jako sunce, tamni ostaje osnovni.
- Zahtjevi za nabavu na kartici Nabava: oružar šalje, pročelnik odobrava ili odbija s obrazloženjem, odobreno se naruči, a "Stiglo" otvara Unos s već upisanim podacima. Pravila tijeka provodi baza.
- Karta: hodnika nema, zid s užadi je u glavnoj prostoriji, garažna vrata su na lijevom zidu.
- Za postojeću bazu ponovno pokreni `supabase/schema.sql`.

## 2026-12-02: oprema po vrsti spašavanja, roba, nova ploča

- Oprema se može gledati po vrsti spašavanja: tehničko, prva pomoć, transport, speleo, voda, zima, veze, logistika, kompleti, odjeća. Pločica kaže koliko je na mjestu i treba li nešto pregled. Vrsta dolazi iz kategorije, a pojedini komad je može promijeniti.
- Nova kartica Roba: odjeća i obuća po veličini i količini, bez naljepnice na svakom komadu. Član upisuje svoje veličine i traži robu, oružar izdaje, naručuje ili odbija, vodi skladište po veličinama i primku.
- Ploča oružara je popis poslova: kašnjenja, Zona 0, zadužnice, pregledi, rokovi, nabava i roba, svaki s radnjom na jedan dodir.
- Ploča člana: dvije velike radnje (skeniraj, nova zadužnica), oprema kod mene po roku povrata i zadužnica u koracima.
- Kartica opreme ima glavnu radnju na vrhu.
- Za postojeću bazu ponovno pokreni `supabase/schema.sql`.

## 2026-12-02: engleski nazivi opreme

- Oprema se zove točnim engleskim nazivom proizvoda, kako ga piše proizvođač ili webshop (npr. "Petzl I'D S Descender"). Probni podaci su preimenovani.
- Pretraga ne gleda kvačice ni padeže. Hrvatske riječi kao kaciga, uže ili spuštalica i dalje pronalaze opremu.
- U unosu polje Naziv nudi nazive koji već postoje, a odabir popuni proizvođača, model, mjesto i podatke o sigurnosnoj opremi.
- Ispod naziva se više ne ponavljaju proizvođač i model kad već pišu u nazivu.
- Strelica padajućih izbornika odmaknuta je od ruba.

## 2026-12-02: prijedlog preslagivanja

- Nova kartica Preslagivanje: karta danas i prijedlog sa strelicama selidbi, fotografije svakog regala i osam koraka redom.
- Oružar kvačicom označava napravljene korake, a svi vide koliko je napravljeno.
- Fotografije se povećavaju u većoj razlučivosti. Spremljene su u bazi (nova tablica `fotografije`), ne u repozitoriju.
- Gumb "Podijeli poveznicu" i adresa `#t=preslagivanje` otvaraju karticu izravno, nakon prijave.
- Kartice na računalu prelaze u drugi red umjesto da se skrivaju.
- Za postojeću bazu ponovno pokreni `supabase/schema.sql`.

## 2026-12-02: Oružarstvo, karta i zadužnice

- Novi naziv: Oružarstvo Zlatar Bistrica. Kratica PSA više se ne koristi, piše "sigurnosna oprema".
- Karta stanice: tlocrt s regalima i zidovima. Dodir na mjesto pokazuje što ondje živi, koliko je vani i treba li nešto pažnju.
- Zadužnica s više komada. Jednaki komadi na istom mjestu su jedan redak s brojem. Oružar odobrava cijelu zadužnicu ili iz nje makne pojedini komad.
- Kartica Zadužnice složena je po članu: što je kod koga i do kada. Dodan je karton člana.
- Trajno zaduženje osobne opreme, bez roka povrata.
- Kompleti: torba ili akija sa sadržajem. Ploča oružara pokazuje spremnost Zone 0.
- Rok se može vezati uz komplet ili komad (npr. elektrode AED-a).
- Oznake mjesta s QR kodom za police, kuke i ladice.
- Vrijednost opreme s procjenom sadašnje vrijednosti i izvozom u tablicu. Dodan je datum nabave.
- Prijava lozinkom. Oružar postavlja početnu lozinku, član je mijenja sam.
- Članovi vide kod koga je koji komad. Oružar može pogledati aplikaciju kao član.
- Probni podaci s oznakom na vrhu i brisanjem jednim potezom.
- Za postojeću bazu ponovno pokreni `supabase/schema.sql`.

## 2026-12-02: novi izgled i pročelnik

- Novi izgled "Noćna planina": tamnozelena i žuta, bez crvene i plave. Svijetli i tamni način prate postavku uređaja.
- Na mobitelu donja traka s karticama i velikim gumbom za skeniranje. Ostale kartice, osvježavanje i odjava su pod "Više".
- Fontovi (Inter, Sora, IBM Plex Mono) su u mapi `fonts/`, bez učitavanja s vanjskih poslužitelja.
- Nova uloga pročelnik, s istim pravima kao oružar. Za postojeću bazu ponovno pokreni `supabase/schema.sql`.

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
