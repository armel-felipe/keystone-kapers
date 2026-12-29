# M3 — Graça pós-emergência de escada/elevador — Design (v1.7.1)

Data: 2026-12-29 · Escopo: `roadmap.md` §7, item "Pendente (não aprovado, documentado)" — M3.
Decisão do dono: **aprovado** ("pode implantar o m3?", 2026-12-29) + design aprovado na conversa.

## Intenção e porquê

Caso M3 (investigação §7): o policial termina uma escada (`rampT>=1`) ou desembarca do elevador e
volta a `mode='walk'` — no **mesmo tick** o `checkCollisions` já roda (ordem `stepSim`:
`updatePlayer` → `checkCollisions`). Se um biplano (ou obstáculo comum) está sobrepondo exatamente
aquele ponto, o hit aplica sem qualquer janela de reação — "morte aparente" mesmo com o jogador
atuando corretamente. A §7 já documentou a correção prevista: **graça pós-emergência de
~0,35 s reusando `invulnT`**.

## Goals

- ~0,35 s de invulnerabilidade ao começar a caminhar após emergir de escada ou elevador.
- Reusar o mecanismo `invulnT` existente (bloqueia TODO hit em `applyHit`, inclusive o biplano letal —
  o `return` de invulnerabilidade vem antes do check fatal).
- Teste de regressão dedicado (T04e) + suíte completa verde.

## Non-goals / anti-goals

- **Nenhuma** graça em outras situações (início de tentativa, caminhada normal, respawn, pausa).
- Sem mudança de física do pulo, hitboxes, dano/penalidade dos obstáculos, timer, IA ou regras de
  captura/fuga (escopo §7 preservado).
- Sem feedback visual da graça (`blinkT` é só de hit real — graça invisível, sem sinalização falsa
  de dano).
- Sem novo timer/mechanism paralelo.

## Constraints

- `kk.html` single-file, zero dependências de runtime, UI pt-BR.
- TDD obrigatório (RED→GREEN); suíte atual 68/68 deve permanecer verde (69/69 com T04e).
- Versão: **v1.7.1** (fix pontual da família "mortes aparentes"; dono aprovou no design).

## Approaches

1. **Reusar `invulnT` nos pontos de emergência (ESCOLHIDO).** Nos dois pontos onde `mode` volta a
   `walk` (fim de ramp; saída do elevador), `invulnT=Math.max(invulnT,CONFIG.EMERG_GRACE)` com
   `CONFIG.EMERG_GRACE=0.35`. Zero mechanism novo; `applyHit` já respeita `invulnT` para todo tipo
   de hit; a graça decai no decaimento existente (`stepSim`). É literalmente o que a §7 prescreveu
   ("reusaria `invulnT`").
2. **Timer de graça separado checado em `applyHit`.** Rejeitado: duplica o mechanism e cria segunda
   fonte de verdade de invulnerabilidade (dois decaimentos, dois resets, mais superficie de teste).
3. **Graça só contra biplano (skip de hit letal na emergência).** Rejeitado: a §7 descreve graça
   geral de escada/elevador; o mesmo caso de chegada abrupta vale para obstáculos comuns, e
   diferenciação por tipo adicionaria regra sem pedido.

## Decisões do builder (marcadas como minhas, corretíveis pelo dono)

- **`max()` em vez de atribuição direta:** preserva invulnerabilidades mais longas já ativas
  (0,75 s pós-colisão comum) em vez de encurtá-las para 0,35; estende restos menores até 0,35.
- **Obstáculos comuns também inertes durante a graça** (efeito colateral do reuso de `invulnT`) —
  coerente com "graça pós-emergência" geral.
- **`CONFIG.EMERG_GRACE=0.35`** (novo tunable junto de `INVULN:0.75`), valor ~0,35 s da §7.
- **Início de tentativa (`startLevel`) NÃO ganha graça** — obstáculos nascem longe do ponto de
  partida e a regra existente já é coberta por T01–T09.

## O que fica para o builder

- Geometria exata dos testes T04e (coluna/x de chegada da escada — fórmula da linha 1038:
  subida `xA→xB` com `xA=rampX+14·sg`, `xB=rampX−14·sg`, `sg=rampX<ELEV_X?1:-1`; padrões de
  escada: T04c; elevador: T21).
- Textos finais de CHANGELOG/SPEC/README/roadmap.