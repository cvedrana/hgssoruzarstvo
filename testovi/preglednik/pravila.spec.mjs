import { test, expect } from '@playwright/test';
import { prijavi } from './pomoc.mjs';

// Pravila samo u bazi (korak 33 plana): koji pregled vrijedi i koliko dugo, rok uporabe i može li se komad posuditi
// računa baza (pogled oprema_stanje). Aplikacija to samo prikazuje, pa se ovdje odgovor baze namjerno mijenja:
// aplikacija mora pokazati ono što je baza rekla, a ne izračunati svoje.
test.use({ serviceWorkers: 'block' });
const STANJE = /\/rest\/v1\/rpc\/stanje/;
async function promijeniStanje(page, izmjena) {
  await page.route(STANJE, async (r) => {
    const odg = await r.fetch(); const s = await odg.json();
    izmjena(s);
    await r.fulfill({ response: odg, json: s });
  });
}
const komad = (s, id) => s.oprema.find((o) => o.id === id);

test('razlog zbog kojeg se komad ne posuđuje dolazi iz baze', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  await promijeniStanje(page, (s) => { komad(s, 'ZB-RAS-001').zapreka = 'Opoziv proizvođača'; });
  try {
    await page.evaluate(() => osvjezi());
    await page.evaluate(() => openItem('ZB-RAS-001'));
    await expect(page.locator('#sheet .pill').first()).toHaveText('Na mjestu');
    await expect(page.locator('#sheet')).toContainText('Ne može na zadužnicu: opoziv proizvođača.');
  } finally {
    await page.unroute(STANJE);
  }
});

test('datum sljedećeg pregleda i razlog za sigurnosnu opremu dolaze iz baze', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  const za100 = await page.evaluate(() => iso(100));
  await promijeniStanje(page, (s) => {
    komad(s, 'ZB-UZE-001').slj_pregled = za100;                // baza kaže drukčije nego "zadnji pregled + 12 mjeseci"
    const k = komad(s, 'ZB-UZE-003'); k.psa_razlog = 'Opoziv proizvođača'; k.zapreka = 'Opoziv proizvođača';
  });
  try {
    await page.evaluate(() => osvjezi());
    await page.evaluate(() => openItem('ZB-UZE-001'));
    await expect(page.locator('#sheet')).toContainText('sljedeći ' + await page.evaluate((d) => fmt(d), za100));
    await page.evaluate(() => openItem('ZB-UZE-003'));
    await expect(page.locator('#sheet .pill').filter({ hasText: 'Opoziv proizvođača' })).toBeVisible();   // nije za uporabu
  } finally {
    await page.unroute(STANJE);
  }
});

test('spremljeni podaci bez razloga iz baze (stariji oblik) ne prikazuju se, nego se učitaju svježi', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('oruzarna_podaci_v1'));
    s.d.oprema.forEach((o) => { delete o.zapreka; delete o.psa_razlog; delete o.slj_pregled; delete o.rok_rashoda; });
    localStorage.setItem('oruzarna_podaci_v1', JSON.stringify(s));
  });
  let pusti; const vrata = new Promise((k) => { pusti = k; });
  await page.route(STANJE, async (r) => { await vrata; await r.continue().catch(() => {}); });
  try {
    await page.reload();
    await expect(page.locator('#view .posao')).toHaveCount(0);   // bez razloga iz baze sva bi sigurnosna oprema bila "bez pregleda"
    pusti();
    await expect(page.locator('#view .posao').first()).toBeVisible();
    expect(await page.evaluate(() => byId('ZB-UZE-001').sljPregl)).toBeTruthy();
  } finally {
    pusti();
    await page.unroute(STANJE);
  }
});

// Pregled PR-a #66
test('komplet kojemu je dio istekao od učitavanja nije dostupan ni sa starim podacima', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  const [danas, zaGodinu] = await page.evaluate(() => {
    const k = byId('ZB-KPL-001'), prije = zapreka(k), stari = TODAY;
    TODAY = new Date(TODAY.getTime() + 400 * 864e5);   // podaci su od danas, a na uređaju je prošlo 400 dana
    try { return [prije, zapreka(k)]; } finally { TODAY = stari; }
  });
  expect(danas).toBe('');
  expect(zaGodinu).toBe('U kompletu je oprema koja nije za uporabu');
});

test('baza koja još nije ažurirana: aplikacija ne nudi posudbu i ne kaže da sigurnosna oprema nema pregled', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  await promijeniStanje(page, (s) => s.oprema.forEach((o) => { delete o.zapreka; delete o.psa_razlog; delete o.slj_pregled; delete o.rok_rashoda; }));
  try {
    await page.evaluate(() => osvjezi());
    await page.evaluate(() => openItem('ZB-RAS-002'));   // oprema za akciju se ne posuđuje
    await expect(page.locator('#sheet .sheet-h')).toContainText('ZB-RAS-002');
    await expect(page.locator('#sheet').getByRole('button', { name: 'Dodaj u zadužnicu' })).toHaveCount(0);
    await page.evaluate(() => openItem('ZB-UZE-001'));
    await expect(page.locator('#sheet')).toContainText('Stanje nije poznato');
    await expect(page.locator('#sheet')).not.toContainText('Nema pregleda');
  } finally {
    await page.unroute(STANJE);
  }
});
