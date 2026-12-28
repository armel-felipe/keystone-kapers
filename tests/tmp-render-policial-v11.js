// PROPOSTA v11 (fora do kk.html): policial 16-bit, exatamente como na imagem de referência.
// Detalhes da referência: vista FRONTAL com dois olhos; boné com emblema dourado e stud;
// distintivo retangular dourado; 2 botões dourados; cinto preto com fivela; SEM faixa
// diagonal, SEM listras nas calças, SEM punhos dourados; mãos de pele; botas pretas.
// Idle/agachado/captura = frente; andar/corrida/salto/queda/escada/impacto = perfil.
// Grid 24x44 (agachado 24x22), CPAL do jogo. Gate de qualidade >99,5%.
// Rodar: node tests/tmp-render-policial-v11.js
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const W = 24;
const CPAL = {"1":"#0c0620","2":"#0a0f30","3":"#112288","4":"#2244cc","5":"#4477ee","6":"#ccd6ff","7":"#8ab0ff","g":"#b08010","y":"#f0c020","G":"#ffe066","d":"#7a5210","u":"#fff7c0","U":"#fffbe0","s":"#c89060","S":"#f0c090","8":"#ffd9b0","9":"#ffe9cc","H":"#8a5a3a","k":"#0a0812","m":"#101014","M":"#181818","z":"#3a3a4a","x":"#999999","X":"#c8c8d8","w":"#5c5c7a","W":"#8a8a98","i":"#b8b8c8","I":"#f0f0f0","o":"#ffffff","O":"#fffcf0","Q":"#fff3d9","r":"#3a0a20","R":"#5c0f1a","e":"#881122","E":"#cc2233","a":"#ff5566","A":"#ff7766","F":"#ff9988","p":"#5c2c14","P":"#884422","b":"#b06a34","v":"#d99a5b","V":"#ffd9a3","J":"#3a1c0e"};

function set(g, x, y, ch) { if (x >= 0 && x < W && y >= 0 && y < g.length) g[y][x] = ch; }
function put(g, y, x, str) { [...str].forEach((ch, i) => set(g, x + i, y, ch)); }
function rowsOf(g) { return g.map(r => r.join('')); }
function blank(h) { return Array.from({ length: h }, () => Array(W).fill('.')); }
function paste(g, lines, y0) { lines.forEach((row, i) => put(g, y0 + i, 0, row)); }
function clone(g) { return g.map(r => r.split('')); }

// Cabeça em 3/4 (idle/agachado/captura), como o herói da imagem:
// boné com viseira clara p/ a direita, um olho (x13), nariz projetado, cabelo marrom à esquerda.
const HEAD_F = [
  "........33444444........", // 0 copa
  ".......155555551........", // 1 copa clara
  ".......1y444GG41........", // 2 stud + emblema dourado (x13-14)
  ".......1kkkkkkk1........", // 3 faixa preta
  ".......1kkkkkkkk555.....", // 4 faixa + viseira clara (x16-18)
  ".......1HHSSSSSS1.......", // 5 cabelo (x8-9) / rosto
  ".......1HHSSSkSS1.......", // 6 um olho (x13)
  ".......1HSSSSSSSs.......", // 7 nariz projetado (x16-17)
  ".......1SSSSSSss1.......", // 8 boca (x14-15)
  "..........1sSS1........."  // 9 pescoço
];
// Cabeça de PERFIL (movimento): um olho, nariz projetado.
const HEAD_P = [
  "........33444444........",
  ".......155555551........",
  ".......144444441........",
  ".......1kkkkkkk1........",
  ".......1kkkkkkkkk4......",
  ".......1HHHSSS81.......", // cabelo atrás / testa
  ".......1HHHSkSS1.......", // olho (x12)
  ".......1HSSSSSSS8s.....", // nariz
  ".......1HSSSSSSs1.......",
  "..........1sSS1........."
];
const TORSO_F = [
  "........1yyyyyy1........", // 10 golinha
  "....1yG4444444444Gy1....", // 11 ombreiras douradas (x4-19)
  ".....15544444444431.....", // 12 peito (x5-18)
  ".....15544444444431.....", // 13
  ".....15544444444431.....", // 14
  ".....15544444444431.....", // 15
  ".....15544444444431.....", // 16
  ".....15544444444431.....", // 17
  ".....15544444444431.....", // 18
  ".....15544444444431.....", // 19
  ".....1kkkkkkkkkkkk1.....", // 20 cinto (x5-18)
  ".....1kkkkkkkkkkkk1....."  // 21 cinto
];
const LEGS_F = [
  ".....11111....11111.....", // 22 quadris
  ".....11111....11111.....", // 23
  ".....44441....14444.....", // 24 coxas (sem listras)
  ".....44441....14444.....", // 25
  ".....44441....14444.....", // 26
  ".....44441....14444.....", // 27
  ".....44441....14444.....", // 28
  ".....44441....14444.....", // 29
  ".....34441....14443.....", // 30 joelhos
  ".....34441....14443.....", // 31
  ".....34441....14443.....", // 32
  ".....44441....14444.....", // 33 canelas
  ".....44441....14444.....", // 34
  ".....44441....14444.....", // 35
  ".....44441....14444.....", // 36
  ".....4441.....1444.......", // 37 tornozelos (4px)
  ".....4441.....1444.......", // 38
  ".....4441.....1444.......", // 39
  ".....4441.....1444.......", // 40
  ".....4441.....1444.......", // 41
  "....1mkkkk....kkkkm1....", // 42 botas
  "....1kkkkk....kkkkk1...."  // 43
];
function buildIdle() {
  const g = blank(44);
  paste(g, HEAD_F, 0); paste(g, TORSO_F, 10); paste(g, LEGS_F, 22);
  // emblema/stud já estão na HEAD_F (linha 2)
  put(g, 13, 6, 'yGGy'); put(g, 14, 6, 'yGGy'); // distintivo retangular (esquerda)
  set(g, 15, 15, 'y'); set(g, 15, 18, 'y'); // 2 botões dourados deslocados p/ a direita
  put(g, 20, 11, 'GGG'); put(g, 21, 11, 'GkG'); // fivela
  for (let y = 24; y <= 29; y++) { set(g, 6, y, '5'); set(g, 15, y, '5'); } // luz nas coxas
  // braços: mangas 2px, mãos GRANDES de pele (sem punhos dourados)
  for (let y = 12; y <= 19; y++) { put(g, y, 3, '34'); put(g, y, 19, '43'); }
  for (let y = 20; y <= 23; y++) { put(g, y, 3, 'SSS'); put(g, y, 19, 'SSS'); }
  return rowsOf(g);
}
const IDLE = buildIdle();

// Pernas de perfil: sem listras; bota sempre conectada (bootAt == nº de linhas).
function legBlock(x, legs, front) {
  const rows = [];
  for (let i = 0; i < 22; i++) {
    const r = new Array(W).fill('.');
    if (i < legs) {
      const pat = front ? (i >= 9 && i <= 11 ? '14443' : '14441') : (i >= 9 && i <= 11 ? '3341' : '3441');
      [...pat].forEach((ch, k) => r[x + k] = ch);
    } else if (i === legs || i === legs + 1) {
      const p = i === legs ? '1mkkkk' : '1kkkkk';
      [...p].forEach((ch, k) => r[x - 1 + k] = ch);
    }
    rows.push(r.join(''));
  }
  return rows;
}
function diagLeg(x0, dir, legs, front) {
  const rows = [];
  for (let i = 0; i < 22; i++) {
    const r = new Array(W).fill('.');
    const x = x0 + dir * Math.min(2, Math.floor(i / 3));
    if (i < legs) {
      const pat = front ? (i >= 9 && i <= 11 ? '14443' : '14441') : (i >= 9 && i <= 11 ? '3341' : '3441');
      [...pat].forEach((ch, k) => r[x + k] = ch);
    } else if (i === legs || i === legs + 1) {
      const p = i === legs ? '1mkkkk' : '1kkkkk';
      [...p].forEach((ch, k) => r[x - 1 + k] = ch);
    }
    rows.push(r.join(''));
  }
  return rows;
}
function mergeLegs(a, b) {
  return a.map((row, i) => {
    const r = row.split('');
    [...b[i]].forEach((ch, x) => { if (ch !== '.') r[x] = ch; });
    return r.join('');
  });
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
function armFront(g, kind) { // braço da frente (x17..18), mãos de pele
  if (kind === 'hang') {
    for (let y = 12; y <= 21; y++) put(g, y, 17, '43');
    put(g, 22, 17, 'SS'); put(g, 23, 17, 'SS');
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
function armBack(g, kind) { // braço de trás (x3..4), '5' na borda externa
  if (kind === 'hang') {
    for (let y = 12; y <= 21; y++) put(g, y, 3, '54');
    put(g, 22, 3, 'SS'); put(g, 23, 3, 'SS');
  } else if (kind === 'back') {
    for (let y = 12; y <= 18; y++) put(g, y, 3, '44');
    put(g, 19, 3, 'SS');
  } else if (kind === 'fwd') {
    for (let y = 12; y <= 17; y++) put(g, y, 3, '54');
    put(g, 18, 5, '44'); put(g, 19, 6, '44'); put(g, 20, 7, 'SS');
  }
}
function profile(legs, frontArm = 'hang', backArm = 'hang') {
  // cabeça de perfil + torso frontal limpo (x5-18) + pernas de perfil
  const g = blank(44);
  paste(g, HEAD_P, 0);
  IDLE.slice(10, 22).forEach((row, i) => put(g, 10 + i, 0, row));
  LEGS[legs].forEach((row, i) => put(g, 22 + i, 0, row));
  clearArmCols(g, 1, 4, 12, 26); clearArmCols(g, 17, 22, 12, 26);
  armFront(g, frontArm); armBack(g, backArm);
  return rowsOf(g);
}
function crouchP() {
  const g = clone(IDLE).slice(0, 10);
  const body = [
    "........1yyyyyy1........", // 10 golinha
    "....1yG4444444444Gy1....", // 11 ombreiras
    ".....15544444444431.....", // 12
    ".....15544444444431.....", // 13
    ".....1kkkkkkyGkkkk1.....", // 14 cinto + fivela
    ".....11111111111111.....", // 15 quadris
    "......44441444..........", // 16 pernas dobradas
    "......44441444..........", // 17
    ".....1mkkkk.1mkkkk......", // 18 botas
    ".....1kkkkk.1kkkkk......", // 19
    ".....1kkkkk.1kkkkk......", // 20
    ".....1kkkkk.1kkkkk......"  // 21
  ];
  body.forEach((row, i) => g.push(row.split('')));
  put(g, 12, 6, 'yGGy'); set(g, 13, 12, 'y'); // distintivo + botão
  for (let y = 12; y <= 13; y++) { put(g, y, 3, '34'); put(g, y, 19, '43'); }
  put(g, 14, 3, 'SS'); put(g, 14, 19, 'SS'); put(g, 15, 3, 'SS'); put(g, 15, 19, 'SS');
  return rowsOf(g).slice(0, 22);
}
function captureP() { // interagir: frente, braço direito estendido p/ baixo
  const g = clone(IDLE);
  clearArmCols(g, 19, 22, 12, 23);
  for (let y = 12; y <= 17; y++) put(g, y, 19, '43');
  put(g, 18, 18, '44'); put(g, 19, 17, '44'); put(g, 20, 17, '44'); put(g, 21, 17, 'SS');
  return rowsOf(g);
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
  capture: captureP(),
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
console.log('Validação OK: idle frontal + run×8 perfil + 6 poses; chaves CPAL válidas');

// GATE DE QUALIDADE (>99,5% ou nada é entregue): estrutura, paleta sem ruído,
// SEM faixa diagonal (sem 'k' no torso), SEM listras (sem 'y' nas pernas),
// conectividade única, continuidade, proporções, alternância, direção do rosto.
function qualityGate() {
  let pass = 0, total = 0, fails = [];
  const t = (name, ok) => { total++; if (ok) pass++; else fails.push(name); };
  const BAN = new Set(['w','W','z','x','X','i','I','2','M','d','v','p','J','P','b','e','E','a','A','F','r','R','o','O','Q','u','U','g']);
  const FRONT = new Set(['idle', 'crouch', 'capture']);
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
      if (c === 'k' && y >= 12 && y <= 19 && row.split('').filter(ch => ch === 'k').length < 4) noise = true; // sem faixa (cinto/bota: 4+ 'k')
      if (c === 'y' && y >= 22) noise = true;            // sem listras nas calças
    }));
    t(name + ' sem ruído / sem faixa / sem listras', !noise);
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
      if (isCrouch) return runs <= 2;
      if (y <= 11) return runs <= 2;
      if (y >= 22) return runs <= 3;
      return runs === 1;
    });
    t(name + ' continuidade de linhas', runsOk);
    t(name + ' topo preenchido', [...grid[0]].some(c => c !== '.'));
    if (!isCrouch && name !== 'jump') t(name + ' base preenchida', [...grid[grid.length - 1]].some(c => c !== '.'));
    if (FRONT.has(name)) t(name + ' 3/4 (olho x13)', grid[6][13] === 'k' && grid[6][10] === 'S');
    else t(name + ' perfil (olho x12)', grid[6][12] === 'k');
  }
  t('cinto + fivela', NEW.idle[20].includes('GGG') && NEW.idle[21][11] === 'G' && NEW.idle[21][12] === 'k');
  t('ombreiras + distintivo + botões', NEW.idle[11].includes('y') && NEW.idle[13].slice(6, 10).includes('G')
    && NEW.idle[15][15] === 'y' && NEW.idle[18][15] === 'y');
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
<title>Proposta v11 — Policial 16-bit (referência)</title>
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
<h1>Policial — proposta v11 (16-bit, da imagem de referência)</h1>
<p class="note">Reprodução detalhada da figura da referência 16-bit: vista em <b>3/4</b> (um olho, nariz projetado),
boné com emblema e stud, distintivo retangular, 2 botões dourados, cinto com fivela, mãos de pele —
<b>sem</b> faixa diagonal, <b>sem</b> listras nas calças, <b>sem</b> punhos dourados. Parado/agachado =
frente; andar/corrida/salto/queda/escada = perfil, rosto para a direção. Cabeça 10 / torso 12 / pernas 22
(24×44; agachado 24×22). Gate de qualidade: <b>&gt; 99,5%</b> de checks automáticos. Render de avaliação —
<code>kk.html</code> NÃO foi alterado.</p>
<h2>Idle frontal — atual × proposta v11</h2>
<div class="row" id="idle"></div>
<h2>Corrida de perfil (8 quadros) — atual × proposta v11</h2>
<div class="row" id="runOld"></div>
<div class="row" id="runNew"></div>
<h2>Poses — proposta v11</h2>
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
draw(document.getElementById('idle'), NEW.idle, 'PROPOSTA v11 — idle frontal (16-bit)', 6);
OLD.run.forEach((g, i) => draw(document.getElementById('runOld'), g, 'ATUAL run ' + (i + 1), 5));
NEW.run.forEach((g, i) => draw(document.getElementById('runNew'), g, 'PROPOSTA run ' + (i + 1), 5));
for (const [k, lab] of [['jump', 'salto'], ['fall', 'queda'], ['crouch', 'agachado frontal (24×22)'], ['climb', 'escada rolante'], ['capture', 'captura / interagir'], ['impact', 'impacto']])
  draw(document.getElementById('poses'), NEW[k], 'proposta ' + lab, 6);
const gs = document.getElementById('gameScale');
draw(gs, OLD.idle, 'ATUAL idle · 1×', 1);
draw(gs, NEW.idle, 'PROPOSTA idle frontal · 1×', 1);
draw(gs, NEW.run[0], 'PROPOSTA run 1 perfil · 1×', 1);
draw(gs, NEW.crouch, 'PROPOSTA agachado · 1×', 1);
</script></body></html>`;
const previewPath = path.join(ROOT, 'docs', 'preview-policial-v11.html');
fs.writeFileSync(previewPath, preview);
console.log('Preview:', previewPath);
(async () => {
  try {
    const { chromium } = require('playwright');
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1180, height: 900 } });
    await page.goto('file://' + previewPath);
    await page.waitForTimeout(400);
    const out = path.join(ROOT, 'docs', 'screenshots', 'policial-v11-proposta.png');
    await page.screenshot({ path: out, fullPage: true });
    await browser.close();
    console.log('Screenshot:', out);
  } catch (e) { console.log('Playwright indisponível:', e.message.split('\n')[0]); }
})();
