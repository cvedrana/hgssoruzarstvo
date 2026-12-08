import { expect } from '@playwright/test';

export const LOZINKA = 'lozinka-za-testove';

// Hvata greške u konzoli i nepozvane iznimke; test na kraju provjerava da ih nema.
export function pratiGreske(page) {
  const greske = [];
  page.on('pageerror', (e) => greske.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) greske.push(`console: ${m.text()}`);
  });
  return greske;
}

export async function prijavi(page, email, lozinka = LOZINKA) {
  await page.goto('/');
  await page.locator('#p_email').fill(email);
  await page.locator('#p_loz').fill(lozinka);
  await page.locator('#p_gumb').click();
  await expect(page.locator('#app')).toBeVisible();
  await expect(page.locator('#view')).not.toBeEmpty();
}

// Otvara karticu kao što bi korisnik: izbornikom na računalu ili donjom trakom i "Više" na mobitelu.
export async function otvori(page, naziv) {
  const nav = page.locator('#nav');
  if (await nav.isVisible()) {
    await nav.getByRole('button', { name: new RegExp(`^${naziv}`) }).click();
    return;
  }
  const traka = page.locator('#tabbar').getByRole('button', { name: new RegExp(`^${naziv}`) });
  if (await traka.count()) { await traka.first().click(); return; }
  await page.locator('#tabbar').getByRole('button', { name: /^Više/ }).click();
  await page.locator('#sheet').getByRole('button', { name: new RegExp(`^${naziv}`) }).first().click();
}

export const poruka = (page) => page.locator('.toast, #toast').last();
