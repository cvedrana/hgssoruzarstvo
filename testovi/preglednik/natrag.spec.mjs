import { test, expect } from '@playwright/test';
import { prijavi, otvori, pratiGreske, LOZINKA } from './pomoc.mjs';

// Natrag na Androidu (korak 21 plana): zatvara otvorenu karticu, s druge kartice vraća na Početnu,
// a ne izlazi iz aplikacije. Zatvaranje gumbom ne ostavlja suvišan korak u povijesti.
const natrag = (page) => page.evaluate(() => new Promise((r) => { addEventListener('popstate', () => setTimeout(r, 50), { once: true }); history.back(); }));
const naprijed = (page) => page.evaluate(() => new Promise((r) => { addEventListener('popstate', () => setTimeout(r, 50), { once: true }); history.forward(); }));
// koliko koraka aplikacija drži u povijesti (kartica koja nije Početna i otvoreni list); čeka se da se povijest smiri
const dubina = (page) => page.evaluate(() => (history.state && typeof history.state.oruzarna === 'number') ? history.state.oruzarna : 0);
const pocetna = (page) => expect(page.locator('#view .posao').first()).toBeVisible();
async function otvoriKomad(page) {
  await otvori(page, 'Oprema');
  await page.locator('#view input.search').fill('Edelrid');
  await page.locator('#view .red.gr').first().click();
  await expect(page.locator('#ov')).toHaveClass(/on/);
}

test('Natrag zatvara karticu komada, pa vraća na Početnu, a aplikacija ostaje otvorena', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'oruzar@test.hr');
  await otvori(page, 'Oprema');
  await page.locator('#view input.search').fill('Edelrid');
  await page.locator('#view .red.gr').first().click();
  await expect(page.locator('#ov')).toHaveClass(/on/);
  await natrag(page);
  await expect(page.locator('#ov')).not.toHaveClass(/on/);
  await expect(page.locator('#view input.search')).toBeVisible();   // i dalje na Opremi
  await natrag(page);
  await expect(page.locator('#view .posao').first()).toBeVisible();   // Početna
  await expect(page.locator('#app')).toBeVisible();
  expect(greske).toEqual([]);
});

test('kartica zatvorena gumbom ne ostavlja korak u povijesti', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  await otvori(page, 'Oprema');
  await page.locator('#view input.search').fill('Edelrid');
  await page.locator('#view .red.gr').first().click();
  await page.locator('#sheet button.x').first().click();
  await expect(page.locator('#ov')).not.toHaveClass(/on/);
  await natrag(page);
  await expect(page.locator('#view .posao').first()).toBeVisible();   // jedan Natrag: ravno na Početnu
  await expect(page.locator('#ov')).not.toHaveClass(/on/);
});

test('list koji zamijeni drugi list zatvara se jednim Natrag', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  await page.evaluate(() => { openItem('ZB-UZE-001'); });
  await page.locator('#sheet').getByRole('button', { name: 'Uredi' }).click();   // drugi list u istom unosu povijesti
  await expect(page.locator('#sheet')).toContainText('Uredi opremu');
  await natrag(page);
  await expect(page.locator('#ov')).not.toHaveClass(/on/);
  await expect(page.locator('#app')).toBeVisible();
});

// Nalazi pregleda PR-a #33: tipka Natrag nije smjela izaći iz aplikacije ni zapeti.
test('Više, Pregledi, pa Natrag vraća na Početnu i aplikacija ostaje otvorena', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'oruzar@test.hr');
  await page.locator('#tabbar').getByRole('button', { name: /^Više/ }).click();
  await page.locator('#sheet').getByRole('button', { name: /^Pregledi/ }).click();
  await expect(page.locator('#ov')).not.toHaveClass(/on/);
  await expect.poll(() => dubina(page)).toBe(1);
  await natrag(page);
  await pocetna(page);
  await expect(page.locator('#app')).toBeVisible();
  await expect.poll(() => dubina(page)).toBe(0);
  expect(greske).toEqual([]);
});

test('odredište Početna dok je list otvoren na drugoj kartici: Natrag zatvara list i ništa ne zapne', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'oruzar@test.hr');
  await otvoriKomad(page);
  await expect.poll(() => dubina(page)).toBe(2);
  await page.evaluate(() => otvoriOdrediste('t:ploca'));   // npr. dodir na obavijest "Povrat čeka potvrdu"
  await expect.poll(() => dubina(page)).toBe(1);           // Početna i otvoren list
  await natrag(page);
  await expect(page.locator('#ov')).not.toHaveClass(/on/);
  await pocetna(page);
  await page.evaluate(() => openItem('ZB-UZE-001'));       // list na Početnoj, zatvoren gumbom
  await expect.poll(() => dubina(page)).toBe(1);
  await page.locator('#sheet button.x').first().click();
  await expect.poll(() => dubina(page)).toBe(0);
  await expect(page.locator('#app')).toBeVisible();
  expect(greske).toEqual([]);
});

test('odjava vraća korake u povijesti, a sljedeći korisnik kreće s Početne', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'oruzar@test.hr');
  await otvoriKomad(page);
  await expect.poll(() => dubina(page)).toBe(2);
  await page.evaluate(() => odjavaSad());
  await expect(page.locator('#p_email')).toBeVisible();
  await expect.poll(() => dubina(page)).toBe(0);
  await page.locator('#p_email').fill('clan@test.hr');
  await page.locator('#p_loz').fill(LOZINKA);
  await page.locator('#p_gumb').click();
  await expect(page.locator('#app')).toBeVisible();
  await expect(page.locator('#tabbar button.on')).toContainText('Početna');
  expect(greske).toEqual([]);
});

test('nakon ponovnog učitavanja u povijesti nema praznih koraka', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  await otvoriKomad(page);
  await expect.poll(() => dubina(page)).toBe(2);
  await page.reload();
  await expect(page.locator('#app')).toBeVisible();
  await expect.poll(() => dubina(page)).toBe(0);
  await otvori(page, 'Oprema');
  await natrag(page);
  await pocetna(page);
});

test('računalo: Naprijed nakon Natrag ne mijenja zaslon, a sljedeći Natrag radi', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await prijavi(page, 'oruzar@test.hr');
  await otvoriKomad(page);
  await expect.poll(() => dubina(page)).toBe(2);
  await natrag(page);
  await expect(page.locator('#ov')).not.toHaveClass(/on/);
  await naprijed(page);
  await expect.poll(() => dubina(page)).toBe(1);
  await expect(page.locator('#ov')).not.toHaveClass(/on/);
  await expect(page.locator('#view input.search')).toBeVisible();   // i dalje Oprema
  await natrag(page);
  await pocetna(page);
});

test('poveznica unutar aplikacije otvara komad, a Natrag ga zatvara bez praznog koraka', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'oruzar@test.hr');
  await otvori(page, 'Oprema');
  await expect.poll(() => dubina(page)).toBe(1);
  await page.evaluate(() => { location.hash = '#o=ZB-UZE-001'; });
  await expect(page.locator('#ov')).toHaveClass(/on/);
  await expect.poll(() => dubina(page)).toBe(2);
  await natrag(page);
  await expect(page.locator('#ov')).not.toHaveClass(/on/);
  await expect(page.locator('#view input.search')).toBeVisible();   // Oprema
  await natrag(page);
  await pocetna(page);
  expect(greske).toEqual([]);
});

// Nalazi pregleda PR-a #39.
test('poveznica s naljepnice dok je otvorena prijava: nakon prijave otvara komad, a Natrag radi korak po korak', async ({ page }) => {
  const greske = pratiGreske(page);
  await page.goto('/');
  await expect(page.locator('#p_email')).toBeVisible();
  await page.evaluate(() => { location.hash = '#o=ZB-UZE-001'; });
  await expect.poll(() => page.evaluate(() => location.hash)).toBe('');   // korak poveznice se vrati
  await page.locator('#p_email').fill('oruzar@test.hr');
  await page.locator('#p_loz').fill(LOZINKA);
  await page.locator('#p_gumb').click();
  await expect(page.locator('#ov')).toHaveClass(/on/);                     // odredište se otvori nakon prijave
  await expect(page.locator('#sheet')).toContainText('ZB-UZE-001');
  await expect.poll(() => dubina(page)).toBe(1);
  await natrag(page);
  await expect(page.locator('#ov')).not.toHaveClass(/on/);
  await expect(page.locator('#app')).toBeVisible();
  expect(greske).toEqual([]);
});

test('kartica otvorena iz izbornika Više počinje na vrhu', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  await page.evaluate(() => window.scrollTo(0, 600));
  await page.locator('#tabbar').getByRole('button', { name: /^Više/ }).click();
  await page.locator('#sheet').getByRole('button', { name: /^Pregledi/ }).click();
  await expect.poll(() => dubina(page)).toBe(1);
  await page.waitForTimeout(150);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});
