# NPCs: rivais de corrida (offline e online) e engenheiro de feedback
Status: concluído

## Propósito e veredito

**Para que serve no jogo.** Hoje a V4 tem três rivais que andam sozinhos na linha e não
enxergam ninguém (`rivais.ts`). Eles servem de alvo para alcançar, não de adversário. O
estudo responde a duas perguntas: (a) o que falta para o rival *disputar* (defender,
atacar, andar lado a lado, errar de um jeito crível) com a mesma física do jogador, e
(b) se um "engenheiro" que lê a telemetria e diz onde o dono perdeu tempo vale a pena.

**Vale o tempo e os tokens?**

| Item | Veredito | Por quê |
|---|---|---|
| Engenheiro de feedback (uma frase depois de cada volta) | **Sim, primeiro** | O cálculo já existe e foi conferido contra as voltas do dono (`analisar-voltas.test.ts`). Falta só trazer para o jogo. É o menor custo com o maior ganho. |
| Subir o teto do piloto automático | **Sim, e isso bloqueia o resto** | Medido: na Serra o piloto mais rápido faz 44,03 s (a 92%). A 96% ele fica **mais lento** (44,85 s) e a 100% sai da pista (53,3 s, voltas inválidas). Sem isso, nenhum rival chega a "±1 s do dono". |
| Rival que enxerga os vizinhos (não bate à toa, segue, ataca, defende, lado a lado) | **Sim, simples** | Regras por estado, decididas a 20 Hz, sobre o piloto que já existe. Sem planejador e sem aprendizado de máquina. |
| Personalidade e erros críveis | **Sim, como parâmetros** | São quatro números por rival, e o erro é um "pedido errado" ao piloto (frear tarde, gás cedo). O que acontece depois é a física que faz. |
| Rubber band (rival que acelera ou freia pela distância até o jogador) | **Não** | O dono pediu justiça. A dificuldade se ajusta *entre* corridas, à vista do jogador, e não durante a corrida. A única ajuda permitida é o erro sob pressão (abaixo). |
| IA que aprende (GT Sophy, Drivatar) | **Não** | Exige dias de treino em GPU ou um serviço na nuvem, e infraestrutura é custo zero. A física daqui é simples o bastante para regras darem conta. |
| Rivais no online | **Depois, e da frente 6** | O NPC roda no PC de quem hospeda, com o mesmo código, e vai para os outros como um carro remoto. Não vale antes de o online existir. |
| Voz sintetizada no engenheiro | **Opcional, por último** | `speechSynthesis` vem no navegador (zero dependência), mas a voz pt-BR muda de máquina para máquina. O texto na tela basta para provar o valor. |

## O que já temos (arquivo:linha)

Código (branch `feat/autodash-v3-mundo-e-modos`, commit `a2cee5a`, 05/12 00:40):

- `v4/rivais.ts:29-33`: três rivais fixos (ROCHA 86%, VIDAL 83%, KATO 80% da
  aderência), que nascem 160, 520 e 1000 m adiante, já andando (`:44`, largada lançada).
- `v4/rivais.ts:38-50`: `novosRivais` monta **uma** `linhaDeCorrida` e um `perfil` por
  fator. O piloto recebe `alvo: (_w, k) => v[k]`, que é o gancho natural para a
  personalidade: o alvo pode olhar o mundo.
- `v4/rivais.ts:62-75`: `passoRivais` usa a mesma física do jogador (`passoCarro`), o
  mesmo vento, muro e superfície, e um resgate depois de 2,5 s parado ou rodado.
- `v4/rivais.ts:98-124`: `colidir`, com dois círculos por carro, impulso e giro.
  `jogo.ts:422-430` chama `colidir` entre todos os pares, a 240 Hz.
- `v4/piloto.ts:140-154`: `comandar`, com perseguição pura pela direção da velocidade
  (`ver = 4 + 0,3·v`), alvo de velocidade lido um pouco adiante e freio proporcional ao
  excesso (`(v − vAlvo)/2,5`). **Não tem feedforward de curvatura** e só freia quando já
  passou do alvo: é daí que vem o teto.
- `v4/linha.ts:186-218`: linha de menor curvatura (refeita em 05/12). Custa **72 ms**
  por pista (medido no Node). `perfil` (`:236-270`) custa 0,8–1,3 ms por fator.
- `v4/telemetria.ts:11-27,93-102`: a volta gravada a cada 5 m com velocidade, gás,
  freio, volante, uso do pneu, tempo, lado e chão, mais `perdaPorTrecho` (perda acumulada
  contra outra volta). `telemetria.melhor` já fica salva por pista e carro
  (`jogo.ts:25,490`).
- `v4/__tests__/analisar-voltas.test.ts:18-46`: `voltaDoPiloto` (volta de referência do
  piloto, gravada igual à do jogo). Em `:62-85` fica `medir` (por curva: tempo, ponto de
  freada, entrada, mínima, saída, grama, "saiu de frente") e em `:87-101` fica
  `diagnostico` (as frases), mais o ranking "onde mais perdeu" em `:136-141`. **O
  engenheiro é isto, tirado da pasta de testes.**
- `v4/setores.ts`: as cores roxo, verde e amarelo por setor. Já são um feedback curto e
  bem aceito, e o engenheiro deve falar no mesmo tom.
- `v4/jogo.ts:450-460`: `vizinhos()` (rival mais perto à frente e atrás, em metros) e
  `:463` `somDoRival`. A percepção "quem está perto" já existe para o HUD e o som.
- Jogo 2D: `traffic/driver.ts:674-677` (`RachaDriver.freiaAte`: a velocidade máxima para
  ainda frear até o carro da frente, a fórmula que serve para o "não bater à toa") e
  `:561-564` (comentário: teto absoluto "sem isso vira rubber-band e a fuga fica
  impossível", a mesma decisão de projeto). `traffic/perfis.ts` mostra a personalidade
  como parâmetro sorteado por hash, sem `Math.random`, o que mantém a sequência
  reproduzível. É o padrão a copiar.

Medido nesta frente (Node, vitest 5.1; acerto padrão "Motor atrás + aderência"; sem
vento, porque `correr` não liga o vento; duas voltas lançadas; script em
`anexos/08-medir-pilotos.test.ts.txt`):

| Fator do piloto | 80% | 86% | 88% | 92% | 96% | 100% | 104% |
|---|---|---|---|---|---|---|---|
| Serra (s) | 45,81 | 44,83 | 44,52 | **44,03** | 44,85 | 53,31 (inválida) | 54,54 (inválida) |
| Autódromo (s) | 44,78 | 43,95 | 43,71 | 43,24 | **43,06** | 44,45 | 47,25 (inválida) |

- Serra a 96% com freada fixa de 16 m/s²: 44,11 s. A 100% com freada 12: 44,7 s, mas
  inválida ("frente" três vezes). **Mexer só no perfil não sobe o teto: o limite está no
  `comandar`.**
- Custo: 3 rivais = 4,3–4,6 µs por passo no Node (**1,4 µs por rival por passo**, ~1 ms
  por segundo de jogo). No navegador, `PROTOTIPO-V4.md` mediu ~18 µs por passo para os
  três mais o jogador (~4,5 µs por carro).
- Linha deslocada 2,5 m para um lado na volta inteira (presa à borda): 58,0–58,1 s
  contra 44,52 s a 88%. **Deslocar a linha de forma ingênua cria quinas e destrói o
  perfil.** O deslocamento para ultrapassar precisa ser local e suave (abaixo).

Dados do dono (`relatorios/voltas-2026-12-05.md`; `PROTOTIPO-V4.md`, "Serra com relevo,
chicane de verdade e piloto que anda"): o dono fez 43,73 s na Serra **antiga**, de 4 a 6 s
mais rápido que o piloto a 92% daquela época. Depois disso a linha passou a ser a de menor
curvatura e a própria Serra mudou (chicane fechada, curvas mais abertas, relevo). O piloto
a 92% caiu de 49,91 para 44,1 s e o ouro virou 43,9 s. **Ainda não existe volta do dono
na Serra nova.** Por isso o critério "±1 s do dono" depende de colher essas voltas antes
de mais nada.

## Estudo (com fontes)

### 1. Por que o piloto não passa de 92%

A perseguição pura (Coulter, CMU-RI-TR-92-01; comparação em [Snider, CMU-RI-TR-09-08](https://www.ri.cmu.edu/publications/automatic-steering-methods-for-autonomous-automobile-path-tracking))
corta para dentro da curva em proporção ao olhar à frente, e por isso o `perfil` em
`linha.ts:182` já supõe "~1,5 m de folga para dentro". Perto do limite do pneu isso tem
dois efeitos. Primeiro, o raio real fica menor que o da linha, e a frente satura ("frente"
nos avisos). Segundo, o freio só entra *depois* de passar do alvo (`piloto.ts:152`), com
0,3 m/s de tolerância e rampa de 2,5 m/s. Na prática ele chega ao ponto de freada rápido
demais por uns décimos de segundo. Os carros autônomos de corrida resolvem isso com
**feedforward** (o esterço que a curvatura pede, `atan(L·κ)`, mais uma correção pequena
do erro lateral, como no controlador do Stanley: [Hoffmann et al.](https://typeset.io/pdf/autonomous-automobile-trajectory-tracking-for-off-road-4kdtc5m23a.pdf))
e com um perfil de velocidade feito para frente e para trás, exatamente como o `perfil`
daqui ([Heilmeier et al., Vehicle System Dynamics](https://portal.fis.tum.de/en/publications/minimum-curvature-trajectory-planning-and-control-for-an-autonomo/):
volta a um décimo de um piloto humano usando 80% da aceleração disponível). Conclusão: a
linha e o perfil daqui já são os do estado da arte simplificado. O que falta é o
seguidor.

**Proposta (estimativa, medir):** `volante = atan(L·κ_linha(j)) + k·(erro lateral) +
deriva` com olhar mais curto, e frear quando `v > vAlvo(i + d)`, onde `d` é a distância
de frenagem até o próximo mínimo, em vez de esperar passar do alvo. O critério é ver os
tempos caírem sempre de 80% a 100% e a volta a 100% valer.

### 2. Disputa sem bater: o que os robôs do TORCS fazem

Os robôs do TORCS (o tutorial clássico do Bernhard Wymann e a [parte 6 da versão
comentada](https://godidier.github.io/drafts/torcs-ai-tuto-06.html)) fazem exatamente o
que cabe aqui, nesta ordem:
1. **Percepção barata:** cada carro guarda, para cada oponente, a distância ao longo da
   pista, o lado e a velocidade relativa, e só olha uma janela à frente e atrás
   (`FRONT_COLLDIST` e `BACK_COLLDIST`) com margem lateral de 1 m.
2. **Filtro de freio:** se o oponente à frente está na mesma faixa e a distância de
   frenagem não cabe, o carro freia. É o `freiaAte` do 2D.
3. **Ultrapassagem por deslocamento lateral** para o lado melhor (o de dentro da próxima
   curva), com o deslocamento crescendo e voltando aos poucos
   ([resumo](https://www.spaceelevatorwiki.com/wiki/index.php/TORCS_robot_driving)).
4. **Deixar passar** quem vem mais rápido atrás, que é uma checagem à parte.

Nada disso precisa rodar a 240 Hz. A decisão (estado e deslocamento alvo) pode rodar a
**20 Hz**, e a física e o `comandar` continuam a 240 Hz, seguindo o deslocamento com
limite de velocidade lateral. O artigo do [GT Sophy (Nature, 2022)](https://www.nature.com/articles/s41586-021-04357-7.pdf)
mostra o teto do que dá para fazer com aprendizado. Também mostra que o difícil não era a
volta rápida, e sim a etiqueta de disputa, que precisou de recompensas próprias. Aqui a
etiqueta vem de regras explícitas, que dá para testar.

**Regras propostas (o mínimo):**
- *Seguir:* carro à frente a menos de 60 m na mesma faixa (|Δlado| < 2,2 m):
  `vAlvo = min(vAlvo, vFrente + √(2·a·(gap − 6)))`.
- *Atacar:* mais rápido, gap < 25 m, a próxima curva a menos de 200 m e espaço
  por dentro (|lado_dentro − lado_outro| ≥ 2,6 m): desloca para dentro até 3 m, a no
  máximo 2 m/s de lado.
- *Lado a lado* (sobreposição |Δs| < 5 m): **nunca** mover o deslocamento na direção do
  outro carro. Quem está por fora aceita a linha de fora, e o `vAlvo` cai pela curvatura
  maior da faixa (fator `1 − k·|desloc|` só em curva, com `k` calibrado no teste).
- *Defender:* carro atrás a menos de 15 m e se aproximando, antes da zona de freada: um
  único movimento para dentro por reta. É a regra das corridas de verdade, e evita o
  zigue-zague, que é a coisa que o jogador mais odeia.
- *Ceder:* rival uma volta atrás abre para fora na reta (bandeira azul) quando o líder
  chega a 30 m.
- *Sair do resgate* (`rivais.ts:53-59`): só volta à pista se não houver carro a menos de
  40 m atrás. Hoje ele reaparece na linha, parado, na frente de quem vem.

O deslocamento é aplicado no piloto como `n_alvo = n_linha + desloc`, suavizado, com o
perfil da linha-base mais a penalidade em curva. A medição acima (linha deslocada inteira
= +13 s) mostra que não dá para pré-calcular "faixas" só deslocando e prendendo na borda.

### 3. Personalidade e erros críveis

O [Drivatar](https://www.gamedeveloper.com/design/how-forza-s-drivatar-actually-works)
do Forza começou imitando o ponto de tangência e a precisão de freada do jogador. No
Horizon 2 a equipe passou a priorizar "agressividade e vontade de cortar caminho" ([Xbox
Wire](https://news.xbox.com/en-us/2014/09/30/games-forza-horizon-2-drivatars/)) e
pôs uma camada de controle por cima para evitar comportamento estranho. A lição útil é
que o jogador percebe *personalidade*, não precisão. Quatro números por rival bastam:

| Parâmetro | O que muda | Exemplo |
|---|---|---|
| `ritmo` | o fator do perfil (depois que o teto subir) | 0,90–1,00 |
| `constancia` | o desvio do ritmo por curva, sorteado por volta | VIDAL 0,3%, KATO 1,5% |
| `erro` | a chance de um erro por volta | VIDAL 3%, KATO 30% |
| `agressao` | o gap para atacar, a margem lateral (2,6 → 2,1 m) e a defesa (0 ou 1 movimento) | ROCHA alto |

**Erro crível = pedido errado, física de verdade.** No começo da volta o rival sorteia
(semente fixa, como `traffic/perfis.ts`) se vai errar e onde. O erro é um destes:
*freia tarde* (o alvo da entrada de uma curva +6–10%, então ele alarga e põe a roda na
zebra ou na grama), *gás cedo* (o alvo da saída +8%, a traseira escorrega) ou *toca a
zebra* (o deslocamento de 1 m para dentro na tangência). O carro, o pneu e a grama fazem
o resto, e o jogador vê o erro acontecer, em vez de ver o rival "ficar lento".

**A única dificuldade dinâmica permitida: erro sob pressão.** Com um carro atrás a menos
de 1 s, a chance de erro do rival dobra. Isso premia quem chega perto, que é o que torna
a perseguição divertida. Não é rubber band: o rival não fica mais rápido nem mais lento
de acordo com quem está longe.

### 4. Dificuldade justa sem rubber band

O [balanceamento dinâmico de dificuldade](https://en.wikipedia.org/wiki/Dynamic_game_difficulty_balancing)
escondido (o rival que te espera) é o que o próprio jogo 2D já recusou
(`traffic/driver.ts:561-564`). O lugar certo do ajuste é **entre** corridas, à vista do
jogador:
- O `ritmo` de cada rival é uma fração do **tempo de referência** da pista no acerto: o
  recorde do jogador (`telemetria.melhor`), ou o ouro das medalhas se não houver recorde.
  O jogador escolhe "Rivais: tranquilos / páreo / difíceis", que dá referência +2,0 s,
  ±0,5 s e −0,5 s para o mais rápido do grupo.
- Depois da corrida, o jogo *sugere* (sem mudar sozinho): "Você venceu por 6 s. Subir os
  rivais?"
- Para isso, o `ritmo` precisa virar **tempo de volta**, não fator de aderência. Uma
  tabela por pista e acerto (fator → tempo, calculada nos testes como a tabela acima)
  converte um no outro. Isso só funciona se a curva for monótona, e hoje ela não é
  (item 1).

### 5. O engenheiro (NPC de feedback)

O [Crew Chief](https://github.com/Sparten/CrewChiefV4), o engenheiro de corrida que a
comunidade de simuladores usa, lê a telemetria do jogo e fala *pouco*: tempos, gaps e o
"carro à esquerda / livre", que é a função de spotter ([guia](https://simracingsetup.com/iracing/how-to-set-up-crew-chief-for-iracing/)).
O relatório daqui já sabe mais do que isso (ponto de freada, mínima, saída, grama, frente
saturada), mas tem 11 colunas e marca "frente no limite" em quase toda curva do dono,
porque ele pilota no teclado, com toques (`PROTOTIPO-V4.md`, "Como ele dirige"). Esse é
o ruído que o engenheiro **não** pode repetir.

**Desenho:**
- Ao fechar a volta, compara com a **melhor volta do próprio jogador** (`telemetria.melhor`)
  por curva, com `medir` (`analisar-voltas.test.ts:62-85`). Sem melhor volta, compara com
  a volta do piloto (`voltaDoPiloto`, calculada uma vez por pista e acerto, ~70 ms da
  linha mais ~30 ms de simulação, **estimativa**).
- Escolhe **uma** curva, a de maior perda, e **uma** causa: a primeira regra de
  `diagnostico` que bate, na ordem grama → freada → mínima → saída. "Frente no limite"
  fica de fora, a não ser que seja a única.
- Fala uma frase de até 90 caracteres: "Esquina: −0,42 s. Freou 30 m antes do seu
  melhor." Quando a volta foi a melhor, ou teve setor roxo, elogia a curva onde mais
  ganhou.
- Fica quieto quando a perda total é menor que 0,15 s, e nunca dá a mesma dica três
  voltas seguidas.
- **Spotter**, só com rivais: "carro à esquerda" ou "à direita" no HUD quando houver
  sobreposição (|Δs| < 5 m). Serve mais na câmera do capô e na de dentro do carro, onde
  o dono não vê o lado. A percepção é a mesma do rival (item 2).

## O que é ruim, caro ou desnecessário

- **CPU, com franqueza.** A física dos rivais é barata: ~1,4 µs (Node) a ~4,5 µs
  (navegador) por carro por passo. Com 7 rivais a 240 Hz são 7 × 4,5 × 240 ≈ **7,6 ms
  por segundo de jogo, ~0,13 ms por quadro a 60 fps** (0,8% do quadro). A decisão a 20 Hz
  com 8 carros (64 pares) dá alguns microssegundos por segundo. O `colidir` em pares a
  240 Hz são 28 pares com uma checagem de distância cada, também irrelevante.
  **O que custa de verdade:** desenhar cada carro (modelo, sombra, nome; frente 4),
  `linhaDeCorrida` (72 ms por pista: calcular uma vez e guardar, nunca por rival) e o som
  (hoje só o rival mais perto ronca, e isso deve continuar assim). Um NPC "inteligente"
  que simulasse futuros (MPC, árvore de manobras) a 240 Hz custaria de 100 a 1000 vezes
  mais e o jogador não perceberia a diferença.
- **O que o jogador não percebe:** precisão de linha de um rival a mais de 200 m, que
  regra o rival usa quando está fora da tela, se a decisão roda a 20 ou a 240 Hz, e o
  modelo de pneu do rival. **O que ele percebe:** rival que bate nele sem motivo, rival
  que zigue-zagueia na reta, rival que "espera" (rubber band), todos na mesma linha como
  um trem, rival que reaparece do resgate na frente dele e rival que nunca erra.
- **Arriscado:** subir o teto do piloto mexe no `comandar`, que também calcula as
  medalhas (`medalhas.ts`, ouro = piloto a 92% − 0,2 s) e é usado nos testes de critério.
  Os tempos das medalhas mudariam. Mantenha o `comandar` atual como `comandarV1` para as
  medalhas, ou recalcule as medalhas de propósito, com aviso ao dono.
- **Desnecessário agora:** voz sintetizada, rivais aprendendo com o fantasma do dono,
  rivais com carros diferentes (depende da frente 7) e mais de 5 rivais (a Serra tem 12 m
  de largura e 2 km).
- **A largada lançada com rivais espalhados** (`rivais.ts:30-32,44`) faz da corrida uma
  perseguição, não uma disputa. Largar do grid é da frente 3 (modo e lobby). Sem isso, o
  ataque e a defesa quase não acontecem.

## Fronteiras com as outras frentes

- **6 (online, PC do jogador como servidor):** o NPC roda **só no host**, com o mesmo
  código, e sai pela rede como mais um carro remoto, igual a um jogador. Para isso, o NPC
  não pode depender de nada da máquina local: sem `Math.random` (semente por corrida),
  sem `performance.now`, e a decisão a 20 Hz deve ser tirada do relógio da física. A
  percepção precisa enxergar carros remotos (posição interpolada) do mesmo jeito que
  enxerga rivais. Quem decide o formato do pacote e a frequência é a frente 6.
- **9 (física de batida):** hoje o contato é `rivais.ts:98-124`. Se a frente 9 trocar o
  modelo, a regra "não bater à toa" continua aqui (prevenção), e o que acontece na batida
  fica lá (consequência). O rival precisa ler `impacto` para reagir: aliviar depois de
  bater, ou desistir de atacar quem acabou de acertar ele.
- **3 (lobby):** escolher se haverá rivais, quantos (até 5), o nível (tranquilos, páreo,
  difíceis), largada do grid e a sugestão de subir o nível depois da corrida. A frente 8
  entrega os parâmetros, e a frente 3 entrega a tela.
- **4 (otimização):** os números de CPU acima são a contribuição desta frente. O custo de
  desenhar N carros é da frente 4.
- **7 (veículos) e 2 (customização):** um rival com outro carro precisa do `perfil` com o
  `def` dele (~1 ms) e da tabela fator → tempo por carro. A pintura dos rivais já é um
  índice (`rivais.ts:23`).

## Recomendação (em ordem, menor passo útil primeiro)

1. **Engenheiro de texto, depois de cada volta** (independe de tudo). Tirar `medir` e
   `diagnostico` de `analisar-voltas.test.ts` para `v4/engenheiro.ts`, comparar com a
   melhor volta e mostrar uma frase no HUD. O relatório de teste passa a importar dali.
2. **Colher 5 voltas do dono na Serra nova** (tecla Y). Sem isso, "±1 s do dono" não
   tem número.
3. **Subir o teto do piloto** (feedforward de curvatura e freio antecipado), com os
   tempos sempre caindo de 80% a 100% e a volta a 100% valendo. Decidir com o dono se as
   medalhas mudam.
4. **Ritmo em tempo de volta** (tabela fator → tempo) e os três níveis contra o recorde
   do jogador.
5. **Percepção e regras** (seguir, atacar, lado a lado, defender, ceder, resgate
   seguro) a 20 Hz, com deslocamento lateral suave. Spotter no HUD.
6. **Personalidade e erros** (4 parâmetros, semente fixa, erro sob pressão).
7. **Largada do grid** (com a frente 3) e **NPC no host** (com a frente 6), quando
   existirem.

## Prompt para a sessão de implementação

```
Projeto: AutoHub, AutoDash V4 (Three.js) em web-garagem/src/game/autodash/v4/, branch
feat/autodash-v3-mundo-e-modos. Leia antes: docs/specs/autodash/estudos-v5/08-npcs.md
(este estudo), PROTOTIPO-V4.md (seções "Rivais na pista" e "Serra com relevo") e o
código de v4/rivais.ts, v4/piloto.ts, v4/linha.ts, v4/telemetria.ts e
v4/__tests__/analisar-voltas.test.ts. Regras: sem dependência nova; física a 240 Hz
intocada (carro.ts); nada de Math.random no NPC (use semente); commits pequenos, um por
etapa; não mexa no que outra sessão deixou sem commit.

Etapa 1 — Engenheiro (v4/engenheiro.ts)
- Mova medir() e diagnostico() de analisar-voltas.test.ts para engenheiro.ts (funções
  puras), e faça o relatório importar dali (a saída dele não pode mudar: compare antes e
  depois).
- dica(atual: Volta, ref: Volta, curvas): { curva, perda, frase } | null. A ref é a
  melhor volta do jogador ou, sem ela, voltaDoPiloto a 92% (calculada uma vez por pista
  e acerto, fora do quadro).
- Ao fechar a volta (jogo.ts, fecharVolta), mostre a frase no HUD por 6 s, no estilo
  dos setores. Na melhor volta, elogie a curva onde mais ganhou.
Feito quando:
  a) teste: com as voltas do dono (o JSON que gerou relatorios/voltas-2026-12-05.md,
     ou uma fixture menor tirada dele), a curva da dica é a 1ª de "Onde mais perdeu" do
     relatório para cada pista e acerto;
  b) teste: perda total < 0,15 s → null; a mesma dica não sai 3 voltas seguidas;
     frase ≤ 90 caracteres; "frente no limite" só aparece se for a única causa;
  c) dica() leva < 2 ms numa volta da Serra (medido no teste);
  d) conferido no navegador numa volta de verdade (print do HUD).

Etapa 2 — Teto do piloto (v4/piloto.ts)
- Guarde o comandar atual (as medalhas e os critérios usam ele) ou recalcule as
  medalhas de propósito e registre no PROTOTIPO-V4.md.
- Novo seguidor: feedforward atan(L·κ_linha) + correção do erro lateral + deriva;
  freio antecipado (frear quando a distância de frenagem até o próximo mínimo do alvo
  acabar, não depois de passar do alvo).
Feito quando (teste, Serra e Autódromo, acerto padrão, COM vento):
  a) o tempo de volta cai sempre de fator 0,80 a 1,00 (passos de 0,04);
  b) a 1,00 as duas voltas lançadas valem, sem resgate;
  c) na Serra, a 1,00, a volta fica ≤ 43,6 s (hoje o melhor é 44,03 s a 0,92).

Etapa 3 — Ritmo e dificuldade
- Tabela fator → tempo por pista e acerto (gerada no teste, guardada como constante).
  Os rivais recebem um tempo alvo e a tabela devolve o fator.
- Níveis: tranquilos = referência + 2,0 s, páreo = referência ± 0,5 s, difíceis =
  referência − 0,5 s. A referência é o recorde do jogador naquela pista e acerto, ou o
  ouro se não houver recorde.
Feito quando:
  a) teste: rival pedido a T s faz T ± 0,3 s sozinho, com vento, para T entre o bronze e
     o tempo a 1,00;
  b) com as voltas novas do dono na Serra: rival a "páreo" fica a ±1 s do melhor tempo
     dele (teste com a fixture);
  c) nenhuma função do rival recebe a distância até o jogador, a não ser a percepção
     local (< 60 m); um teste garante que o vAlvo de um rival a 300 m do jogador não muda
     quando o jogador se move.

Etapa 4 — Disputa (percepção a 20 Hz + regras)
- Percepção: para cada carro (rivais e jogador), vizinhos a menos de 60 m à frente e
  20 m atrás com Δs, Δlado e Δv. Rode a cada 12 passos de física.
- Estados: seguir (freiaAte, como traffic/driver.ts:674), atacar (dentro da próxima
  curva, deslocamento ≤ 3 m, ≤ 2 m/s de lado), lado a lado (nunca na direção do outro;
  quem vai por fora perde vAlvo em curva), defender (1 movimento por reta, antes da
  freada), ceder (retardatário abre na reta) e resgate seguro (só volta sem carro a
  menos de 40 m atrás).
- Spotter: "carro à esquerda/direita" no HUD quando um rival se sobrepõe ao jogador.
Feito quando (teste, Serra, com vento, 5 rivais de ritmos espaçados em 0,3 s, largada
lado a lado em fila dupla, 10 voltas):
  a) contatos NPC×NPC com vn > 3 m/s: no máximo 1 nas 10 voltas; nenhum resgate;
  b) pelo menos 6 ultrapassagens entre NPCs (troca de ordem por Δs que dura > 3 s);
  c) dois NPCs de mesmo ritmo lado a lado na entrada da Curva da Ponte: passam sem
     contato > 2 m/s e cada um perde < 0,6 s contra a mesma curva feita sozinho;
  d) nenhum NPC muda a direção do deslocamento mais de 1 vez por reta defendendo;
  e) CPU no navegador com 5 rivais: física + decisão ≤ 0,3 ms por quadro no p95 (meça
     como no PROTOTIPO-V4.md).

Etapa 5 — Personalidade e erros
- Parâmetros por rival: ritmo, constancia, erro, agressao (veja a tabela do estudo).
  ROCHA agressivo, VIDAL constante, KATO erra.
- O erro é sorteado por volta com semente: freia tarde (+6–10% no alvo de entrada de uma
  curva), gás cedo (+8% na saída) ou toca a zebra (+1 m para dentro). A chance dobra com
  um carro a menos de 1 s atrás.
Feito quando (teste, 30 voltas sozinho):
  a) KATO erra 7–13 vezes, cada erro custa 0,5–3 s e nenhum termina em resgate;
  b) VIDAL tem desvio de tempo de volta < 0,15 s; KATO > 0,5 s;
  c) com um perseguidor a 0,8 s, a taxa de erro de KATO sobe (30 voltas com e sem);
  d) a mesma semente dá a mesma corrida (duas rodadas iguais, metro a metro).

No fim: atualize o PROTOTIPO-V4.md com os números medidos e o que NÃO foi conferido
(se disputar ficou divertido é o dono quem diz). Lint, build e todos os testes passando.
```

## Registro

- 05/12/2026 00:38 · arquivo criado; li o README, o COORDENACAO (1º passe), rivais,
  piloto, linha, telemetria, analisar-voltas, setores, jogo (rivais) e traffic/driver e
  perfis.
- 05/12/2026 00:41 · medi o piloto de 80% a 104% na Serra e no Autódromo e o custo dos
  rivais (script em `anexos/08-medir-pilotos.test.ts.txt`; só a 2ª rodada ficou salva, a
  1ª está nos números da tabela).
- 05/12/2026 00:50 · estudo, fronteiras, recomendação e prompt escritos; status
  concluído.
