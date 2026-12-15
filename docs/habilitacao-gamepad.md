# Habilitação do joystick — como funciona

Como o jogo habilita um **controle físico** (gamepad), do portão de privacidade do navegador até a
calibração de controles fora do padrão. Teclado e controle **sempre funcionam juntos** (merge OR — nunca
um clobbera o outro).

## 1. O portão de privacidade do navegador

O Chrome **não expõe gamepads até haver interação real do usuário** (clique físico ou tecla) na página —
é uma proteção anti-rastreamento. Automação/clique via CDP não conta como interação. Consequências de design:

- O jogo nunca "descobre" o controle sozinho numa aba recém-aberta sem ninguém ter tocado nela.
- Por isso a **calibração vive dentro do jogo** (overlay guiado), e não numa página separada de sonda:
  quando você interage com o jogo (para começar a jogar), o controle já está habilitado.

## 2. Dois caminhos de mapeamento

```
controle conectado
      │
      ├─ mapping:"standard" (Xbox/PS/Switch Pro) ──► baseline embutido — ZERO configuração
      │
      └─ mapping:"" (genérico, ex.: 8BitDo via dongle) ──► calibração guiada (tecla C ou auto na tela título)
```

### 2.1 Baseline (controles padrão — funciona sem configurar nada)

| Fonte | Eixo/botão | Ação |
|---|---|---|
| D-pad | botões 12–15 | ↑ ↓ ← → |
| Analógico esquerdo | eixos 0/1 (deadzone 0.25) | ↑ ↓ ← → |
| A / Cross | botão 0 | saltar |
| Start / Options | botão 9 | pausa (ou inicia fora do jogo) |

### 2.2 Controles fora do padrão — o caso do 8BitDo Ultimate 2C (e qualquer outro)

A sondagem (`tests/gp-probe.js`) mostrou que o Chrome expõe este controle **fora do padrão**:

- `mapping: ""` (sem mapeamento padrão declarado);
- **15 botões** (em vez de 17) e **10 eixos** (em vez de 2–4);
- **D-pad chega como "hat" no eixo 9**, com valor de repouso **3.29** — fora do intervalo [-1, 1];
- o encoding do hat (qual valor = qual direção) é **arbitrário por fabricante**.

Heurísticas não decodificam isso de forma confiável (foi exatamente o que causou o bug de "agachar travado"
na v1.1: um fallback assumia eixos ±1 e leu o repouso 3.29 como pressed permanente — revertido em `eb2db04`).
A solução genérica é **aprender o layout do controle na prática**: a calibração.

## 3. Calibração guiada — como funciona

**Gatilhos:**
- **Automático:** na tela título, se há controle conectado **com `id` não-vazio** e **sem mapa salvo** →
  overlay abre sozinho (o jogo congela durante a calibração). Dispara **uma vez por página** — se você der
  `Esc`, não reabre até recarregar.
- **Manual:** tecla **`C`** (re)calibra o controle atual a qualquer momento.
- **`Esc`** fecha sem salvar (fica só o baseline).

**As 6 fases:** `← ESQUERDA` → `→ DIREITA` → `↑ CIMA` → `↓ BAIXO` → `A — SALTAR` → `START — PAUSA`.

Em cada fase, a máquina de estados roda dentro do polling do gamepad (determinística nos testes):

1. **Repouso:** snapshot do estado do controle na abertura da calibração (se já houver algo pressionado
   nesse instante, vira o repouso da fase — corrige-se com `C`).
2. **Detecção:** primeiro desvio do repouso (|Δ eixo| > 0.05 ou botão pressionado) → a fonte é registrada
   (`eixo N=valor` e/ou `botão N`) e o overlay mostra o feedback ao vivo.
3. **Repouso de novo:** tudo volta ao repouso → a fase avança sozinha (~imediato).

**Detalhes que importam:**
- **Uma ação pode ter várias fontes:** se você empurrar o analógico durante uma fase, ele também vira fonte
  daquele comando (ex.: `←` pode ter tanto o hat quanto o eixo X).
- **Deflexão extrema (fix I-1 da review):** a fonte analógica registrada é a **deflexão mais extrema**
  observada durante a fase — não a primeira detecção, que é dependente do timing. Sem isso, um empurrão
  lento registraria valor próximo do repouso e a ação travaria ON.
- **Pressão segurada entre fases não gera registro falso:** a máquina exige repouso total antes de avançar.

## 4. Persistência

- Chave: `localStorage['kk-gpmap:' + gamepad.id]` — valor `{v:1, map, ts}`.
- **Uma vez por controle:** o mapa vale entre sessões. Controle diferente depois = `id` diferente =
  calibra de novo.
- **Reset:** `localStorage.removeItem('kk-gpmap:<id>')` no console, ou limpar dados do site.
- **Corrompido/velho:** `loadCalo` valida o schema (`v===1` e `map` presente) com try/catch — storage
  corrompido degrada graciosamente para o baseline, sem crash (TGP10 act 3).

## 5. Como o jogo consome o mapa

`gamepadMap(gp, cal)` é função pura: **baseline OR fontes calibradas**.

- **Botão calibrado:** dispara quando pressionado.
- **Eixo calibrado:** dispara quando `|valor − calibrado| < 0.3` (janela de tolerância p/ ruído analógico).
  O repouso de um hat fora de [-1,1] (ex.: 3.29) fica longe dos valores calibrados — **nunca dispara falso**
  (TGP9).
- As ações de borda (A/Start iniciam o jogo; Start pausa só jogando) valem para qualquer fonte — o merge
  com teclado é OR em tudo.

## 6. Troubleshooting

| Sintoma | Causa provável | Solução |
|---|---|---|
| D-pad não move | Controle fora do padrão sem calibração | `C` (ou aguarde o auto na tela título) |
| Agachar travado | Versão anterior à v1.2 (fallback de hat revertido) | Atualize (hard refresh) |
| Controle não aparece de jeito nenhum | Portão de privacidade do navegador | Interaja com a página (clique físico) antes; verifique se o SO/dongle conecta o controle |
| Calibração errada | Fase apertada com fonte errada | `C` recalibra |
| Diagnóstico completo do layout real | — | `node tests/gp-probe.js` (fases na tela: ← → ↑ ↓ A START) |

## 7. Cobertura de testes

| Teste | O que prova |
|---|---|
| TGP1 | `gamepadMap` puro: D-pad, analógico (deadzone), A, Start, null |
| TGP2–TGP7 | Integração: movimento, salto, pausa, elevador, merge OR com teclado |
| TGP9 | Fontes calibradas OR baseline; repouso do hat (3.29) nunca dispara |
| TGP10 | Fluxo completo: fases dirigidas → salva por id → runtime usa o mapa; Esc pula; storage corrompido não quebra |
| TGP11 | Fonte analógica rastreia a deflexão extrema (fix I-1) |
| TGP12 | Gatilho automático: abre na tela título; stub sem id não dispara; Esc não reabre; controle calibrado não reabre |
| TGP13 | Versionamento visível na tela título (`KK.version`) |