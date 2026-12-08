import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { prijavi, otvori, pratiGreske } from './pomoc.mjs';

// Servis s rokom: istekao servis ne izdaje se i javlja se na Početnoj; upis servisa postavlja novi rok.
const sql = (naredba) => execFileSync('psql', ['-X', '-q', '-v', 'ON_ERROR_STOP=1', '-d', process.env.TEST_BAZA, '-c', naredba], { encoding: 'utf8' });

test('oružar vidi istekao servis i upisuje novi', async ({ page }) => {
  const greske = pratiGreske(page);
  sql(`update public.oprema set servis_do = public.danas() - 3 where id = 'ZB-RAS-001'`);
  try {
    await prijavi(page, 'oruzar@test.hr');
    await expect(page.locator('#view')).toContainText('istekao servis');
    await page.evaluate(() => openItem('ZB-RAS-001'));
    const sheet = page.locator('#sheet');
    await expect(sheet).toContainText('Ne može na zadužnicu: rok servisa je istekao.');
    await sheet.getByRole('button', { name: 'Upiši servis' }).click();
    await page.locator('#s_nap').fill('Zamijenjena baterija');
    const zaGodinu = await page.evaluate(() => iso(365));
    await page.locator('#s_do').fill(zaGodinu);
    await page.getByRole('button', { name: 'Spremi servis' }).click();
    await expect(sheet).toContainText('Sljedeći servis');
    await expect(sheet).not.toContainText('rok servisa je istekao');
    await expect(sheet).toContainText('Zamijenjena baterija');
    expect(greske).toEqual([]);
  } finally {
    sql(`update public.oprema set servis_do = null where id = 'ZB-RAS-001'`);
    sql(`delete from public.dogadaji where oprema_id = 'ZB-RAS-001' and vrsta = 'SERVIS'`);
  }
});
