import { chromium, devices } from 'playwright';
import { execFileSync } from 'node:child_process';
export const BASE = 'http://127.0.0.1:4485';
export const OUT = new URL('../snimke/', import.meta.url).pathname;
export const sql = (n) => execFileSync('psql', ['-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-d', 'prirucnik', '-c', n], { encoding: 'utf8' }).trim();
export const DEV = {
  pixel: { viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: devices['Pixel 7'].userAgent },
  tablet: { viewport: { width: 1138, height: 712 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1.5 },
  desk: { viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1.5 },
};
let BR = null;
export async function ctx(dev = 'pixel', theme = 'tamni') {
  if (!BR) BR = await chromium.launch({ channel: 'chrome', args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const c = await BR.newContext({ ...DEV[dev], locale: 'hr-HR', timezoneId: 'Europe/Zagreb', serviceWorkers: 'block' });
  await c.addInitScript((t) => { try { localStorage.setItem('oruzarna_izgled', t); localStorage.setItem('oruzarna_obavijesti_ne_v1', String(Date.now())); } catch (e) {} }, theme);
  const p = await c.newPage();
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  return { c, p };
}
export async function zatvori() { if (BR) await BR.close(); BR = null; }
export async function login(p, email, loz = 'lozinka-za-testove') {
  await p.goto(BASE + '/');
  await p.fill('#p_email', email);
  await p.fill('#p_loz', loz);
  await p.click('#p_gumb');
  await p.waitForSelector('#app', { state: 'visible' });
  await p.waitForTimeout(900);
}
// ukloni poruke na dnu, makni istaknuće
export async function cisto(p) {
  await p.evaluate(() => { document.querySelectorAll('.toast').forEach(t => t.remove()); document.querySelectorAll('.istakni').forEach(e => e.classList.remove('istakni')); });
}
// istakni element: zlatni zaobljeni obrub
export async function istakni(p, loc) {
  await p.addStyleTag({ content: '.istakni{outline:3px solid #ff9f1a!important;outline-offset:3px!important;border-radius:12px;box-shadow:0 0 0 7px rgba(255,159,26,.28)!important}' });
  await loc.first().evaluate(e => e.classList.add('istakni'));
}
export async function shot(p, name, opt = {}) {
  const vp = p.viewportSize();
  if (opt.visina) { await p.setViewportSize({ width: vp.width, height: opt.visina }); await p.waitForTimeout(300); }
  await p.waitForTimeout(opt.cekaj ?? 450);
  if (!opt.ostaviPoruke) await p.evaluate(() => document.querySelectorAll('.toast').forEach(t => t.remove()));
  if (!opt.fokus) await p.evaluate(() => { const a = document.activeElement; if (a && a !== document.body) a.blur(); });
  const o = { path: OUT + name + '.png' };
  if (opt.full) o.fullPage = true;
  if (opt.clip) o.clip = opt.clip;
  if (opt.el) await opt.el.screenshot({ path: o.path }); else await p.screenshot(o);
  if (opt.visina) { await p.setViewportSize(vp); await p.waitForTimeout(200); }
  return o.path;
}
// glumi podršku za obavijesti (u testnom pregledniku nema push servisa)
export async function obavGlumi(p) {
  await p.evaluate(() => { window.obavStanje = function(){ OBAV.podrzano = true; OBAV.ios = false; OBAV.samostalno = true; OBAV.dozvola = 'default'; }; obavStanje(); });
}
// kamera odbijena: list skeniranja ostaje s ručnim upisom
export async function bezKamere(p) {
  await p.addInitScript(() => { if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = () => Promise.reject(Object.assign(new Error('x'), { name: 'NotAllowedError' })); });
}
export const sheet = (p) => p.locator('#sheet');
// lažni javni ključ za obavijesti, samo da sučelje pokaže gumb "Uključi obavijesti"
export async function sVapid(p) {
  await p.route('**/config.js', (r) => r.fulfill({ contentType: 'application/javascript', body: 'window.ORUZARNA = { SUPABASE_URL: location.origin, SUPABASE_KEY: "testni-javni-kljuc-za-lokalne-testove", VAPID_JAVNI: "BElazniKljucZaPrirucnikAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA" };' }));
}
export const tab = (p, ime) => p.locator('#tabbar').getByRole('button', { name: ime, exact: false }).first().click();
export async function vise(p, stavka) {
  await p.locator('#tabbar button', { hasText: 'Više' }).click();
  await p.waitForTimeout(250);
  if (stavka) { await p.locator('#sheet .vise button', { hasText: stavka }).first().click(); await p.waitForTimeout(400); }
}
export const SLIKE = new URL('./slike/', import.meta.url).pathname;
