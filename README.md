# Oružarna HGSS Zlatar Bistrica

Aplikacija za vođenje opremišta: inventar, zaduženja, životni vijek PSA opreme, potrošni materijal, rokovi trajanja, zone i naljepnice s QR kodom.

## Što je u repozitoriju

| Datoteka | Opis |
|---|---|
| `index.html` | Cijela aplikacija u jednoj datoteci, bez vanjskih ovisnosti. Ovo je demo: poslužitelj je simuliran u pregledniku, a podaci ostaju na uređaju (localStorage). |
| `CHANGELOG.md` | Popis promjena po verzijama. |

## Pokretanje

Otvori `index.html` u pregledniku. Ništa se ne instalira.

Za dijeljenje poveznicom može se uključiti GitHub Pages (Settings, Pages, grana `main`, mapa `/`). Napomena: Pages stranica privatnog repozitorija javno je dostupna svakome tko ima poveznicu, a kamera za skeniranje radi samo preko HTTPS-a, što Pages zadovoljava.

## Demo traka

Tamna traka na vrhu postoji samo u demu:

- **Prijavljen kao** prebacuje između oružara i članova, da se vidi što tko smije.
- **Mreža uključena / isključena** simulira rad bez signala. Radnje idu u red čekanja i šalju se kad se mreža vrati.
- **Vrati na početak** briše sve promjene i vraća početne podatke.

## Uloge

- **Oružar** vidi sve: popis poslova po hitnosti, vrijednost opreme, unos nove opreme, upis pregleda, karantenu i rashod. Izdaje PSA i skupu opremu.
- **Član** vidi svoja zaduženja, može zadužiti na svoje ime opremu koja nije PSA ni skupa, vratiti svoje i prijaviti značajan događaj.

## Pravila koja aplikacija provodi

- Zona 0 (oprema za akciju) se ne posuđuje.
- Rok rashoda PSA opreme teče od datuma proizvodnje. Tekstil i plastika najviše 10 godina, metal bez fiksnog roka, a sve ima godišnji pregled.
- PSA s isteklim pregledom ili vijekom ne može se zadužiti.
- Prijava značajnog događaja odmah stavlja opremu u karantenu.
- Oznaka opreme (`ZB-KKK-NNN`) se nikad ne reciklira.

## Skeniranje

QR na naljepnici sadrži `HGSSZB:<oznaka>`. Skeniranje kamerom koristi čitač ugrađen u preglednik (`BarcodeDetector`), koji postoji u Chromeu na Androidu. Safari na iPhoneu ga nema, pa tamo ostaje ručni unos oznake dok se ne ugradi zasebna biblioteka za čitanje QR koda.

## Otvoreno za pravi poslužitelj

Demo oponaša pravila poslužitelja (`app/main.py`). Dvije stvari treba uskladiti kad se bude radilo na njemu:

1. `/api/razduzi` dopušta članu da zaprimi tuđe zaduženje ako nije PSA. Sučelje to sada ne nudi, ali pravilo treba dodati i na poslužitelj.
2. `/api/oprema` treba prihvatiti polje `pregledao` uz `zadnji_pregled`, inače se kao pregledavatelj upisuje onaj tko unosi opremu.
