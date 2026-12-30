# Changelog — Keystone Kapers 16-bit

Versionamento do projeto. Convenção (a partir de **v1.2.1**): **semver** `vMAJOR.MINOR.PATCH` +
**tag git anotada** em `main` a cada release. Formatos:
`MAJOR` = mudança de regras/escopo do jogo · `MINOR` = nova funcionalidade · `PATCH` = docs/cosmético/fix pontual.

Tags anteriores à convenção usam nomeação temática (`v1.0-16bit`, `v1.1-gamepad`, `v1.2-calo`) — mantidas
como estão (tags publicadas não são recriadas).

## [v1.7.2] — 2026-12-30

**Corrigido (morte "estranha" — motivo da morte/captura engolido pela intro da fase; física, hitboxes e regras intactas):**
- **Motivo do desfecho sempre visível:** `resolveAttempt` mostrava o motivo (TEMPO ESGOTADO / BIPLANO /
  LADRÃO FUGIU / LADRÃO PEGO) e chamava `startLevel()` no MESMO tick; `startLevel` termina com
  `showMsg('FASE N — ESCADA …')`, que **sobrescrevia o motivo antes do repaint** — o dono perdia uma vida
  (ou capturava o ladrão) sem nunca ver a causa ("morte estranha"). O motivo agora é mostrado **depois**
  do `startLevel()` (mesmo padrão do restart `'JOGO REINICIADO'`). No game over, o overlay `'JOGO ENCERRADO'`
  já é o feedback (`endGame` limpa a msg).
- **Diagnóstico (telemetria do dono, 2026-12-30):** a morte relatada (fase 6) era `time` — colisão com rádio
  (**−9 s**) zerou o relógio; a tese de biplano entre andares foi **refutada** (código + geometria + probe).
  A penalidade de −9 s é regra do jogo e permanece inalterada.
- Testes (RED→GREEN): motivo da morte (time/biplano) e da captura fica visível, não engolido pela intro da
  fase. Suíte **71/71** verde.

## [v1.7.1] — 2026-12-29

**Corrigido (morte aparente M3 — graça pós-emergência de escada/elevador; física, hitboxes e regras intactas):**
- **Graça pós-emergência (~0,35 s, `CONFIG.EMERG_GRACE`):** ao emergir de escada/elevador (os dois
  pontos onde `player.mode` volta a `'walk'`), o policial ganha invulnerabilidade reusando `invulnT`
  (`Math.max` — estende resto menor até 0,35, nunca encurta invulnerabilidade maior, ex. 0,75 s de hit).
  Elimina o caso **M3** (roadmap §7): colisão real no tick de chegada = morte aparente. Bloqueia hit de
  qualquer obstáculo, inclusive biplano letal (`applyHit` respeita `invulnT` antes do plano fatal);
  obstáculos comuns também ficam inertes durante a graça (efeito colateral do reuso — por design).
- **Invisível:** sem blink (`blinkT` intocado); a graça NÃO existe fora dos dois pontos de emergência
  (início de tentativa e caminhada normal não ganham graça).
- Teste **T04e** (RED→GREEN: biplano pré-posicionado no ponto de chegada da escada sobrevive; carrinho
  sobreposto durante a graça não penaliza; saída do elevador com biplano sobrevive; `max()` estende
  resto decaído e nunca encurta o maior). Suíte **69/69** verde.

## [v1.7.0] — 2026-12-29

**Adicionado (registro de recordes no fim do jogo — roadmap §8; física, hitboxes e regras intactas):**
- **Tabela top-15 permanente** (pedido do dono, 2026-12-29): no game over, se o score classifica no
  **top 15** (tabela não cheia, ou score estritamente maior que o 15º lugar — D1), abre o overlay de
  registro de nome; senão, vai direto à tela de game over com a tabela. Nome: **10 caracteres**,
  charset estrito `A-Z 0-9 _ - @`, **auto-uppercase** (acentos são **descartados**, não normalizados:
  "JOÃO" → "JOO" — D2). Tabela com posição, nome, fase e pontuação; entrada nova destacada.
- **Storage permanente:** chave `kk-hs` **sem versão do jogo** — a tabela não é resetada nem reescrita
  entre atualizações do jogo (valor `{v:1,list:[{n,f,s}]}`, máx. 15, score descendente com empates na
  ordem de inserção — sort estável; mesmo formato dos `kk-gpmap`). JSON corrompido ou entrada inválida
  → tabela vazia sem crash (mesmo padrão all-or-nothing de `loadCalo`).
- **Teclado virtual para gamepad (D4):** display de 10 slots + teclado em grade (linha numérica, QWERTY
  e `_ - @ ⌫ PULAR GRAVAR` — 42 teclas). **Gamepad** navega o cursor com D-pad/analógico (segurado =
  auto-repetição), **A** seleciona, **B** = `⌫`, **Start** = PULAR; **mouse/toque** por clique;
  **teclado físico** continua valendo (caracteres são apêndices, Backspace = `⌫`, Enter = GRAVAR,
  Esc = PULAR). **GRAVAR desabilitado** com 0 caracteres (D3); PULAR/Esc fecham sem gravar (a tabela é
  mostrada de qualquer forma).
- **Sem vazamento de controles (§8 item 5):** com o overlay aberto, R/Enter/Esc/C/P (teclado) e
  Start/A (gamepad) não reiniciam, não iniciam jogo, não abrem calibração e não encerram o jogo;
  a simulação congela (mesmo padrão do overlay `#calo`).
- Testes novos: **THS1** (storage: ordenação/corte em 15/empates estáveis, chave sem versão,
  persistência entre reloads, storage corrompido), **THS2** (sanitização do nome), **THS3/THS3b**
  (classificou → overlay; teclado virtual; GRAVAR salva + destaca; não classificou → tabela direta;
  PULAR fecha sem gravar), **THS4** (sem vazamento de teclado nem gamepad), **THS5** (captura
  score/fase antes do reset) e **THS6** (gamepad: cursor com D-pad, A/B/Start, gravação via GRAVAR).
  Suíte **68/68** verde (THS7: A segurado no gameover não digita ao abrir o overlay — bordas de ação sincronizadas em `openRec`; achado da revisão final). Detalhes e decisões (D1–D5) em `roadmap.md` §8.

## [v1.6.1] — 2026-12-29

**Corrigido (mortes aparentes por biplano — agachamento funcional + comunicação; física, hitboxes e regras intactas):**
- **R1 — `↓` agacha quando não inicia descida:** a supressão do agachar em zonas de escada era posicional
  (`onStairsZone`: qualquer coluna de escada do andar, inclusive a que só sobe). Segurar `↓` nas colunas
  de partida (nível 6: piso 0@1840, piso 1@80, piso 2@1840, piso 3@80) jamais agachava — e o biplano
  patrulha a mesma faixa, matando "do nada" com tempo útil restante. Agora `↓` só é reservado quando
  inicia uma descida real (`downConn` acessível + `!roofLock`), espelhando o ramo de descida; piso 0,
  colunas de subida e telhado bloqueado agacham normalmente. Alinha o código à regra da SPEC §2
  ("ações contextuais têm prioridade apenas quando a conexão está realmente acessível").
- **R2 — comunicação do biplano:** aviso na tela **"BIPLANO — AGACHE (↓)!"** 1× por aproximação quando um
  biplano do mesmo piso entra a 240 u do policial em walk (rearma ao se afastar além de 320 u; limpado a
  cada tentativa). Ajuda (tela título) e README passam a dizer que **pular não salva** do biplano —
  medição da investigação: janela segura acima da faixa ≈ 0,17 s < janela de perigo ≈ 0,20 s,
  matematicamente impossível em qualquer fase.
- Testes novos: **T04c** (↓ agacha nas zonas mortas + sobrevive ao biplano; descidas válidas e telhado
  preservados) e **T04d** (aviso 1× por aproximação, só mesmo piso; ajuda menciona "pular não salva").
  Sem mudança de física do pulo, hitboxes, penalidades, timer, IA ou regras de captura/fuga.
  Suíte **60/60** verde. Detalhes e evidências em `roadmap.md` §7.

## [v1.6.0] — 2026-12-29

**Alterado (arte — ladrão agora fiel à imagem de referência anexada; hitboxes e regras intactas):**
- `SPR.thief` e `TPAL` substituídos pelas matrizes extraídas/limpas da própria referência
  (`docs/references/ladrao-referencia.png`) via pipeline determinístico
  `.opencode/skills/gerar-sprites-referencia/scripts/sprite_pipeline.py` (layout manual → extract →
  validate → prévia → import). Paleta `TPAL` de **32 cores**; cinzas médios restritos a rosto/botas;
  sem artefatos cinzas no torso.
- Silhueta e proporções fiéis: boné com ponta caída, camisa listrada, saco, calça escura e
  botas vermelhas/brancas. Largura por quadro acompanha a pose (idle 21–22×44, andar 22–27×44,
  correr 30–39×42, agachar 23–28×33–44, interagir 23–36×35–44, vistas 20–23×44); agachamento
  profundo reduzido para **22 px** (= hitbox agachado). `idle`/`run` seguem ×6 com loop em
  `drawChar` (`artT*4 %6` e `animT*6 %6`); `travel` de `walk[2]`, `board` de `interact[3]`.
- Prévia de aprovação em `docs/preview-ladrao-referencia.html` (autocontida) + screenshot
  `docs/screenshots/ladrao-referencia-preview.png`; artefatos reprodutíveis
  `docs/references/ladrao-referencia-layout.json` e `docs/references/ladrao-referencia-sprites.json`.
  Screenshot em jogo: `docs/screenshots/kk-v1.6.0-ladrao-referencia.png`.
- Sem mudança de regras, hitboxes, física, IA ou outros sprites. Suíte **58/58** verde.

## [v1.5.1] — 2026-12-28

**Corrigido (arte — policial agora fiel à imagem de referência anexada; hitboxes e regras intactas):**
- `SPR.officer` e `OPAL` substituídos pelas matrizes extraídas/limpas da própria referência
  (`docs/references/policial-16bit-referencia-v2.png` + quadro 1 da corrida da imagem anexada, que na v2
  está coberto pelo rótulo "Captura de Tela"). Paleta `OPAL` reduzida a **33 cores** por material; cinzas
  restritos a viseira/olho/botas; sem artefatos cinzas no torso.
- Silhueta e proporções fiéis: corpo largo, cabeça grande, boné com emblema e viseira, rosto 3/4,
  ombreiras/botões/fivela dourados, mãos de pele e botas cheias. Largura por quadro acompanha a pose
  (idle 20×44, andar 21–25×43, corrida 29–33×40, vistas 21–22×44); agachado profundo reduzido para
  **19×22** (= hitbox agachado 22). Alturas e pés ancorados preservados; `idle`/`run` seguem ×6.
- Prévia de aprovação em `docs/preview-policial-referencia.html` (autocontida) + screenshot
  `docs/screenshots/policial-referencia-preview.png`; gerador `tests/build-policial-referencia-preview.py`,
  importador `tests/import-officer-referencia.js`; design em
  `docs/superpowers/specs/2026-12-28-policial-referencia-fiel-design.md`. Screenshot em jogo:
  `docs/screenshots/kk-v1.5.1-policial-referencia.png`.
- Sem mudança de regras, hitboxes, física, IA ou outros sprites. Suíte **58/58** verde.

## [v1.5.0] — 2026-12-28

**Alterado (arte — policial redesenhado e aprovado no gauntlet `policial-sheet-03`, tamanho de hitbox mantido):**
- Policial em **22×44** (agachado 22×22), pixel art em **cor livre** (36 cores em rampas por material,
  sem teto de paleta) via nova paleta `OPAL` (char→hex); ladrão segue no `CPAL`. Rosto de perfil 3/4,
  quadril contínuo/afunilado, joelho articulado, mãos de 3 px; repartição cabeça 11 / torso 12 /
  quadril 4 / pernas 15 / botas 2.
- Poses: `idle` ×6 (loop via `artT`), `run` ×6 (`animT % 6`), `walk` ×6 (reservado), `crouch` (22 px),
  `jump`/`fall`/`climb`/`capture`/`impact` derivados dos quadros aprovados, `front`/`back` de referência.
  Sem mudança de regras, hitboxes, IA ou outros sprites.
- Importador reproduzível em `tests/import-officer-22.js` (extrai o `SHEET` do preview aprovado e
  converte hex→`OPAL`); design em `docs/superpowers/specs/2026-12-28-policial-16bit-humanizado-design.md`.
- Suíte 58/58 verde; screenshot em `docs/screenshots/kk-v1.5.0-policial-22x44.png`.

## [v1.4.3] — 2026-12-26

**Alterado (arte — personagens procedurais redesenhados, tamanho original mantido):**
- Policial e ladrão em **24×44** (agachado 24×22), perfil lateral real (rosto, braços separados com mãos,
  ombreiras/botões/cinto no policial; máscara, camisa listrada, barra e tênis no ladrão); corrida ×8 com
  quadros distintos e poses idle/jump/fall/crouch/climb/capture/impact (policial) e idle/travel/board (ladrão).
- `CPAL` expandido para os **7 tons** de cada rampa do `MAT`; saco de mercadorias do ladrão **integrado à
  matriz** (atrás no idle/corrida, ombro na escada, chão no elevador) — removido o retângulo desenhado à
  parte em `drawChar` com `performance.now()`. Sem mudança de regras, hitboxes, IA ou outros sprites.
- Preview de aprovação em `docs/preview-personagens-24x44.{html,png}` (standalone, fora do `kk.html`).
- Suíte 58/58 verde.

## [v1.4.2] — 2026-12-20

**Alterado (IA do ladrão — pedidos do dono via playtest; inclui o fix da escada rolante, playtestado como
v1.4.1 e não publicado separadamente):**
- **Percepção frontal: 400 → 3200 u** (`AI_FRONT_PERCEPT`): excede a largura do mundo (1920) ⇒ a percepção
  frontal vira **conceito** de "de frente" (mesmo piso, `dx·dir>0`), não distância.
- **Modos de estratégia META↔FUGA** (`thief.modo`): cada surpresa de frente (policial À FRENTE, mesmo piso)
  **alterna o modo** — META sobe ao telhado/helicóptero; FUGA desce aos pisos inferiores. O modo define a
  direção preferencial; sem conexão preferencial no piso, cai na outra (o ladrão **nunca desiste tendo
  escada** — regra do dono).
- **Encurralamento (regra do dono):** WAIT só quando **não há escada NEM elevador** ("só pode ficar
  encurralado se não conseguir fugir nem pela escada nem pelo elevador"). Substitui a antiga regra de
  encurralamento na extremidade (EVADE no canto).
- **Fix da oscilação f0↔f1:** com o modo FUGA geometricamente esgotado no térreo (não há para onde descer),
  o ladrão assume META e **autoriza o elevador** — atravessa o térreo, embarca e viaja até piso ≥2, contornando
  o obstáculo. Desembarque não ocorre mais no próprio piso de embarque (`elevBoardFloor`). Probes: ladrão alcança
  f3/f4 e escapa; sem loop rápido (maxFlips=1).
- **Escada rolante (v1.4.1):** embarque da descida não salta mais 28 px (anchor no extremo correto da diagonal
  desenhada); x da rampa segue a diagonal desenhada para ladrão e policial (descida estava espelhada — x sempre
  crescente).
- **SPEC §7.1/§7.2** atualizadas (percepção conceitual, modos, encurralamento).
- Testes: **T2.2g** novo (descida da escada rolante refaz a subida — deslocamento líquido oposto); **T13b**
  reescrito (percepção frontal 3200 = conceito); **T14** reescrito (documenta o novo comportamento: encrecado
  no térreo ⇒ elevador); T2.3d parte 2 (policial em outro piso ⇒ trânsito vertical de verdade pela escada).
  Suíte 57 → **58**.

## [v1.4.0] — 2026-12-17

**Alterado (overhaul completo da camada de arte estilo 32-bit — plano 2026-12-16-32bit-art, 7 tarefas;
referência principal de detalhe/cores: Metal Slug):**
- **MAT: 8 famílias × 7 tons** ordenados sombra→realce (0 = sombra/contorno com matiz frio desviado, 3 = tom
  ÂNCORA, 6 = realce quente) — sombreamento luz/meio/sombra + dithering; fallbacks CSS `:root` sincronizados.
- **Sprites policial e ladrão redesenhados:** contorno automático de silhueta, anatomia por estado (pose/idle/
  crouch/jump/fall/climb/capture/impact), **run ×8 frames** (módulo `%6`→`%8` em ambos); saco do ladrão
  re-indexado com volume luz/meio/sombra.
- **Fundos enriquecidos:** frisos/cintas nas paredes, cones de luz suspensos + poças no piso, neon de vitrines +
  etiquetas de preço; telhado com merlons, louvres/ventilador, grejas e luzes de perímetro do heliporto.
- **Parallax 1 camada** (fator 0.5): skyline distante/lua/estrelas movidas para canvas offscreen `parCan`,
  recortado à faixa de céu do telhado (construído 1×/fase, sem growth).
- **Props casados com a hitbox lógica:** biplano == 40×14 exato (arte antiga excedia a caixa); carrinho/rádio/
  bola dentro de `OB.*`; itens coerentes com a janela de coleta; sombreamento/contorno em todos os `draw*Art`.
- **UI/HUD/minimapa migrados para MAT** (11 hex avulsos → índices de rampa; papéis semânticos preservados);
  **T2.3f atualizado in place** (7 pins RGB lidos do jogo, validados nos dois sentidos); título compacto
  (cabe em 640×480 sem rolagem) + anel decorativo restaurado.
- Branding 16-bit mantido (título/docs): identidade 16-bit é decisão do dono — só o visual mudou para 32-bit-style.
- Pack de screenshots coerente: `after-floor0..4`/`after-roof` re-capturados no estado final (pós-props/UI);
  `after-title` com rodapé v1.4.0. Suíte **57/57**.

## [v1.3.0] — 2026-12-17

**Alterado (overhaul de regras — plano 2026-12-16-32bit-gameplay, 7 tarefas):**
- **Tempo por tentativa: 50 → 60 s** (`CONFIG.TIME_MAX`) — tela título, testes e SPEC §3.1/§4 alinhados.
- **Policial inicia no canto OPOSTO à escada rolante do piso 0** (derivação de geometria via `upConn(0)`/BX0/BX1:
  ímpar à direita, par à esquerda); ladrão segue no elevador central (andar 1).
- **Percepção frontal do ladrão: 200 → 400 u** (traseira 100 mantida) — vira o rumo de mais longe.
- **Biplano patrulha (revisão do dono 2026-12-17):** rota linear em todos os pisos, rebate nas extremidades do
  prédio (BX0+24/BX1-24) e retorna — NÃO persegue (a perseguição da T4 foi revertida após playtest: o avião
  "grudava" acima da cabeça do policial). Velocidade `clamp(185+(L-4)*6,185,240)` (>180 escalando com a
  dificuldade), hitbox 52→40, altitude PLANE_BASE=34 (em pé colide/letal; agachado passa por baixo).
- **Bolas de praia avançam em direção ao policial** no mesmo piso (zonas do carrinho: ativação 240 / compromisso
  160) — alta=agachar, baixa=saltar; arco e velocidade (70) inalterados.
- README "Regras" reflete as novas regras; SPEC §2/§3.1/§7.1/§9.3/§9.4/§10/§13 atualizadas.

**Adicionado**
- Testes **T04b** (início do policial — ambas as paridades) e **T13b** (percepção frontal 400, pin
  comportamental); T04 reescrito para patrulha; T19 cenário C (bolas perseguem). Suíte 55 → **57**.
- `roadmap.md` item 6: **Score persistente** (high score entre sessões via `localStorage`) — trabalho futuro
  (pedido do dono).

## [v1.2.1] — 2026-12-14

**Adicionado**
- **Versionamento visível no jogo:** rodapé da tela título exibe a versão (fonte única `KK_VERSION`,
  exposta em `KK.version`); teste TGP13 pinado.
- **Doc dedicada da habilitação do joystick:** `docs/habilitacao-gamepad.md` — como o navegador habilita o
  gamepad, mapeamento padrão vs. fora do padrão, calibração guiada, persistência e troubleshooting.
- Este CHANGELOG.

**Alterado**
- README: seção de gamepad ligada à doc dedicada; contagem de testes 54 → **55**.

## [v1.2-calo] — 2026-12-14

**Adicionado**
- **Calibração de gamepad genérica** (roadmap #5): qualquer controle conectado vira jogável após sequência
  guiada de ~10 s — overlay abre sozinho na tela título para controle novo (com `id`, sem mapa salvo);
  tecla `C` recalibra; `Esc` pula.
  - 6 fases (`← → ↑ ↓ A Start`); cada fase registra fontes reais (eixos com |Δ|>0.05 do repouso + botões);
    uma ação pode ter várias fontes; fonte analógica rastreia a **deflexão extrema** (fix I-1 da review).
  - Persistência `localStorage['kk-gpmap:'+gamepad.id]` = `{v:1,map,ts}` — uma vez por controle, vale entre
    sessões; storage corrompido degrada graciosamente para o baseline.
  - `gamepadMap(gp, cal)` = baseline padrão (botões 12–15 + eixos 0/1, deadzone 0.25) **OR** fontes
    calibradas (eixo: `|valor−calibrado|<0.3`; botão: pressionado). Controles padrão funcionam sem calibrar.
  - Gatilho automático "uma vez por página" (`caloAutoDone`) — Esc fecha sem reabrir.
- Testes **TGP9–TGP12** (suíte 50 → 54). `tests/gp-probe.js` mantido como ferramenta de diagnóstico.
- Fix pós-playtest herdado: agachar travado em controle genérico (revert do fallback de hat, `eb2db04`).

**Motivação (evidência):** sondagem mostrou que o Chrome expõe o controle do dono (8BitDo Ultimate 2C
Wireless, dongle 2.4G) fora do padrão — `mapping:""`, 15 botões, 10 eixos, D-pad como "hat" no eixo 9 com
repouso 3.29 (fora de [-1,1]). Hardcode de layout consertaria só este controle; calibração resolve para
qualquer controle.

## [v1.1-gamepad] — 2026-12-13

**Adicionado**
- **Gamepad físico** (roadmap #1): Gamepad API (`navigator.getGamepads()`), mapeamento padrão dos navegadores
  (Xbox/PS/Switch Pro): D-pad/analógico esquerdo (deadzone 0.25) → correr/subir/agachar · A/Cross (btn 0) →
  saltar · Start/Options (btn 9) → pausa. A/Start na tela título iniciam o jogo (mesma rotina do Enter).
  Merge com teclado é **OR** (nunca clobber). Mapeamento como função pura testável (`gamepadMap`).
- **Tuning do elevador** (roadmap #2): `ELEV_SPEED` 100 → 71.4 u/s (travessia ×1.4 mais lenta) e
  `ELEV_HOLD` 0.65 → 0.78 s (porta aberta ×1.2) — pedido do dono.
- Testes TGP1–TGP8 (suíte 43 → 51; TGP8 removido no revert `eb2db04`).

**Correções pós-playtest**
- `5f00a08`: saída ↓ do elevador usava `keys[]` cru em vez do input mergeado (TGP7).
- `eb2db04` (revert): fallback de D-pad via eixos hat assumia eixos ±1 e leu repouso >0.5 de controle
  D-Input → agachar travado. D-pad de controle fora do padrão passou a ser resolvido pela calibração (v1.2).

## [v1.0-16bit] — 2026-12-12

**Entregue**
- Jogo base completo conforme `SPEC_Keystone_Kapers_16bit.md`: 23/23 tarefas do plano; perseguição em
  shopping de 4 andares + cobertura; IA do ladrão (escadas/elevador/telhado/helicóptero); curva de
  dificuldade §10; 4 vidas, 50 s/tentativa, penalidades de tempo; arte 16-bit procedural (Canvas 2D),
  single-file zero dependências de runtime, UI pt-BR.
- Suíte Playwright 43/43 (T01–T24 mapeados à spec); determinismo por RNG semeado + relógio congelável.
- Tag `v1.0-16bit` → `eb9e02c`.