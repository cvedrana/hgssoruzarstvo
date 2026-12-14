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
    for (const m of tekst[f].matchAll(/^(?:async\s+)?function\s+([\w$]+)\s*\(|^(?:const|let|var)\s+([\w$]+)\s*=/gm)) {
      const ime = m[1] || m[2];
      const n = (sve.match(new RegExp('(?<![\\w$.])' + ime.replace(/\$/g, '\\$') + '(?![\\w$])', 'g')) || []).length;
      if (n <= 1) mrtvo.push(f + ': ' + ime);
    }
  }
  assert.deepEqual(mrtvo, []);
});
