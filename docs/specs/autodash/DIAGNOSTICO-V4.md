# AutoDash V4: diagnóstico (etapa 1)

Medido em 03/12/2026 no branch `feat/autodash-v3-mundo-e-modos`, com o engine real.
Nada do jogo foi mudado. Para repetir as tabelas:

```bash
cd web-garagem
MEDIDAS=1 npx vitest run diagnostico-v4 --reporter=verbose --silent=false
```

## Conclusão

**As curvas não custam tempo.** No contrarrelógio, segurar o gás a volta inteira,
nunca frear e só voltar para o meio da pista dá o mesmo tempo que uma pista sem
curva nenhuma. Esse piloto leva **ouro nos 12 carros e nos 4 circuitos**, mesmo
enxergando a própria posição com 250 ms de atraso.

A suspeita do pedido está certa e é mais forte do que parecia: o problema é física e
geometria da pista antes de ser desenho. Um renderizador 3D em cima do modelo atual
daria o mesmo jogo, mais bonito.

## O que foi medido

### Trajetória e freio não valem tempo (AUTOHUB GT, melhor volta lançada, sem nitro)

| Piloto | Anel de Shibuya | Serra do Píer | Marginal Neon | Pico do Dragão |
|---|---|---|---|---|
| Mesma pista com todas as curvas zeradas (limite) | 19,28 | 20,23 | 20,18 | 20,97 |
| **Nunca freia, fica no meio** | **19,28** | **20,23** | **20,18** | **20,97** |
| Nunca freia, linha fora-dentro-fora | 19,28 | 20,23 | 20,18 | 20,97 |
| Autopiloto dos testes (freia acima de 190 nas fechadas) | 22,85 | 24,12 | 24,68 | 24,33 |
| O mesmo, linha fora-dentro-fora | 22,85 | 24,12 | 24,68 | 24,33 |
| O mesmo, linha **ao contrário** | 22,85 | 24,12 | 24,68 | 24,33 |
| Meta de ouro | 21,98 | 23,23 | 23,71 | 23,38 |

- Linha certa, linha errada e faixa fixa dão **o mesmo tempo até o centésimo**.
- Frear só custa. Na varredura de 130 a 230 km/h, quanto menos freio, melhor a volta,
  sem exceção e sem sair da pista. Não existe ponto ótimo de freada.
- O autopiloto dos testes parece razoável porque freia à toa. As medalhas foram
  calibradas por ele, então o ouro fica 2,4 a 3,5 s acima do que se consegue sem frear.
- Nesta tabela a bancada tira ramais, cones e colisão. Na contraprova abaixo, tudo
  isso fica ligado.

### Contraprova com reação humana (nunca freia, ramais, cones e colisão ligados)

| Atraso de reação | Resultado em 48 combinações (12 carros × 4 pistas) |
|---|---|
| 0 e 150 ms | 48 ouros, nenhuma saída de pista |
| 250 ms | 48 ouros, 2 com saída curta (0,5 e 0,6 s fora) |
| 350 ms | 47 ouros e 1 prata, com saídas em 11 combinações |

No Pico do Dragão o guard-rail segura o carro, então raspada não conta como saída: ela
aparece só no tempo (o MUSCLE vai de 19,8 a 21,1 s com 250 ms).

O atraso piora a execução, mas nunca frear ainda dá ouro quase sempre. O que o jogo
cobra hoje é reflexo, não pilotagem.

### A curva em si

- A escala real é 475 unidades por metro (`KMH2UPS` × 3,6). Um segmento tem 0,42 m, a
  pista tem 9,3 m de largura e a volta inteira tem de 1,1 a 1,4 km.
- As curvas desenhadas mais fechadas têm **raio de 12 a 17 m**. A 200 km/h isso daria
  18 a 26 g. Um carro de corrida com muita asa faz perto de 5 g.
- Uma curva dura **0,5 a 1,5 s** a 200 km/h (mediana de 0,6 a 0,9 s). Não há tempo para
  entrada, tangência e saída.
- A volta não fecha em planta: o giro total vai de −97° a 265°, e deveria ser ±360°. É
  uma fita com curvas, não um circuito. Não existe mapa real para desenhar.
- A força da curva só passa do volante em velocidade alta:

| Carro | curva 4 | curva 5 | curva 6 | curva 6,9 (a mais fechada) |
|---|---|---|---|---|
| GT (máx. 244) | 234 km/h | 216 | 202 | 191 |
| MUSCLE (260) | 215 | 198 | 185 | 175 |
| NINJA (228) | nunca | nunca | 222 | 211 |
| ROADSTER (220) | nunca | nunca | nunca | 217 |

  Mesmo acima disso, a curva acaba antes de a pista (de 9,3 m) acabar. Por isso ninguém
  precisa frear, nem o MUSCLE.

### Drift e rally

- O ângulo do drift (`eng.driftAng`) é só desenho com alvo fixo de 0,5 rad. Ele não
  muda para onde o carro vai, não passa do ponto e não roda. **Não há como errar nem
  como salvar.** (leitura de `world/drift.ts`)
- Segurar gás e Shift a prova inteira, só corrigindo para o meio, fez 1.000 a 1.065
  pontos numa volta com os 3 carros testados: **bronze**.
- No rally, nunca frear fechou a etapa sem sair da pista com os 3 carros testados. O GT
  fez 28,8 s, o mesmo tempo que o guia registra para o piloto que freia.

### Desempenho de hoje (para comparar depois)

Painel do navegador do app, Radeon integrada, 12 threads, canvas 960×540, `medir.ts`:
mediana de **6 a 10 ms por quadro** e p95 de 8 a 13 ms, com a rasterização. Cabe em
60 fps, com pouca folga nas cenas de cidade e serra.

`medir.ts` tem um defeito: a **primeira** cena da lista sai errada. Shibuya deu 57 ms
em primeiro e 10,4 ms em segundo. Descarte sempre a primeira.

## De onde vem cada limite

| Origem | O que limita | Trocar só o desenho resolve? |
|---|---|---|
| **Física** | Sem direção própria: `playerX` é deslocamento, o volante é velocidade lateral, e o avanço não depende da trajetória. Drift sem estado. Nenhuma perda de velocidade por fazer curva. | Não |
| **Geometria** | Raios de 12 a 17 m, curvas de meio segundo, volta que não fecha. Mesmo com física nova, estas pistas não dariam para pilotar. | Não |
| **Modos** | Medalhas calibradas por um piloto que freia à toa. Drift mede tempo de Shift, e não controle. | Não |
| **Desenho** | A câmera não gira, o carro fica parado na tela e só existe de costas. Não dá para ver ângulo, tangência nem por que o carro saiu. | É a parte que resolve |

A ordem importa: **pista, física e depois desenho**. O desenho ainda é necessário, porque
ângulo de deriva e linha de corrida que não se veem não viram habilidade.

## O que não foi medido

- Diversão e sensação. Só o dono avalia.
- Celular e máquina mais fraca que esta.
- Um jogador de verdade. Os pilotos são programas com atraso fixo.
- Corrida com bots e trânsito. O solo tem outra dificuldade (costurar o trânsito), que
  este diagnóstico não questiona.
