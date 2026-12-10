const { test, expect } = require('@playwright/test');
const { openGame } = require('./helpers');

test('T00-smoke: harness carrega o jogo e window.KK existe', async ({ page }) => {
  await openGame(page);
  const kk = await page.evaluate(() => ({
    defined: typeof window.KK === 'object' && window.KK !== null,
    state: window.KK && window.KK.state,
  }));
  expect(kk.defined).toBe(true);
  expect(kk.state).toBe('title');
});

test('T00a: RNG semeado é determinístico', async ({ page }) => {
  await openGame(page);
  const a = await page.evaluate(() => { window.KK.test.seed(42); window.KK.test.reset(); return window.KK.test.state().obstacles.length; });
  const b = await page.evaluate(() => { window.KK.test.seed(42); window.KK.test.reset(); return window.KK.test.state().obstacles.length; });
  expect(a).toBe(b);
});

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
  expect(r.two).toBe(4); // sem prêmio repetido ao cruzar o mesmo limiar
  // reforço (carry-forward T0.2): provar o +1 real com vidas abaixo do teto
  const r2 = await page.evaluate(() => { window.KK.test.reset(); window.KK.test.setLives(3);
    window.KK.test.setScore(9980); window.KK.test.addScoreProbe(50);
    return window.KK.test.state().lives; });
  expect(r2).toBe(4);
});

/* ============ Tarefa 1.2: matriz de colisões (SPEC §3.2) ============ */

test('T01: colisão com carrinho desconta 9s, não reseta', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(() => { window.KK.test.reset(); window.KK.test.setTime(30); window.KK.test.setLives(4);
    window.KK.test.placePlayer(300,0); window.KK.test.spawnObstacleProbe('cart',0,310);
    window.KK.test.step(0.016); window.KK.test.step(0.016);
    return {t:window.KK.test.state().timeLeft, lives:window.KK.test.state().lives, level:window.KK.test.state().level};});
  expect(Math.round(r.t)).toBe(21); expect(r.lives).toBe(4); expect(r.level).toBe(1);
});

test('T02: contato prolongado com rádio só penaliza uma vez até separar', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(() => {
    const T = window.KK.test;
    T.reset(); T.seed(7); T.setTime(50); T.setLives(4);
    T.clearObstaclesProbe(); T.placePlayer(320,0); T.spawnObstacleProbe('radio',0,320);
    T.step(0.016);                       // primeiro contato → −9 s
    const t1 = T.state().timeLeft;
    for (let i=0;i<124;i++) T.step(0.016); // contato contínuo por 2 s no total
    const s = T.state();
    const t2 = s.timeLeft;
    T.placePlayer(620,0); T.step(0.016); T.step(0.016); // separação física → contato liberado
    const tSep = T.state().timeLeft;
    T.placePlayer(320,0); T.step(0.016); // novo contato → penaliza de novo
    const t3 = T.state().timeLeft;
    return { t1, t2, tSep, t3, lives:T.state().lives, level:T.state().level };
  });
  expect(Math.round(r.t1)).toBe(41);   // 50 − 9 (uma única penalidade no contato inicial)
  expect(Math.round(r.t2)).toBe(39);   // 2 s de contato contínuo: só o decréscimo natural, sem nova penalidade
  expect(Math.round(r.tSep)).toBe(39); // separação: tempo só decrementa naturalmente
  expect(Math.round(r.t3)).toBe(30);   // separar e tocar de novo volta a penalizar
  expect(r.lives).toBe(4); expect(r.level).toBe(1);
});

test('T03: colisão com 8s → tempo 0, uma vida perdida, tentativa reinicia com 50s', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(() => {
    const T = window.KK.test;
    T.reset(); T.seed(11); T.setTime(8); T.setLives(4);
    T.clearObstaclesProbe(); T.placePlayer(300,0); T.spawnObstacleProbe('cart',0,310);
    T.step(0.016);                       // colisão → tempo 0 → exatamente uma perda de vida
    const s1 = T.state();
    for (let i=0;i<60;i++) T.step(0.016); // ~1 s após o reinício da tentativa
    const s2 = T.state();
    return { t1:s1.timeLeft, lives1:s1.lives, px1:s1.player.x, t2:s2.timeLeft, lives2:s2.lives, level:s2.level };
  });
  expect(r.lives1).toBe(3);               // exatamente uma vida perdida
  expect(Math.round(r.t1)).toBe(50);      // tentativa reinicia com 50 s
  expect(r.px1).toBe(960);                // policial reposicionado no elevador (startLevel)
  expect(r.lives2).toBe(3);               // sem perdas em cascata no tick seguinte
  expect(r.level).toBe(1);                 // fase preservada
});

test('T04: biplano em pé perde vida (PLANE_FATAL), agachado passa, modo não letal desconta 9s', async ({ page }) => {
  await openGame(page);
  // A) em pé → PLANE_FATAL=true → perde vida
  const a = await page.evaluate(() => {
    const T = window.KK.test;
    T.reset(); T.seed(13); T.setLives(4); T.setTime(50);
    T.clearObstaclesProbe(); T.placePlayer(300,0); T.spawnObstacleProbe('plane',0,300);
    T.step(0.016);
    const s = T.state();
    return { lives:s.lives, t:s.timeLeft, level:s.level, px:s.player.x };
  });
  expect(a.lives).toBe(3); expect(Math.round(a.t)).toBe(50); expect(a.level).toBe(1); expect(a.px).toBe(960);
  // B) agachado → atravessa o biplano, nenhuma perda
  const b = await page.evaluate(() => {
    const T = window.KK.test;
    T.reset(); T.setLives(4); T.setTime(50);
    T.setKey('ArrowDown',true);
    T.clearObstaclesProbe(); T.placePlayer(320,0); T.spawnObstacleProbe('plane',0,320);
    T.step(0.016);
    const crouched = T.state().player.crouch;
    for (let i=0;i<60;i++) T.step(0.016); // ~1 s sob o biplano, agachado
    const s = T.state();
    T.setKey('ArrowDown',false);
    return { crouched, lives:s.lives, t:s.timeLeft };
  });
  expect(b.crouched).toBe(true); expect(b.lives).toBe(4); expect(Math.round(b.t)).toBe(49);
  // C) PLANE_FATAL=false → biplano vira obstáculo comum (−9 s, sem perda de vida)
  const c = await page.evaluate(() => {
    const T = window.KK.test;
    T.reset(); T.setLives(4); T.setTime(50);
    T.setConfigProbe('PLANE_FATAL',false);
    T.clearObstaclesProbe(); T.placePlayer(300,0); T.spawnObstacleProbe('plane',0,300);
    T.step(0.016);
    const s = T.state();
    T.setConfigProbe('PLANE_FATAL',true);
    return { lives:s.lives, t:s.timeLeft };
  });
  expect(c.lives).toBe(4); expect(Math.round(c.t)).toBe(41); // 50 − 9
});

/* ============ Tarefa 1.3: resolveAttempt — evento terminal único + transições ============ */

test('T09: morrer na fase 6 reinicia fase 6, preserva score', async ({page})=>{
  await openGame(page);
  const r=await page.evaluate(()=>{ window.KK.test.reset(); window.KK.test.setLevel(6); window.KK.test.setScore(1234);
    window.KK.test.setTime(0.001); window.KK.test.step(0.02);
    return window.KK.test.state();});
  expect(r.level).toBe(6); expect(r.score).toBe(1234); expect(Math.round(r.timeLeft)).toBe(50);
});

test('T22: captura e perda de vida no mesmo frame → um único desfecho', async ({page})=>{
  await openGame(page);
  const r=await page.evaluate(()=>{
    const T=window.KK.test;
    T.reset(); T.seed(5); T.setLives(1); T.setTime(0.001);
    T.clearObstaclesProbe(); T.placePlayer(320,0); T.placeThief(320,0);
    T.step(0.016); // mesmo tick: tempo zera (perda de vida) E captura é possível
    const s=T.state();
    return {state:s.state, level:s.level, lives:s.lives, score:s.score};
  });
  // Desempate (§12): tempo zerado prevalece → endGame; a captura do mesmo tick é bloqueada pela guarda
  expect(r.state).toBe('gameover');
  expect(r.level).toBe(1);   // sem a guarda, o capture do mesmo tick faria level++ → 2 após endGame
  expect(r.lives).toBe(4);   // endGame repõe vidas para a próxima partida
  expect(r.score).toBe(0);   // endGame zera a pontuação; nenhum desfecho extra no mesmo tick
});

test('T22b: captura pontua via captureScore, avança fase e reinicia com 50s', async ({page})=>{
  await openGame(page);
  const r=await page.evaluate(()=>{
    const T=window.KK.test;
    T.reset(); T.seed(3); T.setLives(4); T.setLevel(1); T.setTime(30);
    T.clearObstaclesProbe(); T.placePlayer(320,0); T.placeThief(320,0);
    T.step(0.016);
    const s=T.state();
    return {state:s.state, score:s.score, level:s.level, lives:s.lives, t:s.timeLeft};
  });
  expect(r.state).toBe('playing');
  expect(r.score).toBe(3000);          // captureScore(30,1)=100×30 (mesma fonte do T07)
  expect(r.level).toBe(2);             // captura avança fase
  expect(r.lives).toBe(4);             // captura não custa vida
  expect(Math.round(r.t)).toBe(50);    // tentativa reinicia com 50 s
});
