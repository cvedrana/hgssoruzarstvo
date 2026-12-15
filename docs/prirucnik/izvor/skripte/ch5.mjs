import { ctx, login, shot, zatvori, sheet, vise, istakni, cisto, tab, SLIKE, OUT } from './lib.mjs';
const { c, p } = await ctx();
await p.addInitScript(() => { window.print = () => {}; });
await login(p, 'procelnik@test.hr');
const S = sheet(p);
const g = async (t) => { await p.evaluate((t) => go(t), t); await p.waitForTimeout(500); };
await shot(p, 'a-pocetna');
await p.locator('article.posao', { hasText: 'odluku' }).getByRole('button', { name: 'Kreni od prvog' }).click(); await p.waitForTimeout(400);
await shot(p, 'a-odluka', { visina: 1000 });
await S.getByRole('button', { name: /^Odobri/ }).click(); await p.waitForTimeout(1500);
await p.fill('#nb_odg', 'pričekaj proljetni proračun');
await shot(p, 'a-odluka-odbij', { visina: 1000 });
await S.getByRole('button', { name: 'Odbij' }).click(); await p.waitForTimeout(1500);
await g('nabava');
await shot(p, 'a-nabava');
// blagajna
await g('blagajna');
await p.fill('#bl_iznos', '250,00'); await p.dispatchEvent('#bl_iznos', 'input');
await shot(p, 'a-blagajna-pocetno');
await p.click('#bl_spremi'); await p.waitForTimeout(1500);
const forma = async (gumb, iznos, opis, ime, sl, extra) => {
  await p.locator('#view .acts button', { hasText: gumb }).first().click(); await p.waitForTimeout(300);
  await p.fill('#bl_iznos', iznos); await p.dispatchEvent('#bl_iznos', 'input');
  if (extra) await extra();
  if (opis) await p.fill('#bl_opis', opis);
  if (sl) { await p.locator('#bl_racun').setInputFiles(SLIKE + 'racun.jpg'); }
  if (ime) await shot(p, ime);
  await p.click('#bl_spremi'); await p.waitForTimeout(1500);
};
await forma('Uplata', '120,00', 'članarine za 2026.', 'a-uplata');
await forma('Trošak', '48,10', 'gorivo za vozilo, račun 2231', 'a-trosak', true);
await forma('Predujam članu', '150,00', 'tečaj na Sljemenu', 'a-predujam', false, async () => { await p.selectOption('#bl_clan_f', { label: 'Marko Član' }); await p.dispatchEvent('#bl_clan_f', 'change'); });
await shot(p, 'a-blagajna');
// obračun predujma
await p.locator('#view .bl-pred').getByRole('button', { name: 'Obračun' }).click(); await p.waitForTimeout(300);
await p.fill('#bl_iznos', '120,00'); await p.dispatchEvent('#bl_iznos', 'input');
await p.locator('#bl_racun').setInputFiles(SLIKE + 'racun.jpg');
await shot(p, 'a-obracun', { visina: 1000 });
await p.click('#bl_spremi'); await p.waitForTimeout(1500);
await p.locator('#view .bl-pred').getByRole('button', { name: 'Vraćeno' }).click(); await p.waitForTimeout(300);
await shot(p, 'a-vraceno', { visina: 1000 });
await p.click('#bl_spremi'); await p.waitForTimeout(1500);
// popis gotovine
await p.locator('#view .acts button', { hasText: 'Popis gotovine' }).click(); await p.waitForTimeout(300);
await p.fill('#bl_iznos', '351,40'); await p.dispatchEvent('#bl_iznos', 'input');
await p.fill('#bl_opis', 'pronađena kovanica od 2 eura i 50 centi');
await shot(p, 'a-popis');
await p.click('#bl_spremi'); await p.waitForTimeout(1500);
await p.locator('#view .acts button', { hasText: 'Korekcija' }).click(); await p.waitForTimeout(300);
await shot(p, 'a-korekcija');
await p.evaluate(() => closeSheet());
await shot(p, 'a-blagajna-cijela', { visina: 3600 });
// storno i račun
await p.locator('#view .bl-promet tr', { hasText: 'Uplata' }).getByRole('button', { name: 'Storno' }).click(); await p.waitForTimeout(300);
await p.fill('#bl_opis', 'upisano dvaput');
await shot(p, 'a-storno');
await p.evaluate(() => closeSheet());
await p.locator('#view .bl-promet button', { hasText: 'Račun' }).first().click(); await p.waitForTimeout(1200);
await shot(p, 'a-racun');
await p.evaluate(() => closeSheet());
await p.locator('#view button', { hasText: 'Ispiši razdoblje' }).click(); await p.waitForTimeout(1200);
const iz = p.locator('#bl_izv .izvjestaj');
if (await iz.count()) await iz.screenshot({ path: OUT + 'a-blagajna-ispis.png' });
// dežurstva
await g('dezurstva');
await shot(p, 'a-dezurstva');
await p.locator('#view button', { hasText: 'Dodaj dežurstvo' }).click(); await p.waitForTimeout(300);
await p.fill('#dz_tr', '90,00'); await p.fill('#dz_naz', 'Dežurstvo na biciklističkoj utrci'); await p.fill('#dz_sud', 'Ana Članica, Ivo Oružar');
await shot(p, 'a-dezurstvo', { visina: 1000 });
await S.getByRole('button', { name: 'Dodaj dežurstvo' }).click(); await p.waitForTimeout(1500);
// pravo na blagajnu
await g('clanovi');
await p.locator('#view tr', { hasText: 'Ana Članica' }).getByRole('button', { name: 'Uredi' }).click(); await p.waitForTimeout(300);
await istakni(p, p.locator('#sheet label.cb', { hasText: 'Vodi blagajnu' }));
await shot(p, 'a-clan-blagajna', { visina: 1150 });
await cisto(p); await p.evaluate(() => closeSheet());
await vise(p);
await shot(p, 'a-vise', { visina: 1100 });
await c.close();
await zatvori();
