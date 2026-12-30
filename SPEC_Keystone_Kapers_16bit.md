# Keystone Kapers — SPEC de evolução 16-bit

**Versão:** 1.2 · **Data:** 20/12/2026  
**Código-base:** `kk.html` (HTML/CSS/JavaScript, Canvas 2D, arquivo único)  
**Status:** requisitos para implementação; código original não alterado.

## 1. Objetivo e escopo

Evoluir o protótipo para um jogo de perseguição arcade inspirado em Keystone Kapers, com apresentação visual da geração SNES/Mega Drive, preservando as particularidades desta versão: shopping com quatro andares, cobertura, câmera horizontal, escadas que alternam de lado entre fases, joias e sacos de dinheiro, elevador central e fuga por helicóptero.

Prioridades: corrigir regras e navegação, garantir obstáculos superáveis, melhorar a IA do ladrão, aplicar pontuação e progressão consistentes e redesenhar toda a apresentação sem assets externos. Não substituir o jogo por um framework nem eliminar funcionalidades existentes. Manter teclado, pausa, reinício, áudio sintetizado e execução local em navegador.

### 1.1 Diagnóstico do HTML existente

| Componente | Estado atual | Mudança requerida |
|---|---|---|
| `checkCollisions()` (L245–259) | Todos os obstáculos acionam `loseLife()` | Penalidade temporal e continuidade; biplano conforme §3 |
| `startLevel()` (L271–281) | Tempo de 60 s, reduzido até 30 s | 50 s fixos; preservar layout em tentativas da mesma fase |
| `captureThief()` (L261–265) | Até 2.000 pontos proporcionais ao tempo máximo | Multiplicador por faixa de fase |
| `updateBonuses()` (L229–241) | Saco +5 s/+25 pts; joia +3 s/+50 pts | Ambos +9 s/+50 pts, com limite e controle de geração |
| `rampXForFloor()` / `inRamp()` (L41,182–199) | Consulta escada de subida também para descer; cobertura pode gerar X inválido | Modelar cada conexão e suas duas entradas corretamente |
| `updateThief()` (L134–165) | Fuga por escadas, percepção a 120 px, sem elevador; pode ficar preso na borda | Planejamento reativo, inversão de direção e elevador condicional |
| `updateElev()` / `updatePlayer()` (L168–225) | Elevador automático contínuo, convertido em manual ao entrar, mesmo se cabine ausente | Cabine autônoma com paradas, portas e embarque físico |
| `updateObstacles()` (L116–131) | Direção aleatória, velocidade crescente sem teto, carrinhos rebatem no elevador | Fluxo previsível, aproximação frontal e janelas de desvio |
| `drawObstacle()` / `checkCollisions()` (L469–475,245–259) | Bola tem excursão vertical de 10 px; desenho e colisão usam medidas diferentes em outros sprites | Física e hitboxes coerentes, bolas baixas e altas |
| `draw()` (L505–554) | Minimapa sem escadas, elevador apenas como trilho, HUD sem segundos numéricos | Mapa sincronizado, indicação da cabine e HUD legível |
| `SPR`, `drawChar()`, `drawFloorBG()` (L283–504) | Sprites simples, duas poses, personagens sem inversão visual, cenário repetitivo | Pixel art 16-bit procedural com animações e profundidade |
| `loop()` (L558–574) | Elevador atualiza até durante pausa; transições podem continuar no mesmo frame | Atualização atômica, pausa integral e eventos terminais únicos |

> **Nota (17/12/2026):** a linha `startLevel()` acima registra o diagnóstico histórico de 09/12 — a regra de tempo vigente está em §3.1 (60 s por tentativa).

## 2. Contrato de jogo e cenário

- Quatro pisos internos (índices 0–3, exibidos como 1º–4º andar) e cobertura (índice 4).
- Mundo horizontal existente: 1.920 unidades; viewport lógico inicial 640 × 480; altura entre pisos 76. Preservar proporções de jogabilidade, ainda que a resolução interna de renderização seja ampliada.
- Policial começa no primeiro piso (índice 0), no canto OPOSTO à escada rolante do piso 0: fase ímpar tem a escada à esquerda → policial inicia à direita; fase par à direita → policial inicia à esquerda. Ladrão começa no segundo piso (índice 1), no elevador central. Ajustar as posições iniciais se testes revelarem captura trivial ou partida injusta.
- Uma conexão de escada entre cada par de pisos adjacentes, quatro conexões no total. Fase ímpar: E/D/E/D; fase par: D/E/D/E. A alternância é intencional e ocorre somente ao avançar de fase.
- Elevador central serve exclusivamente os quatro pisos internos. Cobertura só acessível pela última escada.
- Câmera acompanha policial; minimapa mostra todo o mundo. Nenhum elemento visual decorativo cria colisão sem indicação explícita.
- Controles: ←/→ correr, Espaço saltar, ↓ agachar, ↑ entrar em elevador aberto, ↓ sair quando aberto; ↑/↓ nas entradas válidas das escadas para subir/descer. P pausa, R reinicia, Esc encerra, Enter inicia. Ações contextuais têm prioridade apenas quando a conexão está realmente acessível. **v1.6.1:** para ↓, "realmente acessível" = inicia descida (`downConn` do piso + fora do `roofLock`) — estar perto de coluna de escada que só sobe (ou piso 0/telhado bloqueado) não reserva ↓; o agachamento fica disponível e salva do biplano.
- Captura: contato físico policial/ladrão no mesmo piso e espaço, não através de lajes, portas fechadas ou diferenças de altura. Captura incrementa fase; perda de vida reinicia a tentativa na mesma fase; game over ao esgotar vidas.
- **v1.7.1 (M3):** ao emergir de escada/elevador, o policial ganha ~0,35 s de invulnerabilidade (`CONFIG.EMERG_GRACE`, reusa `invulnT` — `Math.max` não encurta invulnerabilidades maiores), eliminando a morte aparente por colisão no tick de chegada. Graça invisível; não se aplica a início de tentativa nem à caminhada normal.

## 3. Tempo, colisões e vidas

### 3.1 Constantes de negócio

| Parâmetro | Valor |
|---|---:|
| Tempo inicial e teto por tentativa | 60 s |
| Alerta de tempo | ≤ 10 s |
| Penalidade por colisão comum | −9 s |
| Bônus temporal de saco e joia | +9 s cada, limitado ao teto |
| Vidas iniciais/máximas (inclui policial ativo) | 4 |
| Vida extra | Cada 10.000 pontos |
| Invulnerabilidade global após colisão comum | 0,75 s (ajustável) |

O tempo diminui um segundo por segundo de simulação ativa. Pausa, tela inicial e transições congelam o relógio. Mostrar segundos inteiros (`Math.ceil(timeLeft)`) e barra; usar o mesmo inteiro na pontuação. Nunca mostrar tempo negativo.

### 3.2 Matriz de colisões

| Obstáculo | Desvio esperado | Consequência do contato |
|---|---|---|
| Carrinho | Saltar | −9 s |
| Rádio | Saltar | −9 s |
| Bola baixa | Saltar | −9 s |
| Bola alta | Agachar no momento adequado | −9 s |
| Biplano | Agachar | −1 vida (exceção original; configurável) |

**Decisão de especificação:** manter o biplano letal como no jogo original e na discussão anterior. A solicitação de substituir a perda de vida por perda de tempo pode também ser interpretada como abrangendo o biplano. Implementar `PLANE_FATAL = true` como configuração; se o objetivo for que absolutamente todos os obstáculos retirem apenas tempo, usar `false`, aplicando −9 s também ao avião. Nenhum outro obstáculo deve perder vida diretamente.

Ao colidir com obstáculo comum: descontar uma vez, emitir feedback `−9 s`, som e breve piscar do personagem; manter posição, fase, obstáculos, itens, ladrão e elevador. Não chamar `startLevel()` a menos que o tempo efetivamente chegue a zero. Não bloquear controles durante o feedback. Contato prolongado com o mesmo obstáculo só pode voltar a penalizar após separação física e novo contato; usar IDs de contato, além da invulnerabilidade global. Contatos simultâneos não acumulam penalidades no mesmo instante.

Se o tempo chega a zero por contagem natural ou colisão, perder exatamente uma vida. Também perder uma vida por resgate concluído ou por biplano letal. A pontuação e fase permanecem, tempo volta a 60 s. Não permitir múltiplas perdas ou captura no mesmo tick de uma falha terminal.

**v1.7.1 (M3):** `invulnT` também é armado nos pontos de emergência — fim de rampa e saída do elevador (~0,35 s, `CONFIG.EMERG_GRACE`) — bloqueando qualquer hit no tick de chegada (inclusive biplano letal). `Math.max(invulnT, EMERG_GRACE)` nunca encurta invulnerabilidades maiores (ex. 0,75 s de colisão comum).

**v1.7.2:** o motivo do evento terminal (TEMPO ESGOTADO / BIPLANO / LADRÃO FUGIU / LADRÃO PEGO) é sempre visível ao jogador — é mostrado **depois** de `startLevel()`, para que a intro da fase (`showMsg('FASE N — ESCADA …')`) não o sobrescreva antes do repaint. No game over, o overlay `'JOGO ENCERRADO'` já é o feedback. Não altera a penalidade de −9 s nem qualquer regra de perda/captura.

## 4. Itens, pontuação e economia

| Evento | Pontos | Tempo |
|---|---:|---:|
| Saco de dinheiro | 50 | +9 s |
| Joia | 50 | +9 s |
| Captura nas fases 1–8 | 100 × segundos restantes | Próxima fase: 60 s |
| Captura nas fases 9–16 | 200 × segundos restantes | Próxima fase: 60 s |
| Captura na fase 17+ | 300 × segundos restantes | Próxima fase: 60 s |
| Desviar, correr, usar escada/elevador | 0 | Nenhum bônus |

Exemplo: 2 itens coletados e captura na fase 9 com 23 s exibidos = 100 + 4.600 = 4.700 pontos. Se o policial coleta um item com 57 s, recebe 50 pontos e recupera efetivamente 3 s; comunicar `+3 s / +50`, não prometer 9 s quando há saturação. Item desaparece no primeiro contato válido; não pode ser recolhido duas vezes.

Centralizar alterações em `addScore(points)`. Para cada múltiplo de 10.000 cruzado, adicionar uma vida se houver espaço (máximo 4 totais, incluindo ativa). Limiares atingidos com reserva cheia não ficam pendentes. Ex.: 9.980→10.030 concede uma vida; 19.980→20.030 com quatro vidas não concede reserva futura.

### 4.1 Geração equilibrada (proposta de tuning)

- O sistema atual gera até seis itens simultâneos a cada 2,5–5,5 s, o que pode tornar o tempo praticamente inesgotável ao elevar o bônus para 9 s. Substituir por orçamento de tempo por tentativa.
- Inicialmente: máximo de quatro itens gerados por tentativa, até dois simultâneos, intervalo 5–8 s, duração visível 8 s. Não repor o orçamento por coleta; máximo teórico de recuperação 36 s por tentativa.
- Nascer somente em piso interno, em espaço livre, afastado de cabine, escadas, obstáculos, outros itens e posição imediata do policial. Permitir coleta andando ou saltando quando houver interseção física.
- Preservar pontos ao morrer, conforme regra arcade; ajustar orçamento se testes indicarem exploração por morrer repetidamente. Não permitir coleta em loop com personagem parado.
- Os valores de geração são propostas ajustáveis, não regras do Atari original.

## 5. Topologia de escadas e minimapa

Construir uma fonte única de geometria a partir de `level`: `stairs = [{from:0,to:1,side:'left',lowerX:...,upperX:...}, ...]`. As coordenadas das duas extremidades devem corresponder ao desenho, não apenas ao eixo `rampX`. Em cada piso, consultar conexões ascendentes e descendentes separadamente. A descida de um piso f usa a conexão f−1→f, nunca a conexão f→f+1. O modelo deve ser usado por movimento, IA, renderização, minimapa e validação de spawn.

Para pisos internos, permitir subida e descida mediante a entrada apropriada; manter a versão atual mais flexível que o original. **Cobertura:** proposta de manter a regra original de não voltar após subir (policial e ladrão), para dar peso à decisão de perseguição final. Caso se prefira cobertura reversível, deve ser uma regra explícita configurável e aplicável ao mesmo grafo.

O minimapa deve mostrar cinco faixas claramente legíveis, quatro diagonais conectando pisos nas extremidades corretas, trilho do elevador, cabine em posição vertical contínua, policial, ladrão, helicóptero quando ativo e janela da câmera. Corrigir a geometria atual de cinco faixas × 8 px em altura 40 px: o piso inferior começa em y=472 e cabe, mas o marcador/linha precisam de margem uniforme; usar transformação única de coordenadas e reservar área maior se necessário. Marcadores em trânsito interpolam posição vertical, em vez de saltar entre andares. Desenhar escadas antes dos marcadores; cores contrastantes, legenda curta e não depender exclusivamente de cor.

**Aceite:** fases 1 e 2 espelham exatamente todas as escadas em cenário e mapa; descer do terceiro ao segundo conduz à extremidade real da conexão; nenhuma ação cria teleporte lateral ou índice inválido no telhado.

## 6. Elevador autônomo

Adotar operação inspirada no original: cabine circula autonomamente, abre portas em cada piso e permite entrar/sair enquanto parada. O jogador não chama a cabine nem seleciona seu destino diretamente. A posição da cabine não muda por simples entrada do policial.

### 6.1 Máquina de estados

`MOVING → OPENING → OPEN → CLOSING → MOVING`.

- Percurso 0→1→2→3→2→1→0, repetindo sem saltar pisos. Inverter direção apenas nos extremos.
- Velocidade inicial proposta: 100 unidades/s; abrir 0,15 s, permanecer aberta 0,65 s, fechar 0,15 s. Piso inicial 0, portas abertas, direção subida. Tempos configuráveis; calibrar com playtests.
- Entrada: personagem no piso correto, dentro da zona horizontal da porta, no chão e porta totalmente aberta. Policial pressiona ↑; ladrão entra apenas por decisão válida de IA.
- Saída: durante `OPEN`, ↓ para policial; decisão de rota para ladrão. Não sair em movimento. Posicionar na soleira sem atravessar paredes e sem reembarque involuntário (exigir nova ação).
- Passageiros acompanham `elev.y` a cada atualização. Só atualizar `floor` para o piso efetivamente atingido, não destino futuro; usar posição contínua no minimapa.
- Cabine comporta os dois personagens; se ambos estiverem nela e seus corpos se encontrarem, captura válida. Obstáculos do corredor não atingem passageiros dentro da cabine.
- Reiniciar estado do elevador e passageiros a cada tentativa. Pausa congela cabine e portas. Desenhar porta fechada/aberta, trilho, indicador ↑/↓ e andar.

**Aceite:** pressionar ↑ com cabine ausente não embarca nem altera o elevador; pressionar ↓ durante movimento não permite saída; a cabine percorre todos os pisos, não alcança cobertura, mantém passageiros alinhados e não se move em pausa.

## 7. IA do ladrão e rotas de fuga

### 7.1 Objetivo e percepção

Objetivo primário: chegar à cobertura e embarcar no helicóptero. Objetivo imediato: evitar o policial sem ficar preso ou oscilar. A IA conhece a geometria das conexões, mas não deve reagir instantaneamente a toda posição global do jogador.

Usar máquina de estados: `RUN_TO_STAIRS`, `EVADE`, `RUN_TO_ELEVATOR`, `WAIT_ELEVATOR`, `RIDE_ELEVATOR`, `ON_STAIRS`, `RUN_TO_HELI`, `BOARD_HELI`. Cada estado possui alvo, condição de entrada, saída e timeout. Caminhar até uma conexão não significa embarcar nela automaticamente se a rota tiver sido cancelada.

Percepção frontal (v1.4.2): 3200 unidades — excede a largura do mundo (1920), portanto vira **conceito** de "de frente" (mesmo piso, policial à frente na direção de movimento `dx * dir > 0`), não distância; linha de visão no corredor = mesmo piso (colunas decorativas, sem colisão). Percepção de perseguidor atrás: 100 unidades. Cada surpresa frontal inverte o sentido **e alterna o modo de estratégia** (META↔FUGA, §7.2), com cooldown de 0,45 s entre inversões voluntárias para evitar tremor, exceto risco imediato de captura. Avaliar a cada 0,15–0,30 s. Não inverter por detectar o policial em outro piso sem uma previsão válida de chegada.

### 7.2 Decisão de rota

1. O **modo de estratégia** define a direção preferencial: META sobe ao telhado/helicóptero; FUGA desce aos pisos inferiores. Cada surpresa frontal (policial à frente, mesmo piso) **alterna o modo** (v1.4.2). Se a direção preferencial não tem conexão neste piso, cai na outra — o ladrão nunca desiste tendo escada (regra do dono).
2. Se detectar policial à frente bloqueando o trajeto, inverter direção e selecionar uma rota alternativa. Se houver escada utilizável na nova extremidade, escolhê-la, podendo subir ou descer nos pisos internos.
3. Se não houver escada utilizável na extremidade para a qual passou a correr **e** o policial bloquear a rota original, autorizar o elevador como alternativa. Esta é uma condição necessária, não autorização permanente. Igualmente (fix da oscilação, v1.4.2): quando a direção do modo fica **geometricamente esgotada** no piso (ex.: FUGA no térreo — não há para onde descer), o ladrão assume o modo oposto e autoriza o elevador, contornando o obstáculo em vez de oscilar entre dois pisos.
4. Avaliar se a cabine pode ser alcançada sem cruzar o policial e se esperar é seguro. Escolher piso de saída acima ou abaixo, conforme distância ao policial, tempo de espera e possibilidade de retomar a fuga ao telhado. Não escolher cobertura como destino.
5. Se esperar ficar perigoso, abandonar a intenção de embarcar e replanejar. Se já embarcado, respeitar portas e escolher saída segura; nunca teletransportar.
6. **Encurralamento (regra do dono):** WAIT só quando não há **nenhuma** escada **e nem** elevador autorizado — "só pode ficar encurralado se não conseguir fugir nem pela escada nem pelo elevador". Com escada ou elevador disponíveis, o ladrão sempre tem rota; sem rota segura, correr para ganhar distância, reavaliar ao se aproximar de uma borda, e aceitar eventual captura. Não ficar indefinidamente contra a parede.

Implementar o grafo com nós de entradas de escadas, elevador e heliporto. Custos: distância horizontal/velocidade, tempo de escada, espera prevista do elevador e penalidade por cruzar a região de ameaça. Para evitar IA perfeita, usar custo simples e determinístico, sem prever inputs futuros do jogador. Preservar policial mais rápido: 180 u/s; ladrão inicial 102 u/s, progressão até 165–170 u/s (valores a calibrar).

**Cenários de aceite:**
- Sem policial à frente: ladrão sobe pelas escadas (modo META), não usa elevador.
- Policial intercepta rota (surpresa frontal): ladrão inverte sentido **e alterna o modo** (META↔FUGA) visivelmente, sem oscilar a cada frame.
- Escada descendente existe no lado oposto: ladrão pode descer para escapar.
- Sem escada no lado de fuga, rota original bloqueada e elevador seguro: ladrão pode embarcar, subir ou descer.
- FUGA geometricamente esgotado no térreo (não há para onde descer): ladrão assume META e autoriza o elevador — sem oscilação f0↔f1 (v1.4.2).
- Elevador ausente/porta fechada: ladrão espera ou replaneja; nunca entra antes da cabine chegar.
- Policial atrás e escada ascendente livre: ladrão mantém fuga, sem inversões gratuitas.

## 8. Helicóptero e conclusão da perseguição

Manter helicóptero na extremidade oposta à saída da última escada, calculada pelo layout da fase. Ao chegar à cobertura, ladrão corre ao ponto de resgate; helicóptero entra em cena ou desce até posição de embarque. Estados: `INACTIVE`, `APPROACH`, `READY`, `BOARDING`, `DEPARTING`, `ESCAPED`.

A implementação atual perde vida tanto ao acabar `heliT` quanto ao ladrão chegar próximo de `heliX`, inclusive antes de embarque. Remover a fuga automática por expiração enquanto o ladrão está longe. O resgate só é concluído após chegada física do ladrão, aeronave pronta e animação de embarque/decolagem. Proposta: aproximação 1,5 s, embarque 0,8 s e decolagem 0,8 s; captura possível até conclusão do embarque. Após esse instante, ladrão não capturável e sequência termina com perda única de vida. Relógio permanece ativo até captura ou embarque concluído; congelar durante decolagem de resolução. Se relógio acabar antes do embarque, falha por tempo, não dupla penalidade.

Mostrar alerta de cobertura e ícone no minimapa; rotor animado, sombra, movimento vertical, porta e feedback de resgate. Aumentar dificuldade por reduzir preparação até limite seguro, não por eliminar a necessidade de encontro físico.

## 9. Obstáculos: física, direção e superabilidade

### 9.1 Contrato comum

Cada obstáculo deve possuir ID, tipo, piso, posição, velocidade, direção, estado, dimensões de colisão e pose derivada da simulação. Renderização e colisão usam a mesma geometria, com pequena margem favorável ao jogador. Não usar largura fixa divergente do sprite. A lógica deve ser independente da taxa de frames; usar subpassos ou colisão varrida para não atravessar obstáculos rápidos.

### 9.2 Carrinhos

O problema atual decorre de direção aleatória, rebatimento perto do elevador e velocidade que cresce indefinidamente. Um policial de 180 u/s que alcança um carrinho correndo no mesmo sentido pode ficar sobre ele durante todo o salto. Substituir por fluxo de aproximação frontal no corredor do policial:

- Carrinhos patrulham segmentos delimitados pelo elevador e extremidades. Ao entrar em zona de ativação (proposta: 240 u), escolher direção de aproximação ao policial, caso ainda fora da zona de compromisso.
- Travar a direção ao chegar a 160 u do policial; não perseguir suas mudanças de direção durante o salto. Não virar instantaneamente perto dele, não acelerar para acompanhá-lo e não rebater sobre sua área de aterrissagem.
- Nas extremidades ou junto ao elevador, remover ou fazer retorno em zona de manobra fora do contato, sem atravessar a cabine. Carrinhos fora do campo de visão podem ser reciclados em posição segura. Se o jogador se aproximar por trás de um carrinho já comprometido, garantir possibilidade de ultrapassagem ou esperar a inversão segura; nunca criar bloqueio permanente.
- Usar velocidade inicial 75 u/s, com teto 135 u/s, independentemente do nível. Manter largura lógica inicial de 36–42 u e altura 25–30 u, sujeitas ao teste de salto.

### 9.3 Bola de praia

A fórmula atual `L-8-abs(sin(t*5))*10` não oferece altura suficiente para agachar. Implementar arco com altura configurável, fase inicial previsível, rotação e sombra no chão. Usar a posição efetiva para desenhar e colidir.

- Bola baixa: raio lógico sugerido 9 u, altura do centro acima do piso entre 9 e 16 u; salto é o desvio principal.
- Bola alta: centro entre 9 e 60 u, período inicial 1,35 s. Na passagem pelo jogador, o ponto inferior da bola deve ficar acima da hitbox agachada (22 u) e abaixo do topo em pé (44 u) durante uma janela útil. Ex.: centro a 40 u e raio 9 u → base a 31 u: agachado passa, em pé colide. Mostrar arco com antecedência; sincronizar fase de aproximação para garantir janela de agachamento, não apenas elevar aleatoriamente a bola.
- Aumentar proporção de bolas altas progressivamente; em estágios avançados alternar bolas baixas e altas distinguíveis por trajetória e animação. Não exigir salto que extrapole teto físico do piso.
- Decisão do dono (Task 5): a bola AVANÇA EM DIREÇÃO AO POLICIAL no mesmo piso, "como carrinho" — mesmo fluxo de aproximação da §9.2 (zona de ativação 240 u aponta ao policial; compromisso a 160 u trava a direção; policial afastou → reavalia). Variantes alta/baixa mantidas: bola alta → agachar passa; bola baixa → saltar é exigido. Arco (`pose.hc`), rebote nas extremidades e velocidade (70 u/s) inalterados.

### 9.4 Rádio e biplano

Rádio permanece imóvel, com altura inicial 25–30 u. Rádios em pares devem respeitar distâncias suficientes para dois saltos ou um salto comprovadamente possível. Biplano mantém voo horizontal, com base sugerida a 34 u acima do piso e topo a 48–52 u; jogador agachado a 22 u passa com folga, jogador em pé colide (fatal por padrão, `PLANE_FATAL`). Decisão do dono (Task 4): o biplano é uma AMEAÇA REAL — voa MAIS rápido que o policial (>180 u/s = `OFF_SPEED`; rampa 185→240 com clamp). Revisão do dono (2026-12-17, Task 6): o biplano **patrulha** — rota linear em todos os pisos, rebate nas extremidades do prédio (BX0+24/BX1−24) e retorna; NÃO persegue o policial (a perseguição da Task 4 fazia o avião "grudar" acima da cabeça dele e levantar sempre colidir). Velocidade >180 escalando com a dificuldade mantida; altitude confirmada correta (base 34: em pé colide/letal, agachado passa por baixo). Hitbox horizontal estreita (40 u ≤ sprite): agachar continua salvando (base 34 > 22 agachado) — a fuga do biplano é trocar de piso, pois correr não o adianta. Evitar trajetórias em que seja necessário saltar e agachar simultaneamente. Aviões e carrinhos em ondas devem ter intervalos legíveis. **v1.6.1:** aviso na tela "BIPLANO — AGACHE (↓)!" 1× por aproximação quando o biplano do mesmo piso entra a 240 u do policial em walk (rearma ao se afastar além de 320 u; limpado por tentativa). Pular não desvia do biplano — janela segura acima da faixa ≈ 0,17 s < janela de perigo ≈ 0,20 s (impossível em qualquer fase); só ↓ (ou trocar de piso) salva.

### 9.5 Calibração do salto

Com `JUMP_V=470`, `G=2000` e corrida a 180 u/s, salto ideal dura 0,47 s, atinge aproximadamente 55 u de altura e percorre 85 u horizontalmente. Para superar um obstáculo de 30 u, a janela vertical útil é aproximadamente 0,32 s; testar a largura combinada jogador+obstáculo contra a distância relativa percorrida nessa janela. Um carrinho vindo de frente a 75 u/s produz cerca de 82 u de deslocamento relativo útil; no mesmo sentido, apenas 34 u. Isso explica por que a direção é importante. Ajustar hitboxes ou física se necessário, sem depender de colisões artificialmente desligadas.

Validar cada onda com simulação de trajetórias possíveis, margem temporal e espaço de aterrissagem. Proibir spawn a menos de 140 u do jogador no mesmo piso, bem como sobre portas/escadas ou entre combinações incompatíveis. Propor antecedência mínima de 0,6 s e intervalo livre para aterrissagem de 0,25 s. Valores são hipóteses de tuning, não medidas do Atari.

## 10. Curva de dificuldade

A dificuldade aumenta após uma captura, nunca após uma morte. Tempo, penalidade e valor base dos itens permanecem constantes. O manual original confirma bolas mais altas e ondas de aviões/carrinhos, mas não fixa velocidades nem sequência exata por nível. A tabela seguinte é uma proposta para este shopping maior, inspirada na progressão discutida anteriormente.

| Fase | Obstáculos e novidades | Vel. carrinho (u/s) | Vel. avião (u/s) | Ladrão (u/s) |
|---:|---|---:|---:|---:|
| 1 | 2–4 bolas baixas; aprendizado de salto | — | — | 102 |
| 2 | Introduzir 1–2 rádios | — | — | 110 |
| 3 | Introduzir 2–3 carrinhos | 75 | — | 118 |
| 4 | Introduzir 1–2 biplanos | 75 | 185 | 126 |
| 5 | Introduzir bolas altas (25% das bolas) | 85 | 191 | 134 |
| 6 | Rádios em pares; 50% bolas altas | 90 | 197 | 142 |
| 7 | Ondas de carrinhos com espaçamento seguro | 100 | 203 | 150 |
| 8 | Ondas de biplanos; alternância de bolas | 105 | 209 | 155 |
| 9–12 | Mais combinações e rotas evasivas | 110–120 | 215–233 | 160 |
| 13–16 | Combinações variadas, ondas mais densas | 120–130 | 239–240 | 165 |
| 17+ | Dificuldade no teto, padrões alternados | ≤135 | ≤240 | ≤170 |

Decisão do dono (Task 4): a coluna avião foi elevada para ACIMA de `OFF_SPEED` (180 u/s) — o biplano é mais rápido que o policial (a fuga é trocar de piso). Revisão do dono (2026-12-17, Task 6): o biplano **patrulha** (rota linear, rebate nas extremidades do prédio e retorna), NÃO persegue o policial. Rampa `185+(L−4)×6` com clamp em 240 (teto a partir da fase 14); o valor de introdução (fase 4) é 185.

Quantidades são totais no mundo, distribuídas entre os quatro pisos; evitar concentrar tudo no mesmo corredor. Proposta de teto a partir da fase 17: 8 carrinhos, 6 bolas, 6 rádios, 4 aviões, sem obrigatoriedade de preencher todos. Aplicar limites locais (por exemplo, no máximo dois obstáculos simultâneos na zona de reação), aumentar densidade apenas se o validador de superabilidade aprovar. Não usar `level` diretamente em velocidades sem `clamp`.

A fase 1 do HTML atual já contém carrinhos. A tabela substitui deliberadamente essa introdução por aprendizagem gradual. Calibrar os primeiros níveis e níveis 8, 9, 16, 17 e 30 com partidas reais: todos devem ser vencíveis por jogador hábil sem depender de coleta aleatória; itens ajudam a recuperar erros, não são requisito oculto para completar o percurso.

## 11. Direção de arte — pixel art 16-bit procedural

### 11.1 Restrições

- Nenhum PNG, SVG externo, spritesheet importado, fonte externa, imagem de IA, CDN ou arquivo de áudio adicional. Tudo desenhado por código no próprio HTML: matrizes de pixels, polígonos Canvas, formas, paletas e buffers offscreen gerados em runtime.
- Referência estética: jogos de ação e plataforma de SNES/Mega Drive, com pixel art detalhada e legível, sem reproduzir sprites comerciais específicos.
- Manter visão lateral 2D e quatro andares visíveis. Não introduzir perspectiva 3D que confunda a física. Separar coordenadas de mundo da resolução visual. Proposta: buffer interno 960×720 (1,5× lógico), escala de apresentação preservando aspecto, `imageSmoothingEnabled=false`; comparar com 640×480 e escolher a alternativa visualmente mais limpa. Aumentar resolução não deve alterar velocidade, salto ou hitboxes.
- Paleta coerente: marinho, azul petróleo, cinzas metálicos, marfim, madeira quente e iluminação dourada; piso e lojas menos saturados que elementos interativos. Contraste consistente e sombras em 3–5 tons por material.

### 11.2 Shopping e cobertura

Criar identidade por andar: entrada/vestuário, eletrônicos, utilidades/brinquedos, joalheria/lojas premium (ordem sugerida). Usar vitrines com vidro e reflexos discretos, manequins ou produtos desenhados, letreiros, balcões, pilares, sancas, luminárias, piso com textura e perspectiva visual rasa, rodapés e lajes com espessura. Diferenciar áreas de passagem e fundos sem transformar decoração em obstáculo. Substituir parede verde uniforme e repetição excessiva de `drawFloorBG()` por módulos de vitrines variados e paleta por andar. Cobertura com céu, skyline, mureta, ventilação e marcação do heliporto. Reservar espaço vertical para helicóptero; manter leitura do HUD.

### 11.3 Elevador e escadas

Elevador: caixa vertical arquitetônica, portas metálicas de duas folhas, moldura, cabine interna com luz, piso, painel, indicação de andar e direção, animações reais de abertura/fechamento sincronizadas com estado. Representar cabine ausente por porta fechada em cada piso, não por passagem invisível. Personagens dentro devem ser desenhados atrás da moldura/porta.

Escadas: degraus com superfície estriada, laterais metálicas, corrimão em movimento, guarda-corpo e patamares. Desenhar a inclinação entre os mesmos endpoints usados pela física. Animar degraus com movimento contínuo e máscara da estrutura. Deixar patamar inferior e superior legíveis. Não alterar a alternância proposital de lado.

### 11.4 Personagens e objetos

| Elemento | Desenho e animação mínima |
|---|---|
| Policial | Silhueta humana estilizada lateral, boné, uniforme azul, distintivo, cinto, botas; idle ×6, corrida ×6, salto/subida/queda, agachado, impacto e captura. **Aprovado v1.5.0:** grid 22×44 (agachado 22×22), pixel art em cor livre (`OPAL`, 36 cores em rampas por material), quadril contínuo e rosto de perfil 3/4. **Atualizado v1.5.1:** sprites extraídos da referência anexada (`OPAL`, 33 cores), largura 20–33 px conforme a pose, altura 44 px em pé e 22 px agachado; vistas 4 direções, idle/andar/correr/agachar/interagir ×6 |
| Ladrão | Camisa listrada, máscara/boné e saco; espera, viagem, embarque; postura diferente do policial. **Atualizado v1.6.0:** sprites extraídos da referência anexada (`TPAL`, 32 cores), altura 44 px em pé e 22 px agachado, largura 20–39 px por pose; vistas 4 direções, idle/andar/correr/agachar/interagir ×6; `travel` de `walk[2]`, `board` de `interact[3]` |
| Carrinho | Cesto aramado, cabo, estrutura metálica, quatro rodas sugeridas, reflexo e rotação das rodas |
| Bola | Esfera com gomos coloridos, iluminação, rotação e sombra proporcional à altura |
| Rádio | Gabinete de madeira, mostrador, alto-falante e botões; contorno bem distinto |
| Biplano | Fuselagem, duas asas, cauda, hélice animada e contraste forte com fundo |
| Saco | Tecido, amarração, volume e brilho discreto de coleta |
| Joia | Facetas, reflexos, pequeno brilho animado; silhueta distinta do saco |
| Helicóptero | Cabine, vidro, fuselagem, rotor principal e de cauda, trem de pouso, porta e sombra; aproximação, embarque, decolagem |

Produzir sprites por funções ou matrizes de pixel mais detalhadas que as atuais de 16×16. Proposta: 24×32 a 32×48 pixels para personagens no buffer de arte, escalados para manter altura lógica de pé/agachado. Espelhar horizontalmente de acordo com direção real; não usar sempre `flip=false` como em `drawChar()`. Ancorar pés ao piso; garantir que o desenho agachado corresponda à hitbox e que a sombra não seja parte da colisão. Reutilizar `SPR`/`PAL` ou separar em módulos internos de dados e desenho.

### 11.5 HUD e efeitos

Exibir fase, pontuação, relógio numérico, barra temporal e vidas de reserva (distinguir policial ativo). Alerta de 10 s por mudança de cor e pulsação moderada. Feedback local `−9 s`, `+9 s`, `+50`, captura e vida extra, sem encobrir a ação. Tela inicial atualizada com instruções corretas e aparência 16-bit, sem referência a Atari Style como estilo atual. Animações e áudio congelados na pausa. Efeitos curtos, sem excesso de partículas ou flashes fortes.

### 11.6 Performance e camadas

Cachear fundos de piso, vitrine e módulos estáticos em canvas offscreen quando a fase mudar; desenhar apenas área visível, não recalcular dither em todos os pisos a cada frame. Ordem: cenário distante → paredes/vitrines → estrutura e portas → itens/obstáculos/personagens → elementos frontais → efeitos → HUD/minimapa. Objetivo: 60 FPS estáveis em navegador desktop, sem crescimento de memória após várias fases. Medir em vez de presumir desempenho.

## 12. Arquitetura e sequência de implementação

1. Centralizar `CONFIG`, `phaseProfile(level)`, relógio, pontuação e estado da tentativa. Implementar `applyTimeDelta`, `addScore`, `applyHit`, `resolveAttempt` com guardas de transição.
2. Construir topologia única de escadas e transformar minimapa; corrigir endpoints e movimentação vertical antes da IA.
3. Implementar máquina de estados do elevador, embarque e passageiros; corrigir prioridade de controles e pausa.
4. Implementar IA evasiva e rota do helicóptero; validar navegação em ambas as paridades de fase.
5. Unificar geometria/física de obstáculos, geração segura, itens e perfis de dificuldade. Ajustar velocidades mediante testes.
6. Redesenhar sprites, cenário, cabine, escadas, helicóptero, HUD e animações, sem alterar as regras testadas.
7. Atualizar instruções da tela inicial; executar regressão e playtests. Entregar HTML autocontido e relatório de alterações/testes.

Ordem de simulação recomendada: ler input, atualizar relógio e infraestrutura, movimentar personagens e obstáculos, resolver contatos, coleta e captura, resolver um único evento terminal e desenhar. Usar retorno imediato ou fila de eventos quando a tentativa terminar. Em empate no mesmo tick, proposta: falha fatal/tempo zerado prevalece sobre bônus e captura; captura prevalece sobre embarque ainda não concluído. Documentar a ordem no código e manter testes determinísticos. `startLevel()` deve limpar estados transitórios, passageiros, colisões, itens, partículas, flags de resgate e temporizadores; não reiniciar pontuação ou vidas. `resetGame()` reinicia tudo. Expor em `window.KK` apenas snapshots/estado de depuração e, opcionalmente, testes com seed e relógio controlado.

## 13. Critérios de aceite e testes de regressão

| ID | Teste | Resultado esperado |
|---|---|---|
| T01 | Colidir com carrinho com 30 s e 4 vidas | 21 s, 4 vidas, mesma posição/fase, sem reset |
| T02 | Permanecer sobre rádio por 2 s | Só uma penalidade até separar e voltar a tocar |
| T03 | Colidir com 8 s restantes | 0 s, uma vida perdida, tentativa reiniciada com 60 s |
| T04 | Tocar biplano em pé / agachado; patrulha do biplano | Em pé perde vida se modo letal; agachado passa; modo não letal desconta 9 s; avião patrulha (rota linear, rebate nas extremidades; >180 u/s) |
| T05 | Coletar saco e joia a 20 s | +18 s e +100 pontos, descontada apenas passagem natural do tempo |
| T06 | Coletar item com 57 s | 60 s, +50 pontos, sem ultrapassar teto |
| T07 | Capturas com 23 s nas fases 8, 9, 16, 17 | 2.300, 4.600, 4.600, 6.900 pontos respectivamente |
| T08 | Cruzar limiar de 10.000 com reserva disponível | +1 vida, máximo 4; sem prêmio repetido |
| T09 | Morrer na fase 6 | Reinicia fase 6 e layout correspondente; preserva score |
| T10 | Fases ímpar/par; subir e descer cada conexão | Escadas do cenário, mapa e física idênticas, sem teleporte |
| T11 | ↑ na porta sem cabine; ↓ em trânsito | Não embarca / não desembarca |
| T12 | Ciclo completo do elevador | Paradas e portas nos quatro pisos; nenhuma visita ao telhado |
| T13 | Policial à frente do ladrão, sem saída por escada no lado oposto | Inversão e elevador autorizado se acessível e seguro |
| T14 | Policial não bloqueia rota | Ladrão prioriza escadas; elevador não autorizado |
| T15 | Ladrão chega ao telhado longe do helicóptero | Não perde vida simplesmente por chegar ou por timeout do helicóptero |
| T16 | Capturar antes de concluir embarque | Pontua, avança fase, nenhuma perda de vida |
| T17 | Embarque concluído | Exatamente uma perda de vida, sem captura posterior |
| T18 | Carrinho aproxima-se em ambos os sentidos | Salto possível; sem reversão injusta junto ao personagem |
| T19 | Bola alta versus baixa; bola avança ao policial | Alta permite agachar em janela útil; baixa exige salto; bola reverte e fecha a distância como carrinho |
| T20 | Fase 30 | Velocidades limitadas (avião >180, teto 240), ondas superáveis, tempo inicial fixo |
| T21 | Pausar durante elevador, salto e resgate | Nenhuma mudança de tempo, física, cabine ou animação de jogo |
| T22 | Captura/perda de vida no mesmo frame de outra transição | Um único desfecho; nova tentativa não é processada no frame antigo |
| T23 | Abrir HTML offline e redimensionar | Sem requisições externas, sem distorção, arte pixelada legível |
| T24 | Jogar vários níveis e reiniciar | Controles, áudio, mapa e HUD estáveis; sem acúmulo indevido de entidades |

### Definição de pronto

Todos os testes funcionais T01–T24 aprovados, revisão visual das duas paridades de escadas, validação dos primeiros níveis e dos tetos de dificuldade, nenhum erro no console, nenhuma dependência externa. Documentar parâmetros que precisaram de tuning e registrar comparações visuais antes/depois. A implementação não deve ser considerada concluída apenas por atualizar sprites ou por passar em testes de código sem jogar.

## 14. Referências e decisões pendentes de validação

- `kk.html` fornecido pelo solicitante, inspecionado estaticamente; não executado nesta elaboração do SPEC.
- Manual Activision (1983), transcrição AtariAge: https://www.atariage.com/2600/manuals_old/keystone_kapers.html — pontuação, vidas, penalidades, embarque no elevador, alerta temporal e progressão de obstáculos.
- Descrição histórica MobyGames: https://www.mobygames.com/game/9475/keystone-kapers/ — duração de 50 s e paradas do elevador.

Regras de referência original: 50 s, −9 s em obstáculos comuns, biplano letal, pontuação por tempo e faixa, coleta de 50 pontos, quatro vidas totais iniciais, elevador autônomo. Adaptações explícitas desta versão: quarto piso, joias com recuperação temporal, sacos com recuperação temporal, escadas alternantes, elevador condicional para ladrão, helicóptero e arte 16-bit procedural. Decisões propostas para validar: biplano letal por padrão/configurável, teto de 50 s com bônus, cobertura sem retorno, orçamento de itens, velocidades, intervalos, dimensões, percepção da IA, regras de desempate e resolução de arte. Não tratar esses parâmetros de tuning como dados medidos do jogo original; validar por teste de jogabilidade.

## 15. Registro de recordes (v1.7.0 — roadmap §8)

No **fim do jogo**, a pontuação da partida é registrada numa tabela **top-15 permanente**:

- **Classificação (D1):** se o score entra no **top 15** (tabela não cheia, ou score **estritamente
  maior** que o 15º lugar), abre o overlay de registro de nome; senão, segue direto para a tela de
  game over com a tabela. `endGame` captura score/fase **antes** do reset.
- **Nome (D2/D3):** **10 caracteres**, charset estrito `A-Z 0-9 _ - @`, auto-uppercase; acentos são
  **descartados** (não normalizados — "JOÃO" → "JOO"). **GRAVAR desabilitado** com 0 caracteres
  válidos; PULAR/Esc fecha sem gravar (a tabela é mostrada de qualquer forma).
- **Tabela:** posição, nome, fase e pontuação; entrada nova destacada. Exibida apenas na tela de game
  over (D5 — iteração futura pode adicionar tela estilo attract alternando entre a inicial e a
  anterior ao início).
- **Storage permanente:** chave `kk-hs` **sem versão do jogo**; valor `{v:1,list:[{n,f,s}]}` (máx. 15,
  score descendente, empate mantém o registro anterior primeiro — sort estável). JSON corrompido ou
  entrada inválida → tabela vazia sem crash (mesmo padrão all-or-nothing de `loadCalo`). A tabela não
  é resetada nem reescrita entre versões do jogo.
- **Controles (D4):** teclado virtual na tela (linha numérica, QWERTY e `_ - @ ⌫ PULAR GRAVAR`) —
  gamepad navega o cursor com D-pad/analógico (segurado = auto-repetição), **A** seleciona, **B** = `⌫`
  (baseline btn 1), **Start** = PULAR; mouse/toque por clique; teclado físico (caracteres são apêndices,
  Backspace = `⌫`, Enter = GRAVAR, Esc = PULAR). Com o overlay aberto, controles do jogo não vazam
  (R/Enter/Esc/C/P e Start/A suspensos; simulação congelada).
- **Escopo:** recurso puramente meta — física, hitboxes e regras de jogo inalteradas.
- **Testes:** THS1–THS7 (storage, sanitização, fluxo de game over, teclado virtual, gamepad, vazamento,
  bordas de ação seguradas na abertura do overlay).
