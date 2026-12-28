// Gera preview comparativo (atual vs melhorado) e captura PNG via playwright.
const fs = require('fs');
const path = require('path');

// ---- Matriz ATUAL (de kk.html) ----
const html = fs.readFileSync('/Users/mac/llm server/projetos/keystone_kapers/kk.html', 'utf8');
const start = html.indexOf('officer:{');
const idleStart = html.indexOf('idle:[', start);
const idleEnd = html.indexOf('],', idleStart);
const block = html.slice(idleStart + 6, idleEnd);
const oldRows = []; const re = /"([^"]*)"/g; let m;
while ((m = re.exec(block)) !== null) oldRows.push(m[1]);

// ---- Matriz MELHORADA (gerada) ----
const newRows = JSON.parse(fs.readFileSync('/tmp/idle-32bit.json', 'utf8'));

// ---- CPAL ----
const MAT = {
  navy:  ['#0c0620','#0a0f30','#112288','#2244cc','#4477ee','#8ab0ff','#ccd6ff'],
  metal: ['#0a0812','#101014','#181818','#3a3a4a','#999999','#c8c8d8','#e8e2d4'],
  skin:  ['#5e4448','#8a5a3a','#c89060','#f0c090','#ffd9b0','#ffe9cc','#fff5e4'],
  gold:  ['#4e3a0e','#7a5210','#b08010','#f0c020','#ffe066','#fff7c0','#fffbe0'],
};
const CPAL = {
  '1':MAT.navy[0],'2':MAT.navy[1],'3':MAT.navy[2],'4':MAT.navy[3],'5':MAT.navy[4],'6':MAT.navy[6],'7':MAT.navy[5],
  'g':MAT.gold[2],'y':MAT.gold[3],'G':MAT.gold[4],'d':MAT.gold[1],'u':MAT.gold[5],'U':MAT.gold[6],
  's':MAT.skin[2],'S':MAT.skin[3],'8':MAT.skin[4],'9':MAT.skin[5],'H':MAT.skin[1],
  'k':MAT.metal[0],'m':MAT.metal[1],'M':MAT.metal[2],'z':MAT.metal[3],'x':MAT.metal[4],'X':MAT.metal[5],
};

// ---- Conta pixels alterados ----
let changed = 0;
for (let y = 0; y < 44; y++) for (let x = 0; x < 24; x++)
  if (oldRows[y][x] !== newRows[y][x]) changed++;
console.log('Pixels alterados:', changed, 'de', 44*24, `(${(changed/(44*24)*100).toFixed(1)}%)`);

// ---- HTML do preview ----
const previewHTML = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8">
<title>Comparativo — Policial idle: atual vs 32-bit</title>
<style>
  body{background:#0e1a24;color:#f0f0f0;font-family:system-ui,sans-serif;margin:24px}
  h1{font-size:20px} h2{color:#f0c020;font-size:16px;margin-top:24px}
  .row{display:flex;gap:28px;flex-wrap:wrap;align-items:flex-start;margin:12px 0}
  .card{text-align:center;background:#101014;border:1px solid #3a3a4a;padding:12px;border-radius:8px}
  .card p{margin:8px 0 0;font-size:13px;color:#8ab0ff;max-width:220px}
  canvas{image-rendering:pixelated;background:#1a3242}
  .note{max-width:900px;line-height:1.6;color:#b8b8c8;font-size:14px}
  .legend{display:flex;gap:16px;flex-wrap:wrap;margin:8px 0}
  .sw{display:flex;align-items:center;gap:6px;font-size:12px;color:#b8b8c8}
  .sw i{width:14px;height:14px;display:inline-block;border:1px solid #000}
</style></head><body>
<h1>Policial idle — atual vs. 32-bit (dithering real)</h1>
<p class="note">Esquerda: matriz atual do jogo. Direita: versão melhorada com <b>dithering Bayer 2×2 real</b>
(${changed} px alterados, ${(changed/(44*24)*100).toFixed(1)}%). O xadrez de 2 tons existe nos dados — não é fachada.</p>
<div class="row">
  <div class="card"><canvas id="old"></canvas><p><b>ATUAL</b> (kk.html) — blocos chapados, transições abruptas</p></div>
  <div class="card"><canvas id="new"></canvas><p><b>32-BIT</b> — gradiente de luz ditherado, distintivo, botões, fivela, boca, volume nas pernas</p></div>
  <div class="card"><canvas id="diff"></canvas><p><b>DIFERENÇAS</b> — pixels alterados em cor, inalterados esmaecidos</p></div>
</div>
<h2>O que mudou (técnicas reais)</h2>
<div class="legend">
  <div class="sw"><i style="background:${MAT.navy[4]}"></i>'5' luz</div>
  <div class="sw"><i style="background:${MAT.navy[3]}"></i>'4' médio</div>
  <div class="sw"><i style="background:${MAT.navy[2]}"></i>'3' sombra</div>
  <div class="sw"><i style="background:${MAT.navy[1]}"></i>'2' sombra profunda</div>
  <div class="sw"><i style="background:${MAT.gold[3]}"></i>'y' ouro</div>
  <div class="sw"><i style="background:${MAT.gold[4]}"></i>'G' ouro luz</div>
</div>
<p class="note">
1. <b>Torso</b>: gradiente vertical de luz (sup-esq) com dithering Bayer — antes bloco chapado '4'.<br>
2. <b>Distintivo</b>: losango 3×3 de ouro no peito (antes: ouro espalhado sem forma).<br>
3. <b>Botões</b>: fileira central (linhas 19, 22).<br>
4. <b>Fivela</b>: 'yGy' centralizada no cinto (antes: ouro órfão descentralizado).<br>
5. <b>Boca</b>: 1 px de sombra no rosto (linha 9).<br>
6. <b>Pernas</b>: volume lateral (luz à esquerda, sombra à direita) com dithering — antes chapado.
</p>
<script>
const OLD=${JSON.stringify(oldRows)};
const NEW=${JSON.stringify(newRows)};
const CPAL=${JSON.stringify(CPAL)};
function draw(id, grid, dimUnchanged, base){
  const cv=document.getElementById(id); const H=grid.length, W=grid[0].length, S=8;
  cv.width=W*S; cv.height=H*S; const ctx=cv.getContext('2d');
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const ch=grid[y][x];
    if(ch==='.'){continue;}
    let col=CPAL[ch];
    if(dimUnchanged && base[y][x]===ch){ // inalterado → esmaece
      ctx.fillStyle='rgba(120,120,140,0.25)';
    } else { ctx.fillStyle=col; }
    ctx.fillRect(x*S,y*S,S,S);
  }
}
draw('old',OLD,false);
draw('new',NEW,false);
draw('diff',NEW,true,OLD);
</script>
</body></html>`;

const previewPath = '/Users/mac/llm server/projetos/keystone_kapers/docs/preview-policial-idle-32bit.html';
fs.writeFileSync(previewPath, previewHTML);
console.log('Preview escrito:', previewPath);

// ---- Screenshot via playwright ----
(async () => {
  try {
    const { chromium } = require('playwright');
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1100, height: 700 } });
    await page.goto('file://' + previewPath);
    await page.waitForTimeout(300);
    const out = '/Users/mac/llm server/projetos/keystone_kapers/docs/screenshots/policial-idle-32bit-compare.png';
    await page.screenshot({ path: out, fullPage: true });
    await browser.close();
    console.log('Screenshot:', out);
  } catch (e) {
    console.log('Playwright indisponível:', e.message.split('\n')[0]);
  }
})();