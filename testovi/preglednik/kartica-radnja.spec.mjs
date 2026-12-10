import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { prijavi, pratiGreske } from './pomoc.mjs';

// Korak 50: kartica komada vodi oružara na pravu radnju: istekao vijek → Rashoduj, istekao servis → Upiši servis,
// a zaduženje koje kasni je označeno.
const sql = (n) => execFileSync('psql', ['-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-d', process.env.TEST_BAZA, '-c', n], { encoding: 'utf8' }).trim();

test('kartica: istekao vijek, istekao servis i kašnjenje vode na pravu radnju', async ({ page }) => {
  const greske = pratiGreske(page);
  sql(`update public.oprema set dat_proiz = date '2010-01-01' where id = 'ZB-UZE-003';
    update public.oprema set servis_do = current_date - 1 where id = 'ZB-RAS-002';
    insert into public.zaduzenja (oprema_id, clan_id, clan_ime, status, rok, od) values
      ('ZB-RAS-001', '10000000-0000-4000-8000-000000000003', 'Ana Članica', 'AKTIVNO', current_date - 3, current_date - 9)`);
  try {
    await prijavi(page, 'oruzar@test.hr');
    const glavno = page.locator('#sheet .glavno > .btn').first();
    await page.evaluate(() => openItem('ZB-UZE-003'));
    await expect(glavno).toHaveText('Rashoduj');
    await page.evaluate(() => openItem('ZB-RAS-002'));
    await expect(glavno).toHaveText('Upiši servis');
    await page.evaluate(() => openItem('ZB-RAS-001'));
    await expect(page.locator('#sheet .note.w')).toContainText('Kasni 3 d.');
    expect(greske).toEqual([]);
  } finally {
    sql(`update public.oprema set dat_proiz = date '2023-01-01' where id = 'ZB-UZE-003';
      update public.oprema set servis_do = null where id = 'ZB-RAS-002';
      delete from public.zaduzenja where oprema_id = 'ZB-RAS-001' and status = 'AKTIVNO'`);
  }
});
