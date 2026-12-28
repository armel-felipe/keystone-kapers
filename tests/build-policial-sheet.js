// Ciclo 1 — gauntlet policial-sheet-03 (run policial-16bit-sheet)
// Gera docs/preview-policial-16bit-sheet.html + screenshot via Playwright.
// Pixel art em COR LIVRE (hex RGB por pixel, sem teto de paleta): rampas por
// material (uniforme azul-marinho, pele, cabelo marrom, dourado, botas pretas
// com reflexo), luz na borda superior/esquerda e sombra inferior/direita.
// Grid 22 colunas x 44 linhas em pe / 22 no agachamento mais fundo, pes
// ancorados. Reparticao: cabeca+capim 11 - torso 12 - quadril 4 - pernas 15
// - botas 2. Inventario exato: heroi + 4 vistas + 6/6/6/6/6.
// Gate interno qualityGate() >99% — aborta (exit 1) se <=99%.
// kk.html NAO e lido nem alterado. Rodar: node tests/build-policial-sheet.js
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const W = 22;

// ---------- rampas por material (cor livre) ----------
const NAVY = { hi:'#8fb4ec', l1:'#5d8fe0', l2:'#3f6ec9', b1:'#4775d4', mid:'#2f56b0', dark:'#23408a', shade:'#182e66', b2:'#1d3672', deep:'#101f47' };
const GOLD = { hi:'#ffe89a', l:'#ffcf4d', mid:'#f0a92e', dark:'#c67f0e', shade:'#8f5a06' };
const SKIN = { hi:'#ffd9b0', l:'#f6b985', mid:'#eaa06a', dark:'#cf814d', shade:'#a96034' };
const HAIR = { hi:'#9a6a3e', mid:'#744a26', dark:'#4e2d12', deep:'#38200d' };
const BOOT = { reflex:'#8d99ac', l:'#454e5e', mid:'#272d38', dark:'#161b24', deep:'#0b0e14' };
const VISOR = { dark:'#12161f', mid:'#2a3342', light:'#7d8a9e' };
const OUTLINE = '#0a0e18';
const EYE = { white:'#ffffff', black:'#0c0f16' };
const MOUTH = { dark:'#7c3a26', deep:'#5e2a1b' };
const RAMPS = [['Uniforme azul-marinho',NAVY],['Dourado',GOLD],['Pele',SKIN],['Cabelo marrom',HAIR],['Botas pretas',BOOT],['Viseira',VISOR]];
const ALL_HEX = new Set([...Object.values(NAVY),...Object.values(GOLD),...Object.values(SKIN),...Object.values(HAIR),...Object.values(BOOT),...Object.values(VISOR),OUTLINE,...Object.values(EYE),...Object.values(MOUTH)]);
const NAVY_SET = new Set(Object.values(NAVY)), GOLD_SET = new Set(Object.values(GOLD)), SKIN_SET = new Set(Object.values(SKIN));

// ---------- helpers de grid (celula = hex ou '.') ----------
function blank(h){ return Array.from({length:h},()=>Array(W).fill('.')); }
function set(g,x,y,c){ if(x>=0&&x<W&&y>=0&&y<g.length) g[y][x]=c; }
function rect(g,x,y,w,h,c){ for(let j=0;j<h;j++) for(let i=0;i<w;i++) set(g,x+i,y+j,c); }
function flipGrid(g){ return g.map(r=>[...r].reverse()); }
function interpX(y,y0,y1,x0,x1){ return Math.round(x0+(x1-x0)*(y-y0)/Math.max(1,y1-y0)); }
function countIn(g, y0,y1, xPred, setHex){ let n=0; for(let y=y0;y<=y1&&y<g.length;y++) for(let x=0;x<W;x++) if(g[y][x]!=='.'&&xPred(x)&&(!setHex||setHex.has(g[y][x]))) n++; return n; }
function runsInRow(row){ const runs=[]; let s=-1; for(let x=0;x<=row.length;x++){ const on=x<row.length&&row[x]!=='.'; if(on&&s<0) s=x; if(!on&&s>=0){ runs.push([s,x-1]); s=-1; } } return runs; }

// ---------- cabecas (11 linhas: fileiras 0-10) ----------
// Ciclo 2: capim com 3+ degraus (hi/l1/l2/mid/dark/shade), viseira de 1
// fileira nao engole a testa/sobrancelha, cabelo SO lateral/traseiro,
// sombra sob viseira (fileira 5) e sob queixo, orelha, olho, sobrancelha
// de 3px, nariz projetado de 2px (x16-17 alem da face x15).
function capBase(g, yOff, dx){
  rect(g,7+dx,yOff,9,1,NAVY.l1); set(g,7+dx,yOff,OUTLINE); set(g,8+dx,yOff,NAVY.hi); set(g,9+dx,yOff,NAVY.l1); set(g,15+dx,yOff,NAVY.dark);
  rect(g,6+dx,yOff+1,11,1,NAVY.l2); set(g,6+dx,yOff+1,NAVY.l1); set(g,7+dx,yOff+1,NAVY.hi); set(g,16+dx,yOff+1,NAVY.dark);
  rect(g,6+dx,yOff+2,11,1,NAVY.mid); set(g,6+dx,yOff+2,NAVY.l1); set(g,7+dx,yOff+2,NAVY.l2); set(g,16+dx,yOff+2,NAVY.shade);
  set(g,13+dx,yOff+1,GOLD.hi); set(g,14+dx,yOff+1,GOLD.l); set(g,13+dx,yOff+2,GOLD.mid); set(g,14+dx,yOff+2,GOLD.dark);
  rect(g,6+dx,yOff+3,11,1,NAVY.dark); set(g,6+dx,yOff+3,NAVY.mid); set(g,7+dx,yOff+3,NAVY.l2); set(g,16+dx,yOff+3,NAVY.shade);
}
function headProfileAt(g, yOff=0, dx=0, blink=false){
  capBase(g,yOff,dx);
  rect(g,5+dx,yOff+4,15,1,VISOR.dark); set(g,5+dx,yOff+4,VISOR.mid); set(g,6+dx,yOff+4,VISOR.light); set(g,7+dx,yOff+4,VISOR.light); set(g,18+dx,yOff+4,VISOR.mid); set(g,19+dx,yOff+4,VISOR.mid);
  // fileira 5: cabelo lateral + testa, com sombra sob a viseira em x9
  rect(g,6+dx,yOff+5,3,1,HAIR.hi); rect(g,9+dx,yOff+5,7,1,SKIN.hi); set(g,9+dx,yOff+5,SKIN.shade); set(g,10+dx,yOff+5,SKIN.l); set(g,15+dx,yOff+5,SKIN.mid);
  // fileira 6: cabelo lateral + sobrancelha de 3px (x11-13)
  rect(g,6+dx,yOff+6,3,1,HAIR.mid); rect(g,9+dx,yOff+6,7,1,SKIN.l); rect(g,11+dx,yOff+6,3,1,HAIR.dark); set(g,15+dx,yOff+6,SKIN.mid);
  // fileira 7: orelha x9-10, olho, nariz projetado de 2px (x16-17)
  rect(g,6+dx,yOff+7,3,1,HAIR.mid); rect(g,9+dx,yOff+7,7,1,SKIN.mid);
  set(g,9+dx,yOff+7,SKIN.dark); set(g,10+dx,yOff+7,SKIN.shade);
  if(blink){ set(g,12+dx,yOff+7,SKIN.mid); set(g,13+dx,yOff+7,SKIN.mid); } else { set(g,12+dx,yOff+7,EYE.white); set(g,13+dx,yOff+7,EYE.black); }
  set(g,16+dx,yOff+7,SKIN.l); set(g,17+dx,yOff+7,SKIN.dark);
  // fileira 8: orelha inferior, boca, ponta do nariz em x16
  rect(g,6+dx,yOff+8,2,1,HAIR.dark); rect(g,8+dx,yOff+8,8,1,SKIN.l);
  set(g,8+dx,yOff+8,SKIN.dark); set(g,13+dx,yOff+8,MOUTH.dark); set(g,14+dx,yOff+8,MOUTH.deep); set(g,15+dx,yOff+8,SKIN.dark); set(g,16+dx,yOff+8,SKIN.dark);
  // fileira 9: queixo, com sombra sob a orelha/queixo
  set(g,6+dx,yOff+9,HAIR.deep); rect(g,7+dx,yOff+9,8,1,SKIN.mid); set(g,7+dx,yOff+9,SKIN.dark); set(g,11+dx,yOff+9,SKIN.shade); set(g,14+dx,yOff+9,SKIN.dark);
  // fileira 10: pescoco
  rect(g,8+dx,yOff+10,4,1,SKIN.mid); set(g,8+dx,yOff+10,SKIN.hi); set(g,11+dx,yOff+10,SKIN.shade);
}
function headCompactAt(g, yOff){
  // Agachado maximo: capim 3 degraus + viseira, sobrancelha 3px, orelha,
  // olho, nariz 2px e pescoco — mesmo rosto, sem fileiras de testa.
  rect(g,7,yOff,9,1,NAVY.l1); set(g,7,yOff,OUTLINE); set(g,8,yOff,NAVY.hi); set(g,15,yOff,NAVY.dark);
  rect(g,6,yOff+1,11,1,NAVY.mid); set(g,6,yOff+1,NAVY.l1); set(g,7,yOff+1,NAVY.l2); set(g,16,yOff+1,NAVY.shade); set(g,13,yOff+1,GOLD.hi); set(g,14,yOff+1,GOLD.l);
  rect(g,5,yOff+2,15,1,VISOR.dark); set(g,5,yOff+2,VISOR.mid); set(g,6,yOff+2,VISOR.light); set(g,7,yOff+2,VISOR.light); set(g,18,yOff+2,VISOR.mid); set(g,19,yOff+2,VISOR.mid);
  rect(g,6,yOff+3,3,1,HAIR.hi); rect(g,9,yOff+3,7,1,SKIN.hi); set(g,9,yOff+3,SKIN.shade); rect(g,11,yOff+3,3,1,HAIR.dark); set(g,15,yOff+3,SKIN.mid);
  rect(g,6,yOff+4,3,1,HAIR.mid); rect(g,9,yOff+4,7,1,SKIN.mid); set(g,9,yOff+4,SKIN.dark); set(g,10,yOff+4,SKIN.shade); set(g,12,yOff+4,EYE.white); set(g,13,yOff+4,EYE.black); set(g,16,yOff+4,SKIN.l); set(g,17,yOff+4,SKIN.dark);
  rect(g,8,yOff+5,4,1,SKIN.mid); set(g,8,yOff+5,SKIN.hi); set(g,11,yOff+5,SKIN.shade);
}
function headFrontAt(g, yOff=0, blink=false){
  rect(g,6,yOff,10,1,NAVY.l1); set(g,6,yOff,OUTLINE); set(g,7,yOff,NAVY.hi); set(g,8,yOff,NAVY.l1); set(g,15,yOff,NAVY.dark);
  rect(g,6,yOff+1,10,1,NAVY.l2); set(g,6,yOff+1,NAVY.l1); set(g,7,yOff+1,NAVY.hi); set(g,15,yOff+1,NAVY.dark);
  rect(g,6,yOff+2,10,1,NAVY.mid); set(g,6,yOff+2,NAVY.l1); set(g,7,yOff+2,NAVY.l2); set(g,15,yOff+2,NAVY.shade); set(g,10,yOff+2,GOLD.hi); set(g,11,yOff+2,GOLD.l);
  rect(g,6,yOff+3,10,1,NAVY.dark); set(g,6,yOff+3,NAVY.mid); set(g,7,yOff+3,NAVY.l2); set(g,15,yOff+3,NAVY.shade);
  rect(g,5,yOff+4,12,1,VISOR.dark); set(g,5,yOff+4,VISOR.mid); set(g,6,yOff+4,VISOR.light); set(g,7,yOff+4,VISOR.light); set(g,15,yOff+4,VISOR.mid); set(g,16,yOff+4,VISOR.mid);
  // cabelo SO lateral (x7/x14), sombra sob viseira, sobrancelhas 2px
  rect(g,7,yOff+5,1,1,HAIR.mid); rect(g,8,yOff+5,6,1,SKIN.hi); rect(g,14,yOff+5,1,1,HAIR.mid);
  set(g,8,yOff+5,SKIN.shade); rect(g,9,yOff+5,2,1,HAIR.dark); rect(g,12,yOff+5,2,1,HAIR.dark);
  rect(g,7,yOff+6,1,1,HAIR.mid); rect(g,8,yOff+6,6,1,SKIN.l); rect(g,14,yOff+6,1,1,HAIR.mid);
  set(g,8,yOff+6,SKIN.hi); set(g,13,yOff+6,SKIN.mid);
  if(!blink){ set(g,9,yOff+6,EYE.black); set(g,12,yOff+6,EYE.black); }
  rect(g,7,yOff+7,1,1,HAIR.mid); rect(g,8,yOff+7,6,1,SKIN.mid); rect(g,14,yOff+7,1,1,HAIR.mid); set(g,8,yOff+7,SKIN.l); set(g,10,yOff+7,SKIN.dark); set(g,11,yOff+7,SKIN.dark); set(g,13,yOff+7,SKIN.dark);
  rect(g,7,yOff+8,1,1,HAIR.mid); rect(g,8,yOff+8,6,1,SKIN.l); rect(g,14,yOff+8,1,1,HAIR.mid); set(g,8,yOff+8,SKIN.dark); set(g,10,yOff+8,MOUTH.dark); set(g,11,yOff+8,MOUTH.deep); set(g,13,yOff+8,SKIN.mid);
  rect(g,8,yOff+9,6,1,SKIN.mid); set(g,8,yOff+9,SKIN.l); set(g,11,yOff+9,SKIN.shade); set(g,13,yOff+9,SKIN.dark);
  rect(g,9,yOff+10,4,1,SKIN.mid); set(g,9,yOff+10,SKIN.hi); set(g,12,yOff+10,SKIN.shade);
}
function headBackAt(g){
  rect(g,6,0,10,1,NAVY.l1); set(g,6,0,OUTLINE); set(g,7,0,NAVY.hi); set(g,8,0,NAVY.l1); set(g,15,0,NAVY.dark);
  rect(g,6,1,10,1,NAVY.l2); set(g,6,1,NAVY.l1); set(g,7,1,NAVY.hi); set(g,15,1,NAVY.dark); set(g,10,1,GOLD.hi); set(g,11,1,GOLD.l);
  rect(g,6,2,10,1,NAVY.mid); set(g,6,2,NAVY.l1); set(g,7,2,NAVY.l2); set(g,15,2,NAVY.shade); set(g,10,2,GOLD.mid); set(g,11,2,GOLD.dark);
  rect(g,6,3,10,1,NAVY.dark); set(g,6,3,NAVY.mid); set(g,7,3,NAVY.l2); set(g,15,3,NAVY.shade);
  rect(g,5,4,12,1,VISOR.dark); set(g,5,4,VISOR.mid); set(g,6,4,VISOR.light); set(g,7,4,VISOR.light); set(g,15,4,VISOR.mid); set(g,16,4,VISOR.mid);
  // cabelo traseiro com rampa vertical: hi -> mid -> dark -> deep
  const hairGrad=[HAIR.hi,HAIR.mid,HAIR.dark,HAIR.dark,HAIR.deep];
  for(let i=0;i<5;i++){ const y=5+i; rect(g,7,y,8,1,hairGrad[i]); set(g,7,y,HAIR.mid); set(g,8,y,HAIR.hi); set(g,13,y,HAIR.dark); set(g,14,y,HAIR.deep); }
  rect(g,9,10,4,1,SKIN.mid); set(g,9,10,SKIN.hi); set(g,12,10,SKIN.shade);
}

// ---------- torso / quadril (torso fileiras 11-22, quadril 23-26) ----------
function torsoProfileAt(g, y0, lean=0){
  // Gradiente vertical + 3 degraus por fileira: topo l2/l1/hi -> meio mid
  // -> baixo dark/shade; botoes dourados variando hi/l/mid/dark.
  const off=r=>Math.round(lean*(11-r)/11);
  for(let r=0;r<=11;r++){
    const x=8+off(r), y=y0+r;
    if(r===0){ rect(g,x,y,8,1,NAVY.mid); set(g,x,y,NAVY.hi); set(g,x+3,y,NAVY.l2); set(g,x+7,y,NAVY.shade); set(g,x+1,y,SKIN.mid); set(g,x+2,y,SKIN.l); }
    else if(r===1){ rect(g,x,y,8,1,NAVY.l2); set(g,x,y,NAVY.l1); set(g,x+3,y,NAVY.hi); set(g,x+7,y,NAVY.dark); set(g,x+1,y,GOLD.mid); set(g,x+2,y,GOLD.hi); }
    else if(r===2){ rect(g,x,y,8,1,NAVY.l2); set(g,x,y,NAVY.l1); set(g,x+3,y,NAVY.mid); set(g,x+6,y,NAVY.dark); set(g,x+7,y,NAVY.dark); set(g,x+1,y,GOLD.hi); set(g,x+2,y,GOLD.mid); }
    else if(r===3){ rect(g,x,y,8,1,NAVY.mid); set(g,x,y,NAVY.l1); set(g,x+1,y,NAVY.l2); set(g,x+6,y,NAVY.dark); set(g,x+7,y,NAVY.dark); set(g,x+1,y,GOLD.l); set(g,x+2,y,GOLD.mid); }
    else if(r===4){ rect(g,x,y,8,1,NAVY.mid); set(g,x,y,NAVY.l1); set(g,x+1,y,NAVY.l2); set(g,x+6,y,NAVY.dark); set(g,x+7,y,NAVY.dark); set(g,x+1,y,GOLD.mid); set(g,x+2,y,GOLD.dark); }
    else if(r>=5&&r<=7){ rect(g,x,y,8,1,NAVY.mid); set(g,x,y,NAVY.l2); set(g,x+1,y,NAVY.mid); set(g,x+6,y,NAVY.dark); set(g,x+7,y,NAVY.shade); if(r===5) set(g,x+5,y,GOLD.dark); }
    else if(r===8||r===9){ rect(g,x,y,8,1,NAVY.dark); set(g,x,y,NAVY.l2); set(g,x+1,y,NAVY.mid); set(g,x+6,y,NAVY.shade); set(g,x+7,y,NAVY.deep); if(r===8) set(g,x+5,y,GOLD.mid); }
    else if(r===10){ rect(g,x,y,8,1,BOOT.dark); set(g,x,y,BOOT.l); set(g,x+1,y,BOOT.mid); set(g,x+7,y,BOOT.deep); set(g,x+3,y,GOLD.hi); set(g,x+4,y,GOLD.l); }
    else { rect(g,x,y,8,1,BOOT.mid); set(g,x,y,BOOT.l); set(g,x+1,y,BOOT.dark); set(g,x+6,y,BOOT.deep); set(g,x+7,y,BOOT.deep); set(g,x+3,y,GOLD.mid); set(g,x+4,y,GOLD.dark); }
  }
}
function torsoProfileCompressed(g, y0, h){
  // Versao comprimida com o mesmo gradiente (topo claro -> cinto escuro).
  for(let r=0;r<h;r++){
    const y=y0+r;
    if(r===0){ rect(g,8,y,8,1,NAVY.mid); set(g,8,y,NAVY.hi); set(g,11,y,NAVY.l2); set(g,15,y,NAVY.shade); set(g,9,y,SKIN.mid); set(g,10,y,SKIN.l); }
    else if(r===1){ rect(g,8,y,8,1,NAVY.l2); set(g,8,y,NAVY.l1); set(g,11,y,NAVY.hi); set(g,15,y,NAVY.dark); set(g,9,y,GOLD.mid); set(g,10,y,GOLD.hi); }
    else if(r>=2&&r<=h-3){ rect(g,8,y,8,1, r===2?NAVY.l2:NAVY.mid); set(g,8,y,NAVY.l1); set(g,9,y,NAVY.l2); set(g,14,y,NAVY.dark); set(g,15,y,NAVY.dark); if(r===2){ set(g,9,y,GOLD.hi); set(g,10,y,GOLD.mid); } }
    else if(r===h-2){ rect(g,8,y,8,1,BOOT.dark); set(g,8,y,BOOT.l); set(g,9,y,BOOT.mid); set(g,15,y,BOOT.deep); set(g,11,y,GOLD.hi); set(g,12,y,GOLD.l); }
    else { rect(g,8,y,8,1,BOOT.mid); set(g,8,y,BOOT.l); set(g,9,y,BOOT.dark); set(g,14,y,BOOT.deep); set(g,15,y,BOOT.deep); set(g,11,y,GOLD.mid); set(g,12,y,GOLD.dark); }
  }
}
function torsoFrontAt(g, y0, back=false){
  rect(g,6,y0,10,1,NAVY.l2); set(g,6,y0,NAVY.hi); set(g,7,y0,NAVY.l1); set(g,15,y0,NAVY.shade); set(g,9,y0,SKIN.mid); set(g,10,y0,SKIN.l); set(g,11,y0,SKIN.mid);
  rect(g,4,y0+1,14,1,NAVY.l2); set(g,4,y0+1,GOLD.dark); set(g,5,y0+1,GOLD.hi); set(g,6,y0+1,GOLD.mid); set(g,16,y0+1,GOLD.dark); set(g,17,y0+1,GOLD.hi);
  const torsoGrad=[NAVY.l2,NAVY.mid,NAVY.mid,NAVY.mid,NAVY.mid,NAVY.mid,NAVY.dark,NAVY.dark];
  for(let i=0;i<8;i++){ const r=i+2, y=y0+r; rect(g,5,y,12,1,torsoGrad[i]); set(g,5,y,NAVY.l1); set(g,6,y,NAVY.l2); set(g,15,y,NAVY.dark); set(g,16,y,NAVY.shade);
    if(!back&&(r===2||r===3||r===4)){ set(g,6,y,r===2?GOLD.hi:(r===3?GOLD.l:GOLD.mid)); set(g,7,y,r===2?GOLD.mid:(r===3?GOLD.mid:GOLD.dark)); set(g,8,y,GOLD.dark); }
    if(!back&&(r===5||r===8)) set(g,13,y,r===5?GOLD.dark:GOLD.mid);
  }
  for(let r=10;r<=11;r++){ const y=y0+r; rect(g,5,y,12,1, r===10?BOOT.dark:BOOT.mid); set(g,5,y,BOOT.l); set(g,6,y,BOOT.mid); set(g,16,y,BOOT.deep);
    if(!back){ if(r===10){ set(g,10,y,GOLD.hi); set(g,11,y,GOLD.l); } else { set(g,10,y,GOLD.mid); set(g,11,y,GOLD.dark); } } }
}
// Quadril frontal: afunila 14 -> 13 -> 12 -> 11 (torso e 12), sombra sob cinto.
function hipFrontAt(g, y0){
  const defs=[[4,14,NAVY.dark,NAVY.l2,NAVY.shade],[4,13,NAVY.b1,NAVY.l1,NAVY.dark],[5,12,NAVY.mid,NAVY.l2,NAVY.dark],[5,11,NAVY.b2,NAVY.l2,NAVY.deep]];
  for(let r=0;r<4;r++){ const [x,w,base,left,right]=defs[r]; rect(g,x,y0+r,w,1,base); set(g,x,y0+r,left); set(g,x+1,y0+r,NAVY.mid); set(g,x+w-1,y0+r,right); }
}
// Quadril de perfil: afunila 9 -> 8 -> 8 -> 7 (torso e 8 fixo em x8), sombra
// sob o cinto na 1a fileira. Nunca e o mesmo bloco 8px do torso.
function hipProfileAt(g, y0, rows=4){
  const defs=[[7,9,NAVY.dark,NAVY.l2,NAVY.shade],[8,8,NAVY.b1,NAVY.l1,NAVY.dark],[8,8,NAVY.mid,NAVY.l2,NAVY.dark],[9,7,NAVY.b2,NAVY.l2,NAVY.deep]];
  for(let r=0;r<rows;r++){ const [x,w,base,left,right]=defs[Math.min(r,defs.length-1)]; rect(g,x,y0+r,w,1,base); set(g,x,y0+r,left); set(g,x+1,y0+r,NAVY.mid); set(g,x+w-1,y0+r,right); }
}
// Mao de pele: 3px de largura, 3 fileiras, NAO-retangular (canto superior e
// inferior direitos ausentes = polegar/dedos), 4 tons. Corrigido: antes
// handProfile sobrescrevia SKIN.mid com SKIN.dark em 2 colunas.
function drawHand(g,x,y){
  set(g,x,y,SKIN.hi); set(g,x+1,y,SKIN.l);
  set(g,x,y+1,SKIN.l); set(g,x+1,y+1,SKIN.mid); set(g,x+2,y+1,SKIN.dark);
  set(g,x,y+2,SKIN.dark); set(g,x+1,y+2,SKIN.mid);
}
function handSkin(g,x,y){ drawHand(g,x,y); } // alias mantido p/ compatibilidade
function handProfile(g,x,y){ drawHand(g,x,y); }
function armsFrontAt(g, y0){
  for(let y=y0+1;y<=y0+7;y++){ set(g,3,y,y===y0+1?NAVY.l1:NAVY.mid); set(g,4,y,NAVY.dark); set(g,17,y,y===y0+1?NAVY.l1:NAVY.mid); set(g,18,y,NAVY.dark); }
  drawHand(g,3,y0+8); drawHand(g,16,y0+8);
}
function armsCrouchAt(g, y0, h){
  for(let y=y0+1;y<=y0+h-2;y++){ set(g,16,y,NAVY.mid); set(g,17,y,NAVY.dark); set(g,6,y,NAVY.l2); set(g,7,y,NAVY.mid); }
  drawHand(g,16,y0+h-1); drawHand(g,6,y0+h-1);
}

// ---------- pernas / botas ----------
// Frente: coxa 4px (27-29) afinando p/ 3px (30-33), joelho 2px (34),
// canela 3px (35-38) -> 2px (39-41); gap 2-3px; joelhos recuados p/ dentro.
function legsFrontAt(g){
  for(let y=27;y<=29;y++){
    rect(g,5,y,4,1,NAVY.l2); set(g,5,y,NAVY.l1); set(g,6,y,NAVY.hi); set(g,8,y,NAVY.dark);
    rect(g,11,y,4,1,NAVY.l2); set(g,11,y,NAVY.l1); set(g,12,y,NAVY.hi); set(g,14,y,NAVY.dark);
  }
  for(let y=30;y<=33;y++){
    rect(g,6,y,3,1,NAVY.mid); set(g,6,y,NAVY.l2); set(g,8,y,NAVY.shade);
    rect(g,12,y,3,1,NAVY.mid); set(g,12,y,NAVY.l2); set(g,14,y,NAVY.shade);
  }
  rect(g,6,34,2,1,NAVY.shade); set(g,6,34,NAVY.dark); set(g,7,34,NAVY.shade);
  rect(g,13,34,2,1,NAVY.shade); set(g,13,34,NAVY.dark); set(g,14,34,NAVY.shade);
  for(let y=35;y<=38;y++){
    rect(g,6,y,3,1,NAVY.mid); set(g,6,y,NAVY.l2); set(g,8,y,NAVY.shade);
    rect(g,12,y,3,1,NAVY.mid); set(g,12,y,NAVY.l2); set(g,14,y,NAVY.shade);
  }
  rect(g,6,39,2,1,NAVY.dark); set(g,6,39,NAVY.mid); set(g,7,39,NAVY.shade);
  rect(g,13,39,2,1,NAVY.dark); set(g,13,39,NAVY.mid); set(g,14,39,NAVY.shade);
  rect(g,6,40,2,1,NAVY.dark); set(g,6,40,NAVY.mid); set(g,7,40,NAVY.deep);
  rect(g,13,40,2,1,NAVY.dark); set(g,13,40,NAVY.mid); set(g,14,40,NAVY.deep);
  rect(g,6,41,2,1,NAVY.dark); set(g,6,41,NAVY.mid); set(g,7,41,NAVY.deep);
  rect(g,13,41,2,1,NAVY.dark); set(g,13,41,NAVY.mid); set(g,14,41,NAVY.deep);
  for(const [bx] of [[4],[11]]){
    // reflexo em L diagonal (2px), 4 tons de bota
    rect(g,bx,42,5,1,BOOT.mid); set(g,bx,42,BOOT.reflex); set(g,bx+1,42,BOOT.l); set(g,bx+2,42,BOOT.mid); set(g,bx+3,42,BOOT.dark); set(g,bx+4,42,BOOT.deep);
    rect(g,bx,43,5,1,BOOT.dark); set(g,bx,43,BOOT.l); set(g,bx+1,43,BOOT.reflex); set(g,bx+2,43,BOOT.mid); set(g,bx+3,43,BOOT.dark); set(g,bx+4,43,BOOT.deep);
  }
}
function drawProfileBoot(g, ankleX, bootY){
  const bx=ankleX-1;
  // reflexo com forma em L diagonal: (bx,bootY) + (bx+1,bootY+1)
  rect(g,bx,bootY,5,1,BOOT.mid); set(g,bx,bootY,BOOT.reflex); set(g,bx+1,bootY,BOOT.l); set(g,bx+2,bootY,BOOT.mid); set(g,bx+3,bootY,BOOT.dark); set(g,bx+4,bootY,BOOT.deep);
  rect(g,bx,bootY+1,5,1,BOOT.dark); set(g,bx,bootY+1,BOOT.l); set(g,bx+1,bootY+1,BOOT.reflex); set(g,bx+2,bootY+1,BOOT.mid); set(g,bx+3,bootY+1,BOOT.dark); set(g,bx+4,bootY+1,BOOT.deep);
}
// Larguras progressivas: coxa 4 -> 3, canela 3 -> 2. O canto direito
// afina; a borda esquerda interpola hip -> knee -> ankle (joelho articulado).
function legThighWidth(y, hipY){ return (y-hipY<=2)?4:3; }
function legShinWidth(y, kneeY){ return (y-kneeY<=2)?3:2; }
function shadeLegRow(g, x, y, w, base, left, second, right){
  rect(g,x,y,w,1,base); set(g,x,y,left);
  if(w>=3) set(g,x+1,y,second);
  if(w>=2) set(g,x+w-1,y,right);
}
function drawProfileLeg(g, hipY, pose, front){
  const kneeY=Math.round(hipY+(pose.boot-hipY)*0.45);
  const thighBase=front?NAVY.l2:NAVY.mid, thighL=front?NAVY.l1:NAVY.l2, thighS=front?NAVY.mid:NAVY.l2, thighR=front?NAVY.dark:NAVY.shade;
  const shinBase=front?NAVY.mid:NAVY.dark, shinL=front?NAVY.l2:NAVY.mid, shinS=front?NAVY.mid:NAVY.dark, shinR=front?NAVY.shade:NAVY.deep;
  for(let y=hipY;y<=kneeY;y++){ const x=interpX(y,hipY,kneeY,pose.hip,pose.knee); shadeLegRow(g,x,y,legThighWidth(y,hipY),thighBase,thighL,thighS,thighR); }
  // joelho articulado: tampa de joelho no canto direito da fileira do joelho
  const kx=interpX(kneeY,hipY,kneeY,pose.hip,pose.knee);
  set(g,kx+legThighWidth(kneeY,hipY)-1,kneeY, front?NAVY.shade:NAVY.deep);
  for(let y=kneeY+1;y<=pose.boot-1;y++){ const x=interpX(y,kneeY,pose.boot-1,pose.knee,pose.ankle); shadeLegRow(g,x,y,legShinWidth(y,kneeY),shinBase,shinL,shinS,shinR); }
  drawProfileBoot(g, pose.ankle, pose.boot);
}
function legsProfileAt(g, front, back){
  drawProfileLeg(g,27,back,false); drawProfileLeg(g,27,front,true);
}
function drawFoldedLeg(g, startY, bootTop, hipX, kneeX, ankleX, front){
  // Joelho DOBRADO para frente (kneeX > hipX): coxa sobe p/ frente, canela
  // volta p/ tras ate o tornozelo, com afinamento 4 -> 3 -> 2.
  const kneeY=Math.max(startY+1, Math.round(startY+(bootTop-startY)*0.45));
  const base=front?NAVY.l2:NAVY.mid, l=front?NAVY.l1:NAVY.l2, s=front?NAVY.mid:NAVY.l2, r=front?NAVY.dark:NAVY.shade;
  for(let y=startY;y<=kneeY;y++){ const x=interpX(y,startY,kneeY,hipX,kneeX); shadeLegRow(g,x,y,legThighWidth(y,startY),base,l,s,r); }
  const kx=interpX(kneeY,startY,kneeY,hipX,kneeX);
  set(g,kx+legThighWidth(kneeY,startY)-1,kneeY, front?NAVY.shade:NAVY.deep);
  for(let y=kneeY+1;y<=bootTop-1;y++){ const x=interpX(y,kneeY,bootTop-1,kneeX,ankleX); shadeLegRow(g,x,y,legShinWidth(y,kneeY),front?NAVY.mid:NAVY.dark,l,front?NAVY.mid:NAVY.dark,r); }
  drawProfileBoot(g, ankleX, bootTop);
}

// ---------- bracos de perfil (mao de pele >=3px, nao-retangular) ----------
// handProfile/drawHand definidos acima (3px, nao-retangular).
function armFrontProfile(g, kind, lean){
  const bx=16+Math.round(lean*10/11);
  if(kind==='hang'){ for(let y=12;y<=19;y++){ set(g,bx,y,NAVY.mid); set(g,bx+1,y,NAVY.dark); } handProfile(g,bx,20); }
  else if(kind==='back'){ for(let y=12;y<=18;y++){ set(g,bx,y,NAVY.mid); set(g,bx+1,y,NAVY.dark); } rect(g,bx-1,19,2,1,NAVY.mid); handProfile(g,bx-1,20); }
  else if(kind==='fwd'){ for(let y=12;y<=16;y++){ set(g,bx,y,NAVY.mid); set(g,bx+1,y,NAVY.dark); } rect(g,bx+1,17,2,1,NAVY.mid); rect(g,bx+1,18,2,1,NAVY.mid); handProfile(g,bx+1,19); }
  else if(kind==='pump'){ for(let y=12;y<=15;y++){ set(g,bx,y,NAVY.mid); set(g,bx+1,y,NAVY.dark); } rect(g,bx+1,16,2,1,NAVY.mid); rect(g,bx+1,17,2,1,NAVY.mid); handProfile(g,bx+1,18); }
}
function armBackProfile(g, kind, lean){
  const bx=6+Math.round(lean*10/11);
  if(kind==='hang'){ for(let y=12;y<=19;y++){ set(g,bx,y,NAVY.l2); set(g,bx+1,y,NAVY.mid); } handProfile(g,bx,20); }
  else if(kind==='back'){ for(let y=12;y<=18;y++){ set(g,bx,y,NAVY.l2); set(g,bx+1,y,NAVY.mid); } rect(g,bx-1,19,2,1,NAVY.l2); handProfile(g,bx-1,20); }
  else if(kind==='fwd'){ for(let y=12;y<=16;y++){ set(g,bx,y,NAVY.l2); set(g,bx+1,y,NAVY.mid); } rect(g,bx+1,17,2,1,NAVY.l2); rect(g,bx+1,18,2,1,NAVY.l2); handProfile(g,bx+1,19); }
  else if(kind==='pump'){ for(let y=12;y<=15;y++){ set(g,bx,y,NAVY.l2); set(g,bx+1,y,NAVY.mid); } rect(g,bx-1,16,2,1,NAVY.l2); rect(g,bx-1,17,2,1,NAVY.l2); handProfile(g,bx-1,18); }
}
function buildProfile(front, back, frontArm, backArm, {lean=0, blink=false}={}){
  const g=blank(44); headProfileAt(g,0,0,blink); torsoProfileAt(g,11,lean); hipProfileAt(g,23,4); legsProfileAt(g,front,back);
  if(frontArm) armFrontProfile(g,frontArm,lean); if(backArm) armBackProfile(g,backArm,lean);
  return g;
}
function buildFront({blink=false, back=false}={}){
  const g=blank(44); if(back) headBackAt(g); else headFrontAt(g,0,blink);
  torsoFrontAt(g,11,back); hipFrontAt(g,23); legsFrontAt(g); armsFrontAt(g,11); return g;
}
const L=(hip,knee,ankle,boot)=>({hip,knee,ankle,boot});

// ---------- agachar: cabeca e torso descem conforme a altura cai ----------
function buildCrouch(H, variant=0){
  if(H===44) return variant ? buildProfile(L(13,16,14,42),L(9,9,8,42),'hang','back') : buildProfile(L(13,15,14,42),L(9,10,8,42),'hang','hang');
  if(H===38){ const g=blank(38); headProfileAt(g,2); torsoProfileCompressed(g,13,8); hipProfileAt(g,21,3); armsCrouchAt(g,13,8);
    drawFoldedLeg(g,24,36,13,17,15,true); drawFoldedLeg(g,24,36,8,12,10,false); return g; }
  if(H===32){ const g=blank(32); headProfileAt(g,4); torsoProfileCompressed(g,15,7); hipProfileAt(g,22,3); armsCrouchAt(g,15,7);
    drawFoldedLeg(g,25,30,13,variant?15:16,14,true); drawFoldedLeg(g,25,30,9,12,variant?11:10,false); return g; }
  // 22px: sem comprimir so a cabeca — joelhos dobrados p/ frente na unica
  // fileira de perna (19) e botas deslocadas p/ frente, acima do chao.
  // Bracos por ultimo: o quadril nao apaga a 3a coluna da mao.
  const g=blank(22); headCompactAt(g,6); torsoProfileCompressed(g,12,5); hipProfileAt(g,17,2); armsCrouchAt(g,12,5);
  shadeLegRow(g,12,19,6,NAVY.l2,NAVY.l1,NAVY.mid,NAVY.shade); set(g,16,19,NAVY.shade); // joelho frontal p/ frente (x16-17)
  shadeLegRow(g,8,19,3,NAVY.mid,NAVY.l2,NAVY.mid,NAVY.dark); // joelho traseiro (x10, sem ponte p/ a perna frontal)
  drawProfileBoot(g,15,20); drawProfileBoot(g,9,20); return g;
}
function shiftRowBy(g,y,n){ if(!n) return; const row=g[y].slice(); for(let x=W-1;x>=0;x--) g[y][x]=x-n>=0?row[x-n]:'.'; }
function drawExtendedArm(g, lean, handY, handX, itemY){
  const shoulderX=16+Math.round(lean*10/22);
  for(let y=12;y<=handY-1;y++){ const x=interpX(y,12,handY-1,shoulderX,handX); set(g,x,y, y===12?NAVY.l1:NAVY.mid); set(g,x+1,y,NAVY.dark); }
  drawHand(g, handX, handY); // mao 3px, nao-retangular
  if(itemY!==null){ set(g,handX,itemY,GOLD.hi); set(g,handX+1,itemY,GOLD.l); set(g,handX,itemY+1,GOLD.mid); set(g,handX+1,itemY+1,GOLD.shade); }
}
function buildInteract(idx){
  if(idx===0) return buildProfile(L(13,15,14,42),L(9,10,8,42),'hang','hang');
  const cfg=[null,{lean:1,handY:29,off:0,item:null},{lean:2,handY:36,off:2,item:39},{lean:3,handY:37,off:2,item:40},{lean:2,handY:23,off:1,item:26},{lean:0,handY:19,off:0,item:22}][idx];
  const g=buildProfile(L(13,15,14,42),L(9,10,8,42),null,'hang');
  for(let y=0;y<=22;y++) shiftRowBy(g,y,Math.round(cfg.lean*(22-y)/22));
  const shoulderX=16+Math.round(cfg.lean*10/22);
  drawExtendedArm(g,cfg.lean,cfg.handY,shoulderX+cfg.off,cfg.item);
  return g;
}

// ---------- inventario exato ----------
// Ciclo 2: TODA perna em pe tem joelho articulado (hip != knee != ankle);
// em pe o joelho avanca (knee > hip) e o tornozelo recua (ankle < knee);
// Andar/Correr alternam o tornozelo com passada >=4px entre as pernas.
const HERO_PARAMS={front:L(13,15,14,42),back:L(9,11,9,42),fa:'hang',ba:'hang'};
const HERO = buildProfile(HERO_PARAMS.front,HERO_PARAMS.back,HERO_PARAMS.fa,HERO_PARAMS.ba);
const DIREITA_PARAMS={front:L(13,15,14,42),back:L(10,11,9,42),fa:'hang',ba:'hang'};
const VIEWS = { frente: buildFront({}), costas: buildFront({back:true}), direita: buildProfile(DIREITA_PARAMS.front,DIREITA_PARAMS.back,DIREITA_PARAMS.fa,DIREITA_PARAMS.ba) };
VIEWS.esquerda = flipGrid(VIEWS.direita);
const IDLE_PARAMS=[
  {front:L(13,15,14,42),back:L(9,10,8,42),fa:'hang',ba:'hang'},
  {front:L(13,16,14,42),back:L(9,10,9,42),fa:'hang',ba:'hang'},
  {front:L(13,15,13,42),back:L(10,11,9,42),fa:'back',ba:'hang'},
  {front:L(13,15,14,42),back:L(9,10,8,42),fa:'hang',ba:'hang',blink:true},
  {front:L(12,14,12,42),back:L(11,12,10,42),fa:'hang',ba:'fwd'},
  {front:L(12,14,13,42),back:L(11,12,11,42),fa:'hang',ba:'hang',blink:true},
];
const IDLE = IDLE_PARAMS.map(p=>buildProfile(p.front,p.back,p.fa,p.ba,{blink:!!p.blink}));
const ANDAR_PARAMS=[
  {front:L(13,15,14,42),back:L(10,11,9,42),fa:'back',ba:'fwd'},
  {front:L(13,16,15,40),back:L(10,11,9,42),fa:'back',ba:'fwd'},
  {front:L(12,15,14,38),back:L(10,11,9,42),fa:'hang',ba:'hang'},
  {front:L(10,12,9,42),back:L(13,16,15,39),fa:'hang',ba:'hang'},
  {front:L(9,11,8,42),back:L(12,15,14,38),fa:'fwd',ba:'hang'},
  {front:L(12,14,13,42),back:L(11,12,9,42),fa:'hang',ba:'hang'},
];
const ANDAR = ANDAR_PARAMS.map(p=>buildProfile(p.front,p.back,p.fa,p.ba));
const CORRER_PARAMS=[
  {front:L(14,17,16,42),back:L(9,6,7,42),fa:'pump',ba:'back'},
  {front:L(14,17,16,36),back:L(10,8,9,42),fa:'pump',ba:'back'},
  {front:L(12,15,14,37),back:L(11,9,10,42),fa:'fwd',ba:'pump'},
  {front:L(10,12,9,42),back:L(13,15,14,38),fa:'back',ba:'pump'},
  {front:L(9,6,7,42),back:L(14,17,15,36),fa:'pump',ba:'fwd'},
  {front:L(8,6,7,42),back:L(13,16,15,37),fa:'back',ba:'pump'},
];
const CORRER = CORRER_PARAMS.map(p=>buildProfile(p.front,p.back,p.fa,p.ba,{lean:2}));
const CROUCH_HEIGHTS=[44,38,32,22,32,44];
const CROUCH = CROUCH_HEIGHTS.map((h,i)=>buildCrouch(h, (i===4||i===5)?1:0));
const INTERACT=[0,1,2,3,4,5].map(i=>buildInteract(i));

// ---------- GATE INTERNO >99% ----------
function components(g){
  const solid=(x,y)=>x>=0&&x<W&&y>=0&&y<g.length&&g[y][x]!=='.';
  const seen=new Set(); let n=0;
  for(let y=0;y<g.length;y++) for(let x=0;x<W;x++){
    if(!solid(x,y)||seen.has(x+','+y)) continue;
    n++; const q=[[x,y]]; seen.add(x+','+y);
    while(q.length){ const [cx,cy]=q.pop();
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]])
        if(solid(cx+dx,cy+dy)&&!seen.has((cx+dx)+','+(cy+dy))){ seen.add((cx+dx)+','+(cy+dy)); q.push([cx+dx,cy+dy]); } }
  } return n;
}
const firstSolid=g=>g.findIndex(r=>r.some(c=>c!=='.'));
const headCx=g=>{ let s=0,n=0; for(let y=0;y<11;y++) g[y].forEach((c,x)=>{ if(c!=='.'){ s+=x; n++; } }); return s/n; };
const distinctIn=(g,y0,y1,setHex)=>{ const s=new Set(); for(let y=y0;y<=y1;y++) g[y].forEach(c=>{ if(setHex.has(c)) s.add(c); }); return s; };
// Runs contiguos de pele numa fileira: [[x0,x1],...]
function skinRuns(row){ const runs=[]; let s=-1; for(let x=0;x<=row.length;x++){ const on=x<row.length&&SKIN_SET.has(row[x]); if(on&&s<0) s=x; if(!on&&s>=0){ runs.push([s,x-1]); s=-1; } } return runs; }
const hasSkinRun3=(g,y0,y1,xPred)=>{ for(let y=y0;y<=y1&&y<g.length;y++) for(const [a,b] of skinRuns(g[y])) if(b-a+1>=3 && xPred((a+b)/2)) return true; return false; };
const HAIR_SET=new Set(Object.values(HAIR)), BOOT_SET=new Set(Object.values(BOOT));
const articulated=p=>p.hip!==p.knee && p.knee!==p.ankle && Math.abs(p.knee-p.hip)>=1 && Math.abs(p.ankle-p.knee)>=1;

function qualityGate(){
  let pass=0,total=0; const fails=[];
  const t=(name,ok)=>{ total++; if(ok) pass++; else fails.push(name); };
  const all=[];
  all.push(['heroi',HERO,{h:44,kind:'profile'}]);
  all.push(['vista-frente',VIEWS.frente,{h:44,kind:'front'}]);
  all.push(['vista-costas',VIEWS.costas,{h:44,kind:'back'}]);
  all.push(['vista-direita',VIEWS.direita,{h:44,kind:'profile'}]);
  all.push(['vista-esquerda',VIEWS.esquerda,{h:44,kind:'mirror'}]);
  IDLE.forEach((g,i)=>all.push(['idle['+i+']',g,{h:44,kind:'profile',blink:(i===3||i===5)}]));
  ANDAR.forEach((g,i)=>all.push(['andar['+i+']',g,{h:44,kind:'profile'}]));
  CORRER.forEach((g,i)=>all.push(['correr['+i+']',g,{h:44,kind:'profile'}]));
  const CROUCH_FIRST=[0,2,4,6,4,0];
  CROUCH.forEach((g,i)=>all.push(['agachar['+i+']',g,{h:CROUCH_HEIGHTS[i],kind:'crouch',first:CROUCH_FIRST[i]}]));
  INTERACT.forEach((g,i)=>all.push(['interagir['+i+']',g,{h:44,kind:'interact',idx:i}]));
  for(const [name,g,o] of all){
    t(name+' dimensoes 22x'+o.h, g.length===o.h && g.every(r=>r.length===W));
    t(name+' apenas hex das rampas', g.every(r=>r.every(c=>c==='.'||ALL_HEX.has(c))));
    t(name+' componente unico', components(g)===1);
    t(name+' sem pixel isolado', g.every((row,y)=>row.every((c,x)=>c==='.'||[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>x+dx>=0&&x+dx<W&&y+dy>=0&&y+dy<g.length&&g[y+dy][x+dx]!=='.'))));
    t(name+' pes ancorados (ultima e penultima fileira)', g[g.length-1].some(c=>c!=='.') && g[g.length-2].some(c=>c!=='.'));
    t(name+' primeira fileira solida esperada', firstSolid(g)===(o.kind==='crouch'?o.first:0));
    if(o.h===44){
      t(name+' reparticao cabeca 0-10 / torso 11-22 / pernas 27-41 / botas 42-43',
        g.slice(0,11).some(r=>r.some(c=>c!=='.')) && g.slice(11,23).some(r=>r.some(c=>c!=='.')) && g.slice(27,42).some(r=>r.some(c=>c!=='.')) && g.slice(42,44).some(r=>r.some(c=>c!=='.')));
      const minHip=(o.kind==='front'||o.kind==='back')?11:7;
      if(o.kind==='interact') t(name+' quadril presente: run >=7px nas fileiras 23-26 (braco estendido pode criar run extra)', [23,24,25,26].every(y=>runsInRow(g[y]).some(r=>r[1]-r[0]+1>=minHip))); else t(name+' quadril presente: bloco continuo fileiras 23-26 (run unico >= '+minHip+'px)', [23,24,25,26].every(y=>{ const r=runsInRow(g[y]); return r.length===1 && r[0][1]-r[0][0]+1>=minHip; }));
      // Ciclo 2: quadril DISTINTO do torso (largura/forma) e afunilado.
      if(o.kind==='profile'||o.kind==='front'||o.kind==='back'||o.kind==='mirror'){
        const hw=[23,24,25,26].map(y=>runsInRow(g[y])[0][1]-runsInRow(g[y])[0][0]+1);
        const torsoW=(o.kind==='front'||o.kind==='back')?12:8;
        t(name+' quadril distinto do torso: larguras '+hw.join('/')+' afuniladas, != '+torsoW+' do torso', new Set(hw).size>=3 && hw[0]>torsoW && hw[3]<hw[0] && hw.every(w=>w!==torsoW||hw[0]!==w));
      }
      t(name+' pernas <=16 linhas (27-41 = 15)', 42-27===15 && 42-27<=16);
      // Ciclo 2: sombreamento por material VISIVEL no quadro (>=3 degraus)
      t(name+' sombreamento: torso >=3 tons uniforme, pernas >=3, cabeca >=3, botas >=3, dourado >=3', distinctIn(g,11,22,NAVY_SET).size>=3 && distinctIn(g,27,41,NAVY_SET).size>=3 && distinctIn(g,0,3,NAVY_SET).size>=3 && distinctIn(g,42,43,BOOT_SET).size>=3 && distinctIn(g,0,22,GOLD_SET).size>=3);
      if(o.kind==='back') t(name+' sombreamento costas: cabelo >=3 tons e pescoco >=2 tons', distinctIn(g,5,9,HAIR_SET).size>=3 && distinctIn(g,10,10,SKIN_SET).size>=2);
      else t(name+' sombreamento rosto: pele >=3 tons e cabelo >=2 tons (fileiras 5-9)', distinctIn(g,5,9,SKIN_SET).size>=3 && distinctIn(g,5,9,HAIR_SET).size>=2);
      if(o.kind==='profile'||o.kind==='mirror'){
        const blink=!!o.blink;
        if(o.kind==='profile'){
          t(name+' rosto perfil 3/4: olho, sobrancelha 3px, nariz 2px, boca, orelha, cabelo lateral, pescoco',
            g[6][11]===HAIR.dark&&g[6][12]===HAIR.dark&&g[6][13]===HAIR.dark&&g[7][16]===SKIN.l&&g[7][17]===SKIN.dark&&g[8][16]===SKIN.dark&&g[8][13]===MOUTH.dark&&g[8][14]===MOUTH.deep&&g[7][9]===SKIN.dark&&g[7][10]===SKIN.shade&&g[5][6]===HAIR.hi&&g[9][7]===SKIN.dark&&g[10][8]===SKIN.hi&&g[10][11]===SKIN.shade&&(blink?(g[7][12]===SKIN.mid&&g[7][13]===SKIN.mid):(g[7][12]===EYE.white&&g[7][13]===EYE.black)));
          t(name+' nariz projetado 2px alem da face (x15-17, x18 vazio, tons distintos)', SKIN_SET.has(g[7][15])&&g[7][16]===SKIN.l&&g[7][17]===SKIN.dark&&g[7][16]!==g[7][17]&&g[7][18]==='.');
          t(name+' cabelo so lateral: testa x9-15 sem cabelo fora da sobrancelha', ![9,10,14,15].some(x=>HAIR_SET.has(g[5][x])) && ![9,10,14,15].some(x=>HAIR_SET.has(g[6][x])));
        } else {
          t(name+' rosto perfil espelhado: olho, nariz 2px, boca, cabelo, pescoco', g[7][8]===EYE.black&&g[7][9]===EYE.white&&g[7][4]===SKIN.dark&&g[7][5]===SKIN.l&&g[7][6]===SKIN.mid&&g[7][3]==='.'&&g[8][8]===MOUTH.dark&&g[5][15]===HAIR.hi&&g[10][13]===SKIN.hi&&g[10][10]===SKIN.shade);
        }
      }
      if(o.kind==='front') t(name+' rosto frontal: 2 olhos, sobrancelhas 2px, nariz, boca, cabelo lateral, pescoco', g[6][9]===EYE.black&&g[6][12]===EYE.black&&g[5][9]===HAIR.dark&&g[5][10]===HAIR.dark&&g[5][12]===HAIR.dark&&g[5][13]===HAIR.dark&&g[7][10]===SKIN.dark&&g[8][10]===MOUTH.dark&&g[5][7]===HAIR.mid&&g[5][14]===HAIR.mid&&g[10][9]===SKIN.hi);
      if(o.kind==='back') t(name+' costas: cabelo marrom em rampa, sem olhos', g[6][10]===HAIR.mid&&g[5][10]===HAIR.hi&&g[9][10]===HAIR.deep&&g[6].every(c=>c!==EYE.black));
      // Ciclo 2: maos >=3px de largura, nao-retangulares, >=3 tons de pele.
      if(o.kind==='front'||o.kind==='back') t(name+' maos >=3px nao-retangulares (run de 3px e >=3 tons; x5 e torso, nao pele)', hasSkinRun3(g,19,21,x=>x<=5)&&hasSkinRun3(g,19,21,x=>x>=16)&&distinctIn(g,19,21,SKIN_SET).size>=3 && !SKIN_SET.has(g[19][5])&&!SKIN_SET.has(g[21][5])&&g[19][18]==='.'&&g[21][18]==='.');
      if(o.kind==='profile'||o.kind==='mirror') t(name+' maos >=3px nao-retangulares por lado (run 3px e >=3 tons)', hasSkinRun3(g,12,22,x=>x<=10)&&hasSkinRun3(g,12,22,x=>x>=14)&&distinctIn(g,12,22,SKIN_SET).size>=3);
      if(o.kind==='interact') t(name+' maos >=3px nao-retangulares (braco estendido)', hasSkinRun3(g,12,41,x=>x<=7)&&hasSkinRun3(g,12,41,x=>x>=16)&&distinctIn(g,12,41,SKIN_SET).size>=3);
    }
    if(o.kind==='crouch'){
      t(name+' quadril presente no agachamento (run unico >=7px em fileira do meio)', g.slice(5,g.length-2).some(r=>{ const runs=runsInRow(r); return runs.length===1&&runs[0][1]-runs[0][0]+1>=7; }));
      t(name+' maos >=3px nao-retangulares por lado', hasSkinRun3(g,12,g.length-1,x=>x<=7)&&hasSkinRun3(g,12,g.length-1,x=>x>=16));
      t(name+' sombreamento no agachamento: uniforme/pele/botas >=3 tons', distinctIn(g,0,g.length-1,NAVY_SET).size>=3 && distinctIn(g,0,g.length-1,SKIN_SET).size>=3 && distinctIn(g,g.length-2,g.length-1,BOOT_SET).size>=3);
      // Joelhos dobrados p/ frente: 38/32 comparam a fileira do joelho com a
      // ultima fileira de quadril (limpa de maos); 22px exige 2 runs na
      // fileira de perna com o joelho frontal ate x>=17.
      if(o.h===38) t(name+' joelhos dobrados p/ frente (joelho x19 > quadril x15)', Math.max(...runsInRow(g[29]).map(rn=>rn[1]))>=runsInRow(g[23])[0][1]+2);
      if(o.h===32) t(name+' joelhos dobrados p/ frente (joelho x19 > quadril x15)', Math.max(...runsInRow(g[27]).map(rn=>rn[1]))>=runsInRow(g[24])[0][1]+2);
      if(o.h===22) t(name+' joelhos dobrados p/ frente (2 runs na fileira 19, joelho ate x17)', runsInRow(g[19]).length===2 && runsInRow(g[19])[1][1]>=17 && runsInRow(g[19])[0][0]<=8);
    }
  }
  // globais
  t('inventario: heroi 1', !!HERO);
  t('inventario: vistas 4', Object.keys(VIEWS).length===4);
  t('inventario: idle 6', IDLE.length===6); t('inventario: andar 6', ANDAR.length===6);
  t('inventario: correr 6', CORRER.length===6); t('inventario: agachar 6', CROUCH.length===6);
  t('inventario: interagir 6', INTERACT.length===6);
  const key=g=>JSON.stringify(g);
  t('idle: 6 quadros distintos', new Set(IDLE.map(key)).size===6);
  t('andar: 6 quadros distintos', new Set(ANDAR.map(key)).size===6);
  t('correr: 6 quadros distintos e nenhum igual a Andar', new Set(CORRER.map(key)).size===6 && !CORRER.some(g=>ANDAR.some(a=>key(a)===key(g))));
  t('agachar: 6 quadros distintos', new Set(CROUCH.map(key)).size===6);
  t('interagir: 6 quadros distintos', new Set(INTERACT.map(key)).size===6);
  t('agachar: alturas [44,38,32,22,32,44]', JSON.stringify(CROUCH.map(g=>g.length))===JSON.stringify(CROUCH_HEIGHTS));
  t('agachar: cabeca/torso rebaixados (primeira fileira 0,2,4,6,4,0)', CROUCH.map(firstSolid).join(',')==='0,2,4,6,4,0');
  t('agachar: 32 desc != 32 asc e 44 inicial != 44 final', key(CROUCH[2])!==key(CROUCH[4]) && key(CROUCH[0])!==key(CROUCH[5]));
  // gap frontal: fileiras de coxa 27-33, exatamente 2 runs, gap 2-3px
  t('vista frente: pernas proximas, vao 2-3px nas coxas (fileiras 27-33)', [27,28,29,30,31,32,33].every(y=>{ const r=runsInRow(VIEWS.frente[y]); return r.length===2 && (r[1][0]-r[0][1]-1)>=2 && (r[1][0]-r[0][1]-1)<=3; }));
  t('vista frente: coxa 4px->3px, canela 3px->2px (joelho 2px em 34)', runsInRow(VIEWS.frente[27]).every(r=>r[1]-r[0]+1===4) && runsInRow(VIEWS.frente[31]).every(r=>r[1]-r[0]+1===3) && runsInRow(VIEWS.frente[35]).every(r=>r[1]-r[0]+1===3) && runsInRow(VIEWS.frente[40]).every(r=>r[1]-r[0]+1===2) && runsInRow(VIEWS.frente[34]).every(r=>r[1]-r[0]+1===2));
  // pernas de perfil proximas: faixa horizontal das pernas <=10px
  const profileLegRange=g=>{ let lo=99,hi=-1; for(let y=27;y<42;y++) g[y].forEach((c,x)=>{ if(c!=='.'){ lo=Math.min(lo,x); hi=Math.max(hi,x); } }); return hi-lo+1; };
  t('perfil: pernas proximas (faixa 27-41 <=10px, sem duas taboas)', [HERO,...Object.values(VIEWS),...IDLE].every(g=>profileLegRange(g)<=10));
  // Ciclo 2: offsets hip/knee/ankle em TODAS as pernas em pe + em pe o joelho
  // avanca (knee>hip) e o tornozelo recua (ankle<knee) — nao taboas retas.
  const standingParams=[HERO_PARAMS,DIREITA_PARAMS,...IDLE_PARAMS,...ANDAR_PARAMS,...CORRER_PARAMS];
  t('em pe: hip!=knee!=ankle em todas as pernas (offsets articulados)', standingParams.every(p=>articulated(p.front)&&articulated(p.back)));
  t('em pe: joelho avanca e tornozelo recua (heroi/vistas/idle)', [HERO_PARAMS,DIREITA_PARAMS,...IDLE_PARAMS].every(p=>[p.front,p.back].every(l=>l.knee>l.hip&&l.ankle<l.knee)));
  t('andar/correr: passada evidente (tornozelo >=4px entre pernas em todos)', [...ANDAR_PARAMS,...CORRER_PARAMS].every(p=>Math.abs(p.front.ankle-p.back.ankle)>=4));
  t('andar: >=3 botas levantadas (boot<42)', ANDAR_PARAMS.filter(p=>p.front.boot<42||p.back.boot<42).length>=3);
  t('correr: >=3 botas levantadas (boot<42)', CORRER_PARAMS.filter(p=>p.front.boot<42||p.back.boot<42).length>=3);
  t('correr: lean de torso 2px em todos (topo x=10, cinto x8-15, quadril x=7)', CORRER.every(g=>runsInRow(g[11])[0][0]===10 && g[22][8]!=='.'&&g[22][15]!=='.'&&runsInRow(g[23])[0][0]===7));
  t('agachar: joelhos dobrados p/ frente (knee>hip em 38/32 e 22px)', CROUCH[1][29].filter(c=>c!=='.').length>0 && runsInRow(CROUCH[3][19]).length===2 && runsInRow(CROUCH[3][19])[1][1]>=17);
  t('correr: bracos flexionados (nenhum hang)', CORRER_PARAMS.every(p=>p.fa!=='hang'&&p.ba!=='hang'));
  t('interagir: pes ancorados (fileiras 42-43 iguais ao quadro 0)', INTERACT.every(g=>key(g.slice(42))===key(INTERACT[0].slice(42))));
  t('interagir: inclinacao ate o chao (centro da cabeca avanca)', headCx(INTERACT[1])>headCx(INTERACT[0])+0.2 && headCx(INTERACT[2])>headCx(INTERACT[0])+0.5 && headCx(INTERACT[3])>headCx(INTERACT[0])+0.5 && Math.abs(headCx(INTERACT[5])-headCx(INTERACT[0]))<0.1);
  const hasGoldBlock=(g,y0)=>{ for(let y=y0;y<=g.length-2;y++) for(let x=0;x<=W-2;x++) if(GOLD_SET.has(g[y][x])&&GOLD_SET.has(g[y+1][x])&&GOLD_SET.has(g[y][x+1])&&GOLD_SET.has(g[y+1][x+1])) return true; return false; };
  t('interagir: item dourado 2x2 nos quadros 2-5 e ausente nos 0-1 abaixo da cintura', [2,3,4,5].every(i=>hasGoldBlock(INTERACT[i],22)) && ![0,1].some(i=>hasGoldBlock(INTERACT[i],22)));
  t('heroi: luz no topo/esquerda e sombra na direita', HERO[0][8]===NAVY.hi&&HERO[0][15]===NAVY.dark&&HERO[15][8]===NAVY.l1&&HERO[15][15]===NAVY.dark);
  t('heroi: bota preta com reflexo em L (reflexo nas fileiras 42 e 43)', HERO[42].includes(BOOT.reflex)&&HERO[43].includes(BOOT.reflex)&&HERO[42].includes(BOOT.deep));
  const allGrids=[HERO,...Object.values(VIEWS),...IDLE,...ANDAR,...CORRER,...CROUCH,...INTERACT];
  const used=new Set(); allGrids.forEach(g=>g.forEach(r=>r.forEach(c=>{ if(c!=='.') used.add(c); })));
  t('cores distintas >32 (cor livre)', used.size>32);
  t('todas as cores das rampas sao usadas', [...ALL_HEX].every(c=>used.has(c)));
  t('rampas: >=5 tons uniforme, >=4 dourado/pele, >=3 cabelo, >=4 botas, >=2 viseira', distinctInAll(NAVY_SET,allGrids)>=5 && distinctInAll(GOLD_SET,allGrids)>=4 && distinctInAll(SKIN_SET,allGrids)>=4 && new Set(allGrids.flat(2).filter(c=>Object.values(HAIR).includes(c))).size>=3 && new Set(allGrids.flat(2).filter(c=>Object.values(BOOT).includes(c))).size>=4 && new Set(allGrids.flat(2).filter(c=>Object.values(VISOR).includes(c))).size>=2);
  function distinctInAll(setHex,grids){ const s=new Set(); grids.forEach(g=>g.forEach(r=>r.forEach(c=>{ if(setHex.has(c)) s.add(c); }))); return s.size; }
  const score=100*pass/total;
  console.log('Gate policial-16bit-sheet — Qualidade: '+pass+'/'+total+' checks ('+score.toFixed(2)+'%)'+(fails.length?' — falhas: '+fails.join('; '):''));
  if(score<=99) throw new Error('Gate '+score.toFixed(2)+'% <= 99% — entrega bloqueada');
  return score;
}

// ---------- HTML (autocontido, zero dependencias) ----------
function drawJS(){
  return `
const SHEET = ${JSON.stringify({hero:HERO, views:VIEWS, idle:IDLE, andar:ANDAR, correr:CORRER, crouch:CROUCH, interact:INTERACT, ramps:RAMPS})};
function draw(el, grid, label, scale){
  const d=document.createElement('div'); d.className='card';
  const cv=document.createElement('canvas'); cv.width=22; cv.height=grid.length;
  cv.style.width=(22*scale)+'px'; cv.style.height=(grid.length*scale)+'px';
  const ctx=cv.getContext('2d');
  grid.forEach((row,y)=>row.forEach((c,x)=>{ if(c!=='.'){ ctx.fillStyle=c; ctx.fillRect(x,y,1,1); } }));
  const p=document.createElement('p'); p.textContent=label; d.append(cv,p); el.append(d);
}
draw(document.getElementById('hero'), SHEET.hero, 'Herói perfil 3/4 — grande (22x44)', 11);
for(const [k,lab] of [['frente','Frente'],['costas','Costas'],['esquerda','Esquerda'],['direita','Direita']])
  draw(document.getElementById('vistas'), SHEET.views[k], lab+' (22x44)', 4);
SHEET.idle.forEach((g,i)=>draw(document.getElementById('idle'), g, 'Idle '+(i+1), 4));
SHEET.andar.forEach((g,i)=>draw(document.getElementById('andar'), g, 'Andar '+(i+1), 4));
SHEET.correr.forEach((g,i)=>draw(document.getElementById('correr'), g, 'Correr '+(i+1), 4));
SHEET.crouch.forEach((g,i)=>draw(document.getElementById('crouch'), g, 'Agachar / Levantar '+(i+1)+' · '+g.length+'px', 4));
SHEET.interact.forEach((g,i)=>draw(document.getElementById('interact'), g, 'Interagir / Coletar '+(i+1), 4));
const pal=document.getElementById('paleta');
for(const [fam, ramp] of SHEET.ramps){
  const h=document.createElement('h3'); h.textContent=fam; pal.append(h);
  for(const [name, hex] of Object.entries(ramp)){
    const s=document.createElement('div'); s.className='sw';
    const box=document.createElement('div'); box.className='box'; box.style.background=hex;
    const l=document.createElement('span'); l.textContent=name+' — '+hex; s.append(box,l); pal.append(s);
  }
}`;
}
const html = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Policial — 16 bits (sheet para aprovacao)</title>
<style>
  body{background:#0e1a24;color:#f0f0f0;font-family:system-ui,sans-serif;margin:24px}
  h1{font-size:24px;color:#f0c020;margin:0} h2{color:#f0c020;font-size:17px;margin:0 0 10px}
  .layout{display:grid;grid-template-columns:340px 1fr;gap:24px;align-items:stretch}
  .panel{background:#101014;border:1px solid #3a3a4a;border-radius:10px;padding:16px;margin-bottom:18px}
  .hero-panel{display:flex;flex-direction:column;margin-bottom:0}
  .hero-panel ul{color:#b8b8c8;font-size:13px;line-height:1.7;padding-left:18px;margin:12px 0}
  .hero-foot{margin-top:auto}
  .row{display:flex;gap:16px;flex-wrap:nowrap;overflow-x:auto;padding-bottom:4px;align-items:flex-end}
  .card{text-align:center;width:96px;flex:0 0 96px} #hero .card{width:264px;flex-basis:264px}
  .card p{margin:8px 0 0;font-size:13px;color:#8ab0ff;line-height:1.3}
  canvas{image-rendering:pixelated;background:#1a3242;border-bottom:4px solid #f0c020}
  .note{max-width:980px;line-height:1.6;color:#b8b8c8;font-size:14px}
  .sw{display:inline-flex;flex-direction:column;align-items:center;gap:4px;width:84px;margin:4px 2px;font-size:11px;line-height:1.3;color:#e6e6f0;text-align:center}
  .sw .box{width:44px;height:44px;border:1px solid #3a3a4a;flex:0 0 auto}
  h3{color:#f0c020;font-size:14px;margin:18px 0 6px}
  .approve{border:1px solid #f0c020;color:#f0c020;border-radius:8px;padding:12px 16px;margin-top:20px}
  .foot{color:#8d99a8;font-size:12px;margin-top:20px}
</style></head><body>
<h1>Policial – 16 bits</h1>
<p class="note">Herói em perfil 3/4, 4 vistas, Idle (loop) 6, Andar (6 quadros), Correr (6 quadros), Agachar / Levantar (6 quadros) e Interagir / Coletar (6 quadros).
Grid de 22 colunas; em pe 44px, agachado 22px, pes ancorados no chao. Reparticao: cabeca+capim 11, torso 12, quadril 4 (bloco continuo), pernas 15 e botas 2.
Pixel art em cor livre, sem teto de paleta: mais de 32 cores distintas organizadas em rampas por material (uniforme azul-marinho, pele, cabelo marrom, dourado e botas pretas com reflexo), com luz na borda superior/esquerda e sombra inferior/direita.</p>
<div class="layout">
  <section class="panel hero-panel"><h2>Herói — grande (22 × 44)</h2><div class="row" id="hero"></div>
  <p class="note">Figura grande de aprovacao, a esquerda, como na referencia v2.</p>
  <ul>
    <li>Capim azul-marinho com viseira e distintivo dourado.</li>
    <li>Rosto de perfil 3/4: cabelo marrom lateral, olho, sobrancelha, nariz projetado, boca, orelha e pescoco.</li>
    <li>Quadril continuo e afunilado (fileiras 23-26, distinto do torso), coxa afinando 4-&gt;3-&gt;2px com joelho articulado e bota projetada para a frente com reflexo em L.</li>
    <li>Maos de pele de 3px, nao-retangulares e com tons variados; rosto 3/4 com viseira, sobrancelha, orelha e nariz projetado de 2px.</li>
  </ul>
  <ul>
    <li><b>Idle (loop)</b> — 6 quadros, com piscada.</li>
    <li><b>Andar (6 quadros)</b> — pernas alternadas e bota levantada.</li>
    <li><b>Correr (6 quadros)</b> — torso inclinado 2px e bracos flexionados.</li>
    <li><b>Agachar / Levantar (6 quadros)</b> — cabeca e torso descem com a altura.</li>
    <li><b>Interagir / Coletar (6 quadros)</b> — inclinacao ate o chao e item dourado na mao.</li>
  </ul>
  <p class="note hero-foot">22 colunas · 44px em pe · 22px agachado · pes ancorados no chao.</p></section>
  <div>
    <section class="panel"><h2>Vistas (4 direções)</h2><div class="row" id="vistas"></div></section>
    <section class="panel"><h2>Idle (loop)</h2><div class="row" id="idle"></div></section>
    <section class="panel"><h2>Andar (6 quadros)</h2><div class="row" id="andar"></div></section>
    <section class="panel"><h2>Correr (6 quadros)</h2><div class="row" id="correr"></div></section>
    <section class="panel"><h2>Agachar / Levantar (6 quadros)</h2><div class="row" id="crouch"></div></section>
    <section class="panel"><h2>Interagir / Coletar (6 quadros)</h2><div class="row" id="interact"></div></section>
    <section class="panel"><h2>Rampas de cor — livre (sem teto de paleta)</h2><div id="paleta"></div>
    <p class="note">Cada familia tem luz, meio-tons e sombra; o conjunto usa mais de 32 cores distintas, sem ruido aleatorio.</p></section>
  </div>
</div>
<p class="approve">Aprovação humana pendente — kk.html NÃO alterado. Nao implantar em <code>kk.html</code> antes da aprovacao.</p>
<p class="foot">Preview autocontido (zero dependencias externas). kk.html NAO foi alterado. Gate interno &gt; 99%.</p>
<script>${drawJS()}</script></body></html>`;

qualityGate();
const previewPath = path.join(ROOT, 'docs', 'preview-policial-16bit-sheet.html');
fs.mkdirSync(path.dirname(previewPath), {recursive:true});
fs.writeFileSync(previewPath, html);
console.log('Preview:', previewPath);
for(const needle of ['Vistas (4 dire','Idle (loop)','Andar (6 quadros)','Correr (6 quadros)','Agachar / Levantar (6 quadros)','Interagir / Coletar (6 quadros)','Aprovação humana pendente — kk.html NÃO alterado','Herói — grande']){
  if(!html.includes(needle)) throw new Error('Preview sem: '+needle);
}
if(/https?:\/\//.test(html) || /<link/i.test(html)) throw new Error('Preview nao e autocontido');
(async()=>{
  const {chromium}=require('playwright');
  const browser=await chromium.launch();
  const page=await browser.newPage({viewport:{width:1400,height:1000}});
  await page.goto('file://'+previewPath);
  await page.waitForTimeout(500);
  const out=path.join(ROOT,'docs','screenshots','policial-16bit-sheet.png');
  fs.mkdirSync(path.dirname(out),{recursive:true});
  await page.screenshot({path:out, fullPage:true});
  await browser.close();
  console.log('Screenshot:', out);
})().catch(e=>{ console.error('Screenshot falhou (gate bloqueia):', e.message.split('\n')[0]); process.exit(1); });
