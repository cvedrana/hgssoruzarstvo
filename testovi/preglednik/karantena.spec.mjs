import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { prijavi, pratiGreske } from './pomoc.mjs';

// Karantena je zaseban posao na Početnoj, s prijavom; sigurnosna oprema vraća se ispravnim pregledom.
const sql = (naredba) => execFileSync('psql', ['-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-d', process.env.TEST_BAZA, '-c', naredba], { encoding: 'utf8' });

test('karantena na Početnoj i na kartici komada', async ({ page }) => {
  const greske = pratiGreske(page);
  sql(`insert into public.dogadaji (oprema_id, datum, opis, prijavio) values ('ZB-UZE-001', public.danas(), 'Udar kamena na vježbi', 'Ana Članica');
       select set_config('oruzarna.rpc', '1', false); update public.oprema set status = 'KARANTENA' where id = 'ZB-UZE-001';`);
  try {
    await prijavi(page, 'oruzar@test.hr');
    const posao = page.locator('#view .posao').filter({ hasText: 'Karantena' });
    await expect(posao).toContainText('Ana Članica: Udar kamena na vježbi');
    // komad u karanteni nije i među onima "bez važećeg pregleda" (tamo su ZB-UZE-002, ZB-KAC-001 i ZB-KAR-002)
    await expect(page.locator('#view')).toContainText('3 komada bez važećeg pregleda');
    await posao.getByRole('button', { name: 'Pregledaj' }).click();
    const sheet = page.locator('#sheet');
    await expect(sheet).toContainText('Prijava');
    await expect(sheet.getByRole('button', { name: 'Upiši pregled' })).toBeVisible();
    await expect(sheet.getByRole('button', { name: 'Prijavi oštećenje' })).toHaveCount(0);
    await expect(sheet.getByRole('button', { name: 'Vrati u uporabu' })).toHaveCount(0);
    expect(greske).toEqual([]);
  } finally {
    sql(`select set_config('oruzarna.rpc', '1', false); update public.oprema set status = 'NA STANJU' where id = 'ZB-UZE-001';
         delete from public.dogadaji where oprema_id = 'ZB-UZE-001';`);
  }
});
