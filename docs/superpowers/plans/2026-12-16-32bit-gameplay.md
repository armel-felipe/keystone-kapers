# 32-bit — Mudanças de Regras/Jogabilidade: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Aplicar as mudanças de regras confirmadas pelo dono (tempo 50→60 s, policial começa no canto oposto à escada rolante, percepção frontal do ladrão 200→400, biplano persegue + mais rápido que o policial + menor, bolas avançam como carrinhos) e anotar score persistente no roadmap — mantendo a suíte verde.

**Architecture:** Tunables centrais em `CONFIG` (kk.html) + funções de lógica (`startLevel`, `updatePlane`, `updateBall`, `phaseProfile`, `makeObstacle`). A suíte Playwright (`tests/kk.spec.js`) dirige o jogo pelos hooks `window.KK.test`; cada teste que pinava o valor antigo é atualizado na mesma task da regra (TDD). A spec autoritativa (`SPEC_Keystone_Kapers_16bit.md`) é atualizada seção a seção.

**Tech Stack:** HTML/CSS/JS single-file (`kk.html`), Playwright (`tests/kk.spec.js`).

**Spec:** `docs/superpowers/specs/2026-12-15-visual-32bit-design.md` (Parte 2)

## Global Constraints

- `kk.html` single-file, zero dependências de runtime, UI pt-BR.
- Suíte verde ao final: 55 hoje → contagem final por task (nenhum teste existente removido; testes com valor pinado são **atualizados**, não removidos).
- Determinismo: RNG semeado (mulberry32) + relógio congelável (T00a não pode quebrar).
- Hitbox lógica (pé=44/agachado=22) e proporções de mundo (buffer 640×480, BH=76) **permanecem** — mudanças são de regras, não de layout físico.
- Branding mantém o nome "16-bit" (decisão do dono): sem renomear spec/README/título.
- Velocidades sempre com `clamp` (nunca crescer sem teto — §9/§10).

## Review Focus

1. **~10 testes pinam 50 s** (`setTime(50)`/`toBe(50)`/tempo de reset): Todos atualizados juntos na Task 1; suíte verde ao final da task.
2. **Testes que afirmam x de reset/início do policial = 960 (`ELEV_X`)** — T04 confirmado (`expect(a.px).toBe(960)`); T03/T22/T2.3c a verificar: atualizados na Task 2 para o novo canto.
3. **T13/T14 (IA do ladrão)** com percepção frontal dobrada: o ladrão vira o rumo de mais longe; os testes ainda devem afirmar inversão/autorização de elevador.
4. **T04/T20 com biplano > 180 u/s:** curva de velocidade do avião sobe acima dos 180 do policial; T04 (em pé/agachado/letal) e T20 (teto de velocidade fase 30) atualizados.
5. **T19 com bola móvel:** alta ainda permite agachar, baixa exige salto — agora com deslocamento horizontal em direção ao policial.

## File Structure

- Modify: `kk.html` — `CONFIG` (L70-84: `TIME_MAX`, `AI_FRONT_PERCEPT`); `OB` (L381-391: `PLANE_BASE`/`PLANE_TH`, bola); `phaseProfile` (L202-213: curva do avião); `makeObstacle` (L397-409: tamanho do avião); `updatePlane` (L519-522: perseguição); `updateBall` (L513-517: avanço ao policial); `startLevel` (L951+: início do policial); texto de regras na tela título (L56).
- Modify: `tests/kk.spec.js` — testes com valor pinado (T01/T03/T04/T05/T06/T07/T13/T14/T19/T20/T22b + demais achados ao deixar verde).
- Modify: `SPEC_Keystone_Kapers_16bit.md` — §2 (início), §3.1 (tempo), §7.1 (percepção), §9.3 (bola), §9.4 (biplano), §10 (curva de velocidade).
- Modify: `roadmap.md` — item score persistente (futuro).
- Modify: `README.md` — seção "Regras" (60 s, biplano, bolas).

---

### Task 1: Tempo por tentativa 50 → 60 s

**Files:**
- Modify: `kk.html:71` (`CONFIG.TIME_MAX:50` → `60`), tela título `kk.html:56` ("50 s" → "60 s")
- Test: `tests/kk.spec.js` (todos os testes que pinam o tempo inicial/de reset)
- Modify: `SPEC_Keystone_Kapers_16bit.md` §3.1 (tabela: "Tempo inicial e teto por tentativa" 50 → 60)

**Interfaces:**
- Consumes: nada novo.
- Produces: `CONFIG.TIME_MAX=60`; cada tentativa inicia/reinicia com 60 s. Pontuação de captura usa segundos restantes (máx agora 60). Alerta ≤ 10 s e penalidade −9 s inalterados.

- [ ] **Step 1: Atualizar os testes que pinam o tempo de início/reset para 60**

Percorrer `tests/kk.spec.js` e atualizar toda asserção de tempo inicial/de reset de 50 para 60. Sabidos: **T01, T03** ("tentativa reinicia com 50s" → 60), **T05, T06** (teto de tempo do item: 47 s→satura em 60), **T07** (captura por faixa: segundos restantes máx agora 60), **T20** ("tempo inicial fixo 50 s" → 60), **T22b** ("reinicia com 50s" → 60). O builder estimou ~10 testes com `setTime(50)`/`toBe(50)` — usar `grep -n "50" tests/kk.spec.js` para achar todos os que afirmam o tempo de reset/início (não os que usam 50 como valor de cenário arbitrário, ex. `setTime(50)` como estado inicial de um cenário ainda é válido enquanto 50 < 60).

- [ ] **Step 2: Rodar a suíte e ver os testes de tempo falharem**

Run: `npx playwright test`
Expected: FAIL nos testes atualizados (o jogo ainda devolve 50 s de reset), o resto verde.

- [ ] **Step 3: Implementar `CONFIG.TIME_MAX:60` em `kk.html:71`** + texto da tela título (L56) "50 s" → "60 s".

- [ ] **Step 4: Rodar a suíte e ver os testes de tempo passarem**

Run: `npx playwright test`
Expected: PASS (todos os de tempo; nenhum outro quebrado).

- [ ] **Step 5: Atualizar a spec §3.1** (valor 50 → 60) e commitar:

```bash
git add kk.html tests/kk.spec.js SPEC_Keystone_Kapers_16bit.md
git commit -m "feat: tempo por tentativa 50→60 s (1 andar a mais que o original)"
```

---

### Task 2: Policial começa no canto oposto à escada rolante

**Files:**
- Modify: `kk.html` `startLevel` (L951-976: hoje `player.x=ELEV_X` em L960)
- Test: `tests/kk.spec.js` (testes que afirmam o x de início/reset do policial)
- Modify: `SPEC_Keystone_Kapers_16bit.md` §2 (posições iniciais)

**Interfaces:**
- Consumes: `buildStairs(level)` (L110) e `upConn(f)` (L125) — a conexão 0→1 dá o `side` ('left'/'right') da escada do piso 0.
- Produces: início do policial no canto oposto à escada do piso 0. Fase ímpar: escada do piso 0 à **esquerda** (`RAMPS[0]=80`) → policial começa à **direita** (`BX1-10=1870`). Fase par: escada à **direita** (`RAMPS[1]=1840`) → policial à **esquerda** (`BX0+10=50`). Ladrão segue em `ELEV_X` (andar 1).

- [ ] **Step 1: Escrever/atualizar o teste do novo início**

Adaptar os testes que afirmam o x de início/reset do policial. T04 parte A afirma `expect(a.px).toBe(960)` após reset fatal na fase 1 (ímpar → policial agora à direita, x=1870). Verificar T03/T22/T2.3c e quaisquer outros que pinem `player.x` de início/reset. Adicionar asserção determinística: na fase 1 o policial inicia em `BX1-10`; na fase 2 (par) em `BX0+10`.

- [ ] **Step 2: Rodar e ver falharem**

Run: `npx playwright test`
Expected: FAIL (o jogo ainda inicia o policial em `ELEV_X=960`).

- [ ] **Step 3: Implementar em `startLevel`** — substituir `player.x=ELEV_X` (L960) pelo canto oposto à escada do piso 0:

```js
const c0=upConn(0); // conexão 0→1; side='left' ⇒ escada à esquerda ⇒ policial à direita
player.x=(c0&&c0.side==='left')?BX1-10:BX0+10;
```

- [ ] **Step 4: Rodar e ver passarem**

Run: `npx playwright test`
Expected: PASS (início do policial no canto oposto; ladrão segue em `ELEV_X`).

- [ ] **Step 5: Atualizar a spec §2** e commitar:

```bash
git add kk.html tests/kk.spec.js SPEC_Keystone_Kapers_16bit.md
git commit -m "feat: policial inicia no canto oposto à escada rolante de cada fase"
```

---

### Task 3: Percepção frontal do ladrão 200 → 400

**Files:**
- Modify: `kk.html:77` (`CONFIG.AI_FRONT_PERCEPT:200` → `400`)
- Test: `tests/kk.spec.js` (T13/T14 — cenários de IA)
- Modify: `SPEC_Keystone_Kapers_16bit.md` §7.1 (percepção frontal)

**Interfaces:**
- Consumes: nada novo.
- Produces: `CONFIG.AI_FRONT_PERCEPT=400`. O ladrão vira o rumo quando o policial está **de encontro** a até 400 u (mesmo piso, `dx*dir>0`). Traseira (`AI_REAR_PERCEPT=100`) inalterada.

- [ ] **Step 1: Verificar/ajustar T13/T14**

T13 ("policial bloqueia + sem escada no lado de fuga ⇒ inversão, elevador autorizado") e T14 ("policial não bloqueia rota ⇒ ladrão prioriza escadas"). Com a percepção frontal dobrada, o ladrão reage de mais longe. Se os testes posicionam o policial a uma distância que antes era **fora** da percepção e afirmam "sem inversão", reposicionar ou reafirmar. Se posicionam o policial dentro de 200 (ainda dentro de 400), seguem válidos.

- [ ] **Step 2: Rodar e ver o estado**

Run: `npx playwright test`
Expected: T13/T14 podem falhar ou passar conforme o posicionamento; os demais verdes.

- [ ] **Step 3: Implementar `CONFIG.AI_FRONT_PERCEPT:400` em `kk.html:77`.**

- [ ] **Step 4: Rodar e ver passarem**

Run: `npx playwright test`
Expected: PASS (IA do ladrão reage de 400 u frontal; traseira 100).

- [ ] **Step 5: Atualizar a spec §7.1** e commitar:

```bash
git add kk.html tests/kk.spec.js SPEC_Keystone_Kapers_16bit.md
git commit -m "feat: percepção frontal do ladrão 200→400 (vira o rumo de mais longe)"
```

---

### Task 4: Biplano — menor, mais rápido (>180 u/s), persegue o policial

> **⚠️ REVISÃO DO DONO 2026-12-17:** a perseguição desta task foi **revertida pela Task 6** — o biplano
> **patrulha** (rota linear, rebate nas extremidades do prédio e retorna), NÃO persegue. Motivo: bug
> observado no playtest (avião "gruda" acima da cabeça do policial, oscilando em torno do x dele; levantar
> sempre colidia). Velocidade >180 escalando, hitbox menor (40) e altitude (PLANE_BASE=34) **permanecem**.

**Files:**
- Modify: `kk.html` — `OB.PLANE_BASE`/`PLANE_TH` (L385), `makeObstacle` tipo 'plane' (L407: `hit.w=52`), `phaseProfile` curva do avião (L205), `planeSpeed()` (L395), `updatePlane` (L519-522)
- Test: `tests/kk.spec.js` (T04, T20, T20b)
- Modify: `SPEC_Keystone_Kapers_16bit.md` §9.4, §10 (coluna avião)

**Interfaces:**
- Consumes: `player.x`/`player.floor` (perseguição), `updateCart` (L497: padrão de aproximação frontal a reutilizar).
- Produces: avião persegue o x do policial no mesmo piso (como o carrinho), voa **acima de 180 u/s** (mais rápido que `OFF_SPEED=180`), hitbox mais estreita. Agachar (22 u) ainda passa por baixo (base 34 > 22); em pé colide (letal, `PLANE_FATAL=true` mantido).

- [ ] **Step 1: Atualizar T04/T20/T20b para o novo comportamento**

T04: em pé → 1 vida (inalterado); agachado → passa (inalterado); `PLANE_FATAL=false` → −9 s (inalterado). Se T04 afirma velocidade/posição do avião, ajustar. T20/T20b: a curva de velocidade do avião agora excede 180 — atualizar as asserções de tetos (a coluna "avião" da §10 muda de `[65,130]` para faixa > 180).

- [ ] **Step 2: Rodar e ver falharem**

Run: `npx playwright test`
Expected: FAIL nos testes de velocidade/posicionamento do avião (o avião ainda voa 65–130 e não persegue).

- [ ] **Step 3: Implementar**
  - `phaseProfile` (L205): curva do avião acima de 180, com teto. Proposta: `const plane= L<4?0:clamp(185+(L-4)*6,185,240);` (tuning; manter `clamp`).
  - `planeSpeed()` (L395): faixa nova (`clamp(...,185,240)` ou a faixa escolhida).
  - `makeObstacle` (L407): hitbox do avião mais estreita (`hit.w` 52 → menor, ex. 40; tuning).
  - `updatePlane` (L519-522): perseguição no mesmo piso — reutilizar o padrão de aproximação do `updateCart` (direção ao policial quando `player.floor===o.floor`; senão patrulha/rebate nas extremidades):

```js
function updatePlane(o,dt){
  const sameFloor=player.floor===o.floor;
  if(sameFloor) o.dir=Math.sign(player.x-o.x)||o.dir||1; // persegue o x do policial
  o.x+=o.dir*o.speed*dt;
  if(o.x<BX0+24){o.x=BX0+24;o.dir=1;} if(o.x>BX1-24){o.x=BX1-24;o.dir=-1;}
}
```

- [ ] **Step 4: Rodar e ver passarem**

Run: `npx playwright test`
Expected: PASS (avião persegue, > 180 u/s, agachar salva, em pé letal).

- [ ] **Step 5: Atualizar a spec §9.4/§10** e commitar:

```bash
git add kk.html tests/kk.spec.js SPEC_Keystone_Kapers_16bit.md
git commit -m "feat: biplano persegue o policial, mais rápido (>180 u/s) e menor"
```

---

### Task 5: Bolas de praia avançam em direção ao policial (mantêm alta/baixa)

**Files:**
- Modify: `kk.html` `updateBall` (L513-517)
- Test: `tests/kk.spec.js` (T19)
- Modify: `SPEC_Keystone_Kapers_16bit.md` §9.3

**Interfaces:**
- Consumes: `player.x`/`player.floor`, padrão de aproximação do `updateCart` (L497).
- Produces: bola avança em direção ao policial no mesmo piso (como carrinho). Variantes alta/baixa mantidas: alta exige agachar, baixa exige salto. Arco senoidal (`pose.hc`) mantido.

- [ ] **Step 1: Atualizar T19 para a bola móvel**

T19 ("bola alta versus baixa → alta permite agachar em janela útil; baixa exige salto"). Com a bola avançando ao policial, o teste ainda deve afirmar: alta → agachar passa; baixa → saltar passa. Se T19 afirma posição/velocidade fixa da bola, ajustar.

- [ ] **Step 2: Rodar e ver falharem**

Run: `npx playwright test`
Expected: FAIL (a bola ainda rebate nas extremidades sem perseguir).

- [ ] **Step 3: Implementar em `updateBall`** — direção de aproximação ao policial no mesmo piso (mesmo padrão do carrinho); manter o arco `pose.hc` e as variantes alta/baixa:

```js
function updateBall(o,dt){
  const sameFloor=player.floor===o.floor;
  if(sameFloor&&Math.abs(o.x-player.x)<OB.CART_ACT) o.dir=Math.sign(player.x-o.x)||o.dir||1;
  o.x+=o.dir*o.speed*dt;
  if(o.x<BX0+14){o.x=BX0+14;o.dir=1;} if(o.x>BX1-14){o.x=BX1-14;o.dir=-1;}
  o.pose.hc=o.hcMin+(o.hcMax-o.hcMin)*Math.abs(Math.sin(Math.PI*o.t/o.period));
}
```

- [ ] **Step 4: Rodar e ver passarem**

Run: `npx playwright test`
Expected: PASS (bola avança ao policial; alta=agachar, baixa=saltar).

- [ ] **Step 5: Atualizar a spec §9.3** e commitar:

```bash
git add kk.html tests/kk.spec.js SPEC_Keystone_Kapers_16bit.md
git commit -m "feat: bolas de praia avançam em direção ao policial (alta/baixa mantidas)"
```

---

### Task 6: Biplano patrulha em vez de persegue (revisão do dono 2026-12-17)

**Files:**
- Modify: `kk.html` — `updatePlane` (~L540-545: remover perseguição, voltar à patrulha linear) + bloco de comentário (~L535-539)
- Test: `tests/kk.spec.js` — T04 (título + seção D: perseguição → patrulha/rebote)
- Modify: `SPEC_Keystone_Kapers_16bit.md` — §9.4 (perseguição → patrulha) e §13 (linha T04, se mencionar)

**Interfaces:**
- Consumes: nada novo (revisão da Task 4: mantém curva de velocidade 185–240, hit.w=40, PLANE_BASE=34).
- Produces: `updatePlane` faz o avião **patrulhar em rota linear em TODOS os pisos** (segue `o.dir`, rebate em BX0+24/BX1-24 e retorna) — sem perseguição. Velocidade/altitude/hitbox inalteradas.

**Contexto da revisão (dono 2026-12-17):** o dono playtestou a perseguição da Task 4 e reportou bug: o avião "gruda" acima da cabeça do policial (oscila em torno do x dele) e levantar sempre colide. Correção: rota linear/patrulha ("segue a trajetória até encontrar uma extremidade do prédio e retornar"). Velocidade >180 mantida ("Sim, mantém >180"); altitude confirmada correta ("A altitude está correta").

- [ ] **Step 1: Atualizar T04 (título + seção D) para patrulha (RED)**

O título do T04 diz "persegue o policial no mesmo piso (>180 u/s)" → mudar para "patrulha (rota linear, rebate nas extremidades; >180 u/s)". A seção D atual afirma perseguição (`expect(d.x1).toBeLessThan(d.x0)` — avião fecha com o policial em 300 partindo de 1500). Reescrever a D para afirmar **patrulha**, no estilo existente do T04 (T.reset/seed/freeze/placePlayer/spawnObstacleProbe/step):
- Avião no piso do policial com dir=+1 (default): move para a **direita** (afastando do policial) — `x1 > x0` por ≈ speed×0,48 s (linear, >180 u/s); **não persegue** (dir não inverte para o policial).
- **Rebote:** avião perto da extremidade direita (BX1-24=1856) inverte direção (dir → -1) e retorna — "bate na extremidade e retorna". (O snapshot `T.state().obstacles[].dir` expõe a direção — T19-C já usa.)
- Manter: velocidade >180 (`speed0`), agachado passa por baixo (livesAfter=4).
- Grep na suíte por outras menções a perseguição do avião ("persegue" + plane) e ajustar se houver. Não remover testes.

- [ ] **Step 2: Rodar e ver falharem**

Run: `npx playwright test`
Expected: FAIL no T04-D (avião ainda persegue: x1 < x0).

- [ ] **Step 3: Implementar em `updatePlane`** — remover a perseguição (`const sameFloor=...` + `if(sameFloor) o.dir=Math.sign(player.x-o.x)||o.dir||1;`), voltando à patrulha linear em TODOS os pisos; atualizar o bloco de comentário (~L535-539, que hoje diz "persegue o x dele no MESMO piso"):

```js
function updatePlane(o,dt){
  o.x+=o.dir*o.speed*dt; // rota linear: patrulha e rebate nas extremidades (revisão do dono 2026-12-17: NÃO persegue)
  if(o.x<BX0+24){o.x=BX0+24;o.dir=1;} if(o.x>BX1-24){o.x=BX1-24;o.dir=-1;}
}
```

- [ ] **Step 4: Rodar e ver passarem**

Run: `npx playwright test`
Expected: PASS — suíte verde (T04-D green com patrulha; nenhum outro quebrado).

- [ ] **Step 5: Atualizar a SPEC §9.4** (perseguição → patrulha: rota linear, rebate nas extremidades do prédio; velocidade >180 escalando com a dificuldade; altitude à altura da cabeça — em pé colide/letal, agachado passa) e commitar:

```bash
git add kk.html tests/kk.spec.js SPEC_Keystone_Kapers_16bit.md
git commit -m "feat: biplano patrulha (rota linear, rebate nas extremidades) em vez de perseguir — revisão do dono"
```

---

### Task 7: Roadmap (score persistente) + README + fechamento da suíte

**Files:**
- Modify: `roadmap.md` — novo item "Score persistente (futuro)"
- Modify: `README.md` — seção "Regras" (60 s, biplano patrulha, bolas movem)
- Test: `tests/kk.spec.js` — suíte completa verde

**Interfaces:**
- Consumes: nada novo.
- Produces: roadmap registra score persistente como trabalho futuro (não implementar); README reflete as novas regras; suíte verde.

- [ ] **Step 1: Adicionar item ao `roadmap.md`** — "Score persistente (high score entre sessões, `localStorage`) — a ser implementado futuramente (pedido do dono, 2026-12-16)."

- [ ] **Step 2: Atualizar `README.md`** seção "Regras": tempo 60 s; biplano patrulha (rota linear, rebate nas extremidades do prédio; mais rápido que o policial; agachar salva, em pé custa 1 vida); bolas avançam ao policial (alta=agachar, baixa=saltar); início do policial no canto oposto à escada. **Atualizar também a contagem de testes do README** (hoje desatualizada: diz "55 testes"; valor final = contagem real da suíte verde).

- [ ] **Step 3: Rodar a suíte completa**

Run: `npx playwright test`
Expected: PASS — suíte inteira verde (contagem final registrada no CHANGELOG na release).

- [ ] **Step 4: Commitar**

```bash
git add roadmap.md README.md
git commit -m "docs: roadmap score persistente + README reflete novas regras"
```