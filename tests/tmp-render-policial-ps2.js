// PROPOSTA (fora do kk.html): policial 2D baseado na referência PS2.
// Gera matrizes, valida (24 col; pé=44, agachado=22; chaves do CPAL),
// escreve docs/preview-policial-ps2-2d.html e captura PNG via Playwright.
// NÃO altera kk.html. Rodar: node tests/tmp-render-policial-ps2.js
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const W = 24;

// CPAL idêntico ao de kk.html (extraído da preview 24×44 já aprovada)
const CPAL = {"1":"#0c0620","2":"#0a0f30","3":"#112288","4":"#2244cc","5":"#4477ee","6":"#ccd6ff","7":"#8ab0ff","g":"#b08010","y":"#f0c020","G":"#ffe066","d":"#7a5210","u":"#fff7c0","U":"#fffbe0","s":"#c89060","S":"#f0c090","8":"#ffd9b0","9":"#ffe9cc","H":"#8a5a3a","k":"#0a0812","m":"#101014","M":"#181818","z":"#3a3a4a","x":"#999999","X":"#c8c8d8","w":"#5c5c7a","W":"#8a8a98","i":"#b8b8c8","I":"#f0f0f0","o":"#ffffff","O":"#fffcf0","Q":"#fff3d9","r":"#3a0a20","R":"#5c0f1a","e":"#881122","E":"#cc2233","a":"#ff5566","A":"#ff7766","F":"#ff9988","p":"#5c2c14","P":"#884422","b":"#b06a34","v":"#d99a5b","V":"#ffd9a3","J":"#3a1c0e"};

// ---------- blocos compartilhados (vista lateral, olhando para a direita) ----------
const HEAD = [
  ".........111111.........", // copa do boné
  "........155555551.......",
  ".......1554775yG1.......", // emblema dourado na frente da copa
  ".......1kkkkkkkk1.......", // faixa preta do boné
  ".......1kkkkkkkkkk......", // aba preta projetada para a frente
  ".......1HHHHHSSS1.......", // cabelo atrás / rosto
  ".......1SSSSSkSS1.......", // olho (k)
  ".......1SSSSSSSS8s......", // nariz (8) + sombra
  ".......1HSSSSSSsS1.......", // orelha (H) + boca (s)
  "........1SSSS81.........", // queixo
  ".........1HHH1...........", // pescoço
  "........1yyyyy1...........", // golinha dourada
  ".........1SS1............." // pescoço sob a golinha
];
const TORSO = [
  "......1yyG4444441.......", // ombreira dourada (ombro traseiro)
  "......15444444431.......",
  "......15444444431.......",
  "......15444444431.......",
  "......15444444431.......",
  "......15444444431.......",
  "......15444444431.......",
  "......15444444431.......",
  "......15444444431.......",
  "......15444444431.......",
  "......15444444431.......",
  "......15444444431.......",
  "......11111111111.......",
  "......1kkkkkkyGk1......."  // cinto preto + fivela dourada
];
// Pernas (linhas 27..43). '4' = perna da frente (luz), '3' = perna de trás (sombra)
const LEGS = {
  idle: [
    "......13311441......","......13311441......","......13311441......","......13311441......",
    "......13311441......","......13311441......","......13311441......","......13311441......",
    "......13311441......","......13311441......","......13311441......","......13311441......",
    "......13311441......","......13311441......",
    "......mkkk1mkkkk.....","......kkkk.kkkkk.....","......kkkk.kkkkk....."
  ],
  fwd: [ // perna da frente projetada; perna de trás arrastada e levantada (bota conectada)
    "......1331.1441.........","......1331.1441.........","......1331.1441.........","......1331.1441.........",
    "......1331.1441.........","......1331.1441.........","......1331.1441.........","......1331.1441.........",
    "......1331.1441.........","......1331.1441.........",
    ".....mkkk...1441........",".....kkkk...1441........",
    "............1441.........","............1441.........","............1441.........",
    "............mkkkk.......","............kkkkk.......","............kkkkk......."
  ],
  back: [ // perna de trás projetada; perna da frente arrastada e levantada (bota conectada)
    ".......1331.1441.........",".......1331.1441.........",".......1331.1441.........",".......1331.1441.........",
    ".......1331.1441.........",".......1331.1441.........",".......1331.1441.........",".......1331.1441.........",
    ".......1331.1441.........",".......1331.1441.........",
    ".....mkkk...1441........",".....kkkk...1441........",
    "............1441.........","............1441.........","............1441.........",
    "............mkkkk.......","............kkkkk.......","............kkkkk......."
  ],
  together: [ // passo de passagem: pernas juntas, com vão entre as botas
    "........1331.1441.......","........1331.1441.......","........1331.1441.......","........1331.1441.......",
    "........1331.1441.......","........1331.1441.......","........1331.1441.......","........1331.1441.......",
    "........1331.1441.......","........1331.1441.......","........1331.1441.......","........1331.1441.......",
    "........1331.1441.......","........1331.1441.......",
    "........mkkk.mkkkk......","........kkkk.kkkkk......","........kkkk.kkkkk......"
  ],
  jump: [ // joelhos flexionados, pés recolhidos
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
  climb: [ // perna da frente levantada (escada rolante)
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

// Faixa preta transversal (assinatura da referência) + botões dourados frontais
function dressTorso(g, y0) {
  [[15, 1], [14, 2], [14, 3], [13, 4], [12, 5], [12, 6], [11, 7], [10, 8], [10, 9], [9, 10], [8, 11]].forEach(([x, dy]) => set(g, x, y0 + dy, 'k'));
  [[15, 2], [15, 5], [15, 8], [15, 11]].forEach(([x, dy]) => set(g, x, y0 + dy, 'y'));
  // listra dourada na perna da frente (lado direito, da frente ao tornozelo)
  for (let y = 28; y <= 40; y++) if (g[y][14] === '4') set(g, 14, y, 'y');
}
function armFront(g, kind) {
  if (kind === 'hang') {
    put(g, 13, 17, '43'); for (let y = 14; y <= 22; y++) put(g, y, 17, '43');
    put(g, 23, 17, 'yy'); put(g, 24, 17, 'S8');
  } else if (kind === 'downBack') { // braço para trás, mão baixa
    for (let y = 14; y <= 24; y++) put(g, y, 17, '3'); put(g, 25, 17, 's');
  } else if (kind === 'fwd') { // balanço para a frente
    put(g, 14, 17, '44'); put(g, 15, 18, '44'); put(g, 16, 19, '44'); put(g, 17, 20, '44');
    put(g, 18, 20, 'S8');
  } else if (kind === 'up') { // elevado para a frente (salto/subida/captura)
    put(g, 13, 17, '4'); put(g, 12, 17, '444'); put(g, 11, 18, '444'); put(g, 10, 19, 'S8');
  } else if (kind === 'grab') { // estendido à altura do peito (captura)
    put(g, 15, 17, '4444'); put(g, 16, 17, '4444'); put(g, 15, 21, 'S'); put(g, 16, 21, '8');
  }
}
function armBack(g, kind) {
  if (kind === 'hang') { for (let y = 14; y <= 22; y++) put(g, y, 5, '3'); put(g, 23, 5, 's'); }
  else if (kind === 'up') { for (let y = 10; y <= 14; y++) put(g, y, 5, '3'); put(g, 9, 5, 's'); }
  else if (kind === 'fwd') { put(g, 14, 5, '33'); put(g, 15, 4, '33'); put(g, 16, 3, '33'); put(g, 17, 2, 's8'); }
}
function compose(legs, frontArm = 'hang', backArm = 'hang') {
  const g = blank(44);
  paste(g, HEAD, 0); paste(g, TORSO, 13); paste(g, LEGS[legs], 27);
  dressTorso(g, 13); armFront(g, frontArm); armBack(g, backArm);
  return g.map(r => r.join(''));
}
function crouch() {
  const g = blank(22);
  paste(g, HEAD.slice(0, 12), 0);
  put(g, 12, 6, '1yyG4444441'); put(g, 13, 6, '15444444431'); put(g, 14, 6, '15444444431');
  put(g, 15, 6, '15444444431'); put(g, 16, 6, '15444444431'); put(g, 17, 6, '1kkkkkkyGk1');
  put(g, 18, 6, '13311441'); put(g, 19, 6, '13311441');
  put(g, 20, 6, 'mkkk1mkkkk'); put(g, 21, 6, 'kkkk.kkkkk');
  // faixa curta + botões
  [[14, 13], [13, 14], [12, 15], [11, 16], [10, 17]].forEach(([x, y]) => set(g, x, y, 'k'));
  [[15, 13], [15, 15]].forEach(([x, y]) => set(g, x, y, 'y'));
  // braços baixos
  for (let y = 12; y <= 17; y++) put(g, y, 17, '43');
  put(g, 18, 17, 'yy'); put(g, 19, 17, 'S8');
  for (let y = 12; y <= 18; y++) put(g, y, 5, '3');
  put(g, 19, 5, 's');
  return g.map(r => r.join(''));
}

const NEW = {
  idle: compose('idle'),
  run: [
    compose('fwd', 'downBack', 'hang'), compose('together', 'hang', 'hang'),
    compose('back', 'fwd', 'hang'),     compose('together', 'hang', 'hang'),
    compose('fwd', 'downBack', 'hang'), compose('together', 'hang', 'hang'),
    compose('back', 'fwd', 'hang'),     compose('together', 'hang', 'hang')
  ],
  jump: compose('jump', 'up', 'hang'),
  fall: compose('fall', 'fwd', 'fwd'),
  crouch: crouch(),
  climb: compose('climb', 'up', 'hang'),
  capture: compose('fwd', 'grab', 'hang'),
  impact: compose('fall', 'up', 'up')
};

// ---------- valida ----------
function check(name, grid) {
  const wantH = name === 'crouch' ? 22 : 44;
  if (grid.length !== wantH) throw new Error(`${name}: altura ${grid.length} != ${wantH}`);
  grid.forEach((row, y) => {
    if (row.length !== W) throw new Error(`${name} linha ${y}: ${row.length} != 24`);
    [...row].forEach((c, x) => { if (c !== '.' && !(c in CPAL)) throw new Error(`${name} (${x},${y}): chave '${c}' desconhecida`); });
  });
}
check('idle', NEW.idle); NEW.run.forEach((g, i) => check('run[' + i + ']', g));
['jump', 'fall', 'crouch', 'climb', 'capture', 'impact'].forEach(k => check(k, NEW[k]));
console.log('Validação OK: idle + run×8 + 6 poses; 24 col, pé=44 / agachado=22, chaves CPAL válidas');

// ---------- extrai OLD de kk.html ----------
const html = fs.readFileSync(path.join(ROOT, 'kk.html'), 'utf8');
const oi = html.indexOf('officer:{');
const ti = html.indexOf('\n  },\n  thief:{', oi);
const OLD = eval('({' + html.slice(oi + 'officer:{'.length, ti) + '})');
console.log('OLD extraído de kk.html:', Object.keys(OLD).join(', '));

// ---------- escreve preview ----------
const preview = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Proposta PS2 → 2D — Policial (sem alterar o jogo)</title>
<style>
  body{background:#0e1a24;color:#f0f0f0;font-family:system-ui,sans-serif;margin:24px}
  h1{font-size:22px} h2{color:#f0c020;margin-top:32px;font-size:17px}
  .note{max-width:920px;line-height:1.6;color:#b8b8c8;font-size:14px}
  .row{display:flex;gap:22px;flex-wrap:wrap;align-items:flex-end;margin:12px 0}
  .card{text-align:center;background:#101014;border:1px solid #3a3a4a;padding:12px;border-radius:8px}
  .card p{margin:8px 0 0;font-size:13px;color:#8ab0ff;max-width:230px}
  canvas{image-rendering:pixelated;background:#1a3242;border-bottom:4px solid #f0c020}
  table{border-collapse:collapse;max-width:920px} th,td{border:1px solid #3a3a4a;padding:7px 10px;text-align:left;font-size:13px;color:#b8b8c8}
  th{color:#f0c020;background:#121e28} .legend{display:flex;gap:16px;flex-wrap:wrap;margin:8px 0}
  .sw{display:flex;align-items:center;gap:6px;font-size:12px;color:#b8b8c8}
  .sw i{width:14px;height:14px;display:inline-block;border:1px solid #000}
  .foot{color:#8d99a8;font-size:12px;margin-top:24px}
</style></head><body>
<h1>Policial — proposta PS2 → 2D (perfil lateral)</h1>
<p class="note">A referência é um sprite 3D de baixa poligonagem em vista 3/4. Esta proposta a traduz para o
<b>2D lateral</b> do jogo: mesmo grid <b>24×44</b> (agachado 24×22), mesma paleta <b>CPAL/MAT</b> e o mesmo
espelhamento por direção de <code>drawChar</code>. Nada aqui foi escrito em <code>kk.html</code> — é um render
de avaliação, aguardando aprovação.</p>
<h2>Idle — atual × proposta</h2>
<div class="row" id="idle"></div>
<h2>Corrida (8 quadros) — atual × proposta</h2>
<div class="row" id="runOld"></div>
<div class="row" id="runNew"></div>
<h2>Poses especiais — proposta</h2>
<div class="row" id="poses"></div>
<h2>Escala de jogo (1×, como aparece no canvas)</h2>
<div class="row" id="gameScale"></div>
<h2>Da referência 3D para o 2D lateral</h2>
<table>
  <tr><th>Referência PS2</th><th>Como vira 2D lateral</th></tr>
  <tr><td>Copa do boné + faixa preta + aba</td><td>Copa <code>5</code>/contorno <code>1</code>, faixa e aba pretas <code>k</code>, emblema <code>yG</code> na frente</td></tr>
  <tr><td>Faixa transversal preta no peito</td><td>Diagonal de <code>k</code> do ombro ao quadril — a assinatura do uniforme</td></tr>
  <tr><td>Botões dourados verticais</td><td>Fileira de <code>y</code> na borda frontal do peito (x=15)</td></tr>
  <tr><td>Ombreira + golinha douradas</td><td>Ombreira <code>1yyG…</code> no ombro e golinha <code>y</code> sob o queixo</td></tr>
  <tr><td>Cinto preto, fivela quadrada dourada</td><td>Linha <code>k</code> com fivela <code>yG</code> na frente</td></tr>
  <tr><td>Listra dourada lateral da calça</td><td>Listra <code>y</code> na borda da perna da frente</td></tr>
  <tr><td>Punho dourado, botas pretas volumosas</td><td>Punho <code>yy</code> no braço da frente; botas <code>k</code> com topo <code>m</code></td></tr>
  <tr><td>Volume 3D / ângulo 3-4</td><td>Descartado: luz à esquerda (<code>5</code>), sombra à direita (<code>3</code>), braço de trás escuro</td></tr>
</table>
<h2>Paleta (inalterada)</h2>
<div class="legend">
  <span class="sw"><i style="background:#0c0620"></i>1 contorno</span>
  <span class="sw"><i style="background:#112288"></i>3 sombra</span>
  <span class="sw"><i style="background:#2244cc"></i>4 base</span>
  <span class="sw"><i style="background:#4477ee"></i>5 luz</span>
  <span class="sw"><i style="background:#f0c020"></i>y ouro</span>
  <span class="sw"><i style="background:#ffe066"></i>G ouro luz</span>
  <span class="sw"><i style="background:#0a0812"></i>k preto</span>
  <span class="sw"><i style="background:#f0c090"></i>S pele</span>
</div>
<p class="foot">Proposta independente — <code>kk.html</code> NÃO foi alterado. Se aprovada, a integração substitui
<code>SPR.officer</code> mantendo as chaves de pose atuais (idle/run/crouch/jump/fall/climb/capture/impact).</p>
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
const idleEl = document.getElementById('idle');
draw(idleEl, OLD.idle, 'ATUAL — idle (kk.html)', 6);
draw(idleEl, NEW.idle, 'PROPOSTA — idle lateral', 6);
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
const previewPath = path.join(ROOT, 'docs', 'preview-policial-ps2-2d.html');
fs.writeFileSync(previewPath, preview);
console.log('Preview escrito:', previewPath);

// ---------- screenshot ----------
(async () => {
  try {
    const { chromium } = require('playwright');
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1180, height: 900 } });
    await page.goto('file://' + previewPath);
    await page.waitForTimeout(400);
    const out = path.join(ROOT, 'docs', 'screenshots', 'policial-ps2-2d-proposta.png');
    await page.screenshot({ path: out, fullPage: true });
    await browser.close();
    console.log('Screenshot:', out);
  } catch (e) {
    console.log('Playwright indisponível:', e.message.split('\n')[0]);
  }
})();
