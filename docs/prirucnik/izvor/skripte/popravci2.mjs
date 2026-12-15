import { ctx, login, shot, zatvori, istakni, cisto, tab } from './lib.mjs';
{ const { c, p } = await ctx(); await login(p, 'oruzar@test.hr');
  await p.evaluate(() => go('novo')); await p.waitForTimeout(400);
  await p.selectOption('#f_kat', 'POJ'); await p.dispatchEvent('#f_kat', 'change');
  await p.fill('#f_naziv', 'Petzl Falcon Harness'); await p.dispatchEvent('#f_naziv', 'change'); await p.waitForTimeout(400);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.addStyleTag({content:'.toasti{display:none!important}'}); await shot(p, 'o-unos'); await c.close(); }
await zatvori();
