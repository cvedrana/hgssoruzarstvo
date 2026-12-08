import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { prijavi } from './pomoc.mjs';

// Obrazac za prvu lozinku pripada jednom članu: nakon odjave sljedeći ne vidi tuđu adresu ni upisano.
const sql = (naredba) => execFileSync('psql', ['-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-d', process.env.TEST_BAZA, '-c', naredba], { encoding: 'utf8' }).trim();

test('nakon odjave sljedeći član ne vidi tuđi obrazac za prvu lozinku', async ({ page }) => {
  sql(`update public.clanovi set mora_promijeniti_lozinku = true where email in ('clan@test.hr', 'oruzar@test.hr')`);
  try {
    await prijavi(page, 'clan@test.hr');
    await expect(page.locator('#n_email')).toHaveValue('clan@test.hr');
    await page.locator('#n_loz1').fill('tuda-lozinka-123');
    await page.getByRole('button', { name: 'Odjava' }).click();
    await page.locator('#pot_da').click();
    await prijavi(page, 'oruzar@test.hr');
    await expect(page.locator('#n_email')).toHaveValue('oruzar@test.hr');
    await expect(page.locator('#n_loz1')).toHaveValue('');
    await expect(page.locator('#n_loz1')).toBeFocused();
    await expect(page.locator('#kos')).toBeHidden();
  } finally {
    sql(`update public.clanovi set mora_promijeniti_lozinku = false where email in ('clan@test.hr', 'oruzar@test.hr')`);
  }
});

test('promjena lozinke u izborniku ima svoja polja i ne smeta obrascu za prvu lozinku', async ({ page }) => {
  await prijavi(page, 'clan@test.hr');
  await page.locator('#tabbar').getByRole('button', { name: /^Više/ }).click();
  await page.locator('#sheet').getByRole('button', { name: 'Promijeni lozinku' }).click();
  await expect(page.locator('#m_loz1')).toBeVisible();
  await expect(page.locator('#n_loz1')).toHaveCount(0);
  await page.locator('#sheet').getByRole('button', { name: 'Odustani' }).click();
});
