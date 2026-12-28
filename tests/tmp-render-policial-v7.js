// PROPOSTA v7 (fora do kk.html): reproduz a figura da referência PS2.
// Base: grade 24x44 traçada da imagem (downsample por média de célula + quantização
// CPAL), com limpeza manual guiada pelos zooms da referência (boné, rosto, cinto,
// listras). Parado = frente 3/4 da figura; em movimento = perfil, rosto p/ a direção
// (a cabeça traçada já é de perfil). Pernas com bota conectada (bootAt == nº de linhas).
// Rodar: node tests/tmp-render-policial-v7.js
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const W = 24;
const CPAL = {"1":"#0c0620","2":"#0a0f30","3":"#112288","4":"#2244cc","5":"#4477ee","6":"#ccd6ff","7":"#8ab0ff","g":"#b08010","y":"#f0c020","G":"#ffe066","d":"#7a5210","u":"#fff7c0","U":"#fffbe0","s":"#c89060","S":"#f0c090","8":"#ffd9b0","9":"#ffe9cc","H":"#8a5a3a","k":"#0a0812","m":"#101014","M":"#181818","z":"#3a3a4a","x":"#999999","X":"#c8c8d8","w":"#5c5c7a","W":"#8a8a98","i":"#b8b8c8","I":"#f0f0f0","o":"#ffffff","O":"#fffcf0","Q":"#fff3d9","r":"#3a0a20","R":"#5c0f1a","e":"#881122","E":"#cc2233","a":"#ff5566","A":"#ff7766","F":"#ff9988","p":"#5c2c14","P":"#884422","b":"#b06a34","v":"#d99a5b","V":"#ffd9a3","J":"#3a1c0e"};

// Grade traçada (herói da referência -> 24x44)
const TRACED = [
"........33w44444ww......",
"......w3222333wWw3......",
"......322Mz233Hsz.......",
".......mmMJppJMMMmm.....",
".........HMssHMPP.......",
"........HsHsssvss.......",
"........MJbsssvsb.......",
".........sbHHHbss.......",
"........w2zzzHp.........",
"....svGvv3333Hz22z......",
"...w332MMHHwWw3wH333....",
"..w33332MddHPwwwww333...",
"..w32332MMM33w33sw233...",
".w32333M2MM2333323223...",
".w33332M2MM23333w3223...",
"ww2332mM22MM3333H3M23...",
"ww332..222MM333333M23...",
"w3333..222MM3333ww2233..",
"w3333..3222M3w33zw323w..",
"w3333..322MmM22zzz2223w.",
".zzWWz.mmmM.MMMHJPMMzzW.",
".w3333.2zMMM2MMzpz2M233w",
".32zzz.wz2223333333MMzw.",
"..ssvFvzH233322MM223HvF.",
"..Svsvbsp23332M22233Pssv",
"..sbHHbHz23332M2223zpHbs",
"....PPzpz3333MM22233pP..",
"......wH23333MM22233....",
"......wH333322M22233....",
"......wH3333.2M22233....",
".....wWz3333..222333....",
".....wzw222...222233....",
"....5wH2222...322222....",
"....5zz2332..w322223....",
"....wH23322..3.2223.....",
"...w3H3332...222223.....",
"...wwH3332...222223.....",
"...3zz3322...222223.....",
"...3H2332....222222.....",
"..wwH3322....222233w....",
"..wWw3332....2223333....",
"..3H33333....Mmm2MMM....",
"..2MMmmM.....MmmM.......",
"..M....MM....MMMmMMMMM.M"
];

function clone(g) { return g.map(r => r.split('')); }
function set(g, x, y, ch) { if (x >= 0 && x < W && y >= 0 && y < g.length) g[y][x] = ch; }
function put(g, y, x, str) { [...str].forEach((ch, i) => set(g, x + i, y, ch)); }
function rowsOf(g) { return g.map(r => r.join('')); }

// Limpeza da grade traçada: cabeça (zooms), cinto/fivela, listras douradas, ruído lateral.
function cleanIdle() {
  const g = clone(TRACED);
  // clareia o torso traçado: a média de célula escureceu 3/4 -> 2/M/w (a faixa preta é 'M'/'k', preservada)
  for (let y = 10; y <= 19; y++) for (let x = 5; x <= 18; x++) {
    if (g[y][x] === '2' || g[y][x] === 'z') g[y][x] = '3';
    else if (g[y][x] === 'w' || g[y][x] === 'W') g[y][x] = '4';
  }
  // normaliza ruído da traçada no torso: sobra só azul (3/4) + faixa preta (M->k)
  for (let y = 12; y <= 19; y++) for (let x = 2; x <= 20; x++) {
    const c = g[y][x];
    if (c === 'M') g[y][x] = 'k';
    else if ('Hdvs pJP'.includes(c) || c === '2' || c === 'z' || c === 'w' || c === 'W' || c === 'm') g[y][x] = '4';
  }
  put(g, 10, 8, '1yyyyyy1'); // golinha dourada
  put(g, 11, 4, 'yGy'); put(g, 11, 17, 'yGy'); // ombreiras douradas
  // faixa transversal diagonal (substitui a coluna vertical da traçada): ombro esq. -> quadril dir.
  for (let y = 12; y <= 19; y++) for (let x = 9; x <= 11; x++) g[y][x] = '4';
  [[6, 12], [7, 13], [8, 14], [9, 15], [10, 16], [11, 17], [12, 18], [13, 19]].forEach(([x, y]) => set(g, x, y, 'k'));
  // cabeça 0..9: boné azul com faixa preta e aba, rosto de perfil p/ a direita
  put(g, 0, 8, '33444444'); set(g, 16, 0, '.');
  put(g, 1, 7, '155555551');
  put(g, 2, 7, '144444441'); put(g, 2, 13, 'GG'); // emblema dourado
  put(g, 3, 7, '1kkkkkkk1');
  put(g, 4, 7, '1kkkkkkkkkk'); // aba projetada
  put(g, 5, 7, '1HHHSSS81'); put(g, 5, 11, 'HHH'); // cabelo atrás / testa + sobrancelha grossa
  put(g, 6, 7, '1HHHSkSS1'); // sobrancelha + olho
  put(g, 7, 7, '1HSSSSSSS8s'); // nariz
  put(g, 8, 7, '1HSSSSSSs1'); // orelha + boca
  put(g, 9, 10, '1sSS1'); // pescoço
  // cinto + fivela (linhas 20..21)
  for (let x = 5; x <= 18; x++) { set(g, x, 20, 'k'); set(g, x, 21, 'k'); }
  put(g, 20, 11, 'GGG'); put(g, 21, 11, 'GkG'); // fivela quadrada
  // distintivo retangular dourado no peito (linha 13..14, x5..6)
  put(g, 13, 5, 'yG'); put(g, 14, 5, 'yG');
  // botões dourados no peito direito
  [13, 16, 19].forEach(y => set(g, 13, y, 'y'));
  // punhos dourados (linhas 22..23, braços traçados nas laterais)
  put(g, 22, 2, 'yy'); put(g, 22, 18, 'yy');
  // listras douradas nas calças: borda externa de cada perna (linhas 24..41)
  for (let y = 24; y <= 41; y++) { set(g, 6, y, 'y'); set(g, 17, y, 'y'); }
  // botas: linhas 42..43 pretas, ponta alinhada à perna
  put(g, 42, 4, '1mkkkk'); put(g, 42, 13, '1mkkkk');
  put(g, 43, 4, '1kkkkk'); put(g, 43, 13, '1kkkkk');
  return rowsOf(g);
}
const IDLE = cleanIdle();

// Torso traçado limpo (linhas 0..21 do idle) — reaproveitado nas poses de perfil.
function torsoBlock() {
  const g = clone(IDLE);
  return g.slice(0, 22);
}

// Pernas de perfil (linhas 22..43): bota sempre conectada (bootAt == nº de linhas de perna).
function legBlock(x, legs, front) {
  const rows = [];
  for (let i = 0; i < 22; i++) {
    const r = new Array(W).fill('.');
    if (i < legs) {
      const pat = front ? (i >= 9 && i <= 11 ? '1443y' : '1441y') : (i >= 9 && i <= 11 ? 'y343' : 'y441');
      [...pat].forEach((ch, k) => r[x + k] = ch);
    } else if (i === legs || i === legs + 1) {
      const p = i === legs ? '1mkkkk' : '1kkkkk';
      [...p].forEach((ch, k) => r[x - 1 + k] = ch);
    }
    rows.push(r.join(''));
  }
  return rows;
}
// passing: juntas; strideF: frente p/ frente, trás curta (bota levantada conectada);
// strideB: espelho; jump: ambas recolhidas; fall: frente no chão, trás arrastada; climb: frente curta, trás no chão.
function mergeLegs(a, b) {
  return a.map((row, i) => {
    const r = row.split('');
    [...b[i]].forEach((ch, x) => { if (ch !== '.') r[x] = ch; });
    return r.join('');
  });
}
// perna diagonal (passada): x desloca 1px a cada 3 linhas; bota conectada na ponta
function diagLeg(x0, dir, legs, front) {
  const rows = [];
  for (let i = 0; i < 22; i++) {
    const r = new Array(W).fill('.');
    const x = x0 + dir * Math.min(2, Math.floor(i / 3));
    if (i < legs) {
      const pat = front ? (i >= 9 && i <= 11 ? '1443y' : '1441y') : (i >= 9 && i <= 11 ? 'y343' : 'y441');
      [...pat].forEach((ch, k) => r[x + k] = ch);
    } else if (i === legs || i === legs + 1) {
      const p = i === legs ? '1mkkkk' : '1kkkkk';
      [...p].forEach((ch, k) => r[x - 1 + k] = ch);
    }
    rows.push(r.join(''));
  }
  return rows;
}
const LEGS = {
  passing: mergeLegs(legBlock(7, 20, false), legBlock(12, 20, true)),
  strideF: mergeLegs(diagLeg(8, -1, 14, false), diagLeg(12, 1, 20, true)),
  strideB: mergeLegs(diagLeg(7, 1, 20, false), diagLeg(13, -1, 14, true)),
  jump:    mergeLegs(legBlock(6, 8, false), legBlock(13, 10, true)),
  fall:    mergeLegs(diagLeg(8, -1, 16, false), legBlock(13, 20, true)),
  climb:   mergeLegs(legBlock(7, 20, false), legBlock(13, 10, true))
};

function clearArmCols(g, x0, x1, y0, y1) {
  for (let y = y0; y <= y1 && y < g.length; y++)
    for (let x = x0; x <= x1; x++) if (g[y][x] !== '.') g[y][x] = '.';
}
function armFront(g, kind) { // braço da frente (x17..18), sobre a grade completa 44 linhas
  if (kind === 'hang') {
    for (let y = 12; y <= 19; y++) put(g, y, 17, '43');
    put(g, 20, 17, 'yy'); put(g, 21, 17, 'yy'); put(g, 22, 17, 'S8'); put(g, 23, 17, 'SS');
  } else if (kind === 'back') {
    for (let y = 12; y <= 20; y++) put(g, y, 17, '33');
    put(g, 21, 17, 'SS');
  } else if (kind === 'fwd') {
    for (let y = 12; y <= 17; y++) put(g, y, 17, '43');
    put(g, 18, 18, '44'); put(g, 19, 19, '44'); put(g, 20, 20, '44'); put(g, 21, 20, 'SS');
  } else if (kind === 'raised') {
    put(g, 11, 17, '4'); put(g, 10, 17, '444'); put(g, 9, 18, '444'); put(g, 8, 20, 'SS');
  }
}
function armBack(g, kind) { // braço de trás (x3..4): '5' na borda externa p/ contraste no fundo escuro
  if (kind === 'hang') {
    for (let y = 12; y <= 19; y++) put(g, y, 3, '54');
    put(g, 20, 3, 'yy'); put(g, 21, 3, 'SS'); put(g, 22, 3, 'SS');
  } else if (kind === 'back') {
    for (let y = 12; y <= 18; y++) put(g, y, 3, '44');
    put(g, 19, 3, 'SS');
  } else if (kind === 'fwd') {
    for (let y = 12; y <= 17; y++) put(g, y, 3, '54');
    put(g, 18, 5, '44'); put(g, 19, 6, '44'); put(g, 20, 7, 'SS');
  }
}
function profile(legs, frontArm = 'hang', backArm = 'hang') {
  // grade completa primeiro (44 linhas): os braços precisam das linhas 22..23
  const g = [...torsoBlock().map(r => [...r]), ...LEGS[legs].map(r => r.split(''))];
  clearArmCols(g, 1, 6, 12, 26); clearArmCols(g, 17, 22, 12, 26);
  armFront(g, frontArm); armBack(g, backArm);
  return rowsOf(g);
}
function crouchP() {
  const g = clone(IDLE).slice(0, 10);
  const body = [
    "........1yyyyyy1........", // 10 golinha
    "....1yy4444444444yy1....", // 11 ombreiras
    ".....155444444444431....", // 12
    ".....155444444444431....", // 13
    ".....1kkkkkkyGkkkk1.....", // 14 cinto + fivela
    "......111111111111......", // 15 quadris
    "......y4441444y.........", // 16 pernas dobradas
    "......y4441444y.........", // 17
    ".....1mkkkk.1mkkkk......", // 18 botas
    ".....1kkkkk.1kkkkk......", // 19
    ".....1kkkkk.1kkkkk......", // 20
    "........................"  // 21 (preenchida abaixo)
  ];
  body.forEach((row, i) => g.push(row.split('')));
  put(g, 13, 5, 'yG'); put(g, 14, 5, 'yG'); set(g, 13, 12, 'y'); set(g, 16, 12, 'k'); set(g, 17, 12, 'k');
  put(g, 12, 3, '34'); put(g, 12, 19, '43'); put(g, 13, 3, '34'); put(g, 13, 19, '43');
  put(g, 14, 3, 'yy'); put(g, 14, 19, 'yy'); put(g, 15, 3, 'SS'); put(g, 15, 19, 'SS');
  return rowsOf(g).slice(0, 22);
}

const NEW = {
  idle: IDLE,
  run: [ // braços em oposição às pernas
    profile('strideF', 'back', 'fwd'), profile('passing', 'hang', 'hang'),
    profile('strideB', 'fwd', 'back'), profile('passing', 'hang', 'hang'),
    profile('strideF', 'back', 'fwd'), profile('passing', 'hang', 'hang'),
    profile('strideB', 'fwd', 'back'), profile('passing', 'hang', 'hang')
  ],
  jump: profile('jump', 'raised', 'back'),
  fall: profile('fall', 'fwd', 'back'),
  crouch: crouchP(),
  climb: profile('climb', 'raised', 'back'),
  capture: profile('strideF', 'fwd', 'back'),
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
console.log('Validação OK: idle traçado + run×8 perfil + 6 poses; chaves CPAL válidas');

// OLD de kk.html
const html = fs.readFileSync(path.join(ROOT, 'kk.html'), 'utf8');
const oi = html.indexOf('officer:{');
const ti = html.indexOf('\n  },\n  thief:{', oi);
const OLD = eval('({' + html.slice(oi + 'officer:{'.length, ti) + '})');

const preview = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Proposta v7 — Policial (traçado da referência)</title>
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
<h1>Policial — proposta v7 (traçado da referência PS2)</h1>
<p class="note">Base: o herói da referência reduzido para a grade 24×44 por média de célula e quantização
na CPAL do jogo, com limpeza manual (boné, rosto, cinto/fivela, listras douradas). Cabeça 10 / torso 12 /
pernas 22 linhas — as proporções medidas na figura. Parado = 3/4 da figura; em movimento = perfil, rosto
para a direção. Render de avaliação — <code>kk.html</code> NÃO foi alterado.</p>
<h2>Idle — atual × proposta v7</h2>
<div class="row" id="idle"></div>
<h2>Corrida de perfil (8 quadros) — atual × proposta v7</h2>
<div class="row" id="runOld"></div>
<div class="row" id="runNew"></div>
<h2>Poses de perfil — proposta v7</h2>
<div class="row" id="poses"></div>
<h2>Escala de jogo (1×)</h2>
<div class="row" id="gameScale"></div>
<p class="foot">Proposta independente — <code>kk.html</code> NÃO foi alterado. Se aprovada, a integração
substitui <code>SPR.officer</code> mantendo as chaves de pose atuais.</p>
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
draw(document.getElementById('idle'), NEW.idle, 'PROPOSTA v7 — idle (traçado)', 6);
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
const previewPath = path.join(ROOT, 'docs', 'preview-policial-v7.html');
fs.writeFileSync(previewPath, preview);
console.log('Preview:', previewPath);
(async () => {
  try {
    const { chromium } = require('playwright');
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1180, height: 900 } });
    await page.goto('file://' + previewPath);
    await page.waitForTimeout(400);
    const out = path.join(ROOT, 'docs', 'screenshots', 'policial-v7-proposta.png');
    await page.screenshot({ path: out, fullPage: true });
    await browser.close();
    console.log('Screenshot:', out);
  } catch (e) { console.log('Playwright indisponível:', e.message.split('\n')[0]); }
})();
