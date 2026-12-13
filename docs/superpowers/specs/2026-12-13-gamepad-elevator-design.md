# Design — Gamepad físico + tuning do elevador

**Data:** 2026-12-13 · **Tamanho:** small change · **Status:** aguardando aprovação do dono

## Intent e porquê

- **Gamepad:** jogar com controle físico (Gamepad API), mantendo teclado como fonte alternativa. Pedido do dono do produto (roadmap #1).
- **Elevador:** está "muito rápido" — aumentar o tempo de subida/descida em 40% e o tempo de porta aberta em 20%. Pedido do dono (roadmap #2).

## Goals / Non-goals

- **Goal:** gamepad via mapeamento padrão dos navegadores (Xbox/PlayStation/Switch Pro); teclado continua funcionando; elevador com ritmo mais calmo.
- **Non-goals:** vibração/rumble; mapeamento customizável pelo jogador; múltiplos controles simultâneos (usa o primeiro conectado); joystick de toque/mobile (fora de escopo agora).
- **Anti-goals:** não quebrar a suíte (43/43 verde, T01–T24); não adicionar dependências (`kk.html` single-file, zero deps de runtime); não alterar a lógica autônoma do elevador (só tuning).

## Constraints

- `kk.html` single-file, zero dependências de runtime, UI pt-BR.
- Input atual: mapa `keys` (teclado, `kk.html:622`), com seam de teste `KK.test.setKey`.
- Elevador: constantes `ELEV_SPEED`/`ELEV_HOLD` em `kk.html:52`; elevador 100% autônomo (ruling T3.1: inverte só nos extremos 0↔3).

## Abordagem (aprovada pelo dono na conversa)

**Gamepad** — Gamepad API (`navigator.getGamepads()`), mapeamento padrão:

| Entrada | Ação |
|---|---|
| D-pad ou analógico esquerdo (eixo X/Y, com deadzone) | correr (←/→) · subir escadas e embarcar elevador (↑) · agachar (↓) |
| A / Cross (botão 0) | saltar |
| Start / Options (botão 9) | pausa |
| A ou Start na tela inicial | começa o jogo (hoje é só Enter) |

- O gamepad escreve no **mesmo mapa `keys`** do teclado → teclado continua e os dois se somam.
- Polling no loop de render; no Chrome o controle "acorda" no primeiro botão (exigência do navegador).
- O mapeamento vira uma **função pura** (testável na suíte).

**Elevador** — tuning de constantes (`kk.html:52`):

- `ELEV_SPEED` 100 → **~71.4** u/s (tempo de subida/descida ×1.4, +40%).
- `ELEV_HOLD` 0.65 → **0.78** s (porta aberta ×1.2, +20%).
- `ELEV_OPEN`/`ELEV_CLOSE` (animação de porta) **não** mudam.

## Decisões do dono (na conversa)

1. Gamepad **físico** (não touch, não ambos).
2. Mapeamento: A=saltar, Start=pausa, D-pad/analógico=movimento — **aprovado**.
3. Elevador: +40% tempo de subida/descida, +20% porta aberta.

## O que fica para o builder

- Mecânica exata do merge gamepad+teclado no mapa `keys` (evitar que o polling do gamepad zere input de teclado segurado).
- Deadzone do analógico esquerdo; detecção de conexão/desconexão do controle.
- Texto do hint de controle na tela inicial (pt-BR).
- Testes: mapeamento como função pura; confirmar T12/T21/T2.3e com o elevador mais lento; jogabilidade do gamepad confirmada com controle físico (Playwright não tem gamepad real).