// Skripte iz index.html dijele jedan globalni opseg. Dvije funkcije istog imena ne javljaju grešku:
// kasnija tiho zamijeni raniju (tako se 8. 12. pokvarilo micanje fotografije iz zadužnice).
// Ovdje se sve skripte, redom kao u index.html, provjere kao jedan modul: u modulu je svako dvostruko
// ime (function, let, const, class) sintaksna greška, pa ga Node prijavi s imenom i retkom.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';

const korijen = new URL('../../', import.meta.url);
const skripte = [...readFileSync(new URL('index.html', korijen), 'utf8').matchAll(/<script src="(js\/[^"?]+\.js)/g)].map(m => m[1]);

test('index.html učitava skripte iz js/', () => {
  assert.ok(skripte.length >= 10, `nađeno samo ${skripte.length} skripti`);
});

test('nijedno globalno ime nije zadano dvaput', () => {
  const mapa = mkdtempSync(join(tmpdir(), 'oruzarstvo-'));
  try {
    const put = join(mapa, 'sve-skripte.mjs');
    writeFileSync(put, skripte.map(s => `// ${s}\n` + readFileSync(new URL(s, korijen), 'utf8')).join('\n;\n'));
    const r = spawnSync(process.execPath, ['--check', put], { encoding: 'utf8' });
    const greska = (r.stderr || '').split('\n').find(l => /SyntaxError/.test(l)) || r.stderr;
    assert.equal(r.status, 0, `Dvostruko ime u skriptama: ${greska}`);
  } finally {
    rmSync(mapa, { recursive: true, force: true });
  }
});
