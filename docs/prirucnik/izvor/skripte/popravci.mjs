import { ctx, login, shot, zatvori, istakni, cisto, tab } from './lib.mjs';
{ const { c, p } = await ctx(); await login(p, 'clan@test.hr');
  await tab(p, 'Oprema'); await p.locator('.seg button', { hasText: 'Popis' }).click(); await p.waitForTimeout(400);
  const plus = (t) => p.locator('.red.gr:has(.plus)', { hasText: t }).first().locator('.plus');
  await plus('Falcon').click(); await p.waitForTimeout(300); await plus('Hiko').click(); await p.waitForTimeout(300);
  await p.evaluate(() => window.scrollTo(0, 0)); await istakni(p, plus('Falcon'));
  await p.evaluate(() => { const e = document.querySelector('.istakni'); window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 300); });
  await shot(p, 'c-plus'); await cisto(p);
  await p.evaluate(() => { KOS = []; kosSpremi(); render(); }); await c.close(); }
{ const { c, p } = await ctx(); await login(p, 'oruzar@test.hr');
  await p.evaluate(() => go('novo')); await p.waitForTimeout(400);
  await p.selectOption('#f_kat', 'POJ'); await p.dispatchEvent('#f_kat', 'change');
  await p.fill('#f_naziv', 'Petzl Falcon Harness'); await p.dispatchEvent('#f_naziv', 'change'); await p.waitForTimeout(400);
  await p.evaluate(() => window.scrollTo(0, 0));
  await shot(p, 'o-unos'); await c.close(); }
await zatvori();
