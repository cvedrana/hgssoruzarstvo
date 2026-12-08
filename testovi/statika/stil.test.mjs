// Na papiru vrijede svijetle boje. Ispis ih ima kao zaseban popis, pa se ovdje provjerava
// da je jednak svijetlom izgledu na ekranu (:root[data-tema="svijetla"]).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../../css/aplikacija.css', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const tokeni = (blok) => Object.fromEntries([...blok.matchAll(/(--[a-z0-9-]+|color-scheme)\s*:\s*([^;]+);/g)].map(m => [m[1], m[2].trim()]));
const blok = (od) => { const a = css.indexOf('{', od) + 1; return css.slice(a, css.indexOf('}', a)); };

test('svijetle boje za ispis jednake su svijetlom izgledu', () => {
  const ekran = tokeni(blok(css.indexOf(':root[data-tema="svijetla"]{')));
  const p = css.indexOf('@media print{');
  assert.ok(p > 0, 'nema @media print');
  const ispis = tokeni(blok(css.indexOf(':root{', p)));
  assert.ok(Object.keys(ekran).length > 20, 'svijetli izgled nema tokena');
  assert.deepEqual(ispis, ekran);
});

// Svijetli izgled je za jako sunce: sitni tekst barem 4,5 : 1, oznake stanja i obrub fokusa barem 3 : 1.
const svjetlina = (hex) => {
  const [r, g, b] = hex.replace('#', '').match(/../g).map((x) => parseInt(x, 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const kontrast = (a, b) => { const [x, y] = [svjetlina(a), svjetlina(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

test('svijetli izgled: sitni tekst, oznake stanja i fokus vide se na suncu', () => {
  const t = tokeni(blok(css.indexOf(':root[data-tema="svijetla"]{')));
  for (const [boja, podloga, najmanje] of [
    ['--muted', '--bg', 4.5], ['--faint', '--bg', 4.5], ['--faint', '--surface', 4.5],
    ['--znak', '--bg', 3], ['--znak', '--surface', 3], ['--znak-ok', '--bg', 3], ['--znak-ok', '--surface', 3], ['--fokus', '--surface', 3],
  ]) {
    const k = kontrast(t[boja], t[podloga]);
    assert.ok(k >= najmanje, `${boja} na ${podloga}: ${k.toFixed(2)} : 1, a treba barem ${najmanje} : 1`);
  }
  // oznake i obrubi ne smiju ostati u svijetloj zelenoj ili zlatnoj, koje na bijelom imaju manje od 2 : 1
  assert.doesNotMatch(css, /outline:\s*2px solid var\(--accent\)/);
  assert.doesNotMatch(css, /\.p-(warn|bad)::before\{[^}]*var\(--gold\)/);
});

// Na iPhoneu s početnog zaslona, u svijetlom izgledu, tamna traka ispod sata mora biti iznad zaslona za prijavu,
// inače su bijeli sat i baterija na svijetlom nebu (nalaz pregleda PR-a #38).
test('tamna traka ispod sata je iznad zaslona za prijavu', () => {
  const traka = css.match(/body::before\{[^}]*z-index:(\d+)/), prijava = css.match(/\.prijava-ov\{[^}]*z-index:(\d+)/);
  assert.ok(traka && prijava, 'nema pravila za traku ili prijavu');
  assert.ok(Number(traka[1]) > Number(prijava[1]), `traka ${traka[1]}, prijava ${prijava[1]}`);
});
