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

test('T07: captura por faixa de fase', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(() => {
    const out={};
    for (const [lv,exp] of [[8,2300],[9,4600],[16,4600],[17,6900]]) {
      window.KK.test.reset(); window.KK.test.setLevel(lv); window.KK.test.setTime(23);
      out[lv]=window.KK.test.captureScoreProbe(23,lv);
    } return out;
  });
  expect(r[8]).toBe(2300); expect(r[9]).toBe(4600); expect(r[16]).toBe(4600); expect(r[17]).toBe(6900);
});

test('T06: item com 47s satura no teto de 50s', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(() => { window.KK.test.reset(); window.KK.test.setTime(47);
    const before=window.KK.test.state().timeLeft; window.KK.test.grantItemProbe('bag');
    return {before, after:window.KK.test.state().timeLeft}; });
  expect(r.after).toBe(50);
});

test('T08: vida extra a cada 10.000, máx 4', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(() => { window.KK.test.reset(); window.KK.test.setScore(9980);
    window.KK.test.addScoreProbe(50); const one=window.KK.test.state().lives;
    window.KK.test.addScoreProbe(50); const two=window.KK.test.state().lives; return {one,two}; });
  expect(r.one).toBe(4); // 9980→10030 cruza 10k: +1 vida (cap 4)
  expect(r.two).toBe(4); // sem prêmio repetido ao cruzar o mesmo limiar
  // reforço (carry-forward T0.2): provar o +1 real com vidas abaixo do teto
  const r2 = await page.evaluate(() => { window.KK.test.reset(); window.KK.test.setLives(3);
    window.KK.test.setScore(9980); window.KK.test.addScoreProbe(50);
    return window.KK.test.state().lives; });
  expect(r2).toBe(4);
});
