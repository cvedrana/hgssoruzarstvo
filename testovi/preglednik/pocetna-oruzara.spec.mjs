import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { prijavi, pratiGreske } from './pomoc.mjs';

// Korak 51: na oružarevoj Početnoj prvo povrati koji kasne, pa tko čeka (zadužnica, javljen povrat); znak na Početnoj
// broji isto što i naslov; „Zaprimi povrat“ otvara sve komade toga člana, označeno ono zbog čega je kartica.
const sql = (n) => execFileSync('psql', ['-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-d', process.env.TEST_BAZA, '-c', n], { encoding: 'utf8' }).trim();
const ANA = '10000000-0000-4000-8000-000000000003', MARKO = '10000000-0000-4000-8000-000000000004';

test('Početna oružara: tko čeka je gore, znak i naslov se slažu, povrat člana je jedan obrazac', async ({ page }) => {
  const greske = pratiGreske(page);
  sql(`insert into public.zaduzenja (oprema_id, clan_id, clan_ime, status, rok, od) values
      ('ZB-RAS-001', '${ANA}', 'Ana Članica', 'AKTIVNO', current_date - 3, current_date - 9);
    insert into public.zaduzenja (oprema_id, clan_id, clan_ime, status, rok, od, javljen_povrat) values
      ('ZB-RAS-002', '${ANA}', 'Ana Članica', 'AKTIVNO', current_date + 3, current_date - 1, now());
    insert into public.zaduzenja (oprema_id, clan_id, clan_ime, status, rok, zaduznica) values
      ('ZB-UZE-003', '${MARKO}', 'Marko Član', 'ZAHTJEV', current_date + 2, gen_random_uuid())`);
  try {
    await prijavi(page, 'oruzar@test.hr');
    const naslovi = await page.locator('#view .posao .posao-t b').allInnerTexts();
    expect(naslovi[0]).toContain('Ana Članica kasni');
    const iSig = naslovi.findIndex((t) => t.includes('bez važećeg pregleda'));
    expect(naslovi.findIndex((t) => t.includes('Marko Član traži'))).toBeLessThan(iSig);
    expect(naslovi.findIndex((t) => t.includes('Ana Članica javlja povrat'))).toBeLessThan(iSig);
    // redovni zahtjev i javljen povrat su gore, ali nisu hitni (pregled PR-ova #83 do #95)
    const kartica = (t) => page.locator('#view .posao').filter({ hasText: t });
    await expect(kartica('Ana Članica kasni')).toHaveClass(/\bhit\b/);
    await expect(kartica('Marko Član traži')).not.toHaveClass(/\bhit\b/);
    await expect(kartica('Ana Članica javlja povrat')).not.toHaveClass(/\bhit\b/);
    const naslov = await page.locator('#view h2', { hasText: 'za tebe' }).innerText();
    const znak = await page.evaluate(() => TABS.find((t) => t[0] === 'ploca')[2]);
    expect(naslov).toContain(String(znak) + ' ');
    await page.locator('#view .posao').filter({ hasText: 'Ana Članica kasni' }).getByRole('button', { name: 'Zaprimi povrat' }).click();
    const sheet = page.locator('#sheet');
    await expect(sheet.locator('.pov-st')).toHaveCount(2);
    await expect(sheet.locator('.pov-st', { hasText: 'ZB-RAS-001' }).locator('input[type=checkbox]').first()).toBeChecked();
    await expect(sheet.locator('.pov-st', { hasText: 'ZB-RAS-002' }).locator('input[type=checkbox]').first()).not.toBeChecked();
    expect(greske).toEqual([]);
  } finally {
    sql(`delete from public.zaduzenja where oprema_id in ('ZB-RAS-001', 'ZB-RAS-002', 'ZB-UZE-003') and status in ('AKTIVNO', 'ZAHTJEV')`);
  }
});
