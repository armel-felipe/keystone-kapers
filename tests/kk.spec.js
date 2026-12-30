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

test('T06: item com 57s satura no teto de 60s e comunica o ganho real', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(() => { window.KK.test.reset(); window.KK.test.setTime(57);
    const before=window.KK.test.state().timeLeft; window.KK.test.grantItemProbe('bag');
    return {before, after:window.KK.test.state().timeLeft}; });
  expect(r.after).toBe(60);
  // caminho real de coleta com saturação: mensagem comunica +3 s efetivos, não 9 s prometidos (SPEC §4)
  const m = await page.evaluate(() => {
    const T=window.KK.test;
    T.reset(); T.seed(23); T.freeze(true); T.setTime(57); T.setLives(4);
    T.clearObstaclesProbe(); T.placePlayer(300,0);
    T.spawnItemProbe('bag',0,300);
    T.step(0.016);
    const msg=document.getElementById('msg').textContent;
    const t=T.state().timeLeft;
    T.freeze(false);
    return {msg, t};
  });
  expect(Math.round(m.t)).toBe(60);      // teto respeitado
  expect(m.msg).toContain('+3 s');       // ganho REAL comunicado, não 9 s
  expect(m.msg).toContain('+50');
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
    const s=window.KK.test.state();
    return {t:s.timeLeft, lives:s.lives, level:s.level, px:s.player.x};});
  expect(Math.round(r.t)).toBe(21); expect(r.lives).toBe(4); expect(r.level).toBe(1);
  expect(r.px).toBe(300); // SPEC §13 T01: "mesma posição/fase, sem reset" — colisão comum não reposiciona o policial
});

test('T02: contato prolongado com rádio só penaliza uma vez até separar', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(() => {
    const T = window.KK.test;
    T.reset(); T.seed(7); T.setTime(60); T.setLives(4);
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
  expect(Math.round(r.t1)).toBe(51);   // 60 − 9 (uma única penalidade no contato inicial)
  expect(Math.round(r.t2)).toBe(49);   // 2 s de contato contínuo: só o decréscimo natural, sem nova penalidade
  expect(Math.round(r.tSep)).toBe(49); // separação: tempo só decrementa naturalmente
  expect(Math.round(r.t3)).toBe(40);   // separar e tocar de novo volta a penalizar
  expect(r.lives).toBe(4); expect(r.level).toBe(1);
});

test('T03: colisão com 8s → tempo 0, uma vida perdida, tentativa reinicia com 60s', async ({ page }) => {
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
  expect(Math.round(r.t1)).toBe(60);      // tentativa reinicia com 60 s
  expect(r.px1).toBe(1870);               // startLevel: policial no canto oposto à escada do piso 0 (fase 1 ímpar: escada à esquerda → policial à direita, BX1-10)
  expect(r.lives2).toBe(3);               // sem perdas em cascata no tick seguinte
  expect(r.level).toBe(1);                 // fase preservada
});

test('T04: biplano em pé perde vida (PLANE_FATAL), agachado passa, modo não letal desconta 9s; patrulha (rota linear, rebate nas extremidades; >180 u/s)', async ({ page }) => {
  await openGame(page);
  // A) em pé → PLANE_FATAL=true → perde vida
  const a = await page.evaluate(() => {
    const T = window.KK.test;
    T.reset(); T.seed(13); T.setLives(4); T.setTime(60);
    T.clearObstaclesProbe(); T.placePlayer(300,0); T.spawnObstacleProbe('plane',0,300);
    T.step(0.016);
    const s = T.state();
    return { lives:s.lives, t:s.timeLeft, level:s.level, px:s.player.x };
  });
  expect(a.lives).toBe(3); expect(Math.round(a.t)).toBe(60); expect(a.level).toBe(1); expect(a.px).toBe(1870); // reset fatal na fase 1 (ímpar): policial no canto oposto à escada do piso 0 (BX1-10)
  // B) agachado → atravessa o biplano, nenhuma perda
  const b = await page.evaluate(() => {
    const T = window.KK.test;
    T.reset(); T.setLives(4); T.setTime(60);
    T.setKey('ArrowDown',true);
    T.clearObstaclesProbe(); T.placePlayer(320,0); T.spawnObstacleProbe('plane',0,320);
    T.step(0.016);
    const crouched = T.state().player.crouch;
    for (let i=0;i<60;i++) T.step(0.016); // ~1 s sob o biplano, agachado
    const s = T.state();
    T.setKey('ArrowDown',false);
    return { crouched, lives:s.lives, t:s.timeLeft };
  });
  expect(b.crouched).toBe(true); expect(b.lives).toBe(4); expect(Math.round(b.t)).toBe(59);
  // C) PLANE_FATAL=false → biplano vira obstáculo comum (−9 s, sem perda de vida)
  const c = await page.evaluate(() => {
    const T = window.KK.test;
    T.reset(); T.setLives(4); T.setTime(60);
    T.setConfigProbe('PLANE_FATAL',false);
    T.clearObstaclesProbe(); T.placePlayer(300,0); T.spawnObstacleProbe('plane',0,300);
    T.step(0.016);
    const s = T.state();
    T.setConfigProbe('PLANE_FATAL',true);
    return { lives:s.lives, t:s.timeLeft };
  });
  expect(c.lives).toBe(4); expect(Math.round(c.t)).toBe(51); // 60 − 9
  // D) Revisão do dono (2026-12-17): o biplano PATRULHA — rota linear em TODOS os pisos, rebate nas
  //    extremidades do prédio e retorna; NÃO persegue o policial. Velocidade >180 mantida.
  //    (A cobertura real de "agachado passa sob o avião" é o cenário B — avião sobreposto ao policial agachado.)
  const d = await page.evaluate(() => {
    const T = window.KK.test;
    T.reset(); T.seed(5); T.setLives(4); T.setTime(60); T.freeze(true);
    T.setKey('ArrowDown', true); // agachado: o teste mede patrulha, não colisão (agachado passa sob o avião)
    T.clearObstaclesProbe(); T.placePlayer(300, 0); T.spawnObstacleProbe('plane', 0, 1500);
    const p0 = T.state().obstacles.find(o => o.type === 'plane');
    const speed0 = p0.speed;
    for (let i = 0; i < 30; i++) T.step(0.016); // ~0,48 s: o avião percorre ~speed×0,48 u para a DIREITA (afastando do policial)
    const p1 = T.state().obstacles.find(o => o.type === 'plane');
    const livesAfter = T.state().lives;
    // Rebote: avião junto à extremidade direita (BX1-24=1856) com dir=+1 → bate na extremidade, inverte (dir=-1) e retorna
    T.clearObstaclesProbe(); T.spawnObstacleProbe('plane', 0, 1850);
    for (let i = 0; i < 30; i++) T.step(0.016);
    const p2 = T.state().obstacles.find(o => o.type === 'plane');
    T.setKey('ArrowDown', false);
    T.freeze(false);
    return { speed0, x0: p0.x, x1: p1.x, dir1: p1.dir, livesAfter, x2: p2.x, dir2: p2.dir };
  });
  expect(d.speed0).toBeGreaterThan(180);  // biplano voa MAIS rápido que o policial (OFF_SPEED=180)
  expect(d.x1).toBeGreaterThan(d.x0);     // patrulha: move para a direita (afastando do policial em 300), NÃO persegue
  expect(d.x1).toBeCloseTo(d.x0 + d.speed0 * 0.48, 0); // movimento linear: ≈ speed×0,48 s
  expect(d.dir1).toBe(1);                 // não inverte direção para o policial (não persegue)
  expect(d.livesAfter).toBe(4);            // sanity: nenhuma perda neste cenário (avião se afasta do policial); "agachado passa" de fato = cenário B
  expect(d.dir2).toBe(-1);                 // bate na extremidade direita (BX1-24=1856) e inverte
  expect(d.x2).toBeLessThan(1850);         // retorna: deslocamento líquido para a esquerda após o rebote
});

test('T04c: ↓ agacha quando não inicia uma descida; descidas válidas continuam funcionando', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(() => {
    const T = window.KK.test;
    const resetAt = (x, floor) => {
      for (const key of ['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', ' ']) T.setKey(key, false);
      T.reset(); T.freeze(true); T.setLevel(6);
      T.clearObstaclesProbe(); T.setLives(4); T.setTime(60);
      T.placeThief(100, 3); T.placePlayer(x, floor);
    };

    // Piso 0: há uma coluna de subida, mas ↓ não desce; deve agachar sob o avião.
    resetAt(300, 0);
    const floor0Stair = T.state().stairs.find(s => s.from === 0);
    T.placePlayer(floor0Stair.lowerX, 0);
    T.spawnObstacleProbe('plane', 0, floor0Stair.lowerX - 300, { dir: 1 });
    T.setKey('ArrowDown', true);
    T.step(0.016);
    const crouchedAtFloor0 = T.state().player.crouch;
    for (let i = 1; i < 120; i++) {
      T.step(0.016);
    }
    const planeLives = T.state().lives;

    // Coluna de partida do andar 2: ↓ não usa a escada que sobe dali.
    resetAt(1840, 2); T.setKey('ArrowDown', true); T.step(0.016);
    const departureColumn = T.state();

    // Coluna de chegada do andar 2: ↓ inicia a descida e não deve agachar.
    const downColumn = departureColumn.stairs.find(s => s.to === 2).lowerX;
    resetAt(downColumn, 2); T.setKey('ArrowDown', true); T.step(0.016);
    const validDescent = T.state();

    // Telhado comprometido: ↓ não pode descer, então continua disponível para agachar.
    resetAt(80, 4); T.setKey('ArrowDown', true); T.step(0.016);
    const roof = T.state();
    T.freeze(false);
    return {
      crouchedAtFloor0, planeLives,
      departureCrouched: departureColumn.player.crouch,
      departureFloor: departureColumn.player.floor,
      validDescentCrouched: validDescent.player.crouch,
      validDescentMode: validDescent.player.mode,
      roofCrouched: roof.player.crouch,
      roofFloor: roof.player.floor,
      roofMode: roof.player.mode,
    };
  });
  expect(r.crouchedAtFloor0).toBe(true);
  expect(r.planeLives).toBe(4);
  expect(r.departureCrouched).toBe(true);
  expect(r.departureFloor).toBe(2);
  expect(r.validDescentCrouched).toBe(false);
  expect(r.validDescentMode).toBe('ramp');
  expect(r.roofCrouched).toBe(true);
  expect(r.roofFloor).toBe(4);
  expect(r.roofMode).toBe('walk');
});

test('T04d: aviso de aproximação do biplano (1× por aproximação, só mesmo piso) + ajuda diz que pular não salva', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(() => {
    const T = window.KK.test;
    const msgEl = () => document.getElementById('msg').textContent;
    const clearKeys = () => { for (const key of ['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', ' ']) T.setKey(key, false); };
    const setup = () => {
      clearKeys();
      T.reset(); T.freeze(true); T.setLevel(6);
      T.clearObstaclesProbe(); T.setLives(4); T.setTime(60);
      T.placeThief(100, 3); T.placePlayer(900, 0);
      T.setKey('ArrowDown', true); // agachado: o biplano passa por cima (mede-se o aviso, não a colisão)
    };
    // Conta transições para a mensagem conter "BIPLANO"; após o 1º aviso, observa mais `windowAfter` ticks.
    const countWarnings = (maxTicks, windowAfter) => {
      let first = -1, transitions = 0, prev = false;
      for (let i = 0; i < maxTicks; i++) {
        T.step(0.016);
        const has = msgEl().includes('BIPLANO');
        if (has && !prev) { transitions++; if (first < 0) first = i; }
        prev = has;
        if (first >= 0 && i >= first + windowAfter) break;
      }
      clearKeys();
      return { first, transitions, lives: T.state().lives };
    };
    // A) mesmo piso: biplano a 400u vindo em direção ao policial → aviso dispara e NÃO repete na janela
    setup();
    T.spawnObstacleProbe('plane', 0, 1300, { dir: -1 });
    const sameFloor = countWarnings(400, 60);
    // B) outro piso: mesmo trajeto no andar 1 → nenhum aviso no andar 0
    setup();
    T.spawnObstacleProbe('plane', 1, 1300, { dir: -1 });
    const otherFloor = countWarnings(260, 60);
    T.freeze(false);
    return { sameFloor, otherFloor };
  });
  expect(r.sameFloor.first).toBeGreaterThanOrEqual(0); // avisou ao entrar a ~240u
  expect(r.sameFloor.transitions).toBe(1);             // 1× por aproximação (sem re-disparo na janela)
  expect(r.sameFloor.lives).toBe(4);                   // agachado: sobreviveu (aviso não matou nem colidiu)
  expect(r.otherFloor.first).toBe(-1);                 // biplano em outro piso não avisa
  expect(r.otherFloor.transitions).toBe(0);
  const help = await page.evaluate(() => Array.from(document.querySelectorAll('#title p')).map(p => p.textContent).join(' '));
  expect(help).toContain('pular não salva');
});

/* T04e (§7 M3 — v1.7.1): graça pós-emergência de escada/elevador (~0,35 s via invulnT).
   A) biplano pré-posicionado no ponto de chegada da escada: sobrevive ao tick de chegada
   (lives 4) e invulnT>0 logo após emergir. B) comum (carrinho) sobreposto durante a graça:
   timeLeft só decaio do relógio (sem penalidade −9 s); graça expirada + biplano no jogador:
   hit aplica (lives 3). C) saída do elevador com biplano no ponto: sobrevive + invulnT>0.
   D) max(): resto decaído (<0,3) estendido a ~0,35 na emergência; resto maior (≈0,72) NUNCA
   encurtado. Invariante: pós-reset invulnT===0 (graça só nos pontos de emergência). */
test('T04e: graça pós-emergência de escada/elevador (~0,35 s) bloqueia hit no tick de chegada', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(() => {
    const T = window.KK.test;
    const out = {};
    const clearKeys = () => { for (const key of ['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', ' ']) T.setKey(key, false); };
    const setup = () => {
      clearKeys();
      T.reset(); T.seed(23); T.freeze(true); T.setLevel(6);
      T.clearObstaclesProbe(); T.setLives(4); T.setTime(60);
      T.placeThief(100, 3); // ladrão longe: sem captura interferindo
      T.step(0.016);        // sincroniza prevUp/prevDown (bordas de ↑/↓)
    };
    // D0: invariante — reset zera invulnT (graça NÃO é estado global)
    setup();
    out.resetInvuln = T.state().invulnT;

    // A: escada — subir com biplano pré-posicionado no ponto de chegada (fórmula linha 1038:
    //    subida percorre xA→xB; xB = rampX−14·sg; sg = rampX<ELEV_X?1:-1; piso = rampTo).
    //    Ramp = 0,5 s (32 ticks a 0,016): biplano spawnado 3 ticks antes da chegada → no tick de
    //    chegada (mode volta a 'walk') o biplano ainda sobrepõe o policial (|Δx|≈9,5 < 20).
    setup();
    const st0 = T.state().stairs.find(s => s.from === 0);
    const arrivalX = st0.lowerX - 14 * (st0.lowerX < 960 ? 1 : -1);
    T.placePlayer(st0.lowerX, 0);
    T.setKey('ArrowUp', true);
    let arrived = -1;
    for (let i = 1; i <= 40; i++) {
      T.step(0.016);
      if (i === 29) T.spawnObstacleProbe('plane', 1, arrivalX, { dir: 1 });
      const s = T.state();
      if (s.player.mode === 'walk' && s.player.floor === 1) { arrived = i; break; }
    }
    out.A_arrived = arrived;
    out.A_lives = T.state().lives;
    out.A_invuln = T.state().invulnT;
    out.A_floor = T.state().player.floor;
    clearKeys();

    // B: durante a graça, carrinho sobreposto → SEM penalidade (−9 s); graça expirada + biplano
    //    no jogador → hit aplica (−1 vida). timeLeft decai só com o relógio (≈0,03 s em 2 ticks).
    const tBefore = T.state().timeLeft;
    out.B_tBefore = tBefore;
    T.spawnObstacleProbe('cart', T.state().player.floor, T.state().player.x);
    T.step(0.016); T.step(0.016);
    out.B_time = T.state().timeLeft;
    out.B_lives = T.state().lives;
    let g = 0; while (T.state().invulnT > 0 && g++ < 60) T.step(0.016);
    out.B_expired = T.state().invulnT <= 0;
    T.clearObstaclesProbe();
    T.spawnObstacleProbe('plane', T.state().player.floor, T.state().player.x, { dir: 1 });
    T.step(0.016);
    out.B_afterPlane = T.state().lives;

    // C: elevador — embarcar (↑ na fase OPEN no andar 0), aguardar a cabine servir o andar 1
    //    (fase OPEN), biplano no ponto de saída (ELEV_X) e ↓ desembarcar → sobrevive + invulnT>0.
    setup();
    T.placePlayer(960, 0);
    T.setKey('ArrowUp', true); T.step(0.016); T.setKey('ArrowUp', false); T.step(0.016);
    out.C_rideMode = T.state().player.mode;
    let g2 = 0;
    while (!(T.state().elev.phase === 'OPEN' && T.state().elev.stop === 1) && g2++ < 600) T.step(0.05);
    out.C_phase = T.state().elev.phase; out.C_stop = T.state().elev.stop;
    T.spawnObstacleProbe('plane', 1, 960, { dir: 1 });
    T.setKey('ArrowDown', true); T.step(0.05); T.setKey('ArrowDown', false);
    out.C_lives = T.state().lives;
    out.C_invuln = T.state().invulnT;
    out.C_floor = T.state().player.floor;
    out.C_mode = T.state().player.mode;
    clearKeys();

    // D: max() — hit comum de referência (invulnT=0,75 + tempo −9 s prova que o hit ocorreu);
    //    (1) resto decaído (<0,3) estendido a ~0,35 na emergência; (2) resto maior (≈0,72)
    //    NUNCA encurtado. Desembarque instantâneo do elevador (boardExit) preserva a ordem.
    const boardExit = () => { // embarca (↑) e desembarca (↓) instantâneo na fase OPEN do andar 0
      T.placePlayer(960, 0);
      T.setKey('ArrowUp', true); T.step(0.016); T.setKey('ArrowUp', false); T.step(0.016);
      T.setKey('ArrowDown', true); T.step(0.016); T.setKey('ArrowDown', false);
    };
    setup();
    T.placePlayer(300, 0);
    T.spawnObstacleProbe('cart', 0, 300);
    T.step(0.016);
    out.D_hitInvuln = T.state().invulnT;
    out.D_hitTime = T.state().timeLeft;
    let g3 = 0; while (T.state().invulnT >= 0.3 && g3++ < 60) T.step(0.016);
    out.D1_remainder = T.state().invulnT;
    boardExit();
    out.D1_invuln = T.state().invulnT;
    setup();
    T.placePlayer(300, 0);
    T.spawnObstacleProbe('cart', 0, 300);
    T.step(0.016);
    boardExit();
    out.D2_invuln = T.state().invulnT;
    clearKeys();

    T.freeze(false);
    return out;
  });
  expect(r.resetInvuln).toBe(0);            // D0: graça não é estado global (reset zera)
  expect(r.A_arrived).toBeGreaterThan(0);   // A: emergiu da escada (piso 1) — sem graça o biplano mata no tick de chegada
  expect(r.A_lives).toBe(4);                // biplano NÃO matou no tick de chegada
  expect(r.A_invuln).toBeGreaterThan(0);    // graça armada na emergência
  expect(r.A_floor).toBe(1);
  expect(r.B_time).toBeGreaterThanOrEqual(r.B_tBefore - 0.05); // comum inerte durante a graça (só relógio)
  expect(r.B_lives).toBe(4);
  expect(r.B_expired).toBe(true);           // graça expira por ticks (decaimento dt, não relógio de parede)
  expect(r.B_afterPlane).toBe(3);           // graça expirada: hit aplica (biplano letal)
  expect(r.C_rideMode).toBe('ride');        // C: pré-condição — embarcou
  expect(r.C_phase).toBe('OPEN');
  expect(r.C_stop).toBe(1);
  expect(r.C_lives).toBe(4);                // biplano NÃO matou no tick de desembarque
  expect(r.C_invuln).toBeGreaterThan(0);    // graça armada na saída do elevador
  expect(r.C_floor).toBe(1);
  expect(r.C_mode).toBe('walk');
  expect(r.D_hitInvuln).toBeGreaterThan(0.7); // hit comum aplica invulnT=0,75 (referência)
  expect(r.D_hitTime).toBeLessThan(52);       // …e a penalidade −9 s (prova que o hit ocorreu)
  expect(r.D1_remainder).toBeLessThan(0.3);   // resto decaído antes da emergência
  expect(r.D1_invuln).toBeGreaterThan(0.3);   // max() estende resto menor até ~0,35
  expect(r.D1_invuln).toBeLessThan(0.36);
  expect(r.D2_invuln).toBeGreaterThan(0.65);  // max() NUNCA encurta invulnerabilidade maior
  expect(r.D2_invuln).toBeLessThan(0.76);
});

test('T04b: policial inicia no canto oposto à escada rolante do piso 0 — ímpar à direita, par à esquerda; ladrão segue em ELEV_X (andar 1)', async ({page})=>{
  await openGame(page);
  const r=await page.evaluate(()=>{
    const T=window.KK.test;
    const out={};
    for(const lv of [1,2]){
      T.reset(); T.freeze(true); T.setLevel(lv);
      const s=T.state();
      out[lv]={px:s.player.x, floor:s.player.floor, tx:s.thief.x, tf:s.thief.floor};
    }
    T.freeze(false);
    return out;
  });
  // fase 1 (ímpar): escada do piso 0 à esquerda (RAMPS[0]=80) → policial no canto direito (BX1-10=1870)
  expect(r[1].px).toBe(1870); expect(r[1].floor).toBe(0);
  // fase 2 (par): escada do piso 0 à direita (RAMPS[1]=1840) → policial no canto esquerdo (BX0+10=50)
  expect(r[2].px).toBe(50); expect(r[2].floor).toBe(0);
  // ladrão inalterado por esta tarefa: ELEV_X=960 no andar 1 (SPEC §2)
  expect(r[1].tx).toBe(960); expect(r[1].tf).toBe(1);
  expect(r[2].tx).toBe(960); expect(r[2].tf).toBe(1);
});

/* ============ Tarefa 1.3: resolveAttempt — evento terminal único + transições ============ */

test('T09: morrer na fase 6 reinicia fase 6, preserva score', async ({page})=>{
  await openGame(page);
  const r=await page.evaluate(()=>{ window.KK.test.reset(); window.KK.test.setLevel(6); window.KK.test.setScore(1234);
    window.KK.test.setTime(0.001); window.KK.test.step(0.02);
    return window.KK.test.state();});
  expect(r.level).toBe(6); expect(r.score).toBe(1234); expect(Math.round(r.timeLeft)).toBe(60);
});

/* ============ Bug "morte estranha" (dono 2026-12-30): motivo do desfecho engolido pela intro da fase ============
   resolveAttempt mostra o motivo (showMsg LOSS_REASON / LADRÃO PEGO) e chama startLevel() no MESMO tick;
   startLevel termina com showMsg('FASE N — ESCADA …') que SOBRESCREVE o motivo antes do repaint → o jogador
   nunca vê por que perdeu a vida (ou capturou). Fix: motivo vai DEPOIS do startLevel (padrão já usado no
   restart "JOGO REINICIADO"). Estes testes travam o motivo visível. */

test('motivo da morte visível (TEMPO ESGOTADO / BIPLANO), não sobrescrito pela intro da fase', async ({page})=>{
  await openGame(page);
  const r=await page.evaluate(()=>{
    const T=window.KK.test;
    const msg=()=>document.getElementById('msg').textContent;
    const clearKeys=()=>{for(const k of [' ','ArrowDown','ArrowUp','ArrowLeft','ArrowRight'])T.setKey(k,false);};
    const out={};
    // A) MORTE POR TEMPO: timeLeft zera → resolveAttempt('time') → startLevel
    clearKeys(); T.reset(); T.seed(1); T.freeze(true); T.setLevel(1);
    T.clearObstaclesProbe(); T.setLives(4); T.setTime(0.3); T.placeThief(100,3);
    for(let i=0;i<80 && T.state().lives===4;i++) T.step(0.016);
    out.timeDied=T.state().lives===3; out.timeMsg=msg();
    // B) MORTE POR BIPLANO: policial em pé, biplano sobreposto no MESMO piso → resolveAttempt('plane')
    clearKeys(); T.reset(); T.seed(1); T.freeze(true); T.setLevel(4);
    T.clearObstaclesProbe(); T.setLives(4); T.setTime(60); T.placeThief(100,3);
    T.placePlayer(500,0); T.spawnObstacleProbe('plane',0,500,{dir:1});
    for(let i=0;i<40 && T.state().lives===4;i++) T.step(0.016);
    out.planeDied=T.state().lives===3; out.planeMsg=msg();
    T.freeze(false);
    return out;
  });
  expect(r.timeDied).toBe(true);
  expect(r.timeMsg).toContain('TEMPO ESGOTADO');  // motivo visível (antes: intro da fase o sobrescrevia)
  expect(r.planeDied).toBe(true);
  expect(r.planeMsg).toContain('BIPLANO');
});

test('motivo da captura visível (LADRÃO PEGO +pts), não sobrescrito pela intro da fase', async ({page})=>{
  await openGame(page);
  const r=await page.evaluate(()=>{
    const T=window.KK.test;
    T.reset(); T.seed(3); T.freeze(true); T.setLevel(1);
    T.clearObstaclesProbe(); T.setLives(4); T.setTime(30);
    T.placePlayer(320,0); T.placeThief(320,0);
    T.step(0.016); // captura no mesmo tick
    const msg=document.getElementById('msg').textContent;
    const level=T.state().level;
    T.freeze(false);
    return {msg, level};
  });
  expect(r.level).toBe(2);                        // captura avança fase
  expect(r.msg).toContain('LADRÃO PEGO');         // motivo visível (antes: intro da fase o sobrescrevia)
});

/* ============ Tarefa 1.4: Itens — orçamento por tentativa, geração segura, coleta única (SPEC §4/§4.1) ============ */

test('T05: saco e joia a 20s → +18s e +100 pontos, apenas passagem natural do tempo', async ({page})=>{
  await openGame(page);
  const r=await page.evaluate(()=>{
    const T=window.KK.test;
    T.reset(); T.seed(21); T.freeze(true); T.setTime(20); T.setLives(4);
    T.clearObstaclesProbe(); T.placePlayer(300,0);
    T.spawnItemProbe('bag',0,300); T.spawnItemProbe('jewel',0,306);
    T.step(0.016); // mesmo tick: ambos coletados (saco + joia = +9s/+9s, +50/+50 pts)
    const s=T.state();
    const msg=document.getElementById('msg').textContent;
    T.freeze(false);
    return {t:s.timeLeft, score:s.score, simul:s.bonuses.length, msg};
  });
  expect(Math.round(r.t)).toBe(38);   // 20 + 18, descontada só a passagem natural (0.016 s do tick)
  expect(r.score).toBe(100);          // 50 (saco) + 50 (joia) — valores uniformes (SPEC §4)
  expect(r.simul).toBe(0);            // coleta única: itens somem no primeiro contato válido
  expect(r.msg).toContain('+9 s');    // sem saturação, comunica o ganho cheio
  expect(r.msg).toContain('+50');
});

test('itens: máx 4 gerados por tentativa, máx 2 simultâneos, não repõe por coleta', async ({page})=>{
  await openGame(page);
  const r=await page.evaluate(()=>{
    const T=window.KK.test;
    // CONFIG antes do reset: resetItemBudget lê ITEM_INTERVAL durante startLevel
    T.setConfigProbe('ITEM_INTERVAL',[0.05,0.05]); // geração rápida: tentativa de spawn a cada tick
    T.setConfigProbe('TIME_MAX',100000);
    T.reset(); T.seed(31); T.freeze(true);
    T.setTime(100000); // tentativa não expira durante o teste
    T.clearObstaclesProbe(); T.placePlayer(300,0);
    // 10 s de sim (100×0.1 s): 3 spawns imediatos + o 4º quando o 1º item expira (vida 8 s)
    let maxSimul=0;
    for(let i=0;i<100;i++){ T.step(0.1); maxSimul=Math.max(maxSimul,T.state().itemSimulCount); }
    const s1=T.state();
    // coleta real: item injetado no piso 0 (o ladrão nunca o visita → sem captura no meio do teste)
    // policial já está em (300,0) → contato válido → +50 pts; orçamento NÃO reposto
    T.spawnItemProbe('bag',0,300); T.step(0.016);
    const s2=T.state();
    for(let i=0;i<20;i++) T.step(0.1); // geração rápida contínua: nada novo além do orçamento
    const s3=T.state();
    T.setConfigProbe('ITEM_INTERVAL',[5,8]); T.setConfigProbe('TIME_MAX',60);
    T.freeze(false);
    return {spawned:s1.itemSpawnedThisAttempt, maxSimul,
            scoreAfterCollect:s2.score, spawnedAfterCollect:s2.itemSpawnedThisAttempt,
            spawnedEnd:s3.itemSpawnedThisAttempt, budgetLeft:s3.itemBudgetLeft};
  });
  expect(r.spawned).toBe(4);                  // máx 4 gerados por tentativa (SPEC §4.1)
  expect(r.maxSimul).toBe(2);                  // máx 2 simultâneos (atingido e nunca excedido)
  expect(r.scoreAfterCollect).toBe(50);       // coleta soma +50 (valor uniforme)
  expect(r.spawnedAfterCollect).toBe(4);      // coleta NÃO repõe o orçamento
  expect(r.spawnedEnd).toBe(4);               // geração rápida contínua não ultrapassa o orçamento
  expect(r.budgetLeft).toBe(0);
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

test('T22b: captura pontua via captureScore, avança fase e reinicia com 60s', async ({page})=>{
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
  expect(Math.round(r.t)).toBe(60);    // tentativa reinicia com 60 s
});

/* ============ Tarefa 2.1: fonte única de geometria `stairs` (SPEC §2/§5) ============ */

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
  // Step 3 (brief): descer do 3º ao 2º andar usa a conexão 2→3 (to===3), nunca a 3→4
  const d=await page.evaluate(()=>{
    window.KK.test.setLevel(1);
    const st=window.KK.test.state().stairs;
    const down3=st.filter(s=>s.to===3);            // downConn(3): conexão com to===3
    const up3=st.filter(s=>s.from===3);            // upConn(3): conexão 3→4 (cobertura)
    return {down3:down3.map(s=>`${s.from}->${s.to}`), up3:up3.map(s=>`${s.from}->${s.to}`),
            down3X:down3.length?down3[0].lowerX:null};
  });
  expect(d.down3).toEqual(['2->3']);   // descer do andar 3 usa a conexão 2→3
  expect(d.up3).toEqual(['3->4']);     // subir do andar 3 usa a conexão 3→4
  // comportamento: policial no andar 3, na entrada da conexão 2→3, desce para o andar 2
  const trav=await page.evaluate(()=>{
    const T=window.KK.test;
    T.reset(); T.seed(17); T.freeze(true); T.setTime(60); T.setLives(4);
    T.clearObstaclesProbe(); T.setLevel(1);
    const st=T.state().stairs;
    const c=st.find(s=>s.to===3);               // conexão 2→3 (descida do andar 3)
    T.placePlayer(c.lowerX,3);                   // entrada da conexão no andar 3
    T.setKey('ArrowDown',true);
    for(let i=0;i<45;i++)T.step(0.016);          // ~0.72 s: monta a escada (>0.5 s de trajeto)
    const s=T.state();
    T.setKey('ArrowDown',false); T.freeze(false);
    return {floor:s.player.floor, mode:s.player.mode, x:s.player.x};
  });
  expect(trav.floor).toBe(2);                    // desceu do andar 3 para o 2 (conexão 2→3)
  expect(trav.mode).toBe('walk');
});

/* ============ Tarefa 2.2: movimento vertical correto — regra do telhado + validação (SPEC §5) ============ */

test('T2.2a: telhado é compromisso — ↓ não desce do telhado (ROOF_RETURNABLE=false)', async ({page})=>{
  const errors=[];
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('pageerror',e=>errors.push(String(e)));
  await openGame(page);
  const r=await page.evaluate(()=>{
    const T=window.KK.test;
    T.reset(); T.seed(7); T.freeze(true); T.setTime(60); T.setLives(4);
    T.clearObstaclesProbe(); T.setLevel(1);
    const c=T.state().stairs.find(s=>s.to===4);   // conexão 3→4 (telhado)
    T.placePlayer(c.lowerX,4);                      // policial no telhado, sobre a coluna da conexão
    T.setKey('ArrowDown',true);
    const floors=new Set(); let minX=Infinity,maxX=-Infinity;
    for(let i=0;i<60;i++){T.step(0.016);const s=T.state();
      floors.add(s.player.floor);minX=Math.min(minX,s.player.x);maxX=Math.max(maxX,s.player.x);}
    T.setKey('ArrowDown',false); T.freeze(false);
    return {floors:[...floors],minX,maxX};
  });
  expect(r.floors).toEqual([4]);        // índice nunca sai do telhado (sem descida inválida)
  expect(r.minX).toBe(r.maxX);          // sem teleporte lateral: x imóvel com ↓ no telhado
  expect(errors).toEqual([]);
});

test('T2.2b: ROOF_RETURNABLE=true torna o telhado reversível (alternativa via config)', async ({page})=>{
  const errors=[];
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('pageerror',e=>errors.push(String(e)));
  await openGame(page);
  const r=await page.evaluate(()=>{
    const T=window.KK.test;
    T.reset(); T.seed(7); T.freeze(true); T.setTime(60); T.setLives(4);
    T.clearObstaclesProbe(); T.setLevel(1);
    const c=T.state().stairs.find(s=>s.to===4);
    T.setConfigProbe('ROOF_RETURNABLE',true);        // alternativa reversível: troca de config
    T.placePlayer(c.lowerX,4);
    T.setKey('ArrowDown',true);
    for(let i=0;i<45;i++)T.step(0.016);              // >0.5 s: trajeto completo da escada
    const s=T.state();
    T.setKey('ArrowDown',false); T.setConfigProbe('ROOF_RETURNABLE',false); T.freeze(false);
    return {floor:s.player.floor,mode:s.player.mode};
  });
  expect(r.floor).toBe(3);          // com a flag ligada, ↓ desce do telhado pela conexão 3→4
  expect(r.mode).toBe('walk');
  expect(errors).toEqual([]);
});

test('T2.2c: nenhuma ação no telhado cria teleporte lateral ou índice inválido', async ({page})=>{
  const errors=[];
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('pageerror',e=>errors.push(String(e)));
  await openGame(page);
  const r=await page.evaluate(()=>{
    const T=window.KK.test;
    T.reset(); T.seed(7); T.freeze(true); T.setTime(60); T.setLives(4);
    T.clearObstaclesProbe(); T.setLevel(1);
    const c=T.state().stairs.find(s=>s.to===4);
    T.placePlayer(c.lowerX,4);
    const combos=[['ArrowUp'],['ArrowDown'],['ArrowLeft'],['ArrowRight'],[' '],
                  ['ArrowDown',' '],['ArrowLeft','ArrowRight'],
                  ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' ']];
    let badFloor=false,badX=false,maxDx=0;
    let prevX=T.state().player.x;
    for(const combo of combos){
      for(const k of combo)T.setKey(k,true);
      for(let i=0;i<30;i++){T.step(0.016);const s=T.state();
        if(s.player.floor!==4)badFloor=true;
        if(!Number.isFinite(s.player.x)||s.player.x<40||s.player.x>1880)badX=true;
        maxDx=Math.max(maxDx,Math.abs(s.player.x-prevX));prevX=s.player.x;}
      for(const k of combo)T.setKey(k,false);
    }
    T.freeze(false);
    return {badFloor,badX,maxDx};
  });
  expect(r.badFloor).toBe(false);   // índice sempre 4 no telhado
  expect(r.badX).toBe(false);       // x sempre finito e dentro dos limites do mapa
  expect(r.maxDx).toBeLessThanOrEqual(4); // sem teleporte lateral: só caminhada contínua (180u/s×0.016≈2.9)
  expect(errors).toEqual([]);
});

test('T2.2d: descer do 3º ao 2º andar conduz à extremidade real da conexão', async ({page})=>{
  const errors=[];
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('pageerror',e=>errors.push(String(e)));
  await openGame(page);
  const r=await page.evaluate(()=>{
    const T=window.KK.test;
    const out={};
    for(const lv of [1,2]){
      T.reset(); T.seed(17); T.freeze(true); T.setTime(60); T.setLives(4);
      T.clearObstaclesProbe(); T.setLevel(lv);
      const st=T.state().stairs;
      const c=st.find(s=>s.to===3);            // downConn(3): conexão 2→3 (descida do 3º andar)
      T.placePlayer(c.lowerX,3);
      T.setKey('ArrowDown',true);
      for(let i=0;i<45;i++)T.step(0.016);
      const s=T.state();
      T.setKey('ArrowDown',false);
      out[lv]={floor:s.player.floor,mode:s.player.mode,x:s.player.x,col:c.lowerX};
    }
    T.freeze(false);
    return out;
  });
  expect(r[1].floor).toBe(2);                                     // desceu do 3º ao 2º (conexão 2→3)
  expect(r[1].mode).toBe('walk');
  expect(Math.abs(r[1].x-r[1].col)).toBeLessThanOrEqual(14);        // aterrissou na extremidade da escada
  expect(r[2].floor).toBe(2);
  expect(r[2].mode).toBe('walk');
  expect(Math.abs(r[2].x-r[2].col)).toBeLessThanOrEqual(14);
  expect(errors).toEqual([]);
});

test('T2.2e: subir/descer cada conexão interna não cria teleporte lateral nem índice inválido', async ({page})=>{
  const errors=[];
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('pageerror',e=>errors.push(String(e)));
  await openGame(page);
  const r=await page.evaluate(()=>{
    const T=window.KK.test;
    const out=[];
    for(const lv of [1,2]){
      T.reset(); T.seed(17); T.freeze(true); T.setTime(60); T.setLives(4);
      T.clearObstaclesProbe(); T.setLevel(lv);
      const st=T.state().stairs;
      for(const s of st){
        if(s.to===4)continue; // descida do telhado é bloqueada por design (T2.2a); reversível via config (T2.2b)
        let maxDx=0,badFloor=false;
        let prevX=s.lowerX;
        // subir: do piso s.from (na coluna) → s.to
        T.placePlayer(s.lowerX,s.from);
        T.setKey('ArrowUp',true);
        for(let i=0;i<45;i++){T.step(0.016);const s2=T.state();
          maxDx=Math.max(maxDx,Math.abs(s2.player.x-prevX));prevX=s2.player.x;
          if(s2.player.floor!==s.from&&s2.player.floor!==s.to)badFloor=true;}
        T.setKey('ArrowUp',false);
        const upFloor=T.state().player.floor;
        // descer: do piso s.to (na coluna) → s.from
        T.placePlayer(s.lowerX,s.to);
        T.setKey('ArrowDown',true);
        for(let i=0;i<45;i++){T.step(0.016);const s2=T.state();
          maxDx=Math.max(maxDx,Math.abs(s2.player.x-prevX));prevX=s2.player.x;
          if(s2.player.floor!==s.from&&s2.player.floor!==s.to)badFloor=true;}
        T.setKey('ArrowDown',false);
        const downFloor=T.state().player.floor;
        out.push({lv,conn:`${s.from}->${s.to}`,upFloor,downFloor,badFloor,maxDx});
      }
    }
    T.freeze(false);
    return out;
  });
  expect(r.length).toBe(6); // 3 conexões internas × 2 paridades
  for(const e of r){
    expect(e.badFloor).toBe(false);                 // índice sempre válido (entre from e to)
    expect(e.maxDx).toBeLessThanOrEqual(34);        // sem teleporte: no máximo o snap intencional de embarque
    expect(e.upFloor).toBe(Number(e.conn.split('->')[1]));  // subir levou ao piso de destino
    expect(e.downFloor).toBe(Number(e.conn.split('->')[0]));// descer levou ao piso de origem
  }
  expect(errors).toEqual([]);
});

test('T2.2f: ladrão ainda alcança o telhado — a regra do telhado não afeta a subida do ladrão', async ({page})=>{
  const errors=[];
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('pageerror',e=>errors.push(String(e)));
  await openGame(page);
  const r=await page.evaluate(()=>{
    const T=window.KK.test;
    T.reset(); T.seed(7); T.freeze(true); T.setTime(60); T.setLives(4);
    T.clearObstaclesProbe(); T.setLevel(1);
    const c4=T.state().stairs.find(s=>s.to===4);   // conexão 3→4 (coluna 1840 no nível 1)
    T.placeThief(c4.lowerX,3);                      // ladrão no 3º andar, sobre a coluna da última escada
    T.placePlayer(80,0);                             // policial longe (piso 0) — sem captura
    let reachedRoof=false;
    for(let i=0;i<60;i++){T.step(0.016);if(T.state().thief.floor===4)reachedRoof=true;}
    const s=T.state();
    T.freeze(false);
    return {reachedRoof,finalThiefFloor:s.thief.floor,heli:s.heli.active};
  });
  expect(r.reachedRoof).toBe(true);   // ladrão sobe 3→4 e alcança o telhado (placeThief reseta modo=META)
  expect(r.finalThiefFloor).toBe(4);
  expect(r.heli).toBe(true);          // helicóptero ativa na cobertura (comportamento existente)
  expect(errors).toEqual([]);
});

/* T2.2g: v1.4.1 — descida das escadas rolantes refaz a subida (x segue o diagonal DESENHADO). Bug relatado
   pelo dono ("descida muito bugada"): a fórmula de x da rampa interpolava sempre no mesmo sentido, então a
   descida percorria o ESPELHO da diagonal desenhada. Correção: interpolação consciente da direção (subir
   rampTo>rampFrom: from→to; descer rampTo<rampFrom: to→from), casando drawStairsArt (x0=rampX+14·sg no piso
   `from`, x1=rampX−14·sg no piso `to`). Invariant pinado aqui: o deslocamento LÍQUIDO de x na descida tem
   sinal OPOSTO ao da subida (±14 = meia amplitude do zigzag). Sem este teste, reverter a correção passaria
   despercebido (T2.2e só afirma maxDx/piso final, não a direção do percurso). */
test('T2.2g: descida da escada rolante refaz a subida — deslocamento líquido de x oposto subida/descida', async ({page})=>{
  const errors=[];
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('pageerror',e=>errors.push(String(e)));
  await openGame(page);
  const r=await page.evaluate(()=>{
    const T=window.KK.test;
    const out=[];
    const ELEV_X=960;
    for(const lv of [1,2]){
      T.reset(); T.seed(17); T.freeze(true); T.setTime(60); T.setLives(4);
      T.clearObstaclesProbe(); T.setLevel(lv);
      for(const s of T.state().stairs){
        if(s.to===4)continue; // descida do telhado é bloqueada por design (T2.2a)
        const sg=s.lowerX<ELEV_X?1:-1;
        // dirige o policial de um piso ao outro pela coluna da conexão; devolve o x final (após desembarque)
        const run=(key,fromFloor,toFloor)=>{
          T.placePlayer(s.lowerX,fromFloor);
          T.setKey(key,true);
          let finalX=null;
          for(let i=0;i<80;i++){
            T.step(0.016);
            const p=T.state().player;
            if(p.mode==='walk'&&p.floor===toFloor){finalX=p.x;break;}
          }
          T.setKey(key,false);
          return finalX;
        };
        const upX=run('ArrowUp',s.from,s.to);     // subir: piso from → to
        const downX=run('ArrowDown',s.to,s.from); // descer: piso to → from
        out.push({lv,conn:`${s.from}->${s.to}`,side:s.side,lowerX:s.lowerX,sg,
          upNet:upX===null?null:Math.round((upX-s.lowerX)*100)/100,
          downNet:downX===null?null:Math.round((downX-s.lowerX)*100)/100});
      }
    }
    T.freeze(false);
    return out;
  });
  expect(r.length).toBe(6); // 3 conexões internas × 2 paridades
  for(const e of r){
    expect(e.upNet).not.toBeNull();   // subida concluída (piso de destino atingido)
    expect(e.downNet).not.toBeNull(); // descida concluída (piso de origem atingido)
    // Subir: x líquido = −14·sg (vai à extremidade do piso `to`); Descer: +14·sg (OPPOSTO — o bug igualava)
    expect(e.upNet).toBeCloseTo(-14*e.sg,1);
    expect(e.downNet).toBeCloseTo(14*e.sg,1);
    // Regression central: descida tem sinal OPOSTO à subida (com o bug, ambos eram −14·sg)
    expect(Math.sign(e.downNet)).toBe(-Math.sign(e.upNet));
  }
  expect(errors).toEqual([]);
});

/* ============ Tarefa 2.3: minimapa sincronizado (SPEC §5) ============ */
/* Mecanismo: probe KK.test.minimapProbe() expõe a geometria COMPUTADA pelo jogo
   (mesmas funções de transformação usadas por draw()), + amostragem de pixels do
   canvas em T2.3f para provar que o desenho real corresponde à geometria. */

test('T2.3a: minimapa tem 5 faixas de piso em ordem vertical correta, margem uniforme e legenda pt-BR', async ({page})=>{
  const errors=[];
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('pageerror',e=>errors.push(String(e)));
  await openGame(page);
  const r=await page.evaluate(()=>{
    const T=window.KK.test; T.reset(); T.freeze(true);
    const m=T.minimapProbe(); T.freeze(false);
    return m;
  });
  // cinco faixas: pisos 0..3 + telhado (4)
  expect(r.bands.length).toBe(5);
  expect(r.bands.map(b=>b.floor)).toEqual([0,1,2,3,4]);
  // ordem vertical: piso 0 na base (maior y), telhado no topo (menor y) — consistente com o cenário
  const ys=r.bands.map(b=>b.y);
  for(let i=1;i<ys.length;i++)expect(ys[i]).toBeLessThan(ys[i-1]);
  // espaçamento uniforme entre faixas margens uniforme (spec §5: "margem uniforme")
  const gaps=[];for(let i=1;i<ys.length;i++)gaps.push(ys[i-1]-ys[i]);
  expect(new Set(gaps).size).toBe(1);
  const topMargin=ys[4]-r.bandHalf-(480-r.MAPH+r.legendH), bottomMargin=480-(ys[0]+r.bandHalf);
  expect(topMargin).toBeGreaterThan(0);          // faixa do telhado não invade a legenda
  expect(bottomMargin).toBeGreaterThan(0);       // faixa do piso 0 cabe com folga (geometria antiga encostava em y=479)
  expect(topMargin).toBe(bottomMargin);          // margens uniforme topo/base do strip
  // legenda curta pt-BR: uma entrada por entidade, cada uma com FORMA própria (não só cor)
  expect(r.legend.length).toBe(4);
  expect(r.legend.map(e=>e.label)).toEqual(['POLICIAL','LADRÃO','HELI','CABINE']);
  const shapes=r.legend.map(e=>e.shape);
  expect(new Set(shapes).size).toBe(4);          // 4 formas distintas: quadrado/círculo/triângulo/vazado
  expect(errors).toEqual([]);
});

test('T2.3b: 4 diagonais das escadas (fonte `stairs`) conectam os pisos certos; paridade espelha entre fases', async ({page})=>{
  const errors=[];
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('pageerror',e=>errors.push(String(e)));
  await openGame(page);
  const r=await page.evaluate(()=>{
    const T=window.KK.test;
    const out={};
    for(const lv of [1,2]){
      T.reset(); T.freeze(true); T.setLevel(lv);
      out[lv]=T.minimapProbe();
    }
    T.freeze(false);
    return out;
  });
  for(const lv of [1,2]){
    const m=r[lv];
    expect(m.diagonals.length).toBe(4);          // 4 conexões = 4 diagonais
    // cada diagonal conecta as faixas dos pisos from/to corretos (extremidades reais)
    for(const d of m.diagonals){
      expect(d.y1).toBe(m.bands[d.from].y);      // extremidade inferior na faixa do piso from
      expect(d.y2).toBe(m.bands[d.to].y);        // extremidade superior na faixa do piso to
      // meia-diagonal ancorada na coluna da escada do cenário (esperado derivado do side, não do probe)
      const colMm=(d.side==='left'?80:1840)*640/1920;
      expect((d.x1+d.x2)/2).toBeCloseTo(colMm,5);
    }
  }
  // paridade espelha entre fases ímpar/par (aceite §5): L/R/L/R vs R/L/R/L
  expect(r[1].diagonals.map(d=>d.side)).toEqual(['left','right','left','right']);
  expect(r[2].diagonals.map(d=>d.side)).toEqual(['right','left','right','left']);
  for(let i=0;i<4;i++){
    expect(r[1].diagonals[i].side).not.toBe(r[2].diagonals[i].side); // inversão de paridade
    // colunas X espelham: esquerda=mmX(80), direita=mmX(1840) — esperado derivado do side
    expect((r[1].diagonals[i].x1+r[1].diagonals[i].x2)/2).toBeCloseTo((r[1].diagonals[i].side==='left'?80:1840)*640/1920,5);
    expect((r[2].diagonals[i].x1+r[2].diagonals[i].x2)/2).toBeCloseTo((r[2].diagonals[i].side==='left'?80:1840)*640/1920,5);
  }
  // inclinação espelha o zigzag do cenário: base em +sg·slant, topo em −sg·slant (sg=+1 à esquerda)
  for(const lv of [1,2])for(const d of r[lv].diagonals){
    const sg=d.side==='left'?1:-1;
    const mid=(d.x1+d.x2)/2;
    expect(d.x1).toBeCloseTo(mid+sg*r[lv].slant,5);
    expect(d.x2).toBeCloseTo(mid-sg*r[lv].slant,5);
  }
  expect(errors).toEqual([]);
});

test('T2.3c: marcador do policial fica no piso/x certos e interpola verticalmente em trânsito (escada)', async ({page})=>{
  const errors=[];
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('pageerror',e=>errors.push(String(e)));
  await openGame(page);
  const r=await page.evaluate(()=>{
    const T=window.KK.test;
    T.reset(); T.seed(7); T.freeze(true); T.setTime(60); T.setLives(4);
    T.clearObstaclesProbe(); T.setLevel(1);
    const m0=T.minimapProbe();
    // policial no piso 0, x=960 (coluna do elevador): marcador deve estar em (mmX(960), faixa do piso 0)
    T.placePlayer(960,0);
    const at=T.minimapProbe();
    // trânsito real: sobe a escada 0→1 (coluna esquerda no nível 1) amostrando o minimapa a cada frame
    const c=T.state().stairs.find(s=>s.from===0&&s.to===1);
    T.placePlayer(c.lowerX,0);
    T.setKey('ArrowUp',true);
    const ys=[];
    for(let i=0;i<40;i++){T.step(0.016);ys.push(T.minimapProbe().player.y);}
    T.setKey('ArrowUp',false);
    const after=T.state();
    T.freeze(false);
    return {m0,at,ys,finalFloor:after.player.floor,finalMode:after.player.mode,
            bandY0:m0.bands[0].y,bandY1:m0.bands[1].y};
  });
  // posição estática correta: x escala com o mundo, y = faixa do piso
  expect(r.at.player.x).toBeCloseTo(960*640/1920,5);
  expect(r.at.player.y).toBe(r.bandY0);
  // em trânsito o Y do marcador INTERPOLA: não salta de uma faixa para outra
  expect(r.ys[0]).toBe(r.bandY0);                       // antes de subir: faixa do piso 0
  expect(r.ys[r.ys.length-1]).toBe(r.bandY1);            // depois de subir: faixa do piso 1
  const distinct=new Set(r.ys.map(y=>Math.round(y*100)/100)).size;
  expect(distinct).toBeGreaterThan(5);                    // movimento contínuo (vários valores intermediários)
  let maxJump=0;
  for(let i=1;i<r.ys.length;i++)maxJump=Math.max(maxJump,Math.abs(r.ys[i]-r.ys[i-1]));
  expect(maxJump).toBeLessThanOrEqual(2);                 // nenhum salto entre faixas num só frame
  expect(r.finalFloor).toBe(1); expect(r.finalMode).toBe('walk');
  expect(errors).toEqual([]);
});

test('T2.3d: ladrão só aparece com thiefVisible; helicóptero só com heliActive; ladrão interpola em trânsito', async ({page})=>{
  const errors=[];
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('pageerror',e=>errors.push(String(e)));
  await openGame(page);
  const r=await page.evaluate(()=>{
    const T=window.KK.test;
    T.reset(); T.seed(7); T.freeze(true); T.setTime(60); T.setLives(4);
    T.clearObstaclesProbe(); T.setLevel(1);
    const m=T.minimapProbe();
    // gate do ladrão: visível por padrão; some com thiefVisible=false; volta com true
    const thiefShown=!!m.thief;
    T.setThiefVisible(false); const hidden=!T.minimapProbe().thief;
    T.setThiefVisible(true); const shownAgain=!!T.minimapProbe().thief;
    // trânsito real do ladrão: sobe a escada 0→1 amostrando o minimapa a cada frame.
    // Policial em OUTRO piso (1) ⇒ sem surpresa de frente ⇒ o ladrão segue o MODO (META) e sobe a
    // escada (trânsito VERTICAL, y interpola). Com o policial no MESMO piso, a surpresa de frente (v1.4.2)
    // poria o ladrão em FUGA encrecado no térreo ⇒ elevador (trânsito horizontal) e o y não interpolaria.
    T.placePlayer(1870,1);
    T.placeThief(80,0);
    const ys=[];
    for(let i=0;i<40;i++){T.step(0.016);ys.push(T.minimapProbe().thief.y);}
    // helicóptero: inativo após reset; ativo quando o ladrão alcança a cobertura
    const heliBefore=!!T.minimapProbe().heli;
    const c4=T.state().stairs.find(s=>s.to===4);
    T.placeThief(c4.lowerX,3);   // placeThief reseta modo=META ⇒ ladrão sobe 3→4 (não herda FUGA da 1ª parte)
    let thiefOnRoof=false;
    for(let i=0;i<60;i++){T.step(0.016);if(T.state().thief.floor===4){thiefOnRoof=true;break;}}
    const heliAfter=T.minimapProbe().heli;
    T.freeze(false);
    return {thiefShown,hidden,shownAgain,ys,heliBefore,thiefOnRoof,heliAfter,
            roofBandY:m.bands[4].y, floor0BandY:m.bands[0].y};
  });
  expect(r.thiefShown).toBe(true);
  expect(r.hidden).toBe(true);
  expect(r.shownAgain).toBe(true);
  // interpolação do ladrão em trânsito (mesma exigência do policial)
  const distinct=new Set(r.ys.map(y=>Math.round(y*100)/100)).size;
  expect(distinct).toBeGreaterThan(5);
  let maxJump=0;
  for(let i=1;i<r.ys.length;i++)maxJump=Math.max(maxJump,Math.abs(r.ys[i]-r.ys[i-1]));
  expect(maxJump).toBeLessThanOrEqual(2);
  // gate do helicóptero
  expect(r.heliBefore).toBe(false);
  expect(r.thiefOnRoof).toBe(true);
  expect(r.heliAfter).not.toBeNull();
  expect(r.heliAfter.y).toBe(r.roofBandY);   // marcador do heli na faixa do telhado
  expect(r.heliAfter.x).toBeCloseTo(80*640/1920,5); // heli na extremidade oposta à última escada (heliX)
  expect(errors).toEqual([]);
});

test('T2.3e: cabine do elevador em posição vertical contínua dentro do trilho', async ({page})=>{
  const errors=[];
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('pageerror',e=>errors.push(String(e)));
  await openGame(page);
  const r=await page.evaluate(()=>{
    const T=window.KK.test;
    T.reset(); T.freeze(true);
    // fase determinística: o loop rAF real deixaria elev.y em fase arbitrária. Semear
    // elev.y=line(0) e afastar o policial mantém a cabine determinística (oscilação autônoma).
    T.setElevProbe(480-T.minimapProbe().MAPH);
    T.clearObstaclesProbe(); T.placePlayer(300,0);
    const m0=T.minimapProbe();
    const ys=[];
    for(let i=0;i<80;i++){T.step(0.016);ys.push(T.minimapProbe().cabin.y);}
    T.freeze(false);
    return {m0,ys};
  });
  // trilho: vertical, central, entre a faixa do último piso interno e a do piso 0
  expect(r.m0.rail.x).toBeCloseTo(960*640/1920,5);
  expect(r.m0.rail.yTop).toBe(r.m0.bands[3].y);
  expect(r.m0.rail.yBottom).toBe(r.m0.bands[0].y);
  // cabine: posição contínua (elev.y), nunca salta entre faixas, sempre dentro do trilho
  const distinct=new Set(r.ys.map(y=>Math.round(y*100)/100)).size;
  expect(distinct).toBeGreaterThan(5);
  let maxJump=0;
  for(let i=1;i<r.ys.length;i++)maxJump=Math.max(maxJump,Math.abs(r.ys[i]-r.ys[i-1]));
  expect(maxJump).toBeLessThanOrEqual(1);
  for(const y of r.ys){expect(y).toBeGreaterThanOrEqual(r.m0.rail.yTop-0.001);expect(y).toBeLessThanOrEqual(r.m0.rail.yBottom+0.001);}
  expect(errors).toEqual([]);
});

test('T2.3f: pixels do canvas confirmam faixas, diagonal, marcadores e cabine desenhados', async ({page})=>{
  const errors=[];
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('pageerror',e=>errors.push(String(e)));
  await openGame(page);
  const r=await page.evaluate(async ()=>{
    const T=window.KK.test;
    T.reset(); T.freeze(true); T.setLevel(1);
    T.clearObstaclesProbe();
    T.placePlayer(300,0);            // policial longe do elevador: marcadores não se sobrepõem
    T.placeThief(1400,1);
    await new Promise(res=>requestAnimationFrame(()=>requestAnimationFrame(res))); // ≥1 frame desenhado
    const cv=document.getElementById('cv'),ctx=cv.getContext('2d');
    const px=(x,y)=>{const d=ctx.getImageData(Math.round(x),Math.round(y),1,1).data;return [d[0],d[1],d[2]];};
    const m=T.minimapProbe();
    const out={
      officer:px(m.player.x,m.player.y),          // quadrado azul do policial
      thief:px(m.thief.x,m.thief.y),              // círculo vermelho do ladrão
      band:px(12,m.bands[0].y-3),                 // faixa verde do piso 0 (linha pura, fora da janela de câmera)
      roofBand:px(12,m.bands[4].y-3),             // faixa cinza do telhado
      diag:px(Math.round((m.diagonals[0].x1+m.diagonals[0].x2)/2),Math.round((m.diagonals[0].y1+m.diagonals[0].y2)/2)),
      cabinBorder:px(m.cabin.x-4,m.cabin.y),      // borda vazada da cabine (coluna esquerda)
      stripBg:px(600,418),                         // fundo escuro do strip (linha da legenda, à direita das entradas)
    };
    T.freeze(false);
    return out;
  });
  /* Tarefa 6 (art-overhaul): T2.3f ATUALIZADO (não removido) — o minimapa migrou dos hex
     avulsos para as rampas MAT (constraint: MAT é a fonte única da paleta). Os 7 RGBs abaixo
     foram LIDOS do jogo em execução (probe .superpowers/.../probe-t23f.js, mesmo cenário do
     teste), não adivinhados. O teste continua provando que o desenho casa com a geometria
     (coordenadas via minimapProbe). Desvios de matiz: MAT não tem família verde/ciano —
     faixa de piso = petrol[4] (teal), cabine = petrol[6] (seafoam pálido). */
  expect(r.officer).toEqual([68,119,238]);   // MAT.navy[4] #4477ee (policial)
  expect(r.thief).toEqual([255,85,102]);     // MAT.accent[4] #ff5566 (ladrão)
  expect(r.band).toEqual([61,113,131]);      // MAT.petrol[4] #3d7183 (faixa de piso)
  expect(r.roofBand).toEqual([153,153,153]);// MAT.metal[4] #999999 (faixa do telhado)
  expect(r.diag).toEqual([255,224,102]);     // MAT.gold[4] #ffe066 (diagonal das escadas)
  expect(r.cabinBorder).toEqual([169,207,196]);// MAT.petrol[6] #a9cfc4 (borda vazada da cabine)
  expect(r.stripBg).toEqual([10,8,18]);      // MAT.metal[0] #0a0812 fundo do minimapa
  expect(errors).toEqual([]);
});

/* ============ Tarefa 3.1: elevador autônomo (SPEC §6/§6.1) ============ */
/* Percurso 0→1→2→3→2→1→0; inversão de direção SOMENTE nos extremos (piso 0 e 3);
   o jogador não chama a cabine nem escolhe destino. Cabine nunca alcança a cobertura. */

test('T11: ↑ com cabine ausente não embarca; ↓ em trânsito não desembarca', async ({page})=>{
  const errors=[];
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('pageerror',e=>errors.push(String(e)));
  await openGame(page);
  // A) ↑ na porta com cabine AUSENTE (piso 3; cabine começa no piso 0): não embarca e o
  //    trajeto do elevador é IDÊNTICO com/sem o press → input do jogador não altera a cabine.
  const a=await page.evaluate(()=>{
    const T=window.KK.test;
    const run=(press)=>{
      T.reset(); T.seed(7); T.freeze(true); T.setTime(60); T.setLives(4);
      T.clearObstaclesProbe(); T.placePlayer(960,3); T.placeThief(1700,0);
      const traj=[];
      for(let i=0;i<120;i++){ // 6 s: a cabine sobe 0→1→2→3 e para no andar do policial
        if(i===2)T.setKey('ArrowUp',true);
        if(i===5)T.setKey('ArrowUp',false);
        T.step(0.05); traj.push(JSON.stringify(T.state().elev));
      }
      T.setKey('ArrowUp',false);
      return traj;
    };
    const withPress=run(true), without=run(false);
    const same=withPress.every((t,i)=>t===without[i]);
    const s=T.state();
    T.freeze(false);
    return {same,mode:s.player.mode,floor:s.player.floor};
  });
  expect(a.mode).toBe('walk');   // ↑ com cabine ausente NÃO embarca (aceite SPEC §6)
  expect(a.floor).toBe(3);
  expect(a.same).toBe(true);     // pressionar ↑ não altera o elevador (aceite SPEC §6)
  // B) ↓ EM TRÂNSITO não desembarca; ↓ com a cabine parada no andar desembarca (mecânica viva)
  const b=await page.evaluate(()=>{
    const T=window.KK.test;
    T.reset(); T.seed(7); T.freeze(true); T.setTime(60); T.setLives(4);
    T.clearObstaclesProbe(); T.placePlayer(960,0); T.placeThief(1700,0);
    T.setKey('ArrowUp',false); T.setKey('ArrowDown',false); T.step(0.05); // sincroniza prevUp/prevDown
    T.setKey('ArrowUp',true); T.step(0.05); // press ↑: cabine no piso 0, portas abertas → embarca
    const boarded=T.state();
    T.setKey('ArrowUp',false);
    let g=0; while(T.state().elev.phase!=='MOVING'&&g++<500)T.step(0.05); // cabine parte
    T.setKey('ArrowDown',true);
    const transit={modes:new Set(),pf:new Set(),moved:false,y0:T.state().elev.y};
    for(let i=0;i<10;i++){ T.step(0.05); const s=T.state();
      transit.modes.add(s.player.mode);
      transit.pf.add(s.elev.passengers.length?s.elev.passengers[0].floor:null);
      if(Math.abs(s.elev.y-transit.y0)>1)transit.moved=true; }
    T.setKey('ArrowDown',false);
    // cabine para no piso 1 (portas abertas) → ↓ desembarca
    g=0; while(T.state().elev.phase!=='OPEN'&&g++<500)T.step(0.05);
    T.setKey('ArrowDown',true); T.step(0.05); T.setKey('ArrowDown',false); T.step(0.05);
    const exited=T.state();
    T.freeze(false);
    return {boardedMode:boarded.player.mode, boardedPass:boarded.elev.passengers.length,
            transitModes:[...transit.modes], transitPf:[...transit.pf], transitMoved:transit.moved,
            exitMode:exited.player.mode, exitFloor:exited.player.floor, exitPass:exited.elev.passengers.length};
  });
  expect(b.boardedMode).toBe('ride');            // ↑ com cabine presente embarca (mecânica viva)
  expect(b.boardedPass).toBe(1);                 // passageiro registrado
  expect(b.transitModes).toEqual(['ride']);      // ↓ em trânsito NÃO desembarca
  expect(b.transitPf).toEqual([0]);              // floor do passageiro só muda no piso atingido
  expect(b.transitMoved).toBe(true);             // a cabine realmente estava em trânsito
  expect(b.exitMode).toBe('walk');               // ↓ com cabine parada desembarca
  expect(b.exitFloor).toBe(1);
  expect(b.exitPass).toBe(0);                    // passageiro removido ao desembarcar
  expect(errors).toEqual([]);
});

test('T12: ciclo completo para nos 4 pisos, portas abrem nos 4 pisos, nunca vai à cobertura', async ({page})=>{
  await openGame(page);
  const r=await page.evaluate(async ()=>{ window.KK.test.reset(); const seen=new Set(); const phasesByFloor={};
    for(let i=0;i<2000;i++){ window.KK.test.step(0.05); const e=window.KK.test.state().elev; seen.add(e.stop);
      (phasesByFloor[e.stop]||(phasesByFloor[e.stop]=new Set())).add(e.phase); }
    return {stops:[...seen].sort(), phases:Object.fromEntries(Object.entries(phasesByFloor).map(([f,ps])=>[f,[...ps].sort()]))}; });
  expect(r.stops).toEqual([0,1,2,3]);
  // SPEC §13 T12: "Paradas E portas nos quatro pisos" — a fase OPEN (portas totalmente abertas)
  // ocorre em cada um dos 4 pisos ao longo do ciclo.
  for(const f of [0,1,2,3]) expect(r.phases[f]).toContain('OPEN');
});

test('T21: pausa integral congela relógio, física, animações e cabine; despausar retoma', async ({page})=>{
  const errors=[];
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('pageerror',e=>errors.push(String(e)));
  await openGame(page);
  // Coloca a cabine EM TRÂNSITO e cria animações ativas de forma determinística, e pausa com o input real 'P'.
  // blinkT>0 via colisão real (carrinho sobre o policial) logo antes da pausa; msgTimer>0 via mensagem de pausa.
  await page.evaluate(()=>{ const T=window.KK.test;
    T.reset(); T.seed(7); T.freeze(true); T.clearObstaclesProbe(); T.placePlayer(300,0); T.placeThief(1700,0);
    let g=0; while(T.state().elev.phase!=='MOVING'&&g++<500)T.step(0.05);
    T.spawnObstacleProbe('cart',0,300); T.step(0.016); // colisão → blinkT=0.3 (animação ativa na pausa)
  });
  await page.keyboard.press('p');
  const r=await page.evaluate(()=>{ const T=window.KK.test;
    const s0=T.state();
    for(let i=0;i<200;i++)T.step(0.05); // 10 s de simulação com o jogo pausado
    const s1=T.state();
    T.freeze(false);
    return {s0,s1}; });
  expect(r.s0.elev.phase).toBe('MOVING');            // pré-condição: cabine em trânsito
  // Pausa integral (SPEC §3.1/§11.5): relógio, física/posições, animações e cabine congelados
  expect(r.s1.timeLeft).toBe(r.s0.timeLeft);         // relógio congelado (§3.1)
  expect(r.s1.player.x).toBe(r.s0.player.x);         // física/posições congeladas
  expect(r.s1.thief.x).toBe(r.s0.thief.x);
  expect(r.s1.msgTimer).toBe(r.s0.msgTimer);         // animações congeladas (§11.5)
  expect(r.s1.blinkT).toBe(r.s0.blinkT);
  expect(r.s1.elev.y).toBe(r.s0.elev.y);            // cabine congelada (T21/3.1)
  expect(r.s1.elev.phase).toBe(r.s0.elev.phase);
  expect(r.s1.elev.stop).toBe(r.s0.elev.stop);
  expect(r.s1.elev.dir).toBe(r.s0.elev.dir);
  // despausar retoma tudo (causalidade: o congelamento é da pausa)
  await page.keyboard.press('p');
  const r2=await page.evaluate(()=>{ const T=window.KK.test;
    for(let i=0;i<40;i++)T.step(0.05);
    return T.state(); });
  expect(r2.timeLeft).toBeLessThan(r.s1.timeLeft);   // relógio volta a correr
  expect(r2.elev.y).not.toBe(r.s0.elev.y);          // cabine volta a mover
  expect(r2.blinkT).toBeLessThan(r.s1.blinkT);       // animação volta a decair
  expect(errors).toEqual([]);
});

/* ============ Tarefa 3.2: embarque físico + prioridade de controles + pausa integral ============ */
/* SPEC §6: entrada só com porta TOTALMENTE ABERTA (fase OPEN), personagem no chão, na zona
   horizontal da porta; ↓ sai somente durante OPEN; sem reembarque involuntário (nova ação ↑). */

test('T3.2a: embarque só com porta totalmente aberta — CLOSING/MOVING/sem chão/fora da zona não embarcam', async ({page})=>{
  const errors=[];
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('pageerror',e=>errors.push(String(e)));
  await openGame(page);
  const r=await page.evaluate(()=>{
    const T=window.KK.test;
    const fresh=()=>{ T.reset(); T.seed(7); T.freeze(true); T.setTime(60); T.setLives(4);
      T.clearObstaclesProbe(); T.placeThief(1700,0); // ladrão longe: sem captura interferindo
      T.setKey('ArrowUp',false); T.setKey('ArrowDown',false); T.step(0.05); }; // sincroniza prevUp/prevDown
    const out={};
    // A) ↑ durante CLOSING (cabine no andar do policial, portas fechando): NÃO embarca
    fresh(); T.placePlayer(960,0);
    let g=0; while(T.state().elev.phase!=='CLOSING'&&g++<500)T.step(0.05);
    out.closingPhase=T.state().elev.phase;
    T.setKey('ArrowUp',true); T.step(0.05); T.setKey('ArrowUp',false); T.step(0.05);
    out.closingMode=T.state().player.mode; out.closingPass=T.state().elev.passengers.length;
    // B) ↑ no primeiro passo de MOVING (cabine partindo do andar): NÃO embarca.
    //    A porta antiga por posição (|elev.y-linha|<8) embarcaria aqui (5u<8) — a fase OPEN não.
    fresh(); T.placePlayer(960,0);
    g=0; while(T.state().elev.phase!=='MOVING'&&g++<500)T.step(0.05);
    out.movingPhase=T.state().elev.phase;
    T.setKey('ArrowUp',true); T.step(0.05); T.setKey('ArrowUp',false); T.step(0.05);
    out.movingMode=T.state().player.mode; out.movingPass=T.state().elev.passengers.length;
    // C) ↑ com porta totalmente aberta (OPEN) + no chão + na zona: EMBARCA
    fresh(); T.placePlayer(960,0);
    T.setKey('ArrowUp',true); T.step(0.05); T.setKey('ArrowUp',false); T.step(0.05);
    out.openMode=T.state().player.mode; out.openPass=T.state().elev.passengers.length;
    out.openFloor=T.state().player.floor;
    // D) ↑ no ar (sem chão) na zona, porta aberta: NÃO embarca
    fresh(); T.placePlayer(960,0);
    T.setKey(' ',true); T.step(0.05);            // pula
    T.setKey('ArrowUp',true); T.step(0.05);      // ↑ no ar
    out.airMode=T.state().player.mode; out.airGrounded=T.state().player.grounded;
    T.setKey(' ',false); T.setKey('ArrowUp',false); T.step(0.05);
    // E) ↑ fora da zona da porta (|x-ELEV_X|>24), porta aberta no andar: NÃO embarca
    fresh(); T.placePlayer(1000,0);
    T.setKey('ArrowUp',true); T.step(0.05); T.setKey('ArrowUp',false); T.step(0.05);
    out.zoneMode=T.state().player.mode; out.zonePass=T.state().elev.passengers.length;
    T.freeze(false);
    return out;
  });
  // A/B: porta não totalmente aberta → sem embarque (porta por fase, não por posição)
  expect(r.closingPhase).toBe('CLOSING'); expect(r.closingMode).toBe('walk'); expect(r.closingPass).toBe(0);
  expect(r.movingPhase).toBe('MOVING'); expect(r.movingMode).toBe('walk'); expect(r.movingPass).toBe(0);
  // C: porta OPEN + chão + zona → embarca (mecânica viva)
  expect(r.openMode).toBe('ride'); expect(r.openPass).toBe(1); expect(r.openFloor).toBe(0);
  // D: sem chão → sem embarque
  expect(r.airGrounded).toBe(false); expect(r.airMode).toBe('walk');
  // E: fora da zona → sem embarque
  expect(r.zoneMode).toBe('walk'); expect(r.zonePass).toBe(0);
  expect(errors).toEqual([]);
});

test('T3.2b: ↓ sai somente durante OPEN; sem reembarque involuntário (exige nova ação ↑)', async ({page})=>{
  const errors=[];
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('pageerror',e=>errors.push(String(e)));
  await openGame(page);
  const r=await page.evaluate(()=>{
    const T=window.KK.test;
    T.reset(); T.seed(7); T.freeze(true); T.setTime(60); T.setLives(4);
    T.clearObstaclesProbe(); T.placeThief(1700,0);
    T.setKey('ArrowUp',false); T.setKey('ArrowDown',false); T.step(0.05);
    const out={};
    T.placePlayer(960,0);
    // Embarca (porta OPEN no piso 0)
    T.setKey('ArrowUp',true); T.step(0.05); T.setKey('ArrowUp',false); T.step(0.05);
    out.boardedMode=T.state().player.mode;
    // ↓ em trânsito (MOVING) NÃO desembarca
    let g=0; while(T.state().elev.phase!=='MOVING'&&g++<500)T.step(0.05);
    T.setKey('ArrowDown',true); T.step(0.05); T.setKey('ArrowDown',false); T.step(0.05);
    out.transitMode=T.state().player.mode; out.transitPass=T.state().elev.passengers.length;
    // ↓ durante OPEN (cabine parada no piso 1) desembarca
    g=0; while(T.state().elev.phase!=='OPEN'&&g++<500)T.step(0.05);
    T.setKey('ArrowDown',true); T.step(0.05); T.setKey('ArrowDown',false); T.step(0.05);
    out.exitMode=T.state().player.mode; out.exitFloor=T.state().player.floor; out.exitPass=T.state().elev.passengers.length;
    // Sem reembarque involuntário: parado na zona, porta ainda OPEN, SEM ↑ → permanece a pé
    for(let i=0;i<6;i++)T.step(0.05);
    out.noReboardMode=T.state().player.mode; out.noReboardPass=T.state().elev.passengers.length;
    out.noReboardPhase=T.state().elev.phase;
    // Nova ação ↑ (nova borda) → reembarca (exigir nova ação, SPEC §6)
    T.setKey('ArrowUp',true); T.step(0.05); T.setKey('ArrowUp',false); T.step(0.05);
    out.reboardMode=T.state().player.mode; out.reboardPass=T.state().elev.passengers.length;
    T.freeze(false);
    return out;
  });
  expect(r.boardedMode).toBe('ride');
  expect(r.transitMode).toBe('ride'); expect(r.transitPass).toBe(1);   // ↓ em trânsito não sai
  expect(r.exitMode).toBe('walk'); expect(r.exitFloor).toBe(1); expect(r.exitPass).toBe(0); // ↓ em OPEN sai
  expect(r.noReboardMode).toBe('walk'); expect(r.noReboardPass).toBe(0); // posição sozinha NÃO reembarca
  expect(r.reboardMode).toBe('ride'); expect(r.reboardPass).toBe(1);    // nova ação ↑ reembarca
  expect(errors).toEqual([]);
});

/* ============ Tarefa 4.1: IA do ladrão — máquina de estados + grafo de rota (SPEC §7) ============ */
/* Seam de teste: snapshot().thief expõe aiState/elevAuth/flips (máquina de estados observável).
   T13/T14 (SPEC §13) exercitam os cenários de aceite §7.2 com geometria real da fase 1 (ímpar):
   o piso 0 tem entrada de escada SOMENTE à esquerda (x=80, conexão 0→1); a extremidade direita
   (x=1840) NÃO tem escada no piso 0 — é o "lado de fuga sem escada" que autoriza o elevador. */

const THIEF_VALID_STATES=['RUN_TO_STAIRS','EVADE','RUN_TO_ELEVATOR','WAIT_ELEVATOR','RIDE_ELEVATOR','ON_STAIRS','RUN_TO_HELI','BOARD_HELI'];
const THIEF_ELEV_STATES=['RUN_TO_ELEVATOR','WAIT_ELEVATOR','RIDE_ELEVATOR'];

test('T13: policial bloqueia + sem escada no lado de fuga ⇒ inversão, elevador autorizado e embarque', async ({page})=>{
  const errors=[];
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('pageerror',e=>errors.push(String(e)));
  await openGame(page);
  const r=await page.evaluate((VALID)=>{
    const T=window.KK.test;
    const ELEV=['RUN_TO_ELEVATOR','WAIT_ELEVATOR','RIDE_ELEVATOR'];
    T.reset(); T.seed(11); T.freeze(true); T.setTime(60); T.setLives(4);
    T.clearObstaclesProbe(); T.setLevel(1);
    // Fase 1 (ímpar): piso 0 tem escada só à esquerda (x=80). Direita (1840) SEM escada no piso 0.
    // Ladrão no piso 0 (x=940) encara a escada esquerda; policial no piso 0 (x=800) fica À FRENTE
    // quando o ladrão vira para a escada ⇒ inversão para a direita ⇒ lado de fuga (direita) sem escada
    // ⇒ elevador autorizado (latch) ⇒ ladrão caminha até ELEV_X=960 e embarca (cabine piso 0, OPEN).
    T.placeThief(940,0);
    T.placePlayer(800,0);
    let sawAuth=false,maxFlips=0,sawRide=false,sawElevState=false; const invalid=new Set();
    for(let i=0;i<500;i++){ // 25 s de sim: cobre o ciclo do elevador voltando ao piso 0 (~10.1 s)
      T.step(0.05);
      const s=T.state();
      if(s.thief.elevAuth)sawAuth=true;
      if(typeof s.thief.flips==='number')maxFlips=Math.max(maxFlips,s.thief.flips);
      if(s.thief.mode==='ride'||s.thief.aiState==='RIDE_ELEVATOR')sawRide=true;
      if(ELEV.includes(s.thief.aiState))sawElevState=true;
      if(typeof s.thief.aiState==='string'&&!VALID.includes(s.thief.aiState))invalid.add(s.thief.aiState);
    }
    T.freeze(false);
    return {sawAuth,maxFlips,sawRide,sawElevState,invalid:[...invalid]};
  },THIEF_VALID_STATES);
  expect(r.invalid).toEqual([]);                        // apenas estados válidos da máquina (SPEC §7.1)
  expect(r.sawAuth).toBe(true);                          // elevador autorizado (condição necessária §7.2.3)
  expect(r.maxFlips).toBeGreaterThanOrEqual(1);            // inversão voluntária ocorreu (policial à frente)
  expect(r.sawElevState).toBe(true);                      // entrou em estado de elevador
  expect(r.sawRide).toBe(true);                            // embarcou no elevador (nunca teletransportou)
  expect(errors).toEqual([]);
});

test('T14: ladrão encrecado no térreo (FUGA sem para onde descer) ⇒ usa elevador (fix oscilação v1.4.2)', async ({page})=>{
  const errors=[];
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('pageerror',e=>errors.push(String(e)));
  await openGame(page);
  const r=await page.evaluate((VALID)=>{
    const T=window.KK.test;
    const ELEV=['RUN_TO_ELEVATOR','WAIT_ELEVATOR','RIDE_ELEVATOR'];
    T.reset(); T.seed(13); T.freeze(true); T.setTime(60); T.setLives(4);
    T.clearObstaclesProbe(); T.setLevel(1);
    // Ladrão no piso 0 (x=200); policial À FRENTE (x=1500, piso 0) ⇒ surpresa de frente ⇒ FUGA.
    // No térreo não há para onde descer (down=null): o modo FUGA fica geometricamente esgotado.
    // v1.4.2 (fix oscilação f0↔f1): esse esgotamento autoriza o elevador — o ladrão atravessa o
    // térreo até a cabine (x=960), embarca e sobe. Janela de 20 s dá tempo de observar o embarque.
    T.placeThief(200,0);
    T.placePlayer(1500,0);
    const seen=new Set(); let sawAuth=false,sawElevState=false,maxFloor=0; const invalid=new Set();
    for(let i=0;i<400;i++){ // 20 s: ladrão atravessa o térreo, chega ao elevador (x=960) e embarca
      T.step(0.05);
      const s=T.state();
      if(typeof s.thief.aiState==='string')seen.add(s.thief.aiState);
      if(s.thief.elevAuth)sawAuth=true;
      if(ELEV.includes(s.thief.aiState))sawElevState=true;
      if(typeof s.thief.aiState==='string'&&!VALID.includes(s.thief.aiState))invalid.add(s.thief.aiState);
      maxFloor=Math.max(maxFloor,s.thief.floor);
    }
    T.freeze(false);
    return {seen:[...seen],sawAuth,sawElevState,maxFloor,invalid:[...invalid]};
  },THIEF_VALID_STATES);
  expect(r.invalid).toEqual([]);                            // apenas estados válidos (RED: aiState indefinido)
  expect(r.seen).toContain('RUN_TO_ELEVATOR');                 // pediu o elevador (encrecado no térreo)
  expect(r.sawAuth).toBe(true);                                 // elevador autorizado (fix oscilação v1.4.2)
  expect(r.sawElevState).toBe(true);                             // entrou em estado de elevador
  expect(r.maxFloor).toBeGreaterThanOrEqual(1);                   // embarcou e subiu pelo elevador (piso 0→1)
  expect(errors).toEqual([]);
});

/* T13b: pin do limiar de percepção frontal (v1.4.2 — 3200, >WORLD_W ⇒ conceito de "de frente"). T13/T14 não
   distinguem o valor exato — sem este teste, reverter CONFIG.AI_FRONT_PERCEPT para menos de 600 passaria
   despercebido pela suíte (policial a 600u à frente deixaria de ser detectado). */
test('T13b: policial a 600u à frente ⇒ inversão voluntária — percepção frontal (v1.4.2: 3200, conceito)', async ({page})=>{
  const errors=[];
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('pageerror',e=>errors.push(String(e)));
  await openGame(page);
  const r=await page.evaluate(()=>{
    const T=window.KK.test;
    T.reset(); T.seed(17); T.freeze(true); T.setTime(60); T.setLives(4);
    T.clearObstaclesProbe(); T.setLevel(1);
    // Policial a 600u À FRENTE (dx*dir>0): dentro da percepção frontal (v1.4.2: 3200).
    // A posição usa a direção REAL do ladrão — independente da geometria da fase.
    T.placeThief(940,0);
    const dir=T.state().thief.dir;
    T.placePlayer(940+600*dir,0);
    let maxFlips=0;
    for(let i=0;i<60;i++){ // 3 s: a primeira avaliação da IA (0,15–0,30 s) já deve inverter
      T.step(0.05);
      const s=T.state();
      if(typeof s.thief.flips==='number')maxFlips=Math.max(maxFlips,s.thief.flips);
    }
    T.freeze(false);
    return {maxFlips,dir};
  });
  expect(r.maxFlips).toBeGreaterThanOrEqual(1); // policial frontal a 600u detectado ⇒ inversão (RED se limiar<600)
  expect(errors).toEqual([]);
});

/* ============ Tarefa 4.2: helicóptero — estados e conclusão da perseguição (SPEC §8) ============ */
/* Máquina de estados do helicóptero: INACTIVE→APPROACH→READY→BOARDING→DEPARTING→ESCAPED.
   Resgate só após chegada física do ladrão + aeronave pronta + animação de embarque/decolagem.
   Seam de teste: snapshot().heli.state expõe heliState (T15/T16/T17). */

test('T15: ladrão chega ao telhado longe do helicóptero → NÃO perde vida', async ({page})=>{
  const errors=[];
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('pageerror',e=>errors.push(String(e)));
  await openGame(page);
  const r=await page.evaluate(()=>{
    const T=window.KK.test;
    // ORDEM: setLevel ANTES de setTime (setLevel→startLevel reseta timeLeft p/ 60) e clearObstacles
    // DEPOIS de setLevel (startLevel→spawnObstacles repopula). Sem obstáculos o teste foca no heli.
    T.reset(); T.seed(7); T.freeze(true); T.setLives(4);
    T.setLevel(1); T.clearObstaclesProbe(); T.setTime(60);
    const hx=T.state().heli.x; // heliX: extremidade oposta à última escada (3→4)
    // Ladrão no telhado, LONGE do helicóptero (extremidade oposta). Policial longe (piso 0) — sem captura.
    T.placeThief(hx<960?1840:80, 4);
    T.placePlayer(960, 0);
    const x0=T.state().thief.x;
    let sawApproach=false, sawReady=false, sawBoarding=false;
    // 8 s de sim (> heliT antigo de 6,5 s): a chegada ao telhado e a expiração de timer NÃO custam vida.
    for(let i=0;i<500;i++){ T.step(0.016);
      const s=T.state();
      if(s.heli.state==='APPROACH')sawApproach=true;
      if(s.heli.state==='READY')sawReady=true;
      if(s.heli.state==='BOARDING')sawBoarding=true;
    }
    const s=T.state();
    T.freeze(false);
    return {lives:s.lives, sawApproach, sawReady, sawBoarding, thiefFloor:s.thief.floor,
            thiefX:s.thief.x, x0, heliState:s.heli.state, timeLeft:s.timeLeft};
  });
  expect(r.lives).toBe(4);                    // NÃO perde vida por chegar ao telhado nem por timer (bug central corrigido)
  expect(r.sawApproach).toBe(true);            // helicóptero entrou em APPROACH (máquina de estados viva)
  expect(r.sawReady).toBe(true);                // máquina progrediu APPROACH→READY (aeronave pronta, sem fuga automática)
  expect(r.sawBoarding).toBe(false);            // ladrão LONGE nunca embarca em 8 s (sem encontro físico ⇒ sem resgate)
  expect(r.thiefFloor).toBe(4);                // ladrão segue no telhado (sem fuga/resolução indevida)
  expect(r.thiefX).toBeLessThan(r.x0);         // ladrão corre em direção ao ponto de resgate (heliX)
  expect(errors).toEqual([]);
});

test('T16: capturar antes de concluir embarque → pontua, avança fase, sem perda', async ({page})=>{
  const errors=[];
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('pageerror',e=>errors.push(String(e)));
  await openGame(page);
  const r=await page.evaluate(()=>{
    const T=window.KK.test;
    // ORDEM: setLevel ANTES de setTime (setLevel→startLevel reseta timeLeft); clearObstacles DEPOIS.
    T.reset(); T.seed(7); T.freeze(true); T.setLives(4);
    T.setLevel(1); T.clearObstaclesProbe(); T.setTime(30);
    const hx=T.state().heli.x;
    T.placeThief(hx, 4);   // ladrão no ponto de resgate (telhado)
    T.placePlayer(960, 0); // policial longe (piso 0) — sem captura interferindo
    // dirigir até BOARDING (APPROACH 1,5 s → READY → ladrão no ponto ⇒ BOARDING)
    let g=0; while(T.state().heli.state!=='BOARDING' && g++<400) T.step(0.016);
    const boarding=T.state().heli.state;
    // capturar DURANTE BOARDING (antes de concluir): policial no telhado, ao lado do ladrão
    T.placePlayer(hx, 4);
    T.step(0.016);
    const s=T.state();
    T.freeze(false);
    return {boarding, score:s.score, level:s.level, lives:s.lives, state:s.state, heliState:s.heli.state, t:s.timeLeft};
  });
  expect(r.boarding).toBe('BOARDING');         // pré-condição: sequência de embarque em curso
  expect(r.score).toBeGreaterThan(0);           // captura pontua (captureScore)
  expect(r.level).toBe(2);                      // captura avança fase
  expect(r.lives).toBe(4);                      // captura NÃO custa vida (sem perda, sem fuga)
  expect(r.state).toBe('playing');               // jogo segue (nova tentativa)
  expect(errors).toEqual([]);
});

test('T17: embarque concluído → exatamente uma perda de vida, sem captura posterior', async ({page})=>{
  const errors=[];
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('pageerror',e=>errors.push(String(e)));
  await openGame(page);
  const r=await page.evaluate(()=>{
    const T=window.KK.test;
    // ORDEM: setLevel ANTES de setTime (setLevel→startLevel reseta timeLeft); clearObstacles DEPOIS
    // (sem obstáculos, nenhum applyHit(-9s) During DEPARTING não fere a asserção de freeze).
    T.reset(); T.seed(7); T.freeze(true); T.setLives(4);
    T.setLevel(1); T.clearObstaclesProbe(); T.setTime(60);
    const hx=T.state().heli.x;
    T.placeThief(hx, 4);   // ladrão no ponto de resgate (telhado)
    T.placePlayer(960, 0); // policial longe (piso 0) — sem captura interferindo
    // dirigir até DEPARTING (APPROACH → READY → BOARDING concluído ⇒ DEPARTING)
    let g=0; while(T.state().heli.state!=='DEPARTING' && g++<400) T.step(0.016);
    // relógio CONGELADO durante DEPARTING (SPEC §8): amostrar timeLeft ao longo da decolagem
    const times=[T.state().timeLeft];
    for(let i=0;i<30;i++){ T.step(0.016); times.push(T.state().timeLeft); }
    const frozen=new Set(times.map(t=>Math.round(t*1000))).size===1;
    // dirigir até o escape resolver (exatamente uma perda de vida)
    g=0; while(T.state().lives===4 && g++<400) T.step(0.016);
    const livesAfter=T.state().lives;
    // sem dupla penalidade: 1 s a mais não perde vida adicional
    for(let i=0;i<60;i++) T.step(0.016);
    const livesEnd=T.state().lives;
    T.freeze(false);
    return {frozen, livesAfter, livesEnd};
  });
  expect(r.frozen).toBe(true);       // relógio congelado durante DEPARTING (freeze de estado de jogo, não pausa)
  expect(r.livesAfter).toBe(3);      // exatamente uma perda de vida
  expect(r.livesEnd).toBe(3);        // sem captura posterior / sem dupla penalidade
  expect(errors).toEqual([]);
});

/* ============ Tarefa 5.1: obstáculos — contrato comum + geometria/física unificadas (SPEC §9) ============ */
/* T20 (curva de dificuldade / fase 30) é da Task 5.2 — escopo explícito do ruling. Aqui só T18/T19. */

test('T18: carrinho aproxima-se em ambos os sentidos → salto possível; sem reversão injusta junto ao personagem', async ({page})=>{
  const errors=[];
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('pageerror',e=>errors.push(String(e)));
  await openGame(page);
  const r=await page.evaluate(()=>{
    const T=window.KK.test;
    // Cenário: policial corre DE ENCONTRO ao carrinho que se aproxima e salta por cima.
    // (Com JUMP_V=470/G=2000 e carrinho a 75 u/s, o salto só limpa um carrinho frontal se o
    //  policial fechar relativo correndo — §9.5: frente 82u úteis vs 34u no mesmo sentido.)
    function scenario(side){ // side=-1: carrinho nasce à esquerda; +1: à direita
      T.reset(); T.seed(202); T.freeze(true); T.setTime(60); T.setLives(4);
      T.clearObstaclesProbe();
      const px0=960;                      // policial começa no centro (longe das extremidades)
      T.placePlayer(px0,0);
      // Carrinho nasce 300u do policial com direção INICIAL para o policial (dir=-side):
      // fluxo de aproximação frontal (§9.2) assume a partir de 240u.
      T.spawnObstacleProbe('cart',0,px0+side*300,{dir:-side});
      // Policial corre em direção FIXA (para o carrinho) e salta por cima quando próximo.
      // Direção fixa evita oscilação pós-ultrapassagem; fecha a velocidade relativa (§9.5).
      T.setKey('ArrowLeft',side<0); T.setKey('ArrowRight',side>0);
      let collided=false, reversalNear=false, minDist=1e9, jumped=false;
      let lastDir=null;
      for(let i=0;i<300;i++){
        const s=T.state();
        const cart=s.obstacles.find(o=>o.type==='cart');
        if(!cart)break;
        const pox=s.player.x;                       // posição REAL do policial (ele corre)
        const dist=Math.abs(cart.x-pox);
        minDist=Math.min(minDist,dist);
        if(dist<50&&!jumped){T.pressOnce(' ');jumped=true;} // salta por cima (janela útil §9.5)
        if(lastDir!==null&&dist<60&&cart.dir!==lastDir)reversalNear=true; // reversão junto ao personagem
        lastDir=cart.dir;
        const tBefore=T.state().timeLeft;
        T.step(0.016);
        if(tBefore-T.state().timeLeft>1)collided=true; // colisão comum → −9 s (tique natural só 0.016/quadro)
      }
      T.setKey('ArrowLeft',false);T.setKey('ArrowRight',false);T.setKey(' ',false);T.freeze(false);
      return {collided,reversalNear,minDist,jumped};
    }
    return {left:scenario(-1),right:scenario(1)};
  });
  // O fluxo de aproximação frontal traz o carrinho até o policial nos DOIS sentidos
  expect(r.left.jumped).toBe(true);  expect(r.left.minDist).toBeLessThan(60);
  expect(r.right.jumped).toBe(true); expect(r.right.minDist).toBeLessThan(60);
  // Sem reversão injusta junto ao personagem (o bug `rebatimento perto do elevador` não volta)
  expect(r.left.reversalNear).toBe(false);
  expect(r.right.reversalNear).toBe(false);
  // Salto possível: o policial limpa o carrinho (nenhuma penalidade de −9 s no encontro)
  expect(r.left.collided).toBe(false);
  expect(r.right.collided).toBe(false);
  expect(errors).toEqual([]);
});

test('T19: bola alta versus baixa → alta permite agachar em janela útil; baixa exige salto', async ({page})=>{
  const errors=[];
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('pageerror',e=>errors.push(String(e)));
  await openGame(page);
  const r=await page.evaluate(()=>{
    const T=window.KK.test;
    const PX=960;
    // A) Bola BAIXA: agachar NÃO passa (colide); saltar desvia.
    function lowBall(){
      T.reset(); T.seed(303); T.freeze(true); T.setTime(60); T.setLives(4);
      T.clearObstaclesProbe(); T.placePlayer(PX,0);
      T.spawnObstacleProbe('ball',0,PX+240,{high:false,dir:-1});
      // A1) agachado: colide (a bola baixa não oferece janela de agachamento)
      T.setKey('ArrowDown',true);
      let crouchHit=false;
      for(let i=0;i<240;i++){ const tB=T.state().timeLeft; T.step(0.016); if(tB-T.state().timeLeft>1){crouchHit=true;break;} }
      T.setKey('ArrowDown',false);
      // A2) pulando: desvia (sem nova penalidade após o reset de contato)
      T.reset(); T.seed(303); T.freeze(true); T.setTime(60); T.setLives(4);
      T.clearObstaclesProbe(); T.placePlayer(PX,0);
      T.spawnObstacleProbe('ball',0,PX+240,{high:false,dir:-1});
      let jumpHit=false, sawHigh=false;
      for(let i=0;i<240;i++){
        const s=T.state(); const b=s.obstacles.find(o=>o.type==='ball');
        if(b){ const hc=b.pose.hc; if(hc>31)sawHigh=true;
          // salta quando a bola está próxima (janela para limpar por cima). Disparo a ~16 u: a bola
          // (70 u/s) chega ~0,23 s depois — pico do salto (470/2000 → ápice 0,235 s, 55 u) limpa a bola.
          if(Math.abs(b.x-s.player.x)<16)T.pressOnce(' '); }
        const tB=T.state().timeLeft;
        T.step(0.016);
        if(tB-T.state().timeLeft>1){jumpHit=true;break;}
      }
      T.freeze(false);
      return {crouchHit,jumpHit,sawHigh};
    }
    // B) Bola ALTA: agachar passa na janela útil (arco sincronizado → ápice no encontro).
    function highBall(){
      T.reset(); T.seed(404); T.freeze(true); T.setTime(60); T.setLives(4);
      T.clearObstaclesProbe(); T.placePlayer(PX,0);
      T.spawnObstacleProbe('ball',0,PX+240,{high:true,dir:-1});
      // Sincroniza a fase do arco: ápice (janela de agachamento) no instante do encontro.
      const b0=T.state().obstacles.find(o=>o.type==='ball');
      const period=b0.pose.period, speed=b0.speed;
      const dCross=Math.abs((PX+240)-PX)/speed;
      const t0=((period/2-dCross)%period+period)%period;
      // reposiciona a fase: reinjeta a bola com t0 (mesma geometria, fase previsível §9.3)
      T.clearObstaclesProbe(); T.placePlayer(PX,0);
      T.spawnObstacleProbe('ball',0,PX+240,{high:true,dir:-1,t:t0});
      // B1) agachado: passa (nenhuma penalidade) — a base da bola fica acima de 22 u
      T.setKey('ArrowDown',true);
      let crouchHit=false, minBase=1e9;
      for(let i=0;i<240;i++){
        const s=T.state(); const b=s.obstacles.find(o=>o.type==='ball');
        // Janela de amostragem ±20 u (0,571 s) — menor que a região "alta" do arco (base>22 dura
        // 0,786 s por período), garantindo que a amostragem fique inteira dentro da janela útil.
        if(b&&Math.abs(b.x-s.player.x)<20)minBase=Math.min(minBase,b.pose.hc-9);
        const tC=T.state().timeLeft;
        T.step(0.016);
        if(tC-T.state().timeLeft>1){crouchHit=true;break;}
      }
      T.setKey('ArrowDown',false);
      // B2) em pé: colide (topo em pé 44 u > base da bola) — confirma que a janela é de agachamento
      T.reset(); T.seed(404); T.freeze(true); T.setTime(60); T.setLives(4);
      T.clearObstaclesProbe(); T.placePlayer(PX,0);
      T.spawnObstacleProbe('ball',0,PX+240,{high:true,dir:-1,t:t0});
      let standHit=false;
      for(let i=0;i<240;i++){ const tD=T.state().timeLeft; T.step(0.016); if(tD-T.state().timeLeft>1){standHit=true;break;} }
      T.freeze(false);
      return {crouchHit,standHit,minBase};
    }
    // C) Bola avança ao policial ("como carrinhos", Task 5): uma bola nascendo AFASTANDO-SE do
    //    policial reverte na zona de ativação (240 u) e fecha a distância — mesmo padrão do carrinho.
    function chaseBall(){
      T.reset(); T.seed(505); T.freeze(true); T.setTime(60); T.setLives(4);
      T.clearObstaclesProbe(); T.placePlayer(PX,0);
      T.spawnObstacleProbe('ball',0,PX+100,{high:false,dir:1}); // nasce 100 u à direita, afastando-se
      let turned=false,minDist=1e9;
      for(let i=0;i<60;i++){
        const s=T.state(); const b=s.obstacles.find(o=>o.type==='ball');
        if(!b)break;
        minDist=Math.min(minDist,Math.abs(b.x-PX));
        if(b.dir===-1)turned=true; // reverteu em direção ao policial (padrão do carrinho §9.2)
        T.step(0.016);
      }
      T.freeze(false);
      return {turned,minDist};
    }
    return {low:lowBall(),high:highBall(),chase:chaseBall()};
  });
  // Bola baixa: agachar colide (exige salto); saltar desvia
  expect(r.low.crouchHit).toBe(true);
  expect(r.low.jumpHit).toBe(false);
  // Bola alta: agachar passa na janela útil; em pé colide (a janela é realmente de agachamento)
  expect(r.high.crouchHit).toBe(false);
  expect(r.high.standHit).toBe(true);
  // A base da bola alta, na passagem, fica acima da hitbox agachada (22 u) — §9.3
  expect(r.high.minBase).toBeGreaterThan(22);
  // A bola avança em direção ao policial ("como carrinhos", Task 5): nasce afastando-se, reverte e fecha a distância
  expect(r.chase.turned).toBe(true);
  expect(r.chase.minDist).toBeLessThan(100);
  expect(errors).toEqual([]);
});

/* ============ Tarefa 5.2: curva de dificuldade + validador de superabilidade (SPEC §10/§9.5) ============ */
/* T20 (SPEC §13): "Fase 30 — velocidades limitadas, ondas superáveis, tempo inicial fixo 60 s".
   Seam de teste: KK.test.profileProbe(level) expõe phaseProfile (curva §10) e KK.test.superableProbe()
   expõe o validador de superabilidade (janela de salto §9.5) sobre a onda real spawnada. */

test('T20: Fase 30 — velocidades limitadas, ondas superáveis, tempo inicial fixo 60 s', async ({page})=>{
  const errors=[];
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('pageerror',e=>errors.push(String(e)));
  await openGame(page);
  const r=await page.evaluate(()=>{
    const T=window.KK.test;
    T.reset(); T.seed(30); T.freeze(true); T.setLives(4);
    T.setLevel(30);
    const s=T.state();
    const prof=T.profileProbe(30);                       // curva §10 na fase 30 (teto)
    const carts=s.obstacles.filter(o=>o.type==='cart');
    const planes=s.obstacles.filter(o=>o.type==='plane');
    const maxCart=carts.length?Math.max(...carts.map(o=>o.speed)):0;
    const maxPlane=planes.length?Math.max(...planes.map(o=>o.speed)):0;
    return {
      timeLeft:s.timeLeft,
      maxCart, maxPlane,
      profCart:prof.cartSpeed, profPlane:prof.planeSpeed, profThief:prof.thiefSpeed,
      superable:T.superableProbe(),
      nCarts:carts.length, nPlanes:planes.length,
      nBalls:s.obstacles.filter(o=>o.type==='ball').length,
      nRadios:s.obstacles.filter(o=>o.type==='radio').length,
    };
  });
  // (1) Tempo inicial FIXO por tentativa (Task 1.1 — CONFIG.TIME_MAX=60), mesmo na fase 30.
  expect(Math.round(r.timeLeft)).toBe(60);
  // (2) Velocidades LIMITADAS aos tetos da curva §10 (fase 30 = teto: carrinho ≤135, avião ≤240, ladrão ≤170).
  expect(r.maxCart).toBeLessThanOrEqual(135);
  expect(r.maxPlane).toBeLessThanOrEqual(240);
  expect(r.maxPlane).toBeGreaterThan(180); // biplano MAIS rápido que o policial (OFF_SPEED=180) — decisão do dono (Task 4)
  expect(r.profThief).toBeLessThanOrEqual(170);
  // (3) Ondas superáveis: o validador de trajetória (§9.5) aprova a densidade da fase 30.
  expect(r.superable).toBe(true);
  // (4) A fase 30 realmente tem obstáculos (a curva não os elimina no teto).
  expect(r.nCarts).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('T20b: introdução gradual segue a tabela §10 (bolas→rádios→carrinhos→biplanos→bolas altas)', async ({page})=>{
  const errors=[];
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('pageerror',e=>errors.push(String(e)));
  await openGame(page);
  const r=await page.evaluate(()=>{
    const T=window.KK.test;
    T.reset(); T.seed(7); T.freeze(true); T.setLives(4);
    const counts={};
    for(const lv of [1,2,3,4,5]){
      T.setLevel(lv);
      const s=T.state();
      counts[lv]={
        carts:s.obstacles.filter(o=>o.type==='cart').length,
        radios:s.obstacles.filter(o=>o.type==='radio').length,
        planes:s.obstacles.filter(o=>o.type==='plane').length,
        planeSpeed:Math.max(0,...s.obstacles.filter(o=>o.type==='plane').map(o=>o.speed)),
        balls:s.obstacles.filter(o=>o.type==='ball').length,
        highBalls:s.obstacles.filter(o=>o.type==='ball'&&o.high===true).length,
      };
    }
    T.freeze(false);
    return counts;
  });
  // §10: fase 1 = só bolas baixas (NÃO carrinhos); fase 2 introduz rádios; fase 3 carrinhos;
  //       fase 4 biplanos; fase 5 bolas altas (25%).
  expect(r[1].carts).toBe(0);            // fase 1: sem carrinhos (aprendizado de salto só com bolas)
  expect(r[1].balls).toBeGreaterThan(0); // fase 1: bolas presentes
  expect(r[2].radios).toBeGreaterThan(0);// fase 2: introduz rádios
  expect(r[3].carts).toBeGreaterThan(0); // fase 3: introduz carrinhos
  expect(r[4].planes).toBeGreaterThan(0);// fase 4: introduz biplanos
  expect(r[4].planeSpeed).toBeGreaterThan(180); // fase 4: biplano MAIS rápido que o policial (§10: 185 > OFF_SPEED=180)
  expect(r[5].highBalls).toBeGreaterThan(0); // fase 5: introduz bolas altas
  expect(errors).toEqual([]);
});

/* T23 (SPEC §13): "Abrir HTML offline e redimensionar | Sem requisições externas, sem distorção, arte pixelada legível".
   Afirmas: zero requisições http/https (single-file zero-dependencies), image-rendering:pixelated, e buffer lógico
   640×480 inalterado ao redimensionar a viewport (canvas não distorce/colapsa). */
test('T23: abrir offline sem requisições externas; redimensionar sem distorção', async ({page})=>{
  const external=[];
  page.on('request',req=>{
    const url=req.url();
    if(url.startsWith('http:')||url.startsWith('https:'))external.push(url);
  });
  const errors=[];
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('pageerror',e=>errors.push(String(e)));
  await openGame(page);
  // (1) Arte pixelada legível: image-rendering:pixelated no canvas (sem suavização/blur).
  const rendering=await page.evaluate(()=>getComputedStyle(document.getElementById('cv')).imageRendering);
  expect(rendering).toBe('pixelated');
  // (2) Redimensionar não distorce: buffer lógico fixo 640×480, canvas visível após resize extremo.
  const before=await page.evaluate(()=>{const cv=document.getElementById('cv');return{w:cv.width,h:cv.height};});
  expect(before).toEqual({w:640,h:480});
  await page.setViewportSize({width:320,height:200});
  await page.setViewportSize({width:1280,height:800});
  const after=await page.evaluate(()=>{const cv=document.getElementById('cv');return{w:cv.width,h:cv.height,cw:cv.clientWidth,ch:cv.clientHeight};});
  expect(after.w).toBe(640);            // buffer interno NÃO muda com a viewport (sem distorção de resolução)
  expect(after.h).toBe(480);
  expect(after.cw).toBeGreaterThan(0); // canvas permanece visível (não colapsa)
  expect(after.ch).toBeGreaterThan(0);
  expect(after.cw/after.ch).toBeCloseTo(640/480,1); // proporção de exibição preservada (fit() letterbox 4:3)
  // (3) Zero requisições externas: o jogo é autocontido (file:// + inline), nada de rede.
  //     Afirmado APÓS os resizes: nenhuma requisição lazy durante/after redimensionamento passa.
  expect(external).toEqual([]);
  expect(errors).toEqual([]);
});

/* T24 (SPEC §13): "Jogar vários níveis e reiniciar | Controles, áudio, mapa e HUD estáveis; sem acúmulo indevido de entidades".
   Afirmas: atravessar níveis 1–8 + reiniciar repetidamente mantém contagens de entidades BOUNDED (sem vazamento/
   acúmulo entre tentativas) e state() coerente (level/lives/timeLeft válidos) a cada transição. */
test('T24: jogar vários níveis e reiniciar sem acúmulo indevido de entidades', async ({page})=>{
  const errors=[];
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('pageerror',e=>errors.push(String(e)));
  await openGame(page);
  await page.keyboard.press('Enter'); // gesto real: inicia o jogo e cria o AudioContext (initAudio, kk.html:214)
  const r=await page.evaluate(()=>{
    const T=window.KK.test;
    T.reset(); T.seed(11); T.freeze(true); T.setLives(4);
    const max={obstacles:0,bonuses:0,particles:0,floaters:0,contacts:0,passengers:0};
    let levelsOk=true;
    const bump=c=>{for(const k in max)max[k]=Math.max(max[k],c[k]);};
    for(let lv=1;lv<=8;lv++){
      T.setLevel(lv);
      const s=T.state();
      if(s.level!==lv)levelsOk=false;               // §13 T24: os níveis realmente mudam (1–8)
      bump(T.entityCountsProbe());
      // Gera transitórios REAIS (colisão comum com carrinho → floater −9s) para exercitar as coleções.
      T.placePlayer(300,0); T.spawnObstacleProbe('cart',0,300);
      for(let i=0;i<4;i++)T.step(0.016);
      bump(T.entityCountsProbe());
    }
    // Reiniciar repetidamente: contagens permanecem bounded (sem acúmulo entre tentativas).
    for(let i=0;i<10;i++){ T.reset(); bump(T.entityCountsProbe()); }
    T.freeze(false);
    return {max,levelsOk,audio:T.audioProbe()};
  });
  // Sem acúmulo: TODAS as coleções de entidades bounded ao atravessar níveis 1–8 + 10 reinícios.
  expect(r.max.obstacles).toBeGreaterThan(0);       // não-vazio (não é vacuous)
  expect(r.max.obstacles).toBeLessThanOrEqual(40); // teto generoso; spawn bounded por nível/pool
  expect(r.max.bonuses).toBeLessThanOrEqual(4);    // orçamento de itens 4/tentativa (ITEM_BUDGET)
  expect(r.max.particles).toBeLessThanOrEqual(200);// transitórios decolisão não acumulam entre tentativas
  expect(r.max.floaters).toBeLessThanOrEqual(30);  // floaters de feedback local decaem (vida 0.9s), não acumulam
  expect(r.max.contacts).toBeLessThanOrEqual(10);  // contatos de rádio liberam na separação física
  expect(r.max.passengers).toBeLessThanOrEqual(4); // cabine do elevador bounded
  expect(r.levelsOk).toBe(true);                    // setLevel mudou o nível a cada iteração (1–8)
  expect(r.audio.ac).toBe(true);                     // AudioContext real criado no gesto Enter (§13 T24: áudio estável)
  expect(errors).toEqual([]);
});

/* ===== Gamepad físico (roadmap #1) — mapeamento puro ===== */
test('TGP1: mapeamento puro — D-pad, analógico com deadzone, A=saltar, Start=pausa', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(() => {
    const mk = () => ({ buttons: Array.from({length:17},()=>({pressed:false,value:0})), axes:[0,0], connected:true });
    const map = window.KK.test.gamepadMap;
    const out = {};
    let g = mk(); g.buttons[12].pressed = true;
    const m = map(g);
    out.dpadUp = m.up; out.dpadUpOnly = !m.down && !m.left && !m.right && !m.jump && !m.pause;
    g = mk(); g.axes[0] = -1; out.stickLeft = map(g).left;
    g = mk(); g.axes[0] = 0.1; out.stickBelowDeadzone = map(g).left || map(g).right;
    g = mk(); g.axes[1] = -1; out.stickUp = map(g).up;
    g = mk(); g.axes[1] = 1; out.stickDown = map(g).down;
    g = mk(); g.buttons[0].pressed = true; out.jump = map(g).jump;
    g = mk(); g.buttons[9].pressed = true; out.pause = map(g).pause;
    const n = map(null);
    out.nullPadAllFalse = !n.up && !n.down && !n.left && !n.right && !n.jump && !n.pause;
    return out;
  });
  expect(r.dpadUp).toBe(true);
  expect(r.dpadUpOnly).toBe(true);
  expect(r.stickLeft).toBe(true);
  expect(r.stickBelowDeadzone).toBe(false); // 0.1 < deadzone 0.25 → nada
  expect(r.stickUp).toBe(true);
  expect(r.stickDown).toBe(true);
  expect(r.jump).toBe(true);
  expect(r.pause).toBe(true);
  expect(r.nullPadAllFalse).toBe(true);
});

/* ===== Gamepad físico (integração) — stub de navigator.getGamepads antes do load ===== */
const PAD_STUB = () => {
  window.__pad = { buttons: Array.from({length:17},()=>({pressed:false,value:0})), axes:[0,0], connected:true };
  Object.defineProperty(navigator, 'getGamepads', { value: () => [window.__pad] });
};

test('TGP2: D-pad/analógico movem o policial; teclado continua funcionando (merge OR, sem clobber)', async ({ page }) => {
  await page.addInitScript(PAD_STUB);
  await openGame(page);
  const r = await page.evaluate(() => {
    const T=window.KK.test; T.reset(); T.seed(7); T.freeze(true); T.setTime(60); T.setLives(4);
    T.clearObstaclesProbe(); T.placePlayer(300,0); T.placeThief(1700,0);
    const x0=T.state().player.x;
    // D-pad esquerda (btn 14) → anda para a esquerda
    window.__pad.buttons[14].pressed=true; T.pollGamepad();
    for(let i=0;i<10;i++)T.step(0.016);
    const xLeft=T.state().player.x;
    // solta D-pad; analógico X=-1 (deadzone 0.25) → continua esquerda
    window.__pad.buttons[14].pressed=false; window.__pad.axes[0]=-1; T.pollGamepad();
    for(let i=0;i<10;i++)T.step(0.016);
    const xStick=T.state().player.x;
    // teclado continua: seta direita via keys map → anda para a direita
    window.__pad.axes[0]=0; T.pollGamepad(); T.setKey('ArrowRight',true);
    for(let i=0;i<10;i++)T.step(0.016);
    const xKey=T.state().player.x;
    T.setKey('ArrowRight',false); T.freeze(false);
    return {x0,xLeft,xStick,xKey};
  });
  expect(r.xLeft).toBeLessThan(r.x0);      // D-pad esquerda move
  expect(r.xStick).toBeLessThan(r.xLeft);  // analógico também move
  expect(r.xKey).toBeGreaterThan(r.xStick);// teclado coexiste (merge OR)
});

test('TGP3: A/Cross (btn 0) salta — level-triggered como o espaço do teclado', async ({ page }) => {
  await page.addInitScript(PAD_STUB);
  await openGame(page);
  const r = await page.evaluate(() => {
    const T=window.KK.test; T.reset(); T.seed(7); T.freeze(true); T.setTime(60); T.setLives(4);
    T.clearObstaclesProbe(); T.placePlayer(300,0); T.placeThief(1700,0);
    const g0=T.state().player.grounded;
    window.__pad.buttons[0].pressed=true; T.pollGamepad();
    T.step(0.016);
    const s=T.state();
    T.freeze(false);
    return {g0, vy:s.player.vy, grounded:s.player.grounded};
  });
  expect(r.g0).toBe(true);
  expect(r.vy).toBeGreaterThan(0);       // pulo aplicado (JUMP_V=470)
  expect(r.grounded).toBe(false);         // saiu do chão
});

test('TGP4: Start/Options (btn 9) pausa e despausa — espelha a tecla P', async ({ page }) => {
  await page.addInitScript(PAD_STUB);
  await openGame(page);
  const r = await page.evaluate(() => {
    const T=window.KK.test; T.reset(); T.seed(7); T.freeze(true); T.setTime(60); T.setLives(4);
    T.clearObstaclesProbe(); T.placePlayer(300,0); T.placeThief(1700,0);
    const p0=T.state().paused;
    window.__pad.buttons[9].pressed=true; T.pollGamepad();
    const p1=T.state().paused;
    const t1=T.state().timeLeft; for(let i=0;i<5;i++)T.step(0.016);
    const tFrozen=T.state().timeLeft===t1;           // pausado → relógio congelado
    window.__pad.buttons[9].pressed=false; T.pollGamepad();
    window.__pad.buttons[9].pressed=true; T.pollGamepad(); // nova borda → despausa
    const p2=T.state().paused;
    T.freeze(false);
    return {p0,p1,tFrozen,p2};
  });
  expect(r.p0).toBe(false);
  expect(r.p1).toBe(true);   // Start pausa
  expect(r.tFrozen).toBe(true);
  expect(r.p2).toBe(false);  // Start de novo despausa
});

test('TGP5: A/Cross na tela título inicia o jogo (mesma rotina do Enter)', async ({ page }) => {
  await page.addInitScript(PAD_STUB);
  await openGame(page);
  const r = await page.evaluate(() => {
    const s0=window.KK.state;
    window.__pad.buttons[0].pressed=true; window.KK.test.pollGamepad();
    const s1=window.KK.state;
    const titleHidden=document.getElementById('title').style.display==='none';
    window.__pad.buttons[0].pressed=false; window.KK.test.pollGamepad();
    return {s0,s1,titleHidden};
  });
  expect(r.s0).toBe('title');
  expect(r.s1).toBe('playing');
  expect(r.titleHidden).toBe(true);
});

test('TGP6: Start na tela título inicia o jogo; Start segurado não pausa o jogo recém-iniciado', async ({ page }) => {
  await page.addInitScript(PAD_STUB);
  await openGame(page);
  const r = await page.evaluate(() => {
    const s0=window.KK.state;
    window.__pad.buttons[9].pressed=true; window.KK.test.pollGamepad(); // borda inicia
    const s1=window.KK.state;
    const pausedRightAfter=window.KK.test.state().paused; // Start segurado NÃO deve pausar
    window.__pad.buttons[9].pressed=false; window.KK.test.pollGamepad();
    return {s0,s1,pausedRightAfter};
  });
  expect(r.s0).toBe('title');
  expect(r.s1).toBe('playing');
  expect(r.pausedRightAfter).toBe(false);
});

test('TGP7: gamepad ↓ (analógico) desembarca do elevador durante OPEN — merge completo (bug: downNow lia keys direto)', async ({page})=>{
  const errors=[];
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(PAD_STUB);
  await openGame(page);
  const r=await page.evaluate(()=>{
    const T=window.KK.test;
    T.reset(); T.seed(7); T.freeze(true); T.setTime(60); T.setLives(4);
    T.clearObstaclesProbe(); T.placeThief(1700,0);
    const out={};
    T.placePlayer(960,0);
    // Embarca com analógico para cima (axes[1]=-1 → gp.up)
    window.__pad.axes[1]=-1; T.pollGamepad(); T.step(0.05);
    window.__pad.axes[1]=0; T.pollGamepad(); T.step(0.05);
    out.boardedMode=T.state().player.mode;
    // ↓ em trânsito (MOVING) NÃO desembarca
    let g=0; while(T.state().elev.phase!=='MOVING'&&g++<500)T.step(0.05);
    window.__pad.axes[1]=1; T.pollGamepad(); T.step(0.05);
    window.__pad.axes[1]=0; T.pollGamepad(); T.step(0.05);
    out.transitMode=T.state().player.mode; out.transitPass=T.state().elev.passengers.length;
    // ↓ durante OPEN (cabine parada) desembarca
    g=0; while(T.state().elev.phase!=='OPEN'&&g++<500)T.step(0.05);
    window.__pad.axes[1]=1; T.pollGamepad(); T.step(0.05);
    window.__pad.axes[1]=0; T.pollGamepad(); T.step(0.05);
    out.exitMode=T.state().player.mode; out.exitFloor=T.state().player.floor; out.exitPass=T.state().elev.passengers.length;
    T.freeze(false);
    return out;
  });
  expect(r.boardedMode).toBe('ride');
  expect(r.transitMode).toBe('ride'); expect(r.transitPass).toBe(1); // ↓ em trânsito não sai
  expect(r.exitMode).toBe('walk'); expect(r.exitPass).toBe(0);       // ↓ em OPEN sai (bug corrigido)
  expect(errors).toEqual([]);
});

/* TGP8 (fallback de D-pad via eixos hat) removido: o fallback assumia eixos ±1 e leu o eixo hat
   de controle genérico/D-Input com valor de repouso > 0.5 → gp.down travado (agachar não levantava).
   Revertido em 9aabdcf→revert. D-pad de controle genérico exige o layout real (diagnóstico) — ver roadmap. */

/* ===== Calibração de gamepad (roadmap #5) — TGP9/TGP10 ===== */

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
    const T = window.KK.test; T.reset(); T.freeze(true); T.setTime(60); T.setLives(4);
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
    const T = window.KK.test; T.reset(); T.freeze(true); T.setTime(60); T.setLives(4);
    T.clearObstaclesProbe(); T.placePlayer(300,0); T.placeThief(1700,0);
    window.__pad.axes = Array(10).fill(0); window.__pad.buttons[14].pressed = true; // baseline: D-pad btn 14
    T.pollGamepad(); for(let i=0;i<10;i++) T.step(0.016);
    const x1 = T.state().player.x;
    window.__pad.buttons[14].pressed = false; T.pollGamepad(); T.freeze(false);
    return x1;
  });
  expect(ok).toBeLessThan(300);
});

/* I-1 (review v1.2): fonte analógica calibrada registra a deflexão EXTREMA (não a primeira detecção,
   que é dependente do timing) — repouso nunca dispara, deflexão total sempre dispara. */
test('TGP11: fonte analógica calibrada rastreia a deflexão extrema — repouso não dispara (I-1)', async ({ page }) => {
  await page.addInitScript(PAD_STUB);
  await openGame(page);
  const saved = await page.evaluate(() => {
    const T = window.KK.test;
    window.__pad.id='ANALOG-PAD';
    window.__pad.axes = Array(10).fill(0);
    const tick = () => T.pollGamepad();
    T.startCalo();
    // Fase ←: empurrão analógico LENTO — primeira detecção 0.1, depois deflexão total -1, solta
    window.__pad.axes[2] = 0.1; for(let i=0;i<10;i++) tick();
    window.__pad.axes[2] = -1;  for(let i=0;i<10;i++) tick();
    window.__pad.axes[2] = 0;   for(let i=0;i<10;i++) tick();
    // Demais fases: hat digital no eixo 9 (pressão → repouso por fase)
    const press = (mut) => { mut(); for(let i=0;i<80;i++) tick(); };
    const release = () => { window.__pad.axes = Array(10).fill(0); window.__pad.buttons.forEach(b=>b.pressed=false); for(let i=0;i<80;i++) tick(); };
    press(()=>{ window.__pad.axes[9]=1; }); release();                                    // →
    press(()=>{ window.__pad.axes[9]=-1; window.__pad.axes[1]=-1; }); release();            // ↑
    press(()=>{ window.__pad.axes[9]=1; window.__pad.axes[1]=1; }); release();              // ↓
    press(()=>{ window.__pad.buttons[0].pressed=true; }); release();                        // A
    press(()=>{ window.__pad.buttons[9].pressed=true; }); release();                        // Start
    return JSON.parse(localStorage.getItem('kk-gpmap:ANALOG-PAD'));
  });
  expect(saved.v).toBe(1);
  // A fonte do eixo analógico registrado é a deflexão extrema (-1), não a primeira detecção (0.1)
  expect(saved.map.left.axes).toContainEqual([2,-1]);
  // Runtime: deflexão total dispara; repouso (0) NUNCA dispara (|0−(−1)|=1 > 0.3)
  const r = await page.evaluate((map) => {
    const gm = window.KK.test.gamepadMap;
    const mk = () => ({ buttons: Array.from({length:17},()=>({pressed:false,value:0})), axes: Array.from({length:10},()=>0), mapping:'' });
    let g = mk(); g.axes[2] = -1; const fires = gm(g, map).left;
    g = mk(); const restNo = gm(g, map).left;
    return { fires, restNo };
  }, saved.map);
  expect(r.fires).toBe(true);
  expect(r.restNo).toBe(false);
});

/* I-2 (review v1.2): gatilho automático — o fluxo primário do dono (controle novo → overlay abre sozinho
   na tela título) precisa de cobertura de regressão, incluindo a semântica "uma vez por página" (caloAutoDone). */
test('TGP12: gatilho automático abre a calibração na tela título; stub sem id não dispara; controle já calibrado não reabre', async ({ page }) => {
  await page.addInitScript(PAD_STUB);
  await openGame(page);
  // Stub sem id (como no resto da suíte): nunca dispara o gatilho automático
  await page.evaluate(() => { for(let i=0;i<10;i++) window.KK.test.pollGamepad(); });
  expect(await page.$eval('#calo', el => el.style.display)).toBe('none');
  // Controle com id na tela título → overlay abre sozinho
  await page.evaluate(() => { window.__pad.id='AUTO-PAD'; window.KK.test.pollGamepad(); });
  expect(await page.$eval('#calo', el => el.style.display)).toBe('flex');
  // Esc pula — e NÃO reabre (caloAutoDone: uma vez por página)
  await page.keyboard.press('Escape');
  expect(await page.$eval('#calo', el => el.style.display)).toBe('none');
  await page.evaluate(() => { for(let i=0;i<10;i++) window.KK.test.pollGamepad(); });
  expect(await page.$eval('#calo', el => el.style.display)).toBe('none');
  expect(await page.evaluate(() => localStorage.getItem('kk-gpmap:AUTO-PAD'))).toBeNull();
  // Controle já calibrado (mapa salvo) → gatilho automático não dispara após reload
  await page.evaluate(() => { localStorage.setItem('kk-gpmap:AUTO-PAD', JSON.stringify({v:1,map:{},ts:1})); });
  await page.reload();
  await page.waitForFunction(() => window.KK && window.KK.test && window.KK.test.ready);
  await page.evaluate(() => { window.__pad.id='AUTO-PAD'; for(let i=0;i<10;i++) window.KK.test.pollGamepad(); });
  expect(await page.$eval('#calo', el => el.style.display)).toBe('none');
});

/* Versionamento visível (pedido do dono, 2026-12-14): a tela título exibe a versão do jogo —
   relatórios de bug/playtest passam a identificar a versão sem abrir o console. */
test('TGP13: tela título exibe a versão (KK.version) — versionamento visível ao jogador', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(() => ({
    ver: window.KK.version,
    footer: (document.querySelector('#title .ver') || {}).textContent || ''
  }));
  expect(r.ver).toMatch(/^v\d+\.\d+/);
  expect(r.footer).toBe(r.ver);
});

/* ===== v1.7.0 — Registro de recordes (roadmap §8) ===== */
/* THS1: lógica da tabela (ordenação desc / corte em 15 / empate estável), chave PERMANENTE sem versão,
   persistência entre reloads, storage corrompido/entrada inválida → tabela vazia sem crash,
   qualificação top-15 (plenária: score estritamente maior que o 15º). */
test('THS1: recordes — kk-hs persiste entre reloads, ordena desc, corta em 15, empate estável, corrompido → vazio', async ({ page }) => {
  await openGame(page);
  // Act 1: submit ordena por score descendente; grava em kk-hs (chave sem versão do jogo)
  const r1 = await page.evaluate(() => {
    const P = window.KK.test.highScoresProbe;
    P.clear();
    P.submit('AAA', 1, 100);
    P.submit('BBB', 2, 300);
    P.submit('CCC', 3, 200);
    return { list: P.list(), raw: localStorage.getItem('kk-hs') };
  });
  expect(r1.list.map(e => e.n)).toEqual(['BBB', 'CCC', 'AAA']);
  expect(r1.raw).not.toBeNull();
  expect(JSON.parse(r1.raw).v).toBe(1);
  // Act 2: corte em 15 (20 submits → top 15) + empate estável (registro anterior primeiro)
  const r2 = await page.evaluate(() => {
    const P = window.KK.test.highScoresProbe;
    P.clear();
    for (let i = 0; i < 20; i++) P.submit('N' + i, 1, 1000 + i);
    P.submit('TIE1', 1, 5000);
    P.submit('TIE2', 1, 5000); // empate com TIE1: anterior (TIE1) fica primeiro
    const list = P.list();
    return { names: list.map(e => e.n), len: list.length };
  });
  expect(r2.len).toBe(15);
  expect(r2.names.slice(0, 4)).toEqual(['TIE1', 'TIE2', 'N19', 'N18']);
  expect(r2.names[14]).toBe('N7');
  // Act 3: persistência entre reloads — mesma chave, tabela sobrevive à recarga da página
  await page.reload();
  await page.waitForFunction(() => window.KK && window.KK.test && window.KK.test.ready);
  const r3 = await page.evaluate(() => window.KK.test.highScoresProbe.list().map(e => e.n));
  expect(r3).toEqual(r2.names);
  // Act 4: storage corrompido → tabela vazia sem crash; submit seguinte recupera
  // Act 5: entrada inválida na lista → tabela vazia sem crash (mesmo padrão all-or-nothing de loadCalo)
  const r45 = await page.evaluate(() => {
    const P = window.KK.test.highScoresProbe;
    localStorage.setItem('kk-hs', '{{not json');
    const corrupt = P.list();
    localStorage.setItem('kk-hs', JSON.stringify({ v: 1, list: [{ n: 'OK', f: 1, s: 10 }, { n: 5 }] }));
    const invalid = P.list();
    P.submit('REC', 1, 42);
    return { corrupt, invalid, recovered: P.list().map(e => e.n) };
  });
  expect(r45.corrupt).toEqual([]);
  expect(r45.invalid).toEqual([]);
  expect(r45.recovered).toEqual(['REC']);
  // Act 6: qualificação — tabela vazia classifica qualquer score; plenária só score MAIOR que o 15º
  const r6 = await page.evaluate(() => {
    const P = window.KK.test.highScoresProbe;
    P.clear();
    const empty = P.qualifies(0);
    for (let i = 0; i < 15; i++) P.submit('E' + i, 1, 100 + i); // 15º lugar = 100
    return { empty, equal: P.qualifies(100), above: P.qualifies(101) };
  });
  expect(r6.empty).toBe(true);
  expect(r6.equal).toBe(false);
  expect(r6.above).toBe(true);
});

/* THS2: sanitização do nome (D2/D3) — auto-uppercase, charset estrito A-Z0-9_-@ com acentos
   DESCARTADOS (não normalizados: JOÃO → JOO), máx. 10 caracteres; submit grava o nome sanitizado. */
test('THS2: nome — uppercase automático, charset estrito (acentos descartados), máx. 10', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(() => {
    const P = window.KK.test.highScoresProbe;
    return {
      joao: P.sanitize('JOÃO'),
      mixed: P.sanitize('ana_1@x-y'),
      acc: P.sanitize('çãíõú'),
      acai: P.sanitize('açaí'),
      long: P.sanitize('ABCDEFGHIJKL'),
      punct: P.sanitize('!@#$%'),
    };
  });
  expect(r.joao).toBe('JOO');
  expect(r.mixed).toBe('ANA_1@X-Y');
  expect(r.acc).toBe('');
  expect(r.acai).toBe('AA');
  expect(r.long).toBe('ABCDEFGHIJ');
  expect(r.punct).toBe('@');
  const stored = await page.evaluate(() => {
    const P = window.KK.test.highScoresProbe;
    P.clear();
    P.submit('joão', 3, 100);
    return P.list()[0].n;
  });
  expect(stored).toBe('JOO');
});

/* THS5: endGame captura score/fase ANTES do reset — o registro usa os valores da partida encerrada,
   não os valores zerados do estado seguinte (ancoragem: endGame reseta no final). */
test('THS5: endGame captura score/fase antes do reset (recState)', async ({ page }) => {
  await openGame(page);
  await page.evaluate(() => {
    const T = window.KK.test;
    T.reset(); T.freeze(true);
    T.setLevel(7); T.setScore(12345);
  });
  await page.keyboard.press('Escape'); // playing → endGame (caminho real)
  const r = await page.evaluate(() => ({
    state: window.KK.state, score: window.KK.score, level: window.KK.level,
    rec: window.KK.test.recState()
  }));
  expect(r.state).toBe('gameover');
  expect(r.score).toBe(0);              // reset ocorreu
  expect(r.level).toBe(1);
  expect(r.rec.finalScore).toBe(12345); // captura ANTES do reset
  expect(r.rec.finalLevel).toBe(7);
});

/* THS3: fluxo game over com score classificatório (D1: tabela vazia → classifica) — abre o overlay
   de nome; teclado físico digita (auto-uppercase); teclado virtual (clique) adiciona/apaga; GRAVAR
   desabilitado vazio (D3) e ao salvar grava + destaca a nova entrada na tabela do game over. */
test('THS3: classificou → overlay de nome; teclado físico/virtual; GRAVAR salva e destaca na tabela', async ({ page }) => {
  await openGame(page);
  await page.evaluate(() => {
    const P = window.KK.test.highScoresProbe; P.clear();
    const T = window.KK.test; T.reset(); T.freeze(true); T.setLevel(3); T.setScore(500);
  });
  await page.keyboard.press('Escape'); // endGame → qualifica (tabela vazia) → overlay de nome
  const r1 = await page.evaluate(() => ({
    state: window.KK.state,
    open: window.KK.test.recState().open,
    recVisible: document.getElementById('rec').style.display,
    gravarDisabled: document.getElementById('rec-gravar').disabled,
    slots: document.getElementById('rec-slots').children.length,
    keys: document.querySelectorAll('#rec-kb .key').length
  }));
  expect(r1.state).toBe('gameover');
  expect(r1.open).toBe(true);
  expect(r1.recVisible).toBe('flex');
  expect(r1.gravarDisabled).toBe(true); // D3: nome vazio → GRAVAR desabilitado
  expect(r1.slots).toBe(10);
  expect(r1.keys).toBe(10 + 26 + 6);    // numérica + QWERTY (10+9+7) + especiais (_ - @ ⌫ PULAR GRAVAR)
  // teclado físico digita com auto-uppercase (D2)
  await page.keyboard.type('ana');
  expect(await page.evaluate(() => window.KK.test.recState().name)).toBe('ANA');
  // teclado virtual: clique adiciona, ⌫ apaga, GRAVAR habilita
  await page.click('[data-k="B"]');
  expect(await page.evaluate(() => window.KK.test.recState().name)).toBe('ANAB');
  await page.click('#rec-del');
  expect(await page.evaluate(() => window.KK.test.recState().name)).toBe('ANA');
  expect(await page.$eval('#rec-gravar', el => el.disabled)).toBe(false);
  // GRAVAR: grava (nome sanitizado, fase e score capturados) e mostra a tabela com destaque
  await page.click('#rec-gravar');
  const r2 = await page.evaluate(() => ({
    open: window.KK.test.recState().open,
    rank: window.KK.test.recState().rank,
    list: window.KK.test.highScoresProbe.list(),
    recVisible: document.getElementById('rec').style.display,
    tableVisible: document.getElementById('hs-table').style.display,
    firstRow: document.querySelector('#hs-table tbody tr').textContent,
    novo: document.querySelector('#hs-table tbody tr').className
  }));
  expect(r2.open).toBe(false);
  expect(r2.rank).toBe(0);
  expect(r2.list).toEqual([{ n: 'ANA', f: 3, s: 500 }]);
  expect(r2.recVisible).toBe('none');
  expect(r2.tableVisible).toBe('block');
  expect(r2.firstRow).toContain('ANA');
  expect(r2.novo).toBe('novo'); // entrada nova destacada (item 4)
});

/* THS3b: score NÃO classificatório (plenária, igual ao 15º — D1 exige estritamente maior) → sem
   overlay, tabela direta no game over; PULAR fecha o overlay sem gravar (D3), tabela mostrada de
   qualquer forma (vazia → mensagem). */
test('THS3b: não classificou → tabela direta sem overlay; PULAR fecha sem gravar', async ({ page }) => {
  await openGame(page);
  await page.evaluate(() => {
    const P = window.KK.test.highScoresProbe; P.clear();
    for (let i = 0; i < 15; i++) P.submit('E' + i, 1, 100 + i); // 15º lugar = 100
    const T = window.KK.test; T.reset(); T.freeze(true); T.setLevel(2); T.setScore(100); // igual ao 15º
  });
  await page.keyboard.press('Escape');
  const r = await page.evaluate(() => ({
    open: window.KK.test.recState().open,
    recVisible: document.getElementById('rec').style.display,
    tableVisible: document.getElementById('hs-table').style.display,
    rows: document.querySelectorAll('#hs-table tbody tr').length,
    rank: window.KK.test.recState().rank,
    list: window.KK.test.highScoresProbe.list().length
  }));
  expect(r.open).toBe(false);
  expect(r.recVisible).toBe('none');
  expect(r.tableVisible).toBe('block');
  expect(r.rows).toBe(15);
  expect(r.rank).toBe(-1);
  expect(r.list).toBe(15); // nada gravado
  // PULAR: score classificatório → overlay → digita → PULAR fecha SEM gravar; tabela aparece vazia
  await page.evaluate(() => {
    const P = window.KK.test.highScoresProbe; P.clear();
    const T = window.KK.test; T.reset(); T.freeze(true); T.setScore(999);
  });
  await page.keyboard.press('Escape');
  await page.keyboard.type('XYZ');
  await page.click('#rec-pular');
  const r2 = await page.evaluate(() => ({
    open: window.KK.test.recState().open,
    list: window.KK.test.highScoresProbe.list().length,
    tableVisible: document.getElementById('hs-table').style.display,
    rows: document.querySelectorAll('#hs-table tbody tr').length,
    firstRow: document.querySelector('#hs-table tbody tr').textContent
  }));
  expect(r2.open).toBe(false);
  expect(r2.list).toBe(0); // PULAR não gravou (D3)
  expect(r2.tableVisible).toBe('block');
  expect(r2.rows).toBe(1);
  expect(r2.firstRow).toContain('SEM RECORDES');
});

/* THS4 (§8 item 5): com o overlay aberto NÃO vaza controle — R/Enter/C/P/setas (teclado) não
   reiniciam, não iniciam, não abrem calibração, não pausam e não chegam a keys[]; Start/A
   (gamepad) não iniciam jogo nem saltam (bordas suspensas). */
test('THS4: overlay aberto suspende controles — sem vazamento de teclado nem gamepad', async ({ page }) => {
  await page.addInitScript(PAD_STUB);
  await openGame(page);
  await page.evaluate(() => {
    const P = window.KK.test.highScoresProbe; P.clear();
    const T = window.KK.test; T.reset(); T.freeze(true); T.setLevel(4); T.setScore(700);
  });
  await page.keyboard.press('Escape'); // → overlay (classificou)
  const before = await page.evaluate(() => ({ state: window.KK.state, open: window.KK.test.recState().open }));
  expect(before.open).toBe(true);
  // teclado: Enter com nome vazio não salva/inicia (D3); R/C/P são CARACTERES do nome (item 3) —
  // digitam, mas NÃO reiniciam/não abrem calibração/não pausam; setas não chegam a keys[]
  await page.keyboard.press('Enter'); // nome vazio → nada (D3)
  const r0 = await page.evaluate(() => ({
    state: window.KK.state, open: window.KK.test.recState().open,
    list: window.KK.test.highScoresProbe.list().length
  }));
  expect(r0.state).toBe('gameover'); // Enter não iniciou o jogo
  expect(r0.open).toBe(true);
  expect(r0.list).toBe(0);           // Enter não gravou (D3)
  await page.keyboard.press('r');
  await page.keyboard.press('c');
  await page.keyboard.press('p');
  await page.keyboard.down('ArrowLeft');
  const r1 = await page.evaluate(() => ({
    state: window.KK.state,
    open: window.KK.test.recState().open,
    name: window.KK.test.recState().name,
    calo: document.getElementById('calo').style.display,
    keyLeft: window.KK.test.key('ArrowLeft')
  }));
  await page.keyboard.up('ArrowLeft');
  expect(r1.state).toBe('gameover'); // R não reiniciou (se vazasse: state='playing')
  expect(r1.open).toBe(true);
  expect(r1.name).toBe('RCP');       // foram apêndices do nome, não comandos do jogo
  expect(r1.calo).toBe('none');      // C não abriu calibração
  expect(r1.keyLeft).toBe(false);    // seta não chegou a keys[] (sem vazamento)
  // gamepad (§8 D4): Start é consumido como PULAR — fecha o overlay SEM iniciar o jogo;
  // navegação completa (cursor/A/B) é território do THS6
  const r2 = await page.evaluate(() => {
    const T = window.KK.test;
    window.__pad.buttons[9].pressed = true; // Start
    for (let i = 0; i < 4; i++) T.pollGamepad();
    const s1 = { state: window.KK.state, open: T.recState().open };
    window.__pad.buttons[9].pressed = false;
    for (let i = 0; i < 4; i++) T.pollGamepad();
    return { s1, state: window.KK.state };
  });
  expect(r2.s1.state).toBe('gameover'); // Start não iniciou o jogo (consumido como PULAR)
  expect(r2.s1.open).toBe(false);       // PULAR fechou o overlay (D4)
  expect(r2.state).toBe('gameover');
});

/* THS6 (§8 item 3/D4): gamepad opera o teclado virtual — D-pad/analógico move o cursor (recTick),
   A seleciona a tecla, B = ⌫, Start = PULAR (fecha sem gravar e SEM iniciar o jogo). Sessão 2:
   gravação completa via gamepad (A dígita, cursor até GRAVAR, A salva). */
test('THS6: gamepad — cursor com D-pad, A seleciona, B = ⌫, Start = PULAR; GRAVAR salva', async ({ page }) => {
  await page.addInitScript(PAD_STUB);
  await openGame(page);
  await page.evaluate(() => {
    const P = window.KK.test.highScoresProbe; P.clear();
    const T = window.KK.test; T.reset(); T.freeze(true); T.setScore(800);
  });
  await page.keyboard.press('Escape'); // → overlay (classificou: tabela vazia)
  // Sessão 1: navegação + PULAR
  const r = await page.evaluate(() => {
    const T = window.KK.test, pad = window.__pad;
    const press = btn => { pad.buttons[btn].pressed = true;
      for (let i = 0; i < 3; i++) T.pollGamepad();
      pad.buttons[btn].pressed = false;
      for (let i = 0; i < 3; i++) T.pollGamepad(); };
    const st = () => ({ cur: T.recState().cursor, name: T.recState().name, open: T.recState().open });
    const out = {};
    out.open = st();                 // cursor começa em 0 (tecla '1')
    press(15); out.right = st();     // D-pad direita → cursor 1 ('2')
    press(0);  out.aTypes = st();    // A seleciona → nome '2'
    press(1);  out.bDeletes = st();  // B = ⌫ → nome ''
    press(13); out.down = st();      // baixo → linha QWERTY, mesma coluna → índice 11 ('W')
    press(0);  out.aTypes2 = st();   // A → nome 'W'
    press(9);  out.start = { ...st(), state: window.KK.state, list: T.highScoresProbe.list().length };
    return out;
  });
  expect(r.open.cur).toBe(0);
  expect(r.right.cur).toBe(1);
  expect(r.aTypes.name).toBe('2');
  expect(r.bDeletes.name).toBe('');
  expect(r.down.cur).toBe(11);
  expect(r.aTypes2.name).toBe('W');
  expect(r.start.open).toBe(false);   // Start = PULAR fechou
  expect(r.start.state).toBe('gameover'); // …sem iniciar o jogo
  expect(r.start.list).toBe(0);       // …sem gravar
  // Sessão 2: gravação completa via gamepad
  await page.evaluate(() => {
    const T = window.KK.test; T.reset(); T.setLevel(5); T.setScore(800);
  });
  await page.keyboard.press('Escape'); // → overlay de novo
  const r2 = await page.evaluate(() => {
    const T = window.KK.test, pad = window.__pad;
    const press = btn => { pad.buttons[btn].pressed = true;
      for (let i = 0; i < 3; i++) T.pollGamepad();
      pad.buttons[btn].pressed = false;
      for (let i = 0; i < 3; i++) T.pollGamepad(); };
    const out = { cur0: T.recState().cursor, open0: T.recState().open }; // cursor reinicia em 0
    press(0);                                    // A em '1' → nome '1'
    out.name = T.recState().name;
    for (let i = 0; i < 41; i++) press(15);      // → GRAVAR (índice 41)
    out.curEnd = T.recState().cursor;
    press(0);                                    // A → GRAVAR → salva
    return { ...out, openAfter: T.recState().open, rank: T.recState().rank,
      list: T.highScoresProbe.list(), state: window.KK.state,
      table: document.getElementById('hs-table').style.display };
  });
  expect(r2.open0).toBe(true);   // overlay abriu na sessão 2
  expect(r2.cur0).toBe(0);
  expect(r2.name).toBe('1');
  expect(r2.curEnd).toBe(41);
  expect(r2.openAfter).toBe(false); // GRAVAR fechou o overlay
  expect(r2.rank).toBe(0);
  expect(r2.list).toEqual([{ n: '1', f: 5, s: 800 }]);
  expect(r2.state).toBe('gameover');
  expect(r2.table).toBe('block');
});

/* THS7 (revisão final v1.7.0): A SEGURADO no instante do gameover não pode virar borda falsa ao
   abrir o overlay — morrer pulando (A segurado) é cenário comum; sem correção, o 1º poll após
   openRec digita '1' no nome (recPrev.zerado + gp.jump ainda segurado = borda). B/Start segurados
   também são sincronizados (mesma classe de borda falsa). */
test('THS7: A segurado no gameover não digita ao abrir o overlay (bordas sincronizadas em openRec)', async ({ page }) => {
  await page.addInitScript(PAD_STUB);
  await openGame(page);
  await page.evaluate(() => {
    const P = window.KK.test.highScoresProbe; P.clear();
    const T = window.KK.test; T.reset(); T.freeze(true); T.setScore(123);
    window.__pad.buttons[0].pressed = true; // A segurado (ex.: pulando quando o tempo acaba)
    T.pollGamepad();
  });
  await page.keyboard.press('Escape'); // → endGame → overlay (tabela vazia → classifica)
  const out = await page.evaluate(() => {
    const T = window.KK.test;
    for (let i = 0; i < 5; i++) T.pollGamepad(); // polls com A ainda segurado
    const s = T.recState();
    return { open: s.open, name: s.name, cur: s.cursor };
  });
  expect(out.open).toBe(true);
  expect(out.name).toBe('');  // A segurado não digita (era '1' sem a correção)
  expect(out.cur).toBe(0);    // cursor intacto
  // soltar e reapertar A continua funcionando (borda normal após release)
  const out2 = await page.evaluate(() => {
    const T = window.KK.test, pad = window.__pad;
    pad.buttons[0].pressed = false;
    for (let i = 0; i < 3; i++) T.pollGamepad();
    pad.buttons[0].pressed = true;
    for (let i = 0; i < 3; i++) T.pollGamepad();
    pad.buttons[0].pressed = false;
    for (let i = 0; i < 3; i++) T.pollGamepad();
    return { name: T.recState().name };
  });
  expect(out2.name).toBe('1'); // agora sim: pressão intencional digita
});
