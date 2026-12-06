# Sombras e design visual (frente 5)
Status: concluído

## Propósito e veredito (vale a pena? o quê, sim; o quê, não)

Serve para duas coisas, nesta ordem: **ler o jogo** (onde está o carro, o chão, a zebra, o
ponto de freada) e dar uma cara coerente às pistas que vierem. Beleza vem depois disso.

**Vale, mas só a parte barata** (estimativa: uma sessão de implementação).

| O quê | Veredito |
|---|---|
| Estilo **low-poly estilizado**, cor chapada, luz do sol quente ou fria | **adotar** (é o que a V4 já é) |
| Sombra falsa melhorada (carro em duas camadas, árvores, passarela) | **sim**: +5 chamadas, custo que a medição não separa do ruído |
| Escurecimento pintado no encontro muro/chão (oclusão "assada") | sim, pequeno (não prototipado) |
| Opção para reduzir o tremor da câmera | sim, pequeno |
| Shadow map (sombra real) | **não agora**: +1,1 a +2,1 ms e quase o dobro de chamadas |
| Cascatas (CSM) | não |
| Tone mapping (ACES, AgX, Neutral) | não: nos prints piorou a paleta |
| Bloom, motion blur, SSAO/GTAO, profundidade de campo | não |
| Materiais PBR, mapa de ambiente na pista | não |

O ganho visual da sombra falsa é **modesto**. Não vai transformar o jogo. O shadow map fica
mais bonito no carro (principalmente no Autódromo), mas não cabe na folga de hoje.

## O que já temos (arquivo:linha)

Linhas conferidas em 05/12 no commit `a2cee5a`, em `web-garagem/src/game/autodash/v4/`.

- **Sombra do carro:** `modelo.ts:52` `sombra()`, um plano com degradê radial (64×64,
  alfa 0,55), centrado no carro; entra em `modelo.ts:127`. Não segue o sol. Fica quase toda
  escondida sob o próprio carro. A linha de corrida (`render3d.ts:381`, +0,035 m) é desenhada
  acima dela (+0,025 m).
- **Nada mais tem sombra:** árvores (`render3d.ts:419`), muros, passarela, arquibancada, rivais
  só com a mesma mancha.
- **Luz:** hemisfério + ambiente + um sol direcional (`render3d.ts:287-289`), números em
  `cenario.ts:30-41` (`AMBIENTES`). Névoa linear e céu em degradê (`cenario.ts:66`).
- **Materiais:** Lambert em quase tudo; Phong na pintura e no vidro (`modelo.ts:73-76`).
- **Renderizador:** `render3d.ts:283-284`, antialias, densidade até 1,5. Sem tone mapping, sem
  shadow map, sem pós.
- **Passes por quadro:** cena (`render3d.ts:729`) mais a cena de novo no retrovisor
  (`render3d.ts:747`).
- **Resolução adaptativa:** `jogo.ts:565-569`.
- **Sensação de velocidade, já pronta:** tremor, campo de visão que abre, fumaça, marcas de pneu
  (`render3d.ts`, `EMOCAO`).

## Estudo (com fontes: link de cada referência externa)

### Como medi

`anexos/05-medir-visual.mjs` abre um Edge sem janela, importa o renderizador da V4 servido pelo
Vite e altera só a cena em memória. Nenhum código do jogo mudou. Resultados brutos em
`anexos/05-medidas.json`.

GPU: AMD Radeon integrada (id 0x1681), D3D11. Quadro = `desenhar` + `readPixels` (espera a GPU),
3 rodadas de 240 quadros, vale a menor mediana. Sem HUD e sem física. Outras sessões usavam a
máquina: trate diferenças abaixo de ~0,5 ms como ruído (houve um caso de +1,1 ms só com tom no
Autódromo a 720p que não se repetiu na tela grande).

Mediana em ms (p95 entre parênteses):

| Variante | Serra 1280×720 | Autódromo 1280×720 | Serra 2880×1620 | Autódromo 2880×1620 | Chamadas (Serra) |
|---|---|---|---|---|---|
| atual | 4,8 (5,9) | 2,8 (4,3) | 8,2 (9,3) | 6,8 (8,0) | 186 |
| falsa melhorada | 4,8 (6,1) | 2,9 (4,6) | 8,0 (9,2) | 6,7 (7,4) | 191 |
| falsa + tom Neutral | 4,5 (5,8) | 3,9 (5,0) | 8,4 (9,5) | 7,1 (8,3) | 191 |
| shadow map 1024, ±30 m | 5,9 (7,0) | 4,8 (5,7) | 9,4 (10,5) | 7,9 (8,7) | 335 |
| shadow map 2048, ±40 m | 6,1 (7,4) | 4,9 (6,0) | 9,7 (11,0) | 8,3 (9,4) | 335 |
| shadow map 4096, ±80 m | 7,0 (8,6) | 5,5 (6,9) | 10,2 (11,6) | 8,6 (10,3) | 337 |

Triângulos na Serra: 451 mil hoje, 453 mil com a falsa, 827 mil com shadow map.

### Antes e depois

| Cena | Hoje | Falsa melhorada | Shadow map |
|---|---|---|---|
| Serra, câmera atrás | [print](anexos/05-serra-atras-atual.png) | [print](anexos/05-serra-atras-falsa.png) | [print](anexos/05-serra-atras-mapa.png) |
| Serra, capô | [print](anexos/05-serra-capo-atual.png) | [print](anexos/05-serra-capo-falsa.png) | [print](anexos/05-serra-capo-mapa.png) |
| Autódromo, atrás | [print](anexos/05-teste-atras-atual.png) | [print](anexos/05-teste-atras-falsa.png) | [print](anexos/05-teste-atras-mapa.png) |

O que se vê:
- **Autódromo:** o shadow map desenha a silhueta do carro no asfalto; é o melhor "depois". A
  falsa assenta o carro no chão, com diferença discreta.
- **Serra:** o sol é baixo e as árvores ficam longe da pista. Nos três pontos fotografados, o
  shadow map quase não põe sombra de cenário sobre o asfalto; o que muda é o carro.
- **Árvores:** as manchas da falsa aparecem no pé das árvores. São planos deitados: em terreno
  inclinado precisam acompanhar a normal, senão cortam o chão ou flutuam (não resolvido no
  protótipo).
- A mancha projetada do protótipo é um retângulo borrado. Uma textura com a silhueta do carro
  deve chegar mais perto do shadow map (não testado).

### Sombra real: shadow map e cascata

- O shadow map redesenha quem projeta sombra do ponto de vista do sol. Hoje isso aconteceria
  **duas vezes por quadro**, porque o retrovisor também chama `render` e
  `shadowMap.autoUpdate` vem ligado (`node_modules/three/src/renderers/webgl/WebGLShadowMap.js:86-95`).
  Com `autoUpdate = false` e um `needsUpdate` por quadro, o custo extra cairia para perto da
  metade (**estimativa, não medido**).
- O carro é feito de muitas malhas soltas, então cada um pesa várias chamadas a mais na passada
  de sombra. Juntar malhas por material (já pedido pela frente 2) barateia isso.
- Uma caixa de sombra que anda com o carro treme nas bordas. O conserto é mover a projeção em
  passos de um texel
  ([Microsoft, técnicas de shadow map](https://learn.microsoft.com/en-us/windows/win32/dxtecharts/common-techniques-to-improve-shadow-depth-maps)).
  O protótipo não faz isso.
- No Three 0.187, `PCFSoftShadowMap` foi removido (o próprio código avisa e usa `PCFShadowMap`).
- **Cascatas:** o addon [CSM](https://threejs.org/docs/pages/CSM.html) usa 3 mapas de 2048 por
  padrão e exige `setupMaterial` em cada material. É para sombra nítida perto **e** longe. Aqui
  o longe é névoa e morro chapado: não paga.

### Luz do sol por ambiente

Contas sobre os números de `AMBIENTES`, em chão plano e ignorando a cor das luzes:

| | Elevação do sol | Sol no chão | Preenchimento (hemisfério + ambiente) | Parte do sol |
|---|---|---|---|---|
| dia | ~54° | 1,6 × 0,81 = 1,30 | 1,95 | ~40% |
| serra | ~19° | 2,1 × 0,33 = 0,68 | 1,53 | ~31% |

Consequências:
- Sombra real só tira a parte do sol. Mesmo com shadow map, a sombra no chão é fraca. A falsa
  deve usar força parecida: escura no contato, fraca na parte projetada.
- Na Serra o sol baixo daria sombras compridas (altura × ~2,9). É o que justifica a sombra
  falsa seguir `amb.sol.pos`: toda hora nova do dia ganha a direção certa de graça.
- Se um dia quiser mais volume, o primeiro teste é **baixar o preenchimento e subir o sol**
  (são números, custo zero), olhando se zebra e muro continuam legíveis.

### Oclusão ambiente

- SSAO e GTAO (há `GTAOPass` nos addons) são passes de tela inteira sobre profundidade e
  normais, e o efeito aparece em frestas que este cenário quase não tem. **Não.**
- O equivalente barato é pintar: cor por vértice mais escura no pé do muro, mancha de contato
  sob carro, árvore, pneus e arquibancada.

### Tone mapping

Prints na Serra, exposição 1, sem reajustar luzes:
[ACES](anexos/05-serra-tom-ACESFilmic.png), [AgX](anexos/05-serra-tom-AgX.png),
[Neutral](anexos/05-serra-tom-Neutral.png), comparar com
[o de hoje](anexos/05-serra-atras-atual.png).

- ACES: escurece e fecha o contraste; árvores e peças pretas do carro viram massa.
- AgX: lava as cores; o vermelho do carro vira salmão.
- Neutral: escurece e satura os verdes; também perde detalhe no escuro.

As cores e as luzes foram escolhidas sem tone mapping, e a cena não tem alto alcance (nenhum
brilho acima do branco para comprimir). O anúncio do
[Khronos PBR Neutral](https://gamedev.net/news/khronos-pbr-neutral-tone-mapper-released-for-true-to-life-color-rendering-of-3d-objects-r2733)
indica os filmicos (ACES, AgX) para cenas de HDR forte, o que não é o caso. **Fica sem tone
mapping.** Reabrir só se entrar emissivo acima de 1 com bloom, e então reajustando tudo junto.

### Pós-processamento

Um passe de tela inteira medido sozinho (inclui a espera da GPU):

| Resolução | 1 amostra | 8 amostras | 16 amostras |
|---|---|---|---|
| 1280×720 | 0,4 ms | 0,5 ms | 0,7 ms |
| 1920×1080 | 0,5 ms | 0,7 ms | 1,2 ms |
| 2880×1620 | 0,7 ms | 1,2 ms | 2,1 ms |

- **Bloom:** precisa desenhar num alvo, desfocar em vários níveis e compor. **Estimativa** de 2 a
  4 ms na tela grande (não medido; não importei o `UnrealBloomPass` para não mexer no pré-pacote
  do Vite das outras sessões). Para lanterna e neon, um plano ou sprite aditivo resolve.
- **Motion blur:** borra justamente a referência de freada. Não fazer. A diretriz
  [Xbox XAG 117](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/117)
  pede para evitar ou deixar desligar motion blur e tremor de câmera. A V4 já tem tremor; não
  achei opção para reduzi-lo.
- **Vinheta:** se o dono quiser, é um degradê em CSS entre o canvas 3D e o do HUD, sem passe de
  GPU do jogo. Ganho pequeno; fora do prompt.

### Estilo: low-poly estilizado, não "semi-real"

"Semi-real" pede textura de verdade, PBR, mapa de ambiente, sombra boa e pós. Nada disso existe
aqui, é caro de produzir sem artista e, feito pela metade, parece pior que o estilizado. A V4 já
é geometria simples e cor chapada. [art of rally](https://gamingbolt.com/art-of-rally-interview-art-style-development-and-more)
é a referência: low-poly com cor e vegetação estilizadas (a frente 1 cita o mesmo jogo).

Regras do estilo, para pista e carro novos:
1. Cor chapada; textura só gerada em canvas, e só onde dá sensação de velocidade (asfalto, grama,
   brita).
2. Um sol, um hemisfério, um ambiente. Nenhuma luz pontual.
3. Profundidade por névoa e camadas de morro, não por detalhe.
4. Sombra é desenho: contato escuro e curto, projeção fraca na direção do sol.
5. Brilha quem informa: lanterna de freio, largada, linha de corrida, neon em pista noturna.
6. O que se usa para pilotar tem o maior contraste da tela: borda do asfalto, zebra, placas de
   150/100/50, carros.

## O que é ruim, caro ou desnecessário

**Bonito em print e ruim jogando** (julgamento meu, apoiado na XAG 117 no que toca a movimento):
motion blur, profundidade de campo, bloom forte (some a lanterna de freio no brilho), tom com
preto fechado (some zebra e carro escuro), reflexo no asfalto sem chuva, granulado, aberração
cromática, vinheta forte (come a visão da tangência), sombra dura e escura atravessando o
asfalto (confunde com mancha ou buraco).

**Caro para o ganho:** shadow map hoje. Na Serra são 4,8 ms só de desenho e o monitor de 144 Hz do
dono pede 6,9 ms no total (`PROTOTIPO-V4.md`); com mapa vai a ~6,1 ms antes de HUD e física.

**Problemas visuais de hoje, achados nos prints:**
- Na Serra, a cabine e a asa pretas viram um bloco só, sem forma (frente 2).
- A mancha do carro quase não aparece e fica sob a linha de corrida.

**Risco:** a resolução adaptativa (`jogo.ts:565-569`) decide pelo tempo medido em volta de
`desenhar` na CPU; custo que só pesa na GPU pode não baixar a escala. Para a frente 4 conferir.

## Fronteiras com as outras frentes

- **4 (otimização):** `04-otimizacao.md` ainda não existia e o `COORDENACAO.md` (1º passe) dá a
  ela o orçamento de quadro. **Proposta desta frente:** até +10 chamadas, até +0,3 ms de mediana
  e nenhum passe de tela inteira novo. Cabe no teto que a frente 1 propôs (250 chamadas, 7 ms);
  o shadow map medido (335 chamadas) estoura. Se a 4 der outro número, vale o dela. Se a 4
  baixar muito o número de chamadas, o shadow map pode ser reaberto como opção "alta",
  desligada por padrão.
- **1 (cenários):** luz, sombra e tom são desta frente; os números ficam em `Ambiente`. Hora do
  dia é só número, e a sombra falsa segue `sol.pos`. Noite ("Rua do Porto"): sem luz pontual
  (concorda com a medição da 1), sem tone mapping, emissivo ou `MeshBasicMaterial` para janela e
  letreiro, halo aditivo no lugar de bloom, sombra projetada quase zerada e contato mantido.
  Chuva: nada a acrescentar à decisão da 1. Os dois estudos mexem em `cenario.ts` e
  `render3d.ts`: **uma implementação de cada vez**.
- **2 (customização):** concordo em manter `MeshPhongMaterial`, sem `MeshPhysicalMaterial` nem
  mapa de ambiente na pista. Fosco e brilhante saem de `specular`/`shininess`. Sem tone mapping,
  a cor escolhida no menu é a cor na pista. Neon por baixo só em pista noturna, como plano
  aditivo. Pedido: clarear um pouco vidro e peças escuras ou dar um filete de contorno, para o
  carro ler na Serra. Peça nova não projeta sombra própria.
- **9 (batida):** faísca como pontos aditivos, igual à fumaça; marca no muro como a de pneu. Sem
  luz dinâmica.
- **7 (veículos):** o tamanho das manchas tem de sair de `def.comprimento` e `def.largura`;
  carroceria muito diferente pede outra textura de silhueta.

## Recomendação (em ordem, menor passo útil primeiro)

1. **Sombra do carro em duas camadas** (contato + projetada pelo sol), acima da linha de corrida,
   também nos rivais. É o passo que mais aparece.
2. **Sombra de árvore** num único `InstancedMesh`, deitada conforme o terreno; uma faixa sob a
   passarela.
3. **Pé do muro escurecido** por cor de vértice; mancha sob pilhas de pneus.
4. **Opção de tremor** (normal, reduzido, desligado), salva no navegador.
5. Depois, se o dono achar chapado: um teste só de números (sol mais forte, preenchimento menor).
6. Não agora: shadow map, CSM, tone mapping, qualquer pós.

Parar no passo 1 e mostrar ao dono. Se ele não notar diferença jogando, os passos 2 e 3 podem
não valer.

## Prompt para a sessão de implementação (pronto para colar; com critérios de "feito")

```
Implemente sombra falsa melhorada no AutoDash V4 (Autohub, web-garagem/src/game/autodash/v4).
Leia antes docs/specs/autodash/estudos-v5/05-sombras-visual.md (e o 04, se existir: o orçamento
dele vale sobre o daqui). Confira que nenhuma outra sessão está mexendo em render3d.ts,
modelo.ts ou cenario.ts. O protótipo de referência é a variante "falsa" em
estudos-v5/anexos/05-medir-visual.mjs (é rascunho: não copie sem revisar).

Antes de mudar: copie anexos/05-medir-visual.mjs, 05-medidas.json e os prints para uma pasta
temporária e rode lá uma medição da situação atual (o script sobrescreve os arquivos ao lado dele).

Faça em ordem, e pare depois do passo 1 para o dono olhar:
1. modelo.ts sombra(): duas camadas geradas em canvas. Contato: do tamanho do carro, cantos
   arredondados, escura. Projetada: silhueta, mais fraca, deslocada e esticada para longe do sol,
   calculada de Ambiente.sol.pos e do rumo do carro, com comprimento limitado. Acima da linha de
   corrida (y > 0,035 ou polygonOffset). Vale para o jogador e os rivais; o fantasma não tem.
   A conta de direção e comprimento é uma função pura com teste.
2. Árvores: um InstancedMesh de manchas, inclinadas pela normal de terreno.altura; faixa de
   sombra sob a passarela.
3. Pé do muro mais escuro por cor de vértice; mancha sob as pilhas de pneus.
4. Tremor da câmera: normal / reduzido / desligado, com tecla livre, aviso no HUD e localStorage.

Não fazer: shadowMap, CSM, tone mapping, EffectComposer, luz nova, material PBR, dependência
nova. Não mexer na física.

Feito quando:
- renderer.shadowMap.enabled continua false e toneMapping continua NoToneMapping.
- Serra, mesmo método do script, linha "atual", comparada com a medição feita antes de mudar:
  no máximo +10 chamadas e +0,3 ms de mediana em 1280x720 e em 2880x1620 (rode 2 vezes; ruído
  de ~0,5 ms pede repetir, não afrouxar).
- Prints antes e depois nas mesmas três cenas do estudo, em anexos novos.
- A sombra aponta para longe do sol nas duas pistas (teste da função pura, com 4 rumos).
- Nenhuma mancha flutua nem corta o chão numa volta completa da Serra, nas câmeras atrás e capô.
- A linha de corrida, as zebras e as placas continuam legíveis.
- npm test, npm run build e npm run lint passam.
- PROTOTIPO-V4.md ganha um parágrafo com o que mudou e a tecla nova.
Entregue os prints e os números; quem aprova a diversão é o dono.
```

## Registro (data, hora, o que mudou neste arquivo; uma linha por entrada)

- 05/12 · arquivo criado; leitura do código da V4.
- 05/12 · ~00:46 · prints e medições gravados em `anexos/05-*`.
- 05/12 · retomado após o limite de uso; estudo completo escrito com as medições já feitas (sem medir de novo); Status concluído.
- 06/12 · passos 2 e 3 implementados (`a4536d9`): manchas de árvore, pneus e passarela numa `InstancedMesh`, pé do muro por cor de vértice e faixa no chão. Medidas e prints em `anexos/CEN-*`.
