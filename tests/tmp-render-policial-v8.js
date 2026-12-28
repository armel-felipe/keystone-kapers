// PROPOSTA v8 (fora do kk.html): reproduz a figura da referência PS2.
// Base: grade 24x44 traçada da imagem (downsample por média de célula + quantização
// CPAL), com limpeza manual guiada pelos zooms da referência (boné, rosto, cinto,
// listras). Parado = frente 3/4 da figura; em movimento = perfil, rosto p/ a direção
// (a cabeça traçada já é de perfil). Pernas com bota conectada (bootAt == nº de linhas).
// Rodar: node tests/tmp-render-policial-v8.js
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const W = 24;
const CPAL = {"1":"#0c0620","2":"#0a0f30","3":"#112288","4":"#2244cc","5":"#4477ee","6":"#ccd6ff","7":"#8ab0ff","g":"#b08010","y":"#f0c020","G":"#ffe066","d":"#7a5210","u":"#fff7c0","U":"#fffbe0","s":"#c89060","S":"#f0c090","8":"#ffd9b0","9":"#ffe9cc","H":"#8a5a3a","k":"#0a0812","m":"#101014","M":"#181818","z":"#3a3a4a","x":"#999999","X":"#c8c8d8","w":"#5c5c7a","W":"#8a8a98","i":"#b8b8c8","I":"#f0f0f0","o":"#ffffff","O":"#fffcf0","Q":"#fff3d9","r":"#3a0a20","R":"#5c0f1a","e":"#881122","E":"#cc2233","a":"#ff5566","A":"#ff7766","F":"#ff9988","p":"#5c2c14","P":"#884422","b":"#b06a34","v":"#d99a5b","V":"#ffd9a3","J":"#3a1c0e"};

function clone(g) { return g.map(r => r.split('')); }
function set(g, x, y, ch) { if (x >= 0 && x < W && y >= 0 && y < g.length) g[y][x] = ch; }
function put(g, y, x, str) { [...str].forEach((ch, i) => set(g, x + i, y, ch)); }
function rowsOf(g) { return g.map(r => r.join('')); }
function blank(h) { return Array.from({ length: h }, () => Array(W).fill('.')); }
function paste(g, lines, y0) { lines.forEach((row, i) => put(g, y0 + i, 0, row)); }

// DENOIZING (v8): a traçada era ruídosa nas linhas 22-43 e nas bordas do torso.
// Cabeça: mantida da traçada limpa (silhueta x7-16, perfil p/ a direita).
// Torso e pernas: reconstruídos com largura FIXA por linha (sem bordas irregulares),
// só com as cores da referência: azul 3/4/5, ouro y/G, faixa preta k, pele S/8.
const HEAD = [
  "........33444444........", // 0 copa
  ".......155555551........", // 1 copa clara
  ".......144444441........", // 2 copa + faixa
  ".......1kkkkkkk1........", // 3 faixa preta
  ".......1kkkkkkkkkk.....", // 4 aba projetada
  ".......1HHHSSS81.......", // 5 cabelo atrás / testa
  ".......1HHHSkSS1.......", // 6 sobrancelha + olho
  ".......1HSSSSSSS8s.....", // 7 nariz
  ".......1HSSSSSSs1.......", // 8 orelha + boca
  "..........1sSS1........."  // 9 pescoço
];
const TORSO = [
  "........1yyyyyy1........", // 10 golinha dourada
  "....1yG4444444444Gy1....", // 11 ombreiras douradas (x4-19)
  ".....15544444444431.....", // 12 peito (x5-18)
  ".....15544444444431.....", // 13
  ".....15544444444431.....", // 14
  ".....15544444444431.....", // 15 cintura (x5-18)
  ".....15544444444431.....", // 16 cintura (x6-17)
  ".....15544444444431.....", // 17 cintura (x6-17)
  ".....15544444444431.....", // 18 cintura (x6-17)
  ".....15544444444431.....", // 19 cintura (x6-17)
  ".....1kkkkkkkkkkkk1.....", // 20 cinto (x5-18)
  ".....1kkkkkkkkkkkk1....."  // 21 cinto
];
const LEGS_F = [
  ".....11111....11111.....", // 22 quadris
  ".....11111....11111.....", // 23
  ".....y4441....1444y.....", // 24 coxas
  ".....y4441....1444y.....", // 25
  ".....y4441....1444y.....", // 26
  ".....y4441....1444y.....", // 27
  ".....y4441....1444y.....", // 28
  ".....y4441....1444y.....", // 29
  ".....y3441....1443y.....", // 30 joelhos
  ".....y3441....1443y.....", // 31
  ".....y3441....1443y.....", // 32
  ".....y4441....1444y.....", // 33 canelas
  ".....y4441....1444y.....", // 34
  ".....y4441....1444y.....", // 35
  ".....y4441....1444y.....", // 36
  ".....y441.....144y.......", // 37 tornozelos (4px)
  ".....y441.....144y.......", // 38
  ".....y441.....144y.......", // 39
  ".....y441.....144y.......", // 40
  ".....y441.....144y.......", // 41
  "....1mkkkk....kkkkm1....", // 42 botas
  "....1kkkkk....kkkkk1...."  // 43
];
function buildIdle() {
  const g = blank(44);
  paste(g, HEAD, 0); paste(g, TORSO, 10); paste(g, LEGS_F, 22);
  put(g, 2, 13, 'GG'); // emblema dourado no boné
  put(g, 5, 11, 'HHH'); // sobrancelha grossa
  // faixa transversal diagonal: ombro esq. -> quadril dir.
  [[6, 12], [7, 13], [8, 14], [9, 15], [10, 16], [11, 17], [12, 18], [13, 19]].forEach(([x, y]) => set(g, x, y, 'k'));
  put(g, 13, 5, 'yG'); put(g, 14, 5, 'yG'); // distintivo retangular
  [14, 17, 19].forEach(y => set(g, 13, y, 'y')); // botões
  put(g, 20, 11, 'GGG'); put(g, 21, 11, 'GkG'); // fivela quadrada
  for (let y = 24; y <= 29; y++) { set(g, 6, y, '5'); set(g, 15, y, '5'); } // luz nas coxas
  // braços: 2px, separados do torso por borda escura; punhos dourados; mãos 2px
  for (let y = 12; y <= 19; y++) { put(g, y, 3, '34'); put(g, y, 19, '43'); }
  put(g, 20, 3, 'yy'); put(g, 20, 19, 'yy'); put(g, 21, 3, 'yy'); put(g, 21, 19, 'yy');
  put(g, 22, 3, 'SS'); put(g, 22, 19, 'SS'); put(g, 23, 3, 'SS'); put(g, 23, 19, 'SS');
  return rowsOf(g);
}
const IDLE = buildIdle();

// Torso limpo (linhas 0..21 do idle) — reaproveitado nas poses de perfil.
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
    put(g, 18, 16, '44'); put(g, 19, 17, '44'); put(g, 20, 17, '44'); put(g, 21, 17, 'SS');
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
  clearArmCols(g, 1, 4, 12, 26); clearArmCols(g, 17, 22, 12, 26);
  armFront(g, frontArm); armBack(g, backArm);
  return rowsOf(g);
}
function crouchP() {
  const g = clone(IDLE).slice(0, 10);
  const body = [
    "........1yyyyyy1........", // 10 golinha
    "....1yy4444444444yy1....", // 11 ombreiras
    ".....155444444444431....", // 12
    ".....15544444444431.....", // 13
    ".....1kkkkkkyGkkkk1.....", // 14 cinto + fivela
    ".....11111111111111.....", // 15 quadris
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
console.log('Validação OK: idle denoizado + run×8 perfil + 6 poses; chaves CPAL válidas');

// GATE DE QUALIDADE (>99,5% ou nada é entregue): estrutura, paleta sem ruído,
// conectividade única, continuidade de linhas, proporções, alternância e rosto.
function qualityGate() {
  let pass = 0, total = 0, fails = [];
  const t = (name, ok) => { total++; if (ok) pass++; else fails.push(name); };
  const BAN = new Set(['w','W','z','x','X','i','I','2','M','d','v','p','J','P','b','e','E','a','A','F','r','R','o','O','Q','u','U','g']);
  const all = [['idle', NEW.idle, false], ...NEW.run.map((g, i) => ['run[' + i + ']', g, false]),
    ['jump', NEW.jump, false], ['fall', NEW.fall, false], ['crouch', NEW.crouch, true],
    ['climb', NEW.climb, false], ['capture', NEW.capture, false], ['impact', NEW.impact, false]];
  for (const [name, grid, isCrouch] of all) {
    t(name + ' dims', grid.length === (isCrouch ? 22 : 44) && grid.every(r => r.length === W));
    t(name + ' keys', grid.every(r => [...r].every(c => c === '.' || c in CPAL)));
    let noise = false;
    grid.forEach((row, y) => [...row].forEach((c, x) => {
      if (BAN.has(c)) noise = true;
      if (c === 'm' && !row.includes('kkk')) noise = true;
      if ((c === 'H' || c === 's') && y >= 10) noise = true;
    }));
    t(name + ' sem ruído', !noise);
    const solid = (x, y) => x >= 0 && x < W && y >= 0 && y < grid.length && grid[y][x] !== '.';
    t(name + ' sem pixel isolado', grid.every((row, y) => [...row].every((c, x) =>
      c === '.' || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => solid(x + dx, y + dy)))));
    const seen = new Set(); let comps = 0;
    for (let y = 0; y < grid.length; y++) for (let x = 0; x < W; x++) {
      if (!solid(x, y) || seen.has(x + ',' + y)) continue;
      comps++; const q = [[x, y]]; seen.add(x + ',' + y);
      while (q.length) { const [cx, cy] = q.pop();
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]])
          if (solid(cx + dx, cy + dy) && !seen.has((cx + dx) + ',' + (cy + dy))) { seen.add((cx + dx) + ',' + (cy + dy)); q.push([cx + dx, cy + dy]); } }
    }
    t(name + ' componente único', comps === 1);
    const runsOk = grid.every((row, y) => {
      let runs = 0, inRun = false;
      for (const c of row) { if (c !== '.' && !inRun) { runs++; inRun = true; } if (c === '.') inRun = false; }
      const ok = isCrouch ? runs <= 2 : y <= 11 ? runs <= 2 : y >= 22 ? runs <= 3 : runs === 1;
      return ok;
    });
    t(name + ' continuidade de linhas', runsOk);
    t(name + ' topo preenchido', [...NEW.idle[0]].some(c => c !== '.') && [...grid[0]].some(c => c !== '.'));
    if (!isCrouch && name !== 'jump') t(name + ' base preenchida', [...grid[grid.length - 1]].some(c => c !== '.'));
    t(name + ' rosto p/ a direita (olho x12)', NEW.idle[6][12] === 'k' && grid[6][12] === 'k');
  }
  t('cinto + fivela', NEW.idle[20].includes('GGG') && NEW.idle[21][11] === 'G' && NEW.idle[21][12] === 'k');
  t('listras douradas idle', [...Array(13)].every((_, i) => NEW.idle[24 + i][5] === 'y' && NEW.idle[24 + i][18] === 'y')
    && [...Array(5)].every((_, i) => NEW.idle[37 + i][5] === 'y' && NEW.idle[37 + i][17] === 'y'));
  t('proporções 10/12/22', [0, 9, 10, 21, 22, 43].every(y => [...NEW.idle[y]].some(c => c !== '.')));
  t('alternância da corrida', JSON.stringify(NEW.run[0]) === JSON.stringify(NEW.run[4])
    && JSON.stringify(NEW.run[2]) === JSON.stringify(NEW.run[6])
    && ['1', '3', '5', '7'].every(i => JSON.stringify(NEW.run[+i]) === JSON.stringify(NEW.run[1]))
    && JSON.stringify(NEW.run[0]) !== JSON.stringify(NEW.run[1])
    && JSON.stringify(NEW.run[0]) !== JSON.stringify(NEW.run[2]));
  const score = 100 * pass / total;
  console.log('Qualidade: ' + pass + '/' + total + ' checks (' + score.toFixed(2) + '%)' + (fails.length ? ' — falhas: ' + fails.join('; ') : ''));
  if (score <= 99.5) throw new Error('Qualidade ' + score.toFixed(2) + '% <= 99,5% — entrega bloqueada');
}
qualityGate();

// OLD de kk.html
const html = fs.readFileSync(path.join(ROOT, 'kk.html'), 'utf8');
const oi = html.indexOf('officer:{');
const ti = html.indexOf('\n  },\n  thief:{', oi);
const OLD = eval('({' + html.slice(oi + 'officer:{'.length, ti) + '})');

const preview = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Proposta v8 — Policial (traçado da referência)</title>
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
<h1>Policial — proposta v8 (traçado da referência PS2)</h1>
<p class="note">Evolução da v7 com <b>denoizing</b>: a cabeça vem da traçada limpa; torso e pernas foram
reconstruídos com largura fixa por linha (sem bordas irregulares nem ruído de quantização). Cabeça 10 /
torso 12 / pernas 22 linhas — as proporções medidas na figura da referência. Parado = 3/4 da figura; em
movimento = perfil, rosto para a direção. Gate de qualidade: <b>&gt; 99,5%</b> de checks automáticos
(estrutura, paleta, conectividade, proporções, alternância). Render de avaliação — <code>kk.html</code>
NÃO foi alterado.</p>
<h2>Idle — atual × proposta v8</h2>
<div class="row" id="idle"></div>
<h2>Corrida de perfil (8 quadros) — atual × proposta v8</h2>
<div class="row" id="runOld"></div>
<div class="row" id="runNew"></div>
<h2>Poses de perfil — proposta v8</h2>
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
draw(document.getElementById('idle'), NEW.idle, 'PROPOSTA v8 — idle (denoizado)', 6);
OLD.run.forEach((g, i) => draw(document.getElementById('runOld'), g, 'ATUAL run ' + (i + 1), 5));
NEW.run.forEach((g, i) => draw(document.getElementById('runNew'), g, 'PROPOSTA run ' + (i + 1), 5));
for (const [k, lab] of [['jump', 'salto'], ['fall', 'queda'], ['crouch', 'agachado (24×22)'], ['climb', 'escada rolante'], ['capture', 'captura'], ['impact', 'impacto']])
  draw(document.getElementById('poses'), NEW[k], 'proposta ' + lab, 6);
const gs = document.getElementById('gameScale');
draw(gs, OLD.idle, 'ATUAL idle · 1×', 1);
draw(gs, NEW.idle, 'PROPOSTA idle denoizado · 1×', 1);
draw(gs, NEW.run[0], 'PROPOSTA run 1 · 1×', 1);
draw(gs, NEW.crouch, 'PROPOSTA agachado · 1×', 1);
</script></body></html>`;
const previewPath = path.join(ROOT, 'docs', 'preview-policial-v8.html');
fs.writeFileSync(previewPath, preview);
console.log('Preview:', previewPath);
(async () => {
  try {
    const { chromium } = require('playwright');
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1180, height: 900 } });
    await page.goto('file://' + previewPath);
    await page.waitForTimeout(400);
    const out = path.join(ROOT, 'docs', 'screenshots', 'policial-v8-proposta.png');
    await page.screenshot({ path: out, fullPage: true });
    await browser.close();
    console.log('Screenshot:', out);
  } catch (e) { console.log('Playwright indisponível:', e.message.split('\n')[0]); }
})();
