# Calibração de Gamepad — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Calibração guiada embutida no jogo: qualquer gamepad conectado vira jogável após uma sequência de calibração de ~10s, salva por controle (`localStorage`), sem quebrar controles padrão.

**Architecture:** Camada de calibração sobre o input existente. `gamepadMap(gp, cal)` ganha argumento opcional `cal` (fontes calibradas OR baseline). Um overlay `#calo` guia o dono por 6 fases (← → ↑ ↓ A Start); uma máquina de fases simples (espera pressão → registra → espera repouso → próxima) roda dentro de `pollGamepad` (determinística nos testes via `T.pollGamepad()`). Mapa salvo em `localStorage['kk-gpmap:'+gp.id]` com schema `{v:1,map,ts}`.

**Tech Stack:** HTML/CSS/JS single-file (`kk.html`), Playwright (suíte `tests/kk.spec.js`).

**Spec:** `docs/superpowers/specs/2026-12-14-gamepad-calibration-design.md`

## Global Constraints

- `kk.html` single-file, zero dependências de runtime, UI pt-BR.
- Suíte verde: 50 hoje → **52** ao final (TGP9 + TGP10 novos; nenhum existente quebrado).
- `gamepadMap(gp)` permanece função pura testável (TGP1 não muda); novo argumento `cal` é opcional.
- Gatilho automático só para gamepad com `id` não-vazio (stub de teste não tem `id` → suíte existente intocada).
- Controles padrão (`mapping:"standard"`, botões 12–15) funcionam sem calibrar (baseline preservado).
- Testes afirmam comportamento real (sem mocks de lógica); output dos testes pristine.

## Review Focus

1. **Valor de repouso do hat (ex. 3.29 no 8BitDo) nunca dispara ação** — TGP9 afirma `restNoTrigger === false`.
2. **Controle padrão funciona sem calibrar** — TGP2 existente (botões 14/15) + TGP9 (`cal=null` → baseline).
3. **Esc pula calibração sem salvar nada** — TGP10 act 0 (overlay fecha, `localStorage` vazio, jogo segue).
4. **`localStorage` corrompido/velho não quebra o jogo** — TGP10 act 3 (fallback gracioso p/ baseline).
5. **Pressão segurada entre fases não gera registro falso** — máquina espera repouso antes da próxima fase; TGP10 dirige pressão→repouso→pressão por fase.

## File Structure

- Modify: `kk.html` — CSS do overlay (após `#msg`, ~l.28); DOM `#calo` (após `<div id="msg">`, ~l.33); `gamepadMap` (~l.211); máquina de fases + `loadCalo/saveCalo/startCalo` (seção INPUT, ~l.207–243); keydown C/Esc (~l.235–242); auto-gatilho em `pollGamepad` (~l.225–234); freeze do loop (`caloOpen`, ~l.2571–2577); seam `KK.test.startCalo` (~l.2584+); hint da tela título (~l.38).
- Modify: `tests/kk.spec.js` — TGP9, TGP10 (ao fim, após TGP7).
- Modify: `README.md`, `roadmap.md` — Task 3 (fechamento pedido pelo dono).
- Keep: `tests/gp-probe.js` (ferramenta de diagnóstico, já commitada em 85ee43f).

---

### Task 1: `gamepadMap(gp, cal)` — fontes calibradas OR baseline

**Files:**
- Modify: `kk.html:211-220` (`gamepadMap`) e `kk.html:2590` (seam `KK.test.gamepadMap`)
- Test: `tests/kk.spec.js` (TGP9, ao fim do arquivo)

**Interfaces:**
- Consumes: nada novo.
- Produces: `gamepadMap(gp, cal)` — `cal: null | {up,down,left,right,jump,pause}`, cada ação `{axes:[[índice,valor]], btns:[índices]}`; regra de eixo: `|axis−valor| < 0.3` dispara; botão: `pressed` dispara; OR com baseline. Seam: `KK.test.gamepadMap(gp, cal)`.

- [ ] **Step 1: Escrever o teste que falha (TGP9)**

```js
test('TGP9: gamepadMap(gp, cal) — fontes calibradas OR baseline; repouso do hat nunca dispara', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(() => {
    const gm = window.KK.test.gamepadMap;
    const mk = () => ({ buttons: Array.from({length:17},()=>({pressed:false,value:0})), axes: Array.from({length:10},()=>0), mapping: '' });
    const out = {};
    // baseline puro (sem calibração)
    let g = mk(); g.buttons[12].pressed = true; out.baseUp = gm(g).up;
    g = mk(); g.axes[0] = -1; out.baseLeft = gm(g).left;
    g = mk(); out.nullCal = gm(g, null);
    // calibração: hat digital no eixo 9 + botões
    const cal = { left:{axes:[[9,-1]],btns:[]}, right:{axes:[[9,0.5]],btns:[]}, up:{axes:[],btns:[13]},
                  down:{axes:[],btns:[]}, jump:{axes:[],btns:[0]}, pause:{axes:[],btns:[9]} };
    g = mk(); g.axes[9] = -1;  out.calLeft = gm(g, cal).left;  out.calLeftNotRight = !gm(g, cal).right;
    g = mk(); g.axes[9] = 0.5; out.calRight = gm(g, cal).right;
    g = mk(); g.axes[9] = 3.29; out.restNoTrigger = gm(g,cal).left||gm(g,cal).right||gm(g,cal).up||gm(g,cal).down;
    g = mk(); g.buttons[13].pressed = true; out.calUp = gm(g, cal).up;
    g = mk(); g.buttons[0].pressed = true; out.calJump = gm(g, cal).jump;
    g = mk(); g.buttons[12].pressed = true; out.calBaseStillUp = gm(g, cal).up; // cal não clobbera baseline
    return out;
  });
  expect(r.baseUp).toBe(true); expect(r.baseLeft).toBe(true);
  expect(r.nullCal.up||r.nullCal.down||r.nullCal.left||r.nullCal.right||r.nullCal.jump||r.nullCal.pause).toBe(false);
  expect(r.calLeft).toBe(true); expect(r.calLeftNotRight).toBe(true); expect(r.calRight).toBe(true);
  expect(r.restNoTrigger).toBe(false);
  expect(r.calUp).toBe(true); expect(r.calJump).toBe(true); expect(r.calBaseStillUp).toBe(true);
});
```

- [ ] **Step 2: Rodar e verificar falha**

Run: `npx playwright test -g "TGP9"`
Expected: FAIL (hoje `gamepadMap` ignora o 2º argumento → `calLeft` etc. falsos).

- [ ] **Step 3: Implementar `gamepadMap(gp, cal)`**

Em `kk.html:211`: assinatura `function gamepadMap(gp, cal){ ... }`. Após o baseline atual (botões 12–15 + eixos 0/1), ORar as fontes calibradas: para cada ação `a` em `['up','down','left','right','jump','pause']`, se `cal && cal[a]`: `o[a] ||= cal[a].btns.some(i=>b(i))` e para cada `[idx,val]` em `cal[a].axes`: `if(Math.abs((gp.axes[idx]||0)-val)<0.3) o[a]=true`. Atualizar seam `KK.test.gamepadMap(gp, cal)` (passar o 2º argumento). Comment pt-BR explicando a regra (hat digital: valor calibrado ±0.3; repouso longe nunca dispara).

- [ ] **Step 4: Rodar suíte completa**

Run: `npx playwright test`
Expected: 51 passed (50 antigas + TGP9).

- [ ] **Step 5: Commit**

```bash
git add kk.html tests/kk.spec.js
git commit -m "feat(gamepad): gamepadMap(gp, cal) — fontes calibradas OR baseline + TGP9"
```

---

### Task 2: Overlay de calibração + máquina de fases + persistência + gatilhos

**Files:**
- Modify: `kk.html` — CSS (~l.28), DOM `#calo` (~l.33), INPUT (~l.207–243), keydown (~l.235–242), `pollGamepad` (~l.225–234), `loop` (~l.2571–2577), seam `KK.test` (~l.2584+), hint título (~l.38)
- Test: `tests/kk.spec.js` (TGP10)

**Interfaces:**
- Consumes: `gamepadMap(gp, cal)` (Task 1); `PAD_STUB` (`tests/kk.spec.js:1471`).
- Produces: `loadCalo(id)→map|null`, `saveCalo(id,map)` (schema `{v:1,map,ts}` em `localStorage['kk-gpmap:'+id]`), `startCalo()` (abre overlay p/ controle atual), máquina de fases (tick em `pollGamepad`), `KK.test.startCalo()`, overlay `#calo` (fechado = `style.display==='none'`), auto-gatilho (title screen + `id` não-vazio + sem mapa salvo), teclas `C`/`Esc`.

- [ ] **Step 1: Escrever o teste que falha (TGP10)**

```js
test('TGP10: calibração completa — fases dirigidas pelo stub, salva por id, runtime usa o mapa; Esc pula; storage corrompido não quebra', async ({ page }) => {
  await page.addInitScript(PAD_STUB);
  await openGame(page);
  // Act 0: Esc pula — nada é salvo
  await page.evaluate(() => { window.__pad.id='TEST-PAD'; window.KK.test.startCalo(); });
  await page.keyboard.press('Escape');
  expect(await page.$eval('#calo', el => el.style.display)).toBe('none');
  expect(await page.evaluate(() => localStorage.getItem('kk-gpmap:TEST-PAD'))).toBeNull();
  // Act 1: fluxo completo — dirige as 6 fases mutando o stub (pressão → tick → repouso → tick)
  const saved = await page.evaluate(async () => {
    const T = window.KK.test;
    window.__pad.axes = Array(10).fill(0); // repouso = 0 (hat indexado em 9)
    const press = async (mut) => { mut(); for(let i=0;i<80;i++) T.pollGamepad(); };
    const release = async () => { window.__pad.axes = Array(10).fill(0);
      window.__pad.buttons.forEach(b=>b.pressed=false); for(let i=0;i<80;i++) T.pollGamepad(); };
    T.startCalo();
    await press(()=>{ window.__pad.axes[9]=-1; }); await release(); // ←
    await press(()=>{ window.__pad.axes[9]=1; });  await release(); // →
    await press(()=>{ window.__pad.axes[9]=-1; window.__pad.axes[1]=-1; }); await release(); // ↑ (eixo 1 < 0)
    await press(()=>{ window.__pad.axes[9]=1; window.__pad.axes[1]=1; });  await release(); // ↓
    await press(()=>{ window.__pad.buttons[0].pressed=true; }); await release(); // A
    await press(()=>{ window.__pad.buttons[9].pressed=true; }); await release(); // Start
    return JSON.parse(localStorage.getItem('kk-gpmap:TEST-PAD'));
  });
  expect(saved.v).toBe(1);
  expect(saved.map.left.axes).toEqual([[9,-1]]);
  expect(saved.map.right.axes).toEqual([[9,1]]);
  expect(saved.map.jump.btns).toEqual([0]);
  expect(saved.map.pause.btns).toEqual([9]);
  // Act 2: runtime usa o mapa salvo — hat calibrado move o policial (baseline não cobriria eixo 9)
  const moved = await page.evaluate(() => {
    const T = window.KK.test; T.reset(); T.freeze(true); T.setTime(50); T.setLives(4);
    T.clearObstaclesProbe(); T.placePlayer(300,0); T.placeThief(1700,0);
    const x0 = T.state().player.x;
    window.__pad.axes[9] = -1; // valor calibrado p/ ←
    T.pollGamepad(); for(let i=0;i<10;i++) T.step(0.016);
    const x1 = T.state().player.x;
    window.__pad.axes[9] = 0; T.pollGamepad(); T.freeze(false);
    return { x0, x1 };
  });
  expect(moved.x1).toBeLessThan(moved.x0);
  // Act 3: storage corrompido → fallback gracioso p/ baseline, sem crash
  await page.evaluate(() => { localStorage.setItem('kk-gpmap:TEST-PAD','{{{corrompido'); });
  const ok = await page.evaluate(() => {
    const T = window.KK.test; T.reset(); T.freeze(true); T.setTime(50); T.setLives(4);
    T.clearObstaclesProbe(); T.placePlayer(300,0); T.placeThief(1700,0);
    window.__pad.axes = Array(10).fill(0); window.__pad.buttons[14].pressed = true; // baseline: D-pad btn 14
    T.pollGamepad(); for(let i=0;i<10;i++) T.step(0.016);
    const x1 = T.state().player.x;
    window.__pad.buttons[14].pressed = false; T.pollGamepad(); T.freeze(false);
    return x1;
  });
  expect(ok).toBeLessThan(300);
});
```

- [ ] **Step 2: Rodar e verificar falha**

Run: `npx playwright test -g "TGP10"`
Expected: FAIL (`startCalo` não existe / `#calo` não existe).

- [ ] **Step 3: Implementar em `kk.html`**

1. **CSS** (após bloco `#msg`, ~l.28): `#calo{position:fixed;inset:0;background:var(--m-navy0);color:var(--m-ivory2);font-family:'Courier New',monospace;display:none;flex-direction:column;align-items:center;justify-content:center;text-align:center;z-index:6;...}` — mesmo visual 16-bit do `#title` (scanlines, bordas). Filhos: `#calo h2` (fase atual, dourado grande), `#calo .det` (feedback do que foi detectado, petrol), `#calo .prog` (FASE n/6), `#calo .hint` (ESC PULA · C RECALIBRA).
2. **DOM** (após `<div id="msg">`, ~l.33): `<div id="calo">…</div>` com os filhos acima.
3. **Persistência**: `loadCalo(id)` → `try{const o=JSON.parse(localStorage.getItem('kk-gpmap:'+id)); return (o&&o.v===1)?o.map:null}catch{return null}`; `saveCalo(id,map)` → grava `{v:1,map,ts:Date.now()}`.
4. **Máquina de fases** (seção INPUT): `const CALO_PHASES=[['← ESQUERDA','left'],['→ DIREITA','right'],['↑ CIMA','up'],['↓ BAIXO','down'],['A — SALTAR','jump'],['START — PAUSA','pause']]`; estado `caloOpen`, `caloPi`, `caloRest` (snapshot de eixos+botoes no início), `caloMap` (acumulador `{up:{axes:[],btns:[]},...}`), `caloWaitingRelease`. `caloTick()` (chamada de `pollGamepad` quando `caloOpen`): sem gamepad conectado → mostra "AGUARDANDO CONTROLE…"; senão: se `!caloWaitingRelease`: diff vs `caloRest` (eixo |Δ|>0.05 ou botão pressionado) → registra em `caloMap[fase]` (axes: `[idx, valor]`; btns: `[idx]`), mostra feedback "detectado: …", `caloWaitingRelease=true`; se `caloWaitingRelease`: tudo de volta ao repouso (eixos |Δ|≤0.05 e nenhum botão pressionado) → `caloPi++`, atualiza label; `caloPi>=6` → `saveCalo(id,caloMap)`, fecha overlay, `showMsg('CONTROLE CALIBRADO',1.5)`.
5. **`startCalo()`**: abre overlay (`display:flex`), reseta estado (`caloPi=0`, `caloMap` vazio, `caloWaitingRelease=false`, `caloRest=null` — capturado no primeiro tick com gamepad visível).
6. **Integração**: `pollGamepad` chama `caloTick()` quando `caloOpen`; `gamepadMap` passa a receber `loadCalo(g.id)` (carrega o mapa do controle atual — `pollGamepad` já escolhe o primeiro conectado); auto-gatilho em `pollGamepad`: `if(!caloOpen && state==='title' && g && g.id && !loadCalo(g.id)) startCalo()`; keydown: `g/G`… **não** — tecla `C`/`c` → `startCalo()`; `Escape` → se `caloOpen`: fecha sem salvar (e não encerra o jogo); `loop`: `if(!manualClock && !caloOpen) stepSim(dt)` (congelar jogo durante calibração).
7. **Hint título** (~l.38): acrescentar "· **C** calibra controle novo/estranho".
8. **Seam**: `KK.test.startCalo(){ startCalo(); }`.

- [ ] **Step 4: Rodar suíte completa**

Run: `npx playwright test`
Expected: 52 passed.

- [ ] **Step 5: Commit**

```bash
git add kk.html tests/kk.spec.js
git commit -m "feat(gamepad): overlay de calibração guiada (qualquer controle) + persistência por gamepad.id + TGP10"
```

---

### Task 3: Fechamento — README detalhado, roadmap, publicação

**Files:**
- Modify: `README.md`, `roadmap.md`, `.gitignore` (se necessário)

**Interfaces:**
- Consumes: tudo das Tasks 1–2.
- Produces: docs atualizados; push GitHub (main + tag `v1.2-calo`); deploy VPS verificado; playtest do dono solicitado.

- [ ] **Step 1: README detalhado** — seção Controles: tabela com gamepad (D-pad/analógico, A, Start) + linha de calibração (`C` calibra qualquer controle; salva por controle); Desenvolvimento: contagem de testes 52; Estrutura: atualizar; Notas técnicas: tag `v1.2-calo`, menção à calibração (localStorage por `gamepad.id`).
- [ ] **Step 2: roadmap.md** — novo item "5. Calibração de gamepad — ✅ FEITO (v1.2)" com commits, contagem 52/52 e evidência da sondagem (mapping:"", eixo 9 hat repouso 3.29); atualizar baseline (v1.2) e contagens dos itens 1–2 (51→52 onde aplicável).
- [ ] **Step 3: `.gitignore`** — garantir `test-results/` ignorado (hoje aparece untracked).
- [ ] **Step 4: Commit docs** — `git commit -m "docs: README detalhado + roadmap v1.2 (calibração de gamepad)"`.
- [ ] **Step 5: Publicar** — `git push origin main` + tag `v1.2-calo` (criar e push); deploy VPS (`scp kk.html VPS:/opt/casa-girassois/site/armelfelipe/kk/index.html`); verificação: md5 local == remoto + smoke `https://armelfelipe.com.br/kk/`.
- [ ] **Step 6: Playtest do dono** — pedir: abrir o jogo (hard refresh), calibrar com `C` (ou auto na tela título), testar D-pad (mover ←→↑↓), agachar (não travar mais), elevador. Reportar qualquer resíduo.

---

## Self-Review (rodado pelo autor do plano)

1. **Spec coverage:** gatilho automático (Task 2.6), overlay 6 fases (2.1–2.4), persistência por id (2.3), baseline OR calibrado (Task 1), C/Esc (2.6), freeze do jogo (2.6), README/roadmap/GitHub (Task 3), gp-probe mantido (já commitado). Coberto.
2. **Step scan:** cada step = uma ação verificável; corpos de código só onde o teste não determina (máquina de fases tem algoritmo descrito).
3. **Type consistency:** `cal` = `{ação:{axes:[[i,v]],btns:[i]}}` igual em TGP9/TGP10/`gamepadMap`; schema storage `{v:1,map,ts}` igual em TGP10 e `loadCalo/saveCalo`; overlay fechado = `display:'none'` (TGP10 act 0 ↔ implementação).
4. **Review Focus:** 5 itens, cada um pinado por teste (TGP9: itens 1–2; TGP10: itens 3–5; item 2 também TGP2 existente).
5. **Proportion:** plano ~compacto; código só em testes (contrato) e assinaturas.