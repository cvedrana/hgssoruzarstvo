import { ctx, login, shot, zatvori, sheet, vise, istakni, cisto, tab, SLIKE, bezKamere } from './lib.mjs';
const { c, p } = await ctx();
await bezKamere(p);
await login(p, 'clan@test.hr');
const plus = (t) => p.locator('.red.gr:has(.plus)', { hasText: t }).first().locator('.plus');
await tab(p, 'Oprema'); await p.locator('.seg button', { hasText: 'Popis' }).click(); await p.waitForTimeout(400);
await p.fill('.search', 'petzl'); await p.waitForTimeout(600);
await plus("I'D S").click(); await p.waitForTimeout(300);
await plus("Am'D").click(); await p.waitForTimeout(300);
await plus("Am'D").click(); await p.waitForTimeout(300);
await plus('Duo S').click(); await p.waitForTimeout(300);
await istakni(p, plus("Am'D"));
await shot(p, 'c-plus');
await cisto(p);
await p.click('#kos button'); await p.waitForTimeout(400);
await p.fill('#k_svrha', 'speleo vježba, Ponikve');
await p.locator('#sheet input[type=file]').first().setInputFiles(SLIKE + 'oprema.jpg'); await p.waitForTimeout(1200);
await shot(p, 'c-zaduznica', { visina: 1250 });
await p.click('#k_izdaj'); await p.waitForTimeout(1800);
await tab(p, 'Početna'); await p.waitForTimeout(400);
await p.evaluate(() => { const c = [...document.querySelectorAll('#view .card')].find(x => x.textContent.includes('Čeka odobrenje')); if (c) c.scrollIntoView({ block: 'center' }); });
await shot(p, 'c-ceka');
await p.locator('#view .card', { hasText: 'Odbijeno' }).last().screenshot({ path: new URL('../snimke/c-odbijeno.png', import.meta.url).pathname });
await tab(p, 'Zadužnice'); await p.waitForTimeout(400);
await shot(p, 'c-moje-zaduznice', { visina: 1600 });
await p.locator('#view .card', { hasText: 'Kod koga je što' }).screenshot({ path: new URL('../snimke/c-kod-koga.png', import.meta.url).pathname });
await p.locator('#view button', { hasText: 'Otkaži zahtjev' }).first().click(); await p.waitForTimeout(300);
await shot(p, 'c-otkazi');
await p.evaluate(() => closeSheet());
await p.locator('#view button', { hasText: 'Dodaj fotografiju' }).first().click(); await p.waitForTimeout(300);
await p.locator('#sheet input[type=file]').first().setInputFiles(SLIKE + 'oprema.jpg'); await p.waitForTimeout(1200);
await shot(p, 'c-dodaj-foto');
await p.evaluate(() => closeSheet());
// kartica vlastitog komada
await p.evaluate(() => openItem('ZB-POJ-002')); await p.waitForTimeout(800);
await shot(p, 'c-kartica-moja');
await p.evaluate(() => closeSheet());
// javi povrat
await tab(p, 'Početna'); await p.waitForTimeout(300);
await p.locator('#view button', { hasText: 'Javi povrat' }).first().click(); await p.waitForTimeout(400);
const cbs = p.locator('#sheet .jp_cb');
const n = await cbs.count();
for (let i = 0; i < n; i++) { const t = await cbs.nth(i).evaluate(e => e.closest('label').textContent); if (!t.includes('Duo S')) await cbs.nth(i).uncheck(); else await cbs.nth(i).check(); }
await p.fill('#jp_nap', 'lampa je na polici 2, baterije su skoro prazne');
await p.locator('#sheet input[type=file]').first().setInputFiles(SLIKE + 'oprema.jpg'); await p.waitForTimeout(1200);
await shot(p, 'c-javi-povrat', { visina: 1100 });
await p.locator('#sheet button', { hasText: 'Javi povrat' }).click(); await p.waitForTimeout(1800);
await shot(p, 'c-povrat-javljen');
// prijava oštećenja
await p.evaluate(() => openItem('ZB-ZIM-001')); await p.waitForTimeout(700);
await sheet(p).getByRole('button', { name: 'Prijavi oštećenje' }).click(); await p.waitForTimeout(300);
await p.selectOption('#g_vrsta', 'Oštećenje');
await p.fill('#g_opis', 'Na vježbi u Kalniku: pukla gumena navlaka na dršci, šiljak je tup.');
await shot(p, 'c-prijava');
await sheet(p).getByRole('button', { name: 'Prijavi i stavi u karantenu' }).click(); await p.waitForTimeout(1500);
await shot(p, 'c-prijava-gotovo', { ostaviPoruke: true });
// roba
await p.evaluate(() => go('roba')); await p.waitForTimeout(400);
await p.click('text=Zatraži robu'); await p.waitForTimeout(300);
await p.selectOption('#r_art', { label: 'ORT jakna' }); await p.waitForTimeout(200);
await p.fill('#r_razlog', 'stara je poderana na laktu');
await shot(p, 'c-roba-zatrazi');
await sheet(p).getByRole('button', { name: 'Pošalji oružaru' }).click(); await p.waitForTimeout(1500);
await shot(p, 'c-roba');
// PIN
await vise(p, 'PIN za tablet u stanici'); await p.waitForTimeout(400);
await p.fill('#pin1', '4826'); await p.fill('#pin2', '4826');
await shot(p, 'c-pin');
await sheet(p).getByRole('button', { name: /Spremi PIN|Promijeni PIN/ }).click(); await p.waitForTimeout(1200);
// skeniranje: način Vraćam
await p.click('#tabbar .tb-scan'); await p.waitForTimeout(800);
await p.locator('#sheet .sk-nacin button', { hasText: 'Vraćam' }).click(); await p.waitForTimeout(300);
await shot(p, 'c-skeniraj-vracam');
await p.evaluate(() => closeSheet());
await c.close();
await zatvori();
