import { test, expect } from '@playwright/test';
import { prijavi, otvori } from './pomoc.mjs';

test('datum se osvježi kad je aplikacija otvorena preko ponoći', async ({ page }) => {
  const sad = new Date();
  const prije = new Date(sad.getFullYear(), sad.getMonth(), sad.getDate(), 23, 58);
  await page.clock.install({ time: prije });
  await prijavi(page, 'clan@test.hr');
  const danas = prije.toLocaleDateString('hr-HR', { weekday: 'long', day: 'numeric', month: 'long' });
  await expect(page.locator('#view')).toContainText(new RegExp(danas, 'i'));

  await page.clock.fastForward('05:00');
  await otvori(page, 'Oprema');
  await otvori(page, 'Početna');
  const sutra = new Date(prije.getTime() + 5 * 60_000).toLocaleDateString('hr-HR', { weekday: 'long', day: 'numeric', month: 'long' });
  await expect(page.locator('#view')).toContainText(new RegExp(sutra, 'i'));
});
