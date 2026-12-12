# Roadmap — Keystone Kapers 16-bit

Plano de trabalho pós-entrega. Registra as melhorias propostas após o fechamento da **v1.0-16bit**.
O ledger detalhado de minors deferred (mapa de recuperação) fica em
`.superpowers/sdd/2026-12-10-keystone-kapers-16bit/progress.md` (gitignored).

## Baseline (estado entregue)

- **v1.0-16bit** entregue: tag `v1.0-16bit` → `eb9e02c`; 23/23 tarefas do plano; suíte Playwright 43/43 verde.
- `kk.html` single-file, zero dependências de runtime, UI pt-BR, arte 16-bit procedural (Canvas 2D).
- Revisão whole-branch (d67f701..HEAD): ✅ entregável, zero Critical/Important.

---

## 1. Implementar joystick — NOVO (pedido do dono do produto)

**Prioridade:** alta · **Escopo a decidir:** joystick de toque na tela (mobile) vs gamepad físico vs ambos.

**O que é:** adicionar controle por joystick ao jogo, hoje 100% teclado (setas + espaço).

**Ponto de integração (mapeado):**

- O input atual é um mapa `keys` (`keys['ArrowUp']` etc.), lido pelo loop em `kk.html:622`.
- Já existe seam de teste `KK.test.setKey(k,v)` (`kk.html:2559`) — o joystick deve alimentar o
  **mesmo** modelo de input, para que o loop, a lógica e os testes existentes não mudem.
- Abordagem limpa: uma camada de abstração de input (joystick → escreve no `keys`/vetor de input),
  mantendo o teclado como fonte alternativa coexistente.

**Decisões em aberto:**

- **Toque (mobile):** joystick virtual na tela (overlay DOM ou desenho no canvas). Requer ativar
  pointer-events (hoje os overlays têm `pointer-events:none`, `kk.html:28`), preventDefault de
  scroll/zoom, e layout responsivo sobre o buffer 640×480.
- **Gamepad:** polling de `navigator.getGamepads()` mapeado para o mesmo input; teclado continua funcionando.
- **Testabilidade:** expor seam (ex.: `KK.test.setVirtualInput(...)` ou reaproveitar `setKey`) para os
  testes T01–T24 dirigirem o joystick deterministicamente.

**Restrições a manter:** single-file, zero dependências (joystick procedural, sem assets), UI pt-BR, suíte 43/43 verde.

---

## 2. Calibrar curva do ladrão + verificar vencibilidade L8/9/16/17/30 — FINDING ABERTO

**Prioridade:** alta (requisito de vencibilidade da SPEC §10:214) · **Status:** não verificado.

**O finding:** os níveis 8, 9, 16, 17 e 30 **não são vencíveis por perseguição simples** (bot: 0 capturas).
Causa raiz: curva de velocidade §10 (L8=158, L9=166, L10+=170 u/s) acima do limiar de perseguição
(~130–145); fechamento de 10–22 u/s é pequeno demais para o mapa ~1700 u em 50 s. Obstáculos **não** são o
gargalo (campo limpo = mesmo resultado). A vencibilidade exige **encurralamento** (T13/T14).

**A tensão na SPEC:** §10:214 exige que esses níveis sejam "vencíveis por jogador hábil", mas a curva §10
(155–170) torna a perseguição impossível → vencibilidade só via encurralamento. §10 marca as velocidades
como "valores a calibrar".

**Ação proposta:**

1. Playtest humano real de L8/9/16/17/30 para confirmar que jogada hábil (encurralar via T13/T14, elevador,
   telhado) vence.
2. Se **vencível:** registrar e manter a curva §10 literal.
3. Se **não vencível:** calibrar a curva do ladrão (teto ~130 u/s) — isso desvia da SPEC §10 literal, então é
   decisão de design que exige atualizar a spec + ledger.

**Nota:** o playtest humano via console não foi executado (console indisponível no ambiente do usuário); decisão
do dono foi "documentar e seguir". Finding documentado em `docs/relatorio-alteracoes.md` §5 (ponto 4).

---

## 3. Polish pass dos minors deferred — ~40 itens cosméticos

**Prioridade:** média · **Status:** todos triados como adiados (não bloqueiam entrega). Lista completa e
autoritativa no ledger (`progress.md`).

Agrupados por tema:

| Tema | Exemplos | Observação |
|---|---|---|
| **Cores / MAT** | cores do minimap e partículas fora do MAT; CSS `#msg` `#ff0` | minimap pinado por T2.3f (RGB-exato) → sem risco de drift silencioso |
| **Cobertura de teste** | T20 vacuidade (planes/balls/radios); T13 flip count; reachability de EVADE; T22 isola terminalPending; T00a tautológico; T17 level inalterado | testes afirmam comportamento real; expansão de cobertura |
| **Pureza / DRY** | seams mortas (`KK.test.key`, `THIEF_STATES` não consumido no jogo); `reset()` duplica `resetGame()`; `SLOTS` referencia RAMPS; consumidores de `connectionBetween`; CSS vars mortas | YAGNI: podar ou consumir |
| **Cosmético / 1px** | triângulo do helicóptero transborda 1px; stacking de floaters "+1 VIDA"; gap 2px no saco; pose de captura inalcançável; indicador de andar 0–3 vs "1º–4º andar" | visual-only |
| **Perf** | custo per-frame das escadas (~300 fillRect×4) não medido; dither do céu por frame; sem benchmark FPS/memória | medir antes de otimizar |
| **Comentários stale** | header "CACHÊ OFFSCREEN"; comentário em `draw()` | cosmético |

---

## Como registrar novo trabalho

- Cada item acima vira uma tarefa com critério de aceite mensurável ao ser iniciado.
- Minors novos descobertos durante o trabalho entram no ledger (`.superpowers/.../progress.md`) como
  `minor (deferred)` ou são resolvidos imediatamente, conforme a severidade.