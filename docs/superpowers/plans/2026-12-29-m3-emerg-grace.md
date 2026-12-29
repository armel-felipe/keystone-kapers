# M3 — Graça pós-emergência Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dar ~0,35 s de invulnerabilidade ao policial ao emergir de escada/elevador, eliminando o caso M3 (colisão real no tick de chegada = morte aparente).

**Architecture:** Reuso do mecanismo `invulnT` existente: nos dois pontos onde `player.mode` volta a `'walk'` (fim de ramp ~linha 1040; saída do elevador ~linha 1051), definir `invulnT=Math.max(invulnT,CONFIG.EMERG_GRACE)` com `CONFIG.EMERG_GRACE=0.35`. `applyHit` já bloqueia todo hit (inclusive biplano letal) quando `invulnT>0`, e o decaimento já existe em `stepSim`. Ordem do `stepSim` (`updatePlayer` → `checkCollisions`) garante que a graça vale no próprio tick de chegada.

**Tech Stack:** `kk.html` single-file (vanilla JS) + Playwright (`tests/kk.spec.js`, harness `T.*` probes + `T.step` manual clock).

**Spec:** `docs/superpowers/specs/2026-12-29-m3-emerg-grace-design.md` (design aprovado pelo dono; escopo de origem: `roadmap.md` §7 — item "Pendente/M3").

## Global Constraints

- `kk.html` single-file, zero dependências de runtime, UI pt-BR.
- NÃO alterar física do pulo, hitboxes, dano/penalidade dos obstáculos, timer, IA ou regras de captura/fuga — só a janela de graça (escopo §7).
- Sem feedback visual da graça (`blinkT` intocado).
- Início de tentativa (`startLevel`/`placePlayer`) NÃO ganha graça.
- Suíte atual **68/68** verde; ao final **69/69** (T04e novo).
- Versão: **v1.7.1** (dono aprovou no design).

## Review Focus

1. Emergir com invulnerabilidade de hit já ativa (0,75 s) → `max()` estende resto menor até 0,35 e nunca encurta um maior. → Task 1, parte D do T04e.
2. Graça NÃO existe fora dos dois pontos de emergência (reset de tentativa, caminhada normal). → Task 1, asserção inicial `invulnT===0` pós-reset + regressões T01–T09/T04c/T04d na suíte.
3. Obstáculos comuns também inertes durante a graça (efeito colateral do reuso — por design). → Task 1, asserção de `timeLeft` inalterado com carrinho sobreposto durante a graça.
4. Saída do elevador é o segundo ponto de emergência e também tem graça. → Task 1, parte C do T04e.
5. Expiração da graça é determinística por ticks (decaimento `dt` em `stepSim`, não relógio de parede). → Task 1, parte B (step até `invulnT<=0`, re-spawn, hit aplica).

---

### Task 1: Graça nos pontos de emergência + T04e (RED→GREEN)

**Files:**
- Modify: `kk.html` — CONFIG (~linha 119, junto de `INVULN:0.75`); emergência ramp (~linha 1040); saída elevador (~linha 1051)
- Test: `tests/kk.spec.js` — append `T04e` após `T04d` (~linha 297)

**Interfaces:**
- Consumes: probes existentes `KK.test` — `reset()`, `seed(n)`, `freeze(bool)`, `setLevel(n)`, `setLives(n)`, `setTime(s)`, `placePlayer(x,floor)`, `spawnObstacleProbe(type,floor,x,opts)`, `clearObstaclesProbe()`, `setKey(key,bool)`, `step(dt)`, `state()` (expõe `invulnT`, `lives`, `timeLeft`, `score`…). Padrões de teste: T04c (escada), T04d (biplano), T21 (elevador).
- Produces: `CONFIG.EMERG_GRACE` (number = 0.35). Nenhum probe novo é necessário.

- [ ] **Step 1: Escrever o teste falhando T04e**

Append em `tests/kk.spec.js` (após T04d). Estrutura — um `page.evaluate` com quatro partes,
harness `T.*` (congelar relógio + `T.step(0.016)` para determinismo):

```js
/* T04e (§7 M3 — v1.7.1): graça pós-emergência de escada/elevador (~0,35 s via invulnT).
   A) biplano pré-posicionado no ponto de chegada da escada: SobrevIVE ao tick de chegada
   (lives 4) e invulnT>0 logo após emergir. B) comum (carrinho) sobreposto durante a graça:
   timeLeft NÃO cai; graça expirada + biplano no jogador: hit aplica (lives 3).
   C) saída do elevador com biplano no ponto: sobrevive + invulnT>0.
   D) max(): invulnT 0,75 de hit recente encurtada p/ ~0,25 na emergência → estendida a 0,35
   (nunca encurta um valor maior). Invariante: pós-reset invulnT===0 (graça só na emergência). */
test('T04e: graça pós-emergência de escada/elevador (~0,35 s) bloqueia hit no tick de chegada', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(() => {
    const T = window.KK.test;
    const out = {};
    const setup = lv => { T.reset(); T.seed(23); T.freeze(true); T.setLevel(lv);
      T.clearObstaclesProbe(); T.setLives(4); T.setTime(60); };
    // D0: invariante — reset zera invulnT (graça NÃO é estado global)
    setup(6); out.resetInvuln = T.state().invulnT;
    // A: escada — subir com biplano pré-posicionado no ponto de chegada (fórmula linha 1038:
    //    subida percorre xA→xB; xB = rampX-14*sg; sg = rampX<ELEV_X?1:-1; piso = rampTo).
    //    Direcionar via setKey (padrão T04c); step até player.mode voltar a 'walk'.
    //    Afirmar: lives===4 (biplano não matou no tick de chegada) && invulnT>0.
    // B: durante a graça, spawnObstacleProbe('cart', floor, player.x) → step 2 ticks →
    //    timeLeft===60 (comum also inerte). Depois: step até invulnT<=0; clearObstaclesProbe();
    //    spawnObstacleProbe('plane', floor, player.x); step(0.016) → lives===3.
    // C: elevador (padrão T21): embarcar, aguardar phase OPEN, ↓ desembarcar com biplano
    //    spawnado no ponto de saída → lives===4 && invulnT>0.
    // D: spawnObstacleProbe('cart',0,player.x) → hit (invulnT=0,75, timeLeft 51);
    //    step ~0,5 s (invulnT resta ~0,25); emergir de uma escada → invulnT>0,3 (estendida),
    //    nunca < 0,25 (max() não encurta).
    T.freeze(false);
    return out;
  });
  expect(r.resetInvuln).toBe(0);
  // + asserções A/B/C/D com mensagens explícitas (lives, invulnT, timeLeft)
});
```

(O implementador fixa a geometria exata — coluna da escada no nível 6 via T04c, `xELEV`/T21 — e
escreve as asserções completas no estilo T04c/T04d; o esqueleto acima decide o QUE, não o COMO.)

- [ ] **Step 2: Rodar o teste e verificar que FALHA**

Run: `npx playwright test -g "T04e" --reporter=line`
Expected: FAIL — `invulnT===0` na emergência (parte A/D) e/ou `lives===3` no tick de chegada (antes do fix, o biplano mata).

- [ ] **Step 3: Implementar a graça**

1. `kk.html` CONFIG (~linha 119): acrescer `EMERG_GRACE:0.35` junto de `INVULN:0.75`:
   `LIVES_MAX:4, LIFE_EVERY:10000, INVULN:0.75, EMERG_GRACE:0.35, PLANE_FATAL:true,`
2. Emergência ramp (~linha 1040), dentro do `if(player.rampT>=1){...}` existente, após
   `player.mode='walk';player.grounded=true;`:
   `invulnT=Math.max(invulnT,CONFIG.EMERG_GRACE); // §7 M3 (v1.7.1): grace pós-emergência — bloqueia hit no tick de chegada (applyHit respeita invulnT; max() não encurta invulnerabilidade maior)`
3. Saída do elevador (~linha 1051), dentro do `if(downNow&&!prevDown&&elev.phase==='OPEN'){...}`,
   após `player.mode='walk';player.grounded=true;`: mesma linha (mesmo comentário).

- [ ] **Step 4: Rodar T04e e a suíte completa**

Run: `npx playwright test -g "T04e" --reporter=line` → PASS
Run: `npx playwright test --reporter=line` → **69/69** verde (T04c/T04d/T01–T09 e demais regressões intactas).

- [ ] **Step 5: Commit**

```bash
git add kk.html tests/kk.spec.js
git commit -m "fix(m3): grace pós-emergência de escada/elevador (~0,35 s via invulnT) — bloqueia hit no tick de chegada (roadmap §7 M3)"
```

---

### Task 2: Versão v1.7.1 + documentação

**Files:**
- Modify: `kk.html` (`KK_VERSION` ~linha 113), `CHANGELOG.md`, `SPEC_Keystone_Kapers_16bit.md` (§2 regras + §3.2 matriz de colisões), `README.md` (bullet de regras), `roadmap.md` (§7: item Pendente/M3 → resolvido)

**Interfaces:**
- Consumes: `CONFIG.EMERG_GRACE=0.35` e o comportamento do T04e (Task 1).
- Produces: release v1.7.1 (tag/release/deploy só a pedido explícito do dono).

- [ ] **Step 1: Bump de versão**

`kk.html`: `const KK_VERSION='v1.7.0';` → `const KK_VERSION='v1.7.1';`

- [ ] **Step 2: CHANGELOG**

Entrada `## [v1.7.1] — 2026-12-29` acima de `[v1.7.0]`: **Corrigido** — morte aparente M3 (§7):
graça pós-emergência de escada/elevador (~0,35 s, `CONFIG.EMERG_GRACE`, reusa `invulnT` — bloqueia
hit de qualquer obstáculo, inclusive biplano letal, no tick de chegada); `max()` não encurta
invulnerabilidades maiores; graça invisível (sem blink); Teste T04e; suíte 69/69; física/hitboxes/
regras intactas.

- [ ] **Step 3: SPEC**

§2 (rebras): acrescentar a regra da graça pós-emergência. §3.2 (matriz de colisões): nota de que
`invulnT` também é armado nos pontos de emergência (M3), com o valor 0,35 s.

- [ ] **Step 4: README + roadmap**

README (bullet de regras): 1 linha — emergência de escada/elevador dá ~0,35 s de graça.
roadmap §7: mover o parágrafo "Pendente (não aprovado…)" para resolvido — M3 aprovado pelo dono
(2026-12-29) e implementado na v1.7.1 (referenciar T04e + design doc).

- [ ] **Step 5: Suíte + commit**

Run: `npx playwright test --reporter=line` → **69/69**
```bash
git add kk.html CHANGELOG.md SPEC_Keystone_Kapers_16bit.md README.md roadmap.md
git commit -m "docs(release): v1.7.1 — grace pós-emergência M3 (CHANGELOG, SPEC §2/§3.2, README, roadmap §7)"
```