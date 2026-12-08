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
