// PROPOSTA v2 (fora do kk.html): policial FRONTAL aproximado da referência PS2.
// Etapa 1: idle isolado, para validar proporções antes de gerar as demais poses.
// Rodar: node tests/tmp-render-policial-front.js
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const W = 24;
const CPAL = {"1":"#0c0620","2":"#0a0f30","3":"#112288","4":"#2244cc","5":"#4477ee","6":"#ccd6ff","7":"#8ab0ff","g":"#b08010","y":"#f0c020","G":"#ffe066","d":"#7a5210","u":"#fff7c0","U":"#fffbe0","s":"#c89060","S":"#f0c090","8":"#ffd9b0","9":"#ffe9cc","H":"#8a5a3a","k":"#0a0812","m":"#101014","M":"#181818","z":"#3a3a4a","x":"#999999","X":"#c8c8d8","w":"#5c5c7a","W":"#8a8a98","i":"#b8b8c8","I":"#f0f0f0","o":"#ffffff","O":"#fffcf0","Q":"#fff3d9","r":"#3a0a20","R":"#5c0f1a","e":"#881122","E":"#cc2233","a":"#ff5566","A":"#ff7766","F":"#ff9988","p":"#5c2c14","P":"#884422","b":"#b06a34","v":"#d99a5b","V":"#ffd9a3","J":"#3a1c0e"};

const HEAD = [
  ".........111111.........", // copa
  "........15555551........", // copa clara
  "........1447yG41........", // emblema dourado na frente
  "........1kkkkkk1........", // faixa preta
  ".......1kkkkkkkkkk......", // aba projetada
  "........1HSSSSSH........", // cabelo nas laterais / rosto
  "........1SSkSkS1........", // olhos
  "........1HHSSSH1........", // sobrancelhas
  "........1SSS8SS1........", // nariz
  "........1SSssSS1........", // boca
  ".........1SSSS1.........", // queixo
  "..........1SS1..........", // pescoço
];
const TORSO = [
  "........1yyyyyy1........", // golinha dourada (linha 12)
  "....1gg4444444444gg1....", // ombreiras douradas (13)
  "....1yy4444444444yy1....", // ombreiras (14)
  "....1554444444444431....", // peito: luz à esq., sombra à dir. (15..25)
  "....1554444444444431....",
  "....1554444444444431....",
  "....1554444444444431....",
  "....1554444444444431....",
  "....1554444444444431....",
  "....1554444444444431....",
  "....1554444444444431....",
  "....1554444444444431....",
  "....1554444444444431....",
  "....1554444444444431....",
  ".....15444444444431.....", // cintura (26)
  ".....1kkkkkyGkkkkk1.....", // cinto + fivela (27)
];
const LEGS_IDLE = [
  ".....11111....11111.....", // quadris (28)
  ".....y4441....1444y.....", // listras douradas nas bordas externas (29..37)
  ".....y4441....1444y.....",
  ".....y4441....1444y.....",
  ".....y4441....1444y.....",
  ".....y4441....1444y.....",
  ".....y4441....1444y.....",
  ".....y4441....1444y.....",
  ".....y4441....1444y.....",
  ".....y3441....1443y.....", // joelhos (38)
  ".....y3441....1443y.....", // (39)
  ".....y4441....1444y.....", // canelas (40)
  ".....y4441....1444y.....", // (41)
  ".....y4441....1444y.....", // (42)
  "....1mkkkk....kkkkm1....", // botas (42)
  "....1kkkkk....kkkkk1....", // (43)
];

function blank(h) { return Array.from({ length: h }, () => Array(W).fill('.')); }
function set(g, x, y, ch) { if (x >= 0 && x < W && y >= 0 && y < g.length && ch !== '.') g[y][x] = ch; }
function put(g, y, x, str) { [...str].forEach((ch, i) => set(g, x + i, y, ch)); }
function paste(g, lines, y0) { lines.forEach((row, i) => put(g, y0 + i, 0, row)); }

function buildIdle() {
  const g = blank(44);
  paste(g, HEAD, 0); paste(g, TORSO, 12); paste(g, LEGS_IDLE, 28);
  // distintivo retangular dourado no peito esquerdo (visor esquerdo, como na referência)
  put(g, 16, 5, 'yGy'); put(g, 17, 5, 'gGy');
  // botões dourados no peito direito (visor direito)
  [16, 19, 22, 25].forEach(y => set(g, 15, y, 'y'));
  // faixa preta transversal: ombro esquerdo -> quadril direito
  [[6, 15], [7, 16], [8, 17], [9, 18], [10, 19], [11, 20], [12, 21], [13, 22], [14, 23], [15, 24], [16, 25], [17, 26]].forEach(([x, y]) => set(g, x, y, 'k'));
  // braços pendurados: mangas, punhos dourados e mãos
  for (let y = 13; y <= 14; y++) { put(g, y, 2, '44'); put(g, y, 20, '44'); }
  for (let y = 15; y <= 23; y++) { put(g, y, 2, '34'); put(g, y, 20, '43'); }
  put(g, 24, 2, 'yy'); put(g, 24, 20, 'yy');
  put(g, 25, 2, 'yy'); put(g, 25, 20, 'yy');
  put(g, 26, 2, 'S8'); put(g, 26, 20, '8S');
  put(g, 27, 2, 'SS'); put(g, 27, 20, 'SS');
  return g.map(r => r.join(''));
}

const NEW = buildIdle();
function check(name, grid) {
  if (grid.length !== 44) throw new Error(name + ': altura ' + grid.length);
  grid.forEach((row, y) => {
    if (row.length !== W) throw new Error(name + ' linha ' + y + ': ' + row.length + ' != 24');
    [...row].forEach((c, x) => { if (c !== '.' && !(c in CPAL)) throw new Error(name + ' (' + x + ',' + y + '): chave ' + c); });
  });
}
check('idle', NEW);
console.log('Validação OK: idle 24×44, chaves CPAL válidas');
NEW.forEach((r, i) => console.log(String(i).padStart(2, ' ') + ' ' + r));

// OLD de kk.html
const html = fs.readFileSync(path.join(ROOT, 'kk.html'), 'utf8');
const oi = html.indexOf('officer:{');
const ti = html.indexOf('\n  },\n  thief:{', oi);
const OLD = eval('({' + html.slice(oi + 'officer:{'.length, ti) + '})');

const preview = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Proposta v2 frontal — Policial idle (avaliação)</title>
<style>
  body{background:#0e1a24;color:#f0f0f0;font-family:system-ui,sans-serif;margin:24px}
  h1{font-size:22px} .note{max-width:880px;line-height:1.6;color:#b8b8c8;font-size:14px}
  .row{display:flex;gap:24px;flex-wrap:wrap;align-items:flex-end;margin:14px 0}
  .card{text-align:center;background:#101014;border:1px solid #3a3a4a;padding:12px;border-radius:8px}
  .card p{margin:8px 0 0;font-size:13px;color:#8ab0ff;max-width:240px}
  canvas{image-rendering:pixelated;background:#1a3242;border-bottom:4px solid #f0c020}
  .foot{color:#8d99a8;font-size:12px;margin-top:20px}
</style></head><body>
<h1>Policial idle — proposta v2 frontal × atual</h1>
<p class="note">Frontal como a referência e como o sprite original do jogo. Ombros de 16px, cabeça de 8px,
ombreiras e golinha douradas, distintivo, botões, faixa transversal preta, punhos dourados, listras douradas
nas calças e botas pretas. Render de avaliação — <code>kk.html</code> NÃO foi alterado.</p>
<div class="row" id="big"></div>
<div class="row" id="small"></div>
<p class="foot">Linha de cima: escala 8×. Linha de baixo: escala 1× (como aparece no jogo).</p>
<script>
const CPAL = ${JSON.stringify(CPAL)};
const OLD = ${JSON.stringify(OLD.idle)};
const NEW = ${JSON.stringify(NEW)};
function draw(el, grid, label, scale) {
  const d = document.createElement('div'); d.className = 'card';
  const cv = document.createElement('canvas'); cv.width = 24; cv.height = 44;
  cv.style.width = (24 * scale) + 'px'; cv.style.height = (44 * scale) + 'px';
  const ctx = cv.getContext('2d');
  grid.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.' && CPAL[ch]) { ctx.fillStyle = CPAL[ch]; ctx.fillRect(x, y, 1, 1); } }));
  const p = document.createElement('p'); p.textContent = label;
  d.append(cv, p); el.append(d);
}
draw(document.getElementById('big'), OLD, 'ATUAL — idle (kk.html)', 8);
draw(document.getElementById('big'), NEW, 'PROPOSTA v2 — idle frontal', 8);
draw(document.getElementById('small'), OLD, 'ATUAL · 1×', 1);
draw(document.getElementById('small'), NEW, 'PROPOSTA v2 · 1×', 1);
</script></body></html>`;
const previewPath = path.join(ROOT, 'docs', 'preview-policial-frontal-idle.html');
fs.writeFileSync(previewPath, preview);
console.log('Preview:', previewPath);
(async () => {
  try {
    const { chromium } = require('playwright');
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 760, height: 620 } });
    await page.goto('file://' + previewPath);
    await page.waitForTimeout(300);
    const out = path.join(ROOT, 'docs', 'screenshots', 'policial-frontal-idle-proposta.png');
    await page.screenshot({ path: out });
    await browser.close();
    console.log('Screenshot:', out);
  } catch (e) { console.log('Playwright indisponível:', e.message.split('\n')[0]); }
})();
