import { test, expect } from '@playwright/test';
import { prijavi, otvori, pratiGreske } from './pomoc.mjs';

// Dežurstva (korak 15 plana): upis, izmjena, plaćeno (datum plaćanja upisuje baza), filtri i izvoz.
const list = (page) => page.locator('#sheet');
const kpi = (page, naziv) => page.locator('.kpi').filter({ has: page.locator('.lab', { hasText: new RegExp('^' + naziv + '$') }) }).locator('.val');

test('pročelnik upisuje dežurstvo, označi ga plaćenim i izveze popis', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'procelnik@test.hr');
  await otvori(page, 'Dežurstva');
  await expect(page.locator('#view')).toContainText('Još nema upisanih dežurstava.');

  await page.getByRole('button', { name: 'Dodaj dežurstvo' }).click();
  await list(page).getByRole('button', { name: 'Dodaj dežurstvo' }).click();
  await expect(page.locator('#dz_naz_gr')).toHaveText('Upiši naziv dežurstva.');
  await list(page).locator('#dz_naz').fill('Utrka na Ivanščici');
  await list(page).locator('#dz_tr').fill('0.500');                        // dvosmisleno: nije 500 €
  await list(page).getByRole('button', { name: 'Dodaj dežurstvo' }).click();
  await expect(page.locator('#dz_tr_gr')).toContainText('Trošak upiši u eurima');
  await list(page).locator('#dz_tr').fill('120,50');
  await list(page).locator('#dz_sud').fill('Ana, Marko');
  await list(page).getByRole('button', { name: 'Dodaj dežurstvo' }).click();
  const red = page.locator('#view tr').filter({ hasText: 'Utrka na Ivanščici' });
  await expect(red).toContainText('120,50 €');
  await expect(red).toContainText('čeka');
  await expect(kpi(page, 'Čeka plaćanje')).toHaveText('120,50 €');

  await red.getByRole('button', { name: 'Plaćeno' }).click();
  await expect(red.locator('.pill')).not.toHaveText('čeka');   // datum plaćanja upisuje baza
  await expect(kpi(page, 'Plaćeno')).toHaveText('120,50 €');

  await red.click();
  await list(page).locator('#dz_naz').fill('Utrka na Ivanščici, cilj');
  await list(page).getByRole('button', { name: 'Spremi' }).click();
  await expect(page.locator('#view')).toContainText('Utrka na Ivanščici, cilj');

  await page.locator('#dz_st').selectOption('neplaceno');
  await expect(page.locator('#view')).toContainText('Nema dežurstava za ovaj odabir.');
  await page.locator('#dz_st').selectOption('');
  const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Izvoz u tablicu' }).click()]);
  expect(d.suggestedFilename()).toMatch(/^dezurstva-\d{4}\.xlsx$/);
  expect(greske).toEqual([]);
});

test('plaćeno označeno greškom poništava se jednim dodirom', async ({ page }) => {
  await prijavi(page, 'procelnik@test.hr');
  await otvori(page, 'Dežurstva');
  await page.getByRole('button', { name: 'Dodaj dežurstvo' }).click();
  await page.locator('#dz_naz').fill('Advent u Zlataru');
  await page.locator('#dz_tr').fill('80');
  await page.locator('#sheet').getByRole('button', { name: 'Dodaj dežurstvo' }).click();
  const red = page.locator('#view tr').filter({ hasText: 'Advent u Zlataru' });
  await red.getByRole('button', { name: 'Plaćeno' }).click();
  await page.locator('.toast').filter({ hasText: 'Označeno kao plaćeno.' }).getByRole('button', { name: 'Poništi' }).click();
  await expect(page.locator('.toast').filter({ hasText: 'Plaćanje je poništeno.' })).toBeVisible();
  await expect(red.locator('.pill')).toHaveText('čeka');
});
