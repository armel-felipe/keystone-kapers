// Screenshot da prévia de aprovação.
// Uso: node screenshot_preview.js <preview.html> <preview.png>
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
    console.error('Uso: node screenshot_preview.js <preview.html> <preview.png>');
    process.exit(2);
  }
  const html = path.resolve(htmlArg);
  const out = path.resolve(pngArg);
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1460, height: 1000 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('file://' + html);
  await page.waitForTimeout(400);
  await page.screenshot({ path: out, fullPage: true });
  const dims = await page.evaluate(() => ({ w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight, canvases: document.querySelectorAll('canvas').length }));
  await browser.close();
  if (errors.length) { console.error('Erros no preview:', errors); process.exit(1); }
  fs.mkdirSync(path.dirname(out), { recursive: true });
  console.log('Screenshot:', out, JSON.stringify(dims));
})().catch(e => { console.error(e.message || e); process.exit(1); });
