import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

// Korak 71: nema funkcija ni globalnih imena koja se nigdje ne koriste (mrtav kod). Ime se broji u svim skriptama,
// index.html (onclick) i sw.js; ime koje se pojavljuje samo u svojoj definiciji je mrtvo.
test('svako globalno ime u js/ negdje se koristi', () => {
  const korijen = new URL('../../', import.meta.url);
  const dat = readdirSync(new URL('js/', korijen)).filter((f) => f.endsWith('.js')).map((f) => 'js/' + f);
  const tekst = Object.fromEntries([...dat, 'index.html', 'sw.js'].map((f) => [f, readFileSync(new URL(f, korijen), 'utf8')]));
  const sve = Object.values(tekst).join('\n');
  const mrtvo = [];
  for (const f of dat) {
    const imena = [...tekst[f].matchAll(/^(?:async\s+)?function\s+([\w$]+)\s*\(/gm)].map((m) => m[1]);
    // const/let s više imena u jednom retku (let a = 1, b = 2): svako ime na vrhu deklaracije
    for (const m of tekst[f].matchAll(/^(?:const|let|var)\s+(.*)$/gm)) {
      let dubina = 0, dio = '';
      for (const z of m[1] + ',') {
        if ('([{'.includes(z)) dubina++; else if (')]}'.includes(z)) dubina--;
        if (z === ',' && dubina === 0) { const n = dio.match(/^\s*([\w$]+)\s*=/); if (n) imena.push(n[1]); dio = ''; } else dio += z;
      }
    }
    for (const ime of imena) {
      const n = (sve.match(new RegExp('(?<![\\w$.])' + ime.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\w$])', 'g')) || []).length;
      if (n <= 1) mrtvo.push(f + ': ' + ime);
    }
  }
  assert.deepEqual(mrtvo, []);
});
