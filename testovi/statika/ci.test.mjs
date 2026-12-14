import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

// Korak 71: akcije u GitHub Actions prikvačene su na točan commit (oznaka verzije može se pomaknuti), a radni tokovi
// imaju samo dopuštenja koja trebaju.
const mapa = new URL('../../.github/workflows/', import.meta.url);
const tokovi = readdirSync(mapa).filter((f) => f.endsWith('.yml')).map((f) => [f, readFileSync(new URL(f, mapa), 'utf8')]);

test('svaka akcija je prikvačena na commit (40 znakova), uz oznaku verzije u komentaru', () => {
  for (const [f, s] of tokovi) {
    for (const m of s.matchAll(/uses:\s*([^\s#]+)(.*)/g)) {
      assert.match(m[1], /@[0-9a-f]{40}$/, `${f}: ${m[1]} nije prikvačena na commit`);
      assert.match(m[2], /#\s*v\d/, `${f}: ${m[1]} nema oznaku verzije u komentaru`);
    }
  }
});

test('svaki radni tok ima dopuštenja, a objava ih daje po poslu', () => {
  for (const [f, s] of tokovi) assert.match(s, /^permissions:/m, `${f} nema dopuštenja`);
  const objava = tokovi.find(([f]) => f === 'objava.yml')[1];
  assert.match(objava, /^permissions: \{\}$/m);
  // slaganje: configure-pages čita postavke Pagesa (bez toga prva objava pada)
  assert.match(objava, /^  slaganje:[\s\S]*?permissions:\n      contents: read\n      pages: read\n/m);
  assert.match(objava, /^  objava:\n    needs: slaganje\n    runs-on: ubuntu-latest\n    permissions:\n      pages: write\n      id-token: write\n/m);
});

test('ručna objava provjerava da su testovi za taj commit prošli', () => {
  const objava = tokovi.find(([f]) => f === 'objava.yml')[1];
  assert.match(objava, /if: github\.event_name == 'workflow_dispatch'[\s\S]*testovi\.yml\/runs\?head_sha=\$\{\{ github\.sha \}\}&status=success/);
});
