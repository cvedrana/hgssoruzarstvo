// Korak 52: broj i riječ uz njega slažu se po hrvatskoj gramatici (1 godinu, 3 godine, 5 godina). Ovi oblici prije su
// broj lijepili uz uvijek isti oblik riječi („3 listova“, „kroz 3 godina“), pa se sad traže kroz brojRijec ili komada.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const LOSE = [
  [/\$\{[^}]+\} godina\b/, 'broj uz „godina“'],
  [/" godina\."/, 'broj uz „godina.“'],
  [/" redova se preskače"/, 'broj uz „redova“'],
  [/\? "list" : "listova"/, '„list“ ili „listova“, bez „lista“'],
  [/\? "stavka" : "stavki"/, '„stavka“ ili „stavki“, bez „stavke“'],
  [/\? " člana" : " članova"/, '„člana“ ili „članova“'],
  [/<span class="foot">komada u uporabi/, 'uvijek „komada“'],
];
test('broj i riječ uz njega slažu se u broju (1 komad, 3 lista, 5 godina)', () => {
  const nadeno = [];
  for (const f of readdirSync('js').filter((x) => x.endsWith('.js'))) {
    readFileSync('js/' + f, 'utf8').split('\n').forEach((red, n) => {
      for (const [uzorak, opis] of LOSE) if (uzorak.test(red)) nadeno.push(`${f}:${n + 1}: ${opis}`);
    });
  }
  assert.deepEqual(nadeno, []);
});
