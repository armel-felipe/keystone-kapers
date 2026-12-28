// Importa para kk.html os sprites do policial aprovados na prévia
// docs/preview-policial-referencia.html (gerada por tests/build-policial-referencia-preview.py).
// Fonte: DATA embutido no preview (matrizes de caracteres + paleta de 33 cores).
// Substitui APENAS const OPAL e SPR.officer; regras, hitboxes e drawChar ficam intactos.
// Mapeamento de poses:
//   idle    = idle[0..5]      (loop via artT, 6 quadros)
//   walk    = andar[0..5]     (reservado; o jogo usa run quando moving)
//   run     = correr[0..5]    (animT % 6)
//   crouch  = agachar profundo reduzido para 19x22 (hitbox agachado = 22)
//   jump    = correr[1] · fall = correr[4]
//   climb   = andar[2] · capture = interagir[3]
//   impact  = idle[3] · front/back = vistas frente/costas
// Rodar: node tests/import-officer-referencia.js
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');

const preview = fs.readFileSync(path.join(ROOT, 'docs', 'preview-policial-referencia.html'), 'utf8');
const m = preview.match(/const DATA = (\{.*?\});\nconst OLD = /);
if (!m) throw new Error('DATA nao encontrado no preview');
const DATA = JSON.parse(m[1]);

const OPAL = {};
for (const p of DATA.palette) OPAL[p.k] = p.hex;

const officer = {
  idle: DATA.idle,
  walk: DATA.andar,
  run: DATA.correr,
  crouch: DATA.crouchGame,
  jump: DATA.correr[1],
  fall: DATA.correr[4],
  climb: DATA.andar[2],
  capture: DATA.interagir[3],
  impact: DATA.idle[3],
  front: DATA.views[0].grid,
  back: DATA.views[2].grid,
};

// validações antes de tocar no kk.html
const check = (name, grid, w, h) => {
  if (!Array.isArray(grid) || grid.length !== h || grid.some(r => r.length !== w))
    throw new Error(`${name}: esperado ${w}x${h}`);
  for (const row of grid) for (const ch of row)
    if (ch !== '.' && !(ch in OPAL)) throw new Error(`${name}: caractere fora da OPAL: ${ch}`);
};
for (const [k, w, h] of [['crouch', 19, 22]]) check(k, officer[k], w, h);
for (const key of ['idle', 'walk', 'run']) {
  if (officer[key].length !== 6) throw new Error(key + ': esperado 6 quadros');
  officer[key].forEach((g, i) => {
    if (g.length < 22 || g.length > 44) throw new Error(key + '[' + i + ']: altura fora de 22..44');
    if (g.some(r => r.length !== g[0].length)) throw new Error(key + '[' + i + ']: linhas irregulares');
    for (const row of g) for (const ch of row)
      if (ch !== '.' && !(ch in OPAL)) throw new Error(key + '[' + i + ']: caractere fora da OPAL: ' + ch);
  });
}
for (const k of ['jump', 'fall', 'climb', 'capture', 'impact', 'front', 'back']) {
  const g = officer[k];
  if (!Array.isArray(g) || g.length < 22 || g.length > 44) throw new Error(k + ': altura invalida');
  for (const row of g) for (const ch of row)
    if (ch !== '.' && !(ch in OPAL)) throw new Error(k + ': caractere fora da OPAL: ' + ch);
}

const opalJs = 'const OPAL=' + JSON.stringify(OPAL) + ';';
const officerJs = '  officer:{\n' +
  Object.entries(officer).map(([k, v]) => '   ' + k + ':' + JSON.stringify(v)).join(',\n') +
  ',\n  },';

let html = fs.readFileSync(path.join(ROOT, 'kk.html'), 'utf8');
html = html.replace(/const OPAL=\{[^;]+\};/, opalJs);
const oi = html.indexOf('  officer:{');
const ti = html.indexOf('\n  },\n  thief:{', oi);
if (oi < 0 || ti < 0) throw new Error('limites de SPR.officer nao encontrados');
html = html.slice(0, oi) + officerJs + html.slice(ti + '\n  },'.length);
html = html.replace(/const KK_VERSION='v[^']+';/, "const KK_VERSION='v1.5.1';");
fs.writeFileSync(path.join(ROOT, 'kk.html'), html);
console.log('OPAL: ' + Object.keys(OPAL).length + ' cores | officer: ' + Object.keys(officer).join(','));
console.log('kk.html atualizado: policial fiel à referência + v1.5.1');
