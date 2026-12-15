import { test, expect } from '@playwright/test';
import { prijavi } from './pomoc.mjs';

// Usporedba izgleda (korak 74): osam zaslona u tamnom i svijetlom izgledu uspoređuje se sa snimkama u repozitoriju
// (0-zasloni.spec.mjs-snapshots/). Ime počinje s 0, da se snima prvo, na svježim testnim podacima.
//
// Snimke su s GitHubovog stroja (Linux, Chromium iz Playwrighta), pa se uspoređuju samo u CI-ju: na Macu se fontovi
// i Chrome crtaju malo drukčije. Kad se izgled namjerno promijeni: obriši snimke koje se mijenjaju i pošalji promjenu.
// CI tada padne i nove snimke stavi u prilog "playwright-izvjestaj" (mapa testovi/preglednik/0-zasloni.spec.mjs-snapshots);
// pregledaj ih, dodaj u repozitorij i pošalji ponovno.
// ZASLONI_LOKALNO=1 snima i uspoređuje i na Macu (snimke -darwin.png ne idu u repozitorij, vidi .gitignore).
test.skip(!process.env.ZASLONI_LOKALNO && (!process.env.CI || process.platform !== 'linux'), 'snimke zaslona uspoređuju se samo u CI-ju (Linux)');

// Datumi u testnim podacima računaju se od današnjeg dana, pa se svaki dan mijenjaju. Prije snimanja zamijene se istim
// tekstom (izgled ostaje isti), da usporedba gleda izgled, a ne kalendar. Vremenska crta pregleda (svg.zig) se pomiče
// s godinama, pa je prekrivena.
async function ujednaciDatume(page) {
  await page.evaluate(() => {
    const zamjene = [
      [/(Ponedjeljak|Utorak|Srijeda|Četvrtak|Petak|Subota|Nedjelja), \d{1,2}\. \p{L}+/gu, 'Srijeda, 11. studenoga'],
      [/\b\d{1,2}\. (siječnja|veljače|ožujka|travnja|svibnja|lipnja|srpnja|kolovoza|rujna|listopada|studenoga|prosinca)/gu, '11. studenoga'],
      [/\b\d{1,2}\. ?\d{1,2}\. ?\d{4}\./g, '11. 11. 2026.'],
      [/\b\d{1,2}\. ?\d{1,2}\./g, '11. 11.'],
      [/\b\d{4}-\d{2}-\d{2}\b/g, '2026-11-11'],
      [/\b(za|prije|kasni|još) \d+\b/g, '$1 11'],
      [/\b\d+ (dan|dana|d)\b/g, '11 $1'],
    ];
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      let t = n.nodeValue; for (const [r, z] of zamjene) t = t.replace(r, z);
      if (t !== n.nodeValue) n.nodeValue = t;
    }
    document.querySelectorAll('input[type=date]').forEach((i) => { i.value = '2026-11-11'; });
  });
}
async function snimi(page, ime) {
  await page.evaluate(() => document.fonts.ready);
  await ujednaciDatume(page);
  await expect(page).toHaveScreenshot(ime + '.png', { fullPage: false, mask: [page.locator('.toast, #toast, svg.zig')], maxDiffPixelRatio: 0.01 });
}

for (const izgled of ['tamni', 'svijetli']) {
  test.describe(`izgled ${izgled}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.addInitScript((i) => { try { localStorage.setItem('oruzarna_izgled', i); } catch (e) {} }, izgled);
    });

    test(`prijava (${izgled})`, async ({ page }) => {
      await page.goto('/');
      await expect(page.locator('#p_email')).toBeVisible();
      await snimi(page, `prijava-${izgled}`);
    });

    test(`član: Početna i Oprema (${izgled})`, async ({ page }) => {
      await prijavi(page, 'clan@test.hr');
      await snimi(page, `clan-pocetna-${izgled}`);
      await page.evaluate(() => go('oprema'));
      await expect(page.locator('#view input.search')).toBeVisible();
      await snimi(page, `clan-oprema-${izgled}`);
    });

    test(`oružar: Početna, kartica komada, Pregledi, Roba, Nabava (${izgled})`, async ({ page }) => {
      await prijavi(page, 'oruzar@test.hr');
      await snimi(page, `oruzar-pocetna-${izgled}`);
      await page.evaluate(() => openItem('ZB-UZE-001'));
      await expect(page.locator('#sheet')).toBeVisible();
      await snimi(page, `kartica-komada-${izgled}`);
      await page.evaluate(() => closeSheet());
      for (const [tab, ime] of [['pregledi', 'pregledi'], ['roba', 'roba'], ['nabava', 'nabava']]) {
        await page.evaluate((t) => { go(t); window.scrollTo(0, 0); }, tab);
        await expect(page.locator('#view')).not.toBeEmpty();
        await snimi(page, `${ime}-${izgled}`);
      }
    });
  });
}
