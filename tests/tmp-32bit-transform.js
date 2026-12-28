// preview standalone: policial idle + ladrão idle com paleta 32-bit estendida (10 tons/família)
// gera PNG via canvas headless (playwright) para avaliação
const fs = require('fs');
const P = require('path');

const KK = fs.readFileSync(P.join(__dirname, '..', 'kk.html'), 'utf8');
const grab = (name) => {
  const i = KK.indexOf('const ' + name + '=');
  if (i < 0) throw new Error('não achei ' + name);
  const s = KK.indexOf('{', i);
  let d = 0, e = s;
  for (let k = s; k < KK.length; k++) {
    if (KK[k] === '{') d++;
    else if (KK[k] === '}') { d--; if (d === 0) { e = k; break; } }
  }
  return eval('(' + KK.slice(s, e + 1) + ')');
};
const MAT = grab('MAT');
const CPAL = grab('CPAL');
const SPR = grab('SPR');

// paleta 32-bit: 10 tons por família (7 atuais + 3 de transição p/ dithering)
const MAT32 = {
  navy:  [...MAT.navy, '#1a3aaa', '#3355dd', '#6699ff'],
  metal: [...MAT.metal, '#282830', '#666670', '#b0b0bc'],
  ivory: [...MAT.ivory, '#d8d8e8', '#e8e8f0', '#fffdf0'],
  wood:  [...MAT.wood, '#773318', '#99552a', '#c88040'],
  gold:  [...MAT.gold, '#d9a018', '#f0d040', '#ffe880'],
  skin:  [...MAT.skin, '#d9a070', '#e8b080', '#f0c8a0'],
  accent:[...MAT.accent, '#aa1a2a', '#dd3344', '#ff4455'],
};
const CPAL32 = {
  '1':MAT32.navy[0],'2':MAT32.navy[1],'3':MAT32.navy[2],'4':MAT32.navy[3],'5':MAT32.navy[4],'6':MAT32.navy[6],'7':MAT32.navy[5],
  '8':MAT32.navy[7],'9':MAT32.navy[8],'0':MAT32.navy[9],
  'g':MAT32.gold[2],'y':MAT32.gold[3],'G':MAT32.gold[4],'d':MAT32.gold[1],'u':MAT32.gold[5],'U':MAT32.gold[6],
  's':MAT32.skin[2],'S':MAT32.skin[3],'A':MAT32.skin[4],'B':MAT32.skin[5],'H':MAT32.skin[1],'C':MAT32.skin[7],'D':MAT32.skin[8],
  'k':MAT32.metal[0],'m':MAT32.metal[1],'M':MAT32.metal[2],'z':MAT32.metal[3],'x':MAT32.metal[4],'X':MAT32.metal[5],
  'w':MAT32.ivory[0],'W':MAT32.ivory[1],'i':MAT32.ivory[2],'I':MAT32.ivory[3],'o':MAT32.ivory[4],'O':MAT32.ivory[5],'Q':MAT32.ivory[6],
  'r':MAT32.accent[0],'R':MAT32.accent[1],'e':MAT32.accent[2],'E':MAT32.accent[3],'a':MAT32.accent[4],'F':MAT32.accent[6],'P':MAT32.accent[5],
  'p':MAT32.wood[2],'b':MAT32.wood[3],'v':MAT32.wood[4],'V':MAT32.wood[5],'J':MAT32.wood[1],'q':MAT32.wood[7],'t':MAT32.wood[8],
};

// validar matrizes de entrada
let bad = [];
for (const [ch, poses] of Object.entries(SPR))
  for (const [name, grid] of Object.entries(poses)) {
    const frames = Array.isArray(grid[0]) ? grid : [grid];
    frames.forEach((g, i) => {
      const wantH = (name === 'crouch') ? 22 : 44;
      if (g.length !== wantH) bad.push(`${ch}.${name}[${i}]: altura ${g.length}!=${wantH}`);
      g.forEach((row, y) => { if (row.length !== 24) bad.push(`${ch}.${name}[${i}] linha ${y}: ${row.length}!=24`); });
    });
  }
if (bad.length) { console.log('MATRIZES DE ENTRADA QUEBRADAS:'); bad.slice(0, 10).forEach(b => console.log(' -', b)); process.exit(2); }

const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<title>Preview — Policial e Ladrão (paleta 32-bit, 10 tons/família)</title>
<style>
 body{background:#0e1a24;color:#f0f0f0;font-family:system-ui,sans-serif;margin:24px}
 h2{color:#f0c020;margin-top:32px}
 .note{max-width:980px;line-height:1.55;color:#b8b8c8}
 .row{display:flex;gap:20px;flex-wrap:wrap;align-items:flex-end;margin:12px 0}
 .card{text-align:center;background:#101014;border:1px solid #3a3a4a;padding:10px;border-radius:8px}
 .card p{margin:6px 0 0;font-size:12px;color:#8ab0ff}
 canvas{image-rendering:pixelated;background:#1a3242;border-bottom:4px solid #f0c020}
</style></head><body>
<h1>Preview — Policial e Ladrão (paleta 32-bit estendida)</h1>
<p class="note">Mesma grade (24×44; agachado 24×22) e mesmas poses, com a paleta expandida de 7
para <b>10 tons por família</b> (3 tons de transição por rampa, p/ dithering nas fronteiras
luz/meio/sombra). As poses são as atuais; o ganho visual vem da paleta mais profunda.
Nada aqui foi escrito em <code>kk.html</code>.</p>
<h2>Policial — idle</h2><div class="row" id="o0"></div>
<h2>Policial — corrida (8 quadros)</h2><div class="row" id="o1"></div>
<h2>Ladrão — idle</h2><div class="row" id="t0"></div>
<h2>Ladrão — corrida (8 quadros)</h2><div class="row" id="t1"></div>
<script>
const MAT=${JSON.stringify(MAT32)};
const CPAL=${JSON.stringify(CPAL32)};
const SPR=${JSON.stringify(SPR)};
function draw(el,grid,label){const d=document.createElement('div');d.className='card';
 const cv=document.createElement('canvas');cv.width=24;cv.height=grid.length;
 const s=8;cv.style.width=(24*s)+'px';cv.style.height=(grid.length*s)+'px';
 const ctx=cv.getContext('2d');
 grid.forEach((row,y)=>{[...row].forEach((ch,x)=>{if(ch!=='.'&&CPAL[ch]){ctx.fillStyle=CPAL[ch];ctx.fillRect(x,y,1,1);}});});
 const p=document.createElement('p');p.textContent=label;d.append(cv,p);el.append(d);}
const el=id=>document.getElementById(id);
draw(el('o0'),SPR.officer.idle,'policial idle');
SPR.officer.run.forEach((g,i)=>draw(el('o1'),g,'policial run '+(i+1)));
draw(el('t0'),SPR.thief.idle,'ladrão idle');
SPR.thief.run.forEach((g,i)=>draw(el('t1'),g,'ladrão run '+(i+1)));
</script></body></html>`;
fs.writeFileSync(P.join(__dirname, '..', 'docs', 'preview-personagens-32bit.html'), html);
console.log('preview gravado: docs/preview-personagens-32bit.html');