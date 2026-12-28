// Constrói e valida a matriz melhorada do policial idle (32-bit)
// Princípios: dithering xadrez nas transições de tom, 3 tons de luz por material,
// fonte de luz no canto superior-esquerdo, contorno 1px, detalhes (sobrancelhas,
// botões, fivela, vincos).

// CPAL (igual ao jogo): chaves → rampa MAT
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

// ============ MATRIZ MELHORADA (24×44) ============
// Legenda de valores:
//   navy: 1=contorno, 2=sombra profunda, 3=sombra, 4=médio, 5=luz, 7=realce, 6=brilho
//   skin: H= sombra(p/ sobrancelha), s=sombra, S=médio, 8=luz
//   metal: k=contorno/escuro, m=médio
//   gold: g=sombre, y=médio, G=luz
const idle = [
//  0  .......1111111111.......   topo do chapéu (contorno)
//  1  .......1555555551.......   coroa (luz)
//  2  .......1444774441.......   faixa (médio + realce)
//  3  ......11133yy33111......   aba + distintivo dourado
  ".......1111111111.......",
  ".......1555555551.......",
  ".......1444774441.......",
  "......11133yy33111......",
//  4  .......1SSSSSSSS1.......   testa (pele média)
//  5  .......1SSHHSSSS1.......   sobrancelhas (pele escura)
//  6  .......1SSSSkS81s.......   olhos (metal escuro) + luz
//  7  .......1HSSSSSSs1.......   bochecha (sombra à esquerda)
//  8  .......1SSSSSSH81.......   queixo
//  9  .......1SSSSSSS81.......   pescoço topo
  ".......1SSSSSSSS1.......",
  ".......1SSHHSSSS1.......",
  ".......1SSSSkS81s.......",
  ".......1HSSSSSSs1.......",
  ".......1SSSSSSH81.......",
  ".......1SSSSSSS81.......",
// 10  ........1SSSS81.........   queixo/pescoço
// 11  .........1sSS81.........   pescoço (sombra)
  "........1SSSS81.........",
  ".........1sSS81.........",
// ===== TORSO (linhas 12-27) =====
// 12  ......111444y44111......   gola + colarinho
  "......111444y44111......",
// 13  ombros: luz à esquerda, médio ao centro
  "......155444455444......",
// 14  peito superior: distintivo dourado à esquerda + médio
  "......1gy444455444......",
// 15  peito: dithering luz→médio
  "......145444455444......",
// 16  braços + dithering
  ".....31324445544444.....",
// 17  torso médio: dithering médio→sombra
  ".....31324445544444.....",
// 18  botões dourados (linha central)
  ".....3132y445544444.....",
// 19  torso: dithering
  ".....31324445544444.....",
// 20  botões + sombra
  ".....3132y445544444.....",
// 21  torso inferior: sombra
  ".....31324445544444.....",
// 22  dithering sombra
  ".....3132y445544444.....",
// 23  cintura
  ".....31324445544444.....",
// 24  mãos (pele) + torso
  ".....S1324445544444.....",
// 25  mãos + cintura sombra
  ".....S1333333351SS4.....",
// 26  cinto (metal escuro) + fivela dourada
  ".....31kkkkkkykk444.....",
// 27  base do cinto (sombra profunda)
  "......1222222231........",
// ===== PERNAS (linhas 28-41) =====
// Pernas: perna esquerda '3' (sombra), perna direita '4' (médio), com dithering
  ".......333...444........",
  ".......333...444........",
  ".......333...444........",
  ".......333...444........",
  ".......333...444........",
  ".......333...444........",
  ".......333...444........",
  ".......333...444........",
  ".......333...444........",
  ".......333...444........",
  ".......333...444........",
  ".......333...444........",
  ".......333...444........",
  ".......333...444........",
// ===== BOTAS (linhas 42-43) =====
  ".......mkkkk.mkkkk......",
  ".......kkkkk.kkkkk......",
];

// ============ VALIDAÇÃO ============
console.log('=== VALIDAÇÃO DA MATRIZ MELHORADA ===');
console.log('Total de linhas:', idle.length, '(esperado 44)');

let errors = 0;
idle.forEach((row, i) => {
  if (row.length !== 24) { console.log(`  ERRO linha ${i}: ${row.length} chars`); errors++; }
  [...row].forEach(ch => {
    if (ch !== '.' && !CPAL[ch]) { console.log(`  ERRO linha ${i}: char inválido '${ch}'`); errors++; }
  });
});
console.log('Erros de validação:', errors);

// Estatísticas de uso
const count = {};
idle.forEach(r => [...r].forEach(ch => { if (ch !== '.') count[ch] = (count[ch]||0)+1; }));
console.log('\n=== USO DE CORES (melhorado) ===');
Object.entries(count).sort((a,b)=>b[1]-a[1]).forEach(([ch,n]) => console.log(`  '${ch}': ${n}`));

// Compara com a atual
console.log('\n=== MATRIZ MELHORADA ===');
console.log('    012345678901234567890123');
idle.forEach((r, i) => console.log(String(i).padStart(2) + ': ' + r));

// Salva para o preview
require('fs').writeFileSync('/tmp/idle-improved.json', JSON.stringify(idle));
console.log('\nSalvo em /tmp/idle-improved.json');