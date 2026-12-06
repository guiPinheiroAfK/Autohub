# Cenários (frente 1)
Status: concluído

## Propósito e veredito (vale a pena? o quê, sim; o quê, não)

Cenário é o que dá motivo para a próxima volta. Hoje a V4 tem duas pistas. **Vale, em
parte**: o que é barato aqui é pista fechada e plana (ou com relevo suave) mais um
ambiente em dados. O que muda a física (chuva, neve) ou o formato da volta (touge de
ida, ponte sobre a pista, oval inclinado) é outro tamanho de trabalho.

| Entra | Quando | Por quê |
|---|---|---|
| Ambiente virar dado (sem `=== "serra"` espalhado) | 1º | sem isso cada pista nova vira `if` em três lugares |
| **Pista de rua à noite ("Rua do Porto")** | 2º | a que mais muda o jeito de guiar, com o menor código; sem luz real |
| Variações de hora e neblina leve (só visual) | 3º | são só números de cor e névoa; o lobby ganha opções |
| Litoral (circuito com mar) | 4º | reaproveita o rio e o terreno; é paisagem, não jogo novo |
| Touge de descida, ponto a ponto | depois, se o dono pedir | exige pista aberta: mexe em pista, cronômetro, fantasma, rivais |
| Chuva com pista molhada | não agora | o desenho é barato; o resto dobra física, medalhas, fantasma, linha e rivais |
| Neve, oval, ponte/cruzamento, mapa aberto | não | caro ou sem graça com a física atual |
| Deserto | só se sobrar tempo | é paleta; não muda o jogo |

## O que já temos (arquivo:linha)

Linhas conferidas no commit `a2cee5a`. Caminhos em `web-garagem/src/game/autodash/`.

**V4 (3D)**
- Pista como lista de retas e arcos com raio real, largura, faixa de grama até o muro,
  britas por nome de curva e altura por peça: `v4/pista.ts:19-33`. Duas pistas:
  `v4/pista.ts:57` (Autódromo de Teste, 1,83 km, plano) e `:93` (Serra, 2,02 km, relevo).
- Limites da geometria: exatamente duas retas livres e não paralelas, curvas somando
  ±360° (`v4/pista.ts:157-175`). Largura constante e muro à mesma distância dos dois
  lados (`:202`).
- Ambiente já é um registro de dados (céu, morros, sol, névoa, árvores, nuvens):
  `v4/cenario.ts:19-44`. Só aceita `"dia" | "serra"` (`v4/pista.ts:32`).
- Peças prontas em `v4/cenario.ts`: céu em degradê, anéis de morros (`:80`), nuvens
  (`:103`), arquibancada (`:137`), boxes, placas (`:174`), pneus, bandeiras de vento,
  rio (`leitoDoRio`, `:296`), passarela (`:404`), mirante, pedras instanciadas.
- Terreno que acompanha a pista, com vales: `v4/terreno.ts`. Pista plana não gera malha.
- Névoa, sol e hemisfério lidos do ambiente: `v4/render3d.ts:285-289`. Árvores
  instanciadas: `:419`. Texturas geradas em canvas (sem arquivo).
- Três pontos presos à Serra por nome: `v4/cenario.ts:203`, `v4/render3d.ts:295` e `:341`.
- Troca de pista com X, salva no navegador: `v4/jogo.ts:288`. Fantasma por pista e
  carro: `:24`. Medalhas por pista: `v4/medalhas.ts`.
- Teste que toda pista nova precisa passar: `v4/__tests__/pistas.test.ts` (fecha, não se
  encosta, grid no asfalto, volta limpa a 88% entre ouro e bronze). Rodado hoje: 6/6.
- Resolução interna cai sozinha se o quadro passar de 14 ms: `v4/jogo.ts` (perto de `:568`).

**Jogo 2D e documentos (ideias e números reaproveitáveis, não código)**
- Clima como dado, com aderência, freio e visibilidade: `world/weather.ts` (chuva
  `grip 0,62`, neblina `0,93`). ADR 0013.
- Hora do dia em ticks: `world/clock.ts`. Biomas como dados: `world/biomes.ts` (ADR 0011).
- Direção visual pronta, com paletas em hex: `docs/specs/autodash/CENARIOS.md`
  (Tóquio, Costa, Praia) e `MONTANHA-COSTA-PRAIA.md`.
- Praia e distritos que faltam já estão no `BACKLOG.md` ("Cenário").

O desenho 2D (`render/`, pseudo-3D em canvas) **não** serve no Three.js. Servem as
paletas, a lista de objetos e a ideia de "cor dominante + acento".

## Estudo (com fontes: link de cada referência externa)

Os links externos foram lidos pelo resumo da busca, não página por página (exceto o do
`InstancedMesh`). Confira antes de usar um número deles em jogo.

### 1. Quanto o desenho custa hoje (medido)

05/12, 00h30, PC do dono (AMD Radeon integrada), navegador embutido, 1280×720 (buffer
1600×900), retrovisor ligado, `desenhar()` + `readPixels` para esperar a GPU:

| Pista | Chamadas de desenho | Triângulos | Mediana / p95 | Montar a cena |
|---|---|---|---|---|
| Autódromo | 220 | 179 mil | 4,9 / 6,8 ms | 240 ms |
| Serra | 207 | 341 mil | 6,1 / 7,6 ms | 437 ms |

Somam todas as passadas do quadro (por isso são maiores que as "52 chamadas" do
`PROTOTIPO-V4.md`). Não mede o laço real do navegador nem outra máquina.

Experimentos na Serra, só em memória (nada no código; página recarregada depois). Base
do experimento: 7,1–7,5 ms de mediana (varia ±0,5 ms entre rodadas).

| Acrescentado | Mediana / p95 | Leitura |
|---|---|---|
| Chuva: 4000 riscos atualizados na CPU | 7,4 / 9,2 | não se distingue da base |
| 1 passada extra da cena em 800×450 (piso de um reflexo real) | 8,1 / 9,3 | +0,6 a 1 ms |
| 8 luzes pontuais | 7,7 / 9,1 | ~+0,4 ms; 1º quadro trava **0,66 s** compilando |
| 24 luzes pontuais | 10,7 / 12,4 | ~+3,4 ms; 1º quadro trava **2 s** |

Conclusão: noite **não** pode ser feita com poste de luz de verdade. Janela acesa,
letreiro e poste são material emissivo ou `MeshBasicMaterial`. Isso bate com o relato
de fórum de que o desenho direto do Three.js paga por luz em cada pixel
([discourse.threejs.org](https://discourse.threejs.org/t/performance-when-handling-large-number-of-lights-in-a-city-game/11802)).
Prédio, poste e palmeira repetidos vão em `InstancedMesh`, que serve para reduzir
chamadas de desenho ([documentação](https://threejs.org/docs/pages/InstancedMesh.html)).

### 2. Tipos de pista

Custos em "sessões de implementação" são **estimativa**.

| Tipo | Referência real | Muda o guiar? | O que falta no código | Custo | Veredito |
|---|---|---|---|---|---|
| Circuito | Interlagos, Laguna Seca (o Corkscrew cai ~18 m em pouco mais de 100 m, [Goodwood](https://www.goodwood.com/grr/race/modern/2022/8/everything-you-need-to-know-about-laguna-seca/)) | pouco, já temos dois | nada | ½ cada | depois: terceiro autódromo agrega pouco |
| **Rua** | Mônaco, com o grampo mais lento da F1 ([Pirelli](https://www.pirelli.com/global/en-ww/race/f1-monaco-gp-a-circuit-like-no-other)); porto, centro | **muito**: muro perto, esquinas, sem grama para errar | `grama: 2` já faz; ambiente de prédios | 1 | **entra 1º** |
| Noturna | Wangan, Shuto (`CENARIOS.md` §1) | visual forte, referência de freada muda | cores, emissivos | junto com a rua | entra junto |
| Costa / praia | Rio-Santos (`CENARIOS.md` §2) | pouco | mar (plano + textura do rio), areia, palmeiras | 1 | 4º |
| Touge de descida | Haruna/Akina, Route 33, cinco grampos seguidos ([guia](https://japanuncharted.com/gunma/mountain/mt-akina-touge-guide)); Serra do Rio do Rastro, ~284 curvas e ~1.200 m de desnível ([Wikipedia](https://en.wikipedia.org/wiki/Serra_do_Rio_do_Rastro)) | muito | **pista aberta**: largada ≠ chegada, `projetar` sem dar a volta, cronômetro, terreno, rivais | 2–3 | depois |
| Oval | Daytona, 31° de inclinação nas curvas ([Wikiwand](https://www.wikiwand.com/en/articles/Daytona_Speedway)) | sem inclinação vira reta comprida | inclinação lateral na física e no desenho | 2 | não |
| Deserto | — | não (é paleta) | cores, sem árvores | ½ | se sobrar |
| Neve | — | sim (aderência) | tudo que a chuva pede | 2+ | não |
| Cruzamento em 8, ponte, túnel | Suzuka | pouco | terreno tem uma altura por ponto (`v4/terreno.ts`) | 2+ | não |

A Serra atual já cobre "montanha" em circuito. Antes de um touge, vale ver o que a
sessão `serra-com-relevo-curvas` entregar.

### 3. Clima e hora do dia

| Efeito | Custo de desenho | Custo de jogo | Veredito |
|---|---|---|---|
| Hora do dia (tarde, pôr do sol, noite) | zero (números no ambiente) | zero | entra |
| Neblina | zero (`Fog` já existe) | esconde freada, placas e linha; tempo muda sem a física mudar | entra como opção, névoa leve, sem medalha própria |
| Nublado | zero | zero | entra junto |
| Chuva só no desenho | ~0 ms (medido) | **mentira**: parece molhado e agarra como seco | não |
| Chuva com física | ~0 a 1 ms | alto, ver abaixo | não agora |

Por que a chuva é cara. A aderência em si é uma linha (`superficie`, `v4/mundo.ts:195`).
Mas o resto assume asfalto seco:
- a linha pintada e os rivais usam `perfil` com `def.mu`, sem a superfície (`v4/linha.ts`,
  `v4/rivais.ts`);
- medalhas são um tempo por pista; fantasma e telemetria são chave por pista e carro, sem
  clima (`v4/jogo.ts:24`);
- direção assistida, ABS e controle de tração foram afinados a seco, em várias rodadas de
  playtest do dono, e precisariam de outra;
- para convencer, pede spray, reflexo e som.

Referência de aderência, se um dia entrar: pneu de rua perde cerca de 20–30% em asfalto
molhado ([Persson e outros](https://arxiv.org/pdf/cond-mat/0412045),
[Science News](https://www.sciencenews.org/?p=37164)). O 2D usa −38%. Não achei número
para pneu de chuva de corrida. Começar em `mu × 0,75` seria um chute a validar.

Referência de estilo: art of rally mostra que cenário simples, com poucas cores bem
escolhidas, sustenta um jogo de corrida ([entrevista](https://gamingbolt.com/art-of-rally-interview-art-style-development-and-more)).
É a direção que a V4 já segue.

### 4. Como montar o cenário com o que existe

Uma pista nova = uma `PistaDef` (traçado) + um `Ambiente` (cores e peças) + medalhas.
Sem editor, sem arquivo 3D, sem textura baixada, sem dependência nova.

Para a cidade, só duas peças novas:
1. **Prédios**: caixas em `InstancedMesh`, três alturas, uma textura de janelas em canvas
   no `emissiveMap` (3 chamadas de desenho). Fileira a partir de `muro + 5`, com a função
   `livre` para não invadir outro trecho.
2. **Chão e postes**: o plano de grama vira concreto escuro; poste é haste + cabeça
   emissiva, instanciado; poça de luz no chão é um círculo transparente, sem luz.

Para o litoral: mar é a textura do rio num plano abaixo da pista, de um lado; palmeira é
tronco + cone achatado instanciado; areia troca a cor do chão.

**Traçado da Rua do Porto, já testado** (script fora do repositório, usando `pista.ts`,
`mundo.ts` e o piloto dos testes do commit `a2cee5a`):

```ts
export const PISTA_PORTO: PistaDef = {
  id: "porto", nome: "Rua do Porto", largura: 10, grama: 2, ambiente: "porto",
  pecas: [
    { tipo: "reta", m: 0, livre: true, nome: "Avenida" },
    { tipo: "arco", raio: 14, graus: 90, nome: "Alfândega" },
    { tipo: "reta", m: 90 },
    { tipo: "arco", raio: 14, graus: 90, nome: "Armazém" },
    { tipo: "reta", m: 120 },
    { tipo: "arco", raio: 25, graus: -90, nome: "Mercado" },
    { tipo: "reta", m: 60 },
    { tipo: "arco", raio: 16, graus: 180, nome: "Cais" },
    { tipo: "reta", m: 50 },
    { tipo: "arco", raio: 30, graus: -90, nome: "Guindaste" },
    { tipo: "reta", m: 110, nome: "Beira do Cais" },
    { tipo: "arco", raio: 40, graus: 90, nome: "Farol" },
    { tipo: "reta", m: 0, livre: true },
    { tipo: "arco", raio: 14, graus: 90, nome: "Praça" },
    { tipo: "reta", m: 60 },
  ],
}
```

- 1.107 m; trecho mais próximo de outro a 32 m (mínimo exigido 20); grid no centro.
- Piloto a 80% e 88%, três voltas limpas: ~39,3 s e ~38,2 s. A 92% a volta é inválida
  (escapa de frente perto de s = 795 m, no Guindaste).
- Com `grama: 1.6` o piloto a 88% bateu no muro no Guindaste. Por isso 2.
- Medalhas de partida, pela regra de `v4/medalhas.ts:3-8`: ouro 37,9, prata 38,6,
  bronze 40,5. Recalcular se o traçado mudar.
- Ninguém jogou. Se o dono achar curta, alongar a Avenida e a Beira do Cais.

## O que é ruim, caro ou desnecessário

- **Chuva com física agora**: ver acima. Chuva só visual é pior que nenhuma.
- **Luz real à noite**: travada de 0,7 a 2 s ao compilar e até +3,4 ms.
- **Reflexo de verdade no asfalto**: uma passada a mais por quadro, e só serve com chuva.
- **Editor de pistas, geração procedural, modelos GLTF baixados**: muito trabalho para
  quatro pistas; arquivo 3D também pede licença e peso de download.
- **Copiar circuito real em escala**: o formato (raios e retas) não aceita traçado de
  mapa sem trabalho, e nome real traz risco de marca. Inspirar, com nome próprio.
- **Trânsito e pedestre na V4**: é outro sistema (o 2D tem; a V4 não). Fora desta frente.
- **Os seis distritos de Tóquio**: um ambiente "cidade à noite" entrega a maior parte.
- **Riscos**: (1) nas variações de hora, se o mesmo `id` de pista ganhar neblina, o
  fantasma e a medalha misturam condições com visibilidade diferente (aceitável com névoa
  leve; não aceitar se mudar aderência). (2) Em pista de 10 m, rival pode virar parede:
  precisa ser jogado. (3) As placas de freada ficam a `meia + 2,2` m = 7,2 m, atrás do
  muro de 7 m: conferir na tela e puxar para dentro.

## Fronteiras com as outras frentes

No `COORDENACAO.md` (1º passe) não havia decisão registrada; a 5 estava só começando.

- **3 (lobby)**: eu sou dono do conteúdo (provisório no `COORDENACAO.md`). Proposta para o
  lobby ler de `PISTAS`: `id`, `nome`, uma frase `descricao`, comprimento calculado por
  `montarPista`, hora do dia e medalhas. Hora/clima como escolha separada da pista só na
  etapa 3. Ordem sugerida: Autódromo, Serra, Rua do Porto. Não mostrar pista "em breve".
- **4 (otimização)**: dona do orçamento. Proponho para cenário novo: até 250 chamadas por
  quadro, mediana até 7 ms e p95 até 10 ms neste PC (mesmo método), montagem até 600 ms,
  nenhuma luz além de sol + hemisfério + ambiente. Se a 4 der outro número, vale o dela.
- **5 (sombras e visual)**: dona de luz, sombra e tom. `Ambiente` guarda esses números, e
  a 5 vai mexer nos mesmos arquivos (`cenario.ts`, `render3d.ts`): **uma implementação de
  cada vez**. O ambiente noturno precisa passar pela proposta de tom dela.
- **8 (NPCs)**: pista estreita muda ultrapassagem dos rivais.
- **9 (batida)**: na rua o muro é tocado muito mais; a resposta ao muro (`v4/mundo.ts:154`)
  passa a importar.
- **6 (online)**: sala precisa combinar `id` da pista (e hora, se virar escolha).

## Recomendação (em ordem, menor passo útil primeiro)

1. **Ambiente como dado**: chão, alcance das árvores, vale e peças extras dentro de
   `Ambiente`; sumir com os três `=== "serra"`. Nada muda na tela.
2. **Rua do Porto à noite**: traçado acima, ambiente `porto`, prédios e postes
   instanciados, medalhas. É o passo que o dono sente. Parar aqui e jogar.
3. **Hora e névoa** no Autódromo e na Serra, se o dono quiser variar e o lobby tiver onde
   escolher.
4. **Litoral** (circuito de praia ao pôr do sol), reaproveitando rio e terreno.
5. **Só por pedido do dono**: touge ponto a ponto; depois dele, pensar em pista molhada.

## Prompt para a sessão de implementação (pronto para colar; com critérios de "feito")

```
AutoHub, pasta C:\Users\guiva\Downloads\Autohub, jogo AutoDash V4
(web-garagem/src/game/autodash/v4/). Leia docs/specs/autodash/estudos-v5/01-cenarios.md
(e o resultado das frentes 4 e 5, se houver) e PROTOTIPO-V4.md.

Antes: rode `git status` e `git log -5`. Se outra sessão estiver mexendo em cenario.ts,
render3d.ts, pista.ts ou medalhas.ts, pare e avise. Não crie dependência (npm only, nova
dependência pede ADR). Não mude a física (carro.ts, mundo.ts, linha.ts, rivais.ts).
Commit só se o dono pedir.

Parte 1 — ambiente como dado, sem mudança visível: mover para `Ambiente` o que hoje depende
de `ambiente === "serra"` (cenario.ts:203, render3d.ts:295 e :341) e o chão.

Parte 2 — terceira pista "Rua do Porto", à noite:
- `PISTA_PORTO` exatamente como no estudo (seção "Como montar"), no fim de `PISTAS`;
- ambiente "porto": céu azul-noite, névoa, chão de concreto, sem árvores, sem morros
  verdes; paleta de CENARIOS.md §1.2 (asfalto #0B0E1A, magenta #FF2E88, ciano #19E3FF,
  sódio #FFB347). Pista e muro têm de ser legíveis: noite azul, não preta;
- prédios em InstancedMesh (3 alturas, janelas em emissiveMap de canvas) a partir de
  muro + 5, sem invadir nenhum trecho; postes instanciados com cabeça emissiva;
- NENHUM PointLight/SpotLight e nenhuma textura ou modelo em arquivo;
- placas de freada visíveis (hoje ficariam atrás do muro estreito);
- medalhas "porto" calculadas pela regra de medalhas.ts (partida: 37,9 / 38,6 / 40,5).

Feito quando:
1. `cd web-garagem && npm test` passa (inclui pistas.test.ts para "porto"), `npm run build`
   e `npm run lint` sem erro novo;
2. Autódromo e Serra: capturas antes e depois da parte 1, mesma posição e câmera, sem
   diferença visível; chamadas de desenho iguais (±5);
3. na Rua do Porto, 1280×720, retrovisor ligado, 120 quadros de `__v4.desenhar` +
   `gl.readPixels`, com `renderer.info.autoReset = false`: ≤ 250 chamadas, mediana ≤ 7 ms,
   p95 ≤ 10 ms; trocar para a pista (X) leva ≤ 600 ms;
4. busca por `PointLight|SpotLight` em v4/ não acha nada;
5. X percorre as três pistas, a escolha fica salva, fantasma e medalhas são separados;
6. capturas na câmera de trás e na do capô na largada, no Mercado e no Guindaste mostram
   pista, muro, linha e placas legíveis, sem prédio atravessando muro ou asfalto;
7. console sem erros; resultados medidos anotados em PROTOTIPO-V4.md, dizendo o que não
   foi verificado (diversão: só o dono jogando).

Pare depois da parte 2. Chuva, neve, touge aberto, litoral e variações de hora não entram.
```

## Registro (data, hora, o que mudou neste arquivo; uma linha por entrada)

- 05/12 00:45 · arquivo criado e concluído: código e docs lidos, desenho medido, fontes, traçado da Rua do Porto testado com o piloto, prompt de implementação.
- 06/12 · passos 3 e 4 implementados: hora do dia e névoa leve no lobby (`1f317af`) e o Circuito do Litoral (`31313bf`); mais vida (torcida, balões, faróis à noite) em `2868648`. Medidas em `anexos/CEN-*` e no `PROTOTIPO-V4.md`.
