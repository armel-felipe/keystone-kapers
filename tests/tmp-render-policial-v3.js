// PROPOSTA v3 (fora do kk.html): policial restilizado da referência PS2 sobre a
// estrutura do sprite atual (pernas diagonais, braços em balanço, cabeça com perfil).
// Mesmo grid 24×44 (agachado 24×22), mesma CPAL/MAT, mesmo espelhamento de drawChar.
// Rodar: node tests/tmp-render-policial-v3.js
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const W = 24;
const CPAL = {"1":"#0c0620","2":"#0a0f30","3":"#112288","4":"#2244cc","5":"#4477ee","6":"#ccd6ff","7":"#8ab0ff","g":"#b08010","y":"#f0c020","G":"#ffe066","d":"#7a5210","u":"#fff7c0","U":"#fffbe0","s":"#c89060","S":"#f0c090","8":"#ffd9b0","9":"#ffe9cc","H":"#8a5a3a","k":"#0a0812","m":"#101014","M":"#181818","z":"#3a3a4a","x":"#999999","X":"#c8c8d8","w":"#5c5c7a","W":"#8a8a98","i":"#b8b8c8","I":"#f0f0f0","o":"#ffffff","O":"#fffcf0","Q":"#fff3d9","r":"#3a0a20","R":"#5c0f1a","e":"#881122","E":"#cc2233","a":"#ff5566","A":"#ff7766","F":"#ff9988","p":"#5c2c14","P":"#884422","b":"#b06a34","v":"#d99a5b","V":"#ffd9a3","J":"#3a1c0e"};

const HEAD = [
  ".......1111111111.......", // copa
  ".......1555555551.......", // copa clara
  ".......1444774441.......", // copa + faixa clara
  "......1kkkkkkkkk1......", // faixa preta
  ".......1kkkkkkkkkk......", // aba projetada
  ".......1HHHHHSSS1.......", // cabelo atrás / testa
  ".......1SSSSSkSS1.......", // olho
  ".......1SSSSSSSS8s......", // nariz + sombra
  ".......1HSSSSSSsS1.......", // orelha + boca
  "........1SSSS81.........", // queixo
  ".........1HHH1...........", // pescoço
  "........1yyyyy1...........", // golinha dourada
];
const TORSO = [
  "........1yyyyyy1........", // golinha (12) — sobrescreve a do HEAD na 11? não: linha 12
  "....1yy4444444444yy1....", // ombreiras douradas (13)
  "....1554444444444451....", // ombros com luz (14)
  ".....1554444444431.....", // peito: luz esq. / sombra dir. (15..24)
  ".....1554444444431.....",
  ".....1554444444431.....",
  ".....1554444444431.....",
  ".....1554444444431.....",
  ".....1554444444431.....",
  ".....1554444444431.....",
  ".....1554444444431.....",
  ".....1554444444431.....",
  ".....1554444444431.....",
  ".....1554444444431.....",
  "......155444444531......", // cintura (25)
  ".....1kkkkkkyGkkkkk1.....", // cinto + fivela (26)
  ".....111111111111.....", // quadris (27)
];
// Pernas (linhas 28..43). 'y' = listra dourada na borda externa; '5' = luz, '3' = sombra.
const LEGS = {
  idle: [
    ".......13311441......",".......13311441......",".......13311441......",".......13311441......",
    ".......13311441......",".......13311441......",".......13311441......",".......13311441......",
    ".......13311441......",".......13311441......",".......13311441......",".......13311441......",
    ".......13311441......",".......13311441......",
    ".......mkkk.mkkkk.....",".......kkkk.kkkkk....."
  ],
  strideF: [ // perna da frente projetada; perna de trás arrastada (bota conectada)
    "......1331.1441.........","......1331.1441.........","......1331.1441.........","......1331.1441.........",
    "......1331.1441.........","......1331.1441.........","......1331.1441.........","......1331.1441.........",
    "......1331.1441.........","......1331.1441.........",
    ".....mkkk...1441........",".....kkkk...1441........",
    "............1441.........","............1441.........","............1441.........",
    "............mkkkk.......","............kkkkk......."
  ],
  strideB: [ // perna de trás projetada; perna da frente arrastada
    ".......1331.1441.........",".......1331.1441.........",".......1331.1441.........",".......1331.1441.........",
    ".......1331.1441.........",".......1331.1441.........",".......1331.1441.........",".......1331.1441.........",
    ".......1331.1441.........",".......1331.1441.........",
    ".....mkkk...1441........",".....kkkk...1441........",
    "............1441.........","............1441.........","............1441.........",
    "............mkkkk.......","............kkkkk......."
  ],
  passing: [ // pernas juntas, botas separadas
    "........1331.1441.......","........1331.1441.......","........1331.1441.......","........1331.1441.......",
    "........1331.1441.......","........1331.1441.......","........1331.1441.......","........1331.1441.......",
    "........1331.1441.......","........1331.1441.......","........1331.1441.......","........1331.1441.......",
    "........1331.1441.......","........1331.1441.......",
    "........mkkk.mkkkk......","........kkkk.kkkkk......"
  ],
  jump: [ // pernas recolhidas, botas altas
    "......1331.1441.........","......1331.1441.........","......1331.1441.........","......1331.1441.........",
    "......1331.1441.........","............1441.........",
    ".....mkkk...1441........",".....kkkk...1441........",
    "............1441.........","............1441.........",
    "............mkkkk.......","............kkkkk.......",
    "........................","........................","........................","........................","........................"
  ],
  fall: [ // pernas abertas, uma plantada e outra levantada
    "......1331.1441.........","......1331.1441.........","......1331.1441.........","......1331.1441.........",
    "......1331.1441.........","......1331.1441.........","......1331.1441.........","......1331.1441.........",
    "......1331.1441.........","......1331.1441.........",
    ".....mkkk...1441........",".....kkkk...1441........",
    "............1441.........","............1441.........",
    "............mkkkk.......","............kkkkk.......","............kkkkk......."
  ],
  climb: [ // perna da frente levantada; perna de trás no chão
    "......1331.1441.........","......1331.1441.........","......1331.1441.........","......1331.1441.........",
    "......1331.1441.........","......1331.1441.........",
    "............1441.........","............1441.........",
    "............mkkkk.......","............kkkkk.......",
    "......1331..............","......1331..............","......1331..............","......1331..............",
    "......mkkk.............","......kkkk.............","......kkkk............."
  ]
};

function blank(h) { return Array.from({ length: h }, () => Array(W).fill('.')); }
function set(g, x, y, ch) { if (x >= 0 && x < W && y >= 0 && y < g.length && ch !== '.') g[y][x] = ch; }
function put(g, y, x, str) { [...str].forEach((ch, i) => set(g, x + i, y, ch)); }
function paste(g, lines, y0) { lines.forEach((row, i) => put(g, y0 + i, 0, row)); }

function dressTorso(g) {
  // distintivo dourado no peito esquerdo (acima do início da faixa)
  put(g, 15, 5, 'yG');
  // botões dourados no peito direito
  [16, 19, 22, 24].forEach(y => set(g, 15, y, 'y'));
  // faixa preta transversal: ombro esquerdo -> quadril direito
  [[6, 16], [7, 17], [8, 18], [9, 19], [10, 20], [11, 21], [12, 22], [13, 23], [14, 24], [15, 25], [16, 26]].forEach(([x, y]) => set(g, x, y, 'k'));
  // listra dourada na perna da frente (borda direita) e na de trás (borda esquerda)
  for (let y = 29; y <= 40; y++) {
    if (g[y] && g[y][14] === '4') set(g, 14, y, 'y');
    if (g[y] && g[y][7] === '3') set(g, 7, y, 'y');
  }
}
function armFront(g, kind) { // braço direito (x19..20)
  if (kind === 'hang') {
    for (let y = 14; y <= 23; y++) put(g, y, 19, '43');
    put(g, 24, 19, 'yy'); put(g, 25, 19, 'yy'); put(g, 26, 19, '8S'); put(g, 27, 19, 'SS');
  } else if (kind === 'downBack') {
    for (let y = 14; y <= 24; y++) put(g, y, 19, '33'); put(g, 25, 19, 's');
  } else if (kind === 'fwd') {
    for (let y = 14; y <= 19; y++) put(g, y, 19, '43');
    put(g, 20, 18, '44'); put(g, 21, 17, '44'); put(g, 22, 16, '44'); put(g, 23, 15, 'S8');
  } else if (kind === 'raised') {
    put(g, 13, 19, '4'); put(g, 12, 18, '444'); put(g, 11, 19, '444'); put(g, 10, 21, 'S8');
  }
}
function armBack(g, kind) { // braço esquerdo, mais escuro (x3..4)
  if (kind === 'hang') {
    for (let y = 14; y <= 23; y++) put(g, y, 3, '34');
    put(g, 24, 3, 'yy'); put(g, 25, 3, 'yy'); put(g, 26, 3, 'S8'); put(g, 27, 3, 'SS');
  } else if (kind === 'fwd') {
    for (let y = 14; y <= 19; y++) put(g, y, 3, '34');
    put(g, 20, 4, '44'); put(g, 21, 5, '44'); put(g, 22, 6, '44'); put(g, 23, 7, 'S8');
  } else if (kind === 'back') {
    for (let y = 14; y <= 20; y++) put(g, y, 3, '33'); put(g, 21, 3, 's');
  }
}
function compose(legs, frontArm = 'hang', backArm = 'hang') {
  const g = blank(44);
  paste(g, HEAD, 0); paste(g, TORSO, 12); paste(g, LEGS[legs], 28);
  dressTorso(g); armFront(g, frontArm); armBack(g, backArm);
  return g.map(r => r.join(''));
}
function crouch() {
  const g = blank(22);
  paste(g, HEAD.slice(0, 12), 0);
  put(g, 12, 8, '1yyyyyy1'); put(g, 13, 4, '1yy4444444444yy1'); put(g, 14, 4, '1554444444444451');
  put(g, 15, 5, '1554444444431'); put(g, 16, 5, '1554444444431');
  put(g, 17, 5, '1kkkkkkyGkkkkk1');
  put(g, 18, 7, '13311441'); put(g, 19, 7, '13311441');
  put(g, 20, 7, 'mkkk.mkkkk'); put(g, 21, 7, 'kkkk.kkkkk');
  put(g, 15, 5, 'yG'); set(g, 15, 15, 'y'); set(g, 16, 15, 'y');
  [[6, 16], [7, 17]].forEach(([x, y]) => set(g, x, y, 'k'));
  for (let y = 14; y <= 16; y++) { put(g, y, 3, '34'); put(g, y, 19, '43'); }
  put(g, 17, 3, 'yy'); put(g, 17, 19, 'yy'); put(g, 18, 3, 'S8'); put(g, 18, 19, '8S');
  return g.map(r => r.join(''));
}

const NEW = {
  idle: compose('idle'),
  run: [
    compose('strideF', 'downBack', 'hang'), compose('passing', 'hang', 'hang'),
    compose('strideB', 'fwd', 'hang'),      compose('passing', 'hang', 'hang'),
    compose('strideF', 'downBack', 'hang'), compose('passing', 'hang', 'hang'),
    compose('strideB', 'fwd', 'hang'),      compose('passing', 'hang', 'hang')
  ],
  jump: compose('jump', 'raised', 'hang'),
  fall: compose('fall', 'fwd', 'fwd'),
  crouch: crouch(),
  climb: compose('climb', 'raised', 'hang'),
  capture: compose('strideF', 'fwd', 'hang'),
  impact: compose('fall', 'raised', 'back')
};

function check(name, grid) {
  const wantH = name === 'crouch' ? 22 : 44;
  if (grid.length !== wantH) throw new Error(name + ': altura ' + grid.length + ' != ' + wantH);
  grid.forEach((row, y) => {
    if (row.length !== W) throw new Error(name + ' linha ' + y + ': ' + row.length + ' != 24');
    [...row].forEach((c, x) => { if (c !== '.' && !(c in CPAL)) throw new Error(name + ' (' + x + ',' + y + '): chave ' + c); });
  });
}
check('idle', NEW.idle); NEW.run.forEach((g, i) => check('run[' + i + ']', g));
['jump', 'fall', 'crouch', 'climb', 'capture', 'impact'].forEach(k => check(k, NEW[k]));
console.log('Validação OK: idle + run×8 + 6 poses; 24 col, pé=44 / agachado=22, chaves CPAL válidas');

// OLD de kk.html
const html = fs.readFileSync(path.join(ROOT, 'kk.html'), 'utf8');
const oi = html.indexOf('officer:{');
const ti = html.indexOf('\n  },\n  thief:{', oi);
const OLD = eval('({' + html.slice(oi + 'officer:{'.length, ti) + '})');

const preview = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Proposta v3 — Policial (avaliação)</title>
<style>
  body{background:#0e1a24;color:#f0f0f0;font-family:system-ui,sans-serif;margin:24px}
  h1{font-size:22px} h2{color:#f0c020;margin-top:32px;font-size:17px}
  .note{max-width:920px;line-height:1.6;color:#b8b8c8;font-size:14px}
  .row{display:flex;gap:22px;flex-wrap:wrap;align-items:flex-end;margin:12px 0}
  .card{text-align:center;background:#101014;border:1px solid #3a3a4a;padding:12px;border-radius:8px}
  .card p{margin:8px 0 0;font-size:13px;color:#8ab0ff;max-width:230px}
  canvas{image-rendering:pixelated;background:#1a3242;border-bottom:4px solid #f0c020}
  .foot{color:#8d99a8;font-size:12px;margin-top:24px}
</style></head><body>
<h1>Policial — proposta v3 (estrutura atual + uniforme da referência)</h1>
<p class="note">Mantém a estrutura que já funciona (pernas diagonais, braços em balanço, cabeça com perfil) e
restiliza com os elementos da referência: ombreiras douradas, golinha, distintivo, botões, faixa transversal
preta, punhos dourados, listras douradas nas calças e fivela. Luz à esquerda (<code>5</code>) → sombra à
direita (<code>3</code>), sem contornar cada parte. Mesmo grid <b>24×44</b> e mesma <b>CPAL</b>. Render de
avaliação — <code>kk.html</code> NÃO foi alterado.</p>
<h2>Idle — atual × proposta v3</h2>
<div class="row" id="idle"></div>
<h2>Corrida (8 quadros) — atual × proposta v3</h2>
<div class="row" id="runOld"></div>
<div class="row" id="runNew"></div>
<h2>Poses especiais — proposta v3</h2>
<div class="row" id="poses"></div>
<h2>Escala de jogo (1×)</h2>
<div class="row" id="gameScale"></div>
<p class="foot">Proposta independente — <code>kk.html</code> NÃO foi alterado. Se aprovada, a integração substitui
<code>SPR.officer</code> mantendo as chaves de pose atuais.</p>
<script>
const CPAL = ${JSON.stringify(CPAL)};
const OLD = ${JSON.stringify(OLD)};
const NEW = ${JSON.stringify(NEW)};
function draw(el, grid, label, scale) {
  const d = document.createElement('div'); d.className = 'card';
  const cv = document.createElement('canvas'); cv.width = 24; cv.height = grid.length;
  cv.style.width = (24 * scale) + 'px'; cv.style.height = (grid.length * scale) + 'px';
  const ctx = cv.getContext('2d');
  grid.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.' && CPAL[ch]) { ctx.fillStyle = CPAL[ch]; ctx.fillRect(x, y, 1, 1); } }));
  const p = document.createElement('p'); p.textContent = label;
  d.append(cv, p); el.append(d); return cv;
}
draw(document.getElementById('idle'), OLD.idle, 'ATUAL — idle (kk.html)', 6);
draw(document.getElementById('idle'), NEW.idle, 'PROPOSTA v3 — idle', 6);
OLD.run.forEach((g, i) => draw(document.getElementById('runOld'), g, 'ATUAL run ' + (i + 1), 5));
NEW.run.forEach((g, i) => draw(document.getElementById('runNew'), g, 'PROPOSTA run ' + (i + 1), 5));
for (const [k, lab] of [['jump', 'salto'], ['fall', 'queda'], ['crouch', 'agachado (24×22)'], ['climb', 'escada rolante'], ['capture', 'captura'], ['impact', 'impacto']])
  draw(document.getElementById('poses'), NEW[k], 'proposta ' + lab, 6);
const gs = document.getElementById('gameScale');
draw(gs, OLD.idle, 'ATUAL idle · 1×', 1);
draw(gs, NEW.idle, 'PROPOSTA idle · 1×', 1);
draw(gs, NEW.run[0], 'PROPOSTA run 1 · 1×', 1);
draw(gs, NEW.crouch, 'PROPOSTA agachado · 1×', 1);
</script></body></html>`;
const previewPath = path.join(ROOT, 'docs', 'preview-policial-v3.html');
fs.writeFileSync(previewPath, preview);
console.log('Preview:', previewPath);
(async () => {
  try {
    const { chromium } = require('playwright');
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1180, height: 900 } });
    await page.goto('file://' + previewPath);
    await page.waitForTimeout(400);
    const out = path.join(ROOT, 'docs', 'screenshots', 'policial-v3-proposta.png');
    await page.screenshot({ path: out, fullPage: true });
    await browser.close();
    console.log('Screenshot:', out);
  } catch (e) { console.log('Playwright indisponível:', e.message.split('\n')[0]); }
})();
