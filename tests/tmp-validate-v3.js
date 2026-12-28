// valida matrizes do preview: dimensões + chaves de paleta
// grid pode ser pose única (array de strings) ou ciclo (array de poses)
const fs = require('fs');
const html = fs.readFileSync(__dirname + '/../docs/preview-personagens-v3.html', 'utf8');
const grab = (name) => {
  const i = html.indexOf('const ' + name + '=');
  if (i < 0) return null;
  const start = html.indexOf('{', i);
  let depth = 0, end = start;
  for (let k = start; k < html.length; k++) {
    if (html[k] === '{') depth++;
    else if (html[k] === '}') { depth--; if (depth === 0) { end = k; break; } }
  }
  return eval('(' + html.slice(start, end + 1) + ')');
};
const MAT = grab('MAT');
const CPAL = grab('CPAL');
const SPR = grab('SPR');
if (!MAT || !CPAL || !SPR) { console.log('FALHA extracao'); process.exit(1); }

const isRow = (v) => typeof v === 'string';
let issues = [];
let np = 0, nf = 0;
for (const [ch, poses] of Object.entries(SPR)) {
  for (const [name, grid] of Object.entries(poses)) {
    const frames = isRow(grid[0]) ? [grid] : grid;
    frames.forEach((g, i) => {
      nf++;
      const wantH = (name === 'crouch') ? 22 : 44;
      if (g.length !== wantH) issues.push(`${ch}.${name}[${i}]: altura ${g.length} != ${wantH}`);
      g.forEach((row, y) => {
        if (row.length !== 24) issues.push(`${ch}.${name}[${i}] linha ${y}: ${row.length} != 24`);
        [...row].forEach((c, x) => { if (c !== '.' && !(c in CPAL)) issues.push(`${ch}.${name}[${i}] (${x},${y}): chave '${c}' desconhecida`); });
      });
    });
    np++;
  }
}
if (issues.length) { console.log('PROBLEMAS (' + issues.length + '):'); issues.slice(0, 25).forEach(s => console.log(' -', s)); process.exit(2); }
console.log('OK: ' + np + ' poses, ' + nf + ' frames; todas 24 colunas, altura correta, chaves validas');