# Design — Calibração de gamepad (qualquer controle)

**Data:** 2026-12-14 · **Tamanho:** small change · **Status:** aprovado pelo dono na conversa ("pode seguir")

## Intent e porquê

- D-pad do controle do dono (8BitDo Ultimate 2C Wireless, modelo 81HD, dongle 2.4G) não funciona no Chrome:
  o navegador o expõe **fora do padrão** (`mapping:""`, D-pad = eixo 9 tipo "hat" com valor de repouso 3.29,
  15 botões em vez de 17). Evidência: sondagem `tests/gp-probe.js` (2026-12-14).
- Hardcodar esse layout consertaria só este controle. Pedido do dono: **"qualquer joystick conectado pode ser
  mapeado antes do jogo"** → calibração guiada embutida no jogo.

## Goals / Non-goals

- **Goal:** overlay de calibração no jogo (fases ← → ↑ ↓ A Start); mapeamento salvo **por controle**
  (`localStorage` chaveado por `gamepad.id` — calibra uma vez); `gamepadMap` = baseline padrão **OR** fontes
  calibradas; tecla `C` recalibra; `Esc` pula.
- **Non-goals:** vibração/rumble; múltiplos controles simultâneos (usa o primeiro conectado); toque/mobile
  (fora de escopo desde v1.1); UI de mapeamento livre (só a calibração guiada).
- **Anti-goals:** não quebrar a suíte (50/50 hoje); `kk.html` single-file, zero deps de runtime, UI pt-BR;
  controles padrão (`mapping:"standard"`) continuarem funcionando **sem** calibrar nada.

## Constraints

- `kk.html` single-file, zero dependências de runtime, UI pt-BR.
- Chrome só expõe gamepad **após interação do usuário** (privacidade) — a calibração precisa lidar com isso
  (fase de ativação: clique/tecla; na prática o dono já interagiu ao abrir o jogo).
- `gamepadMap(gp)` é função pura testável (TGP1) — manter o contrato, adicionando argumento opcional `cal`.
- Testes abrem o jogo via `file://` com stub de `navigator.getGamepads` (`PAD_STUB`, sem `id`) — o gatilho
  automático deve ignorar gamepads sem `id` para não afetar a suíte.
- `localStorage` funciona em `file://` (Chromium) e no origin https de produção — persistência ok nos dois.

## Abordagem (aprovada pelo dono na conversa)

**Gatilho:** gamepad com `id` não-vazio detectado e **sem** calibração salva → overlay abre (jogo congela).
Manual: tecla `C` (re)calibra o controle atual a qualquer momento. `Esc` fecha sem salvar (fica só o baseline).

**Fases do overlay:** ativação (clique/tecla — Chrome exige interação) → `←` → `→` → `↑` → `↓` → `A` (pulo)
→ `Start` (pausa). Cada fase: snapshot do estado → espera mudança (eixo |Δ|>0.05 ou botão pressionado) →
grava → avança sozinha (~0,9 s de settle). Feedback ao vivo do que foi detectado (dono vê a correspondência
em cada fase; se errar, `C` recalibra).

**Registro:** por ação, lista de fontes: `axes: [[índice, valor]]` + `btns: [índices]`. Uma ação pode ter
**várias fontes** (se o dono empurrar o analógico durante uma fase, ele também vira fonte daquele comando).

**Persistência:** `localStorage['kk-gpmap:' + gp.id]` = `{v:1, map:{up,down,left,right,jump,pause}, ts}`.
Controle diferente depois = id diferente = calibra de novo.

**Uso no jogo:** `gamepadMap(gp, cal)`:
- **Baseline** (sempre): botões 12–15 (D-pad padrão) + eixos 0/1 (analógico, deadzone 0.25) — controle padrão
  funciona sem calibrar;
- **OR** fontes calibradas: botão pressionado → ação; eixo com |valor−calibrado| < 0.3 → ação (hat digital;
  o repouso 3.29 do 8BitDo fica longe dos valores calibrados, nunca dispara falso).

## Decisões do dono (na conversa)

1. Calibração **embutida no jogo**, antes do uso; vale para **qualquer** controle conectado.
2. Salvar por controle (`localStorage` por `gamepad.id`) — calibra uma vez, vale entre sessões.
3. Baseline padrão + fontes calibradas (OR) — controle padrão não paga pedágio.
4. Fechamento (pedido explícito): commits organizados, **README detalhado**, **roadmap atualizado**,
   push no GitHub (+ deploy VPS como de praxe).

## O que fica para o builder

- Mecânica exata do overlay (DOM, texto pt-BR, visual 16-bit coerente com a tela título).
- Gatilho automático: só para gamepad com `id` não-vazio (stub de teste não tem `id` → suíte intocada).
- Seam de teste: `KK.test.startCalo()` (+ acesso à calibração salva) para TGP9/TGP10.
- Testes: **TGP9** (`gamepadMap(gp, cal)` — fontes calibradas OR baseline) e **TGP10** (fluxo completo com
  `PAD_STUB`: dirigir as fases mutando o stub → salvar → `gamepadMap` passa a usá-las).
- `tests/gp-probe.js` (sondagem usada na investigação): manter como ferramenta de dev (commitar) ou remover —
  decisão do builder (sugiro manter: documenta o layout real e serve para futuros problemas de gamepad).
- README: detalhar controles (gamepad + calibração), contagem de testes atual (50 → 50+2), tag/versão.