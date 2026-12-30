# Keystone Kapers — Perseguição 16-bit

Jogo arcade de perseguição inspirado no clássico *Keystone Kapers* (Atarisoft, 1982): um policial persegue um ladrão por um shopping de 4 andares + cobertura. Estilo 16-bit com **arte procedural (Canvas 2D), arquivo HTML único e zero dependências de runtime**.

**▶ Jogue online:** <https://armelfelipe.com.br/kk/>

## Controles

**Teclado:**

| Tecla | Ação |
|---|---|
| **← / →** | correr |
| **Espaço** | saltar |
| **↓** | agachar (ou descer escadas / sair do elevador) |
| **↑** | subir escadas e embarcar no elevador com as portas abertas |
| **P** | pausa · **R** reinicia · **Esc** encerra · **Enter** começa · **C** calibra controle |

Com o **overlay de recordes** aberto (game over classificatório), as teclas alimentam o registro:
caracteres são apêndices ao nome (auto-uppercase), **Backspace** apaga, **Enter** grava, **Esc** pula —
controles do jogo ficam suspensos.

**Gamepad físico** (Gamepad API — teclado e controle funcionam juntos, merge OR):

| Controle | Ação |
|---|---|
| D-pad / analógico esquerdo | correr · subir escadas · agachar |
| **A** (botão 0) | saltar |
| **B** (botão 1) | apaga (⌫) no overlay de nome de recordes |
| **Start** (botão 9) | pausa (ou inicia fora do jogo) · PULA o overlay de recordes |

No **overlay de recordes**, o gamepad navega o teclado virtual: **D-pad/analógico** move o cursor
(segurado = auto-repetição), **A** seleciona a tecla, **B** apaga, **Start** pula.

Controles padrão (Xbox/PlayStation/Switch Pro, `mapping:"standard"`) funcionam **sem configurar nada**.
Controles fora do padrão (ex.: 8BitDo via dongle, exposto pelo Chrome com D-pad como "hat" em eixo próprio)
são **mapeados pela calibração guiada** — funcionamento completo em
[`docs/habilitacao-gamepad.md`](docs/habilitacao-gamepad.md):

- **Gatilho automático:** ao abrir o jogo, se houver controle conectado sem calibração salva, o overlay guia
  as 6 fases (`← → ↑ ↓ A Start`) — cada fase registra quais eixos/botões você acionou.
- **Manual:** tecla **C** (re)calibra o controle atual a qualquer momento; **Esc** pula (fica só o baseline).
- **Persistência:** o mapa é salvo em `localStorage` chaveado por `gamepad.id` — calibra uma vez por controle,
  vale entre sessões. Controle diferente = calibra de novo.
- **Como funciona:** `gamepadMap(gp, cal)` = baseline padrão **OR** fontes calibradas (eixo dispara quando
  `|valor − calibrado| < 0.3`; botão pressionado dispara). O valor de repouso de hats fora de [-1,1]
  (ex.: 3.29 no 8BitDo Ultimate 2C) fica longe dos valores calibrados — nunca dispara falso.

## Regras

- **60 s** por tentativa (alerta ≤ 10 s). Obstáculo comum: **−9 s** + 0,75 s de invulnerabilidade.
- **Início:** o policial começa no canto **oposto à escada rolante** de cada fase.
- **Biplano:** patrulha em rota linear, rebatendo nas extremidades do prédio — mais rápido que o policial. **Agache (↓)** para passar por baixo; em pé custa 1 vida (fatal por contato). **Pular não salva** — um aviso "BIPLANO — AGACHE (↓)!" aparece 1× por aproximação quando o avião do seu andar chega a ~240 u.
- **Emergência:** ao sair de escada/elevador, ~0,35 s de invulnerabilidade (M3 — nenhuma morte aparente no tick de chegada).
- **Bolas:** avançam em direção ao policial no andar dele — **bola alta = agache (↓)**, **bola baixa = salte (espaço)**.
- **Saco/joa:** +50 pts / +9 s (teto 60 s; orçamento de 4 por tentativa).
- **4 vidas**; vida extra a cada 10.000 pts.
- **Capture o ladrão** (contato no mesmo piso): 100×s nas fases 1–8 · 200×s nas 9–16 · 300×s nas 17+, em segundos restantes.
- O ladrão planeja a fuga: escadas, descidas e até o elevador. Na **cobertura** chama o **helicóptero** — capture-o antes do embarque concluir ou perderá 1 vida.
- **Recordes:** no game over, se o score classifica no **top 15**, registre seu nome (10 caracteres —
  `A-Z`/`0-9`/`_`/`-`/`@`, caixa alta; **teclado virtual** para gamepad, clique para mouse/toque). A
  tabela mostra posição, nome, fase e pontuação, com a entrada nova destacada. Storage **permanente**
  (`localStorage` chave `kk-hs`, independente da versão do jogo — não é resetada entre atualizações).

## Desenvolvimento

```sh
npm install          # dependências de teste (Playwright)
npx playwright test  # suíte completa: 58 testes
node tests/gp-probe.js  # ferramenta de diagnóstico de gamepad (layout real do controle conectado)
```

Os testes dirigem o jogo por hooks determinísticos (`window.KK.test`: seed, freeze/step, probes de nível/vidas/estado,
`gamepadMap`/`pollGamepad`/`startCalo`) — afirmam comportamento real, sem mocks.

**Prévia do policial (v1.5.1):** para regerar a folha de aprovação e o screenshot:

```sh
python3 tests/build-policial-referencia-preview.py   # docs/preview-policial-referencia.html
node tests/import-officer-referencia.js              # aplica a prévia aprovada em kk.html
node tests/screenshot-preview-referencia.js          # docs/screenshots/policial-referencia-preview.png
```

**Prévia do ladrão (v1.6.0):** para regerar a folha de aprovação a partir da referência
(layout versionado em `docs/references/ladrao-referencia-layout.json`):

```sh
python3 .opencode/skills/gerar-sprites-referencia/scripts/sprite_pipeline.py extract \
  --config docs/references/ladrao-referencia-layout.json --out runs/ladrao-referencia
python3 .opencode/skills/gerar-sprites-referencia/scripts/sprite_pipeline.py validate \
  --sprites runs/ladrao-referencia/sprites.json
# só após aprovação humana da prévia:
python3 .opencode/skills/gerar-sprites-referencia/scripts/sprite_pipeline.py import \
  --sprites runs/ladrao-referencia/sprites.json --html kk.html --version vX.Y.Z
```

## Deploy

O jogo é publicado como arquivo único `kk.html` — não há build. Em produção, o Caddy do host
(alias SSH local `VPS`, container `casa-girassois-caddy-1`) serve `/opt/casa-girassois/site`; o jogo
fica em `/opt/casa-girassois/site/armelfelipe/kk/index.html`:

```sh
scp kk.html VPS:/opt/casa-girassois/site/armelfelipe/kk/index.html
curl -s https://armelfelipe.com.br/kk/ | grep -o "KK_VERSION='[^']*'"
```

## Estrutura

| Arquivo | Descrição |
|---|---|
| `kk.html` | O jogo: single-file, zero dependências (Canvas 2D + WebAudio, arte 16-bit procedural, UI pt-BR) |
| `SPEC_Keystone_Kapers_16bit.md` | Spec autoritativa: regras, IA do ladrão, curva de dificuldade, testes T01–T24 |
| `tests/` | Suíte Playwright (58 testes: T01–T24 jogo + TGP1–TGP7 gamepad + TGP9–TGP13 calibração/versionamento) |
| `tests/gp-probe.js` | Sondagem do gamepad real (fases na tela) — diagnóstico de layouts fora do padrão |
| `CHANGELOG.md` | Histórico de versões + convenção de versionamento (semver + tags anotadas) |
| `docs/habilitacao-gamepad.md` | Como o jogo habilita qualquer controle (portão do navegador, calibração, persistência, troubleshooting) |
| `roadmap.md` | Melhorias pós-entrega (joystick, tuning do elevador, calibração, curva do ladrão, score persistente) |
| `docs/` | Specs de design, planos, relatório de alterações, previews e screenshots antes/depois — inclui o histórico versionado das iterações do policial (`docs/preview-policial-*.html`, `docs/preview-personagens-*.html`, `docs/screenshots/policial-*.png` e `docs/references/`) |
| `tests/tmp-*` | Scripts exploratórios versionados das iterações de arte do policial (não fazem parte da suíte Playwright) |
| `.opencode/skills/gerar-sprites-referencia/` | Skill + prompt (`PROMPT.md`) + scripts determinísticos para uma IA (inclusive menor, ~35B) gerar os sprites do **ladrão** a partir de uma imagem de referência, renderizar a prévia para aprovação e só então importar em `kk.html` |

## Notas técnicas

- **Determinismo:** RNG semeado (mulberry32) + relógio congelável → testes reprodutíveis.
- **Buffer 640×480** escalado com `image-rendering: pixelated`.
- **Policial 20–33×44** (v1.5.1, fiel à referência anexada): matrizes extraídas e limpas da referência via
  paleta `OPAL` (33 cores em rampas por material), idle/run ×6, vistas 4 direções, andar/agachar/interagir
  ×6; largura por quadro acompanha a pose e o agachado profundo é 19×22 (= hitbox 22). Prévia em
  `docs/preview-policial-referencia.html`; gerador `tests/build-policial-referencia-preview.py` e
  importador `tests/import-officer-referencia.js`.
- **Ladrão 20–39×44** (v1.6.0, fiel à referência anexada): matrizes extraídas e limpas da referência via
  paleta `TPAL` (32 cores), idle/run ×6, vistas 4 direções, andar/agachar/interagir ×6; largura por
  quadro acompanha a pose e o agachamento profundo é 22 px (= hitbox 22). Prévia em
  `docs/preview-ladrao-referencia.html`; pipeline determinístico
  `.opencode/skills/gerar-sprites-referencia/scripts/sprite_pipeline.py` (extract → validate → prévia →
  import); artefatos reprodutíveis em `docs/references/ladrao-referencia-*`.
- **Gamepad:** `gamepadMap(gp, cal)` é função pura — baseline padrão (botões 12–15 + eixos 0/1, deadzone 0.25)
  **OR** fontes calibradas; calibração guiada persistida em `localStorage['kk-gpmap:'+gamepad.id]` (schema `{v:1,map,ts}`).
- **Chrome e gamepad:** o navegador só expõe o gamepad após interação real do usuário (clique físico/tecla) —
  por isso a calibração vive dentro do jogo, guiando o dono fase a fase.
- Entregas marcadas pelas tags **`v1.0-16bit`** (jogo base), **`v1.1-gamepad`** (gamepad + tuning do
  elevador) e **`v1.2-calo`** (calibração de gamepad); a partir de **`v1.2.1`** vale a convenção semver +
  tag anotada (histórico em `CHANGELOG.md`). Versão atual: **v1.7.2** (motivo da morte visível);
  aparece no rodapé da tela título.