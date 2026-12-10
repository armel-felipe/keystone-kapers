const { test, expect } = require('@playwright/test');
const { openGame } = require('./helpers');

test('T00-smoke: harness carrega o jogo e window.KK existe', async ({ page }) => {
  await openGame(page);
  const kk = await page.evaluate(() => ({
    defined: typeof window.KK === 'object' && window.KK !== null,
    state: window.KK && window.KK.state,
  }));
  expect(kk.defined).toBe(true);
  expect(kk.state).toBe('title');
});

test('T00a: RNG semeado é determinístico', async ({ page }) => {
  await openGame(page);
  const a = await page.evaluate(() => { window.KK.test.seed(42); window.KK.test.reset(); return window.KK.test.state().obstacles.length; });
  const b = await page.evaluate(() => { window.KK.test.seed(42); window.KK.test.reset(); return window.KK.test.state().obstacles.length; });
  expect(a).toBe(b);
});