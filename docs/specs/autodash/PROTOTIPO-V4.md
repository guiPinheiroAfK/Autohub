# AutoDash V4 — protótipo jogável (etapa 3)

Etapa 3 do [`PROMPT-V4-ENGENHARIA.md`](PROMPT-V4-ENGENHARIA.md), na opção B do
[ADR 0016](../../adr/0016-autodash-v4-pista-fisica-e-3d.md) (escolhida em 2026-12-04).
Um carro, uma pista curta com seis curvas diferentes, cronômetro e fantasma. Fica isolado
numa rota própria: nada do jogo atual mudou.

**Falta a parte que só o dono pode fazer: jogar e dizer se ficou divertido.** Se não
ficar, muda o modelo antes de qualquer migração.

## Como jogar

```
cd web-garagem
npm run dev
```

Abrir `http://localhost:5173/autodash/v4` (a porta que o Vite mostrar). A página só
existe por essa URL; o menu do AutoDash não leva até ela.

| Tecla | Faz |
|---|---|
| W / ↑ | acelera |
| S / ↓ | freia |
| A D / ← → | volante (sobe em rampa: toque curto é meio volante) |
| Shift ou Espaço | freio de mão (solta a traseira) |
| R | volta para a pista (parado, volta não vale) |
| Enter | recomeça do grid |
| C | troca a câmera (3) |
| G | liga/desliga o fantasma |
| T / B / K | controle de tração / ABS / ajuda de contraesterço |
| F | mostra fps e ms por quadro |
| H | esconde a ajuda · Esc ou P pausa |

O fantasma é a melhor volta válida, salva no navegador em
`autodash_v4_fantasma:proto-1:<carro>` (chave nova: recordes e fantasmas da física antiga
não valem aqui). O delta no alto, no meio, é contra ele: verde ganhando, vermelho perdendo.

## A pista (`v4/pista.ts`)

"Autódromo de Teste", 1.829 m, 12 m de largura. Retas e arcos de verdade, amostrados a
cada metro; duas retas se ajustam sozinhas para a volta fechar.

| Curva | Raio | O que pede |
|---|---|---|
| Grampo | 20 m, 180° | frear forte e reto no fim da reta dos boxes |
| Curvão | 160 m, 45° | pé quase no fundo; quem entra pelo meio sai na grama (subesterço) |
| Chicane | 32 m, 55° + 55° | trocar de lado sem soltar a traseira |
| Caracol | 95 m → 42 m, 60° + 60° | raio que fecha: quem entra rápido demais erra na segunda metade |
| Curva do Lago | 55 m, 90° | o ponto de freada clássico |
| Tangente | 320 m, 15° | de pé embaixo, mas na linha |

Placas de 150, 100 e 50 m antes das curvas com raio até 120 m. Zebras onde o raio é
menor que 400 m.

## O carro (`v4/carro.ts`)

Modelo de bicicleta em 240 Hz fixos, SI. Pneu com curva de pico (desliza além de ~6°),
círculo de atrito por eixo, transferência de carga na freada e na aceleração. Ajustado
para subesterçar de leve. Controle de tração e ABS ligados de início; desligar (T, B)
deixa patinar e travar. Grama: menos aderência e mais arrasto. Muro: bate e perde
velocidade.

## Números medidos

Pilotos automáticos nos testes (`v4/__tests__/criterios.test.ts`, 12 testes, ~1 s):

| Piloto | Volta |
|---|---|
| Linha de corrida, freada boa | **54,14 s**, limpa, duas voltas iguais |
| Linha a 88% do limite | 54,28 s |
| Meio da pista a 88% do limite | 55,39 s (+2,0%) |
| Autopiloto simples (meio, 90 km/h nas fechadas) | > 10% atrás (teste) |
| Nunca frear (meio) | 67,57 s, todas inválidas, primeiro erro "frente" |
| Nunca frear (na linha) | 64,72 s |

Freada (desaceleração pedida, m/s²) contra o tempo de volta na linha:

| 6 | 8 | 10 | 11 | 12 | 13 | 14 | 16 |
|---|---|---|---|---|---|---|---|
| 56,33 | 54,90 | 54,41 | **54,08** | 54,60 | 56,41 inv. | 61,85 inv. | 58,63 inv. |

Cedo perde mais de 2 s; tarde sai da pista.

Carro: 0 a 142 km/h em 6 s; final ~270 km/h; 1,10 g em curva constante. Derrapagem com
freio de mão a 90 km/h: seguir virando com pé no fundo roda o carro (> 90°);
contraesterçar com 30% de gás segura abaixo de 35° e sai a mais de 90 km/h; no teclado,
soltar a direção deixa a ajuda segurar.

Navegador (2026-12-04, dev server, AMD Radeon integrada, 1280×720, dpr 1,25):
física de 4 passos + desenho + `readPixels` para esperar a GPU: **1,3 ms** de mediana,
2,2 ms no p95, 4,3 ms no pior de 300 quadros. Folga grande para 60 fps.

Pacote: a página da V4 é um chunk próprio de **114 kB (brotli)**, quase tudo Three.js.
O chunk principal do site foi de 71,9 para 72,0 kB (só a linha da rota).

## O que foi e o que não foi verificado

Verificado:

- os critérios do prompt, nos testes automáticos (linha, freada, nunca frear, autopiloto,
  deriva como estado, motivo do erro, fantasma);
- build, lint (nenhum aviso nos arquivos novos) e a suíte inteira (422 testes);
- no navegador: a página abre sem erro no console, a pista, as placas, as zebras e o HUD
  aparecem; com W apertado e sem volante o carro segue reto pela reta dos boxes; uma
  puxada de freio de mão no Grampo roda o carro e o HUD mostra "RODOU" e a deriva.

Não verificado:

- **se é divertido e se a direção no teclado é boa** (só o dono pode dizer);
- fps real com o laço do navegador: a aba de teste estava fora da tela e o navegador
  limitou o `requestAnimationFrame` a 1 por segundo. O número acima é o custo do quadro
  medido à mão, não fps;
- uma volta inteira dirigida pelo teclado no navegador, o fantasma salvo e o delta na tela
  (o fantasma e o delta só foram testados no Vitest);
- as marcas de pneu e as outras duas câmeras;
- celular, gamepad e outras GPUs.

## Depois do playtest

Se ficar divertido: migração em fases, como no ADR 0016 (só os modos de circuito; o solo
segue no pseudo-3D). Se não ficar: mexer no modelo (pneu, rampas do teclado, ajudas,
pista) e voltar a esta etapa.
