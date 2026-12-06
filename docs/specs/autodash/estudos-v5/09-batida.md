# Física de batida
Status: concluído

## Propósito e veredito (vale a pena? o quê, sim; o quê, não)

Para que serve: errar tem que custar, mas de um jeito que o piloto entenda e do qual saia
jogando. Disputar posição tem que dar para encostar sem loteria.

**Vale a pena, e há um defeito para corrigir antes de qualquer enfeite.** Hoje raspar no
muro com ângulo pequeno é **muito pior** que bater forte: a 150 km/h, um toque de 5° para o
carro em menos de 0,5 s e ele fica preso (0,2 km/h) por segundos; a 60°, sai a 43–63 km/h.

| O quê | Vale? |
|---|---|
| Resposta do muro (raspar × bater, caixa com cantos) | **Sim, já.** É bug. ~1 sessão |
| Carro × carro: fechar o buraco da forma, atrito, classificar o toque | Sim, depois. Pequeno |
| Sensação (tranco por intensidade, som de raspagem, faísca, vibração no controle) | Sim, barato |
| Dano visual | Só marca ou fumaça, e só se sobrar. Sem amassar malha |
| Dano mecânico | **Não** |
| Motor de física externo | **Não** |
| Batida "realista" (carro capota, roda a qualquer toque, quebra) | **Não** |

## O que já temos (arquivo:linha)

Caminhos relativos a `web-garagem/src/game/autodash/`. Lidos e medidos no commit `a2cee5a`.

- **Muro:** `v4/mundo.ts:154` `segurarNoMuro`. Usa só o centro do carro e a meia-largura.
  Empurra para dentro; se `vn > 0`: tira `1,3·vn` na normal, multiplica a velocidade
  **inteira por 0,75** e o giro por 0,4. Chamado a cada passo de 240 Hz (`mundo.ts:108`),
  e qualquer `vn > 0` avisa "BATEU NO MURO" e invalida a volta.
- **Carro × carro:** `v4/rivais.ts:98` `colidir`. Dois círculos de 1 m a ±1,2 m
  (`CONTATO`, `rivais.ts:36`), só o par mais fundo, separa metade para cada, impulso normal
  com massa e inércia (`empurrar`, `rivais.ts:85`), restituição 0,25. **Sem atrito.**
- **Quem chama:** `v4/jogo.ts:422` (jogador × rivais e rivais entre si). Batida em rival não
  invalida a volta.
- **Massa e inércia:** `v4/carro.ts` `CarroDef` (1350 kg, 1900 kg·m², 4,4 × 1,9 m). A
  colisão usa massa e inércia, mas **ignora** largura e comprimento (círculos fixos).
- **Ajudas que seguram a rodada:** TC com corte de motor acima de ~5° de deriva
  (`carro.ts:222-227`) e direção assistida (`controle.ts`, `anguloAssistido`).
- **Câmera:** `v4/render3d.ts:557` `sentir` (`tranco = impacto/10`, teto 1) e `:685` (decai
  3/s; tremor até 0,30 m).
- **Som:** `v4/som.ts:205` (golpe com volume `impacto/12`; acima de 6 m/s toca
  `bus.crash()`). Não há som de raspagem. `v4/gamepad.ts` não vibra.
- **Rivais presos:** voltam à linha após 2,5 s (`rivais.ts:53,73`). Jogador: [R]
  (`mundo.ts` `resgatar`) ou marcha ré.
- **Testes:** `v4/__tests__/rivais.test.ts` (4 testes; passam). **Nenhum teste do muro com
  velocidade ou ângulo.**
- **Jogo 2D, ideias que valem:**
  - `world/bordas.ts`: separa o **primeiro toque** (fica com 86% da velocidade, tranco, som)
    da **raspagem** (−95 km/h por segundo, faísca), com a bandeira `eng.naBorda`. É
    exatamente o que falta na V4.
  - `traffic/fisica.ts:153` `resolverBatidas`: momento com massa por tipo; abaixo de 7 km/h
    de diferença é "só um toque".
  - `race/session.ts:288` `empurrao`: online, cada cliente afasta só o próprio carro.
  - `modes/solo.ts` `crash`: na corrida não se morre (fica com 10% da velocidade).

### Medições do que existe hoje

Código real (`passoMundo`, `lerTeclas` com ajudas padrão), Autódromo de Teste, muro a 15 m
do eixo, entrada a 150 km/h, gás no fundo. Scripts em `anexos/09-*.ts`.

**Muro**

| Ângulo | 1º passo do toque | Depois | Passos com contato (4 s) | Bico além do muro |
|---|---|---|---|---|
| 2° | 150→112 km/h | **0 km/h em 0,5 s, preso** | 900 | 0,08 m |
| 5° | 150→112 | **0 km/h em 0,5 s, preso** | 894 | 0,19 m |
| 10° | 150→111 | **0 km/h em 0,5 s** | 863 | 0,37 m |
| 20° | 150→106 | 99 aos 0,5 s, **0 aos 1 s** | 755 | 0,70 m |
| 30° | 150→99 | 84 aos 1 s, **0 aos 2 s** | 640 | 0,97 m |
| 45° | 150→83 | 63 aos 1 s, 71 aos 2 s | 425 | 1,28 m |
| 60° | 150→63 | 39 aos 1 s, 43 aos 2 s | 1 | 1,43 m |
| 90° | 150→34 | volta de costas a ~28 | 2 | 1,25 m |

- Causa: depois do quique, o nariz continua apontado para o muro, o pneu puxa o carro de
  volta e **cada passo de contato tira mais 25%**. A perda depende da quantidade de passos
  (240 por segundo), não da força da batida.
- Preso a 5°, **virando para fora com o gás**: 0,2 km/h até os 6 s; 11 km/h só aos 8 s
  (cerca de 6 s para sair).
- Quem já vira para fora na hora do toque escapa (112 km/h, 2 passos). Sem gás o resultado
  é o mesmo.
- Câmera e som saturam: `tranco` chega ao máximo em 10 m/s e o volume em 12 m/s. Bater a
  20° (14 m/s) e de frente (42 m/s) parecem quase iguais.

**Carro × carro** (dois carros iguais, 3 s, ajudas ligadas nos dois)

| Cenário | Resultado |
|---|---|
| Traseira alinhada, 170 em 150 | 1 toque, vn 5,5 m/s: 158 e 163. Justo |
| Traseira alinhada, 200 em 150 | vn 13,7: 169 e 181. Quem leva **ganha** velocidade |
| Traseira meio carro de lado | 8 toques, deriva máx. 3°. Não roda |
| Toque no quarto traseiro, fechando 8° (tipo PIT) | vn 5,5, deriva máx. 8°. Não roda |
| Raspão lado a lado, 2° | 60 passos de contato, sem perda de velocidade (sem atrito) |
| T a 100 km/h em parado | 100→77; o parado roda (deriva 115°). Bom |
| Frontal 150 × 150 | os dois voltam de costas a 38 km/h |

- Para **derrubar** o carro assistido a 150 km/h é preciso cerca de 8 m/s de empurrão
  lateral **e** 3 rad/s de giro juntos (deriva 80°); com 6 m/s e 2,5 rad/s ele só chega a 28°
  e se recupera. Sem ajudas: 104° e 57°.
- **Forma:** os círculos não se tocam (centros a 2,4 m, raio 1). Na cintura o carro tem
  1,6 m de alcance contra 2,0 m nas rodas: o outro entra até 0,4 m pelo meio.
- **Rivais hoje** (4 pilotos automáticos, 300 s): 733 passos com contato no Autódromo e 3305
  na Serra, quase todos encostados (mediana ~0 m/s), máximo 3,2 m/s, um acima de 3 m/s,
  nenhum toque no muro. Eles não se enxergam (`piloto.ts`).
- **Custo** (Node, esta máquina): `colidir` 14 ns longe, 271 ns perto.

Limites: tudo em Node, sem jogar no navegador; muro medido só em reta plana do Autódromo; os
cenários de carro × carro são montados, não colhidos de corrida com gente. Sensação (câmera,
som) foi lida do código, não ouvida.

## Estudo (com fontes: link de cada referência externa)

1. **Impulso e atrito.** O método padrão sem motor: impulso normal no ponto de contato e
   impulso tangencial limitado por `μ × impulso normal`
   ([Gaffer on Games](https://gafferongames.com/post/collision_response_and_coulomb_friction/),
   [Chris Hecker, parte 3](https://www.chrishecker.com/images/e/e7/Gdmphys3.pdf)). A V4 tem a
   metade normal no carro × carro; falta o atrito, e o muro não usa impulso nenhum. Com
   atrito de Coulomb, a perda é proporcional à força da batida e não ao número de passos.
2. **Restituição.** Em carro de verdade, impacto médio e forte quase não quica (≈ 0,1 a 0,2);
   só toques muito lentos são elásticos
   ([SAE 931842](https://saemobilus.sae.org/content/931842)). 0,1 no muro e 0,2–0,25 entre
   carros está bom.
3. **Jogo não é simulação.** Colisão simplificada costuma jogar melhor que a exata
   ([Game Developer, abordagens de jogo de corrida](https://gamedeveloper.com/design/implementing-racing-games-an-intro-to-different-approaches-and-their-game-design-trade-offs)).
   Burnout deixa raspar no muro quase sem castigo
   ([GamesRadar](https://www.gamesradar.com/10-lies-video-games-tell-us-about-racing/)). Não
   achei fonte primária com números de muro de jogos comerciais; os números aqui são do
   protótipo medido.
4. **Dano.** Forza trata como opção: desligado, só visual (padrão no Horizon 6) ou mecânico
   ([GamesRadar](https://www.gamesradar.com/games/forza-horizon/forza-horizon-6-turn-off-car-damage/)).
   Mecânico é coisa de modo simulação.
5. **Tremor de câmera.** Modelo de "trauma": acumula, decai, e a amplitude é o quadrado, o
   que separa bem toque de pancada (Squirrel Eiserloh,
   [GDC 2016](https://gdcvault.com/play/1023146/Math-for-Game-Programmers-Juicing)).
6. **Motor externo.** [Rapier](https://unpkg.com/@dimforge/rapier3d@0.17.3/README.md) em WASM:
   a variante `-compat` pesa ~816 KB gzip segundo um agregador (não conferi no npm), contra
   118 KB do AutoDash hoje (ADR 0016). Determinismo entre máquinas só na variante
   `-deterministic`.

### Protótipo do muro (medido, fora do repositório: `anexos/09-prototipo-muro.ts`)

Quatro cantos contra o muro, restituição 0,1, atrito `μ = 0,25` sobre o impulso, 35% do giro
do impulso, giro limitado a 2,5 rad/s. Mesmo cenário, 150 km/h, gás:

| Ângulo | 0,1 s | 0,5 s | 1 s | Hoje aos 1 s |
|---|---|---|---|---|
| 5° | 149 | 151 | 156 | 0 |
| 10° | 144 | 145 | 151 | 0 |
| 20° | 133 | 130 | 135 | 0 |
| 30° | 114 | 110 | 120 | 84 |
| 45° | 79 | 77 | 89 | 63 |
| 60° | 56 | 43 | 41 | 39 |
| 90° | 15 | 14 | 14 | 28 |

O carro se alinha ao muro sozinho (30° → 0° em 0,5 s) e nunca fica preso. A 5° está
**barato demais**: somar um arrasto de raspagem de ~3 m/s² enquanto encosta (estimativa, não
medido). Não testado no protótipo: relevo, muro interno de curva fechada, rivais.

## O que é ruim, caro ou desnecessário

- **Ruim hoje:** o castigo invertido do raspão; o bico entrando até 1,4 m no muro; o buraco
  na cintura do carro; raspar de lado em outro carro de graça; tranco e som iguais para
  qualquer batida acima de 10–12 m/s.
- **Armadilha:** "mais realismo" = rodar a qualquer toque. Com rivais que não enxergam
  ninguém, o jogador seria rodado por quem vem atrás. Manter as ajudas segurando toques leves
  é uma virtude, não um defeito.
- **Rodar com um toque na traseira:** a física já roda com pancada forte (T, 115°). Não vale
  forçar giro artificial. Se o dono sentir falta, o ajuste menor é desligar TC e
  contraesterço por 0,4 s **na vítima** quando o toque traseiro lateral passar de ~6 m/s
  (estimativa), e começar só nos rivais.
- **Dano mecânico:** pune quem já perdeu tempo, atrapalha medalha e fantasma, e exige HUD,
  conserto e balanceamento. Não.
- **Amassar malha:** o carro é geometria por código; caro, pouco visível a 150 km/h.
- **Motor externo agora:** não resolve o modelo de pneu (continuaria nosso), troca ajuste
  explícito por parâmetro de solver, e multiplica o tamanho do jogo. Só valeria, com ADR, se
  o jogo passar a ter muitos corpos soltos (pneus, cones em pilha), capotamento ou um modo de
  destruição. Nada disso está pedido.
- **Câmera lenta ou congelar o quadro na batida:** mexe no relógio da volta. Não.
- **Muro por cantos tem um erro conhecido:** usa a direção da pista no centro do carro. No
  lado de dentro do Grampo (raio do muro ~5 m) o erro chega a ~0,5 m (estimativa). Aceitável;
  se aparecer, projetar cada canto.

## Fronteiras com as outras frentes

Em 05/12 00:42 só existia o estudo da frente 5; o `COORDENACAO.md` (1º passe) não tinha
decisões. Ele já dá a física de batida à 9, com a 2 consultando.

- **6 (online):** proposta da 9: cada cliente resolve só o **próprio** carro contra a pose
  recebida (como o `empurrao` do 2D), sem batida letal e sem dano, o que tolera atraso. A 6
  decide se o host arbitra. Com atraso alto, preferir carro fantasma. Determinismo do contato
  entre máquinas não é necessário nesse desenho.
- **8 (NPC):** quem evita bater é a 8 (o piloto não vê os outros). A 9 entrega o evento de
  contato classificado (`raspao`, `toque`, `batida`, com vn e quem veio de trás), que serve
  para a reação e a fala do NPC. Rivais também usam `segurarNoMuro`: a correção os afeta.
- **2 e 7 (customização, veículos):** massa e inércia já entram na colisão; ao mudar peso, o
  comportamento muda junto. A forma deve passar a vir de `largura` e `comprimento` do
  `CarroDef`. Aparência de dano (marca, sujeira) é da 2; a 9 só avisa onde e quão forte.
  "Dureza" como atributo de jogo: não recomendo.
- **4 (custo):** carro × carro com 4 carros são 1440 chamadas por segundo, menos de 0,4 ms de
  CPU por segundo; com 12 carros, ~4 ms. Irrelevante. Faíscas e fumaça usam o orçamento de
  partículas da 4.
- **5 (visual):** faísca e marca no muro são efeito; a 5 pode opinar no desenho.

## Recomendação (em ordem, menor passo útil primeiro)

1. **Muro** (o passo que importa): impulso com atrito de Coulomb nos quatro cantos, como no
   protótipo; arrasto leve de raspagem; um evento de impacto por contato (não um por passo).
   Volta continua inválida ao tocar. Aviso "BATEU" só acima de ~2 m/s; abaixo, "RASPOU".
2. **Sensação:** tranco por `min(1, vn/25)²`; volume na mesma faixa; som contínuo de raspagem
   ligado à velocidade tangencial; faíscas; vibração do controle
   (`gamepad.vibrationActuator`, ignorada onde não existir).
3. **Carro × carro:** três círculos (ou caixa) a partir do `CarroDef`, atrito `μ ≈ 0,2`,
   separação pesada pela massa, classificação do contato.
4. **Playtest do dono** com 1–3. Só então decidir sobre giro extra na traseira.
5. **Opcional, por último:** marca de raspão e fumaça no carro até recomeçar.

Não fazer: dano mecânico, amassado, motor externo.

Medalhas e fantasmas: volta válida nunca tocou o muro, então os recordes continuam
comparáveis; confirmar com os testes de medalha.

## Prompt para a sessão de implementação (pronto para colar; com critérios de "feito")

```
Você vai corrigir a física de batida do AutoDash V4 (repo C:\Users\guiva\Downloads\Autohub,
web-garagem/src/game/autodash/v4/). Leia antes docs/specs/autodash/estudos-v5/09-batida.md
(medições, protótipo em estudos-v5/anexos/09-prototipo-muro.ts) e o COORDENACAO.md.
Confira `git status`: não toque em mudanças de outra sessão. npm; sem dependência nova;
sem motor de física; sem dano mecânico. Faça nesta ordem e pare para o playtest após o 3.

1. Escreva primeiro v4/__tests__/muro.test.ts com os critérios abaixo (hoje falham).
2. Reescreva segurarNoMuro (mundo.ts): quatro cantos (largura e comprimento do CarroDef),
   impulso normal com restituição ~0,1, atrito de Coulomb ~0,25, giro do impulso ~35%,
   |r| <= 2,5, arrasto leve enquanto raspa (~3 m/s², ajustar pelos testes). A perda não
   pode depender do número de passos em contato. Rivais usam a mesma função.
3. Eventos e sensação: um impacto por contato novo (como eng.naBorda em world/bordas.ts) e
   um sinal contínuo de raspagem. "BATEU NO MURO" só com vn > 2 m/s, senão "RASPOU".
   Volta continua inválida ao tocar. Tranco = min(1, vn/25)²; volume do golpe na mesma
   faixa; som de raspagem; faíscas; vibração do controle quando houver.
4. Carro x carro (rivais.ts colidir): forma sem buraco derivada do CarroDef (três círculos
   ou caixa), atrito ~0,2, separação inversa à massa, retorno com tipo do contato
   (raspão < 2 m/s, toque 2–6, batida > 6) para som, câmera e NPC.

Feito quando (150 km/h, gás, ajudas padrão, reta do Autódromo; teste automático):
- 5°: nunca abaixo de 120 km/h; entre 130 e 150 aos 1 s.
- 30°: entre 90 e 125 km/h aos 0,5 s.
- 90°: no máximo 25 km/h aos 0,5 s, sem atravessar o muro.
- A perda a 5° < a 20° < a 45° < a 90° (medida aos 0,5 s).
- Nenhum ângulo de 2° a 45° termina abaixo de 60 km/h aos 2 s.
- Parado encostado a 5°, virando para fora com gás: >= 30 km/h em 2,5 s.
- Nariz no muro parado a 90°: a ré tira o carro em 3 s.
- Nenhum canto passa mais de 0,05 m do muro na reta (0,6 m no lado de dentro do Grampo).
- Raspando 2 s: um único evento de impacto.
- Carro x carro: nenhum ponto de um entra mais de 0,1 m no outro em T e lado a lado;
  toque traseiro 170 x 150 não roda ninguém (deriva < 10°); raspão lado a lado a 8° tira
  alguma velocidade dos dois; momento linear conservado no impulso.
- 4 carros, 160 s: sem resgate (teste atual de rivais) e todos os testes da v4 passam,
  inclusive medalhas e critérios.
No fim, conte o que mediu, o que não verificou no navegador, e o que o dono deve
experimentar (raspar de leve, bater de bico, encostar num rival na curva).
```

## Registro (data, hora, o que mudou neste arquivo; uma linha por entrada)

- 05/12/2026 00:42 · criado e concluído: código lido, muro e carro × carro medidos, protótipo do muro, fontes, recomendação e prompt.
