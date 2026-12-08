// Hrvatski bez zapinjanja (korak 26 plana): česte greške u tekstu aplikacije provjeravaju se u kodu.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const dir = new URL('../../js/', import.meta.url);
const kod = readdirSync(dir).filter((f) => f.endsWith('.js')).map((f) => [f, readFileSync(new URL(f, dir), 'utf8')]);
const nadji = (re) => kod.flatMap(([f, s]) => s.split('\n').map((l, i) => re.test(l) ? `${f}:${i + 1}: ${l.trim().slice(0, 120)}` : null).filter(Boolean));

test('datum iz fmt() već završava točkom, pa iza njega ne ide još jedna', () => {
  assert.deepEqual(nadji(/fmt\([^()]*(\([^()]*\))?[^()]*\)\s*\+\s*"\./), []);
});
test('ime se ne sklanja: nema "zaduženo na Ana Perić"', () => {
  assert.deepEqual(nadji(/zaduženo na "/), []);
});
test('oznaka uz polje slaže se s njim ili je u zagradi', () => {
  assert.deepEqual(nadji(/class="opc">nije obavezno</), []);
});
