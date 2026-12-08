// Skripte iz index.html dijele jedan globalni opseg. Dvije funkcije istog imena ne javljaju grešku:
// kasnija tiho zamijeni raniju (tako se 8. 12. pokvarilo micanje fotografije iz zadužnice).
// Ovdje se sve skripte, redom kao u index.html, provjere kao jedan modul: u modulu je svako dvostruko
// ime (function, let, const, class) sintaksna greška, pa ga Node prijavi s imenom.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';

const korijen = new URL('../../', import.meta.url);
const citaj = (put) => readFileSync(new URL(put, korijen), 'utf8');
const skripte = [...citaj('index.html').matchAll(/<script\s+src="([^":?]+\.js)(?:\?[^"]*)?"/g)].map(m => m[1]);

test('index.html učitava sve skripte iz js/', () => {
  const uMapi = readdirSync(new URL('js/', korijen)).filter(f => f.endsWith('.js')).map(f => 'js/' + f).sort();
  assert.deepEqual(skripte.filter(s => s.startsWith('js/')).sort(), uMapi, 'svaka datoteka u js/ mora biti u index.html, i obrnuto');
});

test('nijedna skripta ne zadaje globalni var (var smije dvaput, pa ga provjera imena ne bi uhvatila)', () => {
  for (const s of skripte) assert.doesNotMatch(citaj(s), /^var\s/m, s);
});

test('nijedno globalno ime nije zadano dvaput', () => {
  const mapa = mkdtempSync(join(tmpdir(), 'oruzarstvo-'));
  try {
    const put = join(mapa, 'sve-skripte.mjs');
    writeFileSync(put, skripte.map(s => `// ${s}\n` + citaj(s)).join('\n;\n'));
    const r = spawnSync(process.execPath, ['--check', put], { encoding: 'utf8' });
    const greska = (r.stderr || '').split('\n').find(l => /Error/.test(l)) || r.stderr;
    assert.equal(r.status, 0, `Skripte se ne mogu provjeriti zajedno: ${greska}`);
  } finally {
    rmSync(mapa, { recursive: true, force: true });
  }
});

test("u onclick i ostalim on…= atributima nema '${esc(…)}' (vidi js() u jezgra.js)", () => {
  for (const s of skripte.filter(s => s.startsWith('js/'))) {
    const losi = citaj(s).split('\n').map((l, i) => [i + 1, l]).filter(([, l]) => /\bon[a-z]+="[^"]*'\$\{esc\(/.test(l));
    assert.deepEqual(losi.map(([n]) => s + ':' + n), [], 'u atributu on…= vrijednost ide kroz js()');
  }
});
