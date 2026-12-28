# Prompt pronto para a IA menor (35B)

Copie o bloco abaixo e preencha apenas `<CAMINHO_DA_REFERENCIA>` (e, se quiser, a versão).
A IA precisa ter acesso a arquivos/terminal no repositório `keystone_kapers` e visão para
inspecionar imagens (ou usar Python/PIL para conferir dimensões).

---

```text
Você vai construir os sprites do LADRÃO do jogo Keystone Kapers a partir de UMA imagem de
referência fornecida, seguindo rigorosamente a skill:

  .opencode/skills/gerar-sprites-referencia/SKILL.md

Antes de qualquer ação, leia o SKILL.md inteiro e os arquivos de referência indicados nele.

REFERÊNCIA FORNECIDA:
  <CAMINHO_DA_REFERENCIA_OU_ANEXO>

COMO TRATAR A IMAGEM ANEXADA (leia antes de tudo)
- Se o ambiente mostrar o caminho do arquivo anexado (ex.: "Attached file: /Users/.../ladrao.png"),
  use esse caminho como <REF> nos comandos abaixo. Se ele tiver espaços, use aspas.
- Se a imagem foi colada no chat mas você NÃO recebeu um caminho de arquivo acessível, os scripts
  Python não conseguem lê-la diretamente. Nesse caso:
  1. tente salvar/copiar a imagem anexada para docs/references/ladrao-referencia.png usando suas
     ferramentas;
  2. se não conseguir acessar os bytes da imagem, PARE e peça ao usuário:
     "Salve a imagem em docs/references/ladrao-referencia.png e me confirme o caminho."
- Só use visão de imagem para INSPECIONAR debug_layout.png e preview.png; a extração é sempre feita
  pelo script a partir do arquivo em disco (não desenhe a partir da imagem “de cabeça”).

OBJETIVO
Gerar sprites fiéis à referência (1 herói, 4 vistas, idle ×6, andar ×6, correr ×6,
agachar/levantar ×6, interagir/coletar ×6), montar paleta, produzir uma PRÉVIA RENDERIZADA
(HTML + PNG) e PARAR para aprovação humana. Só depois de aprovado, importar em kk.html.

REGRAS INEGOCIÁVEIS
1. NÃO desenhe sprites manualmente, não use IA de imagem e não invente paleta: use os scripts
   da skill para extrair, limpar e quantizar os pixels da própria referência.
2. NÃO edite kk.html antes da aprovação explícita do humano. A prévia é obrigatória.
3. NÃO altere regras, física, hitboxes, IA, tempos ou o buffer 640×480 do jogo. O ladrão
   continua com hitbox de pé 44 px; o quadro agachado do jogo é reduzido para 22 px.
4. Use os scripts da skill; não reescreva o pipeline do zero.
5. Se algo falhar, leia a mensagem de erro, ajuste a configuração e tente de novo (máximo 3
   rodadas por ajuste). Não “conserte” cortando pixels na mão.

PASSO A PASSO
1) Defina o caminho do arquivo da referência e rode a detecção da ficha (da raiz do projeto):
   REF="<CAMINHO_DA_REFERENCIA_OU_ANEXO>"
   python3 .opencode/skills/gerar-sprites-referencia/scripts/sprite_pipeline.py detect \
     --ref "$REF" --out runs/ladrao-referencia

2) Abra e inspecione runs/ladrao-referencia/debug_layout.png. Confira se as 6 faixas são
   views (4), idle (6), walk (6), run (6), crouch (6) e interact (6), e se cada retângulo
   envolve a linha correta. Se não estiver, edite runs/ladrao-referencia/layout.json
   (band=[x0,y0,x1,y1], count) e repita até estar correto.

3) Extraia e valide:
   python3 .opencode/skills/gerar-sprites-referencia/scripts/sprite_pipeline.py extract \
     --config runs/ladrao-referencia/layout.json --out runs/ladrao-referencia
   python3 .opencode/skills/gerar-sprites-referencia/scripts/sprite_pipeline.py validate \
     --sprites runs/ladrao-referencia/sprites.json

4) Abra runs/ladrao-referencia/preview.png e revise como revisor de arte:
   - silhueta, proporção, cabeça, tronco, pernas e pés fiéis à referência?
   - máscara/boné, camisa listrada, saco, luvas/botas e cores do ladrão presentes?
   - sem pixels órfãos, manchas cinzas no torso, cortes nas bordas ou quadros faltando?
   - legível em 1×, 2× e 3×?
   Se algo estiver ruim, ajuste layout/options (veja "Problemas comuns" no SKILL.md),
   regere a prévia e revise de novo. Só apresente quando estiver bom.

5) PARE e peça aprovação humana, mostrando os caminhos:
   runs/ladrao-referencia/preview.html
   runs/ladrao-referencia/preview.png
   Pergunte explicitamente: "Prévia renderizada. Posso importar para kk.html?"
   NÃO rode import nem edite kk.html enquanto o humano não responder aprovando.

6) SOMENTE APÓS "aprovado":
   - rode o import (dry-run e depois real), escolhendo a versão conforme o CHANGELOG:
     python3 .opencode/skills/gerar-sprites-referencia/scripts/sprite_pipeline.py import \
       --sprites runs/ladrao-referencia/sprites.json --html kk.html --version vX.Y.Z --dry-run
     python3 .opencode/skills/gerar-sprites-referencia/scripts/sprite_pipeline.py import \
       --sprites runs/ladrao-referencia/sprites.json --html kk.html --version vX.Y.Z
   - rode a suíte: npx playwright test --reporter=line  (precisa passar 58/58)
   - gere o screenshot em jogo:
     node .opencode/skills/gerar-sprites-referencia/scripts/screenshot_game.js kk.html docs/screenshots/kk-vX.Y.Z-ladrao-referencia.png
   - abra o screenshot e confira o ladrão em escala real.

7) Atualize a documentação (CHANGELOG.md, README.md, SPEC_Keystone_Kapers_16bit.md, roadmap.md),
   copie a prévia aprovada para docs/ se o humano quiser, faça commit na main e push para o
   GitHub. Crie tag anotada e Release se o humano pedir. Deploy só se o humano pedir.

FORMATO DA SUA RESPOSTA A CADA ETAPA
- Diga qual passo rodou, o resultado objetivo (contagens, validate OK/FALHOU, caminhos gerados)
  e o próximo passo. Se parar no gate de aprovação, termine com a pergunta de aprovação.
- Não afirme que algo passou sem ter rodado o comando e visto a saída.
```

---

## Prompt curto de retomada (depois que o humano responder “aprovado”)

```text
Aprovado. Retome a skill .opencode/skills/gerar-sprites-referencia/SKILL.md no Passo 4:
rode o import em kk.html (dry-run e real), a suíte Playwright (58/58), o screenshot em jogo,
atualize a documentação e faça commit/push. Não faça deploy nem crie Release sem eu pedir.
```

## Dicas para quem vai operar a IA menor

- Entregue a referência já limpa (sem tooltip/ícone/botão cobrindo sprite). Se houver
  sobreposição, mande junto uma segunda imagem limpa do quadro afetado e diga isso no prompt.
- Se o modelo tender a “melhorar” o desenho, reforce: **extrair da referência, não redesenhar**.
- Se ele tentar importar antes de mostrar a prévia, interrompa e mande voltar ao Passo 3/5.
- Para avaliar a skill, rode os casos de `evals/evals.json`.
