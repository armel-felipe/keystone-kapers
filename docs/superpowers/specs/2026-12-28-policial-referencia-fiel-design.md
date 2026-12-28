# Design — Policial fiel à referência anexada (v1.5.1)

**Data:** 2026-12-28 · **Status:** aprovado e implementado · **Entrega:** prévia + `kk.html` v1.5.1

## Intenção

Substituir os sprites da v1.5.0 (aproximação manual) por sprites extraídos e limpos da
própria referência anexada (`docs/references/policial-16bit-referencia-anexo.png`) e da
sua versão ampliada (`docs/references/policial-16bit-referencia-v2.png`), preservando
hitboxes e regras do jogo.

## Fonte e pipeline

1. **Máscara de silhueta** por cor saturada + contorno escuro; fechamento morfológico,
   preenchimento de buracos e componente principal (remove fragmentos de fundo).
2. **Reamostragem** para a grade lógica: altura de referência 44 px (84 px na v2 = 44 px);
   largura proporcional à pose (sem esmagar corrida/agachamento).
3. **Paleta `OPAL` de 33 cores** por material: azul (10), dourado (5), pele (6),
   cabelo (4), botas/visor/olho (8). Cinzas proibidos em torso/pernas; permitidos só em
   viseira/olho (topo) e botas (base).
4. **Quadro 1 da corrida** vem da imagem anexada (483×335), pois na v2 ele está coberto
   pelo rótulo "Captura de Tela".
5. **Agachado profundo** reduzido por vizinho mais próximo de `29×34` para `19×22`
   (= hitbox agachado 22 px).

## Dimensões e mapeamento no jogo

| Pose | Origem | Grade |
|---|---|---|
| Vistas | `views[0..3]` | 22×44, 21×44, 22×44, 22×44 |
| Idle (loop) | `idle[0..5]` | 20×44 |
| Andar | `andar[0..5]` | 21–25×43 |
| Correr | `correr[0..5]` | 29–33×40 (quadro 1: 33×44) |
| Agachar/Levantar | `agachar[0..5]` | 20×44 → 29×34 → 21×44 |
| Interagir/Coletar | `interagir[0..5]` | 20×44 → 30×31 → 20×44 |
| `crouch` (jogo) | `agachar[2]` reduzido | 19×22 |
| `jump` / `fall` | `correr[1]` / `correr[4]` | 29×40 / 31×40 |
| `climb` | `andar[2]` | 21×43 |
| `capture` | `interagir[3]` | 25×40 |
| `impact` | `idle[3]` | 20×44 |

`drawSpr` já centraliza pela largura da matriz e ancora pelos pés, então larguras
variáveis não exigem mudança de física nem de hitbox.

## Artefatos reproduzíveis

- `tests/build-policial-referencia-preview.py` → `docs/preview-policial-referencia.html`
- `tests/screenshot-preview-referencia.js` → `docs/screenshots/policial-referencia-preview.png`
- `tests/import-officer-referencia.js` → atualiza `OPAL`, `SPR.officer` e versão em `kk.html`
- Screenshot em jogo: `docs/screenshots/kk-v1.5.1-policial-referencia.png`

## Fora de escopo

Regras, física, IA, hitboxes, ladrão e cenário. Suíte mantida em 58/58.
