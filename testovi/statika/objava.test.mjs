// Objava na GitHub Pages smije objaviti samo kod koji je prošao testove na grani main ovog repozitorija.
// Testovi se pokreću i za pull requestove iz forka, a grana u forku također se može zvati "main".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const yml = readFileSync(new URL('../../.github/workflows/objava.yml', import.meta.url), 'utf8');
const uvjet = (yml.match(/^ {4}if:\s*>-?\n((?: {6}.*\n)+)/m)?.[1] ?? yml.match(/^ {4}if:\s*(.+)$/m)?.[1] ?? '').replace(/\s+/g, ' ');

test('objava čeka uspješne testove', () => {
  assert.match(uvjet, /workflow_run\.conclusion == 'success'/);
});

test('objavu ne može pokrenuti pull request, ni iz forka', () => {
  assert.match(uvjet, /workflow_run\.event == 'push'/);
  assert.match(uvjet, /workflow_run\.head_branch == 'main'/);
  assert.match(uvjet, /workflow_run\.head_repository\.full_name == github\.repository/);
});

test('objavljena stranica smije se spajati samo na Supabase projekt iz config.js', () => {
  assert.match(yml, /sed -i "s#https:\/\/\\\*\\\.supabase\\\.co#\$H#g" _site\/index\.html/);
  assert.match(readFileSync(new URL('../../index.html', import.meta.url), 'utf8'), /connect-src 'self' https:\/\/\*\.supabase\.co;/,
    'objava traži ovaj zapis u index.html da bi ga zamijenila');
});
