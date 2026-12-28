// PROPOSTA v4 (fora do kk.html): policial da referência PS2, com a regra do dono:
//   parado = de frente (idle); andando/saltando/agachado = perfil, rosto para a direção.
// O sprite atual dá SÓ as dimensões: 24×44 (agachado 24×22). Mesma CPAL/MAT.
// Rodar: node tests/tmp-render-policial-v4.js
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const W = 24;
const CPAL = {"1":"#0c0620","2":"#0a0f30","3":"#112288","4":"#2244cc","5":"#4477ee","6":"#ccd6ff","7":"#8ab0ff","g":"#b08010","y":"#f0c020","G":"#ffe066","d":"#7a5210","u":"#fff7c0","U":"#fffbe0","s":"#c89060","S":"#f0c090","8":"#ffd9b0","9":"#ffe9cc","H":"#8a5a3a","k":"#0a0812","m":"#101014","M":"#181818","z":"#3a3a4a","x":"#999999","X":"#c8c8d8","w":"#5c5c7a","W":"#8a8a98","i":"#b8b8c8","I":"#f0f0f0","o":"#ffffff","O":"#fffcf0","Q":"#fff3d9","r":"#3a0a20","R":"#5c0f1a","e":"#881122","E":"#cc2233","a":"#ff5566","A":"#ff7766","F":"#ff9988","p":"#5c2c14","P":"#884422","b":"#b06a34","v":"#d99a5b","V":"#ffd9a3","J":"#3a1c0e"};

function blank(h) { return Array.from({ length: h }, () => Array(W).fill('.')); }
function set(g, x, y, ch) { if (x >= 0 && x < W && y >= 0 && y < g.length && ch !== '.') g[y][x] = ch; }
function put(g, y, x, str) { [...str].forEach((ch, i) => set(g, x + i, y, ch)); }
function paste(g, lines, y0) { lines.forEach((row, i) => put(g, y0 + i, 0, row)); }

// ================= IDLE DE FRENTE =================
const HEAD_F = [
  ".........111111.........", // copa
  "........15555551........", // copa clara
  "........144yG741........", // emblema dourado central
  "........1kkkkkk1........", // faixa preta
  ".......1kkkkkkkkkk......", // aba
  "........1H99SSH1........", // cabelo nas laterais + luz na testa
  "........1HHSSHH1........", // sobrancelhas
  "........HSSkSkSH........", // olhos + orelhas
  "........1SSS8SS1........", // nariz
  "........1SSssSS1........", // boca
  ".........1SSSS1.........", // queixo
  "..........1sSS1.........." // pescoço
];
const TORSO_F = [
  "........1yyGGyy1........", // golinha dourada (12)
  "...1yG444444444444444Gy1...", // ombreiras douradas, ombros 18px (13)
  "....1554444444444451....", // ombros (14)
  ".....155554444444431....", // peito superior, luz ampla (15)
  ".....155444444444431....", // (16)
  ".....155444444444431....", // (17)
  ".....155444444444431....", // (18)
  ".....155444444444431....", // (19)
  ".....155444444444431....", // (20)
  ".....155444444444431....", // (21)
  ".....155444444444431....", // (22)
  ".....155444444444431....", // (23)
  ".....155444444444431....", // (24)
  "......1554444444531......", // cintura (25)
  ".....1kkkkkyGykkkkk1.....", // cinto + fivela de 3px (26)
  "......111111111111......"  // quadris (27)
];
const LEGS_F = [
  ".....11111....11111.....", // quadris (28)
  ".....y4441....1444y.....", // coxas: listras externas (29..32)
  ".....y4441....1444y.....",
  ".....y4441....1444y.....",
  ".....y4441....1444y.....",
  ".....y3441....1443y.....", // joelhos (33..35)
  ".....y3441....1443y.....",
  ".....y3441....1443y.....",
  ".....y4441....1444y.....", // canelas (36..39)
  ".....y4441....1444y.....",
  ".....y4441....1444y.....",
  ".....y4441....1444y.....",
  ".....y441...144y........", // tornozelos (40..41) — afunilados
  ".....y441...144y........",
  "....1mkkkk....kkkkm1....", // botas (42)
  "....1kkkkk....kkkkk1...."  // (43)
];
function frontIdle() {
  const g = blank(44);
  paste(g, HEAD_F, 0); paste(g, TORSO_F, 12); paste(g, LEGS_F, 28);
  put(g, 15, 5, 'yG'); put(g, 16, 5, 'gG');                    // distintivo no peito esquerdo
  [17, 20, 23].forEach(y => set(g, 12, y, 'y'));               // botões no centro
  [[7, 15], [8, 16], [9, 17], [10, 18], [11, 19], [12, 20], [13, 21], [14, 22], [15, 23], [16, 24], [17, 25]]
    .forEach(([x, y]) => set(g, x, y, 'k'));                   // faixa transversal
  for (let y = 19; y <= 24; y++) set(g, 8, y, '3');             // dobra do peito
  for (let y = 29; y <= 32; y++) { set(g, 6, y, '5'); set(g, 15, y, '5'); } // luz nas coxas
  // braços de 3px, separados do torso por borda escura (x4 / x19)
  for (let y = 13; y <= 14; y++) { put(g, y, 2, '44'); put(g, y, 20, '44'); }
  for (let y = 15; y <= 23; y++) { put(g, y, 2, '341'); put(g, y, 19, '143'); }
  set(g, 3, 15, '5'); set(g, 3, 16, '5'); set(g, 20, 15, '5'); set(g, 20, 16, '5'); // luz das mangas
  put(g, 24, 2, 'yyy'); put(g, 24, 19, 'yyy'); put(g, 25, 2, 'yyy'); put(g, 25, 19, 'yyy');
  put(g, 26, 2, 'SS8'); put(g, 26, 19, '8SS'); put(g, 27, 2, 'SSS'); put(g, 27, 19, 'SSS');
  return g.map(r => r.join(''));
}

// ================= PERFIL (tudo que se move) =================
const HEAD_P = [
  ".......11111111.......", // copa
  ".......155555551......", // copa clara
  ".......1447yG41.......", // emblema
  ".......1kkkkkkk1......", // faixa preta
  ".......1kkkkkkkkkk....", // aba projetada para a frente
  ".......1HHHHHSSS1.....", // cabelo atrás / testa
  ".......1SSSSSkSS1.....", // olho
  ".......1SSSSSSSS8s....", // nariz + sombra
  ".......1HSSSSSSsS1....", // orelha + boca
  "........1SSSS81.......", // queixo
  ".........1HHH1........"  // pescoço
];
const TORSO_P = [
  "........1yyyyyy1........", // golinha (11)
  "......1yy4444444441.....", // ombreira dourada (12)
  "......1554444444451.....", // ombro com luz (13)
  "......155444444431......", // peito (14..24)
  "......155444444431......",
  "......155444444431......",
  "......155444444431......",
  "......155444444431......",
  "......155444444431......",
  "......155444444431......",
  "......155444444431......",
  "......155444444431......",
  "......155444444531......", // cintura (25)
  "......1kkkkkkyGkk1......", // cinto + fivela (26)
  "......111111111111......"  // quadris (27)
];
// Pernas perfil (linhas 28..43): frente x11-14, trás x7-10 (ajustadas por pose)
const LEGS_P = {
  passing: [
    ".......13311441......",".......13311441......",".......13311441......",".......13311441......",
    ".......13311441......",".......13311441......",".......13311441......",".......13311441......",
    ".......13311441......",".......13311441......",".......13311441......",".......13311441......",
    ".......13311441......",".......13311441......",
    ".......mkkk.mkkkk.....",".......kkkk.kkkkk....."
  ],
  strideF: [ // frente projetada; trás arrastada (bota conectada)
    "......1331.1441.........","......1331.1441.........","......1331.1441.........","......1331.1441.........",
    "......1331.1441.........","......1331.1441.........","......1331.1441.........","......1331.1441.........",
    "......1331.1441.........","......1331.1441.........",
    ".....mkkk...1441........",".....kkkk...1441........",
    "............1441.........","............1441.........","............1441.........",
    "............mkkkk.......","............kkkkk......."
  ],
  strideB: [ // frente arrastada; trás projetada
    ".......1331.1441.........",".......1331.1441.........",".......1331.1441.........",".......1331.1441.........",
    ".......1331.1441.........",".......1331.1441.........",".......1331.1441.........",".......1331.1441.........",
    ".......1331.1441.........",".......1331.1441.........",
    ".....mkkk...1441........",".....kkkk...1441........",
    "............1441.........","............1441.........","............1441.........",
    "............mkkkk.......","............kkkkk......."
  ],
  jump: [ // recolhidas, botas altas (duas linhas)
    "......1331.1441.........","......1331.1441.........","......1331.1441.........","......1331.1441.........",
    "......1331.1441.........","............1441.........",
    ".....mkkk...1441........",".....kkkk...1441........",
    "............1441.........","............1441.........",
    "............mkkkk.......","............kkkkk.......",
    "........................","........................","........................","........................"
  ],
  fall: [ // frente plantada; trás levantada
    "......1331.1441.........","......1331.1441.........","......1331.1441.........","......1331.1441.........",
    "......1331.1441.........","......1331.1441.........","......1331.1441.........","......1331.1441.........",
    "......1331.1441.........","......1331.1441.........",
    ".....mkkk...1441........",".....kkkk...1441........",
    "............1441.........","............1441.........",
    "............mkkkk.......","............kkkkk.......","............kkkkk......."
  ],
  climb: [ // frente levantada; trás no chão
    "......1331.1441.........","......1331.1441.........","......1331.1441.........","......1331.1441.........",
    "......1331.1441.........","......1331.1441.........",
    "............1441.........","............1441.........",
    "............mkkkk.......","............kkkkk.......",
    "......1331..............","......1331..............","......1331..............","......1331..............",
    "......mkkk.............","......kkkk.............","......kkkk............."
  ]
};
function dressTorsoP(g) {
  // faixa preta transversal: ombro da frente -> quadril de trás
  [[16, 13], [15, 14], [15, 15], [14, 16], [13, 17], [12, 18], [12, 19], [11, 20], [10, 21], [10, 22], [9, 23], [8, 24], [8, 25]]
    .forEach(([x, y]) => set(g, x, y, 'k'));
  [15, 18, 21, 24].forEach(y => set(g, 16, y, 'y')); // botões na borda frontal do peito
  for (let y = 29; y <= 40; y++) if (g[y] && g[y][14] === '4') set(g, 14, y, 'y'); // listra da perna da frente
  for (let y = 29; y <= 32; y++) { if (g[y] && g[y][12] === '4') set(g, 12, y, '5'); } // luz na frente
}
function armFrontP(g, kind) { // braço da frente (x17..18)
  if (kind === 'hang') {
    for (let y = 13; y <= 23; y++) put(g, y, 17, '43');
    put(g, 24, 17, 'yy'); put(g, 25, 17, 'yy'); put(g, 26, 17, 'S8'); put(g, 27, 17, 'SS');
  } else if (kind === 'back') {
    for (let y = 13; y <= 24; y++) put(g, y, 17, '33'); put(g, 25, 17, 's');
  } else if (kind === 'fwd') {
    for (let y = 13; y <= 18; y++) put(g, y, 17, '43');
    put(g, 19, 18, '44'); put(g, 20, 19, '44'); put(g, 21, 20, '44'); put(g, 22, 21, 'S8');
  } else if (kind === 'raised') {
    put(g, 12, 17, '4'); put(g, 11, 17, '444'); put(g, 10, 18, '444'); put(g, 9, 20, 'S8');
  }
}
function armBackP(g, kind) { // braço de trás, escuro (x4..5)
  if (kind === 'hang') {
    for (let y = 13; y <= 23; y++) put(g, y, 4, '33'); put(g, 24, 4, 's');
  } else if (kind === 'back') {
    for (let y = 13; y <= 20; y++) put(g, y, 4, '33'); put(g, 21, 4, 's');
  }
}
function profile(legs, frontArm = 'hang', backArm = 'hang') {
  const g = blank(44);
  paste(g, HEAD_P, 0); paste(g, TORSO_P, 11); paste(g, LEGS_P[legs], 28);
  dressTorsoP(g); armFrontP(g, frontArm); armBackP(g, backArm);
  return g.map(r => r.join(''));
}
function crouchP() {
  const g = blank(22);
  paste(g, HEAD_P, 0);
  put(g, 11, 8, '1yyyyyy1'); put(g, 12, 6, '1yy4444444441');
  put(g, 13, 6, '155444444431'); put(g, 14, 6, '155444444431'); put(g, 15, 6, '155444444431');
  put(g, 16, 6, '1kkkkkkyGkk1'); // cinto
  put(g, 17, 6, '111111111111');
  put(g, 18, 7, '13311441'); put(g, 19, 7, '13311441');
  put(g, 20, 5, 'mkkkk.1mkkkk'); put(g, 21, 5, 'kkkkk.1kkkkk');
  [[15, 13], [14, 14], [13, 15]].forEach(([x, y]) => set(g, x, y, 'k'));
  set(g, 16, 13, 'y'); set(g, 16, 14, 'y');
  for (let y = 12; y <= 16; y++) { put(g, y, 17, '43'); put(g, y, 4, '33'); }
  put(g, 17, 17, 'yy'); put(g, 18, 17, 'S8'); put(g, 17, 4, 's');
  return g.map(r => r.join(''));
}

const NEW = {
  idle: frontIdle(),
  run: [
    profile('strideF', 'back', 'hang'), profile('passing', 'hang', 'hang'),
    profile('strideB', 'fwd', 'hang'),  profile('passing', 'hang', 'hang'),
    profile('strideF', 'back', 'hang'), profile('passing', 'hang', 'hang'),
    profile('strideB', 'fwd', 'hang'),  profile('passing', 'hang', 'hang')
  ],
  jump: profile('jump', 'raised', 'hang'),
  fall: profile('fall', 'fwd', 'back'),
  crouch: crouchP(),
  climb: profile('climb', 'raised', 'hang'),
  capture: profile('strideF', 'fwd', 'hang'),
  impact: profile('fall', 'raised', 'back')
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
console.log('Validação OK: idle frontal + run×8 perfil + 6 poses perfil; 24 col, pé=44 / agachado=22, chaves CPAL válidas');

// OLD de kk.html
const html = fs.readFileSync(path.join(ROOT, 'kk.html'), 'utf8');
const oi = html.indexOf('officer:{');
const ti = html.indexOf('\n  },\n  thief:{', oi);
const OLD = eval('({' + html.slice(oi + 'officer:{'.length, ti) + '})');

const preview = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Proposta v4 — Policial (avaliação)</title>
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
<h1>Policial — proposta v4 (frente parado / perfil em movimento)</h1>
<p class="note">Regra do dono: parado = <b>de frente</b>; andando, saltando e agachado = <b>perfil</b>, rosto
para a direção. O sprite atual dá só as dimensões (24×44; agachado 24×22). Elementos da referência PS2 com
sombreamento: ombreiras, golinha, distintivo, botões, faixa transversal, punhos, listras e fivela. Render de
avaliação — <code>kk.html</code> NÃO foi alterado.</p>
<h2>Idle de frente — atual × proposta</h2>
<div class="row" id="idle"></div>
<h2>Corrida de perfil (8 quadros) — atual × proposta</h2>
<div class="row" id="runOld"></div>
<div class="row" id="runNew"></div>
<h2>Poses de perfil — proposta</h2>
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
draw(document.getElementById('idle'), NEW.idle, 'PROPOSTA v4 — idle de frente', 6);
OLD.run.forEach((g, i) => draw(document.getElementById('runOld'), g, 'ATUAL run ' + (i + 1), 5));
NEW.run.forEach((g, i) => draw(document.getElementById('runNew'), g, 'PROPOSTA run ' + (i + 1), 5));
for (const [k, lab] of [['jump', 'salto'], ['fall', 'queda'], ['crouch', 'agachado (24×22)'], ['climb', 'escada rolante'], ['capture', 'captura'], ['impact', 'impacto']])
  draw(document.getElementById('poses'), NEW[k], 'proposta ' + lab, 6);
const gs = document.getElementById('gameScale');
draw(gs, OLD.idle, 'ATUAL idle · 1×', 1);
draw(gs, NEW.idle, 'PROPOSTA idle frente · 1×', 1);
draw(gs, NEW.run[0], 'PROPOSTA run 1 perfil · 1×', 1);
draw(gs, NEW.crouch, 'PROPOSTA agachado · 1×', 1);
</script></body></html>`;
const previewPath = path.join(ROOT, 'docs', 'preview-policial-v4.html');
fs.writeFileSync(previewPath, preview);
console.log('Preview:', previewPath);
(async () => {
  try {
    const { chromium } = require('playwright');
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1180, height: 900 } });
    await page.goto('file://' + previewPath);
    await page.waitForTimeout(400);
    const out = path.join(ROOT, 'docs', 'screenshots', 'policial-v4-proposta.png');
    await page.screenshot({ path: out, fullPage: true });
    await browser.close();
    console.log('Screenshot:', out);
  } catch (e) { console.log('Playwright indisponível:', e.message.split('\n')[0]); }
})();
