# Keystone Kapers 16-bit — Plano de Implementação

> **Para workers agênticos:** SUB-SKILL OBRIGATÓRIA: use `superpowers:subagent-driven-development` (recomendado) ou `superpowers:executing-plans` para implementar este plano tarefa a tarefa. Os passos usam a sintaxe de checkbox (`- [ ]`) para rastreamento.
>
> **Fonte de verdade das regras:** `SPEC_Keystone_Kapers_16bit.md` (na raiz do projeto). Este plano decomõe a spec em tarefas executáveis; em caso de conflito, a spec vence e este plano deve ser corrigido.

**Goal:** Evoluir o protótipo `kk.html` (Canvas 2D, arquivo único) para um jogo de perseguição arcade com apresentação 16-bit (SNES/Mega Drive), corrigindo regras, navegação, obstáculos, IA do ladrão, pontuação e progressão — sem assets externos, sem framework, mantendo teclado/pausa/reinício/áudio sintetizado/execução local.

**Architecture:** Um único arquivo `kk.html` autocontido. Refatoração incremental in-place: (1) núcleo de regras centralizado (`CONFIG`, `phaseProfile`, relógio, pontuação, estado da tentativa) com hooks de teste determinísticos em `window.KK`; (2) topologia única de escadas como fonte de geometria; (3) máquinas de estados para elevador, IA do ladrão e helicóptero; (4) contrato comum de obstáculos com física/hitbox coerentes; (5) redesenho de arte procedural (matrizes de pixels, paletas, buffers offscreen); (6) HUD/tela inicial e regressão T01–T24. Ordem de simulação fixa: input → relógio/infra → personagens/obstáculos → contatos → coleta/captura → UM evento terminal → desenho.

**Tech Stack:** HTML/CSS/JavaScript vanilla, Canvas 2D, Web Audio API (áudio sintetizado). Testes: Playwright (`@playwright/test`) dirigindo `file://.../kk.html` via hooks `window.KK.test`. Sem build, sem dependências em runtime do jogo.

## Global Constraints

- **Zero assets externos:** nenhum PNG/SVG/spritesheet importado, fonte externa, imagem de IA, CDN ou arquivo de áudio adicional. Tudo desenhado por código (matrizes de pixels, polígonos Canvas, formas, paletas, buffers offscreen em runtime). (Spec §11.1)
- **Arquivo único autocontido:** o entregável final é `kk.html` que funciona offline por `file://` sem requisições externas. (Spec §13 T23)
- **Não substituir por framework; não eliminar funcionalidades existentes.** Manter teclado, pausa, reinício, áudio sintetizado, execução local. (Spec §1)
- **Constantes de negócio fixas** (Spec §3.1): tempo inicial/teto por tentativa = **50 s**; alerta ≤ **10 s**; penalidade colisão comum = **−9 s**; saco e joia = **+9 s cada** (limitado ao teto); vidas iniciais/máximas = **4** (inclui a ativa); vida extra a cada **10.000** pontos (máx 4); invulnerabilidade global pós-colisão = **0,75 s**.
- **Pontuação** (Spec §4): saco +50/+9s; joia +50/+9s; captura fases 1–8 = 100×s; 9–16 = 200×s; 17+ = 300×s; desvio/corrida/escada/elevador = 0.
- **Mundo:** 1.920 unidades horizontais; viewport lógico 640×480; altura entre pisos 76; 4 pisos internos (0–3) + cobertura (4). Preservar proporções de jogabilidade.
- **Velocidades-base:** policial 180 u/s; ladrão inicial 102 u/s → teto 165–170 u/s (clamp por fase).
- **Decisões padrão adotadas** (conforme §14, validado pelo usuário): `PLANE_FATAL=true` (biplano letal, configurável); cobertura sem retorno após subir; orçamento de itens = 4/tentativa, máx 2 simultâneos, intervalo 5–8 s, duração visível 8 s; elevador 100 u/s, abrir 0,15 s, aberta 0,65 s, fechar 0,15 s; percepção frontal IA 200 u, traseira 100 u; buffer de arte interno 960×720 (1,5×) comparado com 640×480.
- **Desempate de eventos terminais** (Spec §12): falha fatal/tempo zerado prevalece sobre bônus e captura; captura prevalece sobre embarque não concluído. Um único desfecho por tick.
- **Idioma da UI:** português (pt-BR), como no original.

## File Structure

| Arquivo | Responsabilidade |
|---|---|
| `kk.html` | O jogo inteiro (evoluído in-place). Seções internas comentadas: CONFIG, RNG, ESTADO, INPUT, ÁUDIO, TOPOLOGIA, ELEVADOR, IA LADRÃO, HELICÓPTERO, OBSTÁCULOS, ITENS, COLISÕES/PONTUAÇÃO, ARTE (sprites/paleta/cenário), HUD/MINIMAPA, LOOP, TEST HOOKS. |
| `tests/kk.spec.js` | Testes Playwright T01–T24 (lógica determinística via `window.KK.test`). |
| `tests/helpers.js` | Abertura da página, espera do hook de teste, seed, passo determinístico. |
| `package.json` | Dev-dependência `@playwright/test` + scripts `test`. (Apenas dev; o jogo não depende disto.) |
| `playwright.config.js` | Configuração headless chromium, `file://` base. |
| `docs/superpowers/plans/…md` | Este plano. |
| `docs/relatorio-alteracoes.md` | Relatório final de alterações/testes (entregável §12.7). |

**Nota sobre granularidade:** a spec é grande; as tarefas abaixo são unidades testáveis (cada uma termina com um entregável verificável). Os passos de micro-ação (escrever teste → falhar → implementar → passar → commit) seguem TDD dentro de cada tarefa.

---

## Fase 0 — Fundação: repositório, harness de testes e núcleo testável

### Task 0.1: Inicializar git + harness de testes Playwright

**Files:**
- Create: `package.json`, `playwright.config.js`, `tests/helpers.js`, `tests/kk.spec.js`
- Modify: `kk.html` (apenas para expor hook mínimo de teste, ver Task 0.2)

**Interfaces:**
- Produces: `window.KK.test` (objeto de hooks) e helper `openGame(page)`.

- [ ] **Step 1: git init + .gitignore**

```bash
cd "/Users/mac/llm server/projetos/keystone_kapers"
git init
printf 'node_modules/\ntest-results/\nplaywright-report/\n' > .gitignore
git add .gitignore SPEC_Keystone_Kapers_16bit.md kk.html docs/
git commit -m "chore: repo inicial com spec, jogo base e plano"
```

- [ ] **Step 2: package.json + playwright.config.js**

`package.json`:
```json
{
  "name": "keystone-kapers-16bit",
  "private": true,
  "scripts": { "test": "playwright test" },
  "devDependencies": { "@playwright/test": "^1.49.0" }
}
```

`playwright.config.js`:
```js
const { defineConfig } = require('@playwright/test');
const path = require('path');
module.exports = defineConfig({
  testDir: './tests',
  use: { headless: true },
  // O jogo é carregado via file:// em cada teste (ver helpers.js)
});
```

Rodar: `npm install` (baixa `@playwright/test`; depois `npx playwright install chromium` se necessário).

- [ ] **Step 3: tests/helpers.js**

```js
const path = require('path');
const GAME_URL = 'file://' + path.resolve(__dirname, '..', 'kk.html');

async function openGame(page) {
  await page.goto(GAME_URL);
  await page.waitForFunction(() => window.KK && window.KK.test && window.KK.test.ready);
}
module.exports = { openGame, GAME_URL };
```

- [ ] **Step 4: Commit**

```bash
git add package.json playwright.config.js tests/helpers.js .gitignore
git commit -m "test: harness Playwright para kk.html"
```

### Task 0.2: Núcleo testável — RNG semeado, relógio controlado, hooks `window.KK.test`

**Files:**
- Modify: `kk.html` (substituir `Math.random` por RNG semeado; separar `stepSim(dt)` do `loop()`; expor hooks)

**Interfaces:**
- Produces (usados por TODAS as fases seguintes):
  - `srand(seed)` / `rnd()` — RNG determinístico (mulberry32).
  - `stepSim(dt)` — avança a simulação lógica exatamente `dt` segundos (sem desenhar).
  - `window.KK.test = { ready:true, seed(n), step(dt), setKey(k,bool), key(k), state(), setLevel(n), setTime(s), setLives(n), setScore(n), placePlayer(x,floor), placeThief(x,floor), pressOnce(k) }`.
  - `state()` retorna snapshot completo: `{state,level,score,lives,timeLeft,paused,player:{x,floor,vy,grounded,crouch,mode},thief:{x,floor,mode,dir},elev:{y,stop,dir,phase},obstacles:[...],bonuses:[...],heli:{active,state,x},stairs:[...],camX}`.

- [ ] **Step 1: Escrever teste de determinismo** — `tests/kk.spec.js`:

```js
const { test, expect } = require('@playwright/test');
const { openGame } = require('./helpers');

test('T00a: RNG semeado é determinístico', async ({ page }) => {
  await openGame(page);
  const a = await page.evaluate(() => { window.KK.test.seed(42); window.KK.test.reset(); return window.KK.test.state().obstacles.length; });
  const b = await page.evaluate(() => { window.KK.test.seed(42); window.KK.test.reset(); return window.KK.test.state().obstacles.length; });
  expect(a).toBe(b);
});
```

Rodar: `npx playwright test -g T00a` → esperado: FALHA (hook inexistente).

- [ ] **Step 2: Implementar RNG + hooks em kk.html**

Substituir o bloco `/* ============ CONFIG ============ */` por uma seção que inclua:

```js
/* RNG determinístico (mulberry32) */
let _rngState = 0x9e3779b9;
function srand(seed){ _rngState = (seed>>>0) || 1; }
function rnd(){ _rngState|=0; _rngState=_rngState+0x6D2B79F5|0;
  let t=Math.imul(_rngState^_rngState>>>15,1|_rngState);
  t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }
```

Trocar **todas** as `Math.random()` do arquivo por `rnd()` (obstáculos, itens, IA, partículas).

Separar o loop: extrair todo o corpo de atualização lógica de `loop()` para `function stepSim(dt){ ... }` (input→relógio→personagens→obstáculos→itens→colisões→captura→evento terminal). `loop()` passa a chamar `stepSim(dtReal)` e depois `draw()`. Manter `dt` clampado em 0,05.

Adicionar hooks no final (antes de `loop()`):

```js
window.KK.test = {
  ready: true,
  seed(n){ srand(n); },
  step(dt){ stepSim(dt); },
  setKey(k,v){ keys[k]=v; },
  key(k){ return !!keys[k]; },
  pressOnce(k){ keys[k]=true; },
  reset(){ /* restaura estado inicial de uma partida: level=1,score=0,lives=4,timeLeft=50,startLevel() */ },
  setLevel(n){ level=n; startLevel(); },
  setTime(s){ timeLeft=s; },
  setLives(n){ lives=n; },
  setScore(n){ score=n; },
  placePlayer(x,floor){ player.x=x; player.floor=floor; player.py=line(floor); player.vy=0; player.grounded=true; player.mode='walk'; },
  placeThief(x,floor){ thief.x=x; thief.floor=floor; thief.py=line(floor); thief.mode='walk'; thiefVisible=true; },
  state(){ return snapshot(); }
};
function snapshot(){ return { state, level, score, lives, timeLeft, paused,
  player:{x:player.x,floor:player.floor,vy:player.vy,grounded:player.grounded,crouch:player.crouch,mode:player.mode},
  thief:{x:thief.x,floor:thief.floor,mode:thief.mode,dir:thief.dir},
  elev:{y:elev.y,stop:elev.stop,dir:elev.dir,phase:elev.phase},
  obstacles:obstacles.map(o=>({type:o.type,floor:o.floor,x:o.x,dir:o.dir})),
  bonuses:bonuses.map(b=>({type:b.type,floor:b.floor,x:b.x,life:b.life})),
  heli:{active:heliActive,state:heliState,x:heliX},
  stairs:stairs.map(s=>({from:s.from,to:s.to,side:s.side,lowerX:s.lowerX,upperX:s.upperX})),
  camX }; }
```

- [ ] **Step 3: Rodar teste → deve PASSAR.** `npx playwright test -g T00a`
- [ ] **Step 4: Commit** `git add kk.html tests && git commit -m "feat: RNG semeado, stepSim determinístico e hooks KK.test"`

---

## Fase 1 — Núcleo de regras (Spec §3, §4, §12.1)

### Task 1.1: CONFIG central + `phaseProfile(level)` + relógio/pontuação

**Files:**
- Modify: `kk.html`

**Interfaces:**
- Produces: `CONFIG` (objeto com todos os tunáveis), `phaseProfile(level)` → `{cartSpeed,planeSpeed,thiefSpeed,ballHighRatio,carts,balls,radios,planes}`, `applyTimeDelta(delta)`, `addScore(points)`, `captureScore(secondsLeft,level)`.

- [ ] **Step 1: Testes de pontuação/relógio** (`tests/kk.spec.js`)

```js
test('T07: captura por faixa de fase', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(() => {
    const out={};
    for (const [lv,exp] of [[8,2300],[9,4600],[16,4600],[17,6900]]) {
      window.KK.test.reset(); window.KK.test.setLevel(lv); window.KK.test.setTime(23);
      out[lv]=window.KK.test.captureScoreProbe(23,lv);
    } return out;
  });
  expect(r[8]).toBe(2300); expect(r[9]).toBe(4600); expect(r[16]).toBe(4600); expect(r[17]).toBe(6900);
});

test('T06: item com 47s satura no teto de 50s', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(() => { window.KK.test.reset(); window.KK.test.setTime(47);
    const before=window.KK.test.state().timeLeft; window.KK.test.grantItemProbe('bag');
    return {before, after:window.KK.test.state().timeLeft}; });
  expect(r.after).toBe(50);
});

test('T08: vida extra a cada 10.000, máx 4', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(() => { window.KK.test.reset(); window.KK.test.setScore(9980);
    window.KK.test.addScoreProbe(50); const one=window.KK.test.state().lives;
    window.KK.test.addScoreProbe(50); const two=window.KK.test.state().lives; return {one,two}; });
  expect(r.one).toBe(4); // 9980→10030 cruza 10k: +1 vida (cap 4)
});
```

- [ ] **Step 2: Implementar CONFIG + funções**

```js
const CONFIG = {
  TIME_MAX:50, TIME_WARN:10, HIT_PENALTY:9, ITEM_TIME:9, ITEM_SCORE:50,
  LIVES_MAX:4, LIFE_EVERY:10000, INVULN:0.75, PLANE_FATAL:true,
  OFF_SPEED:180, JUMP_V:470, G:2000,
  THIEF_SPEED0:102, THIEF_SPEED_MAX:170,
  ELEV_SPEED:100, ELEV_OPEN:0.15, ELEV_HOLD:0.65, ELEV_CLOSE:0.15,
  AI_FRONT_PERCEPT:200, AI_REAR_PERCEPT:100, AI_EVAL:[0.15,0.30], AI_FLIP_CD:0.45,
  ITEM_BUDGET:4, ITEM_MAX_SIMUL:2, ITEM_INTERVAL:[5,8], ITEM_LIFE:8,
  CART_SPEED0:75, CART_SPEED_MAX:135,
};
function phaseProfile(level){
  const L=Math.max(1,level);
  const cart = L<3?0:clamp(75+(L-3)*6,75,135);
  const plane= L<4?0:clamp(65+(L-4)*6,65,130);
  const thief= clamp(CONFIG.THIEF_SPEED0+(L-1)*8,CONFIG.THIEF_SPEED0,CONFIG.THIEF_SPEED_MAX);
  const ballHigh = L<5?0:clamp(0.25+(L-5)*0.05,0,0.6);
  return { cartSpeed:cart, planeSpeed:plane, thiefSpeed:thief, ballHighRatio:ballHigh,
    carts: L<3?0:Math.min(8,2+Math.floor(L/3)),
    balls: Math.min(6,2+Math.floor(L/4)),
    radios: L<2?0:Math.min(6,1+Math.floor(L/3)),
    planes: L<4?0:Math.min(4,Math.floor((L-2)/2)) };
}
function applyTimeDelta(delta){ timeLeft=clamp(timeLeft+delta,0,CONFIG.TIME_MAX); }
function captureScore(secondsLeft,level){
  const s=Math.max(0,Math.ceil(secondsLeft));
  const mult = level<=8?100 : level<=16?200 : 300;
  return mult*s;
}
function addScore(points){
  const before=score; score+=points;
  const crossed=Math.floor(score/CONFIG.LIFE_EVERY)-Math.floor(before/CONFIG.LIFE_EVERY);
  for(let i=0;i<crossed;i++){ if(lives<CONFIG.LIVES_MAX){ lives++; /*feedback*/ } }
}
```

Adicionar probes de teste (`captureScoreProbe`, `grantItemProbe`, `addScoreProbe`) que chamam as funções reais — mantidos apenas para o harness.

- [ ] **Step 3: Rodar testes T07/T06/T08 → PASSAR.**
- [ ] **Step 4: Commit** `git commit -am "feat: CONFIG central, phaseProfile, addScore/applyTimeDelta"`

### Task 1.2: Matriz de colisões + `applyHit` + invulnerabilidade + IDs de contato

**Files:**
- Modify: `kk.html` (substituir `checkCollisions()`/`loseLife()`)

**Interfaces:**
- Produces: `applyHit(obstacle)` (−9 s ou −1 vida), `contactIds` (Set), `invulnT`.

- [ ] **Step 1: Testes T01/T02/T03/T04**

```js
test('T01: colisão com carrinho desconta 9s, não reseta', async ({page})=>{
  await openGame(page);
  const r=await page.evaluate(()=>{ window.KK.test.reset(); window.KK.test.setTime(30); window.KK.test.setLives(4);
    window.KK.test.placePlayer(300,0); window.KK.test.spawnObstacleProbe('cart',0,320);
    window.KK.test.step(0.016); window.KK.test.step(0.016);
    return {t:window.KK.test.state().timeLeft, lives:window.KK.test.state().lives, level:window.KK.test.state().level};});
  expect(Math.round(r.t)).toBe(21); expect(r.lives).toBe(4); expect(r.level).toBe(1);
});
test('T02: contato prolongado só penaliza uma vez até separar', async ({page})=>{ /* tocar rádio 2s → 1 penalidade */ });
test('T03: colisão com 8s → 0s, -1 vida, tentativa reinicia com 50s', async ({page})=>{ /* ... */ });
test('T04: biplano em pé perde vida (PLANE_FATAL), agachado passa', async ({page})=>{ /* ... */ });
```

- [ ] **Step 2: Implementar**

```js
let invulnT=0; const contactIds=new Set();
function applyHit(o){
  if(invulnT>0) return;
  const fatal = (o.type==='plane' && CONFIG.PLANE_FATAL);
  if(fatal){ loseLife('BIPLANO: agache (↓)!'); return; }
  applyTimeDelta(-CONFIG.HIT_PENALTY);
  invulnT=CONFIG.INVULN;
  showMsg('−9 s',0.6); beep(200,0.08,'square'); blinkT=0.3;
  if(timeLeft<=0) resolveAttempt('time'); // tempo zerado por colisão
}
```

Reescrever `checkCollisions()` para: ignorar se `invulnT>0`; usar hitboxes derivadas da simulação (Task 5.1 unify); registrar contact IDs; chamar `applyHit` uma vez por contato; nunca chamar `startLevel()` a menos que tempo chegue a zero.

- [ ] **Step 3–4: Testes passam → commit** `git commit -am "feat: matriz de colisões, applyHit, invulnerabilidade"`

### Task 1.3: `resolveAttempt` — evento terminal único + transições

**Files:**
- Modify: `kk.html`

**Interfaces:**
- Produces: `resolveAttempt(kind)` onde kind ∈ `{'capture','time','plane','heli'}`; fila de eventos terminais com guarda "um desfecho por tick".

- [ ] **Step 1: Testes T03/T09/T22**

```js
test('T09: morrer na fase 6 reinicia fase 6, preserva score', async ({page})=>{
  await openGame(page);
  const r=await page.evaluate(()=>{ window.KK.test.reset(); window.KK.test.setLevel(6); window.KK.test.setScore(1234);
    window.KK.test.setTime(0.001); window.KK.test.step(0.02);
    return window.KK.test.state();});
  expect(r.level).toBe(6); expect(r.score).toBe(1234); expect(Math.round(r.timeLeft)).toBe(50);
});
test('T22: captura e perda de vida no mesmo frame → um desfecho', async ({page})=>{ /* ... */ });
```

- [ ] **Step 2: Implementar**

```js
let terminalPending=null;
function resolveAttempt(kind){
  if(terminalPending) return; // guarda: um único desfecho por tick
  terminalPending=kind;
  if(kind==='capture'){ const pts=captureScore(timeLeft,level); addScore(pts); fanfare();
    showMsg(`LADRÃO PEGO! +${pts}`,2); level++; startLevel(); }
  else { // time | plane | heli
    lives--; beep(160,0.35,'sawtooth',0.07);
    if(lives<=0){ endGame(); } else { startLevel(); }
  }
  terminalPending=null; // liberar no fim do tick (após draw) — ver loop()
}
```

Garantir ordem de desempate (§12): checar `time<=0`/fatal ANTES de bônus/captura no `stepSim`.

- [ ] **Step 3–4: Testes T03/T09/T22 passam → commit**

### Task 1.4: Itens — orçamento por tentativa, geração segura, coleta única

**Files:**
- Modify: `kk.html` (substituir `updateBonuses()`)

**Interfaces:**
- Produces: orçamento de itens (`itemBudgetLeft`, `itemSpawnedThisAttempt`, `itemSimulCount`), geração em espaço livre afastado de cabine/escadas/obstáculos/policial.

- [ ] **Step 1: Testes T05/T06 + geração**

```js
test('T05: saco e joia a 20s → +18s, +100 pts', async ({page})=>{ /* coletar ambos, tempo só drena natural */ });
test('T06: item com 47s → 50s, +50, sem ultrapassar teto', async ({page})=>{ /* já coberto em 1.1 */ });
test('itens: máx 4 por tentativa, máx 2 simultâneos, não repõe por coleta', async ({page})=>{
  await openGame(page);
  const r=await page.evaluate(()=>{ window.KK.test.reset(); let spawned=0;
    for(let i=0;i<200;i++){ window.KK.test.step(0.1); }
    return window.KK.test.state().bonuses.length; });
  expect(r).toBeLessThanOrEqual(2);
});
```

- [ ] **Step 2: Implementar** — substituir `updateBonuses`:

```js
let itemBudget=0, itemSpawned=0, itemTimer=0;
function resetItemBudget(){ itemBudget=CONFIG.ITEM_BUDGET; itemSpawned=0; itemTimer=rndRange(CONFIG.ITEM_INTERVAL[0],CONFIG.ITEM_INTERVAL[1]); }
function updateBonuses(dt){
  itemTimer-=dt;
  if(itemTimer<=0){ itemTimer=rndRange(CONFIG.ITEM_INTERVAL[0],CONFIG.ITEM_INTERVAL[1]);
    const simul=bonuses.length;
    if(itemBudget>0 && simul<CONFIG.ITEM_MAX_SIMUL){ spawnBonus(); itemBudget--; itemSpawned++; } }
  for(let i=bonuses.length-1;i>=0;i--){ const b=bonuses[i]; b.life-=dt;
    if(b.life<=0){ bonuses.splice(i,1); continue; }
    if(canCollect(b)){ addScore(CONFIG.ITEM_SCORE); applyTimeDelta(CONFIG.ITEM_TIME);
      showMsg(collectMsg(b),0.8); beep(...); spawnParticles(...); bonuses.splice(i,1); } }
}
```

`spawnBonus()` escolhe piso interno e `x` em espaço livre (rejeitar perto de `ELEV_X`, escadas, obstáculos, posição do policial). `collectMsg` comunica `+4 s` quando há saturação (não promete 9 s). Chamar `resetItemBudget()` em `startLevel()`.

- [ ] **Step 3–4: Testes passam → commit**

---

## Fase 2 — Topologia de escadas + minimapa (Spec §5, §12.2)

### Task 2.1: Fonte única de geometria `stairs`

**Files:**
- Modify: `kk.html` (remover `rampXForFloor`/`inRamp` consultivos; construir `stairs` em `startLevel`)

**Interfaces:**
- Produces: `stairs = [{from,to,side:'left'|'right',lowerX,upperX}]` (4 conexões). Fase ímpar: L/R/L/R; fase par: R/L/R/L (spec §2: ímpar E/D/E/D, par D/E/D/E). Consultas: `upConnections(floor)`, `downConnections(floor)`, `connectionBetween(a,b)`.

- [ ] **Step 1: Teste T10**

```js
test('T10: fases ímpar/par espelham escadas; subir/descer cada conexão', async ({page})=>{
  await openGame(page);
  const r=await page.evaluate(()=>{
    window.KK.test.reset(); window.KK.test.setLevel(1); const odd=window.KK.test.state().stairs;
    window.KK.test.setLevel(2); const even=window.KK.test.state().stairs;
    return {odd,even};
  });
  expect(r.odd.length).toBe(4); expect(r.even.length).toBe(4);
  // lado das conexões deve espelhar entre paridades
  expect(r.odd.map(s=>s.side)).toEqual(['left','right','left','right']);
  expect(r.even.map(s=>s.side)).toEqual(['right','left','right','left']);
});
```

- [ ] **Step 2: Implementar** — em `startLevel()`:

```js
function buildStairs(level){
  const baseLeft = (level%2===1); // ímpar: piso0 esquerda...
  const arr=[];
  for(let f=0; f<3; f++){ // 3 conexões entre pisos internos 0-1,1-2,2-3
    const side = ((f + (baseLeft?0:1))%2===0) ? 'left':'right';
    arr.push({from:f,to:f+1,side,lowerX:side==='left'?RAMPS[0]:RAMPS[1],upperX:side==='left'?RAMPS[0]:RAMPS[1]});
  }
  // 4ª conexão: último piso interno (3) → cobertura (4)
  const side4 = (baseLeft? 'right':'left'); // continor o zigzag
  arr.push({from:3,to:4,side:side4,lowerX:side4==='left'?RAMPS[0]:RAMPS[1],upperX:side4==='left'?RAMPS[0]:RAMPS[1]});
  return arr;
}
```

**Nota:** as `upperX`/`lowerX` reais devem corresponder ao DESENHO (spec §5). Se a escada conecta dois Xs diferentes (zigzag lateral), armazenar ambos corretamente. Validar com T10 + aceite §5.

Substituir todas as consultas `rampXForFloor(f)`/`inRamp(x,f)` por:
- `upConn(f)` = conexão com `from===f` (para subir do piso f).
- `downConn(f)` = conexão com `to===f` (para descer ao piso f). **Nunca** usar a conexão `f→f+1` para descer.

- [ ] **Step 3: Teste T10 passa; validar que descer do 3→2 usa a conexão 2→3**
- [ ] **Step 4: Commit**

### Task 2.2: Movimento vertical correto (policial e ladrão) usando `stairs`

**Files:**
- Modify: `kk.html` (`updatePlayer`, `updateThief`)

- [ ] **Step 1: Teste** — subir e descer cada conexão não cria teleporte lateral/índice inválido (aceite §5).
- [ ] **Step 2: Implementar** — `updatePlayer`: ao estar sobre a entrada de uma conexão válida (↑ sobe via `upConn`, ↓ desce via `downConn`). Cobertura: manter regra "não voltar após subir" (spec §5) — na cobertura, não há ↓ para baixo (configurável `ROOF_RETURNABLE=false`).
- [ ] **Step 3–4: Testes passam → commit**

### Task 2.3: Minimapa sincronizado

**Files:**
- Modify: `kk.html` (função de desenho do minimapa em `draw()`)

**Interfaces:**
- Produces: minimapa com 5 faixas legíveis, 4 diagonais nas extremidades corretas, trilho do elevador, cabine em posição contínua, policial, ladrão, helicóptero, janela da câmera; marcadores em trânsito interpolam verticalmente.

- [ ] **Step 1: Teste visual/manual** — fases 1 e 2 espelham escadas no mapa (aceite §5). (Verificação manual + screenshot.)
- [ ] **Step 2: Implementar** — transformação única de coordenadas `mx=x*W/WORLD_W`, `my=floor→y` com margem uniforme; desenhar escadas antes dos marcadores; cores contrastantes + legenda curta.
- [ ] **Step 3: Commit**

---

## Fase 3 — Elevador autônomo (Spec §6, §12.3)

### Task 3.1: Máquina de estados do elevador

**Files:**
- Modify: `kk.html` (substituir `updateElev`/`elev`)

**Interfaces:**
- Produces: `elev.phase ∈ {'MOVING','OPENING','OPEN','CLOSING'}`, `elev.y` contínuo, `elev.dir`, `elev.stop`, `elev.passengers=[]`. Percurso 0→1→2→3→2→1→0.

- [ ] **Step 1: Testes T11/T12/T21**

```js
test('T11: ↑ com cabine ausente não embarca; ↓ em trânsito não desembarca', async ({page})=>{ /* ... */ });
test('T12: ciclo completo para nos 4 pisos, nunca vai à cobertura', async ({page})=>{
  await openGame(page);
  const stops=await page.evaluate(async ()=>{ window.KK.test.reset(); const seen=new Set();
    for(let i=0;i<2000;i++){ window.KK.test.step(0.05); seen.add(window.KK.test.state().elev.stop); }
    return [...seen].sort(); });
  expect(stops).toEqual([0,1,2,3]);
});
test('T21: pausa congela cabine/portas', async ({page})=>{ /* pausar, step não muda elev.y */ });
```

- [ ] **Step 2: Implementar**

```js
const elev={y:line(0),stop:0,dir:1,phase:'MOVING',t:0,passengers:[]};
function updateElev(dt){
  if(elev.phase==='MOVING'){
    elev.y+=elev.dir*CONFIG.ELEV_SPEED*dt;
    const targetY=line(elev.nextStop());
    if((elev.dir>0&&elev.y>=targetY)||(elev.dir<0&&elev.y<=targetY)){
      elev.y=targetY; elev.stop=elev.nextStop(); elev.phase='OPENING'; elev.t=0;
    }
  } else if(elev.phase==='OPENING'){ elev.t+=dt; if(elev.t>=CONFIG.ELEV_OPEN){elev.phase='OPEN';elev.t=0;} }
  else if(elev.phase==='OPEN'){ elev.t+=dt; if(elev.t>=CONFIG.ELEV_HOLD){elev.phase='CLOSING';elev.t=0;} }
  else if(elev.phase==='CLOSING'){ elev.t+=dt; if(elev.t>=CONFIG.ELEV_CLOSE){ elev.phase='MOVING'; elev.dir*=-1; /* inverter só nos extremos */ } }
}
```

`nextStop()` percorre 0→1→2→3→2→1→0 sem saltar. Passageiros acompanham `elev.y`; `floor` só atualiza no piso atingido.

- [ ] **Step 3: Testes T11/T12/T21 passam → commit**

### Task 3.2: Embarque físico + prioridade de controles + pausa integral

**Files:**
- Modify: `kk.html` (`updatePlayer`, input handling, `loop`)

- [ ] **Step 1: Teste** — embarque só com porta totalmente aberta, personagem no chão na zona da porta; ↑ para policial; ↓ sai durante OPEN; sem reembarque involuntário.
- [ ] **Step 2: Implementar** — controles contextuais só quando a conexão está acessível; pausa congela relógio, elevador, animações, áudio (spec §3.1, §11.5). `startLevel()` reseta elevador/passagens.
- [ ] **Step 3: Commit**

---

## Fase 4 — IA do ladrão + helicóptero (Spec §7, §8, §12.4)

### Task 4.1: Máquina de estados da IA do ladrão

**Files:**
- Modify: `kk.html` (substituir `updateThief`)

**Interfaces:**
- Produces: `thief.aiState ∈ {'RUN_TO_STAIRS','EVADE','RUN_TO_ELEVATOR','WAIT_ELEVATOR','RIDE_ELEVATOR','ON_STAIRS','RUN_TO_HELI','BOARD_HELI'}`, percepção frontal 200 u / traseira 100 u, avaliação a cada 0,15–0,30 s, cooldown de inversão 0,45 s.

- [ ] **Step 1: Testes T13/T14**

```js
test('T14: sem policial bloqueando, ladrão prioriza escadas, não usa elevador', async ({page})=>{ /* ... */ });
test('T13: policial à frente sem escada no lado oposto → inversão + elevador autorizado', async ({page})=>{ /* ... */ });
```

- [ ] **Step 2: Implementar** — grafo com nós de entradas de escada/elevador/heliporto; custo simples e determinístico (distância/velocidade, tempo de escada, espera do elevador, penalidade por cruzar ameaça). Preservar policial mais rápido (180 vs 102→170). Cenários de aceite §7.2.
- [ ] **Step 3: Validar navegação em ambas as paridades de fase (T10)**
- [ ] **Step 4: Commit**

### Task 4.2: Helicóptero — estados e conclusão da perseguição

**Files:**
- Modify: `kk.html`

**Interfaces:**
- Produces: `heliState ∈ {'INACTIVE','APPROACH','READY','BOARDING','DEPARTING','ESCAPED'}`; resgate só após chegada física do ladrão + aeronave pronta + animação de embarque/decolagem.

- [ ] **Step 1: Testes T15/T16/T17**

```js
test('T15: ladrão chega ao telhado longe do helicóptero → NÃO perde vida', async ({page})=>{ /* ... */ });
test('T16: capturar antes de concluir embarque → pontua, avança fase, sem perda', async ({page})=>{ /* ... */ });
test('T17: embarque concluído → exatamente uma perda de vida, sem captura posterior', async ({page})=>{ /* ... */ });
```

- [ ] **Step 2: Implementar** — remover fuga automática por expiração de `heliT` enquanto o ladrão está longe. Tempos: aproximação 1,5 s, embarque 0,8 s, decolagem 0,8 s. Captura possível até concluir o embarque; após, ladrão não capturável e sequência termina com perda única. Congelar relógio durante decolagem.
- [ ] **Step 3–4: Testes passam → commit**

---

## Fase 5 — Obstáculos, itens e curva de dificuldade (Spec §9, §10, §4, §12.5)

### Task 5.1: Contrato comum de obstáculos + geometria/física unificadas

**Files:**
- Modify: `kk.html` (estrutura de `obstacles`, `updateObstacles`, `drawObstacle`, `checkCollisions`)

**Interfaces:**
- Produces: cada obstáculo `{id,type,floor,x,dir,speed,state,t, hit:{w,h}, pose}`; renderização e colisão usam a MESMA geometria; lógica independente de framerate (subpassos/colisão varrida).

- [ ] **Step 1: Testes T18/T19/T20**
- [ ] **Step 2: Implementar** — carrinho com fluxo de aproximação frontal (zona de ativação 240 u, trava a 160 u, teto 135 u/s); bola baixa (raio 9, centro 9–16 u, salto desvia) e bola alta (centro 9–60 u, período 1,35 s, agachar passa); rádio imóvel 25–30 u; biplano base 34 u, topo 48–52 u (agachado 22 u passa). Spawn proibido a <140 u do jogador no mesmo piso, sobre portas/escadas.
- [ ] **Step 3–4: Testes passam → commit**

### Task 5.2: Curva de dificuldade + validador de superabilidade

**Files:**
- Modify: `kk.html` (usar `phaseProfile` em `spawnObstacles`)

- [ ] **Step 1: Teste T20** — fase 30: velocidades limitadas, ondas superáveis, tempo inicial fixo 50 s.
- [ ] **Step 2: Implementar** — tabela §10 via `phaseProfile`; clamp em tudo; limites locais (máx 2 obstáculos simultâneos na zona de reação); validar superabilidade (janela de salto §9.5) antes de densificar.
- [ ] **Step 3: Commit**

---

## Fase 6 — Direção de arte 16-bit procedural (Spec §11, §12.6)

### Task 6.1: Paleta + buffers offscreen + resolução

**Files:**
- Modify: `kk.html` (seção SPR/PAL, `draw()`)

- [ ] **Step 1: Decidir resolução** — comparar buffer interno 960×720 (1,5×) vs 640×480; escolher a mais limpa (spec §11.1). Aumentar resolução NÃO altera velocidade/salto/hitbox.
- [ ] **Step 2: Implementar** — paleta coerente (marinho, azul petróleo, cinzas metálicos, marfim, madeira quente, luz dourada); cachear fundos de piso/vitrines/módulos estáticos em canvas offscreen por fase; `imageSmoothingEnabled=false`.
- [ ] **Step 3: Commit**

### Task 6.2: Personagens (policial, ladrão) — sprites detalhados + animação + inversão

**Files:**
- Modify: `kk.html` (matrizes SPR, `drawChar`)

- [ ] **Step 1: Implementar** — personagens 24×32 a 32×48 px no buffer de arte; policial (boné, uniforme azul, distintivo, cinto, botas) e ladrão (camisa listrada, máscara, saco); corrida 6–8 quadros, salto/subida/queda, agachado, impacto, captura; espelhar horizontalmente pela direção real (não `flip=false` sempre); pés ancorados ao piso; desenho agachado = hitbox.
- [ ] **Step 2: Commit**

### Task 6.3: Cenário por andar + cobertura

**Files:**
- Modify: `kk.html` (`drawFloorBG`, cobertura)

- [ ] **Step 1: Implementar** — identidade por andar (entrada/vestuário, eletrônicos, utilidades/brinquedos, joalheria); vitrines com vidro/reflexos, manequins, letreiros, balcões, pilares, sancas, luminárias, piso texturizado, rodapés, lajes com espessura; substituir parede verde uniforme por módulos variados + paleta por andar. Cobertura: céu, skyline, mureta, ventilação, marcação do heliporto.
- [ ] **Step 2: Commit**

### Task 6.4: Elevador, escadas, obstáculos, itens, helicóptero (sprites)

**Files:**
- Modify: `kk.html`

- [ ] **Step 1: Implementar** — elevador (caixa arquitetônica, portas de duas folhas animadas, painel, indicação de andar/direção; porta fechada onde cabine ausente); escadas (degraus estriados, laterais metálicas, corrimão, patamares; inclinação entre os endpoints da física); carrinho (cesto aramado, rodas girando), bola (gomos, rotação, sombra), rádio (gabinete, mostrador), biplano (hélice animada), saco, joia (facetas, brilho), helicóptero (rotor principal/cauda, sombra, porta).
- [ ] **Step 2: Commit**

### Task 6.5: HUD + efeitos + ordem de camadas

**Files:**
- Modify: `kk.html` (`draw`)

- [ ] **Step 1: Implementar** — fase, pontuação, relógio numérico (`Math.ceil(timeLeft)`), barra temporal, vidas de reserva (distinguir ativa); alerta ≤10 s (cor+pulsação); feedbacks locais `−9 s`/`+9 s`/`+50`/captura/vida extra; ordem cenário→paredes→estrutura→itens/obstáculos/personagens→frontais→efeitos→HUD/minimapa; 60 FPS estável, sem crescimento de memória.
- [ ] **Step 2: Commit**

---

## Fase 7 — Polimento, regressão e entrega (Spec §13, §12.7)

### Task 7.1: Tela inicial + instruções corretas

**Files:**
- Modify: `kk.html` (div `#title`)

- [ ] **Step 1: Implementar** — instruções corretas (controles §2), aparência 16-bit, sem referência a "Atari Style" como estilo atual.
- [ ] **Step 2: Commit**

### Task 7.2: Regressão completa T01–T24

**Files:**
- Modify: `tests/kk.spec.js`

- [ ] **Step 1: Implementar todos os testes T01–T24** (mapear cada ID da spec §13 a um teste; T23 = abrir offline sem requisições externas; T24 = jogar vários níveis/reiniciar sem acúmulo de entidades).
- [ ] **Step 2: Rodar `npx playwright test` → todos passam; nenhum erro no console.**
- [ ] **Step 3: Commit**

### Task 7.3: Playtests + relatório + entrega

**Files:**
- Create: `docs/relatorio-alteracoes.md`

- [ ] **Step 1: Playtest real** — validar níveis 1, 8, 9, 16, 17, 30 (vencíveis por jogador hábil); revisar paridades de escadas; registrar tuning.
- [ ] **Step 2: Escrever relatório** — alterações, parâmetros que precisaram de tuning, comparações visuais antes/depois.
- [ ] **Step 3: Commit final + tag** `git tag v1.0-16bit`

---

## Self-Review (checklist do autor do plano)

**1. Cobertura da spec:**
- §3 (tempo/colisões/vidas) → Fase 1 (Tasks 1.1–1.3). ✓
- §4 (itens/pontuação/economia) → Tasks 1.1, 1.4. ✓
- §5 (escadas/minimapa) → Fase 2. ✓
- §6 (elevador) → Fase 3. ✓
- §7 (IA ladrão) → Task 4.1. ✓
- §8 (helicóptero) → Task 4.2. ✓
- §9 (obstáculos) → Task 5.1. ✓
- §10 (dificuldade) → Task 5.2. ✓
- §11 (arte) → Fase 6. ✓
- §12 (arquitetura/sequência) → fases 0–7 seguem a ordem da §12. ✓
- §13 (T01–T24) → mapeados nas tasks; T01–T24 cobertos (T00a é teste de fundação extra). ✓

**2. Placeholder scan:** os testes T02/T03/T04/T11/T13/T15/T16/T17/T18/T19/T20/T21/T22/T23/T24 estão indicados com o comportamento esperado mas alguns corpos de teste ficaram como comentário `/* ... */`. **Ação:** o executor deve escrever o corpo completo de cada teste a partir do comportamento descrito na spec §13 antes de implementar (TDD). Este plano dá o comportamento e o hook; o corpo exato do teste é escrito na Task correspondente.

**3. Type consistency:** `elev.phase` (string) usado consistentemente; `heliState` string; `stairs` array de objetos `{from,to,side,lowerX,upperX}`; `phaseProfile` retorna `{cartSpeed,planeSpeed,thiefSpeed,ballHighRatio,carts,balls,radios,planes}`. Verificar nomes ao implementar.

**4. Ambiguidade:** a posição exata das escadas (lowerX/upperX) e o zigzag devem ser confirmados no desenho (Task 2.1). A resolução de arte (960×720 vs 640×480) é decisão da Task 6.1.
