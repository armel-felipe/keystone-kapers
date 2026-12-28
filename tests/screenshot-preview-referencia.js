// Screenshot da prévia do policial fiel à referência (docs/preview-policial-referencia.html).
// Rodar depois de tests/build-policial-referencia-preview.py: node tests/screenshot-preview-referencia.js
const path = require('path');
const { chromium } = require('playwright');
(async () => {
  const root = path.join(__dirname, '..');
  const html = path.join(root, 'docs', 'preview-policial-referencia.html');
  const out = path.join(root, 'docs', 'screenshots', 'policial-referencia-preview.png');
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
  console.log('Screenshot:', out, JSON.stringify(dims));
})().catch(e => { console.error(e); process.exit(1); });
