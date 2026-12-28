// Ajustes de alto nível: olhos (esclera + pupila + sobrancelha), braços e pernas.
const fs = require('fs');
const rows = JSON.parse(fs.readFileSync('/tmp/idle-32bit.json', 'utf8')).map(r => r.split(''));

// ---- OLHOS: reconstrói o rosto (linhas 4-9) com interior limpo de 8px (cols 8-15) ----
// Outline '1' em col 7 e 16; interior 8px.
function setFace(y, interior8) {
  const line = '.......1' + interior8 + '1.......';
  rows[y] = line.split('');
}
setFace(4, 'SSSSSSSS');   // testa
setFace(5, 'SHHSHHSS');   // sobrancelhas (cols 9-10 e 12-13)
setFace(6, 'So1S1oSS');   // olhos: esclera 'o' + pupila '1' (simétrico)
setFace(7, 'SSSSSSSS');   // bochechas
setFace(8, 'SSSSSSSS');   // nariz/queixo topo
setFace(9, 'SSSsSSSS');   // boca (col 11)

// ---- BRAÇOS: separador direito consistentemente (espelha o esquerdo col 6) ----
for (let y = 16; y <= 23; y++) rows[y][16] = '1';

// ---- PERNAS: joelho com sombra sutil (linhas 34-35, borda interna mais escura) ----
for (let y = 34; y <= 35; y++) {
  // perna esq (cols 7-9): sombra interna na col 9; perna dir (13-15): sombra interna na col 13
  if (rows[y][9] !== '.') rows[y][9] = '2';
  if (rows[y][13] !== '.') rows[y][13] = '2';
}

const out = rows.map(r => r.join(''));
// valida
let bad = 0;
out.forEach((r, i) => { if (r.length !== 24) { console.log(`linha ${i}: ${r.length}`); bad++; } });
console.log('largura ok:', bad === 0);
console.log('\n=== ROSTO/BRAÇOS/PERNAS AJUSTADOS ===');
for (let i = 4; i <= 11; i++) console.log(String(i).padStart(2) + ': ' + out[i]);
console.log('...');
for (let i = 16; i <= 23; i++) console.log(String(i).padStart(2) + ': ' + out[i]);
console.log('...');
for (let i = 33; i <= 36; i++) console.log(String(i).padStart(2) + ': ' + out[i]);

fs.writeFileSync('/tmp/idle-32bit.json', JSON.stringify(out));
console.log('\nSalvo.');