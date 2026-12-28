# Formato da referência e do `layout.json`

## Layout esperado (ficha padrão)

A detecção automática assume uma ficha parecida com a do policial:

- **Painel esquerdo:** herói grande + paleta de cores (não é usado para extrair os sprites do jogo;
  o herói da prévia é o `idle[0]`).
- **Painel direito:** faixas horizontais com os sprites, na ordem:
  1. `views` — 4 sprites (frente, perfil →, costas, perfil ←)
  2. `idle` — 6 sprites
  3. `walk` — 6 sprites
  4. `run` — 6 sprites
  5. `crouch` — 6 sprites (em pé → agachado → em pé)
  6. `interact` — 6 sprites (em pé → inclina → coleta → segura item → em pé)

O painel direito é assumido em `x = 42% .. 98.2%` da largura. Se a sua ficha for diferente, passe
`--right-panel X0 Y0 X1 Y1` para o `detect` ou escreva o `layout.json` à mão.

## Estrutura do `layout.json`

```json
{
  "character": "ladrao",
  "input": "docs/references/ladrao-referencia.png",
  "logical_height": 44,
  "ref_height_px": 84,
  "rows": {
    "views":    { "band": [439, 12, 1028, 121], "count": 4 },
    "idle":     { "band": [439, 141, 1028, 226], "count": 6 },
    "walk":     { "band": [439, 241, 1028, 329], "count": 6 },
    "run":      { "band": [439, 344, 1028, 425], "count": 6 },
    "crouch":   { "band": [439, 442, 1028, 528], "count": 6 },
    "interact": { "band": [439, 549, 1028, 638], "count": 6 }
  },
  "options": {
    "sat_thr": 105,
    "val_thr": 65,
    "dark_thr": 30,
    "min_area": 250,
    "close": 5,
    "palette_size": 32,
    "forbid_midgray_middle": true,
    "crouch_source": "crouch",
    "crouch_frame": 2,
    "crouch_target_height": 22
  }
}
```

### Campos

| Campo | Significado |
|---|---|
| `character` | Use `"ladrao"` (obrigatório para o importador do ladrão). |
| `input` | Caminho da imagem de referência (absoluto ou relativo ao local de execução/layout). |
| `logical_height` | Altura lógica máxima em pé (44 px no jogo). |
| `ref_height_px` | Altura em pixels da imagem de referência que corresponde a 44 px lógicos (na ficha do policial, 84 px). |
| `rows.<nome>.band` | Retângulo `[x0, y0, x1, y1]` que envolve a faixa inteira (pode incluir margem). |
| `rows.<nome>.count` | Quantidade de sprites na faixa (4 em `views`, 6 nas demais). |
| `options.sat_thr` | Saturação mínima (HSV 0–255) para considerar pixel colorido como sprite. |
| `options.val_thr` | Brilho mínimo (HSV 0–255) junto com `sat_thr`. |
| `options.dark_thr` | Brilho máximo para considerar contorno/preto como sprite. |
| `options.min_area` | Área mínima (px) de um componente para virar sprite. |
| `options.close` | Tamanho do kernel morfológico que conecta partes do sprite. |
| `options.palette_size` | Número de cores do k-means (padrão 32; use 24–40). |
| `options.forbid_midgray_middle` | `true` proíbe cinzas médios no torso/pernas (evita manchas). |
| `options.crouch_source/frame` | Linha/índice do quadro agachado profundo (padrão `crouch`, índice 2 = 3º quadro). |
| `options.crouch_target_height` | Altura do quadro agachado no jogo (22 px = hitbox). |
| `palette` (opcional) | Lista explícita `[{"k":"0","hex":"#112233"}, ...]`; substitui o k-means. |

## Como o `extract` calcula o tamanho de cada quadro

- `H = clamp(round(altura_do_box * 44 / ref_height_px), 22, 44)`
- `W = max(12, round(H * largura_do_box / altura_do_box))`

Assim, poses mais abertas (corrida) ficam mais largas e agachamentos ficam mais baixos, sem
esmagar a arte. O quadro de agachamento usado no jogo é reamostrado por vizinho mais próximo para
`altura = 22` (largura proporcional), virando `game.crouch`.

## Exemplo real testado (ficha do policial)

```sh
python3 .opencode/skills/gerar-sprites-referencia/scripts/sprite_pipeline.py detect \
  --ref docs/references/policial-16bit-referencia-v2.png --out /tmp/teste --character policial
python3 .opencode/skills/gerar-sprites-referencia/scripts/sprite_pipeline.py extract \
  --config /tmp/teste/layout.json --out /tmp/teste
python3 .opencode/skills/gerar-sprites-referencia/scripts/sprite_pipeline.py validate \
  --sprites /tmp/teste/sprites.json
```

Resultado esperado: 4/6/6/6/6/6 sprites, paleta de 32 cores, `validate OK`.

## Limitações

- A máscara depende de contraste entre sprite e fundo. Se o fundo tiver cores muito parecidas com
  o personagem, ajuste os thresholds ou forneça uma referência com fundo mais neutro.
- Se um quadro estiver coberto por tooltip/ícone/botão, recorte-o de uma imagem limpa equivalente.
- A paleta por k-means é automática; para máxima fidelidade, você pode fixar `palette` com as
  cores exatas da referência.
