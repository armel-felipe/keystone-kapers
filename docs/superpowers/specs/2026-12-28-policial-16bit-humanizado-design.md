# Design — Policial 16-bit humanizado (run policial-sheet-03)

**Data:** 2026-12-28 · **Status:** aguardando aprovação · **Entrega:** preview independente; `kk.html` NÃO alterado até aprovação.

## Intenção

Reproduzir a referência `docs/references/policial-16bit-referencia-v2.png`
(herói 22×44 px, perfil 3/4) como pixel art com sombreamento rico por
pixel — sem teto de paleta. Corrigir o corpo: pernas não devem dominar o
quadro nem ficar separadas; o quadril deve existir como bloco anatômico.

## Por que o limite de 32 cores sai

- "16-bit" = geração/resolução/estilo pixel art, não paleta de 16 cores.
- A referência é renderizada em cor verdadeira (16,7 milhões); o painel
  "Paleta (32 cores)" é só uma amostra de famílias, não uma restrição.
- O teto de 32 foi herdado de `MAT/CPAL` do `kk.html` — decisão do
  executor anterior, errada para este artefato. O novo gerador usa hex
  RGB livre por pixel, organizado em rampas por material (uniforme,
  pele, cabelo, dourado, botas) com luz/sombra/meio-tons e dithering
  pontual, mas sem limite de cores distintas.

## Repartições e inventário (da nova referência)

- Grid **22 × 44 px** em pé, agachado **22 px**; pés ancorados.
- Cabeça+capim: 11 · Torso (ombros→cintura): 12 · **Quadril/pelve: 4**
  (bloco contínuo x4–x17, cinto acima, entreperna em V) · Pernas: 15 ·
  Botas: 2. Pernas próximas (vão 2–3 px no frontal), coxa grossa
  afinando para joelho/canela, bota projetada para a frente.
- Inventário: herói frontal/perfil grande; **Vistas (4 direções)**;
  **Idle (loop) 6**; **Andar 6**; **Correr 6**; **Agachar/Levantar 6**;
  **Interagir/Coletar 6** (inclina até o chão, item dourado na mão).
- Rosto de perfil 3/4: cabelo marrom lateral com mecha, olho, sobrancelha,
  nariz projetado, boca, orelha, pescoço; mãos de pele maiores (3–4 px)
  com dedos sugeridos; ombros arredondados, cintura levemente mais
  estreita que o peito, joelhos articulados nos passos.

## Abordagens consideradas

1. **Rebalancear em 22×44 com cor livre por pixel (escolhida).** Preserva
   hitbox/inventário do jogo; o detalhe vem do sombreamento, não de
   aumentar a grade.
2. Aumentar a grade para 32×52. Mais detalhe, mas quebra a hitbox de
   44 px e a escala de jogo — descartada.
3. Corrigir só o herói. Deixaria andar/correr/costas feios — descartada.

## Critérios do gauntlet (run policial-sheet-03, coverage_gate 0.99)

- `corpo_humano` (10): quadril presente, pernas ≤16 linhas e vão ≤3 px,
  cabeça/torso/joelhos articulados, sem silhueta de duas tábuas.
- `rosto_e_maos` (10): rosto de perfil legível (olho, nariz, boca,
  cabelo, orelha, pescoço), mãos ≥3 px de pele.
- `sombreamento_pixel_art` (10): múltiplos tons por material, luz em
  borda superior/esquerda, sombra inferior/direita; sem teto de cores
  (check: cores distintas > 32 e rampas usadas em torso/pernas).
- `completude_quadros` (10): inventário 4 vistas + 6/6/6/6/6 exato.
- `preview_aprovacao` (9): HTML autocontido, layout da nova referência,
  screenshot, `kk.html` intocado.

## Fora de escopo

Implantar em `kk.html`, mudar hitboxes/física, redesenhar o ladrão.
