# Pistas mais longas (frente 11)
Status: concluído e implementado (05/12; ver `PROTOTIPO-V4.md`, "Pista longa: Circuito do Planalto")

## Propósito e veredito (vale a pena? o quê, sim; o quê, não)

O dono pediu pistas mais longas. Ele gostou da Serra de 3,5 km, com a reta de 1,1 km e o
relevo. Antes disso já tinha pedido curvas mais abertas, para ultrapassar e se sentir no
controle. Pista mais longa serve para três coisas: mais tempo de velocidade alta, mais
lugares para passar um rival e uma volta que não se decora em cinco tentativas.

**Vale, numa medida só: uma pista nova de 5 a 6 km. Estender a Serra, não.**

- **Até ~6 km cabe sem pesar** (medido; tabela abaixo). Com a Serra escalada a 5,2 km o
  quadro ficou igual (7,6 ms de mediana, 128 fps; 16 ms com a CPU 4× mais lenta). O que
  cresce é o tempo de montar a pista: 0,65 s → 1,0 s (CPU normal) e 3,0 s → 4,8 s (CPU 4×).
- **Acima de 7 km já passa de algum teto.** A 7 km o pico foi de 184 chamadas de desenho
  (o teto da decisão C6 é 150, pico 180). Montar a pista leva 1,6 s. O piloto da tabela de
  ritmo não deve fechar as 3 voltas a 60% (limite de 400 s em `ritmo.ts:56`;
  estimativa a 7 km, medido a 10,5 km). Nada disso é muro;
  são consertos pequenos. Mas a 7 km a volta passa de 2 min, e a reta do traçado fica
  maior que a velocidade máxima do CARCARÁ (278 km/h) aproveita.
- **Pista nova, não Serra estendida.** Estender a Serra muda o id outra vez: o dono perde
  o recorde dele (64,79 s), o teste "páreo contra o dono" (`ritmo.test.ts`) perde a
  referência, e, como as retas livres fecham a volta, qualquer trecho novo muda a Reta
  Principal de que ele gostou (medido: de 1,18 km para 1,4–1,7 km). Uma pista nova custa
  o mesmo em medalhas, fantasma e piloto e não tira nada do que existe.
- **Touge ponto a ponto continua fora** (`01-cenarios.md`): pista aberta mexe em
  cronômetro, fantasma, rivais e terreno. O pedido é "mais longa", não "de ida".

**Recomendação: o Circuito do Planalto, 5,43 km**, no ambiente da Serra, com a reta de
1,18 km, uma segunda reta de 0,8 km, três freadas fortes para passar e duas curvas longas
de raio 160 e 220 m para andar lado a lado. Os pontos de controle estão na seção
"Recomendação" e foram conferidos (fecha, não se encosta, cabe no chão de 6 km).

Dois consertos vão junto, porque a pista nova bate neles. Os dois foram achados medindo:
1. **Volta fantasma de 0,06 s** quando a soma das amostras passa do comprimento da pista
   (detalhe em "O que é ruim"). Com o Planalto isso acontece (+1,31 m).
2. **Placas de patrocínio**: uma malha, uma textura e uma chamada a cada 90 m de reta.
   É o que faz as chamadas crescerem com o comprimento.

## O que já temos (arquivo:linha)

Caminhos em `web-garagem/src/game/autodash/v4/`, cópia de trabalho de 05/12 (a D3 está
mexendo em `pista.ts`, `cenario.ts`, `render3d.ts` e `jogo.ts`; as linhas podem andar).

- **Traçado por peças:** `pista.ts:19-21` (`reta`/`arco` com `alt`). As duas retas livres
  fecham a volta sozinhas (`montarPista`, `pista.ts:170-190`). Toda pista nova é só uma
  lista de peças. A Serra longa: `pista.ts:99-139` (commit `951e99e`).
- **Relevo:** rampa entre as alturas das peças, alisada por três médias de 80 m
  (`pista.ts:226-255`). Física, linha e câmera já leem `z`, `inclina` e `kv`.
- **Terreno:** `terreno.ts:39-99`. Uma malha de 8 m em volta da caixa da pista, mais
  320 m de margem. Cada nó percorre a pista a cada 4 m (`:56-63`), então o custo cresce
  com a área da caixa × o comprimento.
- **Cenário da Serra por nome** (`cenario.ts`): rio ao lado da "Reta do Rio" (`:310`),
  passarela antes da "Curva da Ponte" (`:335`), mirante na "Chicane do Mirante" (`:339`) e
  pedras na "Curvona" (`:353`). Uma pista nova no ambiente `serra` que use esses nomes
  ganha essas peças sem código novo.
- **Placas de patrocínio:** uma a cada 90 m de reta, cada uma com a sua textura de canvas
  (`cenario.ts:288-303`, `outdoor` em `:226`). Placas de freada: 3 por curva fechada
  (`render3d.ts` perto de `:384`).
- **Árvores:** `render3d.ts:483`. São N árvores fixas por ambiente (620 na Serra), sem
  contar o comprimento: numa pista maior ficam mais espaçadas.
- **Chão:** plano de 6000 m centrado na origem (`render3d.ts`, perto de `:338`). A origem
  é a linha de largada.
- **Medalhas:** `medalhas.ts` gera tudo de `RITMO` (`ritmo.ts:26-37`). Pista nova = uma
  linha por carro, com `TABELA_RITMO=1 npx vitest run ritmo` (decisão C4).
- **Piloto para a tabela:** `tempoDoPiloto` (`ritmo.ts:44-62`) corre 3 voltas com teto de
  400 s. `pistas.test.ts:43` corre 2 com teto de 300 s.
- **Lobby (D1):** os cartões vêm de `PISTAS` (`pages/autodash-v4/Lobby.tsx:44`), com
  miniatura, km e desnível. Pista nova aparece sozinha. A grade tem até 3 colunas (`:88`).
- **Chaves salvas:** fantasma e telemetria por pista e carro (`salvos.ts`). Um id novo
  começa do zero e não mistura nada.

## Estudo (com fontes: link de cada referência externa)

### Como medi

Nenhum arquivo do jogo mudou. Os scripts ficam em `anexos/11-*`.

- **Node** (vitest numa pasta fora do repositório, importando os módulos da V4; cópias em
  `anexos/11-*.test.ts.txt`): a Serra
  escalada, com retas × f e raios × f (alturas iguais). Mede o tempo de `montarPista`,
  `linhaDeCorrida` e `montarTerreno`, o piloto a 92% e o tamanho do JSON do fantasma.
- **Navegador** (`anexos/11-medir.mjs`): Chrome sem janela, 1280×720, dev server 5174,
  ambiente da Serra, 3 rivais, retrovisor ligado, piloto automático a 85%, 8 s por
  rodada. A pista escalada entra na lista `PISTAS` da página e a tecla X (`trocarPista`)
  monta a cena. O tempo medido é o de `trocarPista`: pista, cena, terreno, linha e rivais.
  A memória é medida depois de um GC. Uma rodada com a CPU normal e outra 4× mais lenta.
- **Esta máquina**, não um PC fraco nem celular (lacuna da frente 4).

### Até quantos km cabe (medido)

Navegador (CPU 1× / CPU 4×):

| Pista | km | Montar a pista (s) | Quadro mediana / p95 (ms) | Custo do jogo por quadro (ms) | Chamadas média / pico | Vértices da cena | Heap depois do GC |
|---|---|---|---|---|---|---|---|
| Serra (cópia) | 3,49 | 0,65 / 3,0 | 7,7 / 8,3 · 15,7 / 30,4 | 2,1 · 11,9 | 128 / 162 · 101 / 158 | 167 mil | 37 MB |
| Serra × 1,5 | 5,24 | 1,04 / 4,8 | 7,6 / 8,2 · 16,0 / 24,0 | 2,6 · 12,3 | 139 / 173 · 113 / 134 | 244 mil | 41 MB |
| Serra × 2 | 6,98 | 1,57 / 7,8 | 7,7 / 8,3 · 15,5 / 23,3 | 3,9 · 12,0 | 154 / 184 · 123 / 145 | 322 mil | 46 MB |
| Serra × 2,5 | 8,73 | 1,96 / 11,5 | 7,7 / 8,2 · **22,5** / 24,2 | 4,2 · **16,9** | 156 / 186 · 128 / 143 | 412 mil | 50 MB |
| Serra × 3 | 10,47 | 3,0 / **16,5** | 7,7 / 8,2 · 15,8 / 23,7 | 2,8 · 12,0 | 135 / 164 · 107 / 126 | 503 mil | 55 MB |

O quadro de 7,6 ms é o vsync deste monitor (~130 Hz); o custo do jogo é o que importa.
Com a CPU 4×, o jogo seguiu andando a 100% do tempo real em todas. As chamadas variam
com o que está na tela nos 8 s (uma rodada por linha): a × 3 deu menos que a × 2,5 porque
o piloto estava noutro trecho. A tendência vem do número de malhas da cena: 156 → 170 →
190 → 209 → 222, quase tudo placa de patrocínio. Com a CPU 4×, a × 2,5 caiu para 49 fps.

Node (CPU normal):

| Pista | km | `montarPista` | Linha de corrida | Terreno (vértices) | Piloto, 3 voltas a 92% | Fantasma (JSON) |
|---|---|---|---|---|---|---|
| Serra | 3,49 | 5 ms | 130 ms | 161 ms (40 mil) | 0,26 s | 105 KB |
| × 1,5 | 5,24 | 7 ms | 192 ms | 275 ms (67 mil) | 0,34 s | 140 KB |
| × 2 | 6,98 | 5 ms | 230 ms | 396 ms (100 mil) | 0,30 s (volta falsa, abaixo) | — |
| × 2,5 | 8,73 | 2 ms | 331 ms | 593 ms (140 mil) | 0,44 s | 206 KB |
| × 3 | 10,47 | 3 ms | 352 ms | 921 ms (187 mil) | 0,50 s, **não fecha** (teto de 400 s) | 240 KB |

O que se lê das duas tabelas:
- **O quadro não depende do comprimento.** Física e câmera são locais. Desenho e
  névoa (1,3 km) mostram o mesmo pedaço de pista.
- **O que cresce:**
  - montar a pista: o terreno cresce mais que linear (com a CPU 4×: 3,0 s na Serra,
    7,8 s a 7 km, 16,5 s a 10,5 km);
  - as malhas e as chamadas: as placas de patrocínio (uma a cada 90 m de reta);
  - o custo do jogo por quadro: mais vértices de pista e terreno inteiros (sem recorte)
    e mais placas.
- **Na Serra de hoje o pico já é 162 chamadas**, acima de 150 e abaixo de 180. O pico é
  na largada, com os rivais e as placas juntos. Só com o conserto das placas uma pista de
  5,4 km fica dentro do teto. Sem ele, o Planalto fica perto de 170 de pico (estimativa
  pela tabela).

**Resposta: até ~6 km sem mudar nada além das placas** (e do conserto da volta falsa,
que não é de peso). De 6 a 8 km cabe com mais três consertos: o chão centrado na pista, o
teto de tempo do piloto e o terreno mais barato. A 8,7 km, com a CPU 4×, o quadro passa
de 16,7 ms (49 fps) e montar a pista leva 11,5 s: ali já pesa.

### Pista nova ou estender a Serra

| | Pista nova (Planalto) | Serra estendida |
|---|---|---|
| Recorde e fantasma do dono | ficam | **perdidos** (id novo, como em 951e99e) |
| A reta de que ele gostou | fica | muda: as retas livres fecham a volta e a Reta Principal vai para 1,4–1,7 km (medido em 4 variantes) |
| Teste "páreo contra o dono, 64,79 s" | fica | perde a referência |
| Medalhas | 1 linha nova em `RITMO` por carro | trocar a linha da Serra |
| Fantasma e telemetria | chave nova, começa vazio | idem, e apaga o que havia |
| Cenário | ambiente `serra`; rio e passarela pelos nomes | o mesmo |
| Lobby | um cartão a mais, sozinho | nada muda |
| Risco | é outra pista: o dono pode não gostar | estraga a pista de que ele gostou |

**Escolha: pista nova.** O custo é igual e o risco é menor.

### O que cada opção custa a mais em medalhas, fantasma e piloto

Tudo por pista. Com a pista nova, as outras ficam intactas.

- **Medalhas:** 24 voltas do piloto (8 fatores × 3 carros), via `ritmo.test.ts`. A
  5,4 km são uns 10 s de CPU a mais em cada rodada da suíte (estimativa: ~0,4 s por fator
  e carro, pela tabela; mais `pistas.test`, `disputa.test` e `analisar-voltas.test`, que
  rodam em todas as `PISTAS`). No Planalto, o CARCARÁ a 60% faz 112 s de volta com largada
  parada e 108 s lançada: 3 voltas = ~330 s, abaixo do teto de 400 s. Cabe sem mexer. O
  teto proporcional à volta só faz falta acima de ~6,5 km. A 10,5 km já dá NaN.
- **Fantasma:** ~30 KB de JSON por km para cada pista e carro (105 KB na Serra). Com 3
  carros, o Planalto põe ~0,5 MB no localStorage (fantasma + telemetria). Some isso ao
  que já existe: uns 2 MB no total, dentro dos ~5 MB do navegador. **Não verificado:**
  quanto o dono já tem salvo.
- **Piloto e linha:** a linha de corrida cresce linear (130 → ~200 ms) e é calculada uma
  vez por pista (`linhaGuardada`). O piloto não muda.
- **Rivais:** largam em fila dupla à frente do jogador. A disputa (C2) só ataca numa reta
  com curva a menos de 300 m. O Planalto tem três freadas fortes depois de retas longas
  (Gancho do Alto, Curva da Ponte, Cotovelo): são três chances por volta. A Serra tem duas
  (Gancho e Chicane).

### Traçado proposto: Circuito do Planalto (conferido em Node)

Anti-horário. Peças na ordem, com raio, ângulo e altura no fim de cada peça:

| # | Peça | Nome | Altura no fim (m) | Para quê |
|---|---|---|---|---|
| 1 | reta 150 | Reta dos Boxes | 20 | largada no meio do planalto |
| 2 | reta livre (**1028 m**) | Reta do Planalto | 34 | **reta de 1,18 km**, subindo devagar até uma crista |
| 3 | arco r30, +100° | Gancho do Alto | 32 | **freada do máximo**, no alto: passar por dentro |
| 4 | reta 220 | | 20 | descida |
| 5 | arco r160, −60° | Descida Grande | 4 | curva rápida morro abaixo, **lado a lado** |
| 6 | reta 260 | | −6 | |
| 7 | arco r220, +90° | Curva Longa | −12 | 345 m de curva no vale, **lado a lado** |
| 8 | reta 380 | Reta do Rio | −14 | rio por fora (nome da Serra) |
| 9 | arco r45, +80° | Curva da Ponte | −8 | passarela antes; **freada forte**: passar |
| 10 | reta 120 | | −2 | |
| 11 | arco r70, −70° | Serpente | 4 | S de média, subindo |
| 12 | reta 90 | | 8 | |
| 13 | arco r70, +70° | | 10 | |
| 14 | reta 600 | | 12 | |
| 15 | arco r120, −45° | Esses do Planalto | 14 | S rápido |
| 16 | arco r120, +45° | | 16 | |
| 17 | reta livre (**798 m**) | Reta da Subida | 22 | segunda reta, subindo |
| 18 | arco r35, +110° | Cotovelo | 24 | **terceira freada forte** |
| 19 | reta 550 | | 22 | |
| 20 | arco r250, +40° | Tangente do Alto | 20 | de pé embaixo, volta à largada |

Britas: Gancho do Alto, Curva da Ponte e Cotovelo. Ambiente `serra`.

Conferido em Node com `montarPista` e a mesma varredura do `pistas.test.ts`:
- **comprimento:** 5,43 km; a maior reta contínua tem 1.178 m;
- **folga:** a menor entre trechos é 76 m (precisa de mais de 36);
- **caixa:** 2.096 × 1.202 m, e o ponto mais longe da origem fica a 1.699 m (o chão de
  6 km dá ~1,3 km de folga, o mesmo alcance da névoa);
- **relevo:** de −14 a 33 m (a Serra vai de −7 a 28), rampa máxima de 9,4%;
- **amostras:** n·PASSO − comprimento = **+1,31 m** (dá a volta falsa; precisa do conserto 1).

Piloto:

Medido em Node, com o vento do jogo, sem rivais. São voltas inteiras, somando o pedaço da
volta falsa (ver "O que é ruim"). Todas válidas, sem nenhum evento (grama, muro, rodada):

| Carro | 60% | 80% | 88% | 92% | 100% | Máxima na volta |
|---|---|---|---|---|---|---|
| CARCARÁ | 107,6 | 100,0 | 98,3 | 97,6 | 97,1 s | 263 km/h |
| TORMENTA | 101,7 | 92,9 | 90,8 | 89,9 | 88,5 s | 299 km/h |
| ZÊNITE | 94,2 | 86,2 | 84,9 | 84,3 | 83,4 s | 300 km/h |

Antes do conserto, `tempoDoPiloto` devolve a média de uma volta de 0,05 s com uma de
~101 s, e dá ~50 s. Ou seja, **as medalhas do Planalto não podem ser geradas antes do
conserto 1.** Medalhas pela regra (estimativa, com uma volta lançada em vez da média de
duas): CARCARÁ ouro ~96,9, prata ~98,7, bronze ~101,2 s.

Volta de ~1 min 37 s com o CARCARÁ (a Serra tem 1 min 05 s). A reta de 1,18 km leva o
CARCARÁ a 263 km/h e o ZÊNITE a 300. A diferença entre o piloto a 80% e a 100% é de 3 s
(5 s na Serra). Mais tempo em reta e em curva longa: a pista perdoa mais. É o "se sentir
no controle" que o dono pediu, mas pode ficar fácil demais. Isso é do dono.

**Alternativa considerada: Serra estendida (~5,1–5,6 km).** Um desvio depois da Reta do
Vale: "Curva do Vale" r160 a −70°, "Reta da Represa" de 450 m e "Cotovelo da Represa" r40
a +70°. Conferido: fecha, folga de 62 m, 5,08 km. Mas a Reta Principal passa de 1,18 para
1,52 km, e o dono perde a pista que aprovou. Descartada.

## O que é ruim, caro ou desnecessário

- **Volta falsa (bug que já existe; a pista nova o expõe).**
  - **O que faz:** `projetar` calcula `s = i·PASSO + ao` (`pista.ts`, perto de `:268`).
    Quando as amostras somam mais que o comprimento real (cada peça arredonda o passo), as
    últimas amostras dão `s` acima do comprimento. O `% comprimento` joga esse `s` para
    perto de 0, e o carro "cruza a linha" alguns metros antes dela. Logo depois cruza de
    novo, e a primeira volta lançada sai com **0,06 s, válida**: vira recorde e fantasma.
  - **Onde aparece:** medido na Serra × 2 (+1,53 m) e presente no Planalto (+1,31 m). A
    Serra de hoje tem −1,23 m e não tem o bug.
  - **Conserto:** guardar em `Pista` a distância acumulada de cada amostra e usar no
    lugar de `i·PASSO`. Ou, o mínimo: `montarPista` recusar `n·PASSO > comprimento`.
  - **Teste:** "nenhuma volta abaixo de metade da volta do piloto a 100%".
  - **Vale para a Rua do Porto também:** a D3 deve conferir o número dela. Deixei a nota
    na pasta compartilhada.
- **Placas de patrocínio: uma chamada a cada 90 m.** Juntar por marca: são 4 marcas,
  então no máximo 4 chamadas e 4 texturas, a qualquer comprimento. Uma malha por marca
  com `mergeGeometries`, que já é usado para os postes (`cenario.ts:302`). Fica em
  `cenario.ts`, arquivo da D3, por isso vai depois dela.
- **Chão de 6 km centrado na origem.** Uma pista que passe de ~1,7 km da largada mostra
  a borda do plano dentro da névoa. O conserto é uma linha: centrar o plano na caixa da
  pista. O Planalto fica no limite (1.699 m). Recomendo o conserto junto, para não depender
  disso.
- **Terreno O(área × comprimento).** A 5,4 km são ~0,3 s com a CPU normal (estimativa
  pela tabela). Não precisa mexer agora. Se uma pista de 8 km+ vier, a busca do vizinho
  mais próximo por grade de 64 m corta isso por ~10×.
- **Montar a pista com a CPU 4× leva 3 s na Serra e ~4,8 s a 5,4 km.** É no lobby e na
  troca de pista, com a tela do jogo parada. Hoje não tem "carregando". Se passar de 3 s
  num PC fraco de verdade, vale um aviso. Não é para este passo.
- **Árvores fixas em N:** numa pista 55% maior a mata fica 35% mais rala. Subir N de 620
  para ~900 no ambiente custa 0 chamadas (instanciadas), mas o laço "não plantar em cima
  da pista" é O(N × n). Fica para o dono olhar no print.
- **Desnecessário agora:**
  - touge ponto a ponto;
  - pista de 8 km+: mais de 2 min de volta, e a reta passa do que o carro anda;
  - terceiro ambiente para a pista nova: o `serra` com nomes já dá rio e passarela.

## Fronteiras com as outras frentes

- **D3 (Rua do Porto)** é dona de `pista.ts`, `cenario.ts`, `terreno.ts` e do ambiente
  como dado. Esta implementação só começa depois de a D3 terminar. Os dois consertos
  (volta falsa e placas) mexem em arquivos dela.
- **D1 (lobby):** a lista vem de `PISTAS`. Com 4 pistas, a grade de 3 colunas quebra em
  duas linhas. Conferir no print.
- **C1/C4 (medalhas):** a pista nova usa `medalhasDoPiloto` pela tabela `RITMO`, sem
  critério novo.
- **C2/C3 (rivais):** nada muda no código. Conferir só que ninguém fica preso nem bate
  por trás em 3 voltas (o mesmo teste de `disputa.test.ts`, com o Planalto).
- **Tráfego (10):** se o modo tráfego vier, ele quer retas longas e curvas abertas. O
  Planalto serve melhor que a Serra.
- **Otimização (04):** o pico de 162 chamadas na Serra de hoje já passa de 150. O conserto
  das placas ajuda as duas pistas.

## Recomendação (em ordem, menor passo útil primeiro)

1. **Conserto da volta falsa** em `pista.ts`, com teste: a distância acumulada por
   amostra, ou recusar `n·PASSO > comprimento`.
2. **Placas por marca** em `cenario.ts`: ≤ 4 chamadas, a qualquer comprimento. Medir as
   chamadas na Serra antes e depois.
3. **Circuito do Planalto** em `pista.ts` (a tabela acima), entrando em `PISTAS`.
4. **Chão centrado na caixa da pista** (`render3d.ts`, uma linha).
5. **Teto do piloto proporcional à volta** em `ritmo.ts:56` e nos laços de teste que
   correm todas as pistas. Para o Planalto não é preciso, mas a próxima pista longa
   precisa.
6. **Ritmo e medalhas dos 3 carros:** `TABELA_RITMO=1 npx vitest run ritmo`, colar as
   linhas em `RITMO`.
7. **Conferir:** piloto a 92% e 100% nos 3 carros; disputa sem ninguém preso; quadro,
   chamadas e tempo de montar (CPU 1× e 4×); prints `anexos/11-*`.

## Prompt para a sessão de implementação (pronto para colar; com critérios de "feito")

```
Trabalhe em C:\Users\guiva\Downloads\Autohub, branch feat/autodash-v3-mundo-e-modos, sem
trocar de branch. Só depois de a D3 (Rua do Porto) ter commitado. Leia
docs/specs/autodash/estudos-v5/11-pistas-longas.md inteiro e confira como a D1 (lobby) e
a D3 deixaram PISTAS, o ambiente como dado e os testes.

Faça, nesta ordem, um commit por passo verificável (tipo: descrição em português,
terminando com Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>; git add só dos
seus arquivos, confira o git diff --staged):
1. Volta falsa: `projetar` não pode dar s > comprimento nas últimas amostras. Teste novo:
   numa pista com n·PASSO > comprimento (a Serra × 2 do estudo serve), nenhuma volta
   abaixo de metade da volta do piloto a 100%.
2. Placas de patrocínio juntas por marca (≤ 4 chamadas). Chamadas na Serra antes e depois.
3. Circuito do Planalto (id "planalto", ambiente "serra", peças da tabela do estudo) em
   PISTAS. Chão centrado na caixa da pista. Teto do piloto proporcional à volta.
4. RITMO dos 3 carros (TABELA_RITMO=1 npx vitest run ritmo) → medalhas sozinhas.

Feito quando:
- o piloto faz volta válida a 92% e a 100% com os 3 carros no Planalto;
- o pico de chamadas no Planalto fica ≤ 150 (teto C6), com o quadro e o tempo de montar a
  pista medidos com a CPU normal e 4× mais lenta (anexos/11-medir.mjs, adaptado para ler a
  pista da lista);
- 3 rivais em 3 voltas no Planalto: ninguém preso, sem resgate, sem batida por trás;
- prints em estudos-v5/anexos/11-* (PNG de 256 cores ou JPG): largada, Gancho do Alto,
  Curva Longa, rio, lobby com 4 pistas;
- npm run build, npm run lint (sem erro novo) e npx vitest run src/game/autodash/v4
  passam em web-garagem;
- PROTOTIPO-V4.md ganha a seção, com "Em aberto" para o que não foi verificado (a
  diversão é do dono).
Sem push, PR, merge. Dev server 5174 (não use a 4174).
```

## Registro (data, hora, o que mudou neste arquivo; uma linha por entrada)

- 05/12/2026 · Estudo escrito. Medidos em Node e no navegador: Serra e Serra escalada até
  10,5 km. Achados a volta falsa e as placas que crescem com o comprimento. Proposto o
  Circuito do Planalto (5,43 km), conferido em Node.
- 05/12/2026 · Implementado (commits 8361aec, 5444faa, 90364d4). Volta falsa consertada pela
  fração da volta em `projetar`. Placas juntas por marca: Serra 162 → 151 de pico. Planalto
  em `PISTAS` com a Curva da Ponte em r55 (com r45 o CARCARÁ a 100% saía de traseira e ficava
  mais lento que a 96%). Medido: 148 de pico; montar 1,15 s (6,1 s com a CPU 4×). A diferença
  entre o piloto a 80% e a 100% é de 3,7 s; na Serra, 3,6 s (a estimativa de 5 s acima
  estava errada).
