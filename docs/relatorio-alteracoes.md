# Relatório de alterações — Keystone Kapers 16-bit (v1.0-16bit)

Data: 2026-12-12 · Branch: `feat/16bit-evolution` · Base: `d67f701` (protótipo original) → `v1.0-16bit`
Escopo: 23 commits (`git log --oneline d67f701..HEAD`), suíte Playwright 43/43 verde, `kk.html` single-file zero-dependências, UI pt-BR.

## 1. Visão geral

O protótipo original (`d67f701`) era um jogo funcional porém cru: paredes verdes uniformes, sprites genéricos,
regras inconsistentes com a SPEC (ladrão só subia, elevador selecionável pelo jogador, fuga automática por timeout,
textos com regras velhas). A evolução 16-bit reconstruiu o jogo em 8 fases (0–7) contra a SPEC de autoridade
(`SPEC_Keystone_Kapers_16bit.md`), preservando as restrições globais: **arquivo único `kk.html`, zero dependências
de runtime, UI em pt-BR, 43/43 testes verdes ao final de cada tarefa**.

Resumo do que mudou em relação ao protótipo:

- **Regras centrais** (Fase 1): `CONFIG` central (tempo 50 s/tentativa, −9 s por colisão comum, +9 s por item com teto
  50 s, 4 vidas, vida extra a cada 10.000 pts, invulnerabilidade 0,75 s), matriz de colisões com `applyHit`,
  `resolveAttempt` com evento terminal único por tick, itens com orçamento por tentativa e geração segura.
- **Movimento** (Fase 2): fonte única de geometria `stairs` (4 conexões por fase, paridade L/R alternada por fase),
  regra do telhado `ROOF_RETURNABLE` (cobertura é compromisso real), minimapa sincronizado de 5 faixas.
- **Elevador** (Fase 3): máquina de estados autônoma (percurso 0→1→2→3→2→1→0, inversão só nos extremos), embarque
  físico por fase de porta, prioridade de controles contextuais, pausa integral.
- **IA** (Fase 4): ladrão com máquina de 8 estados + percepção frontal 200/traseira 100 + grafo de rota
  (escadas/elevador/heliporto); helicóptero com máquina de 6 estados e resgate por encontro físico (chegar ao
  telhado não custa mais vida — bug central do protótipo corrigido).
- **Dificuldade** (Fase 5): contrato comum de obstáculos (carrinho/bola/rádio/biplano) com física unificada e
  independente de framerate; curva de dificuldade `phaseProfile` com introdução gradual (bolas→rádios→carrinhos→
  biplanos→bolas altas) e validador de superabilidade.
- **Arte** (Fase 6): paleta MAT coerente, resolução 640×480 (decisão baseada em evidência), cache offscreen do
  fundo estático, sprites 16-bit de personagens (24×44 policial / 24×22 ladrão agachado, 6 quadros de corrida,
  poses de salto/subida/queda/agachado/impacto/captura, espelhamento pela direção real), cenário por andar
  (vestuário/eletrônicos/brinquedos/joalheria) + cobertura com céu/skyline/mureta/heliporto, sprites de
  elevador/escadas/obstáculos/itens/helicóptero, HUD 16-bit com feedback local (floaters) e ordem de camadas.
- **Entrega** (Fase 7): tela inicial 16-bit com instruções corretas (verificadas contra o código), regressão
  completa T01–T24 da SPEC §13 (T23 = zero requisições externas offline; T24 = sem acúmulo de entidades),
  playtest real (seção 5) e este relatório.

## 2. Alterações por fase (commits `d67f701..HEAD`)

| Fase | Commits | Conteúdo |
|---|---|---|
| 0 — Harness | `0ed0e7e`, `6e11828` | Harness Playwright (`tests/kk.spec.js`, helpers, config); RNG semeado, `stepSim` determinístico, hooks `window.KK.test` (reset/seed/freeze/step/setKey/setLevel/state/probes) |
| 1 — Regras | `d3026c5`, `dbea3cb`, `76a7edc`, `753f481` | `CONFIG` central + `phaseProfile` + `addScore`/`applyTimeDelta`; matriz de colisões + `applyHit` + invulnerabilidade; `resolveAttempt` com evento terminal único + transições; itens com orçamento por tentativa, geração segura, coleta única |
| 2 — Movimento | `7e4e826`, `d4175af`, `fb4a78e` | Fonte única de geometria `stairs` (descida sempre via conexão f−1→f, exigência §5); regra do telhado `ROOF_RETURNABLE` + validação de movimento vertical; minimapa sincronizado (5 faixas, 4 diagonais, cabine contínua, marcadores interpolados, legenda pt-BR) |
| 3 — Elevador | `191b13f`, `e39a850` | Elevador autônomo (máquina de estados, percurso 0→1→2→3→2→1→0, T11/T12/T21); embarque físico por fase de porta + prioridade de controles + pausa integral |
| 4 — IA | `b890ce8`, `3476be0` | IA do ladrão: máquina de 8 estados + percepção + grafo de rota (T13/T14); helicóptero: máquina de estados do resgate + T15/T16/T17 (chegada ao telhado não custa vida; captura antes do embarque pontua+avança; embarque concluído = exatamente −1 vida) |
| 5 — Dificuldade | `437c375`, `8a34152` | Contrato comum de obstáculos + geometria/física unificadas (T18/T19); curva de dificuldade `phaseProfile` + validador de superabilidade (T20) |
| 6 — Arte | `2564e87`, `f71b27e`, `f97f275`, `78a3df1`, `ace89b5` | Paleta MAT + cache offscreen + 640×480; sprites de personagens; cenário por andar + cobertura; sprites de objetos; HUD 16-bit + feedback local + ordem de camadas |
| 7 — Entrega | `25a5189`, `55c6f9e`, `1b16029`, *(esta tarefa)* | Tela inicial 16-bit com instruções corretas; regressão completa T01–T24; minors da revisão; playtest + relatório + tag `v1.0-16bit` |

## 3. Parâmetros de tuning

Valores vigentes em `CONFIG` / `phaseProfile` (kk.html):

| Parâmetro | Valor | Observação |
|---|---|---|
| `TIME_MAX` | 50 s | Fixo por tentativa, mesmo na fase 30 (T20) |
| `LIVES_MAX` | 4 | Vida extra a cada 10.000 pts (`LIFE_EVERY`) |
| Colisão comum | −9 s | `applyHit`; invulnerabilidade 0,75 s |
| Item | +9 s | Teto 50 s; orçamento 4/tentativa, máx 2 simultâneos |
| Policial (fora) | 180 u/s | Preservado mais rápido que o ladrão |
| Ladrão | `clamp(102+(L−1)*8, 102, 170)` | L1=102 · L8=158 · L9=166 · L10+=170 (SPEC §10: "valores a calibrar") |
| Carrinho | `clamp(75+(L−3)*6, 75, 135)`, 0 em L<3 | Introdução gradual §10 |
| Biplano | `clamp(65+(L−4)*6, 65, 130)`, 0 em L<4 | Agachar passa (altura do sprite 48–52) |
| Bolas altas | L<5=0 · L5=0,25 · L6+ `clamp(0.50+(L−6)*0.05, 0.50, 0.60)` | Tabela §10 aproximada (minors na seção 6) |
| Contagens | carts `L<3?0:min(8,2+⌊L/3⌋)` · balls `min(6,2+⌊L/4⌋)` · radios `L<2?0:min(6,1+⌊L/3⌋)` · planes `L<4?0:min(4,⌊(L−2)/2⌋)` | Teto fase 17+: 8/6/6/4 conforme §10 |
| Helicóptero | APPROACH 1,5 s · BOARDING 0,8 s · DEPARTING 0,8 s | DEPARTING congela relógio; READY sem timeout |
| Elevador | `ELEV_SPEED=100` | Autônomo; só pisos 0–3, nunca cobertura |
| Captura | mesmo piso + ambos `mode='walk'` + \|dx\|<16 + \|dy\|<20 | Ladrão a bordo do elevador é incapturável (minor, seção 6) |
| Pontuação captura | 100×s (L1–8) · 200×s (L9–16) · 300×s (L17+) | s = segundos restantes |
| Resolução | 640×480 | Decisão P5 baseada em evidência (spec §11.1 permite escolher a mais limpa) |

## 4. Comparação visual antes/depois

Capturas em `docs/screenshots/` (640×480, Playwright, mesmo viewport):

| Antes (protótipo `d67f701`) | Depois (atual) |
|---|---|
| `before-title.png` — tela com regras velhas (+5s/+3s, 2000 pts × tempo) | `after-title.png` — tela 16-bit MAT com regras corretas (50 s, −9 s, +9 s teto 50, 4 vidas, 100/200/300×s) |
| `before-floor0.png` — parede verde uniforme, prateleiras genéricas, sem identidade por andar | `after-floor0.png` — identidade por andar (letreiros VESTUÁRIO/ELETRÔNICOS/BRINQUEDOS/JOALHERIA), vitrines com vidro, cabine de elevador com portas, HUD 16-bit (FASE, score dourado, barra de tempo, vidas), legenda do minimapa, indicador "2º andar" |
| — | `after-floor3.png` — andar 3 (joalheria) com paleta própria, evidenciando o `FLOOR_THEME` por andar |

Diferenças estruturais visíveis: o protótipo não tinha minimapa funcional com legenda, nem HUD segmentado, nem
espiral de feedback local, nem cenário por andar, nem helicóptero com estados; o policial/ladrão eram retângulos
genéricos e não havia espelhamento pela direção real.

## 5. Playtest real (níveis 1, 8, 9, 16, 17, 30)

Método: bot de "jogador hábil" simples e determinístico (alinha piso com o ladrão via escadas, persegue
horizontalmente, salta obstáculos baixos e agacha sob os altos), seeds 42/7/123, 260 s de simulação por partida
(4 vidas × 50 s), dirigindo `kk.html` via hooks `window.KK.test` com `freeze(true)` + `step(1/60)`.

| Nível | Vencível pelo bot? | Detalhe |
|---|---|---|
| 1 | **Sim** — 3/3 seeds | Primeira captura 24,1 s em todos os seeds; bot perde 3 vidas e chega a game over (esperado: bot não é humano) |
| 8 | Não — 0/3 seeds | Ladrão sempre alcança o telhado e escapa pelo helicóptero; game over por tempo |
| 9 | Não — 0/3 seeds | Idem |
| 16 | Não — 0/3 seeds | Idem |
| 17 | Não — 0/3 seeds | Idem |
| 30 | Não — 0/3 seeds | Idem |

Verificações estruturais do playtest: paridade de escadas correta (ímpares L/R/L/R(roof), pares R/L/R/L(roof),
SPEC §2); contagens de obstáculos por nível batem exatamente com `phaseProfile` (L8: 4/4/3/3; L9: 5/4/4/3;
L16/17: 7/6/6/4; L30: 8/6/6/4); zero erros de página.

### Finding — vencibilidade dos níveis 8/9/16/17/30 (SPEC §10)

A SPEC §10 exige que os níveis 8, 9, 16, 17 e 30 sejam "vencíveis por jogador hábil sem depender de coleta
aleatória". O bot de perseguição simples **não vence** esses níveis. Diagnóstico em três etapas:

1. **Obstáculos não são o gargalo.** Com `clearObstaclesProbe` (campo limpo) o resultado é idêntico: 0 capturas em
   L8/9/16/17/30. O ladrão sempre alcança o telhado e escapa pelo helicóptero com 4 vidas preservadas — é uma
   questão de dinâmica de perseguição pura, não de densidade de obstáculos.
2. **A causa raiz é a curva de velocidade do ladrão.** Varredura de `THIEF_SPEED0/MAX` (seed 42, obstáculos limpos):
   capturas em 102/115/130 u/s; **nenhuma** captura em 145/158/166/170 u/s — limiar nítido entre ~130 e ~145.
   Os níveis problemáticos usam 158 (L8), 166 (L9) e 170 (L10+), todos acima do limiar: o ladrão é
   geometricamente inalcançável em perseguição frontal direta (policial 180 u/s só vence com ajuda de portas/
   elevador/escadas que o bot simples não explora como um humano exploraria).
3. **Decisão.** A tarefa 7.3 instrui a não enfraquecer as regras do jogo para passar no playtest, e a SPEC §10
   marca a progressão 102→165–170 como "valores a calibrar". Não é possível provar que um humano não vence esses
   níveis (o bot é um piso inferior de habilidade), logo **não se alterou a dificuldade**. O finding fica
   registrado: recomenda-se (a) calibração da curva do ladrão (ou da geometria de perseguição) com partidas
   humanas reais nos níveis 8/9/16/17/30, e (b) verificação humana de vencibilidade antes de declarar v1.0 estável
   para esses níveis. O T20 continua verde (afirma teto ≤170 + `superable===true` na seed 30), sem enfraquecimento.
4. **Desfecho do playtest humano (decisão do usuário).** Foi tentativa de playtest humano de L8+ via console do
   Chrome (`window.KK.test.setLevel(8)` — hooks expostos incondicionalmente em kk.html:2549/2555), mas o acesso
   console não funcionou no ambiente do usuário. O usuário optou por **documentar e seguir** com a entrega: a
   vencibilidade de L8/9/16/17/30 por jogada hábil (encurralamento T13/T14) permanece **não verificada** — fica
   registrada como questão de calibração pendente, sem bloquear a tag `v1.0-16bit`. A curva de velocidade segue a
   SPEC §10 literal (102→170); qualquer calibração futura é decisão de design, não correção de bug.

Achado menor correlato: `superableProbe` é dependente de seed (false em algumas combinações nível/seed, ex. L16 em
todas as seeds de playtest; true na seed 30 usada pelo T20). O validador de superabilidade mede janela de salto da
onda real, não alcançabilidade do ladrão — coerente com §9.5, mas vale notar.

## 6. Problemas conhecidos e minors adiados (resumo honesto)

Do ledger de decisões (`.superpowers/sdd/2026-12-10-keystone-kapers-16bit/progress.md`), agrupados:

- **Gameplay:** ladrão a bordo do elevador é incapturável (gate de captura exige `mode='walk'`; spec §6 silente);
  estado `EVADE` da IA praticamente inalcançável em gameplay real (thresholds de "encurralado" nunca disparam);
  latch `elevAuth` nunca é revogado (desvio literal de §7.2.3 "não autorização permanente", julgado aceitável e
  limitado); saída do elevador conservadora (só desembarca onde o policial não está).
- **Curva de dificuldade:** bandas intermediárias desviam da tabela §10 (carrinho 135 em L13–16 vs banda 120–130;
  ladrão 166–170 em L9–12 vs 160) — âncoras vinculantes mantidas; reconciliação estrita fica para um futuro pass de
  calibração. T20 tem lacuna de vacuidade para planes/balls/radios (guarda só `nCarts>0`).
- **Arte/perf:** hitbox do biplano 52 px vs sprite 48 px (2 px/lado desfavorável ao jogador, documentado); dither do
  céu recalculado por frame; custo per-frame das escadas (~300 fillRect×4) não medido; sem benchmark de FPS/memória
  para o claim §11.6; `endGame()` deixa a geometria de escadas do nível anterior atrás do overlay; 4 CSS vars
  syncadas sem uso; cor do scanline hardcoded; stacking de floaters "+1 VIDA" sobreposto; floater "+1 VIDA" apagado
  no caminho de captura (narrow); comentários stale em dois pontos (header "CACHÊ OFFSCREEN", `draw()`).
- **Testes:** T13 não limita flip count; reachability de EVADE/WAIT_ELEVATOR/RUN_TO_HELI/BOARD_HELI sem teste
  permanente; T15/T2.2 com asserções acopladas à paridade atual.

Nenhum item acima quebra a suíte (43/43) nem viola restrição global; são refinamentos de design/perf registrados
para iteração futura.

## 7. Entrega

- Suíte: **43/43** testes Playwright verdes (`npx playwright test`).
- `kk.html`: single-file, zero dependências de runtime; UI pt-BR.
- Tag de entrega: `v1.0-16bit` sobre o commit desta tarefa.
- Branch `feat/16bit-evolution` não foi mergeada nem empurrada (escopo da tarefa).