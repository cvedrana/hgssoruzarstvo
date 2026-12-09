import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { prijavi, pratiGreske, poruka } from './pomoc.mjs';

// Korak 48: član javlja povrat tamo gdje jest, uz policu s komadom u ruci: sa svoje kartice komada ili skenirajući što
// vraća (način „Vraćam“). Dosad je na svojem komadu imao samo onemogućen gumb „Kod tebe do …“.
const sql = (n) => execFileSync('psql', ['-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-d', process.env.TEST_BAZA, '-c', n], { encoding: 'utf8' }).trim();
const ANA = '10000000-0000-4000-8000-000000000003';
const izdaj = (ids) => sql(`select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-000000000001', 'role', 'authenticated')::text, false);
  set role authenticated; select public.zaduzi_vise(array[${ids.map((x) => `'${x}'`).join(', ')}], '${ANA}', public.danas() + 5, 'Vježba'); reset role;`);
const vrati = (ids) => sql(`delete from public.zaduzenja where oprema_id in (${ids.map((x) => `'${x}'`).join(', ')}) and status = 'AKTIVNO';
  select set_config('oruzarna.rpc', '1', false); update public.oprema set status = 'NA STANJU' where id in (${ids.map((x) => `'${x}'`).join(', ')});`);

test('član javlja povrat sa svoje kartice komada', async ({ page }) => {
  const greske = pratiGreske(page);
  izdaj(['ZB-RAS-001', 'ZB-UZE-003']);
  try {
    await prijavi(page, 'clan@test.hr');
    await page.evaluate(() => openItem('ZB-RAS-001'));
    const sheet = page.locator('#sheet');
    await expect(sheet).toContainText('Kod tebe do');
    await expect(sheet).not.toContainText('Ana Članica ima ovaj komad');
    await sheet.getByRole('button', { name: 'Javi povrat' }).click();
    await expect(sheet.locator('.jp_cb')).toHaveCount(2);
    await expect(sheet.locator('label.cb', { hasText: 'ZB-RAS-001' }).locator('input')).toBeChecked();
    await expect(sheet.locator('label.cb', { hasText: 'ZB-UZE-003' }).locator('input')).not.toBeChecked();
    await sheet.getByRole('button', { name: 'Javi povrat' }).click();
    await expect(poruka(page)).toContainText('Povrat je javljen');
    expect(sql(`select count(*) from public.zaduzenja where clan_id = '${ANA}' and status = 'AKTIVNO' and javljen_povrat is not null`)).toBe('1');
    await page.evaluate(() => openItem('ZB-RAS-001'));
    await expect(sheet.getByRole('button', { name: 'Povrat javljen, čeka oružara' })).toBeDisabled();
    expect(greske).toEqual([]);
  } finally {
    vrati(['ZB-RAS-001', 'ZB-UZE-003']);
  }
});

test('član skenira što vraća (Vraćam), a Gotovo otvara Javi povrat s tim komadima', async ({ page }) => {
  const greske = pratiGreske(page);
  izdaj(['ZB-RAS-001', 'ZB-UZE-003']);
  try {
    await prijavi(page, 'clan@test.hr');
    await page.evaluate(() => scanPrompt());
    const sheet = page.locator('#sheet');
    await sheet.getByRole('button', { name: 'Vraćam' }).click();
    await sheet.locator('#sk_kod').fill('ZB-UZE-002');
    await sheet.getByRole('button', { name: 'Dodaj' }).click();
    await expect(sheet.locator('#sk_niz')).toContainText('nije zadužen na tebe');
    await sheet.locator('#sk_kod').fill('ZB-UZE-003');
    await sheet.getByRole('button', { name: 'Dodaj' }).click();
    await expect(sheet.locator('#sk_niz')).toContainText('1 komad');
    await sheet.getByRole('button', { name: 'Gotovo' }).click();
    await expect(sheet).toContainText('Javi povrat');
    await expect(sheet.locator('label.cb', { hasText: 'ZB-UZE-003' }).locator('input')).toBeChecked();
    await expect(sheet.locator('label.cb', { hasText: 'ZB-RAS-001' }).locator('input')).not.toBeChecked();
    expect(greske).toEqual([]);
  } finally {
    vrati(['ZB-RAS-001', 'ZB-UZE-003']);
  }
});
