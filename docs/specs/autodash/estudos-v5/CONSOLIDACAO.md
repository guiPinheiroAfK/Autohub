# Consolidação dos estudos V5

Status: concluído (05/12/2026)

Esta página junta as nove frentes e o `COORDENACAO.md`. Ela decide os conflitos que
sobraram (C1–C7) e põe as sessões de implementação em ordem. Os prompts continuam nos
arquivos de cada frente: aqui só se diz **qual prompt, quando e com que ajuste**.

## Antes de tudo: o que é verdade hoje

- **O dono ainda não disse que a V4 é divertida** (`../PROTOTIPO-V4.md`). Ele gostou da
  Serra e do acerto "Motor atrás + aderência", mas a pilotagem segue em teste. Por isso a
  ordem abaixo põe primeiro o que ele sente guiando: a batida no muro, o engenheiro e
  rivais que andam no ritmo dele. Cenário, lobby, garagem e online vêm depois.
- **Somando as frentes, são 20 a 25 sessões de implementação** (estimativa das próprias
  frentes). Não é para fazer tudo. Cada fase termina com o dono jogando, e ele decide se
  segue.
- **Existe trabalho solto em `v4/pista.ts`:** a sessão da Serra deixou uma Serra de
  3,49 km sem commit, com 2 testes falhando (medalhas e terreno 0,10 m alto). Nenhuma
  sessão daqui começa antes de isso virar commit ou ser descartado. Quem decide é o dono.
- **Nada aqui foi medido em celular nem em PC fraco de verdade** (frente 4). Os números de
  desempenho são deste PC, às vezes com a CPU desacelerada no navegador.

## Decisões dos conflitos

| # | Conflito | Decisão | Por quê |
|---|---|---|---|
| C1 | Rivais e remotos com 31 chamadas, teto de 8 | **Primeiro a junção de malhas, depois a sombra nos rivais.** Até a junção ficar pronta: rivais sem sombra nova e no máximo 4 carros na pista (jogador + 3 rivais, ou jogador + 3 remotos). | Com 31 chamadas por carro, cada carro a mais custa mais que a sombra inteira. A grade online de 2 a 4 cabe nisso. |
| C2 | Quem é dono da forma do carro | **Duas coisas separadas.** O que a física usa (`largura`, `comprimento`, entre-eixos, peso) fica em `CarroDef`, e a frente 7 escreve. O desenho (perfil, peças, encaixes, cores) fica em `VisualCarro`, e a frente 2 escreve. Sombra (5) e batida (9) leem só `largura` e `comprimento` do `CarroDef`. | Customização não muda física (regra da 2). Assim a 7 cria carros sem mexer no modelo 3D, e a 2 pinta sem mexer em física. |
| C3 | Acerto da TORMENTA × teto do piloto | **Os carros novos entram sem esperar o piloto** (7.1–7.2: acerto para ser pilotável, conferido pelo dono jogando). **As medalhas por carro esperam o piloto novo** (8.3 antes de 7.3). | Pilotável se mede com o piloto de hoje; medalha não, porque o piloto é 4–6 s mais lento que o dono. |
| C4 | Medalhas sem dono | **A sessão do piloto (8.3) é dona de `medalhas.ts`.** Uma regra só: medalha gerada pelo piloto, por pista e por carro. Pista nova (1) e carro novo (7) chamam a mesma função e não inventam critério. | Hoje as medalhas foram acertadas à mão duas vezes no mesmo dia; o problema é o piloto lento, não o critério. |
| C5 | Link de amigo (3 × 6) | **Uma sessão, a do "fantasma de amigo" (6, prompt A).** O formato do dado e a tela do desafio são dela. O lobby (3) só ganha um botão que abre essa tela. | Duas sessões fariam dois formatos de link para a mesma coisa. |
| C6 | A frente 1 pediu 250 chamadas | **Vale o teto da 4: 150 por quadro (pico 180).** Cenário novo tem no máximo +20, com os repetidos em `InstancedMesh`. Ao colar o prompt da 1, troque 250 por 150. | Hoje a Serra já passa de 150 e cai para 24 fps com a CPU 6× mais lenta; 250 só pioraria. |
| C7 | Quem junta as malhas dos carros | **Uma sessão só: o passo 1 da 2 (receita + fusão) junto com o passo 4 da 4.** Ela termina com o carro do jogador ≤ 15 chamadas e cada rival ≤ 8. | É o mesmo trabalho em `modelo.ts`, citado por três frentes. |

Fica para o dono, sem travar nada: a tecla U virar escolha de carro (2 × 7); ligar a V4
no menu do AutoDash (3); recorde separado para "com rivais" (3).

## Ordem das sessões

Cada linha é uma sessão. "Paralela" significa que não mexe nos mesmos arquivos que as
outras da mesma fase. Antes de colar um prompt, leia a seção "Ajuste" da linha.

### Fase 0: arrumar a casa (antes de tudo)

| Sessão | Prompt | Arquivos principais | Ajuste |
|---|---|---|---|
| 0.1 Serra longa | da sessão da Serra | `pista.ts`, `medalhas.ts` | Fechar os 2 testes e commitar, ou descartar. Decisão do dono. |

### Fase A: o que o dono sente guiando (as três em paralelo)

| Sessão | Prompt | Arquivos principais | Ajuste |
|---|---|---|---|
| A1 Muro | `09-batida.md`, passos 1–2 | `bordas.ts`, `mundo.ts`, `rivais.ts` (só a colisão) | É bug: hoje raspar a 5° prende o carro. Sem carro × carro ainda. |
| A2 Engenheiro | `08-npcs.md`, passo 1 | novo `engenheiro.ts`, HUD, `analisar-voltas.test.ts` | Uma frase no HUD depois da volta. Sem voz. |
| A3 Consertos de desempenho | `04-otimizacao.md`, passos 1–3 | `rivais.ts` (linha guardada), `render3d.ts` (retrovisor, escala) | Pegar `rivais.ts` depois da A1 ou combinar: as duas mexem lá. |

Fim da fase: o dono joga. Se a batida e o engenheiro não mudarem nada para ele, pare e
pergunte antes de seguir.

### Fase B: o carro vira dado

| Sessão | Prompt | Arquivos principais | Ajuste |
|---|---|---|---|
| B1 Malhas + receita | `02-customizacao.md`, passo 1, mais `04-otimizacao.md`, passo 4 | `modelo.ts`, novo `visual.ts` | Decisões C2 e C7. Meta: jogador ≤ 15 chamadas, rival ≤ 8, medido antes e depois. |
| B2 Três carros | `07-veiculos.md`, passos 1–2 | novo `carros.ts`, troca de motor/som | Paralela à B1. Sem medalhas (C3). `largura`/`comprimento` em `CarroDef` (C2). |
| B3 Sombra | `05-sombras-visual.md`, passo 1 | `modelo.ts`, `render3d.ts` | Depois da B1 (C1). No máximo +10 chamadas e +0,3 ms. Parar e mostrar ao dono. |

### Fase C: rivais que disputam

| Sessão | Prompt | Arquivos principais | Ajuste |
|---|---|---|---|
| C0 Voltas do dono | — | — | O dono grava 5 voltas na Serra (tecla Y). Sem isso "±1 s do dono" não tem número. |
| C1 Teto do piloto + medalhas | `08-npcs.md`, passos 3–4, mais `07-veiculos.md`, passo 3 | `piloto.ts`, `linha.ts`, `medalhas.ts` | Decisão C4: esta sessão é dona das medalhas. |
| C2 Rivais que enxergam | `08-npcs.md`, passos 5–6 | `rivais.ts` | Sem rubber band. |
| C3 Carro × carro | `09-batida.md`, passo 3 | `mundo.ts`, `rivais.ts` | Junto com a C2 ou logo depois; usa a forma do `CarroDef` (C2). |

### Fase D: jogo para outra pessoa abrir

| Sessão | Prompt | Arquivos principais | Ajuste |
|---|---|---|---|
| D1 Lobby | `03-lobby.md`, passos 1–3 (fase 1 do prompt) | novo lobby React, `jogo.ts`, `salvos.ts` | Não importar Three nem som antes de correr (4). Sem link de desafio (C5). |
| D2 Garagem | `02-customizacao.md`, passos 2–3 | `visual.ts`, tela da garagem | Depois da D1 e da B1. Parar aqui se o dono achar suficiente. |
| D3 Rua do Porto | `01-cenarios.md`, passos 1–2 | `cenario.ts`, `pista.ts`, `render3d.ts` | Teto 150 (C6). Medalhas pela função da C1 (C4). Paralela à D2. |

### Fase E: online entre amigos

| Sessão | Prompt | Arquivos principais | Ajuste |
|---|---|---|---|
| E1 Fantasma de amigo + sonda | `06-online-host.md`, prompt A | `jogo.ts`, `hud.ts`, API existente | Dona do link (C5). O dono testa a sonda com 3 a 5 amigos, um no 4G. |
| E2 ADR 0017 + corrida ao vivo | `06-online-host.md`, prompt B | rede nova | Só com o resultado da sonda. Grade ≤ 4 carros (C1). Sem NPC online. |

### Depois, só se o dono pedir

Hora e névoa, Litoral, touge (1); livery, kit, luzes, rivais com receita (2); controle no
lobby e pausa (3); medir em celular e notebook fraco (4, **fazer antes de abrir o jogo a
estranhos**); sombra de árvore, pé de muro, opção de tremor (5); TURN e colisão online
(6); tração dianteira e integral (7); largada do grid e NPC no host (8); sensação extra e
marca de raspão (9).

## O que foi descartado nas frentes (e continua fora)

Shadow map, CSM, tone mapping, qualquer pós; física em Worker, OffscreenCanvas, WebGPU,
LOD, troca do Three; peças que dão desempenho; editor de livery livre; host autoritativo,
migração de host, matchmaking; rubber band, IA que aprende; dano mecânico, malha
amassada, motor de física externo; chuva, neve, oval, mapa aberto; sexto carro para o V10.

## Lacunas que nenhuma frente fechou

- **ADR 0017** (WebRTC na V4) não existe. Entra na E2.
- **Playtests do dono** que destravam passos: muro (A1), sombra (B3), carros (B2), sonda (E1).
- **Celular e PC fraco reais.**
- Os anexos `05-*-falsa-tom.png` não são citados em nenhum arquivo e não foram para o
  commit. As demais imagens da frente 5 foram reduzidas para 256 cores, para pesar menos no
  repositório.

## Registro

- 05/12/2026 · Consolidação escrita a partir das nove frentes e do passe final do
  `COORDENACAO.md`. Conflitos C1–C7 decididos; ordem em fases 0, A–E.
- 05/12/2026 · Anexos da frente 9 renomeados para `09-*` (o `09-batida.md` já aponta para os novos nomes).
