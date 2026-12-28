// PROPOSTA v10 (fora do kk.html): policial 16-bit, exatamente como na imagem de referência.
// Proporções MEDIDAS no herói da imagem: cabeça ~29%, torso ~33%, pernas ~38%
// => cabeça 13 / torso 14 / pernas 17 linhas (24x44; agachado 24x22).
// Detalhes: frontal com dois olhos; boné grande com emblema; distintivo retangular;
// 2 botões; cinto com fivela; SEM faixa, SEM listras, SEM punhos dourados; mãos de pele.
// Idle/agachado/captura = frente; movimento = perfil. Gate de qualidade >99,5%.
// Rodar: node tests/tmp-render-policial-v10.js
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

// Cabeça FRONTAL (13 linhas): boné grande, dois olhos, rosto maior.
const HEAD_F = [
  "........33444444........", // 0 copa
  ".......155555551........", // 1 copa clara
  ".......144444441........", // 2 copa
  ".......1kkkkkkk1........", // 3 faixa preta
  ".......1kkkkkkkkk4......", // 4 aba
  ".......1HHSSSSSH1.......", // 5 cabelo nas laterais
  ".......1HHSSHHH1.......", // 6 sobrancelhas
  ".......1HSkSSkSH1.......", // 7 dois olhos (x10 e x13)
  ".......1SSSSSSS8s1......", // 8 nariz
  ".......1SSSSSSSs1.......", // 9 boca
  ".......1SSSSSSS1........", // 10 queixo
  "..........1sSS1.........", // 11 pescoço
  "........1yyyyyy1........"  // 12 golinha
];
// Cabeça de PERFIL (13 linhas).
const HEAD_P = [
  "........33444444........",
  ".......155555551........",
  ".......144444441........",
  ".......1kkkkkkk1........",
  ".......1kkkkkkkkk4......",
  ".......1HHHSSS81.......", // cabelo atrás / testa
  ".......1HHSSSHH1.......", // sobrancelha
  ".......1HSSSkSS1........", // olho (x12)
  ".......1HSSSSSSS8s.....", // nariz
  ".......1HSSSSSSs1.......",
  ".......1SSSSSSS1........",
  "..........1sSS1.........",
  "........1yyyyyy1........"
];
const TORSO_F = [
  "....1yG4444444444Gy1....", // 13 ombreiras douradas (x4-19)
  ".....15544444444431.....", // 14 peito (x5-18)
  ".....15544444444431.....", // 15
  ".....15544444444431.....", // 16
  ".....15544444444431.....", // 17
  ".....15544444444431.....", // 18
  ".....15544444444431.....", // 19
  ".....15544444444431.....", // 20
  ".....15544444444431.....", // 21
  ".....15544444444431.....", // 22
  ".....15544444444431.....", // 23
  ".....15544444444431.....", // 24
  ".....1kkkkkkkkkkkk1.....", // 25 cinto (x5-18)
  ".....1kkkkkkkkkkkk1....."  // 26 cinto
];
const LEGS_F = [
  ".....11111....11111.....", // 26 quadris
  ".....44441....14444.....", // 27 coxas
  ".....44441....14444.....", // 28
  ".....44441....14444.....", // 29
  ".....44441....14444.....", // 30
  ".....44441....14444.....", // 31
  ".....34441....14443.....", // 32 joelhos
  ".....34441....14443.....", // 33
  ".....34441....14443.....", // 34
  ".....44441....14444.....", // 35 canelas
  ".....44441....14444.....", // 36
  ".....44441....14444.....", // 37
  ".....4441.....1444.......", // 38 tornozelos
  ".....4441.....1444.......", // 40
  ".....4441.....1444.......", // 41
  "....1mkkkk....kkkkm1....", // 42 botas
  "....1kkkkk....kkkkk1...."  // 43
];
function buildIdle() {
  const g = blank(44);
  paste(g, HEAD_F, 0); paste(g, TORSO_F, 13); paste(g, LEGS_F, 27);
  put(g, 2, 13, 'GG'); put(g, 2, 9, 'y'); // emblema + stud do boné
  put(g, 9, 12, 'ss'); // boca
  put(g, 15, 6, 'yGGy'); put(g, 16, 6, 'yGGy'); // distintivo retangular
  set(g, 12, 17, 'y'); set(g, 12, 20, 'y'); // 2 botões dourados
  put(g, 25, 11, 'GGG'); put(g, 26, 11, 'GkG'); // fivela
  for (let y = 28; y <= 32; y++) { set(g, 6, y, '5'); set(g, 15, y, '5'); } // luz nas coxas
  for (let y = 13; y <= 22; y++) { put(g, y, 3, '34'); put(g, y, 19, '43'); } // mangas
  for (let y = 23; y <= 26; y++) { put(g, y, 3, 'SS'); put(g, y, 19, 'SS'); } // mãos grandes
  return rowsOf(g);
}
const IDLE = buildIdle();

// Pernas de perfil (17 linhas): sem listras; bota conectada.
function legBlock(x, legs, front) {
  const rows = [];
  for (let i = 0; i < 17; i++) {
    const r = new Array(W).fill('.');
    if (i < legs) {
      const pat = front ? (i >= 5 && i <= 7 ? '14443' : '14441') : (i >= 5 && i <= 7 ? '3341' : '3441');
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
  for (let i = 0; i < 17; i++) {
    const r = new Array(W).fill('.');
    const x = x0 + dir * Math.min(2, Math.floor(i / 2));
    if (i < legs) {
      const pat = front ? (i >= 5 && i <= 7 ? '14443' : '14441') : (i >= 5 && i <= 7 ? '3341' : '3441');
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
  passing: mergeLegs(legBlock(7, 15, false), legBlock(12, 15, true)),
  strideF: mergeLegs(diagLeg(8, -1, 10, false), diagLeg(12, 1, 15, true)),
  strideB: mergeLegs(diagLeg(7, 1, 15, false), diagLeg(13, -1, 10, true)),
  jump:    mergeLegs(legBlock(6, 7, false), legBlock(13, 9, true)),
  fall:    mergeLegs(diagLeg(8, -1, 12, false), legBlock(13, 15, true)),
  climb:   mergeLegs(legBlock(7, 15, false), legBlock(13, 8, true))
};

function clearArmCols(g, x0, x1, y0, y1) {
  for (let y = y0; y <= y1 && y < g.length; y++)
    for (let x = x0; x <= x1; x++) if (g[y][x] !== '.') g[y][x] = '.';
}
function armFront(g, kind) { // braço da frente (x17..18)
  if (kind === 'hang') {
    for (let y = 13; y <= 22; y++) put(g, y, 17, '43');
    put(g, 23, 17, 'SS'); put(g, 24, 17, 'SS'); put(g, 25, 17, 'SS'); put(g, 26, 17, 'SS');
  } else if (kind === 'back') {
    for (let y = 13; y <= 21; y++) put(g, y, 17, '33');
    put(g, 22, 17, 'SS'); put(g, 23, 17, 'SS');
  } else if (kind === 'fwd') {
    for (let y = 13; y <= 18; y++) put(g, y, 17, '43');
    put(g, 19, 16, '44'); put(g, 20, 17, '44'); put(g, 21, 17, '44');
    put(g, 22, 17, 'SS'); put(g, 23, 17, 'SS');
  } else if (kind === 'raised') {
    put(g, 13, 17, '44'); put(g, 12, 17, '444'); put(g, 11, 18, '444'); put(g, 10, 20, 'SS');
  }
}
function armBack(g, kind) { // braço de trás (x3..4)
  if (kind === 'hang') {
    for (let y = 13; y <= 22; y++) put(g, y, 3, '54');
    put(g, 23, 3, 'SS'); put(g, 24, 3, 'SS'); put(g, 25, 3, 'SS'); put(g, 26, 3, 'SS');
  } else if (kind === 'back') {
    for (let y = 13; y <= 19; y++) put(g, y, 3, '44');
    put(g, 20, 3, 'SS'); put(g, 21, 3, 'SS');
  } else if (kind === 'fwd') {
    for (let y = 13; y <= 18; y++) put(g, y, 3, '54');
    put(g, 19, 5, '44'); put(g, 20, 6, '44'); put(g, 21, 7, 'SS');
  }
}
function profile(legs, frontArm = 'hang', backArm = 'hang') {
  const g = blank(44);
  paste(g, HEAD_P, 0);
  IDLE.slice(13, 27).forEach((row, i) => put(g, 13 + i, 0, row));
  LEGS[legs].forEach((row, i) => put(g, 27 + i, 0, row));
  clearArmCols(g, 1, 4, 13, 26); clearArmCols(g, 17, 22, 13, 26);
  armFront(g, frontArm); armBack(g, backArm);
  return rowsOf(g);
}
function crouchP() {
  const g = clone(IDLE).slice(0, 8);
  const body = [
    "........1yyyyyy1........", // 8 golinha
    "....1yG4444444444Gy1....", // 9 ombreiras
    ".....15544444444431.....", // 10
    ".....15544444444431.....", // 11
    ".....1kkkkkkyGkkkk1.....", // 12 cinto + fivela
    ".....11111111111111.....", // 13 quadris
    "......44441444..........", // 14 pernas dobradas
    "......44441444..........", // 15
    ".....1mkkkk.1mkkkk......", // 16 botas
    ".....1kkkkk.1kkkkk......", // 17
    ".....1kkkkk.1kkkkk......", // 18
    ".....1kkkkk.1kkkkk......", // 19
    ".....1kkkkk.1kkkkk......", // 20
    ".....1kkkkk.1kkkkk......"  // 21
  ];
  body.forEach((row, i) => g.push(row.split('')));
  put(g, 10, 6, 'yGGy'); set(g, 11, 12, 'y'); // distintivo + botão
  for (let y = 9; y <= 11; y++) { put(g, y, 3, '34'); put(g, y, 19, '43'); }
  put(g, 12, 3, 'SS'); put(g, 12, 19, 'SS'); put(g, 13, 3, 'SS'); put(g, 13, 19, 'SS');
  return rowsOf(g).slice(0, 22);
}
function captureP() { // interagir: frente, braço direito estendido p/ baixo
  const g = clone(IDLE);
  clearArmCols(g, 19, 22, 13, 26);
  for (let y = 13; y <= 18; y++) put(g, y, 19, '43');
  put(g, 19, 18, '44'); put(g, 20, 17, '44'); put(g, 21, 17, '44');
  put(g, 22, 17, 'SS'); put(g, 23, 17, 'SS');
  return rowsOf(g);
}

const NEW = {
  idle: IDLE,
  run: [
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

// GATE DE QUALIDADE (>99,5%): estrutura, paleta sem ruído, SEM faixa, SEM listras,
// conectividade única, continuidade, proporções 13/14/17, alternância, rosto.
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
      if ((c === 'H' || c === 's') && y >= 13) noise = true;
      if (c === 'k' && y >= 13 && y <= 23 && row.split('').filter(ch => ch === 'k').length < 4) noise = true; // sem faixa
      if (c === 'y' && y >= 27) noise = true; // sem listras nas calças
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
      if (y <= 12) return runs <= 2;
      if (y >= 27) return runs <= 3;
      return runs === 1;
    });
    t(name + ' continuidade de linhas', runsOk);
    t(name + ' topo preenchido', [...grid[0]].some(c => c !== '.'));
    if (name !== 'jump') t(name + ' base preenchida', [...grid[grid.length - 1]].some(c => c !== '.'));
    if (FRONT.has(name)) t(name + ' frente (olhos x10 e x13)', grid[7][10] === 'k' && grid[7][13] === 'k');
    else t(name + ' perfil (olho x12)', grid[7][12] === 'k');
  }
  t('cinto + fivela', NEW.idle[25].includes('GGG') && NEW.idle[26][11] === 'G' && NEW.idle[26][12] === 'k');
  t('ombreiras + distintivo + botões', NEW.idle[13].includes('y') && NEW.idle[15].slice(6, 10).includes('G')
    && NEW.idle[17][12] === 'y' && NEW.idle[20][12] === 'y');
  t('proporções 13/14/17', [0, 12, 13, 26, 27, 43].every(y => [...NEW.idle[y]].some(c => c !== '.')));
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
<title>Proposta v10 — Policial 16-bit (referência)</title>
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
<h1>Policial — proposta v10 (16-bit, proporções da referência)</h1>
<p class="note">Proporções <b>medidas</b> no herói da imagem: cabeça ~29%, torso ~33%, pernas ~38% ⇒
<b>cabeça 13 / torso 14 / pernas 17</b> (24×44; agachado 24×22). Frontal com dois olhos, boné grande
com emblema, distintivo retangular, 2 botões, cinto com fivela, mãos grandes de pele — <b>sem</b> faixa,
<b>sem</b> listras, <b>sem</b> punhos dourados. Parado/agachado = frente; movimento = perfil.
Gate de qualidade: <b>&gt; 99,5%</b>. Render de avaliação — <code>kk.html</code> NÃO foi alterado.</p>
<h2>Idle frontal — atual × proposta v10</h2>
<div class="row" id="idle"></div>
<h2>Corrida de perfil (8 quadros) — atual × proposta v10</h2>
<div class="row" id="runOld"></div>
<div class="row" id="runNew"></div>
<h2>Poses — proposta v10</h2>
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
draw(document.getElementById('idle'), NEW.idle, 'PROPOSTA v10 — idle frontal (16-bit)', 6);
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
const previewPath = path.join(ROOT, 'docs', 'preview-policial-v10.html');
fs.writeFileSync(previewPath, preview);
console.log('Preview:', previewPath);
(async () => {
  try {
    const { chromium } = require('playwright');
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1180, height: 900 } });
    await page.goto('file://' + previewPath);
    await page.waitForTimeout(400);
    const out = path.join(ROOT, 'docs', 'screenshots', 'policial-v10-proposta.png');
    await page.screenshot({ path: out, fullPage: true });
    await browser.close();
    console.log('Screenshot:', out);
  } catch (e) { console.log('Playwright indisponível:', e.message.split('\n')[0]); }
})();
