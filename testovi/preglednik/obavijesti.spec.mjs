import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { prijavi, pratiGreske, poruka } from './pomoc.mjs';

// Korak 72: uključivanje i isključivanje obavijesti na uređaju. Preglednik u testu nema push servis, pa se
// pretplata glumi (dozvola, service worker i pushManager), a sve ostalo ide pravim putem do baze.
const sql = (n) => execFileSync('psql', ['-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-d', process.env.TEST_BAZA, '-c', n], { encoding: 'utf8' }).trim();
const KRAJ = 'https://fcm.googleapis.com/fcm/send/test-uredaj-72';

async function lazniPush(page) {
  // testni poslužitelj daje config.js bez VAPID ključa (posluzitelj.mjs); ovdje se daje javni ključ iz config.js
  await page.route(/\/config\.js(\?|$)/, async (r) => {
    const t = await (await r.fetch()).text();
    await r.fulfill({ contentType: 'application/javascript', body: t.replace('VAPID_JAVNI: ""', 'VAPID_JAVNI: "BCkNseFqdPjysAdIeJANSTTRzkVYMuOIRM3Wl8sonyMrzO8vVGoG-UTlb3_VkRaX2Pe2muQ7frFE9N6vFEwuW-Q"') });
  });
  await page.addInitScript((kraj) => {
    let sub = null;
    window.__pretplata = { trazeno: null, odjavljeno: false };
    const pushManager = {
      getSubscription: async () => sub,
      subscribe: async (o) => {
        window.__pretplata.trazeno = { userVisibleOnly: o.userVisibleOnly, kljuc: o.applicationServerKey.length };
        sub = { endpoint: kraj, toJSON: () => ({ endpoint: kraj, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) } }),
                unsubscribe: async () => { window.__pretplata.odjavljeno = true; sub = null; return true; } };
        return sub;
      },
    };
    const reg = { pushManager };
    Object.defineProperty(Navigator.prototype, 'serviceWorker', { configurable: true,
      get: () => ({ register: async () => reg, ready: Promise.resolve(reg), addEventListener() {} }) });
    window.PushManager = window.PushManager || function () {};
    class N { static permission = 'default'; static async requestPermission() { N.permission = 'granted'; return 'granted'; } }
    window.Notification = N;
  }, KRAJ);
}

test('član uključi obavijesti: pretplata stiže u bazu, a isključivanje je briše', async ({ page }) => {
  const greske = pratiGreske(page);
  sql(`delete from public.obavijesti_pretplate where endpoint = '${KRAJ}'`);
  await lazniPush(page);
  await prijavi(page, 'clan@test.hr');
  await page.evaluate(() => obavijestiForm());
  const spremi = page.waitForResponse((r) => r.url().includes('/rpc/spremi_pretplatu'));
  await page.locator('#sheet').getByRole('button', { name: 'Uključi obavijesti' }).click();
  expect((await spremi).ok()).toBe(true);
  await expect(poruka(page)).toContainText('Obavijesti su uključene na ovom uređaju.');
  expect(await page.evaluate(() => window.__pretplata.trazeno)).toEqual({ userVisibleOnly: true, kljuc: 65 });
  expect(sql(`select p.clan_id = c.id from public.obavijesti_pretplate p, public.clanovi c where p.endpoint = '${KRAJ}' and c.email = 'clan@test.hr'`)).toBe('t');

  // probna obavijest ide u red za tog člana
  const uRedu = () => Number(sql(`select count(*) from public.obavijesti_red r join public.clanovi c on c.id = r.clan_id where c.email = 'clan@test.hr' and r.naslov = 'Obavijesti rade'`));
  const prije = uRedu();
  await page.evaluate(() => obavijestiForm());
  await page.locator('#sheet').getByRole('button', { name: 'Pošalji probnu obavijest' }).click();
  await expect(poruka(page)).toContainText('Probna obavijest je poslana');
  expect(uRedu()).toBe(prije + 1);

  await page.evaluate(() => obavijestiForm());
  await page.locator('#sheet').getByRole('button', { name: 'Isključi na ovom uređaju' }).click();
  await expect(poruka(page)).toContainText('Obavijesti su isključene na ovom uređaju.');
  expect(await page.evaluate(() => window.__pretplata.odjavljeno)).toBe(true);
  expect(sql(`select count(*) from public.obavijesti_pretplate where endpoint = '${KRAJ}'`)).toBe('0');
  expect(greske).toEqual([]);
});

test('zabranjene obavijesti: jasna poruka, ništa se ne sprema', async ({ page }) => {
  await lazniPush(page);
  await page.addInitScript(() => { window.Notification.requestPermission = async () => 'denied'; });
  await prijavi(page, 'clan@test.hr');
  let spremljeno = false;
  page.on('request', (r) => { if (r.url().includes('/rpc/spremi_pretplatu')) spremljeno = true; });
  await page.evaluate(() => obavijestiForm());
  await page.locator('#sheet').getByRole('button', { name: 'Uključi obavijesti' }).click();
  await expect(poruka(page)).toContainText('Obavijesti su zabranjene u postavkama');
  expect(spremljeno).toBe(false);
});
