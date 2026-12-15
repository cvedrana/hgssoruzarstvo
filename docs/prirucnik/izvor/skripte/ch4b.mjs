import { ctx, login, shot, zatvori, sheet, vise, istakni, cisto, tab, SLIKE, bezKamere, OUT } from './lib.mjs';
const { c, p } = await ctx();
await bezKamere(p);
await login(p, 'oruzar@test.hr');
const S = sheet(p);
const g = async (t) => { await p.evaluate((t) => go(t), t); await p.waitForTimeout(500); };
// unos
await tab(p, 'Oprema'); await p.locator('.seg button', { hasText: 'Popis' }).click(); await p.waitForTimeout(300);
await istakni(p, p.locator('#view button', { hasText: 'Unos opreme' }));
await shot(p, 'o-oprema-oruzar');
await cisto(p);
await g('novo');
await p.selectOption('#f_kat', 'POJ'); await p.dispatchEvent('#f_kat', 'change');
await p.fill('#f_naziv', 'Petzl Falcon Harness'); await p.dispatchEvent('#f_naziv', 'change'); await p.waitForTimeout(400);
await p.fill('#f_n', '2');
await shot(p, 'o-unos');
await shot(p, 'o-unos-cijela', { visina: 2900 });
// uvoz
await p.locator('#u_dat').setInputFiles(SLIKE + 'uvoz.csv'); await p.waitForTimeout(800);
await p.locator('#view .card', { hasText: 'Uvoz iz tablice' }).screenshot({ path: OUT + 'o-uvoz.png' });
await p.locator('#u_ishod button').click(); await p.waitForTimeout(1800);
// uređivanje
await p.evaluate(() => openItem('ZB-POJ-001')); await p.waitForTimeout(600);
await S.getByRole('button', { name: 'Uredi' }).click(); await p.waitForTimeout(400);
await shot(p, 'o-uredi');
await p.evaluate(() => closeSheet());
// naljepnice
await g('naljepnice');
await shot(p, 'o-naljepnice');
await p.locator('#view .seg button', { hasText: 'Mjesta' }).click(); await p.waitForTimeout(400);
await shot(p, 'o-naljepnice-mjesta');
// roba
await g('roba');
await shot(p, 'o-roba');
await shot(p, 'o-roba-cijela', { visina: 2200 });
await p.locator('#view .zad', { hasText: 'Ana Članica' }).getByRole('button', { name: 'Izdaj' }).click(); await p.waitForTimeout(400);
await shot(p, 'o-roba-izdaj');
await S.locator('#r_izdaj').click(); await p.waitForTimeout(1500);
await p.locator('#view .robaa', { hasText: 'ORT jakna' }).getByRole('button', { name: 'Primka' }).click(); await p.waitForTimeout(300);
await p.fill('#p_kol', '3');
await shot(p, 'o-roba-primka');
await S.getByRole('button', { name: 'Spremi' }).click(); await p.waitForTimeout(1200);
await p.locator('#view .bar button', { hasText: 'Novi artikl' }).click(); await p.waitForTimeout(300);
await p.fill('#a_naziv', 'Softshell hlače');
await p.selectOption('#a_mjera', 'hlace'); await p.dispatchEvent('#a_mjera', 'change');
await shot(p, 'o-roba-artikl');
await p.evaluate(() => closeSheet());
await p.evaluate(() => robaKarton('10000000-0000-4000-8000-000000000003')); await p.waitForTimeout(400);
await shot(p, 'o-roba-karton');
await S.getByRole('button', { name: 'Vrati' }).first().click(); await p.waitForTimeout(300);
await shot(p, 'o-roba-povrat');
await p.evaluate(() => closeSheet());
// nabava
await g('nabava');
await shot(p, 'o-nabava');
await shot(p, 'o-nabava-cijela', { visina: 2600 });
await p.locator('#view button', { hasText: 'Novi zahtjev' }).click(); await p.waitForTimeout(300);
await p.fill('#pl_n', 'Kong Back Up Rope Clamp'); await p.fill('#pl_proiz', 'Kong'); await p.fill('#pl_model', 'Back Up');
await p.selectOption('#pl_kat', 'OSI'); await p.fill('#pl_kol', '2'); await p.fill('#pl_cij', '89'); await p.fill('#pl_nap', 'za drugi sustav osiguranja na tečaju');
await shot(p, 'o-nabava-novi', { visina: 1000 });
await S.getByRole('button', { name: 'Pošalji adminu' }).click(); await p.waitForTimeout(1500);
await p.locator('#view .red', { hasText: 'Petzl Rig' }).getByRole('button', { name: 'Radnje' }).click(); await p.waitForTimeout(300);
await shot(p, 'o-nabava-radnje');
await S.getByRole('button', { name: 'Naručeno' }).click(); await p.waitForTimeout(1500);
await p.locator('#view .red', { hasText: 'Petzl Rig' }).getByRole('button', { name: 'Radnje' }).click(); await p.waitForTimeout(300);
await S.getByRole('button', { name: 'Stiglo, upiši u inventar' }).click(); await p.waitForTimeout(800);
await shot(p, 'o-nabava-stiglo', { ostaviPoruke: true });
await p.locator('#view button', { hasText: /^Spremi$/ }).first().click(); await p.waitForTimeout(1800);
await g('nabava');
await p.locator('#view button', { hasText: 'Dodaj stavku' }).click(); await p.waitForTimeout(300);
await p.fill('#t_naziv', 'Baterije CR123A'); await p.fill('#t_kol', '4'); await p.fill('#t_min', '6'); await p.fill('#t_mjesto', 'ladica 2');
await shot(p, 'o-potrosno');
await p.evaluate(() => closeSheet());
await p.locator('#view button', { hasText: 'Dodaj rok' }).click(); await p.waitForTimeout(300);
await p.fill('#t_naziv', 'Lijekovi u ruksaku prve pomoći'); await p.fill('#t_vrsta', 'sanitetski materijal'); await p.fill('#t_rok', '2027-04-30');
await shot(p, 'o-rok');
await p.evaluate(() => closeSheet());
// članovi i dnevnik
await g('clanovi');
await p.locator('#view tr', { hasText: 'Marko Član' }).getByRole('button', { name: 'Uredi' }).click(); await p.waitForTimeout(300);
await shot(p, 'o-clan-uredi', { visina: 1100 });
await p.evaluate(() => closeSheet());
await p.locator('#view button', { hasText: 'Prikaži dnevnik' }).click(); await p.waitForTimeout(1200);
await p.locator('#view .card', { hasText: 'Dnevnik' }).scrollIntoViewIfNeeded();
await p.locator('#view .card', { hasText: 'Dnevnik' }).screenshot({ path: OUT + 'o-dnevnik-cijeli.png' });
await p.evaluate(() => { const c = [...document.querySelectorAll('#view .card')].find(x => x.querySelector('h2') && x.querySelector('h2').textContent === 'Dnevnik'); window.scrollTo(0, c.getBoundingClientRect().top + scrollY - 80); });
await shot(p, 'o-dnevnik');
// vrijednost, izvještaji
await g('vrijednost');
await shot(p, 'o-vrijednost');
await g('izvjestaji');
await p.locator('#view button', { hasText: 'Prikaži' }).click(); await p.waitForTimeout(1500);
await p.evaluate(() => window.scrollTo(0, 0));
await shot(p, 'o-izvjestaji', { visina: 1400 });
// karta i zone
await g('karta');
await p.locator('#mjp .red', { hasText: 'Zid s užadi' }).getByRole('button', { name: 'Uredi' }).click(); await p.waitForTimeout(300);
await shot(p, 'o-zona');
await p.evaluate(() => closeSheet());
// izbornik oružara, PIN
await vise(p);
await shot(p, 'o-vise');
await p.evaluate(() => closeSheet());
await vise(p, 'PIN za tablet u stanici'); await p.fill('#pin1', '7391'); await p.fill('#pin2', '7391');
await S.getByRole('button', { name: /Spremi PIN|Promijeni PIN/ }).click(); await p.waitForTimeout(1200);
await c.close();
// desktop pogled
{ const { c, p } = await ctx('desk'); await login(p, 'oruzar@test.hr'); await p.evaluate(() => go('pregledi')); await p.waitForTimeout(600); await shot(p, 'o-racunalo'); await c.close(); }
await zatvori();
