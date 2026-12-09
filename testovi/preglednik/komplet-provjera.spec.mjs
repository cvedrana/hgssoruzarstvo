import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { prijavi, pratiGreske, poruka } from './pomoc.mjs';

// Korak 41: „Komplet je potpun“ je provjera kompleta, a ne pregled. Torbi koja je i sama sigurnosna oprema ne
// produljuje godišnji pregled, a na kartici se vidi kao provjera kompleta.
const sql = (n) => execFileSync('psql', ['-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-d', process.env.TEST_BAZA, '-c', n], { encoding: 'utf8' }).trim();

test('potvrda kompleta na torbi koja je sigurnosna oprema ne produljuje pregled', async ({ page }) => {
  const greske = pratiGreske(page);
  sql(`update public.oprema set psa = true, dat_proiz = date '2023-01-01', vijek = 10 where id = 'ZB-KPL-001';
    insert into public.pregledi (oprema_id, datum, pregledao, nalaz, napomena) values ('ZB-KPL-001', public.danas() - 430, 'Ivo Oružar', 'ISPRAVNO', 'Stari pregled torbe')`);
  try {
    await prijavi(page, 'oruzar@test.hr');
    await page.evaluate(() => openItem('ZB-KPL-001'));
    const sheet = page.locator('#sheet');
    await sheet.getByRole('button', { name: 'Komplet je potpun' }).click();
    await expect(poruka(page)).toContainText('komplet je provjeren i potpun');
    expect(sql(`select nalaz from public.pregledi where oprema_id = 'ZB-KPL-001' order by id desc limit 1`)).toBe('KOMPLET POTPUN');
    expect(sql(`select psa_razlog is not null from public.oprema_stanje where id = 'ZB-KPL-001'`)).toBe('t');
    await page.evaluate(() => openItem('ZB-KPL-001'));
    await expect(sheet).toContainText('Provjera kompleta: potpun');
    await expect(sheet).toContainText('Zadnja provjera kompleta: ' + await page.evaluate(() => fmt(iso(0))));
    await expect(sheet.getByRole('button', { name: 'Dodaj u zadužnicu' })).toHaveCount(0);
    expect(greske).toEqual([]);
  } finally {
    sql(`update public.oprema set psa = false, dat_proiz = null, vijek = 0 where id = 'ZB-KPL-001';
      delete from public.pregledi where oprema_id = 'ZB-KPL-001'`);
  }
});
