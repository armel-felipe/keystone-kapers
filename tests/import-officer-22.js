// Importa os sprites do policial aprovados no gauntlet run policial-sheet-03
// (22x44, cor livre, quadril, rosto 3/4) para kk.html, substituindo SPR.officer.
// Fonte: SHEET embutido em docs/preview-policial-16bit-sheet.html (gerado por
// tests/build-policial-sheet.js). Hex por pixel -> chaves de 1 caractere (OPAL),
// para drawSpr() continuar funcionando com uma paleta. Mapeamento de poses:
//   idle    = IDLE[0..5] (loop via artT)
//   walk    = ANDAR[0..5] (mantido; o jogo só corre, moving -> run)
//   run     = CORRER[0..5] (animT % 6)
//   crouch  = CROUCH[3] (22 px, hitbox agachado)
//   jump    = CORRER[1] (bota levantada) · fall = CORRER[4]
//   climb   = ANDAR[2] (perfil em escada) · capture = INTERACT[3] (inclinado)
//   impact  = IDLE[3] (quadro de piscada)
//   front/back = vistas frontais (referência; o jogo usa perfil + espelhamento)
// Sem mudança de regras, hitboxes (pé 44 / agachado 22) ou física.
// Rodar: node tests/import-officer-22.js
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const preview = fs.readFileSync(path.join(ROOT, 'docs', 'preview-policial-16bit-sheet.html'), 'utf8');
const m = preview.match(/const SHEET = (\{.*?\});\nfunction draw/);
if (!m) throw new Error('SHEET nao encontrado no preview');
const SHEET = eval('(' + m[1] + ')');

// hex -> chave unica (ordem das rampas do gerador)
const RAMP_ORDER = [
  ['hi', '#8fb4ec'], ['l1', '#5d8fe0'], ['l2', '#3f6ec9'], ['b1', '#4775d4'],
  ['mid', '#2f56b0'], ['dark', '#23408a'], ['shade', '#182e66'], ['b2', '#1d3672'],
  ['deep', '#101f47'],
  ['hi', '#ffe89a'], ['l', '#ffcf4d'], ['mid', '#f0a92e'], ['dark', '#c67f0e'], ['shade', '#8f5a06'],
  ['hi', '#ffd9b0'], ['l', '#f6b985'], ['mid', '#eaa06a'], ['dark', '#cf814d'], ['shade', '#a96034'],
  ['hi', '#9a6a3e'], ['mid', '#744a26'], ['dark', '#4e2d12'], ['deep', '#38200d'],
  ['reflex', '#8d99ac'], ['l', '#454e5e'], ['mid', '#272d38'], ['dark', '#161b24'], ['deep', '#0b0e14'],
  ['dark', '#12161f'], ['mid', '#2a3342'], ['light', '#7d8a9e'],
  ['outline', '#0a0e18'], ['white', '#ffffff'], ['black', '#0c0f16'],
  ['dark', '#7c3a26'], ['deep', '#5e2a1b'],
];
const KEYS = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
const OPAL = {}; const HEX2KEY = {};
RAMP_ORDER.forEach(([, hex], i) => { OPAL[KEYS[i]] = hex; HEX2KEY[hex.toLowerCase()] = KEYS[i]; });
const conv = (grid) => grid.map(row => [...row].map(c => c === '.' ? '.' : (HEX2KEY[c.toLowerCase()] || (() => { throw new Error('hex fora das rampas: ' + c); })())).join(''));
const assertH = (name, grid, h) => { if (grid.length !== h || grid.some(r => r.length !== 22)) throw new Error(name + ': esperado 22x' + h); };
['hero', 'views'].forEach(k => { if (!SHEET[k]) throw new Error('SHEET sem ' + k); });
for (const [k, arr] of Object.entries({ idle: SHEET.idle, andar: SHEET.andar, correr: SHEET.correr, crouch: SHEET.crouch, interact: SHEET.interact })) {
  if (!Array.isArray(arr) || arr.length !== 6) throw new Error(k + ': esperado 6 quadros');
  arr.forEach((g, i) => assertH(k + '[' + i + ']', g, k === 'crouch' ? SHEET.crouch[i].length : 44));
}
assertH('crouch[3]', SHEET.crouch[3], 22);

const officer = {
  idle: SHEET.idle.map(conv),
  walk: SHEET.andar.map(conv),
  run: SHEET.correr.map(conv),
  crouch: conv(SHEET.crouch[3]),
  jump: conv(SHEET.correr[1]),
  fall: conv(SHEET.correr[4]),
  climb: conv(SHEET.andar[2]),
  capture: conv(SHEET.interact[3]),
  impact: conv(SHEET.idle[3]),
  front: conv(SHEET.views.frente),
  back: conv(SHEET.views.costas),
};
const opalJs = 'const OPAL=' + JSON.stringify(OPAL) + ';';
const officerJs =
  '  officer:{\n' +
  Object.entries(officer).map(([k, v]) => '   ' + k + ':' + JSON.stringify(v)).join(',\n') + ',\n  },';

let html = fs.readFileSync(path.join(ROOT, 'kk.html'), 'utf8');
if (!html.includes('const OPAL=')) {
  html = html.replace("/* drawSpr:", opalJs + '\n/* drawSpr:');
}
// substituicao do bloco officer (ate o "\n  }," que fecha officer, antes de thief)
const oi = html.indexOf('  officer:{');
const ti = html.indexOf('\n  },\n  thief:{', oi);
if (oi < 0 || ti < 0) throw new Error('limites de SPR.officer nao encontrados');
html = html.slice(0, oi) + officerJs + html.slice(ti + '\n  },'.length);
// drawChar: policial usa OPAL; idle loop via artT (animT so anda em movimento); run %6
const oldChar = `    if(blinkT>0)g=SPR.officer.impact;                        // impacto pós-colisão (quadros visíveis)
    else if(crouch)g=SPR.officer.crouch;                      // agachado (= hitbox 22)
    else if(player.mode==='ramp')g=SPR.officer.climb;           // subida/escada
    else if(!player.grounded)g=player.vy>0?SPR.officer.jump:SPR.officer.fall; // salto/queda
    else if(thiefVisible&&thief.floor===player.floor&&Math.abs(thief.x-player.x)<16)g=SPR.officer.capture; // captura
    else if(moving)g=SPR.officer.run[Math.floor(animT*8)%8];     // corrida: 8 quadros (T2)
    else g=SPR.officer.idle;                                       // idle
    drawSpr(g,x,feetY,flip,1,CPAL);`;
const newChar = `    if(blinkT>0)g=SPR.officer.impact;                        // impacto pós-colisão (quadros visíveis)
    else if(crouch)g=SPR.officer.crouch;                      // agachado (= hitbox 22)
    else if(player.mode==='ramp')g=SPR.officer.climb;           // subida/escada
    else if(!player.grounded)g=player.vy>0?SPR.officer.jump:SPR.officer.fall; // salto/queda
    else if(thiefVisible&&thief.floor===player.floor&&Math.abs(thief.x-player.x)<16)g=SPR.officer.capture; // captura
    else if(moving)g=SPR.officer.run[Math.floor(animT*6)%6];     // corrida: 6 quadros (sheet 22x44 aprovado)
    else g=SPR.officer.idle[Math.floor(artT*4)%6];               // idle (loop): artT (animT so anda em movimento)
    drawSpr(g,x,feetY,flip,1,OPAL);`;
if (!html.includes(oldChar)) throw new Error('trecho drawChar do policial nao encontrado');
html = html.replace(oldChar, newChar);
// versao: arte do policial 22x44 aprovado (MINOR nao; cosmético/arte -> PATCH? nova arte de personagem = MINOR por convenção? CHANGELOG: MINOR = nova funcionalidade; arte substitutiva = PATCH conservador, mas foi redesign aprovado -> usar MINOR v1.5.0)
html = html.replace("const KK_VERSION='v1.4.3';", "const KK_VERSION='v1.5.0';");
fs.writeFileSync(path.join(ROOT, 'kk.html'), html);
console.log('OPAL: ' + Object.keys(OPAL).length + ' cores | officer: ' + Object.keys(officer).join(','));
console.log('kk.html atualizado: SPR.officer 22x44 (run x6, idle loop, OPAL) + v1.5.0');
