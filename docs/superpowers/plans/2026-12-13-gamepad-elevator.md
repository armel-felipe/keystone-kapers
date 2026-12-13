# Plano — Gamepad físico + tuning do elevador

**Spec:** `docs/superpowers/specs/2026-12-13-gamepad-elevator-design.md` (aprovado pelo dono)
**Tamanho:** small change · 5 tarefas, uma por vez, TDD nas tarefas 1–2.

## Contexto para o executor (que não viu o codebase)

- Jogo single-file `kk.html` (Canvas 2D, zero deps de runtime, UI pt-BR, 640×480).
- Input atual: mapa `keys` — `keydown`/`keyup` gravam `keys[e.key]` (kk.html:207–218); `updatePlayer` lê `keys['ArrowUp'|'ArrowDown'|'ArrowLeft'|'ArrowRight'|' ']` (kk.html:622). Pulo é **level-triggered** (kk.html:635: `jump&&player.grounded`) — sem edge-detection. Ações de borda (P pausa, R reinicia, Esc encerra, Enter inicia) são inline no keydown.
- Seam de teste: `window.KK.test` (kk.html:~2559) — já expõe `setKey`, `setLevel`, `state()` etc.
- Elevador: constantes em kk.html:52 (`ELEV_SPEED:100, ELEV_OPEN:0.15, ELEV_HOLD:0.65, ELEV_CLOSE:0.15`). Elevador 100% autônomo (ruling T3.1) — tuning não toca lógica.
- Suíte: `tests/kk.spec.js` (43 testes, Playwright). Rodar: `npx playwright test` na raiz do repo.
- Gamepad API: `navigator.getGamepads()` retorna array de `Gamepad|null`; layout padrão dos navegadores: buttons[0]=A/Cross, buttons[9]=Start/Options, buttons[12..15]=D-pad (up/down/left/right), axes[0]=stick esq. X, axes[1]=stick esq. Y. Chrome só "acorda" o controle no primeiro botão pressionado — polling natural resolve.

---

## Tarefa 1 — Mapeamento puro do gamepad + testes unitários (TDD)

**Arquivos:** `kk.html`, `tests/kk.spec.js`

1. Em `kk.html`, na seção `/* ============ INPUT ============ */` (kk.html:206), adicionar função pura:

```js
/* Mapeamento puro do gamepad (layout padrão dos navegadores): D-pad/analógico → movimento,
   A/Cross (btn 0) → saltar, Start/Options (btn 9) → pausa. Função pura p/ ser testável. */
function gamepadMap(gp){
  const o={up:false,down:false,left:false,right:false,jump:false,pause:false};
  if(!gp||!gp.buttons)return o;
  const b=i=>!!(gp.buttons[i]&&gp.buttons[i].pressed);
  o.up=b(12)||gp.axes[1]<-0.25; o.down=b(13)||gp.axes[1]>0.25;
  o.left=b(14)||gp.axes[0]<-0.25; o.right=b(15)||gp.axes[0]>0.25;
  o.jump=b(0); o.pause=b(9);
  return o;
}
```

   - Deadzone do analógico: 0.25 (padrão). Guardar `!gp.buttons` cobre gp malformado.
   - Expor p/ testes: no objeto `KK.test` (kk.html:~2595), adicionar `gamepadMap` à lista de probes.

2. Em `tests/kk.spec.js`, novo bloco `test.describe('gamepad mapping (puro)', ...)`. Fake gamepad = objeto plano `{buttons:[...],axes:[...]}` com 17 botões `{pressed:false,value:0}` e `axes:[0,0]`. Testes:
   - D-pad: `buttons[12].pressed=true` → `{up:true}` e demais false.
   - Analógico X: `axes[0]=-1` → left:true; `axes[0]=0.1` (abaixo da deadzone) → left:false.
   - Analógico Y: `axes[1]=-1` → up:true.
   - `buttons[0].pressed` → jump:true; `buttons[9].pressed` → pause:true.
   - `gamepadMap(null)` → todos false.
   - Acessar via `window.KK.test.gamepadMap` em `page.evaluate`.

3. Rodar suíte: 43 antigos + novos verdes. Commit: `feat(input): mapeamento puro do gamepad (D-pad/analógico/A/Start) + testes`.

## Tarefa 2 — Integração do gamepad no loop + merge com teclado + testes de integração

**Arquivos:** `kk.html`, `tests/kk.spec.js`

1. Estado + polling em `kk.html` (seção INPUT):

```js
let gp={up:false,down:false,left:false,right:false,jump:false,pause:false};
let gpPrevPause=false,gpPrevStart=false;
function pollGamepad(){
  const gps=navigator.getGamepads?navigator.getGamepads():[];
  let g=null;for(let i=0;i<gps.length;i++){if(gps[i]&&gps[i].connected){g=gps[i];break;}}
  gp=g?gamepadMap(g):{up:false,down:false,left:false,right:false,jump:false,pause:false};
  const startEdge=(gp.jump||gp.pause)&&!(gpPrevStart||(gp.jump||gp.pause)&&false);
  // pausa: só quando playing (espelha tecla P)
  if(gp.pause&&!gpPrevPause&&state==='playing'){paused=!paused;showMsg(paused?'PAUSA':'',paused?999:0);}
  // iniciar: A ou Start com borda quando NÃO está jogando (espelha Enter, kk.html:213)
  if((gp.jump||gp.pause)&&!(gpPrevJumpOrPause)&&state!=='playing'){startGame();}
  gpPrevPause=gp.pause;gpPrevStart=gp.jump||gp.pause;
}
```

   (Simplificar a edge de start: `const startNow=gp.jump||gp.pause; if(startNow&&!gpPrevStart&&state!=='playing')startGame();`)

2. Extrair rotina do Enter (kk.html:213–216) para `function startGame(){initAudio();document.getElementById('title').style.display='none';state='playing';paused=false;level=1;score=0;lives=CONFIG.LIVES_MAX;startLevel();}` e chamar do keydown Enter **e** de `pollGamepad`.

3. Chamar `pollGamepad()` no topo do loop principal (achar o `requestAnimationFrame`/`loop` — antes do update/render, **independentemente de state**, para funcionar na tela título).

4. Merge sem clobber em kk.html:622 — gamepad OR teclado, nunca sobrescreve:

```js
const up=keys['ArrowUp']||gp.up,down=keys['ArrowDown']||gp.down,left=keys['ArrowLeft']||gp.left,right=keys['ArrowRight']||gp.right,jump=keys[' ']||gp.jump;
```

   Edge-detection de elevador (`prevUp/prevDown`) continua sobre o valor mergeado — comportamento real, sem mudança.

5. Testes de integração em `tests/kk.spec.js`, novo bloco `test.describe('gamepad (integração)', ...)`. Stub do gamepad **antes** do load via `page.addInitScript`:

```js
window.__pad={buttons:Array.from({length:17},()=>({pressed:false,value:0})),axes:[0,0],connected:true};
Object.defineProperty(navigator,'getGamepads',{value:()=>[window.__pad]});
```

   Testes (jogar via `KK.test.setKey('Enter',true/false)` para iniciar, então mutar `window.__pad` e aguardar frames):
   - D-pad left pressionado → policial anda para esquerda (posição `x` diminui vs. estado inicial).
   - `buttons[0]` pressionado → pulo (player sai do chão: `vy>0` ou grounded=false — usar probe existente `state()` se expor; senão comparar y/grounded via estado exposto).
   - `buttons[9]` pressionado durante jogo → pausa (estado `paused` true; soltar → despausa).
   - Na tela título (antes de Enter), `buttons[9]` pressionado → jogo inicia (state==='playing').
   - Teclado continua funcionando com gamepad conectado (setas via `KK.test.setKey` movem o policial).

6. Rodar suíte completa. Commit: `feat(input): gamepad físico no loop — merge com teclado, start/pause por botão + testes de integração`.

## Tarefa 3 — Tuning do elevador (+40% tempo, +20% porta)

**Arquivo:** `kk.html:52`

1. `ELEV_SPEED:100` → `ELEV_SPEED:71.4` (tempo ×1.4). `ELEV_HOLD:0.65` → `ELEV_HOLD:0.78` (porta ×1.2). `ELEV_OPEN`/`ELEV_CLOSE` inalterados.
2. Rodar suíte completa. T12/T21/T2.3e afirmam fase/posição (não velocidade) — devem seguir verdes. Se algum teste de timing estourar timeout, **aumentar a espera do teste** (nunca reverter o tuning).
3. Commit: `tune(elevador): ELEV_SPEED 100→71.4 (+40% tempo), ELEV_HOLD 0.65→0.78 (+20% porta)`.

## Tarefa 4 — Hint de controle na tela título (pt-BR)

**Arquivo:** `kk.html:37`

1. Estender a linha de controles da `#title` com segmento de gamepad, ex.: `· <b>Controle:</b> D-pad/analógico move · <b>A</b> salta · <b>Start</b> pausa/inicia`. Manter texto existente intacto.
2. Rodar suíte (smoke do título não deve quebrar). Commit: `docs(ui): hint de gamepad na tela título (pt-BR)`.

## Tarefa 5 — Verificação final + publicação

1. Suíte completa verde (43 + novos). Reportar contagem real.
2. **Playtest físico de gamepad é do dono** (ambiente não tem controle físico; Playwright não injeta Gamepad API real). Entregar e pedir confirmação.
3. Publicar VPS: `scp kk.html VPS:/opt/casa-girassois/site/armelfelipe/kk/index.html` (Caddy lê disco a cada request — sem reload). Verificar md5 local == remoto; smoke test `https://armelfelipe.com.br/kk/` (READY=true, Enter inicia, zero erros de console).
4. Git: push `origin main`. Tag `v1.1-gamepad` (push da tag).
5. Atualizar `roadmap.md`: itens 1 (gamepad) e 2 (elevador) como feitos, com data/commit. Atualizar ledger SDD (`.superpowers/sdd/.../progress.md`) se aplicável.
6. Commit final de docs: `docs: roadmap — gamepad e elevador entregues (v1.1)`.

---

## Critérios de pronto

- Suíte 100% verde (contagem reportada, sem regressão nos 43 existentes).
- Gamepad: D-pad/analógico move, A salta, Start pausa, A/Start inicia — merge com teclado sem clobber.
- Elevador: tempo de subida/descida ×1.4, porta aberta ×1.2.
- Single-file mantido; zero deps de runtime; UI pt-BR.
- Publicado em https://armelfelipe.com.br/kk/ e GitHub; roadmap atualizado.