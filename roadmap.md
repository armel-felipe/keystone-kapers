# Roadmap — Keystone Kapers 16-bit

Plano de trabalho pós-entrega. Registra as melhorias propostas após o fechamento da **v1.0-16bit**.
O ledger detalhado de minors deferred (mapa de recuperação) fica em
`.superpowers/sdd/2026-12-10-keystone-kapers-16bit/progress.md` (gitignored).

## Baseline (estado entregue)

- **v1.0-16bit** entregue: tag `v1.0-16bit` → `eb9e02c`; 23/23 tarefas do plano; suíte Playwright 43/43 verde.
- **v1.1-gamepad** (2026-12-13): gamepad físico (Gamepad API) + tuning do elevador (+40% tempo de travessia, +20% porta aberta); suíte Playwright 51/51 verde (inclui fixes pós-playtest: saída ↓ e D-pad hat).
- **v1.2-calo** (2026-12-14): calibração de gamepad genérica (overlay guiado, persistência por `gamepad.id`); suíte Playwright 54/54 verde (TGP9–TGP12; TGP11/TGP12 = fixes da review whole-branch).
- **v1.2.1** (2026-12-14): versionamento (CHANGELOG.md + convenção semver/tags anotadas) + versão visível na tela título (TGP13) + doc dedicada `docs/habilitacao-gamepad.md`; suíte 55/55 verde.
- **v1.3.0** (2026-12-17): overhaul de regras — tempo 60 s, policial inicia no canto oposto à escada rolante, percepção frontal do ladrão 400, biplano patrulha (revisão do dono: não persegue), bolas avançam ao policial; suíte 57/57 verde.
- **v1.4.0** (2026-12-17): overhaul completo da camada de arte estilo 32-bit (referência Metal Slug) — MAT 7 tons/família (sombreamento luz/meio/sombra + dithering), sprites policial/ladrão redesenhados (run×8, contorno, anatomia), fundos enriquecidos (vitrines/neon/luzes) + parallax 1 camada, props casados com hitbox, UI/HUD/minimapa migrados para MAT (T2.3f atualizado); branding 16-bit mantido; suíte 57/57 verde.
- **v1.4.2** (2026-12-20): IA do ladrão — percepção frontal 3200 (conceito de "de frente"), modos META↔FUGA com toggle por surpresa de frente, encurralamento só sem escada E sem elevador (regra do dono), fix da oscilação f0↔f1 (elevador autorizado quando geometricamente encrecado), fix da escada rolante (descida espelhada/28 px); suíte 58/58 verde.
- **v1.5.0** (2026-12-28): policial redesenhado e aprovado no gauntlet `policial-sheet-03` — 22×44 em pixel art cor livre (`OPAL`, 36 cores em rampas), idle/run ×6, quadril e rosto de perfil 3/4; sem mudança de regras/hitboxes; suíte 58/58 verde.
- **v1.5.1** (2026-12-28): policial fiel à imagem de referência anexada — matrizes extraídas/limpas da referência, `OPAL` 33 cores, largura 20–33 px por pose (agachado 19×22 = hitbox), 4 vistas + idle/andar/correr/agachar/interagir ×6; prévia de aprovação em `docs/preview-policial-referencia.html`; sem mudança de regras/hitboxes; suíte 58/58 verde.
- **v1.6.0** (2026-12-29): ladrão fiel à imagem de referência anexada — matrizes extraídas/limpas da referência, `TPAL` 32 cores, largura 20–39 px por pose (agachado 22 = hitbox), 4 vistas + idle/andar/correr/agachar/interagir ×6; prévia de aprovação em `docs/preview-ladrao-referencia.html`; sem mudança de regras/hitboxes; suíte 58/58 verde.
- **v1.6.1** (2026-12-29): mortes aparentes por biplano corrigidas — `↓` agacha quando não inicia descida (era posicional, bloqueava colunas de subida); aviso "BIPLANO — AGACHE (↓)!" 1× por aproximação a 240 u; ajuda diz que pular não salva; testes T04c/T04d; sem mudança de física/hitboxes/regras; suíte 60/60 verde (§7).
- **v1.7.0** (2026-12-29): registro de recordes no fim do jogo — tabela top-15 permanente (`localStorage['kk-hs']`, chave sem versão do jogo), overlay de nome no game over quando o score classifica (D1), nome 10 chars `A-Z0-9_-@` uppercase com acentos descartados (D2), teclado virtual de 42 teclas operável por gamepad (cursor/auto-repetição, A/B/Start — D4), mouse/toque e teclado físico, GRAVAR desabilitado com 0 chars / PULAR-Esc fecham sem gravar (D3), tabela no game over com entrada nova destacada (D5), sem vazamento de controles com o overlay aberto (simulação congelada); testes THS1–THS7; sem mudança de física/hitboxes/regras; suíte 68/68 verde (§8).
- **v1.7.1** (2026-12-29): graça pós-emergência de escada/elevador (~0,35 s via `invulnT`, `CONFIG.EMERG_GRACE`, `Math.max` não encurta invulnerabilidades maiores) — elimina a morte aparente M3 (colisão real no tick de chegada); graça invisível, só nos dois pontos de emergência; teste T04e; sem mudança de física/hitboxes/regras; suíte 69/69 verde (§7).
- **v1.7.2** (2026-12-30): motivo da morte/captura agora visível — `resolveAttempt` mostrava o motivo e chamava `startLevel()` no mesmo tick, e a intro da fase (`showMsg('FASE N — ESCADA …')`) o sobrescrevia antes do repaint (a "morte estranha" percebida pelo dono); motivo exibido **depois** do `startLevel()`; diagnóstico por telemetria do dono: a morte da fase 6 era `time` (rádio −9 s zerou o relógio), não biplano entre andares — a penalidade de −9 s é regra e permanece; testes de regressão; sem mudança de física/hitboxes/regras; suíte 71/71 verde (§7).
- `kk.html` single-file, zero dependências de runtime, UI pt-BR, arte 16-bit procedural (Canvas 2D).
- Revisão whole-branch (482b594..HEAD, v1.7.1 M3): ✅ entregável, zero Critical/Important.

---

## 1. Implementar joystick — ✅ FEITO (v1.1, 2026-12-13) — gamepad físico

**Entregue:** gamepad físico via Gamepad API (`navigator.getGamepads()`), mapeamento padrão dos navegadores
(Xbox/PlayStation/Switch Pro): D-pad/analógico esquerdo (deadzone 0.25) → correr/subir/agachar · **A/Cross** (btn 0)
→ saltar · **Start/Options** (btn 9) → pausa; A ou Start na tela título iniciam o jogo (mesma rotina `startGame()` do
Enter). Merge com teclado é **OR** (nunca clobber — os dois se somam). Polling no loop principal; mapeamento como
função pura testável (`gamepadMap`, exposta em `KK.test`). Testes novos: **TGP1–TGP8** (suíte agora 51/51).
Escopo de toque/mobile ficou fora (decisão do dono: só gamepad físico). Commits: `e6def71` (mapeamento puro),
`388d36b` (integração + testes), `38b2740` (hint pt-BR na tela título). Fixes pós-playtest: `5f00a08`
(saída ↓ do elevador usava `keys[]` cru — agora input mergeado, TGP7) e `9aabdcf` (D-pad de controle
genérico/D-Input vem como eixos hat índice 4+ — fallback conservador, TGP8).

**Ponto de integração (mapeado):**

- O input atual é um mapa `keys` (`keys['ArrowUp']` etc.), lido pelo loop em `kk.html:622`.
- Já existe seam de teste `KK.test.setKey(k,v)` (`kk.html:2559`) — o joystick deve alimentar o
  **mesmo** modelo de input, para que o loop, a lógica e os testes existentes não mudem.
- Abordagem limpa: uma camada de abstração de input (joystick → escreve no `keys`/vetor de input),
  mantendo o teclado como fonte alternativa coexistente.

**Decisões (resolvidas na conversa com o dono):**

- **Toque (mobile):** joystick virtual na tela (overlay DOM ou desenho no canvas). Requer ativar
  pointer-events (hoje os overlays têm `pointer-events:none`, `kk.html:28`), preventDefault de
  scroll/zoom, e layout responsivo sobre o buffer 640×480.
- **Gamepad:** polling de `navigator.getGamepads()` mapeado para o mesmo input; teclado continua funcionando.
- **Testabilidade:** expor seam (ex.: `KK.test.setVirtualInput(...)` ou reaproveitar `setKey`) para os
  testes T01–T24 dirigirem o joystick deterministicamente.

**Restrições a manter:** single-file, zero dependências (joystick procedural, sem assets), UI pt-BR, suíte 43/43 verde.

**Atualização (2026-12-14):** o fallback de D-pad via eixos hat (TGP8) foi **revertido** (`eb2db04`) — assumia
eixos ±1 e leu o eixo hat de controle D-Input com repouso > 0.5 → agachar travado. O D-pad de controles fora do
padrão agora é resolvido pela **calibração guiada** (item 5), não por heurística de eixo.

---

## 5. Calibração de gamepad (mapeamento genérico) — ✅ FEITO (v1.2-calo, 2026-12-14)

**Entregue:** calibração guiada embutida no jogo — **qualquer controle conectado** vira jogável após uma
sequência de ~10 s. Diagnóstico que motivou (sondagem `tests/gp-probe.js`): o Chrome expõe o controle do dono
(8BitDo Ultimate 2C Wireless, dongle 2.4G) **fora do padrão** — `mapping:""`, 15 botões, 10 eixos, D-pad como
"hat" no eixo 9 com repouso 3.29 (fora de [-1,1]). Hardcodar esse layout consertaria só este controle; o pedido
do dono foi mapear **qualquer joystick antes do jogo**.

**Como funciona:**

- **Gatilho automático:** tela título + controle com `id` não-vazio + sem mapa salvo → overlay abre (jogo congela).
  Tecla **C** recalibra a qualquer momento; **Esc** fecha sem salvar (fica só o baseline).
- **Fases:** `← → ↑ ↓ A Start` — cada fase registra as fontes reais (eixos com |Δ|>0.05 do repouso + botões
  pressionados); uma ação pode ter várias fontes (empurrar o analógico durante uma fase também vira fonte).
- **Persistência:** `localStorage['kk-gpmap:'+gamepad.id]` = `{v:1,map,ts}` — calibra uma vez por controle,
  vale entre sessões; controle diferente = id diferente = calibra de novo. Storage corrompido → fallback
  gracioso para o baseline (TGP10 act 3).
- **Uso:** `gamepadMap(gp, cal)` = baseline padrão (botões 12–15 + eixos 0/1) **OR** fontes calibradas
  (eixo: `|valor−calibrado|<0.3`; botão: pressionado). Controles padrão (`mapping:"standard"`) funcionam sem
  calibrar nada. O repouso 3.29 do 8BitDo fica longe dos valores calibrados — nunca dispara falso (TGP9).

**Testes:** TGP9 (fontes calibradas OR baseline; repouso do hat não dispara), TGP10 (fluxo completo: fases
dirigidas pelo stub → salva por id → runtime usa o mapa; Esc pula; storage corrompido não quebra), TGP11 (fonte
analógica rastreia a deflexão extrema — review I-1) e TGP12 (gatilho automático + semântica uma-vez-por-página —
review I-2). Suíte 54/54.
Commits: `aa2d593` (gamepadMap+TGP9), `1a33133` (overlay+persistência+TGP10). Design:
`docs/superpowers/specs/2026-12-14-gamepad-calibration-design.md` · plano:
`docs/superpowers/plans/2026-12-14-gamepad-calibration.md`.

**Pendente:** playtest humano do dono (confirmar D-pad funcionando + agachar destravado no controle real).

---

## 2. Dinâmica do elevador — ✅ FEITO (v1.1, 2026-12-13) — +40% tempo, +20% porta aberta

**Entregue:** `ELEV_SPEED` 100 → **71.4** u/s (tempo de subida/descida ×1.4) e `ELEV_HOLD` 0.65 → **0.78** s
(porta aberta ×1.2) em `kk.html:52`. `ELEV_OPEN`/`ELEV_CLOSE` inalterados. Suíte 49/49 verde — T12/T21/T2.3e
afirmam fase/posição (não velocidade) e seguiram verdes sem ajuste. Commit: `b86383e`.

**O que é:** o elevador está "muito rápido". Aumentar o tempo de subida e descida em 40% — deixá-lo 40% mais lento.

**Estado atual:** `CONFIG.ELEV_SPEED = 100` u/s (`kk.html:52`); a cabine move por `elev.y -= elev.dir * CONFIG.ELEV_SPEED * dt` (`kk.html:603`). Timing de porta: `ELEV_OPEN=0.15`, `ELEV_HOLD=0.65`, `ELEV_CLOSE=0.15` (`kk.html:52`).

**Mudança pedida:** aumentar o tempo de travessia em 40% → tempo ×1.4 → velocidade = 100 / 1.4 ≈ **71.4 u/s**. (Interpretação: "aumentar o tempo em 40%" = subida/descida 1,4× mais lenta. Confirmar a interpretação exata no momento da implementação.)

**Ponto único de mudança:** `ELEV_SPEED` (100 → ~71.4). O elevador é 100% autônomo (ruling T3.1: inverte direção só nos extremos 0 e 3), então a mudança afeta só o *pacing*, não a lógica de direção/embarque.

**Impactos a verificar na implementação:**
- **Gameplay:** elevador mais lento muda o ritmo da perseguição (policial e ladrão o usam) — é a intenção do pedido.
- **Testes:** T12 (paradas nos 4 pisos), T21 (pausa congela cabine) e T2.3e (posição contínua da cabine) afirmam *comportamento/fase/posição* do elevador, não o valor de velocidade — os loops de teste têm margem de sobra, então provavelmente seguem verdes; confirmar ao implementar.
- **Spec:** SPEC §6 descreve o elevador; se a velocidade 100 u/s estiver ancorada na spec, atualizar (é tuning, decisão do dono).

**Implementado em v1.1** (pedido do dono; interpretação confirmada: +40% no tempo de travessia, +20% na porta aberta).

---

## 3. Calibrar curva do ladrão + verificar vencibilidade L8/9/16/17/30 — FINDING ABERTO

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

## 4. Polish pass dos minors deferred — ~40 itens cosméticos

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

## 6. Score persistente — ✅ ABSORVIDO pela §8 (v1.7.0, 2026-12-29)

**O que era:** high score entre sessões via `localStorage` (pedido do dono, 2026-12-16).
Concretizado e implementado como **§8 — Registro de recordes no fim do jogo** (v1.7.0): chave
`kk-hs`, tabela top-15 permanente e registro de nome com teclado virtual no game over.

---

## Como registrar novo trabalho

- Cada item acima vira uma tarefa com critério de aceite mensurável ao ser iniciado.
- Minors novos descobertos durante o trabalho entram no ledger (`.superpowers/.../progress.md`) como
  `minor (deferred)` ou são resolvidos imediatamente, conforme a severidade.

## 7. Prevenir mortes aparentes por biplano — ✅ CONCLUÍDA (v1.6.1; M3 resolvido na v1.7.1, 2026-12-29)

**Problema observado:** o policial perde vida com tempo restante e sem uma colisão reconhecível. Bola,
carrinho e rádio só aplicam −9 s; com tempo útil restante, as mortes vêm do biplano ou da fuga explícita
do helicóptero. A investigação reproduziu colisões fatais do biplano quando `↓` está segurado em zonas
de escada nas quais o código bloqueia o agachamento embora `↓` não inicie uma descida. Também confirmou
que pular não oferece uma janela prática de escape.

**Escopo aprovado:** corrigir a disponibilidade do agachamento e deixar a regra do biplano explícita;
não alterar física do pulo, hitboxes, dano/penalidade dos obstáculos comuns, timer, IA ou regras de
captura/fuga. Sem período de graça novo em escada/elevador.

**Plano e critérios de aceite:**
1. `↓` só deixa de agachar quando inicia uma descida válida naquele piso/coluna; nos demais casos,
   inclusive piso 0, coluna de partida e telhado bloqueado, agacha normalmente.
2. Testes de regressão cobrem zona morta piso 0 + biplano, coluna de partida, descida legítima na
   coluna de chegada e bloqueio de descida do telhado.
3. Ao entrar na proximidade de um biplano do mesmo piso, exibir uma vez por aproximação
   “BIPLANO — AGACHE (↓)!”; atualizar a ajuda para dizer que pular não desvia do biplano.
4. Rodar a suíte Playwright completa e atualizar changelog/spec/documentação. Versionamento previsto:
   `v1.6.1`.

**Evidência inicial:** varredura automatizada no nível 6 reproduziu o bloqueio de `↓` em colunas de
escada e mortes por biplano; controle fora dessas zonas agacha e sobrevive. Testes de bola, carrinho e
rádio com 60 s mantiveram 4 vidas e aplicaram −9 s. Resultado a preservar e formalizar nos testes da
suíte antes da alteração de produção.

**Resultado (executado em `fix/plane-death-clarity`):**
- **R1:** `updatePlayer` reserva `↓` apenas quando inicia descida real (`downConn(floor)` acessível +
  `player.floor>0 && !roofLock`), substituindo a checagem posicional `onStairsZone`. Colunas de partida
  e piso 0 voltam a agachar; descidas legítimas (coluna de chegada) e `roofLock` intactos.
  Teste **T04c** (RED→GREEN: antes, vida 4→3 na zona morta do piso 0; depois, agacha e sobrevive).
- **R2:** aviso **"BIPLANO — AGACHE (↓)!"** 1× por aproximação (raio 240 u, rearma >320 u, limpado por
  tentativa via `clearObstacles`) em `updateObstacles`; ajuda da tela título e README dizem que
  **pular não salva** (janela segura ≈ 0,17 s < perigo ≈ 0,20 s — impossível em qualquer fase).
  Teste **T04d** (RED→GREEN: aviso dispara 1× no mesmo piso, nunca em outro piso; ajuda atualizada).
- Suíte completa **60/60** verde; `KK_VERSION='v1.6.1'`; CHANGELOG/SPEC §2/§9.4/README atualizados.
- **Resolvido (v1.7.1, 2026-12-29):** grace pós-emergência de escada/elevador (~0,35 s, `CONFIG.EMERG_GRACE`
  reusando `invulnT` via `Math.max`) para o caso M3 (colisão real no tick de chegada) — aprovado pelo dono
  (2026-12-29) e implementado. Teste **T04e** (RED→GREEN); design em
  `docs/superpowers/specs/2026-12-29-m3-emerg-grace-design.md`. Suíte 69/69.
- **Resolvido (v1.7.2, 2026-12-30):** "morte estranha" relatada pelo dono — o motivo da morte/captura era
  engolido pela intro da fase (`resolveAttempt` mostrava o motivo e o `startLevel()` subsequente o
  sobrescrevia no mesmo tick). Motivo agora exibido **depois** do `startLevel()`. Diagnóstico por telemetria
  do dono: a morte da fase 6 era `time` (colisão com rádio, −9 s zerou o relógio), **não** biplano entre
  andares (refutado); a penalidade de −9 s é regra do jogo e permanece. Testes de regressão; suíte 71/71.

## 8. Registro de recordes no fim do jogo — ✅ CONCLUÍDA (v1.7.0, 2026-12-29)

**Pedido do dono (2026-12-29):** registrar a pontuação no final do jogo, com tabela das 15 melhores.

**Especificação (decisão do dono):**
- No fim do jogo (game over), oportunidade de registrar o score com nome.
- O score é **permanente**: não muda com relação à versão do jogo — persistência (localStorage) com chave
  **independente de versão**; a tabela não é resetada nem reescrita entre atualizações do jogo.
- Nome: **10 caracteres** — letras, números, `_`, `-` e `@` permitidos, **tudo em caixa alta**, com um
  **botão GRAVAR**.
- Tabela: **15 maiores scores** com **nome, fase e pontuação**.
- **(D4)** O gamepad também registra: **teclado virtual** na tela para percorrer e selecionar os caracteres
  (mouse/toque por clique também funcionam; teclado físico continua valendo).

**Ancoragem no código atual (investigação 2026-12-29):**
- `endGame()` (kk.html ~linha 367) reaproveita a tela `#title` ("JOGO ENCERRADO") e **reseta `score`/`level`
  no final** — o registro precisa capturar `finalScore`/`finalLevel` ANTES do reset.
- Precedente de overlay: `#calo` (calibração de gamepad) com flag `caloOpen`, máquina de fases em
  `pollGamepad`, congelamento da simulação (`!caloOpen` em `loop`) e Esc para fechar — o overlay de recorde
  segue o mesmo padrão (flag `recOpen`), suspendendo teclas globais (R/Enter/Esc/C/P) e bordas de gamepad
  (Start/A) enquanto aberto.
- Precedente de localStorage: `kk-gpmap:`+id com `{v:1,…}` e try/catch (storage corrompido → fallback
  gracioso). Chave dos recordes: `kk-hs` — **sem versão na chave** e sem reescrita de valores entre versões
  (permanência pedido pelo dono).

**Plano e critérios de aceite:**
1. **Storage:** `kk-hs` = array JSON de `{n: nome, f: fase, s: score}`, máx. **15** entradas, ordenado por
   score **descendente** (empate: registro anterior primeiro — ordem estável de inserção). Load/save com
   try/catch; JSON corrompido ou entrada inválida → tabela vazia sem crash (mesmo padrão de `loadCalo`).
2. **Fluxo game over:** `endGame` captura score/fase ANTES do reset; se o score entra no **top 15** (tabela
   não cheia, ou score maior que o 15º lugar), abre o overlay de nome; caso contrário, segue direto para a
   tela de game over com a tabela.
3. **Overlay de nome (teclado virtual):** display de 10 slots + teclado virtual em grade (HTML, padrão
   `#calo`/`#title`): linhas QWERTY + linha numérica + linha de especiais (`_` `-` `@` `⌫` `PULAR`
   `GRAVAR`). Clique/toque seleciona; **gamepad** navega por máquina de fases (`recTick` em
   `pollGamepad`, mesmo padrão de `caloTick`): D-pad/analógico move o cursor (segurado = auto-repetição),
   **A** seleciona a tecla, **B** = `⌫`, **Start** = PULAR (dica na tela). Teclado físico também funciona
   com o overlay aberto: caracteres são apêndices (auto-uppercase), Backspace = `⌫`, Enter = GRAVAR
   (se válido), Esc = PULAR. **GRAVAR desabilitado** com 0 caracteres válidos (D3); PULAR/Esc fecham sem
   gravar (a tabela é mostrada de qualquer forma).
4. **Tabela:** exibida na tela de game over — top 15 com posição, nome, fase e pontuação; entrada nova
   destacada. Tela título com botão "RECORDES" = decisão posterior (D5).
5. **Sem vazamento de controles:** com o overlay aberto, R/Enter/Esc/C/P (teclado) e Start/A (gamepad) não
   reiniciam, não iniciam jogo, não abrem calibração e não encerram o jogo.
6. **Testes (TDD, RED→GREEN):** lógica da tabela (ordenação/corte em 15/empates), sanitização do nome
   (charset/caixa alta/máx. 10 — sem acentos: `JOÃO` → `JOO`), persistência (reload da página + chave sem
   versão + storage corrompido), fluxo no game over (classificou → overlay; não classificou → sem overlay;
   sem vazamento de teclas/gamepad), captura antes do reset, teclado virtual (clique seleciona caractere,
   `⌫` apaga, GRAVAR desabilitado vazio, PULAR fecha sem gravar) e gamepad (stub no padrão TGP: cursor
   move com D-pad, A seleciona, B = `⌫`, Start = PULAR). Sonda `KK.test.highScoresProbe`
   (listar/limpar/gravar) + `KK.test.recState()` no padrão das sondas atuais.
7. Suíte Playwright completa verde com os novos testes; CHANGELOG + SPEC (nova seção) + README atualizados;
   versão **`v1.7.0`** (MINOR — nova funcionalidade, convenção do CHANGELOG). **Sem mudança de física,
   hitboxes ou regras de jogo** — recurso puramente meta (tela de game over + storage).

**Decisões confirmadas (dono, 2026-12-29):**
- **D1 — Quando pedir o nome:** ✅ proposta aceita — só quando o score classifica no **top 15**
  (convenção arcade); senão, game over direto com a tabela.
- **D2 — Letras acentuadas:** ✅ **sem acentos** — charset estrito `A-Z0-9_-@`, acentos são **descartados**
  (não normalizados): "JOÃO" → "JOO".
- **D3 — Nome vazio:** ✅ conforme proposta — GRAVAR desabilitado até ≥1 caractere válido; Esc/PULAR =
  pular sem gravar.
- **D4 — Gamepad:** ✅ **gamepad também registra**, com **teclado virtual** na tela para percorrer os
  dados (cursor navegável por D-pad/analógico + A seleciona; mouse/toque por clique; teclado físico
  mantido). Escopo: item 3 do plano.
- **D5 — Onde a tabela aparece:** ✅ v1 só na tela de **game over**. Registro do dono para iteração
  futura (verbatim): *"depois pode ter uma tela entre alternando entre a inicial e antes do inicio"* —
  ideia de tela que alterna/cicla entre a tela inicial e a anterior ao início (estilo attract); a
  especificar quando essa iteração chegar, **não bloqueia a v1.7.0**.

**Resultado (2026-12-29):** implementado conforme o plano acima. Storage `kk-hs` (`{v:1,list}`, máx.
15, score descendente com empates na ordem de inserção), sanitização do nome (charset estrito,
uppercase, máx. 10, acentos descartados), captura score/fase **antes** do reset no `endGame`,
classificou → overlay `#rec` / senão → tabela direta, display de 10 slots + teclado virtual de 42
teclas navegável por gamepad (`recTick` em `pollGamepad`: D-pad move cursor com auto-repetição,
A seleciona, B = `⌫` — baseline btn 1, Start = PULAR), tabela no game over com entrada nova destacada
e **sem vazamento de controles** (teclado e gamepad suspensos com `recOpen`; simulação congelada).
Testes **THS1–THS7** (RED→GREEN; THS7 — bordas de ação seguradas na abertura do overlay — foi achado
da revisão final); suíte **68/68** verde; física/hitboxes/regras intactas. Pendência
futura registrada em D5 (verbatim acima): tela que alterna entre a inicial e a anterior ao início.
