// PROPOSTA v2 (fora do kk.html): policial FRONTAL aproximado da referência PS2.
// Conjunto completo: idle, run×8, crouch, jump, fall, climb, capture, impact.
// Mesmo grid 24×44 (agachado 24×22), mesma CPAL/MAT, mesmo espelhamento de drawChar.
// Rodar: node tests/tmp-render-policial-frontal.js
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
  "........1HHSSSH1........", // sobrancelhas
  "........1SSkSkS1........", // olhos
  "........1SSSSSS1........", // bochechas
  "........1SSS8SS1........", // nariz
  "........1SSssSS1........", // boca
  ".........1SSSS1.........", // queixo
  "..........1SS1..........", // pescoço
];
const TORSO = [
  "........1yyyyyy1........", // golinha dourada (12)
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
  "....1554444444444431....",
  ".....15444444444431.....", // cintura (26)
  ".....1kkkkkyGkkkkk1.....", // cinto + fivela (27)
];
// Pernas (linhas 28..43). 'y' = listra dourada na borda externa de cada perna.
// leftOuter/rightOuter = coluna da borda esquerda de cada perna (5px de largura).
// idle: 5 e 14. strideL: 1 e 14 (passada ampla). strideR: 5 e 18. passing: 6 e 13.
function makeLegs(leftOuter, rightOuter) {
  const rows = [];
  const shade = i => i >= 10 && i <= 11;
  for (let i = 0; i < 14; i++) {
    const r = new Array(W).fill('.');
    const putLeg = (outer, isLeft) => {
      if (i === 0) { for (let k = 0; k < 5; k++) r[outer + k] = '1'; return; }
      const pat = isLeft ? (shade(i) ? 'y3441' : 'y4441') : (shade(i) ? '1443y' : '1444y');
      [...pat].forEach((ch, k) => r[outer + k] = ch);
    };
    putLeg(leftOuter, true); putLeg(rightOuter, false);
    rows.push(r.join(''));
  }
  const bootRow = (top) => {
    const r = new Array(W).fill('.');
    const lp = top ? '1mkkkk' : '1kkkkk'; [...lp].forEach((ch, k) => r[leftOuter - 1 + k] = ch);
    const rp = top ? '1mkkkk' : '1kkkkk'; [...rp].forEach((ch, k) => r[rightOuter - 1 + k] = ch);
    return r.join('');
  };
  rows.push(bootRow(true), bootRow(false));
  return rows;
}
function legRowOnly(outer, isLeft) {
  const r = new Array(W).fill('.');
  (isLeft ? 'y4441' : '1444y').split('').forEach((ch, k) => r[outer + k] = ch);
  return r.join('');
}
function bootRowOnly(outer, top) {
  const r = new Array(W).fill('.');
  (top ? '1mkkkk' : '1kkkkk').split('').forEach((ch, k) => r[outer - 1 + k] = ch);
  return r.join('');
}
const LEGS = {
  idle: makeLegs(5, 14),
  strideL: makeLegs(1, 14),
  strideR: makeLegs(5, 18),
  passing: makeLegs(6, 13),
  // salto: pernas recolhidas, botas altas (linhas 38..43 vazias)
  jump: (() => {
    const rows = makeLegs(5, 14).slice(0, 9); // linhas 28..36
    const boot = new Array(W).fill('.');
    '1mkkkk'.split('').forEach((ch, k) => boot[4 + k] = ch);
    '1mkkkk'.split('').forEach((ch, k) => boot[13 + k] = ch);
    rows.push(boot.join(''));
    for (let i = 0; i < 6; i++) rows.push('.'.repeat(W));
    return rows;
  })(),
  fall: makeLegs(1, 18),
  // escada: perna direita levantada (bota nas linhas 38..39), esquerda no chão
  climb: (() => {
    const rows = makeLegs(5, 14).slice(0, 10); // linhas 28..37: ambas as pernas
    rows.push(bootRowOnly(14, true));          // 38: bota direita (topo, sob a perna)
    rows.push(bootRowOnly(14, false));         // 39: bota direita
    rows.push(legRowOnly(5, true));            // 40: esquerda
    rows.push(legRowOnly(5, true));            // 41: esquerda
    rows.push(bootRowOnly(5, true));           // 42: bota esquerda
    rows.push(bootRowOnly(5, false));          // 43: bota esquerda
    return rows;
  })()
};

function blank(h) { return Array.from({ length: h }, () => Array(W).fill('.')); }
function set(g, x, y, ch) { if (x >= 0 && x < W && y >= 0 && y < g.length && ch !== '.') g[y][x] = ch; }
function put(g, y, x, str) { [...str].forEach((ch, i) => set(g, x + i, y, ch)); }
function paste(g, lines, y0) { lines.forEach((row, i) => put(g, y0 + i, 0, row)); }

function dressTorso(g) {
  put(g, 16, 5, 'yGy'); put(g, 17, 5, 'gGy');                    // distintivo (peito esquerdo)
  [16, 19, 22, 25].forEach(y => set(g, 15, y, 'y'));             // botões (peito direito)
  [[6, 15], [7, 16], [8, 17], [9, 18], [10, 19], [11, 20], [12, 21], [13, 22], [14, 23], [15, 24], [16, 25], [17, 26]]
    .forEach(([x, y]) => set(g, x, y, 'k'));                    // faixa transversal
}
function armL(g, kind) { // braço esquerdo (x2..3)
  if (kind === 'hang') {
    for (let y = 13; y <= 14; y++) put(g, y, 2, '44');
    for (let y = 15; y <= 23; y++) put(g, y, 2, '34');
    put(g, 24, 2, 'yy'); put(g, 25, 2, 'yy'); put(g, 26, 2, 'S8'); put(g, 27, 2, 'SS');
  } else if (kind === 'fwd') { // antebraço para dentro, sobre o peito
    for (let y = 14; y <= 19; y++) put(g, y, 2, '34');
    put(g, 20, 3, '44'); put(g, 21, 4, '44'); put(g, 22, 5, '44'); put(g, 23, 6, 'S8');
  } else if (kind === 'back') { // para trás, mais escuro
    for (let y = 14; y <= 20; y++) put(g, y, 2, '33'); put(g, 21, 2, 's');
  } else if (kind === 'out') { // aberto lateralmente (queda)
    for (let y = 14; y <= 20; y++) put(g, y, 2, '34');
    put(g, 21, 1, '44'); put(g, 22, 1, '44'); put(g, 23, 1, 'S8');
  }
}
function armR(g, kind) { // braço direito (x20..21)
  if (kind === 'hang') {
    for (let y = 13; y <= 14; y++) put(g, y, 20, '44');
    for (let y = 15; y <= 23; y++) put(g, y, 20, '43');
    put(g, 24, 20, 'yy'); put(g, 25, 20, 'yy'); put(g, 26, 20, '8S'); put(g, 27, 20, 'SS');
  } else if (kind === 'fwd') {
    for (let y = 14; y <= 19; y++) put(g, y, 20, '43');
    put(g, 20, 18, '44'); put(g, 21, 16, '44'); put(g, 22, 14, '44'); put(g, 23, 13, '8S');
  } else if (kind === 'back') {
    for (let y = 14; y <= 20; y++) put(g, y, 20, '33'); put(g, 21, 20, 's');
  } else if (kind === 'out') {
    for (let y = 14; y <= 20; y++) put(g, y, 20, '43');
    put(g, 21, 22, '44'); put(g, 22, 22, '44'); put(g, 23, 22, '8S');
  }
}
function compose(legs, armLKind = 'hang', armRKind = 'hang') {
  const g = blank(44);
  paste(g, HEAD, 0); paste(g, TORSO, 12); paste(g, LEGS[legs], 28);
  dressTorso(g); armL(g, armLKind); armR(g, armRKind);
  return g.map(r => r.join(''));
}
function crouch() {
  const g = blank(22);
  paste(g, HEAD.slice(0, 12), 0);
  put(g, 12, 8, '1yyyyyy1'); put(g, 13, 4, '1gg4444444444gg1'); put(g, 14, 4, '1yy4444444444yy1');
  put(g, 15, 4, '1554444444444431'); put(g, 16, 4, '1554444444444431');
  put(g, 17, 5, '1kkkkkyGkkkkk1'); // cinto
  put(g, 18, 5, '11111....11111'.slice(0, 5) + '....' + '11111'); // quadris
  put(g, 19, 5, 'y4441....1444y');
  put(g, 20, 4, '1mkkkk....kkkkm1');
  put(g, 21, 4, '1kkkkk....kkkkk1');
  put(g, 15, 5, 'yG'); set(g, 15, 15, 'y'); set(g, 16, 15, 'y');
  [[6, 15], [7, 16], [8, 17]].forEach(([x, y]) => set(g, x, y, 'k'));
  for (let y = 14; y <= 16; y++) { put(g, y, 2, '34'); put(g, y, 20, '43'); }
  put(g, 17, 2, 'yy'); put(g, 17, 20, 'yy'); put(g, 18, 2, 'S8'); put(g, 18, 20, '8S');
  return g.map(r => r.join(''));
}

const NEW = {
  idle: compose('idle'),
  run: [
    compose('strideL', 'back', 'fwd'), compose('passing', 'hang', 'hang'),
    compose('strideR', 'fwd', 'back'), compose('passing', 'hang', 'hang'),
    compose('strideL', 'back', 'fwd'), compose('passing', 'hang', 'hang'),
    compose('strideR', 'fwd', 'back'), compose('passing', 'hang', 'hang')
  ],
  jump: compose('jump', 'fwd', 'fwd'),
  fall: compose('fall', 'out', 'out'),
  crouch: crouch(),
  climb: compose('climb', 'hang', 'fwd'),
  capture: compose('strideL', 'fwd', 'fwd'),
  impact: compose('fall', 'fwd', 'back')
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
<title>Proposta v2 frontal — Policial (avaliação)</title>
<style>
  body{background:#0e1a24;color:#f0f0f0;font-family:system-ui,sans-serif;margin:24px}
  h1{font-size:22px} h2{color:#f0c020;margin-top:32px;font-size:17px}
  .note{max-width:920px;line-height:1.6;color:#b8b8c8;font-size:14px}
  .row{display:flex;gap:22px;flex-wrap:wrap;align-items:flex-end;margin:12px 0}
  .card{text-align:center;background:#101014;border:1px solid #3a3a4a;padding:12px;border-radius:8px}
  .card p{margin:8px 0 0;font-size:13px;color:#8ab0ff;max-width:230px}
  canvas{image-rendering:pixelated;background:#1a3242;border-bottom:4px solid #f0c020}
  table{border-collapse:collapse;max-width:920px} th,td{border:1px solid #3a3a4a;padding:7px 10px;text-align:left;font-size:13px;color:#b8b8c8}
  th{color:#f0c020;background:#121e28}
  .foot{color:#8d99a8;font-size:12px;margin-top:24px}
</style></head><body>
<h1>Policial — proposta v2 frontal (referência PS2)</h1>
<p class="note">Frontal, como a referência e como os sprites atuais do jogo: ombros de 16px, cabeça de 8px,
ombreiras e golinha douradas, distintivo, botões, faixa transversal preta, punhos dourados, listras douradas
nas calças e botas pretas. Mesmo grid <b>24×44</b> (agachado 24×22) e mesma <b>CPAL</b>. Render de avaliação —
<code>kk.html</code> NÃO foi alterado.</p>
<h2>Idle — atual × proposta</h2>
<div class="row" id="idle"></div>
<h2>Corrida (8 quadros) — atual × proposta</h2>
<div class="row" id="runOld"></div>
<div class="row" id="runNew"></div>
<h2>Poses especiais — proposta</h2>
<div class="row" id="poses"></div>
<h2>Escala de jogo (1×)</h2>
<div class="row" id="gameScale"></div>
<h2>Referência → 2D frontal</h2>
<table>
  <tr><th>Referência PS2</th><th>Como vira frontal 2D</th></tr>
  <tr><td>Copa, faixa preta, aba, emblema</td><td>Copa <code>5</code>, faixa/aba <code>k</code>, emblema <code>yG</code></td></tr>
  <tr><td>Ombreiras e golinha douradas</td><td><code>gg/yy</code> nos ombros, <code>y</code> na golinha</td></tr>
  <tr><td>Distintivo retangular no peito</td><td>Bloco <code>yG/gG</code> no peito esquerdo</td></tr>
  <tr><td>Botões dourados verticais</td><td>Fileira de <code>y</code> no peito direito</td></tr>
  <tr><td>Faixa transversal preta</td><td>Diagonal de <code>k</code> do ombro esquerdo ao quadril direito</td></tr>
  <tr><td>Cinto preto, fivela quadrada</td><td>Linha <code>k</code> com fivela <code>yG</code> central</td></tr>
  <tr><td>Punhos dourados, botas pretas</td><td>Punhos <code>yy</code>, botas <code>k</code> com topo <code>m</code></td></tr>
  <tr><td>Listra dourada lateral da calça</td><td>Listra <code>y</code> nas bordas externas das duas pernas</td></tr>
</table>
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
draw(document.getElementById('idle'), NEW.idle, 'PROPOSTA v2 — idle frontal', 6);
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
const previewPath = path.join(ROOT, 'docs', 'preview-policial-frontal.html');
fs.writeFileSync(previewPath, preview);
console.log('Preview:', previewPath);
(async () => {
  try {
    const { chromium } = require('playwright');
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1180, height: 900 } });
    await page.goto('file://' + previewPath);
    await page.waitForTimeout(400);
    const out = path.join(ROOT, 'docs', 'screenshots', 'policial-frontal-proposta-v2.png');
    await page.screenshot({ path: out, fullPage: true });
    await browser.close();
    console.log('Screenshot:', out);
  } catch (e) { console.log('Playwright indisponível:', e.message.split('\n')[0]); }
})();
