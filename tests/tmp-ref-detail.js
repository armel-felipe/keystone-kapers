// Adiciona os elementos-assinatura da referência (policial 32-bit):
// capete dourado+distintivo, lateiro escuro, ombreiras (epaulettes), tira Sam Browne,
// punhos dourados, listra dourada na calça.
const fs = require('fs');
const rows = JSON.parse(fs.readFileSync('/tmp/idle-32bit.json', 'utf8')).map(r => r.split(''));

// ---- 1. Distintivo do capete (gold luz no centro da faixa, linha 2) ----
rows[2][11] = 'G'; rows[2][12] = 'G';

// ---- 2. Lateiro/cabelo escuro (laterais do rosto, cols 8 e 15, linhas 5-8) ----
for (let y = 5; y <= 8; y++) { if (rows[y][8] !== '.') rows[y][8] = 'H'; if (rows[y][15] !== '.') rows[y][15] = 'H'; }

// ---- 3. Ombreiras douradas (epaulettes): linhas 12-13, ombros externos ----
// esquerda cols 7-8, direita cols 15-16
[[12,7],[12,8],[13,7],[13,8]].forEach(([y,x]) => { if (rows[y][x] !== '.') rows[y][x] = 'y'; });
[[12,15],[12,16],[13,15],[13,16]].forEach(([y,x]) => { if (rows[y][x] !== '.') rows[y][x] = 'y'; });
// realce G no topo
rows[12][7] = 'G'; rows[12][16] = 'G';

// ---- 4. Tira Sam Browne (diagonal escura: ombro esq -> quadril dir) ----
// de (y=13,x=8) até (y=25,x=15); 1px diagonal
for (let y = 13; y <= 25; y++) {
  const x = 8 + Math.round((y - 13) * 7 / 12);
  if (rows[y][x] !== '.' && rows[y][x] !== '1') rows[y][x] = '2'; // strap escuro (não apaga contorno)
}

// ---- 5. Punhos dourados (cuff trim): linhas 24-25, pulsos externos ----
rows[24][5] = 'y'; rows[25][5] = 'y';
rows[24][18] = 'y'; rows[25][18] = 'y';

// ---- 6. Listra dourada na calça (costura externa): cols 7 (perna esq) e 15 (perna dir) ----
for (let y = 28; y <= 41; y++) {
  if (rows[y][7] !== '.') rows[y][7] = 'd'; // gold sombra (listra discreta)
  if (rows[y][15] !== '.') rows[y][15] = 'd';
}

const out = rows.map(r => r.join(''));
let bad = 0;
out.forEach((r, i) => { if (r.length !== 24) { console.log(`linha ${i}: ${r.length}`); bad++; } });
console.log('largura ok:', bad === 0);
console.log('\n=== COM REFERÊNCIA ===');
out.forEach((r, i) => console.log(String(i).padStart(2) + ': ' + r));
fs.writeFileSync('/tmp/idle-32bit.json', JSON.stringify(out));
console.log('\nSalvo.');