// Gera o policial idle com sombreamento LIMPO (cel-shading), filosofia Metal Slug:
// - Bandas de valor com bordas DURAS (não ruído uniforme)
// - Dithering APENAS em transições específicas (sparingly), não em tudo
// - Pernas limpas (dois tons consistentes, sem alternância de linha)
// - Detalhes organizados (distintivo, botões, fivela, boca)
const fs = require('fs');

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

// ---- 1. Extrai matriz atual (base silhueta) ----
const html = fs.readFileSync('/Users/mac/llm server/projetos/keystone_kapers/kk.html', 'utf8');
const start = html.indexOf('officer:{');
const idleStart = html.indexOf('idle:[', start);
const idleEnd = html.indexOf('],', idleStart);
const block = html.slice(idleStart + 6, idleEnd);
const rows = []; const re = /"([^"]*)"/g; let m;
while ((m = re.exec(block)) !== null) rows.push(m[1]);
const grid = rows.map(r => r.split(''));

// ---- 2. Limpa ouro espalhado do torso ----
for (let y = 13; y <= 23; y++)
  for (let x = 0; x < 24; x++)
    if (grid[y][x] === 'g' || grid[y][x] === 'y') grid[y][x] = '4';

// ---- 3. TORSO: cel-shading limpo (bandas duras, luz sup-esq) ----
// v = luz; thresholds DURAS dão bandas limpas (sem ruído)
const TORSO_TOP = 13, TORSO_BOT = 23;
for (let y = TORSO_TOP; y <= TORSO_BOT; y++) {
  let x0 = -1, xe = -1;
  for (let x = 0; x < 24; x++) if (grid[y][x] !== '.') { if (x0 < 0) x0 = x; xe = x; }
  if (xe < 0) continue;
  const spanX = Math.max(1, xe - x0), spanY = Math.max(1, TORSO_BOT - TORSO_TOP);
  for (let x = x0; x <= xe; x++) {
    if (!['2','3','4','5'].includes(grid[y][x])) continue;
    const hx = (x - x0) / spanX, vy = (y - TORSO_TOP) / spanY;
    const v = 1 - (hx * 0.45 + vy * 0.55); // luz sup-esq
    // Bandas DURAS (cel-shading): limpo, sem ruído
    grid[y][x] = v >= 0.62 ? '5' : v >= 0.34 ? '4' : '3';
  }
}

// ---- 4. Dithering SPARINGLY: só na transição luz→médio (1 linha do torso) ----
// Linha 15: xadrez 5/4 na zona de luz (transição suave, intencional)
{
  const y = 15;
  let x0 = -1, xe = -1;
  for (let x = 0; x < 24; x++) if (grid[y][x] !== '.') { if (x0 < 0) x0 = x; xe = x; }
  for (let x = x0; x <= xe; x++) {
    if (grid[y][x] === '5' && (x % 2 === 0)) grid[y][x] = '4'; // xadrez 5/4
  }
}

// ---- 5. PERNAS: limpas, dois tons consistentes (luz à esquerda) ----
// Cada perna (3px): col esq '4' (luz), col meio+dir '3' (sombra). Sem alternância.
for (let y = 28; y <= 41; y++) {
  for (let x = 0; x < 24; x++) {
    if (!['3','4'].includes(grid[y][x])) continue;
    let a = x; while (a > 0 && ['3','4'].includes(grid[y][a-1])) a--;
    let b = x; while (b < 23 && ['3','4'].includes(grid[y][b+1])) b++;
    const w = b - a + 1; if (w < 2) continue;
    const pos = (x - a) / (w - 1); // 0 esq → 1 dir
    grid[y][x] = pos <= 0.34 ? '4' : '3'; // col esq luz, resto sombra (limpo)
  }
}

// ---- 6. DETALHES ----
// Distintivo losango 3x3 (peito esq/visor): linhas 15-17, cols 7-9
const badge = { 15: [[8,'y']], 16: [[7,'y'],[8,'G'],[9,'y']], 17: [[8,'y']] };
for (const y in badge) badge[y].forEach(([x, ch]) => { if (grid[y][x] !== '.') grid[y][x] = ch; });
// Botões: coluna central x=11, linhas 19, 22
[19, 22].forEach(y => { if (grid[y][11] !== '.') grid[y][11] = 'y'; });
// Fivela centralizada 'yGy' (linha 26, x=10,11,12); limpa ouro órfão x=13
[10,11,12].forEach((x,i) => { if (grid[26][x] !== '.') grid[26][x] = ['y','G','y'][i]; });
if (grid[26][13] === 'y') grid[26][13] = 'k';
// Boca (linha 9, x=11)
if (['S','8','s'].includes(grid[9][11])) grid[9][11] = 's';

// ---- 7. Validação ----
const out = grid.map(r => r.join(''));
let errors = 0;
out.forEach((row, i) => {
  if (row.length !== 24) { console.log(`ERRO linha ${i}: ${row.length}`); errors++; }
  [...row].forEach(ch => { if (ch !== '.' && !CPAL[ch]) { console.log(`ERRO '${ch}' linha ${i}`); errors++; } });
});
console.log('Linhas:', out.length, '| Erros:', errors);

let hPairs = 0;
for (let y = 0; y < 44; y++) for (let x = 0; x < 23; x++) {
  const a = out[y][x], b = out[y][x+1];
  if (['2','3','4','5'].includes(a) && ['2','3','4','5'].includes(b) && a !== b) hPairs++;
}
console.log('Pares de transição H (dithering/bandas):', hPairs);

console.log('\n=== MATRIZ LIMPA ===');
console.log('    012345678901234567890123');
out.forEach((r, i) => console.log(String(i).padStart(2) + ': ' + r));

fs.writeFileSync('/tmp/idle-32bit.json', JSON.stringify(out));
console.log('\nSalvo: /tmp/idle-32bit.json');