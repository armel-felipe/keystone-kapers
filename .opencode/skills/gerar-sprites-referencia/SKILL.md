---
name: gerar-sprites-referencia
description: |
  Gera os sprites do LADRÃO do Keystone Kapers a partir de uma imagem de referência fornecida, extraindo e limpando os pixels da própria referência (sem redesenhar à mão nem usar IA de imagem), montando a paleta, criando uma PRÉVIA HTML/PNG para aprovação humana e só depois importando para kk.html com validação, testes e screenshot em jogo.

  Use sempre que o usuário pedir para "criar/gerar/refazer o sprite do ladrão", "construir o ladrão a partir da referência", "gerar sprite a partir de uma imagem/ficha de referência", "renderizar a prévia do sprite para aprovação" ou mencionar ficha de referência / pixel art do ladrão no Keystone Kapers. Não use para mudar regras, hitboxes, IA ou lógica do jogo.
---

# Gerar sprites do ladrão a partir de uma referência

## Objetivo

Transformar uma **imagem de referência do ladrão** (ficha com herói, vistas e animações) nos
sprites reais do jogo, com fidelidade visual máxima, **sem redesenhar pixel por pixel** e **sem
alterar `kk.html` antes da aprovação humana da prévia renderizada**.

O trabalho é feito por scripts determinísticos desta skill. Seu papel é preparar a configuração,
rodar os comandos, inspecionar os resultados e respeitar os portões de qualidade e aprovação.

## Regras de ouro

1. **Extraia da referência.** Não desenhe sprites manualmente, não peça imagem a outra IA e não
   invente paleta: o script recorta a silhueta, limpa e quantiza os pixels da própria referência.
2. **Prévia renderizada é obrigatória.** Antes de tocar em `kk.html`, gere
   `preview.html` + `preview.png` e mostre ao humano. **Pare e peça aprovação explícita.**
   Sem “aprovado”, não rode `import`.
3. **Só o sprite muda.** Não altere regras, física, hitboxes, IA, tempos ou tamanho do buffer.
   O ladrão continua com hitbox de pé 44 px; o quadro agachado do jogo é reduzido para 22 px.
4. **Se a referência tiver falha/sobreposição**, trate antes de extrair (veja “Problemas comuns”)
   ou use outra imagem limpa/quadro equivalente da mesma referência.
5. **Tudo versionado.** Ao finalizar, atualize a documentação e faça commit/push (e deploy somente
   se o usuário pedir).

## Entradas e saídas

- **Entrada mínima:** a imagem de referência do ladrão **como arquivo em disco**. Se o usuário colar
  a imagem no chat, primeiro materialize-a em arquivo:
  - se o ambiente exibir um caminho de anexo (ex.: `Attached file: /.../ladrao.png`), use esse caminho;
  - se não houver caminho acessível, tente salvar a imagem em `docs/references/ladrao-referencia.png`;
  - se não conseguir acessar os bytes da imagem, pare e peça ao usuário para salvar o arquivo nesse
    caminho. Os scripts não conseguem ler uma imagem que existe apenas como pixel no chat.
  A visão de imagem serve para **inspecionar** `debug_layout.png` e `preview.png`; a extração é sempre
  feita pelo script a partir do arquivo em disco.
- **Diretório de trabalho sugerido:** `runs/ladrao-referencia/` (não versionar artefatos intermediários
  de teste; a prévia/screenshot final vai para `docs/`).
- **Saídas obrigatórias antes da aprovação:**
  - `runs/ladrao-referencia/layout.json` (faixas/contagens da ficha; editável)
  - `runs/ladrao-referencia/debug_layout.png` (retângulos detectados sobre a referência)
  - `runs/ladrao-referencia/sprites.json` (paleta + matrizes + mapeamento)
  - `runs/ladrao-referencia/preview.html` (folha autocontida)
  - `runs/ladrao-referencia/preview.png` (renderização para aprovação)
- **Depois da aprovação:** `kk.html` atualizado, suíte Playwright verde e screenshot em jogo em
  `docs/screenshots/kk-vX.Y.Z-ladrao-referencia.png`.

## Fluxo obrigatório

Considere `SK=.opencode/skills/gerar-sprites-referencia` (ou o diretório onde esta skill estiver
instalada) e rode sempre da raiz do projeto Keystone Kapers.

### Passo 1 — Detectar a ficha de referência

```sh
python3 $SK/scripts/sprite_pipeline.py detect --ref <REFERENCIA.png> --out runs/ladrao-referencia
```

O comando gera `layout.json` e `debug_layout.png` (retângulos verdes com nomes e contagens).
**Abra `debug_layout.png` e confira visualmente** (use a ferramenta de imagem do seu ambiente):

- [ ] As 6 faixas são `views` (4 sprites), `idle` (6), `walk` (6), `run` (6), `crouch` (6), `interact` (6)?
- [ ] Cada retângulo envolve a linha certa, sem cortar cabeça/botas nem invadir a linha vizinha?
- [ ] As contagens batem com a imagem?

Se algo estiver errado, edite `runs/ladrao-referencia/layout.json` (formato em
`references/formato-referencia.md`) e, se necessário, rode `detect` de novo com
`--right-panel X0 Y0 X1 Y1`. Não avance com contagem errada: o `extract` aborta se a contagem
não bater, para proteger você.

### Passo 2 — Extrair sprites, paleta e gerar a prévia de aprovação

```sh
python3 $SK/scripts/sprite_pipeline.py extract --config runs/ladrao-referencia/layout.json --out runs/ladrao-referencia
python3 $SK/scripts/sprite_pipeline.py validate --sprites runs/ladrao-referencia/sprites.json
```

O `extract`:
- recorta cada sprite pela silhueta (cor saturada + contorno escuro) e remove fragmentos soltos;
- reamostra para a grade lógica (altura de referência `ref_height_px`=84 px → 44 px lógicos);
- monta a paleta por k-means (32 cores por padrão; ou use `palette` explícita no layout);
- restringe cinzas médios a viseira/rosto e botas (evita manchas cinzas no torso);
- gera `preview.html` e `preview.png` (via `scripts/screenshot_preview.js`).

O `validate` precisa terminar com `[validate] OK`. Se falhar, leia a mensagem, ajuste o layout ou
os parâmetros em `options` e repita o `extract` (máximo 3 rodadas por ajuste).

**Inspecione `preview.png` com olhos de revisor de arte:**
- silhueta, proporção, cabeça, tronco, pernas e pés fiéis à referência?
- máscara/boné, camisa listrada, saco, luvas/botas e cores do ladrão presentes?
- sem pixels órfãos, manchas cinzas no torso, cortes nas bordas ou quadros faltando?
- idle/andar/correr/agachar/interagir com 6 quadros e vistas com 4?
- legível em 1×, 2× e 3× na seção “Leitura em escala de jogo”?

Se o resultado não estiver bom, **corrija e regere a prévia** antes de pedir aprovação. Ajustes
comuns estão em “Problemas comuns”.

### Passo 3 — GATE DE APROVAÇÃO (obrigatório)

Mostre ao humano os caminhos de `preview.html` e `preview.png` (e, se possível, a imagem) e peça
explicitamente:

> “Prévia renderizada em `runs/ladrao-referencia/preview.html` / `preview.png`. Posso importar
> para `kk.html`?”

**Pare aqui.** Não edite `kk.html`, não rode `import`, não faça commit da arte ainda. Só continue
quando o humano responder explicitamente com aprovação (“aprovado”, “pode importar”, “ok”).

### Passo 4 — Importar para `kk.html` (somente após aprovação)

```sh
python3 $SK/scripts/sprite_pipeline.py import --sprites runs/ladrao-referencia/sprites.json --html kk.html --version vX.Y.Z --dry-run
python3 $SK/scripts/sprite_pipeline.py import --sprites runs/ladrao-referencia/sprites.json --html kk.html --version vX.Y.Z
```

O `import` (específico do ladrão) faz apenas:
- cria/atualiza `const TPAL={...}` com a paleta da referência;
- substitui o bloco `thief:{...}` dentro de `SPR` por `idle` (array ×6), `run` (array ×6),
  `travel` e `board` (mapeados de `walk[2]` e `interact[3]`);
- no branch `if(isThief){...}` de `drawChar`, troca `CPAL` por `TPAL`, `idle` para loop de 6
  quadros e `run` para `%6`;
- atualiza `KK_VERSION` se `--version` for passado.

Se o script reclamar que não encontrou um trecho, **não invente regex**: leia o trecho atual de
`kk.html` e ajuste o importador ou faça a substituição mínima equivalente, mantendo o resto intacto.
Escolha a versão seguindo o `CHANGELOG.md` (arte nova de personagem normalmente é `MINOR`, ex.:
`v1.6.0`); se o humano não pediu versão, pergunte ou use a próxima `MINOR`.

### Passo 5 — Testar e renderizar em jogo

```sh
npx playwright test --reporter=line
node $SK/scripts/screenshot_game.js kk.html docs/screenshots/kk-vX.Y.Z-ladrao-referencia.png
```

- A suíte inteira precisa passar (**58/58** no estado atual do projeto). Se falhar, leia o teste,
  corrija e rode de novo.
- Abra o screenshot em jogo e confira o ladrão em escala real (legível, pés no chão, sem cortes).
- Opcional: gere também uma captura ampliada 3× da área do personagem para documentação.

### Passo 6 — Documentação, commit e deploy

Atualize, conforme o caso:
- `CHANGELOG.md` (nova versão, o que mudou, arquivos, suíte);
- `README.md` (nota técnica do ladrão / como regerar a prévia);
- `SPEC_Keystone_Kapers_16bit.md` (linha do ladrão em §11.4);
- `roadmap.md` (histórico da versão);
- se aprovado, copie `preview.html` e `preview.png` para `docs/` com nomes claros
  (ex.: `docs/preview-ladrao-referencia.html`, `docs/screenshots/ladrao-referencia-preview.png`)
  e versione também `sprites.json`/`layout.json` se o humano quiser reprodutibilidade.

Depois:
```sh
git add <arquivos>
git commit -m "release: vX.Y.Z — ladrão fiel à referência ..."
git tag -a vX.Y.Z -m "vX.Y.Z — ..."
git push origin main && git push origin vX.Y.Z
```
Se o projeto usar GitHub Releases, crie a Release da tag (as notas podem vir do `CHANGELOG.md`).
**Deploy só se o usuário pedir.** Quando pedir, siga a seção “Deploy” do `README.md`
(copiar `kk.html` para o host de produção e confirmar `KK_VERSION` no site).

## Mapeamento de poses do ladrão

| Pose no jogo | Origem na referência | Regra |
|---|---|---|
| `idle` | linha `idle` (6 quadros) | loop via `artT`: `Math.floor(artT*4)%6` |
| `run` | linha `run` (6 quadros) | `Math.floor(animT*6)%6` |
| `travel` | `walk[2]` (ou `run[2]`) | pose de escada/deslocamento |
| `board` | `interact[3]` (ou `idle[0]`) | pose de embarque no elevador |
| `crouch` | `crouch[2]` reduzido para altura 22 | guardado em `SPR.thief.crouch`; hitbox 22 |
| `front`/`back` | `views[0]` / `views[2]` | referência/inspeção |

Larguras variam por pose (ex.: corrida mais larga); `drawSpr` já centraliza pela largura da
matriz e ancora pelos pés. Não “estrangule” a pose para 22 px de largura.

## Problemas comuns e ajustes

- **Contagem errada / faixa pegando duas linhas:** edite `band` em `layout.json`; o formato é
  `[x0, y0, x1, y1]` em pixels da imagem. Gere `debug_layout.png` de novo se mudar muito.
- **Parte do sprite some ou vira fragmento:** reduza `options.close` (5→3) ou `options.min_area`
  (250→100) no layout; se o contrário (fundo grudando no sprite), aumente `close`/`dark_thr`.
- **Cores erradas / manchas cinzas no torso:** ajuste `palette_size` (24–40) ou forneça
  `palette` explícita com hexes no layout (`[{"k":"0","hex":"#..."}, ...]`). Mantenha
  `forbid_midgray_middle: true` para o ladrão.
- **Quadro coberto por tooltip/ícone/botão na referência:** recorte esse quadro de uma versão
  limpa da mesma imagem (como foi feito no policial: quadro 1 da corrida veio da imagem anexada
  limpa, porque na v2 havia um rótulo “Captura de Tela”). Alternativa: use um quadro adjacente
  equivalente e registre isso no changelog.
- **Sprite “baixo demais” ou “alto demais”:** `ref_height_px` é a altura em pixels da imagem de
  referência que corresponde a 44 px lógicos (na ficha do policial, 84 px). Ajuste conforme a
  escala da sua ficha.
- **Referência sem grade de 6 faixas:** escreva o `layout.json` manualmente com as linhas que
  existirem; o importador só exige `idle` e `run`, e usa fallbacks para `travel`/`board`.
- **Fundo muito claro ou muito escuro:** ajuste `sat_thr`, `val_thr`, `dark_thr` em `options`.

## Checklist final (antes de dizer que terminou)

- [ ] `preview.png` foi mostrado e aprovado explicitamente pelo humano.
- [ ] `validate` passou (`OK`), sem componentes conexos extras e com pés ancorados.
- [ ] `kk.html` só mudou `TPAL`, `SPR.thief`, o branch do ladrão em `drawChar` e `KK_VERSION`.
- [ ] `npx playwright test` verde (58/58).
- [ ] Screenshot em jogo gerado e conferido.
- [ ] Documentação atualizada e commit/push feitos (deploy só se pedido).

## Referências desta skill

- `PROMPT.md` — prompt pronto para colar em uma IA menor (35B) que execute esta skill.
- `references/formato-referencia.md` — formato do `layout.json`, opções e como ajustar a detecção.
- `references/integracao-kk.md` — detalhes do `kk.html` (SPR.thief, drawChar, TPAL, testes).
- `evals/evals.json` — casos de teste realistas para avaliar a skill.
