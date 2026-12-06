# Otimização: leveza e agilidade (frente 4)
Status: concluído

## Propósito e veredito (vale a pena? o quê, sim; o quê, não)

Serve para o jogo continuar liso quando entrarem mais cenário, carros, sombra e online,
e para rodar fora do PC do dono.

**Vale, mas é pouco trabalho.** Na máquina medida o jogo está folgado (130 fps no laço
real, p95 de 8,2 ms). Com a CPU 4× mais lenta (substituto grosseiro de notebook fraco ou
celular médio) a Serra cai para **43 fps**, e com 6× para **24 fps**. O gargalo é o
processador mandando o desenho (muitas chamadas), não a placa de vídeo nem a física.

- **Sim:** desenhar o retrovisor menos vezes, juntar as malhas dos carros, consertar a escala
  automática, parar de recalcular a linha dos rivais a cada recomeço, fechar o vazamento
  de textura e cortar o lixo por quadro. Cabe em uma sessão (estimativa).
- **Não:** física em Worker, desenho em OffscreenCanvas, WebGPU, LOD, compressão de
  textura, trocar o Three. Nenhum ataca o que foi medido.
- **Não medido:** celular de verdade e PC fraco de verdade. Nada aqui prova que roda neles.

## O que já temos (arquivo:linha)

Linhas conferidas em `a2cee5a` (05/12); outra sessão mexia em `pista.ts` durante o estudo.

| O quê | Onde (`web-garagem/src/game/autodash/v4/`) |
|---|---|
| Física em passo fixo de 240 Hz, no máximo 0,25 s por quadro | `jogo.ts:103`, `jogo.ts:546-551` |
| Escala de resolução automática (`custo` → `cena.escala`) | `jogo.ts:565-571`, `render3d.ts` `tamanho()` |
| `dpr` limitado a 1,5 (3D) e 2 (HUD) | `render3d.ts` `tamanho()`, `jogo.ts:195` |
| Modo F: fps e ms por quadro | `jogo.ts:523` |
| Árvores, pneus, pedras e nuvens instanciados | `render3d.ts` `arvores()`, `cenario.ts:103,229,343` |
| Geometria estática juntada (`mergeGeometries`) | `cenario.ts:148,253,407`, `render3d.ts` `portico()` |
| Texturas geradas em canvas (sem arquivo), até 512² | `render3d.ts` `textura()` |
| Rota própria com `lazy()` (Three só carrega na V4) | `web-garagem/src/App.tsx:33` |
| Som: sintetizador em AudioWorklet (fora do fio principal), banco baixado só do motor usado | `../audio.ts:258,444-476` |
| Orçamento antigo: 50 mil triângulos, 150 chamadas, sem sombra dinâmica | `docs/adr/0016-…md`, opção B |

## Estudo (com fontes: link de cada referência externa)

### Máquina, data e método

05/12/2026, entre 00h40 e 02h30. Ryzen 5 7535HS, **GPU Radeon integrada** (a que o
navegador usou; a máquina também tem uma RX 6550M), 23 GB, Windows 11. **Outras nove
sessões usavam o PC ao mesmo tempo**: trate diferenças de menos de ~20% como ruído.

Scripts e dados brutos em `anexos/`: `04-medir.mjs` → `04-medidas.json` (carga, quadros,
áudio), `04-perfil.mjs` → `04-medidas-perfil.json` (perfil de CPU e de memória),
`04-ab.mjs` → `04-medidas-ab.json` (A/B; o A/B que está dentro de `04-medidas-perfil.json`
foi descartado, porque os casos rodaram em sequência e o aquecimento contaminou). Edge sem janela, mais o navegador embutido
(`globalThis.__v4`). "CPU 4×" é o freio do próprio navegador: relativo a este PC, não
imita arquitetura, GPU nem calor de celular
([Chrome DevTools](https://developer.chrome.com/docs/devtools/performance/reference)).

### 1. Pacote e carga

`vite build`:

| Pedaço | minificado | gzip | brotli |
|---|---|---|---|
| `AutoDashV4Page` (Three + jogo) | 689 kB | 185 kB | **152 kB** |
| `audio` (carregado junto) | 27 kB | 8,7 kB | 7,9 kB |
| principal do site | 270 kB | 85 kB | 74 kB |
| worklet do motor (no primeiro som) | 22 kB | 7,9 kB | 7,2 kB |

O protótipo anotou 114 kB no começo (`PROTOTIPO-V4.md`): cresceu 38 kB. A página inteira
transfere **263 KB** até o primeiro quadro. No primeiro som descem mais ~370 KB do motor
padrão (`sim-v8-f136.mp3` 307 + `.json` 29 + `partida.mp3` 31). A pasta `autodash/som`
tem 7,3 MB, mas não desce toda.

Primeiro desenho 3D (build de produção servido em `localhost` com brotli):

| CPU | Rede | Primeiro desenho | Tarefas longas |
|---|---|---|---|
| 1× | sem limite (navegador frio) | 3,4 s | 305, 681, 306 ms |
| 1× | 10 Mbps, 40 ms | 2,3 s | 257, 165 ms |
| 4× | 10 Mbps, 40 ms | 3,5 s | 1285, 399, 119 ms |
| 4× | 1,6 Mbps, 150 ms | 4,7 s | 1263, 354, 94 ms |

Uma rodada cada; a primeira inclui o navegador e o cache de shader frios. O que pesa é
CPU (montar a cena), não download. Trocar de pista ou de acerto: 300 ms (Autódromo) e
470 ms (Serra), mais ~220 ms do primeiro quadro. Recomeçar (Enter) trava **~120 ms**:
`novosRivais` leva 98 ms porque recalcula `linhaDeCorrida` toda vez (`rivais.ts:39`).

### 2. Quadros no laço real (piloto automático, 3 rivais, retrovisor ligado)

| GPU | Pista | Tela | CPU | fps | p95 | `custo` | `escala` final |
|---|---|---|---|---|---|---|---|
| Radeon | Serra | 1280×720 | 1× | 130 | 8,2 ms | 3,2 ms | 1,0 |
| Radeon | Serra | 1920×1080 | 1× | 131 | 8,2 ms | 3,9 ms | 1,0 |
| Radeon | Serra | 1280×720 | 4× | **43** | 30 ms | 20 ms | 0,5 |
| Radeon | Serra | 1280×720 | 6× | **24** | 47 ms | 33 ms | 0,5 |
| Radeon | Serra | celular 844×390 @3 | 4× | 41 | 31 ms | 21 ms | 0,5 |
| Radeon | Autódromo | 1280×720 | 4× | 52 | 24 ms | 14 ms | 0,5 |
| software (SwiftShader) | Serra | 1280×720 | 1× | **3** | 459 ms | 177 ms | 1,0 |

O "celular" aqui é só o tamanho de tela com a GPU deste PC. A linha de software mostra
o que acontece sem aceleração de vídeo: injogável (o jogo ainda roda em câmera lenta).

### 3. Onde vai o quadro

Quadro forçado, esperando a GPU (`readPixels`), Serra, 1280×720, CPU 1×: mediana 5,6 ms,
p95 8,2. CPU do desenho 1,2 ms, HUD 0,3, 4 passos de física 0,1.

**Chamadas de desenho** (somando as passadas; os "~1,1 ms e 52 chamadas" do
`PROTOTIPO-V4.md` são de antes dos rivais e do retrovisor, e o `renderer.info` zera a
cada `render`, então provavelmente não somava tudo):

| Situação (Serra) | Chamadas | Triângulos |
|---|---|---|
| como está: 3 rivais + retrovisor, câmera de trás | 165 (pico 212) | 339 mil |
| câmera de dentro | 190 | 340 mil |
| sem rivais | 131 | 336 mil |
| sem retrovisor | 102 | 171 mil |
| sem rivais e sem retrovisor | 72 | 170 mil |
| Autódromo, como está | 182 (pico 221) | 177 mil |

- O **retrovisor** desenha a cena inteira de novo: dobra os triângulos e soma ~60 chamadas.
- Cada **carro** são 30 malhas + o nome. Juntar só o que tem o mesmo pai e o mesmo
  material baixa para 20–21 (contado na cena); para chegar a ~10 (estimativa) é preciso
  cor por vértice num material só.
- Rival fora do campo de visão não é desenhado: na média os três somam só ~33 chamadas;
  com o pelotão junto (largada) o pico sobe.
- Há 39–50 programas de shader, 150–172 geometrias, 40–65 texturas.

**CPU com freio 4×** (perfil, tempo próprio): o topo é quase todo do Three mandando
desenho: `uniformMatrix4fv` 16%, `projectObject` 6%, `uniformMatrix3fv` 4%,
`drawElements` 4%, `bindVertexArray` 4%, `updateMatrixWorld` 4%. O HUD (`fillText` +
`desenharHud`) fica abaixo de 5%.

### 4. Retrovisor: troca de shader (testada, sem ganho) e o que ele custa

No Three 0.187, desenhar num `WebGLRenderTarget` usa espaço de cor linear, e na tela,
sRGB (`node_modules/three/src/renderers/WebGLRenderer.js:2405`). O retrovisor
(`render3d.ts` `desenharRetrovisor`) alterna os dois, então cada material compartilhado
pede outro programa duas vezes por quadro. Além disso, material transparente com
`DoubleSide` é desenhado em duas passadas com `needsUpdate` (mesmo arquivo, `:1368` e
`:2176`; [`forceSinglePass`](https://threejs.org/docs/pages/Material.html)): é o caso da
linha de corrida (`render3d.ts:392`).

**Testei e não deu ganho que se meça.** A/B na Serra com CPU 4×, 5 rodadas intercaladas,
mediana do desenho 3D (`anexos/04-medidas-ab.json`):

| Caso | Desenho 3D | Faixa das rodadas |
|---|---|---|
| como está | 16,5 ms | 15,9–18,7 |
| espelho no mesmo espaço de cor da tela | 18,0 ms | 15,5–20,8 |
| linha de corrida em passada única | 16,7 ms | 14,9–19,9 |
| os dois acima | 16,9 ms | 14,1–19,9 |
| **sem retrovisor** | **11,0 ms** | 10,2–14,8 |
| **sem rivais** | **12,7 ms** | 10,9–17,7 |
| HUD sem sombra de texto | 16,9 ms | 16,6–18,6 |
| sem painel de teclas e ajuda | 15,9 ms (HUD 1,3 → 0,8) | 11,9–16,4 |

No perfil, os dois consertos levam "programas refeitos" de 10,7% para 0% das amostras e o
envio de uniforms de 29% para 4%, mas **o tempo do quadro não caiu**. Não sei explicar a
diferença (hipótese não testada: o tempo passa para outro ponto da fila da placa). O
ruído é de ±3 ms, então um ganho abaixo de ~15% não apareceria. Como o conserto do
espaço de cor usa uma marca interna do Three (`isXRRenderTarget`), **não recomendo**.

O que o A/B mostra com folga: o retrovisor custa ~5,5 ms (um terço do desenho) e os 3
rivais ~3,8 ms. Pela conta do retrovisor (~60 chamadas), cada chamada custa **~0,09 ms
com CPU 4×** (estimativa grosseira: ele também leva triângulos junto).

### 5. Placa de vídeo e resolução

| Buffer 3D | CPU | Quadro esperando a GPU (mediana) |
|---|---|---|
| 640×360 | 1,2 ms | 3,4 ms |
| 1280×720 | 1,7 ms | 5,2 ms |
| 1920×1080 | 1,7 ms | 5,7 ms |
| 2400×1350 | 2,1 ms | 7,9 ms |
| 3200×1800 | 1,8 ms | 10,4 ms |

A resolução pesa na GPU e quase nada na CPU. **A escala automática de hoje mede a coisa
errada:** `custo` é o tempo de CPU de `desenhar()`, que acaba antes de a placa terminar.

- Presa na GPU (3200×1800: 10,4 ms de quadro, `custo` 1,8) ela **não age**.
- Presa na CPU (freio 4×) ela baixa tudo e o jogo continua a 43 fps, só que borrado.
- O limite era 0,6, mas ela chega a **0,5** (`0.6000000000000001 > 0.6`, `jogo.ts:568`).
- A escala volta a 1 a cada troca de pista ou acerto, e o HUD não acompanha.

Diminuir o buffer é a troca recomendada quando o aperto é de pixel
([MDN](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices)).
Medir a GPU direto (`EXT_disjoint_timer_query_webgl2`) não funciona em todo navegador
([MDN](https://developer.mozilla.org/en-US/docs/Web/API/EXT_disjoint_timer_query)): o
sinal portátil é o intervalo entre quadros.

### 6. Física: fica no fio principal

2,1 µs por passo sozinho e 6,5 µs com 3 rivais (navegador): **1,6 ms de CPU por segundo
de jogo**, ~0,03 ms por quadro a 60 fps. Um Worker economizaria isso e cobraria
mensagens, um quadro de atraso no volante e reescrever fantasma, som e largada. O passo
fixo com teto, que já existe, é o recomendado
([Fix Your Timestep](https://gafferongames.com/post/fix_your_timestep/)). Falta
interpolar entre dois passos, mas a 240 Hz o erro é de 4 ms: não fazer agora.
OffscreenCanvas move o desenho para outro fio
([MDN](https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas)), mas não
diminui o trabalho e obriga a separar teclado, HUD e som do jogo.

### 7. Lixo, memória, travadas e áudio

- **Lixo:** 130–250 kB por quadro no laço real, ~20 MB/s a 130 fps. Na amostragem de
  memória (157 kB/quadro): `pintarLinha` 21% (um array novo por metro de linha, por
  quadro, `render3d.ts`), envio de uniforms do Three ~27%, `minimapa` 13% (redesenha o
  traçado inteiro todo quadro, `hud.ts:184`), programas refeitos ~14%. O pior quadro
  com CPU 1× foi 16–23 ms; não separei quanto disso é coleta de lixo.
- **Vazamento:** 20 recomeços levaram as texturas de 65 para 83. `montarRivais` solta só
  a geometria, não o material nem a textura do nome (`render3d.ts` `montarRivais`).
- **Heap:** 40–80 MB depois de carregar.
- **Disco do navegador:** no pior caso sintético (40 voltas cheias), ao fechar a volta o
  `JSON.stringify` leva 26 ms e grava 1,45 MB (`jogo.ts:498`): um engasgo na linha de
  chegada. Hoje são 119 KB. Fantasmas de físicas antigas (`f4`, `f5`) nunca são apagados.
- **Áudio:** 36 µs por quadro no fio principal; o sintetizador roda no worklet. O custo
  dentro do fio de áudio **não foi medido**.
- **Texturas e LOD:** todas geradas por código, até 512². Árvores têm ~100 triângulos e
  são instanciadas. Nada a ganhar aqui.

## O que é ruim, caro ou desnecessário

- **Ruim hoje:** escala automática (mede CPU, fura o próprio piso, borra sem ganhar
  quadro); recalcular a linha dos rivais a cada recomeço; vazamento de textura.
- **Caro:** retrovisor (~metade dos triângulos, ~60 chamadas) e carros: o do jogador são
  30 das 72 chamadas sem rivais nem espelho, e cada rival à vista soma ~31.
- **Desnecessário agora:** Worker, OffscreenCanvas, WebGPU, LOD, KTX/atlas, separar o
  Three em outro chunk (já vem só na rota e com o que usa), `BatchedMesh` no cenário
  parado (o ganho está nos carros), otimizar a física, o áudio ou o download.
- **Arriscado:** juntar malhas dos carros mexe em `modelo.ts`, que a pintura, as rodas, o
  cockpit e a frente 2 usam; os nomes em `userData` precisam continuar válidos.
- **O orçamento do ADR 0016 envelheceu:** 50 mil triângulos já foi passado 7 vezes e a
  Radeon integrada aguenta 340 mil em 5,6 ms. O que aperta são chamadas.

## Fronteiras com as outras frentes

| Frente | Custo medido ou informado | Regra para respeitar |
|---|---|---|
| 1 Cenários | Hoje: ~40 chamadas de cenário parado; montar a Serra 470 ms. A frente 1 mediu: passada extra +0,6–1 ms, 24 luzes pontuais +3,4 ms e 2 s de trava | Aceito da 1: mediana ≤ 7 ms, p95 ≤ 10 ms, montagem ≤ 600 ms, só sol + hemisfério + ambiente. **Não aceito 250 chamadas** como teto de rotina: com 165 a CPU 4× já cai a 43 fps. Cenário novo: no máximo +20 chamadas, dentro das 150; repetidos em `InstancedMesh` |
| 2 Customização | 30 malhas por carro (a frente 2 contou o mesmo) | **Aceito a proposta da 2:** jogador ≤ 15 chamadas e 5 mil triângulos, rival ≤ 8; textura 1024 (jogador) e 512 (rival), sem PBR. Peça nova não vira malha nova |
| 5 Sombras | Anexo `05-medidas.json`: sombra "falsa melhorada" +5 chamadas, sem custo separável do ruído; mapa 2048 +1,3 ms (Serra) a +2,1 ms (Autódromo) em 720p, ~180 → ~330 chamadas, 450 → 830 mil triângulos | **O pedido (+10 chamadas, +0,3 ms) cabe**, ver abaixo. Mapa de sombra: não; só reabrir como qualidade alta depois dos passos 1–4 e de medir de novo |
| 6 Online | Cada carro remoto custa o mesmo que um rival no desenho (~31 chamadas) | Não aumentar a grade antes de juntar as malhas |
| 8 NPCs | 1,4 µs (Node) a 4,5 µs por rival por passo (frente 8) | CPU de IA irrelevante; calcular `linhaDeCorrida` uma vez por pista |
| 9 Batida | A frente 9 estima <0,4 ms de CPU por segundo | Irrelevante; partículas usam a fumaça que já existe (220 pontos, 1 chamada) |
| 3 Lobby | Pacote e quadro | O lobby não importa Three nem som antes de alguém correr |

### Orçamento por quadro (para as outras frentes)

Alvos: **144 Hz neste PC** (6,9 ms) e **60 fps com a CPU 4× mais lenta**. O segundo
ainda **não é cumprido**.

| Item | Teto | Hoje (Serra, CPU 1×) |
|---|---|---|
| CPU do `desenhar()` no laço real | 2,5 ms | 3,2–4,2 ms ❌ |
| desta: HUD | 0,5 ms | 0,3 ms |
| 4 passos de física + rivais | 0,3 ms | 0,1 ms |
| Quadro inteiro esperando a GPU, 1280×720 | mediana 7 ms, p95 10 ms | 5,6 e 8,2 ms |
| Chamadas de desenho (todas as passadas) | 150, pico 180 | 165, pico 212 ❌ |
| Triângulos (todas as passadas) | 350 mil | 340 mil |
| Carro do jogador | 15 chamadas, 5 mil triângulos | 31 ❌, ~1,4 mil |
| Cada rival ou carro remoto | 8 chamadas | 31 ❌ |
| Sombra falsa (frente 5), dentro dos tetos acima | +10 chamadas, +0,3 ms | +5 medido pela 5 |
| Montar a cena | 600 ms | 300–470 ms |
| Programas de shader | 40 | 39–50 |
| Texturas | 64, sem crescer ao recomeçar | 40–65, cresce ❌ |
| Heap JS | 120 MB | 40–80 MB |
| Lixo | 50 kB/quadro | 130–250 kB ❌ |
| Travada durante a corrida | nenhuma >50 ms | recomeçar 120 ms ❌ |
| Chunk da V4 (brotli) | 170 kB | 152 kB |
| Primeiro desenho (CPU 4×, 10 Mbps) | 4 s | 3,5 s |

As chamadas já estão acima do teto: folga para coisa nova **só existe depois** dos passos
1 a 4 abaixo.

**A sombra pedida pela frente 5 cabe?** Em tempo neste PC, sim: 5,6 + 0,3 = 5,9 ms,
abaixo dos 7. Com CPU 4×, 10 chamadas valem perto de 1 ms num quadro de 23 (estimativa).
Em chamadas, o total já passa de 150 hoje, antes dela. Mesmo assim pode entrar: são +5
chamadas medidas (~3% das 165), com teto de +10. A condição é medir antes e depois, e a
junção das malhas dos carros devolver essas chamadas.

## Recomendação (em ordem, menor passo útil primeiro)

1. **Três consertos pequenos, sem mudar o visual:** guardar `linhaDeCorrida` por pista;
   soltar material e textura em `montarRivais`; não alocar em `pintarLinha`.
2. **Retrovisor barato:** desenhar o espelho quadro sim, quadro não (a textura fica
   guardada) e reduzir o `far` (hoje 900 m). Ganho esperado de ~2,7 ms com CPU 4×
   (estimativa: metade do medido sem retrovisor). O dono confere se o espelho não incomoda.
3. **Escala automática certa:** decidir pelo intervalo entre quadros; se a CPU (`custo`)
   estiver alta, desligar o retrovisor em vez de baixar a resolução; piso em 0,6 de
   verdade; manter entre trocas de pista.
4. **Juntar as malhas dos carros** (por pai e material primeiro; cor por vértice só se
   faltar), combinado com a frente 2.
5. **Medir em um celular e um notebook fraco de verdade** antes de qualquer outra coisa.
6. Só se ainda faltar: minimapa em canvas guardado; gravar voltas fora do quadro da
   linha de chegada.

## Prompt para a sessão de implementação (pronto para colar; com critérios de "feito")

```text
Você vai otimizar o AutoDash V4 (C:\Users\guiva\Downloads\Autohub, web-garagem/src/game/autodash/v4/).
Leia docs/specs/autodash/estudos-v5/04-otimizacao.md inteiro antes. Confira `git status`:
outras sessões podem estar mexendo em v4/. Sem dependência nova, npm só, sem mudar a
física nem o visual (a não ser o descrito). Meça antes e depois com os scripts em
docs/specs/autodash/estudos-v5/anexos/04-*.mjs, na mesma máquina, sem outra sessão pesada
rodando. Um passo por vez, nesta ordem:

1. rivais.ts: calcular linhaDeCorrida/perfil uma vez por pista (e acerto) e reaproveitar;
   o render3d.ts usa a mesma.
2. render3d.ts: montarRivais e destruir soltam geometria, material e textura (não soltar
   o que é compartilhado). pintarLinha sem array novo por metro.
3. Retrovisor: desenhar o espelho a cada 2 quadros (a imagem anterior continua na tela) e
   reduzir o far dele (testar 300 m). Não usar isXRRenderTarget: foi testado e não ganhou
   tempo.
4. jogo.ts: escala pelo intervalo entre quadros (sem confundir com o limite de 60 Hz do
   monitor); com `custo` alto, desligar o retrovisor e avisar na tela em vez de baixar a
   resolução; piso 0,6 real; sobreviver a trocarPista/trocarAcerto. A tecla 1 continua
   mandando. Lógica de decisão numa função pura com teste.
5. modelo.ts: juntar as malhas estáticas do carro, primeiro por pai e material (30 → ~20);
   para chegar ao teto, cor por vértice num material só para as peças foscas. Manter
   userData.pivos, rodas, chamas, carroceria, chassi, luzFreio e a troca de pintura. O
   fantasma continua como está.

Feito quando (Serra, 3 rivais, retrovisor ligado, 1280×720):
- chamadas por quadro, somando as passadas (renderer.info.autoReset=false), média ≤ 150
  (hoje 165) e pico ≤ 180 (hoje 212); carro do jogador ≤ 15 e cada rival ≤ 8 (hoje 31);
- `custo` médio no laço real com CPU 1×: ≤ 2,5 ms (hoje 3,2);
- CPU 4× no 04-medir.mjs: ≥ 55 fps (hoje 43). Se não chegar, informe o número, não force;
- Enter (recomeçar) ≤ 30 ms (hoje 120);
- 20 recomeços: texturas e geometrias não crescem (hoje +18 texturas);
- lixo no 04-perfil.mjs: ≤ 100 kB por quadro (hoje 157);
- escala nunca abaixo de 0,6; teste da função de decisão passa;
- `npm run build`, `npm run lint` e `npm test` passam; chunk da V4 ≤ 170 kB brotli;
- o dono confere de olho: espelho, carros (4 câmeras e Tab), pintura (V).
Anote os números antes e depois no PROTOTIPO-V4.md. Não faça Worker, OffscreenCanvas,
LOD, WebGPU nem compressão de textura.
```

## Registro (data, hora, o que mudou neste arquivo; uma linha por entrada)

- 05/12/2026 02h30 · criado com as medições de carga, quadros, perfil e memória; orçamentos das frentes 1, 2 e 5 respondidos.
- 05/12/2026 02h40 · A/B com CPU 4× incluído; conserto de shader do retrovisor descartado; retrovisor a cada 2 quadros; Status concluído.
