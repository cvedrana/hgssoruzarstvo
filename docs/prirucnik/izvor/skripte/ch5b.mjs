import { ctx, login, shot, zatvori, sheet, vise, istakni, cisto, tab, SLIKE, OUT } from './lib.mjs';
const { c, p } = await ctx();
await p.addInitScript(() => { window.print = () => {}; });
await login(p, 'procelnik@test.hr');
const S = sheet(p);
const g = async (t) => { await p.evaluate((t) => go(t), t); await p.waitForTimeout(500); };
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
