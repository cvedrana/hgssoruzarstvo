import { ctx, login, shot, zatvori, BASE, sheet, vise, istakni, cisto, sql } from './lib.mjs';
// 1. Prijava
{ const { c, p } = await ctx();
  await p.goto(BASE + '/'); await p.waitForSelector('#p_email');
  await p.fill('#p_email', 'clan@test.hr'); await p.fill('#p_loz', 'lozinka-za-testove');
  await shot(p, 'u-prijava');
  await p.fill('#p_loz', '');
  await istakni(p, p.locator('.prijava-alt a'));
  await shot(p, 'u-prijava-poveznica');
  await cisto(p);
  await p.click('.prijava-alt a'); await p.waitForSelector('#p_kod');
  await p.fill('#p_kod', '123456');
  await shot(p, 'u-kod');
  await c.close(); }
// 2. Novi član (oružar) pa prva prijava s početnom lozinkom
sql(`delete from clanovi where email='iva.novak@test.hr'; delete from auth.users where email='iva.novak@test.hr'`);
{ const { c, p } = await ctx();
  await login(p, 'oruzar@test.hr');
  await p.evaluate(() => go('clanovi')); await p.waitForTimeout(400);
  await p.click('text=Dodaj člana'); await p.waitForTimeout(300);
  await p.fill('#c_ime', 'Iva Novak'); await p.fill('#c_email', 'iva.novak@test.hr');
  await p.selectOption('#c_spol', 'Z'); await p.fill('#c_loz', 'pocetna-lozinka-2026');
  await shot(p, 'o-clan-novi');
  await sheet(p).getByRole('button', { name: 'Spremi' }).click(); await p.waitForTimeout(1200);
  await shot(p, 'o-clanovi', { full: false });
  await c.close(); }
{ const { c, p } = await ctx();
  await login(p, 'iva.novak@test.hr', 'pocetna-lozinka-2026');
  await shot(p, 'u-prva-lozinka');
  await p.fill('#n_loz1', 'moja-nova-lozinka-1'); await p.fill('#n_loz2', 'moja-nova-lozinka-1');
  await p.click('.prva-lozinka button[type=submit]'); await p.waitForTimeout(1500);
  await c.close(); }
// 3. Izbornik Više, promjena lozinke, odjava (članica)
{ const { c, p } = await ctx();
  await login(p, 'clan@test.hr');
  await shot(p, 'z-pocetna-clan');
  await shot(p, 'z-pocetna-clan-cijela', { visina: 1500 });
  await vise(p);
  await shot(p, 'u-vise-clan');
  await sheet(p).locator('.vise button', { hasText: 'Promijeni lozinku' }).click(); await p.waitForTimeout(300);
  await shot(p, 'u-lozinka');
  await p.evaluate(() => closeSheet());
  await vise(p, 'Odjava');
  await shot(p, 'u-odjava');
  await c.close(); }
await zatvori();
