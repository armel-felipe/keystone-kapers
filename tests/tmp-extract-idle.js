// Extrai e valida a matriz do policial idle de kk.html
const fs = require('fs');
const html = fs.readFileSync('/Users/mac/llm server/projetos/keystone_kapers/kk.html', 'utf8');

// Localiza o bloco officer.idle
const start = html.indexOf('officer:{');
const idleStart = html.indexOf('idle:[', start);
const idleEnd = html.indexOf('],', idleStart);
const block = html.slice(idleStart + 6, idleEnd);

// Extrai as linhas entre aspas
const rows = [];
const re = /"([^"]*)"/g;
let m;
while ((m = re.exec(block)) !== null) rows.push(m[1]);

console.log('=== MATRIZ ATUAL officer.idle ===');
console.log('Total de linhas:', rows.length);
console.log('');

// Valida largura
let badWidth = 0;
rows.forEach((r, i) => {
  if (r.length !== 24) { console.log(`  LINHA ${i} tem ${r.length} chars (esperado 24)`); badWidth++; }
});
console.log('Linhas com largura errada:', badWidth);
console.log('');

// Mostra com índice e marca transições
const validKeys = new Set(['.','1','2','3','4','5','6','7','g','y','G','d','u','U','s','S','8','9','H','k','m','M','z','x','X','w','W','i','I','o','O','Q','r','R','e','E','a','A','F','p','P','b','v','V','J']);
let badChar = 0;
rows.forEach((r, i) => {
  [...r].forEach(ch => { if (!validKeys.has(ch)) { console.log(`  LINHA ${i}: char inválido '${ch}'`); badChar++; } });
});
console.log('Chars inválidos:', badChar);
console.log('');

// Estatísticas de uso de cores
const count = {};
rows.forEach(r => [...r].forEach(ch => { if (ch !== '.') count[ch] = (count[ch]||0)+1; }));
console.log('=== USO DE CORES ===');
Object.entries(count).sort((a,b)=>b[1]-a[1]).forEach(([ch,n]) => {
  console.log(`  '${ch}': ${n}`);
});
console.log('');

// Mostra a matriz com régua
console.log('=== MATRIZ (com régua de colunas) ===');
console.log('    012345678901234567890123');
rows.forEach((r, i) => {
  console.log(String(i).padStart(2) + ': ' + r);
});