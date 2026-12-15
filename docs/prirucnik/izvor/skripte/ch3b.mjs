import { ctx, login, shot, zatvori, sheet, vise, istakni, cisto, tab, SLIKE, bezKamere } from './lib.mjs';
const { c, p } = await ctx();
await bezKamere(p);
await login(p, 'clan@test.hr');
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
