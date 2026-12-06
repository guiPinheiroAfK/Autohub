# Bots: rivais justos, que enxergam o jogador, mais numerosos e com mais vida
Status: implementado (fase 2: `30e7c72`, `2f761b0`, `8f54b1b`, `d7aa928`, `3c14457`; antes e depois no `PROTOTIPO-V4.md`, seção "Bots")

## Propósito e veredito

O dono jogou contra os rivais da C2/C3 (commits `b8696d6` e `5b9f57a`) e escreveu:

> "a corrida é meio injusta, eles começam antes, traçado muito fixo (empurram, passam
> reto, não desviam e freiam sem consequências como se eu não existisse), também senti
> falta de mais bots, posições de largada diferentes, senti falta de mais vida no geral"

**Vale o tempo.** Os rivais são a única coisa da V4 que transforma volta solitária em
corrida. Das queixas, a mais grave é a largada: medida, ela tira **6 s** do jogador antes
da primeira curva. Contra rivais "páreo", que andam no ritmo do recorde dele, essa
diferença nunca fecha. Assim o jogador não disputa nada e só vê os rivais quando algum erra.

O que as medidas mostraram, queixa por queixa:

| Queixa | Confirmada? | Em uma linha |
|---|---|---|
| "começam antes" | **Sim, mas não no tempo.** | Ninguém sai antes do verde (0 ms). Os rivais largam a 177–180 km/h e 80–104 m à frente; o jogador sai parado. |
| "traçado muito fixo" | **Sim.** | O desvio entre rivais e entre voltas é de **0,00 a 0,01 m**: todos fazem a mesma linha, sempre. |
| "não desviam" | **Sim, de carro parado ou lento.** | Com o jogador parado na linha, um rival bate a 117 km/h. Outros dois ficam 44 s parados atrás e não passam. Lado a lado, eles respeitam. |
| "empurram" | **Sim, de lado.** | De 0,7 a 2,3 toques por volta, nenhum por trás. Todos são o rival cruzando a frente do jogador quando ataca ou volta para a linha. |
| "passam reto" | **Em parte.** | Com o jogador parado numa curva, os 3 rivais encostam nele e depois passam empurrando. Sozinhos, não saem da pista (0 saídas em 9 corridas). |
| "freiam sem consequências" | **Não há freada impossível.** | A freada máxima do rival é a mesma do jogador (21,8 × 21,7 m/s²). Há uma freada inesperada por volta por rival, de 0,4 a 0,6 g. "Sem consequência" é outra coisa: o rival tocado não reage a nada. |
| mais bots, grid variado, mais vida | Pedidos novos | Hoje são 3 rivais fixos, o jogador sempre atrás deles e nenhuma reação, buzina, número nem fim de corrida. |

**O que não vale agora:** IA que aprende, rubber band, mudar a física do carro, piloto novo,
grid com mais de 8 carros. Também ficam de fora o dano visível e a volta de apresentação.

## O que já temos (arquivo:linha)

| O quê | Onde | Para a fase 2 |
|---|---|---|
| Rivais nascem lançados: `carro.vx = v[i] * 0.8`, 40–64 m depois da linha | `v4/rivais.ts:87`, `RIVAIS` em `:53` | **A causa da largada injusta.** Trocar por grade parada. |
| Jogador nasce 40 m antes da linha, parado | `v4/mundo.ts:75` (`atras = 40`) | A grade nova parte daqui. |
| Rivais congelados até o verde (`!segura`) | `v4/jogo.ts:514` | Já é justo no tempo; manter. |
| Três rivais fixos, tempos `temposDosRivais(nivel, ref, RIVAIS.length)` | `v4/jogo.ts:460`, `v4/ritmo.ts:115` | O `n` já é parâmetro: basta pedir até 7. |
| O jogador entra na percepção como mais um `Corredor` | `v4/jogo.ts:533` (`passoRivais(..., [w])`), `v4/rivais.ts:117` | A percepção já vê o jogador; o problema está nas regras. |
| Percepção: 60 m à frente, mesma faixa se \|Δlado\| < 2,2 m (centro a centro) | `v4/disputa.ts:37`, `:39`, `:400` | Curta para um carro parado a 160 km/h e cega para carro atravessado. |
| Seguir: teto `√(vF² + 2·6·gap)` | `v4/disputa.ts:41`, `:561` | Supõe que o da frente anda; parado, o rival não para a tempo. |
| Ataque segue o alvo sem olhar o terceiro carro | `v4/disputa.ts:438` (`lugar(o, ladoAtaque)`); `fecha` só no começo, `:477` | **Causa dos toques de lado no jogador.** |
| Lado a lado: 2,4 m entre centros, só com sobreposição | `v4/disputa.ts:56`, `:533-547` | Funciona (0 toques no teste); a folga é pequena para carro de lado. |
| Resgate só com a pista livre atrás do ponto | `v4/rivais.ts:130-132`, `v4/disputa.ts:584` | Com o jogador parado ali, o rival espera para sempre. |
| Personalidade: constância, erro, agressão; erros com correção `alivia: 0.8` | `v4/disputa.ts:285-289`, `:256-273` | Base do traçado variado e do "erro crível". |
| Rival tocado: só `cautela` de 2 s | `v4/disputa.ts:595` | Sem som, gesto nem consequência visível. |
| Etiqueta com o nome do rival (sprite) | `v4/render3d.ts:715`, `:993` | Nomes já existem; números, não. |
| Luz de freio do rival com `ax < -3` | `v4/render3d.ts:733` | Já acende nas freadas inesperadas. |
| Trânsito instanciado: 2 chamadas para todos os carros | `v4/trafego3d.ts:2`, `:45-56` | Caminho barato se 7 rivais estourarem o teto. |
| Semente por corrida, sem `Math.random` no NPC | `v4/disputa.ts:143-154`, `v4/jogo.ts:463` | Grid sorteado e reação na largada vêm daqui. |
| Medidas da C2/C3 | `PROTOTIPO-V4.md`, seção "Rivais que disputam e batida entre carros" | Nenhuma tinha o jogador encostando: "os rivais desviam dele". |

## Estudo (com fontes)

Medições deste estudo:

- **Simulação:** a mesma física e o mesmo laço do jogo, em
  `anexos/12-medir.test.ts.txt`. Resultado em `anexos/12-medidas.json`.
- **Navegador:** a largada foi conferida pelo `__v4` no dev server 5174, na Serra longa,
  com CARCARÁ e rivais páreo.

Para comparar com uma pessoa, o "jogador dono" é um piloto a 86% do pneu. Ele freia 25 m
antes, anda 1,2 m fora da linha e segue quem vai na frente sem bater. A volta sai em
68,3 s; o ouro é 64,3 s. Assim ele fica mais lento e com outra linha, como alguém
aprendendo. Os rivais páreo são pedidos contra esse tempo, como o jogo faz com o recorde.

### 1. Largada

No navegador, com o gás no fundo desde o começo (reação zero):

| Instante | Jogador | ROCHA | VIDAL | KATO |
|---|---|---|---|---|
| Luzes acesas (0 a 3,68 s) | −40 m, 0 km/h | +40 m, 180 km/h | +52 m, 179 km/h | +64 m, 177 km/h |
| Verde (3,68 s) | −40 m, 0 km/h | 40,2 m | 52,2 m | 64,2 m |
| Verde + 2,3 s | −16 m, 72 km/h | 161 m, 196 km/h | 172 m | 183 m |

- **Ninguém sai antes do verde: 0 ms.** As posições não mudam enquanto as luzes estão
  acesas (`jogo.ts:514`).
- **Mas os rivais saem lançados.** No simulador, a 500 m da linha, o jogador está
  **6,0 / 6,2 / 6,3 s** atrás de cada rival na Serra e 4,9 / 5,3 / 5,8 s no Autódromo.
- **De onde vem a diferença:** a velocidade inicial sozinha vale **4,3–4,4 s** (Serra) e
  3,8 s (Autódromo). O resto vem dos 80–104 m de vantagem na grade.
- **O efeito:** os rivais páreo andam no ritmo do recorde do jogador (de +0 a +0,8 s por
  volta), então essa diferença nunca fecha. Nas 3 corridas "dono, grade de hoje", o
  jogador **não encostou em nenhum rival** (0 toques). Ele só os vê de longe.

### 2. O jogador na percepção

A percepção já enxerga o jogador: `passoRivais` recebe o mundo como mais um `Corredor`.
As falhas estão em três regras.

**a) Carro parado ou lento na frente.** O jogador está parado e atravessado (35°) numa
reta da Serra, e os 3 rivais chegam de trás:

| Jogador parado | Toques | Pior toque | Passou? | Esperou atrás |
|---|---|---|---|---|
| Na linha de corrida | 4 (KATO) | **32,6 m/s (117 km/h)** | só KATO, empurrando | ROCHA e VIDAL: **44 s** (até o fim do teste) |
| 2 m fora da linha | 1 (KATO) | **44,2 m/s (159 km/h), sem frear** | todos | 0 |
| Na curva mais fechada (R 21 m) | 6 (KATO e VIDAL) | 11,9 m/s | todos, empurrando (folga 0 m) | ~10 s cada |

As causas no código:
- **Percepção curta.** São 60 m (`disputa.ts:37`), mas a 45 m/s, freando a 6 m/s², o rival
  precisa de 169 m para parar.
- **Teto de seguir.** Supõe que o da frente está andando (`:561`).
- **Mesma faixa.** É decidida pelo centro dos carros, com \|Δlado\| < 2,2 m (`:39`). Um
  carro atravessado ocupa mais de 2,2 m de lado, então a 2 m da linha o rival não freou.
- **Não há regra de desvio.** O ataque só começa na reta e com curva a até 300 m
  (`:444-445`). Atrás de um carro parado, o rival espera.
- **O resgate nunca vem.** Ele só acontece com a pista livre atrás do ponto (`:584`), e o
  jogador parado está justamente ali.

**b) Em corrida.** A grade é parada e intercalada com o jogador (o que a fase 2 propõe),
o jogador é o "dono" e são 3 voltas na Serra:

| Corrida | Toques por volta | Rival por trás | Lado a lado | Rival à frente e de lado |
|---|---|---|---|---|
| 3 páreo, sementes 1/2/3 | 1,0 / 2,3 / 0,7 | **0** | 1 / 2 / 1 | 2 / 5 / 1 |
| 3 difíceis, semente 1 | 1,7 | 0 | 1 | 4 |
| 7 páreo, sementes 1/2 | 1,0 / 2,3 | 0 | 1 / 2 | 2 / 5 |

- **Os rivais nunca batem por trás do jogador.** Nos 17 toques das 4 corridas com
  3 rivais, o rival está 0,7–6 m à frente e 1,3–2,8 m de lado.
- **A direção do toque:** em 11 dos 17, o rival se movia **na direção do jogador**
  (0,2–13,5 m/s de lado). Nos outros 6 ele já se afastava, e quem encostou foi o jogador.
- **De onde vêm:** em 9 dos 17, o rival estava em `ataca`, seguindo o carro atacado
  (`disputa.ts:438`) sem olhar o jogador ao lado. Nos outros 8 ele voltava para a linha
  (`lado`/`livre`, `deslocAlvo` 0). O dono vê isso como "empurram" e "fecham a porta".

**c) Lado a lado, emparelhado antes de uma curva:**
- **Jogador por dentro:** 0 toques, folga mínima de 1,10 m.
- **Jogador por fora:** 0 toques, folga mínima de 0,85 m.

O rival respeita. A regra que falta é para o carro que **não** está emparelhado.

### 3. Traçado

Cada rival correu sozinho na Serra, 3 voltas limpas depois da primeira, com amostras a cada 10 m:

| Medida | Hoje |
|---|---|
| Desvio do lado **entre rivais** no mesmo ponto | **0,00 m** (máximo 0,04 m) |
| Desvio do lado **entre voltas** do mesmo rival | **0,00 / 0,00 / 0,01 m** |
| Distância média da linha de corrida (erro do piloto) | 0,45 m (p95 1,76 m), igual para todos |
| Largura do asfalto | 12 m |

Todos seguem a mesma `linhaGuardada` com deslocamento zero. A personalidade muda só a
velocidade por curva (constância de 0,3% a 1,5%), nunca o lado. Por isso o dono vê um
"trem" na mesma linha.

### 4. Freada

Uma freada conta como inesperada quando a aceleração média em 50 ms fica abaixo de
−4 m/s² e o perfil do rival não pede freada nos 30 m seguintes. Sem esse filtro, 27 de
29 freadas "estranhas" eram só o piloto antecipando a curva (`piloto.ts`, `antes`).

| Corrida | Inesperadas por rival e volta | Com o jogador a < 1 s atrás (3 voltas) | Pior com o jogador atrás | Causas |
|---|---|---|---|---|
| Grade parada, 3 páreo (×3 sementes) | 1,0–1,1 | 3–4 | **−5,3 m/s²** | seguir outro rival 5–7, fora da linha atacando 1–2, erro 0–1 |
| Grade parada, 7 páreo (×2) | 1,7–1,8 | 3–4 | −5,3 m/s² | seguir 28–31 (pior −16 m/s², num trem de 4 carros), erro 1–3 |
| Grade de hoje, 7 páreo | 3,1 | 16 | −8,2 m/s² | seguir 50, fora da linha 12 |

- **Freada máxima** em curva normal: rival −21,8 m/s², jogador −21,7 m/s². O rival não
  freia mais forte que o carro do jogador consegue.
- **Pior erro "frear tarde":** de −7,3 a −10 m/s², 0 a 1 por corrida.

**Não há freada impossível.** O que o jogador encontra são freadas de 0,4 a 0,6 g sem
curva, uma por volta por rival. Elas vêm de três lugares:
- o rival seguindo outro;
- o ataque por fora (perde velocidade fora da linha, `disputa.ts:319-333`);
- a correção do erro (`alivia: 0.8`, `:286-288`, alvo a 80% por até 3,5 s na saída da
  curva).

Com 7 rivais em trem, as freadas por seguir crescem (pior −16 m/s²). Por isso "mais bots"
e "não frear do nada" andam juntos.

"Freiam sem consequências, como se eu não existisse" combina com outra medida: **o rival
tocado não muda nada visível** (`tocou` só liga 2 s de cautela). Ninguém buzina, ninguém
balança, ninguém perde posição por ter freado na frente.

### 5. Orçamento de desenho (7 rivais)

O teto é de 8 chamadas por carro e 150 por quadro, com pico de 180 (`CONSOLIDACAO.md`, C1 e
C6). O trânsito mediu no `PROTOTIPO-V4.md`:

| Modo | Chamadas, média (pico) | Quadro mediano / p95 com a CPU 4× |
|---|---|---|
| Contra o relógio | 85 (124) | 8,2 / 16,0 ms |
| 3 rivais páreo | 109 (148) | 15,2 / 22,8 ms |
| 7 rivais, **estimativa** | ~145 (~184) | não medido |

- **Cada rival** no navegador tem **9 objetos desenháveis**: 8 malhas mais o sprite do nome.
  Isso já passa 1 do teto de 8.
- **7 rivais** dariam +36 chamadas sobre a média com 3. O pico estoura 180 quando todos
  aparecem, e o retrovisor desenha os rivais de novo.
- **Física:** 3 rivais custam ~0,1 ms por quadro (C2/C3). Com 7, a estimativa é ~0,25 ms.
  A percepção é O(n²) a 20 Hz (8×8 = 64 pares) e as colisões são 28 pares a 240 Hz:
  barato perto do desenho.

## O que é ruim, caro ou desnecessário

- **Grade parada traz um risco novo.** Oito carros saindo juntos na primeira curva é onde
  o jogo mais vai bater. As regras novas (2 e 3 do plano) precisam valer antes de liberar
  7 rivais. Na ordem certa, isso é barato; fora de ordem, a primeira curva vira um
  engavetamento.
- **Desvio de carro parado** é a regra mais delicada: precisa escolher um lado que caiba
  e não rodar o carro na curva. A mais simples reaproveita o ataque (`lugar`, `fecha`,
  `cabeAdiante`), liberado também na curva com velocidade de lado baixa (`vCurva`). Não
  vale escrever um planejador de trajetória.
- **Traçado variado custa tempo de volta.** Andar fora da linha é mais lento, e a
  `alvoDaMente` já cobra isso. Com ±0,6 m na entrada e no ápice, a estimativa é de
  0,05–0,2 s por volta, o que mexe na tabela do `ritmo.ts`. É preciso medir e, se passar
  de 0,1 s, compensar no fator, não num elástico.
- **7 rivais e o teto de desenho.** Se a medida passar de 150 de média, o caminho é desenhar
  os rivais como o trânsito, instanciados. Mas instanciado eles perdem a garagem (pintura
  e peças) e as rodas esterçando. Não vale antes de medir. A outra saída é **tirar o sprite
  do nome** (1 chamada por rival) e pôr o nome no HUD (item 7.1).
- **"Comemoração no fim" pede um fim de corrida.** Hoje a V4 não tem corrida de N voltas
  com ordem de chegada (só o trânsito tem 3 voltas). É o item mais caro da "vida" e o
  primeiro a cortar.
- **Desnecessário:** buzina como som novo gravado (sintetizar no `som.ts`, como os outros);
  números pintados na carroceria (vai na etiqueta); câmera de replay da chegada.

## Fronteiras com as outras frentes

| Frente | Encosta em | Combinado |
|---|---|---|
| Modo Trânsito (sessão ativa) | `jogo.ts`, `lobby.ts`, talvez `rivais.ts` (`colisoes`, `CONTATO`) | Só entrar em `jogo.ts` e `lobby.ts` depois do commit deles. `rivais.ts`/`disputa.ts`: não mudar a assinatura de `colisoes`, `contato` nem `CONTATO`, que o trânsito usa. |
| Online (06, E2) | `jogo.ts:796` monta rivais com os jogadores remotos; grade ≤ 4 (C1) | Sem NPC online. A grade variada e os 7 rivais valem só offline; a sala continua com a grade dela. |
| Lobby (03, D1) | escolha de rivais | Nova linha "Rivais: 3 / 5 / 7" e "Largada: sorteio / pole / meio / último" no mesmo padrão das outras (`lobby.ts`, `salvos.ts`). |
| Otimização (04) e B1 | 8 chamadas por rival | Medir antes e depois com a CPU 1× e 4×. Se estourar, ver "O que é ruim". |
| Piloto e medalhas (C1) | `piloto.ts`, `ritmo.ts` | Não mexer no piloto. Se o traçado variado custar mais de 0,1 s por volta, corrigir o fator em `ritmo.ts`, sem mexer nas medalhas. |
| Batida (09, C3) | reação a toque | Usar o evento `novo`/`tipo` que já existe (`jogo.ts:538-547`); sem física nova. |

## Recomendação (em ordem, menor passo útil primeiro)

Cada passo é um commit e tem número antes e depois. "Mudança mínima" é o que resolve a
queixa e mais nada.

1. **Largada justa e grade variada** (`rivais.ts`, `jogo.ts`, `largada.ts`).
   - **Grade parada.** Os rivais nascem com `vx = 0` numa grade de 2 colunas (±2,6 m),
     8 m entre filas, atrás da linha. O jogador ocupa uma das casas.
   - **Casa do jogador.** Sai da semente (`hashSemente(semente, "grid")`) ou da escolha no
     lobby (sorteio / pole / meio / último). O padrão é sorteio.
   - **Reação dos rivais.** Cada rival sai depois do verde com uma reação de 0,15–0,35 s,
     sorteada pela semente da mente. Antes disso ninguém anda (já é assim).
   - **Meta.** A 500 m, o atraso do jogador cai de 6,0–6,3 s para menos de 0,5 s. No
     navegador, 0 ms antes do verde.
2. **Não cruzar a frente de ninguém** (`disputa.ts`).
   - O teste do `fecha` passa a valer a cada passo, para **qualquer** movimento lateral:
     ataque, defesa e volta para a linha.
   - A zona protegida vai de −(comprimento + 3) a +(comprimento + 3) m e cobre o canto da
     frente.
   - A separação lateral passa a usar a largura dos dois carros + 0,6 m (2,5 m no
     CARCARÁ), em vez de 2,4 m fixos.
   - **Meta.** Toques no jogador com o rival vindo de lado: de 0,7–2,3 para menos de 0,3
     por volta.
3. **Ver e desviar de carro parado ou lento** (`disputa.ts`).
   - **Alcance.** A percepção à frente vira `max(60, v²/(2·6) + 20)` m.
   - **Faixa pela forma.** A mesma faixa passa a contar a meia-largura projetada de cada
     carro: um carro atravessado ocupa mais.
   - **Desvio.** Se o da frente anda a menos da metade da velocidade dele, ou abaixo de
     10 m/s, o rival escolhe o lado que cabe (`lugar` + `fecha` + `cabeAdiante`), na reta
     ou na curva, com `vCurva`.
   - **Resgate.** Parado atrás de alguém parado, o rival passa a desviar devagar. O resgate
     continua como está.
   - **Meta.** Jogador parado na linha, na reta e na curva: 0 toques acima de 2 m/s e os 3
     rivais passam em menos de 5 s.
4. **Freada sem susto** (`disputa.ts`).
   - **Seguir.** O teto passa a supor que o da frente também freia, com a freada vista nele
     a 20 Hz, e não só a velocidade.
   - **Correção do erro.** Vai de 80% para 90% e entra em rampa de 1 s. Se houver alguém a
     menos de 1 s atrás, ela vira só "tirar o pé", sem freio.
   - **Meta.** Freadas inesperadas com o jogador a menos de 1 s atrás: de 3–4 por corrida
     para no máximo 1, nenhuma abaixo de −4 m/s². O tempo dos erros continua entre 0,3 e
     2,4 s.
5. **Traçado com personalidade e por volta** (`disputa.ts`).
   - **Deslocamento por curva.** A cada volta e em cada curva, a semente sorteia um
     deslocamento suave em 3 pontos (entrada, ápice e saída), no máximo ±0,6 m, dentro de
     `lim`.
   - **Viés por rival.**
     - ROCHA mergulha tarde: entrada por fora, ápice +0,4 m para dentro.
     - VIDAL fica quase na linha (±0,2 m).
     - KATO abre a saída.
   - **Custo.** O custo em tempo é o da `alvoDaMente`.
   - **Meta.** Entre rivais e entre voltas, 0,3–0,6 m. Nenhuma saída nem muro a mais em
     9 corridas. O tempo de volta muda menos de 0,1 s.
6. **Até 7 rivais** (`rivais.ts`, `jogo.ts`, `lobby.ts`, `render3d.ts`).
   - **Lista.** `RIVAIS` passa a ter 7 nomes, pinturas e jeitos.
   - **Lobby.** Escolha de 3, 5 ou 7 (padrão 3).
   - **Tempos.** `temposDosRivais(nivel, ref, n)` com espaço de 0,3 s, para o mais lento dos
     7 não ficar 2,4 s atrás.
   - **Orçamento.** Medido com 7 na Serra, CPU 1× e 4×. Se passar do teto, primeiro tirar o
     sprite do nome; depois instanciar.
7. **Mais vida, do mais barato ao mais caro.**
   1. Número em cada rival (na etiqueta: "7 ROCHA") e uma faixa de posições no HUD
      (P1–P8, com a diferença para os vizinhos).
   2. Reação a toque: buzina curta sintetizada no `som.ts`, luz de alerta piscando 1 s e,
      por 8 s, a agressão do rival tocado sobe 0,2. Determinístico.
   3. Erro crível mais visível: travar roda na freada tarde (fumaça ou marca, que já existem
      no jogador) e o "zebra" que levanta poeira. O custo por erro vai para 0,5–3 s.
   4. Fim de corrida: 3 voltas com ordem de chegada no HUD. Quem chega na frente do jogador
      buzina e ziguezagueia na volta lenta.

## Prompt para a sessão de implementação

```
Repo C:\Users\guiva\Downloads\Autohub, branch feat/autodash-v3-mundo-e-modos, código em
web-garagem/src/game/autodash/v4/. Dev server já roda em http://localhost:5174 (não suba
outro; não mexa na 4174). Leia docs/specs/autodash/estudos-v5/12-bots.md inteiro e use o
script anexos/12-medir.test.ts.txt (copie para fora do repo, renomeie para .test.ts e rode
com `npx vitest run --root . --dir <pasta>` em web-garagem) para medir antes e depois.

Faça, em commits separados e nesta ordem, os passos 1 a 7 da "Recomendação":
1. largada justa (grade parada, ninguém antes do verde, reação dos rivais pela semente) +
   grid variado (sorteio por semente ou escolha no lobby);
2. não cruzar a frente de ninguém (fecha a cada passo, para todo movimento lateral);
3. ver e desviar de carro parado/lento (alcance pela velocidade, faixa pela forma, desvio);
4. freada sem susto (teto supõe freada do da frente; correção do erro mais branda);
5. traçado por personalidade e por volta (±0,6 m, dentro da pista);
6. até 7 rivais, escolha no lobby, dentro do orçamento medido;
7. mais vida: números e posições, reação a toque, erro crível visível, fim com buzina.

Regras: sem rubber band; sem Math.random nem performance.now no NPC (tudo pela semente);
sem IA que aprende; npm só; dependência nova pede ADR; não editar engine.ts antigo nem
legacy/; não mudar a assinatura de colisoes/contato/CONTATO (o trânsito usa); jogo.ts e
lobby.ts só depois do commit da sessão do trânsito.

Feito quando:
- cada queixa tem número antes e depois numa tabela (largada a 500 m; toques no jogador por
  volta e por tipo; jogador parado na reta e na curva; desvio do traçado entre rivais e entre
  voltas; freadas inesperadas com o jogador < 1 s atrás);
- com 7 rivais na Serra o quadro fica dentro do teto (≤ 150 chamadas de média, pico ≤ 180,
  e o tempo do quadro), medido normal e com a CPU 4× mais lenta;
- `npm run build`, `npm run lint` (sem erro novo) e `npx vitest run src/game/autodash/v4`
  passam em web-garagem, com testes novos para: ninguém antes do verde, grade determinística
  pela semente, desvio de carro parado, não cruzar a frente, traçado dentro da pista e
  diferente entre voltas, 7 rivais sem preso nem resgate em 3 voltas;
- PROTOTIPO-V4.md ganha a seção com as tabelas e uma seção "Em aberto".
Commits `tipo: descrição` em português, terminando com
`Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. git add só dos seus arquivos e
confira o git diff --staged. Sem push, PR, merge ou troca de branch. A diversão quem aprova
é o dono.
```

## Registro

- 06/12/2026 03:10 · Arquivo criado: diagnóstico das 6 queixas com medidas (simulação e
  `__v4` no navegador), plano em 7 passos e prompt. Script e números em `anexos/12-*`.
