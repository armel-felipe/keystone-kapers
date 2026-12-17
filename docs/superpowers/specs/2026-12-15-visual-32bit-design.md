# Design — Evolução "era 32-bit" (overhaul de arte + mudanças de regras)

**Data:** 2026-12-15 (atualizado 2026-12-16) · **Tamanho:** project · **Status:** aguardando aprovação do dono

## Intent e porquê

- O dono pediu **"um visual de videogame 32B"** (2026-12-14/15): o jogo atual tem identidade declarada
  **16-bit** (tela título "PERSEGUIÇÃO 16-BIT", SPEC, README) e a arte reflete isso — paletas chapadas
  por família e sprites com regiões planas (ex.: o policial tem ~10 linhas idênticas de perna; cores
  chapadas sem sombreamento).
- A era 32-bit (PS1/Saturn/N64/arcade CPS-2/Neo Geo, ~1994-99) tem, em 2D: **muito mais cores na tela,
  sprites maiores/mas detalhados com sombreamento (luz/meio/sombra), mais frames de animação, cenários
  mais ricos** (vitrines, letreiros, luzes). É o auge visual do 2D — Metal Slug / Sega como referência
  principal; Sonic / Mega Man / Donkey Kong Country 3 (SNES) como auxiliares.
- O dono escolheu a abordagem **A: aprimorar o procedural** (tudo via código, mantendo single-file e
  zero dependências de runtime) e confirmou **escopo = pacote todo** (personagens + cenários + props +
  UI/minimap/tela título).
- **Atualização 2026-12-16:** o dono também confirmou **mudanças de regras/jogabilidade** (partida,
  percepção do ladrão, biplano, bolas, tempo) — ver Parte 2. essas mudanças contradizem a
  `SPEC_Keystone_Kapers_16bit.md` e quebram parte da suíte de testes; spec + suíte são atualizadas junto.

## O que existe hoje (recon 2026-12-15/16)

- **MAT** (kk.html:987): 8 famílias de material (navy, petrol, metal, ivory, wood, gold, skin, accent),
  cada uma uma rampa de 4–5 tons (índice 0 = sombra/contorno → último = realce). **Fonte única da paleta**:
  `syncMatVars()` espelha em CSS vars (tela título/overlay seguem junto).
- **CPAL** (chaves de 1 caractere dos sprites de personagem → rampas MAT) é a única paleta ativa de
  personagem. **PAL** (legado 16×16) é dead code: `drawSpr` só é chamado 2× (kk.html:2060, 2075), ambas
  com CPAL em scale 1; obstáculos são `fillRect` procedural, não matriz PAL. Todo o trabalho novo passa por MAT.
- **SPR**: matrizes de pixels como strings de texto (officer: idle/run×6/crouch/jump/fall/climb/capture/
  impact; thief: idle/run×6/travel/board). Policial ≈ 24×44 px de arte, desenhado por `drawSpr` em
  scale 1 (1 px de arte = 1 px de tela; altura == hitbox: pé 44 / agachado 22).
- **drawChar** seleciona a matriz por estado; **fundos** `drawFloorBG`/`drawRoofBG` e **props**
  `draw*Art` (roda, carrinho, bola, rádio, biplano, saco, joia, helicóptero, elevador, escadas) são
  procedurais (fillRect).
- Buffer 640×480, `image-rendering:pixelated`. T2.3f pin o minimapa **RGB-exato**.
- **Regras atuais relevantes (kk.html):** `TIME_MAX:50` (L71); início policial `x=ELEV_X, floor=0` e
  ladrão `x=ELEV_X, floor=1` (L960-965); percepção do ladrão `AI_FRONT_PERCEPT:200` / `AI_REAR_PERCEPT:100`
  (L77); biplano voo horizontal fixo `PLANE_BASE:34` **letal por contato** (`PLANE_FATAL`); bolas alta/baixa
  em arco senoidal fixo (`BALL_SPEED:70`, `HIGH_HC:45`/`LOW_HC:16`); carrinhos percorrem o corredor em
  direção ao policial (spec §9.2).

## Parte 1 — Arte: overhaul 32-bit (dono confirmou pacote todo)

- **Goal:** toda a camada de arte no patamar "era 32-bit": MAT expandido (rampas de sombreamento mais
  fundas), sprites de personagem redesenhados (sombreamento luz/meio/sombra, contorno, anatomia, mais
  frames), cenários e props mais ricos, UI/HUD/minimap/tela título coerentes com a nova paleta.
- **Non-goals:** polígonos 3D/PS1 (abordagem C, rejeitada); assets externos de imagem (abordagem B,
  rejeitada pelo dono); mudança da resolução do buffer (640×480 fica); regras/física/IA/controles *além
  das da Parte 2*; toque/mobile; novo motor de render.
- **Anti-goals:** não quebrar a suíte (55/55 hoje, com os ajustes da Parte 2); não perder single-file/
  zero-deps/pt-BR; não perder determinismo (sprites são dados estáticos — sem impacto); T2.3f é
  **atualizado** junto com a paleta, nunca removido; hitbox lógica (pé 44 / agachado 22) permanece — a
  arte acompanha a hitbox, não o inverso.

### Abordagens (dono escolheu A)

- **A. Aprimorar o procedural (ESCOLHIDA):** expandir MAT, redesenhar matrizes SPR, enriquecer fundos/
  props/UI. Tudo versionado e testável como está; o teto é o que `fillRect` desenha bem — alto, com
  esforço concentrado na arte (dados), não na engine.
- **B. Sprites de verdade (imagens base64 embutidas):** controle exato do visual (arte feita à mão/IA),
  mas incha o arquivo (~150 KB hoje), cria pipeline de arte fora do código e complica diff/review.
  Rejeitada pelo dono.
- **C. Polígonos 3D estilo PS1:** seria outro jogo (WebGL = dependência de runtime; ou 3D por software
  no Canvas = esforço enorme). Rejeitada.

## Parte 2 — Mudanças de regras/jogabilidade (dono confirmou 2026-12-16)

1. **Partida do policial:** começa **sempre no canto oposto à escada rolante** de cada fase (o lado da
   escada alterna por fase: ímpar E/D/E/D, par D/E/D/E). Hoje policial e ladrão começam ambos em
   `ELEV_X`. O **ladrão segue partindo do elevador** (em direção à saída/rota de fuga). Cria a perseguição
   inicial atravessando o nível.
2. **Percepção frontal do ladrão 200 → 400:** a distância de "estar de encontro" em que o ladrão vira o
   rumo da fuga. **A traseira (100) permanece.** (Dono confirmou: é a distância do caso frontal.)
3. **Biplano: menor, mais rápido (mais rápido que o policial), PATRULHA** — **revisão do dono
   2026-12-17:** o avião **NÃO persegue**; ele segue a **rota linear** (patrulha) até uma extremidade do
   prédio e **retorna/rebate**. A perseguição implementada na Task 4 gerou um bug observado pelo dono: o
   avião "grudava" acima da cabeça do policial (oscilava em torno do x dele) e levantar sempre colidia.
   **Agachar (↓) continua salvando** — altitude à altura da cabeça (`PLANE_BASE=34`: em pé colide/perde 1
   vida, agachado 22 passa por baixo; dono confirmou "a altitude está correta"). **Velocidade >180 u/s
   escalando com a dificuldade** (dono confirmou "Sim, mantém >180"; curva 185–240 da Task 4 permanece).
4. **Bolas de praia avançam em direção ao policial, como carrinhos** (dono confirmou). **Mantêm as
   variantes alta/baixa:** alta exige agachar, baixa exige saltar. Hoje o arco é senoidal fixo; passa a
   ter deslocamento horizontal em direção ao policial.
5. **Tempo por tentativa 50 → 60 s** (`TIME_MAX`): o dono justifica porque esta versão tem 1 andar a mais
   que o jogo original. Alerta ≤ 10 s e penalidade −9 s permanecem (só o teto sobe).
6. **Roadmap: score persistente** — anotar em `roadmap.md` como trabalho futuro (**não implementar agora**).

### Impacto em spec + testes (consequência direta da Parte 2)

- `SPEC_Keystone_Kapers_16bit.md` §2/§3.1/§7.1/§9.3/§9.4 carregam os valores antigos (50 s, início em
  `ELEV_X`, percepção 200, biplano fixo, bolas fixas). A spec é atualizada junto (é autoritativa).
- Testes que pinam os valores antigos precisam de ajuste: **T01/T03/T05/T06/T07** (afirmam 50 s e
  pontuação por segundos restantes), **T04** (biplano em pé/agachado), **T19** (bola alta vs baixa),
  e quaisquer testes de posição inicial/percepção do ladrão (T13/T14). O builder apontou que o pin de
  50 s (`setTime(50)`/`toBe(50)`) está espalhado por **~10 testes**, não só nos cinco listados — todos
  atualizados juntos ao deixar a suíte verde. A suíte deve terminar **verde** com os novos valores.

## O que o dono decidiu (na conversa)

1. Quer **visual de era 32-bit** (pedido original) e **pacote todo** (escopo confirmado 2026-12-16).
2. Abordagem **A** — aprimorar o procedural, mantendo single-file/zero-deps.
3. Mudanças de regras da Parte 2 (partida, percepção frontal 400, biplano persegue + agachar salva,
   bolas movem alta/baixa, tempo 60 s, score persistente no roadmap).
4. **Biplano = ameaça real** (mais rápido que o policial, >180 u/s) + **letalidade em pé mantida** (1 vida).
   (Builder check, 2026-12-16.)
5. **Branding: mantém o nome "16-bit"** — só o visual muda. (Builder check, 2026-12-16.)

## Decisões (builder check respondido — dono confirmou 2026-12-16)

1. **Velocidade do biplano = ameaça real:** o avião voa **mais rápido que o policial** (>180 u/s) e alcança
   um policial correndo. Como agachar não deixa mais lento, o policial fica forçado a agachar o tempo todo
   que o avião estiver no seu andar (zona de "sempre agachado"; a única fuga é trocar de andar). A curva de
   velocidade do avião (hoje 65–130 u/s, `phaseProfile`) sobe acima de 180 — valor exato é tuning. Mexe na
   curva de dificuldade da spec §10 e no T04.
2. **Biplano letal = mantém 1 vida:** contato em pé custa 1 vida (`PLANE_FATAL=true`, comportamento
   original). Agachar salva. Nenhuma mudança de regra aqui.
3. **Branding = mantém o nome:** docs/título continuam "16-bit"; só a arte muda para o clima 32-bit. Sem
   renomear arquivo da spec/README/CHANGELOG/título. (Decisão do dono — a identidade fica 16-bit mesmo com
   o visual 32-bit.)
4. **Biplano = PATRULHA, não perseguição (revisão do dono 2026-12-17):** após playtestar a perseguição da
   Task 4, o dono reportou um bug: o avião "persegue de forma muito responsiva" e fica **sempre posicionado
   acima da cabeça do policial** (oscila em torno do x dele — artefato de jitter previsto no review da
   Task 4), e se o policial levantar **sempre colide**. Decisão do dono: o avião **não persegue** — segue a
   **rota linear/patrulha** até uma extremidade do prédio e **retorna/rebate**. Velocidade **mantém >180**
   escalando com a dificuldade ("Sim, mantém >180"); **altitude PLANE_BASE=34 confirmada correta** ("A
   altitude está correta": em pé colide/letal, agachado passa por baixo). Implementado na Task 6 (revisão).
5. **Sprites 32-bit à la Metal Slug (lembrete do dono 2026-12-17):** o overhaul de arte (plano separado
   `2026-12-16-32bit-art.md`, fase 2) deve entregar sprites com **detalhe e cores similares a videogame
   32-bit — Metal Slug como referência principal** para detalhe dos sprites e cores.

## O que fica para o builder

- **MAT expandido:** proposta — 7 tons por família existente (sombra→realce com meio-tons p/ sombreamento)
  + famílias novas só se um elemento exigir (ex.: vidro das vitrines). `syncMatVars` continua a fonte
  única; CSS fallbacks atualizados à mão.
- **Matrizes de personagem:** redesenhar officer (idle, run×N, crouch, jump, fall, climb, capture,
  impact) e thief (idle, run×N, travel, board) com sombreamento por rampa; proposta: run 6 → **8 frames**.
  Altura permanece == hitbox (44/22); largura livre (sprites podem ser mais largos que hoje).
- **Fundos:** `drawFloorBG`/`drawRoofBG` mais ricos — vitrines com letreiros, luzes, detalhes de parede;
  parallax opcional (se entrar, é 1 camada com fator ~0.5 da câmera — decidir no plano).
- **Props:** `draw*Art` com sombreamento/contorno coerentes com a nova paleta.
- **UI/HUD/minimap/título:** coerência com a paleta nova; **T2.3f atualizado** (novos RGBs do minimapa);
  screenshots antes/depois em `docs/` (o projeto já tem essa prática).
- **Testes:** suíte de lógica permanece válida para as mudanças de arte (sprites são dados — nenhum
  teste de lógica lê cor, exceto T2.3f). As mudanças da **Parte 2** exigem atualizar os testes que pinam
  os valores antigos (lista em "Impacto em spec + testes"). Nenhum teste novo de "arte" (seriam
  frágeis); a evidência visual é screenshot + playtest do dono.

## Constraints

- `kk.html` single-file, zero dependências de runtime, UI pt-BR.
- MAT é fonte única da paleta (CSS vars sincronizadas em runtime).
- Hitbox lógica: pé=44, agachado=22 (T2.x pinam posições/alturas).
- Suíte atual: 55/55 — deve terminar verde (T2.3f atualizado, não removido; testes da Parte 2 ajustados
  para os novos valores, não removidos).
- Determinismo: sprites são dados estáticos; mudanças da Parte 2 tocam regras (não RNG/timing de render).
- Buffer 640×480 e proporções de jogabilidade/mundo permanecem (as mudanças da Parte 2 são de regras,
  não de layout físico).