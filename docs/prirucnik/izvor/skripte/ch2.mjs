import { ctx, login, shot, zatvori, sheet, vise, istakni, cisto, obavGlumi, bezKamere, tab } from './lib.mjs';
const { c, p } = await ctx();
await bezKamere(p);
await login(p, 'clan@test.hr');
await tab(p, 'Oprema'); await p.waitForTimeout(400);
await shot(p, 'z-oprema-vrste');
await p.locator('.seg button', { hasText: 'Popis' }).click(); await p.waitForTimeout(400);
await shot(p, 'z-oprema-popis');
await p.locator('.chips .chip', { hasText: 'Užad' }).click(); await p.waitForTimeout(300);
await p.locator('label.sw input').check(); await p.waitForTimeout(300);
await shot(p, 'z-oprema-filtri');
await p.evaluate(() => { filt = {q: '', zona: '', kat: '', status: '', dost: false, vrsta: ''}; render(); });
await p.fill('.search', 'karabiner'); await p.waitForTimeout(600);
await shot(p, 'z-oprema-trazi');
await p.fill('.search', ''); await p.waitForTimeout(500);
// skupina jednakih komada
await p.fill('.search', 'am\'d'); await p.waitForTimeout(600);
await p.locator('.red.gr', { hasText: '× ' }).first().click(); await p.waitForTimeout(400);
await shot(p, 'z-grupa');
await p.evaluate(() => closeSheet());
await p.fill('.search', ''); await p.waitForTimeout(500);
// kartica sigurnosne opreme
await p.evaluate(() => openItem('ZB-UZE-001')); await p.waitForTimeout(900);
await shot(p, 'z-kartica-uze');
await p.locator('#sheet .sheet-b').evaluate(e => e.scrollTop = 470); await p.waitForTimeout(300);
await shot(p, 'z-kartica-uze-2');
await p.locator('#sheet .sheet-b').evaluate(e => e.scrollTop = e.scrollHeight); await p.waitForTimeout(300);
await shot(p, 'z-kartica-uze-3');
await p.evaluate(() => openItem('ZB-KAC-001')); await p.waitForTimeout(800);
await shot(p, 'z-kartica-kaciga');
await p.evaluate(() => openItem('ZB-RAS-002')); await p.waitForTimeout(800);
await shot(p, 'z-kartica-zona0');
await p.evaluate(() => openItem('ZB-UZE-003')); await p.waitForTimeout(800);
await shot(p, 'z-kartica-kod-drugog');
await p.evaluate(() => closeSheet());
// karta
await p.evaluate(() => go('karta')); await p.waitForTimeout(500);
await shot(p, 'z-karta');
await p.evaluate(() => odaberiMjesto('R-UZE')); await p.waitForTimeout(700);
await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(300);
await shot(p, 'z-karta-mjesto', { visina: 1500 });
// skeniranje
await tab(p, 'Početna'); await p.waitForTimeout(300);
await p.click('#tabbar .tb-scan'); await p.waitForTimeout(1200);
await shot(p, 'z-skeniraj');
await p.evaluate(() => closeSheet());
// obavijesti
await obavGlumi(p);
await vise(p, 'Obavijesti na mobitel');
await shot(p, 'z-obavijesti');
await p.evaluate(() => { OBAV.pretplata = { endpoint: 'x', unsubscribe(){} }; obavijestiForm(); }); await p.waitForTimeout(300);
await shot(p, 'z-obavijesti-ukljucene');
await p.evaluate(() => { OBAV.pretplata = null; closeSheet(); });
// izgled
await vise(p);
await istakni(p, p.locator('#sheet .izgled'));
await shot(p, 'z-izgled');
await cisto(p); await p.evaluate(() => closeSheet());
// veličine (Roba)
await p.evaluate(() => go('roba')); await p.waitForTimeout(400);
await shot(p, 'z-roba-clan');
await p.click('text=Upiši ili promijeni veličine'); await p.waitForTimeout(300);
await shot(p, 'z-velicine');
await p.evaluate(() => closeSheet());
// bez veze
await tab(p, 'Početna');
await c.setOffline(true);
await vise(p, 'Osvježi podatke'); await p.waitForTimeout(2500);
await shot(p, 'z-bez-veze');
await c.setOffline(false);
await c.close();
// svijetli izgled
{ const { c, p } = await ctx('pixel', 'svijetli');
  await login(p, 'clan@test.hr');
  await shot(p, 'z-svijetli');
  await c.close(); }
await zatvori();
