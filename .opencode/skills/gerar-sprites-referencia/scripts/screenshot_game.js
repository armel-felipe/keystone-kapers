// Screenshot do ladrão em jogo (pós-importação).
// Uso: node screenshot_game.js <kk.html> <saida.png>
const path = require('path');
const fs = require('fs');

function loadPlaywright() {
  const candidates = ['playwright', path.join(process.cwd(), 'node_modules', 'playwright')];
  for (const c of candidates) {
    try { return require(c); } catch (e) { /* tenta o próximo */ }
  }
  throw new Error('Playwright não encontrado. Rode npm install na raiz do projeto.');
}

(async () => {
  const [htmlArg, pngArg] = process.argv.slice(2);
  if (!htmlArg || !pngArg) {
    console.error('Uso: node screenshot_game.js <kk.html> <saida.png>');
    process.exit(2);
  }
  const html = path.resolve(htmlArg);
  const out = path.resolve(pngArg);
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1024, height: 768 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('file://' + html);
  await page.waitForFunction(() => window.KK && window.KK.test && window.KK.test.ready);
  const info = await page.evaluate(() => {
    const T = window.KK.test;
    T.reset(); T.freeze(true); T.setLives(4); T.setThiefVisible(true); T.clearObstaclesProbe();
    T.placePlayer(560, 0);
    for (let i = 0; i < 220; i++) {
      T.clearObstaclesProbe();
      T.placeThief(640, 0);
      T.setThiefVisible(true);
      T.step(0.016);
    }
    T.setTime(55);
    T.clearObstaclesProbe();
    T.placeThief(640, 0);
    T.setThiefVisible(true);
    T.step(0.016);
    return { version: window.KK.version, thiefX: window.KK.thiefX, floor: window.KK.thiefFloor };
  });
  await page.waitForTimeout(100);
  await page.screenshot({ path: out });
  await browser.close();
  if (errors.length) { console.error('Erros no jogo:', errors); process.exit(1); }
  fs.mkdirSync(path.dirname(out), { recursive: true });
  console.log('Screenshot em jogo:', out, JSON.stringify(info));
})().catch(e => { console.error(e.message || e); process.exit(1); });
