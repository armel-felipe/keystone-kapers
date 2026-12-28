# Policial 16-bit humanizado — Implementation Plan

> **For agentic workers:** Execute via the gauntlet loop (executor/reviewer subagents per cycle, deterministic checks first). Steps use checkbox syntax.

**Goal:** Preview (sem tocar em `kk.html`) do policial 22×44 em pixel art cor-livre, com quadril, rosto de perfil e sombreamento rico, nas contagens 4 vistas + 6/6/6/6/6.

**Architecture:** Um gerador Node procedural (`tests/build-policial-sheet.js`, substituído) constrói os grids a partir de rampas de cor livres (sem teto de paleta), valida com gate interno >99% e emite `docs/preview-policial-16bit-sheet.html` + screenshot Playwright.

**Tech Stack:** Node.js, HTML/Canvas 2D autocontido, Playwright (screenshot), motor gauntlet-core.

**Spec:** `docs/superpowers/specs/2026-12-28-policial-16bit-humanizado-design.md`

## Global Constraints

- Grid 22 colunas × 44 linhas em pé; agachado 22 linhas; pés ancorados.
- Repartição: cabeça 11, torso 12, quadril 4, pernas 15, botas 2.
- Sem limite de cores: cores distintas > 32; rampas por material.
- Inventário exato: herói + 4 vistas + Idle 6 + Andar 6 + Correr 6 + Agachar/Levantar 6 + Interagir/Coletar 6.
- `kk.html` intocado (`git diff --quiet -- kk.html`).
- Gate interno do gerador > 99% (abortar se ≤ 99%); coverage_gate 0.99, max_cycles 5, run_id `policial-sheet-03`.

## Review Focus

- Pernas "duas tábuas": quadril ausente ou vão > 3 px no idle frontal → check estrutural no gate.
- Rosto ilegível em 1×: sem olho/nariz/boca → check de pixels de rosto + revisão visual.
- Cor livre virando ruído: cores únicas sem rampa → check de rampas por material e revisão visual.
- Agachado só "encolhendo": cabeça deve descer com a altura → check de deslocamento da cabeça.
- Contagens herdadas (7/7/5): inventário 6/6/6/6/6 → check de contagem no gate.

---

### Task 1: Gerador humanizado + preview (gauntlet run policial-sheet-03)

**Files:**
- Create/overwrite: `tests/build-policial-sheet.js`
- Create/overwrite: `docs/preview-policial-16bit-sheet.html`, `docs/screenshots/policial-16bit-sheet.png`

**Interfaces:**
- Consumes: referência `docs/references/policial-16bit-referencia-v2.png` (visual), design aprovado.
- Produces: HTML autocontido com seções `Herói frontal`, `Vistas (4 direções)`, `Idle (loop)`, `Andar (6 quadros)`, `Correr (6 quadros)`, `Agachar / Levantar (6 quadros)`, `Interagir / Coletar (6 quadros)`; saída do gate `Qualidade: X/Y checks (Z%)`.

- [ ] **Step 1: Reescrever o gerador** com rampas livres, repartição 11/12/4/15/2, rosto de perfil 3/4, mãos ≥3 px, quadril em todos os quadros em pé e ciclos 6/6/6/6/6; gate com checks de quadril, vão, rosto, sombreamento (>32 cores), cabeça rebaixada no agachar e contagens.
- [ ] **Step 2: Rodar o gerador** — `node tests/build-policial-sheet.js`; esperado: gate > 99%, preview e screenshot gerados.
- [ ] **Step 3: Checks determinísticos** — `node tests/build-policial-sheet.js`, `git diff --quiet -- kk.html`, grep de inventário + screenshot não-vazio.
- [ ] **Step 4: Revisor independente** devolve JSON no schema do gauntlet; registrar com `record_cycle` (cycle 1). Repetir executor/revisor (feedback only) até `approved` ou ciclo 5.
- [ ] **Step 5: Entregar para QA humano** — `human_signoff: pending`; não implantar em `kk.html` sem aprovação.
