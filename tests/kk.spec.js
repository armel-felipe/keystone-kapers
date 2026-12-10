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

test('T06: item com 47s satura no teto de 50s e comunica o ganho real', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(() => { window.KK.test.reset(); window.KK.test.setTime(47);
    const before=window.KK.test.state().timeLeft; window.KK.test.grantItemProbe('bag');
    return {before, after:window.KK.test.state().timeLeft}; });
  expect(r.after).toBe(50);
  // caminho real de coleta com saturação: mensagem comunica +3 s efetivos, não 9 s prometidos (SPEC §4)
  const m = await page.evaluate(() => {
    const T=window.KK.test;
    T.reset(); T.seed(23); T.freeze(true); T.setTime(47); T.setLives(4);
    T.clearObstaclesProbe(); T.placePlayer(300,0);
    T.spawnItemProbe('bag',0,300);
    T.step(0.016);
    const msg=document.getElementById('msg').textContent;
    const t=T.state().timeLeft;
    T.freeze(false);
    return {msg, t};
  });
  expect(Math.round(m.t)).toBe(50);      // teto respeitado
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
    T.setConfigProbe('ITEM_INTERVAL',[5,8]); T.setConfigProbe('TIME_MAX',50);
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
    T.reset(); T.seed(17); T.freeze(true); T.setTime(50); T.setLives(4);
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
    T.reset(); T.seed(7); T.freeze(true); T.setTime(50); T.setLives(4);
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
    T.reset(); T.seed(7); T.freeze(true); T.setTime(50); T.setLives(4);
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
    T.reset(); T.seed(7); T.freeze(true); T.setTime(50); T.setLives(4);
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
      T.reset(); T.seed(17); T.freeze(true); T.setTime(50); T.setLives(4);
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
      T.reset(); T.seed(17); T.freeze(true); T.setTime(50); T.setLives(4);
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
    T.reset(); T.seed(7); T.freeze(true); T.setTime(50); T.setLives(4);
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
  expect(r.reachedRoof).toBe(true);   // ladrão sobe 3→4 e alcança o telhado (só sobe, nunca desce)
  expect(r.finalThiefFloor).toBe(4);
  expect(r.heli).toBe(true);          // helicóptero ativa na cobertura (comportamento existente)
  expect(errors).toEqual([]);
});
