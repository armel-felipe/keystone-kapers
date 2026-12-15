# Changelog — Keystone Kapers 16-bit

Versionamento do projeto. Convenção (a partir de **v1.2.1**): **semver** `vMAJOR.MINOR.PATCH` +
**tag git anotada** em `main` a cada release. Formatos:
`MAJOR` = mudança de regras/escopo do jogo · `MINOR` = nova funcionalidade · `PATCH` = docs/cosmético/fix pontual.

Tags anteriores à convenção usam nomeação temática (`v1.0-16bit`, `v1.1-gamepad`, `v1.2-calo`) — mantidas
como estão (tags publicadas não são recriadas).

## [v1.2.1] — 2026-12-14

**Adicionado**
- **Versionamento visível no jogo:** rodapé da tela título exibe a versão (fonte única `KK_VERSION`,
  exposta em `KK.version`); teste TGP13 pinado.
- **Doc dedicada da habilitação do joystick:** `docs/habilitacao-gamepad.md` — como o navegador habilita o
  gamepad, mapeamento padrão vs. fora do padrão, calibração guiada, persistência e troubleshooting.
- Este CHANGELOG.

**Alterado**
- README: seção de gamepad ligada à doc dedicada; contagem de testes 54 → **55**.

## [v1.2-calo] — 2026-12-14

**Adicionado**
- **Calibração de gamepad genérica** (roadmap #5): qualquer controle conectado vira jogável após sequência
  guiada de ~10 s — overlay abre sozinho na tela título para controle novo (com `id`, sem mapa salvo);
  tecla `C` recalibra; `Esc` pula.
  - 6 fases (`← → ↑ ↓ A Start`); cada fase registra fontes reais (eixos com |Δ|>0.05 do repouso + botões);
    uma ação pode ter várias fontes; fonte analógica rastreia a **deflexão extrema** (fix I-1 da review).
  - Persistência `localStorage['kk-gpmap:'+gamepad.id]` = `{v:1,map,ts}` — uma vez por controle, vale entre
    sessões; storage corrompido degrada graciosamente para o baseline.
  - `gamepadMap(gp, cal)` = baseline padrão (botões 12–15 + eixos 0/1, deadzone 0.25) **OR** fontes
    calibradas (eixo: `|valor−calibrado|<0.3`; botão: pressionado). Controles padrão funcionam sem calibrar.
  - Gatilho automático "uma vez por página" (`caloAutoDone`) — Esc fecha sem reabrir.
- Testes **TGP9–TGP12** (suíte 50 → 54). `tests/gp-probe.js` mantido como ferramenta de diagnóstico.
- Fix pós-playtest herdado: agachar travado em controle genérico (revert do fallback de hat, `eb2db04`).

**Motivação (evidência):** sondagem mostrou que o Chrome expõe o controle do dono (8BitDo Ultimate 2C
Wireless, dongle 2.4G) fora do padrão — `mapping:""`, 15 botões, 10 eixos, D-pad como "hat" no eixo 9 com
repouso 3.29 (fora de [-1,1]). Hardcode de layout consertaria só este controle; calibração resolve para
qualquer controle.

## [v1.1-gamepad] — 2026-12-13

**Adicionado**
- **Gamepad físico** (roadmap #1): Gamepad API (`navigator.getGamepads()`), mapeamento padrão dos navegadores
  (Xbox/PS/Switch Pro): D-pad/analógico esquerdo (deadzone 0.25) → correr/subir/agachar · A/Cross (btn 0) →
  saltar · Start/Options (btn 9) → pausa. A/Start na tela título iniciam o jogo (mesma rotina do Enter).
  Merge com teclado é **OR** (nunca clobber). Mapeamento como função pura testável (`gamepadMap`).
- **Tuning do elevador** (roadmap #2): `ELEV_SPEED` 100 → 71.4 u/s (travessia ×1.4 mais lenta) e
  `ELEV_HOLD` 0.65 → 0.78 s (porta aberta ×1.2) — pedido do dono.
- Testes TGP1–TGP8 (suíte 43 → 51; TGP8 removido no revert `eb2db04`).

**Correções pós-playtest**
- `5f00a08`: saída ↓ do elevador usava `keys[]` cru em vez do input mergeado (TGP7).
- `eb2db04` (revert): fallback de D-pad via eixos hat assumia eixos ±1 e leu repouso >0.5 de controle
  D-Input → agachar travado. D-pad de controle fora do padrão passou a ser resolvido pela calibração (v1.2).

## [v1.0-16bit] — 2026-12-12

**Entregue**
- Jogo base completo conforme `SPEC_Keystone_Kapers_16bit.md`: 23/23 tarefas do plano; perseguição em
  shopping de 4 andares + cobertura; IA do ladrão (escadas/elevador/telhado/helicóptero); curva de
  dificuldade §10; 4 vidas, 50 s/tentativa, penalidades de tempo; arte 16-bit procedural (Canvas 2D),
  single-file zero dependências de runtime, UI pt-BR.
- Suíte Playwright 43/43 (T01–T24 mapeados à spec); determinismo por RNG semeado + relógio congelável.
- Tag `v1.0-16bit` → `eb9e02c`.