# Integração com `kk.html` (ladrão)

## Pontos exatos alterados pelo importador

1. **`const TPAL={...};`** — nova paleta do ladrão (chave de 1 caractere → hex), inserida logo
   após `const OPAL=...;` (ou após `CPAL` se não houver `OPAL`).
2. **`SPR.thief`** — bloco substituído dentro de `const SPR={...};`:
   ```js
   thief:{
     idle:[ ...6 grades... ],   // array: loop de idle
     run:[ ...6 grades... ],    // array: corrida
     travel: grade,             // escada/deslocamento (walk[2] ou run[2])
     board: grade,              // embarque no elevador (interact[3] ou idle[0])
     crouch: grade,             // opcional: 19–22 px de altura
     front: grade, back: grade, // opcional: vistas
   },
   ```
3. **Branch do ladrão em `drawChar`:**
   ```js
   if(isThief){
     let g;
     if(thief.mode==='ramp')g=SPR.thief.travel;
     else if(thief.mode==='ride')g=SPR.thief.board;
     else if(moving)g=SPR.thief.run[Math.floor(animT*6)%SPR.thief.run.length];
     else g=SPR.thief.idle[Math.floor(artT*4)%SPR.thief.idle.length];
     drawSpr(g,x,feetY,flip,1,TPAL);
   }else{ ... }
   ```
   - `drawSpr(grid,x,feetY,flip,1,pal)` centraliza pela largura da matriz e ancora os pés em
     `feetY`; larguras variáveis por pose são suportadas sem mudar a física.
   - `artT` avança dentro de `stepSim` (congela na pausa); `animT` só avança em movimento.
4. **`KK_VERSION`** — atualizado se `--version vX.Y.Z` for passado.

Se algum desses trechos não for encontrado, o importador aborta sem escrever nada. Nesse caso,
compare com o `kk.html` atual e faça a menor alteração equivalente; não reescreva `drawChar`.

## O que NÃO deve mudar

- `CONFIG`, hitboxes (`hit.w/h`), física, IA do ladrão, percepção, elevador, pontuação.
- Tamanho do buffer (`640×480`), `drawSpr`, `SPR.officer`, `OPAL`, `CPAL`, `MAT`, cenário.
- Testes existentes (a suíte precisa continuar **58/58**).

## Testes e verificação

```sh
npx playwright test --reporter=line
node .opencode/skills/gerar-sprites-referencia/scripts/screenshot_game.js kk.html docs/screenshots/kk-vX.Y.Z-ladrao-referencia.png
```

O screenshot abre `kk.html`, congela o relógio, posiciona policial e ladrão no piso 0 e captura
1024×768. Confira visualmente o ladrão em escala real (pés no chão, sem cortes, cores fiéis).

## Documentação e versionamento

- `CHANGELOG.md`: nova seção `## [vX.Y.Z] — AAAA-MM-DD` com o que mudou, artefatos e suíte.
- `README.md`: nota técnica do ladrão (dimensões/paleta/importador) e como regerar a prévia.
- `SPEC_Keystone_Kapers_16bit.md`: linha do ladrão em §11.4.
- `roadmap.md`: histórico da versão.
- Commit na `main`, push, tag anotada e Release (se pedido). Deploy só se o usuário pedir:
  a seção **Deploy** do `README.md` mostra o caminho de produção e a verificação de `KK_VERSION`.
