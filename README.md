# Keystone Kapers — Perseguição 16-bit

Jogo arcade de perseguição inspirado no clássico *Keystone Kapers* (Atarisoft, 1982): um policial persegue um ladrão por um shopping de 4 andares + cobertura. Estilo 16-bit com **arte procedural (Canvas 2D), arquivo HTML único e zero dependências de runtime**.

**▶ Jogue online:** <https://armelfelipe.com.br/kk/>

## Controles

| Tecla | Ação |
|---|---|
| **← / →** | correr |
| **Espaço** | saltar |
| **↓** | agachar (ou descer escadas / sair do elevador) |
| **↑** | subir escadas e embarcar no elevador com as portas abertas |
| **P** | pausa · **R** reinicia · **Esc** encerra · **Enter** começa |

## Regras

- **50 s** por tentativa (alerta ≤ 10 s). Obstáculo comum: **−9 s** + 0,75 s de invulnerabilidade.
- **Biplano:** agache (↓) — em pé custa 1 vida (fatal por contato).
- **Saco/joa:** +50 pts / +9 s (teto 50 s; orçamento de 4 por tentativa).
- **4 vidas**; vida extra a cada 10.000 pts.
- **Capture o ladrão** (contato no mesmo piso): 100×s nas fases 1–8 · 200×s nas 9–16 · 300×s nas 17+, em segundos restantes.
- O ladrão planeja a fuga: escadas, descidas e até o elevador. Na **cobertura** chama o **helicóptero** — capture-o antes do embarque concluir ou perderá 1 vida.

## Desenvolvimento

```sh
npm install          # dependências de teste (Playwright)
npx playwright test  # suíte completa: 43 testes
```

Os testes dirigem o jogo por hooks determinísticos (`window.KK.test`: seed, freeze/step, probes de nível/vidas/estado) — afirmam comportamento real, sem mocks.

## Estrutura

| Arquivo | Descrição |
|---|---|
| `kk.html` | O jogo: single-file, zero dependências (Canvas 2D + WebAudio, arte 16-bit procedural, UI pt-BR) |
| `SPEC_Keystone_Kapers_16bit.md` | Spec autoritativa: regras, IA do ladrão, curva de dificuldade, testes T01–T24 |
| `tests/` | Suíte Playwright (43 testes, T01–T24 mapeados) |
| `roadmap.md` | Melhorias pós-entrega (joystick, tuning do elevador, calibração do ladrão) |
| `docs/` | Relatório de alterações + screenshots antes/depois |

## Notas técnicas

- **Determinismo:** RNG semeado (mulberry32) + relógio congelável → testes reprodutíveis.
- **Buffer 640×480** escalado com `image-rendering: pixelated`.
- Entrega marcada pela tag **`v1.0-16bit`**.