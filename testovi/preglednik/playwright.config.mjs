import { defineConfig, devices } from '@playwright/test';

// Testovi dijele jednu bazu i mijenjaju je, pa idu redom.
export default defineConfig({
  testDir: '.',
  testMatch: '*.spec.mjs',
  workers: 1,
  fullyParallel: false,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  reporter: process.env.CI ? [['list'], ['html', { open: 'never', outputFolder: '../../playwright-report' }]] : 'list',
  outputDir: '../../test-results',
  use: {
    baseURL: `http://127.0.0.1:${process.env.TEST_PORT || 4173}`,
    locale: 'hr-HR',
    timezoneId: 'Europe/Zagreb',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'mobitel', testIgnore: 'iphone.spec.mjs', use: { ...devices['Pixel 7'], ...(process.env.CI ? {} : { channel: 'chrome' }) } },
    // iPhone: Safari (WebKit), samo osnovni put kroz aplikaciju (korak 35 plana)
    { name: 'iphone', testMatch: 'iphone.spec.mjs', use: { ...devices['iPhone 13'] } },
  ],
});
