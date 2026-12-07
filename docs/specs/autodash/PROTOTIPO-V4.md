# AutoDash V4 — protótipo jogável (etapa 3)

Etapa 3 do [`PROMPT-V4-ENGENHARIA.md`](PROMPT-V4-ENGENHARIA.md), na opção B do
[ADR 0016](../../adr/0016-autodash-v4-pista-fisica-e-3d.md) (escolhida em 2026-12-04).
Um carro, uma pista curta com seis curvas diferentes, cronômetro e fantasma. Fica isolado
numa rota própria: nada do jogo atual mudou.

**Falta a parte que só o dono pode fazer: jogar e dizer se ficou divertido.** Se não
ficar, muda o modelo antes de qualquer migração.

**Rodada 2 (04/12, depois do primeiro playtest):** o dono achou a direção ruim. Ver
[o que mudou](#rodada-2-o-que-o-playtest-achou-e-o-que-mudou) no fim.
**Rodada 3 (04/12):** "melhorou, mas as curvas não obedecem e o carro não parece ter
inércia". Ver [rodada 3](#rodada-3-direção-assistida-e-inércia-na-tela).
**Rodada 4 (04/12):** o dono gravou a tela com o painel de teclas. Ver
[rodada 4](#rodada-4-o-que-o-vídeo-mostrou).

## Como jogar

```
cd web-garagem
npm run dev
```

Abrir `http://localhost:5173/autodash/v4` (a porta que o Vite mostrar). A página só
existe por essa URL; o menu do AutoDash não leva até ela.

Desde a D1 (05/12) a página abre num **lobby** (pista, modo, carro, acerto, pintura,
câmera, câmbio, recordes); Enter em CORRER leva ao semáforo. As teclas abaixo seguem
valendo dentro da corrida. Ver [Lobby, pausa e recordes](#d1-lobby-pausa-e-recordes).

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
| T / B / K | controle de tração (e de estabilidade) / ABS / direção assistida |
| M | liga/desliga o som |
| N | troca o **carro** (CARCARÁ, TORMENTA, ZÊNITE): física e som juntos, recomeça do grid. Fica salvo. Cada carro tem medalhas próprias em cada pista |
| V | troca a pintura do carro (8). Fica salva |
| X | troca a pista (Autódromo de Teste, Circuito da Serra). Cada uma tem fantasma, telemetria e medalhas. Fica salva |
| Controle | analógico esquerdo: volante · RT/R2 gás · LT/L2 freio · A/✕ ou RB/R1 freio de mão · Y/△ volta à pista · X/□ câmera · Start pausa · Back recomeça |
| O | rivais: pista livre → tranquilos → páreo → difíceis (recomeça a volta). Fica salvo |
| J | telemetria: velocidade por metro da volta atual contra a melhor, gás e freio, e o tempo perdido até ali |
| L | linha de corrida na pista (verde: dá para ir; amarelo: frear logo; vermelho: frear já) |
| I | painel de teclas: as teclas apertadas e o que foi ao carro (volante pedido, ângulo da roda, gás, freio). Ligado de início, para gravar a tela no playtest |
| F | mostra fps e ms por quadro |
| H | esconde a ajuda · Esc ou P pausa |

O fantasma é a melhor volta válida, salva no navegador em
`autodash_v4_fantasma:f4:<pista>:<carro>` (o `f4` é a versão da física; chave nova: recordes e fantasmas da física antiga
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

## Rodada 2: o que o playtest achou e o que mudou

O dono jogou a rodada 1 (144 fps cravados, câmera ok) e achou a direção ruim: "o carro
não vira, escorrega, sai de traseira fácil, não vira quando freia, freia pouco, freio de
mão forte demais, quase impossível de fazer drift, contraesterço e tração não se
sentem, acelera como elétrico sem marchas". Medido no teclado, na física da rodada 1:

| Queixa | Rodada 1 | Rodada 2 | Causa e mudança |
|---|---|---|---|
| Não vira freando | 14° de giro em 1,5 s (100 km/h, freio + volante) | 29° | o ABS usava o pneu da frente inteiro no freio; agora guarda aderência na medida do volante |
| Sai de traseira | tirar o pé a 150 km/h em curva: 26° de lado | 11° no pico, volta sozinho | margem da traseira pequena; equilíbrio 1,12 → 1,22, centro de massa 0,48 → 0,40 m, e o controle de tração agora também corta o motor quando a traseira passa de ~5° |
| Freia pouco | 100 a 0 em 35,5 m | 31,3 m | freio 1,3 → 1,5 g e pneu 1,2 → 1,35 de aderência |
| Freio de mão | 0,4 s a 80 km/h = rodou (180°) | 0,2 s: 15–21°; 0,4 s: 65–74° e volta; 0,7 s: roda | travava a traseira; agora freia 30% e tira 40% da aderência de lado |
| Contraesterço não se sente | só agia com as teclas soltas | age também com a tecla apertada, além de 3,5° de deriva, e gira o volante rápido | ninguém solta a tecla no meio da curva |
| Elétrico sem marchas | força = potência ÷ velocidade | motor com curva de torque, 6 marchas automáticas, corte de 0,12 s na troca, giro e marcha no HUD, som | `motor.ts` |
| Sem som | não havia som nenhum | motor pelo giro, pneu cantando no limite, limitador (`som.ts`) | Web Audio, sem arquivo |

Os casos acima viraram testes (`__tests__/sensacao.test.ts`). Com todas as ajudas, ainda
dá para errar: segurar o freio de mão demais roda o carro (teste). Sem controle de
tração (T), pé no fundo virando roda.

Números novos dos pilotos automáticos:

| Piloto | Volta |
|---|---|
| Linha de corrida | **52,24 s** |
| Linha a 88% | 52,71 s |
| Meio a 88% | 53,84 s, e sai da pista duas vezes |
| Nunca frear | 64,76 s, todas inválidas |

Freada: 6 → 55,03 s · 8 → 53,68 · 10 → 52,81 · 12 → 52,28 · **13 → 52,05** · 14 → 52,56 ·
16 → 54,43 e inválida. 0 a 100 km/h em ~3,6 s; final 278 km/h.

Verificado na rodada 2: os 17 testes da V4 e a suíte inteira (427), build, lint; no
navegador a página abre sem erro, troca marchas (154 km/h em 4ª depois de 7 s) e o HUD
desenha a marcha e a barra de giro (conferido lendo os pixels do canvas: o print do
painel corta o pé da página). **Não verificado:** o som (o navegador de teste não toca
áudio para ninguém ouvir) e, de novo, se ficou bom de dirigir. O visual não mudou nesta
rodada.

## Rodada 3: direção assistida e inércia na tela

**"As curvas não obedecem."** Medido segurando A a 120 km/h: a tecla levava as rodas a
12° em 0,3 s, o pneu da frente passava do pico (15° de deriva contra 8,6°) e o giro ia a
38°/s, caía a 9°/s e só então ficava em 26°/s. O carro mergulhava, quase endireitava e
depois virava.

Mudança (`controle.ts`): com a direção assistida (K, ligada de início) a tecla pede
*quanto virar*, não um ângulo de roda. A direção calcula o ângulo que dá esse giro,
partindo de para onde o eixo da frente está andando, e nunca passa do pico do pneu.
Agora o giro sobe liso e fica em 21°/s (1,24 g, o máximo do pneu), com o pneu da frente
em 6°. A 60 km/h, 45°/s estável. O mesmo cálculo contraesterça sozinho numa
derrapagem e endireita o carro com a tecla solta. Com o freio de mão puxado a ajuda se
afasta e volta ao soltar (é como se começa um drift). Com K desligado a tecla vira as
rodas direto, como antes. A física do carro não mudou: os tempos dos pilotos são os da
rodada 2.

**"Não parece ter inércia."** A física tinha, a tela não mostrava: o carro era um
bloco colado no chão e a câmera quase presa nele. Agora (`render3d.ts`, só desenho):

- a carroceria fica sobre uma suspensão de mola: rola 4° por g para fora da curva,
  mergulha 2,2° por g na freada e agacha na aceleração, passando um pouco do ponto;
- as rodas giram com a velocidade (um raio claro mostra o giro) e as da frente esterçam;
- a câmera sente a aceleração: acelerando fica até 1,2 m mais para trás, freando
  chega perto, e na curva escorrega até 0,9 m para fora; o rumo dela atrasa mais
  (4,5/s, era 6/s), então o carro gira dentro do quadro.

Teste novo em `sensacao.test.ts`: a 120 km/h o giro chega a 80% do final em 0,4 s,
não passa 30% do final e não cai abaixo de 85% depois do pico, com o pneu da frente no
pico e não além.

Verificado: 18 testes da V4, a suíte inteira (428), build e lint; no navegador, segurando
A dentro da Curva do Lago a 92 km/h o carro faz a curva no meio da pista a 1,12 g, a
carroceria inclina 4,5° e o HUD aparece inteiro (marcha, giro, luzes). **Não
verificado:** se agora obedece na mão de quem joga, e o som.

## Rodada 4: o que o vídeo mostrou

Vídeo de 100 s com o painel de teclas (I), olhado quadro a quadro (1 por segundo, e
quadros cheios nos momentos de erro). Sem narração no áudio.

O que se via: em toda curva lenta o carro chegava com quase o dobro da velocidade que
o pneu aguenta. Grampo a ~95 km/h (máximo ~58), Chicane a 145 (máximo ~74), Caracol a
119 (máximo ~85). No Curvão, onde a velocidade importa menos, 165–170 km/h, no limite.
Aos 0:26–0:28 o dono freou na placa de 150, soltou a 133 km/h achando que bastava e
entrou no Grampo a ~95. Nesse ponto o painel mostrava volante todo para a esquerda e
**roda a 2°**: a direção assistida punha a roda no máximo que o pneu dava, que não
bastava. Na tela isso parecia "o volante não obedece".

Causas e mudanças:

- **Não dava para sentir a velocidade:** chão e asfalto eram cor lisa, nada passava
  pelo carro. Agora há texturas geradas num canvas (grão e manchas no asfalto, faixas de
  corte e tufos na grama, filtragem anisotrópica). O asfalto também ficou mais claro: a
  cor do material multiplicava a das faixas e saía quase preto.
- **Não havia referência de freada além das placas:** agora uma linha de corrida pintada
  na pista (`linha.ts`, a mesma dos pilotos dos testes, que saiu de `__tests__`). A cor
  de cada metro à frente vem da freada que falta para chegar à velocidade daquele trecho,
  em fração do que o pneu dá: até 55% verde, até 85% amarelo, acima vermelho. A 188 km/h e
  141 m do Grampo, o trecho da curva já fica amarelo. L esconde.
- **Defeito, 1:36:** frear com S e Shift juntos travava a roda da frente com o ABS
  ligado. O freio de mão desligava o ABS das quatro rodas; agora só o de trás. Teste novo,
  que falha na versão anterior.

Medido: quadro com texturas e linha em 1,1 ms de mediana (1,7 ms no p95) a 1280×720; a
linha custa ~125 ms uma vez, ao carregar. 429 testes, build e lint passam. **Não
verificado:** se a linha e as texturas resolvem na mão de quem joga.

## Rodada 5: "o volante parece que não vira", "a emoção não existe", "não ouvi o som"

Segundo vídeo com o painel de teclas. Melhorou, mas o painel ainda mostrava a roda
entre 1° e 6° em curva rápida com o volante todo virado: não era a direção, era o
teto de aderência de um carro de rua (mu 1,35, sem asa). O pneu da frente não dava mais
força lateral, então a direção assistida não tinha para onde virar a roda.

Mudanças na física (`carro.ts`, física 3, chave nova do fantasma `f3`):

- **Asa:** força para baixo `½·ρ·ClA·v²` com ClA 2,2 m² (42% na frente). A 200 km/h
  soma ~0,45 g de aderência; parado, nada. `aderencia(def, v)` é a única conta de "quanto
  o pneu dá", usada pela física, pela direção assistida, pela linha e pelos pilotos.
- **Pneu e freio:** mu 1,35 → 1,5 e freio máximo 1,5 g → 2,0 g (o ABS segura no que o
  pneu dá). Equilíbrio de freio 68% na frente.
- **Linha de corrida mais cedo:** amarelo a 35% da freada possível, vermelho a 60% (era
  55% e 85%). No vídeo, quem freava ao ver o vermelho ainda entrava rápido: o tempo de
  reação come a margem.

Medido com os pilotos automáticos: boa linha 49,62 s; linha a 88% 50,19 s; pelo meio a
88% 51,40 s (2 voltas inválidas); sem frear nunca 63,03 s (2 inválidas). Varredura do
freio: melhor a 16 m/s² (49,37 s), 8 m/s² dá 51,72 s, 20 ou mais sai da pista. Pilotar
bem continua valendo tempo.

**Som (o defeito):** o som só nascia nas teclas de ação (R, Enter, C...). As de pilotar
(W/A/S/D) retornavam antes dessa linha, então quem só pilotava nunca ouvia nada. Agora
nasce em qualquer tecla.

**Som (o motor):** a V4 sintetizava um zumbido próprio, mas o projeto já tinha um motor
de som pronto no AutoDash antigo (`audio.ts`): modelo físico por pulsos num AudioWorklet
misturado com gravações reais em `public/autodash/som/` (créditos em `CREDITOS.md`). A V4
agora usa essa classe sem mudar nada nela (a trilha synthwave fica desligada). Motor de
início: V8 de virabrequim plano (gravação da Ferrari F136, 990–8860 rpm, cobre o corte
de 7600). N troca entre seis perfis; o nome e o crédito aparecem no alto da tela. Os
osciladores da V4 ficam de reserva para navegador sem Web Audio completo.

Por cima do motor, camadas da V4 (`som.ts`): pneu cantando (dois passa-bandas, mais alto
e mais agudo com a deriva), vento que cresce com o quadrado da velocidade, ronco da
zebra na frequência dos blocos, grama raspando, baque na batida (pela velocidade de
impacto, que `mundo.ts` agora guarda), tudo por um compressor. Onde cada roda pisa vem
de `piso()` em `mundo.ts` (zebra só nas curvas, igual ao desenho), com teste.

**Emoção na tela** (`render3d.ts`, `EMOCAO`, só desenho):

- câmera treme um pouco com a velocidade, bem mais na zebra e na grama, e dá um tranco
  na batida;
- campo de visão abre até +18° com a velocidade (era +10°);
- fumaça sai das rodas de trás quando o pneu escorrega, patina ou trava;
- a câmera segue a direção do carro mais devagar (4,5 → 3,2/s) e inclina um pouco na
  curva: o carro gira na tela quando vira, em vez de ficar sempre reto no meio;
- as rodas da frente aparecem viradas 1,8× o ângulo real. Com a direção assistida o
  ângulo certo em alta é pequeno e sumia na tela.

Medido: no navegador, a tecla W cria o som (contexto "running"), o banco da F136 carrega
no worklet, sai sinal (RMS 0,07 no mestre a ~5000 rpm), N carrega o RB26 e mostra o
aviso. Quadro com fumaça cheia em 0,7 ms de mediana (0,6 ms sem). Console sem erros.
**Não verificado:** se soa bem e se a emoção apareceu: isso é com quem joga.

## Rodada 6: carro, cenário e vento (sem playtest)

O dono saiu e pediu para seguir com o que não depende de testar na mão: física, vento,
sensação de velocidade, cenário, estética, customização, otimização. Nada desta rodada
foi jogado por ele; o que está aqui foi medido por código e visto em captura de tela.

**Carro (`modelo.ts`):** saiu o caixote. A carroceria é um perfil lateral de cupê
extrudado com chanfro, mais estreita que as rodas, com para-lamas em arco por cima
delas (é o que dá forma ao carro visto de trás, que é como se joga). Cabine de vidro,
asa sobre suportes, saia e difusor, faróis, lanternas com faixa de luz (acendem na
freada), escapamentos, retrovisores, rodas com aro e raios numa geometria só, e uma
sombra macia no chão. **V** troca a pintura entre oito (`PINTURAS`), salva no navegador.

**Cenário (`cenario.ts`):** céu em degradê (esfera que acompanha a câmera), dois anéis
de morros no horizonte (o de trás mais claro), nuvens, arquibancada com torcida e
cobertura de um lado da reta e prédio dos boxes do outro, pneus empilhados por fora das
curvas fechadas, placas de patrocínio (só marcas da casa) nas retas e quatro bandeiras
na reta que apontam e esticam com o vento. Tudo sorteado com semente: sai igual sempre.

**Otimização:** o cenário levou o quadro de ~0,6 para 2,7 ms e 125 chamadas de desenho.
Juntando peças do mesmo material numa geometria (raios das rodas, degraus e colunas da
arquibancada, postes das placas) caiu para 75 chamadas e 2,0 ms de mediana (CPU, com o
HUD). Folga grande para os 16 ms de 60 fps; os 144 fps do monitor do dono pedem 6,9 ms.

**Vento (`vento.ts`, física 4, chave `f4`):** brisa de 18 km/h com rajadas até ~32 km/h.
As rajadas são uma soma de senos no tempo da simulação, não sorteio: a mesma volta no
mesmo instante pega o mesmo vento. No carro (`carro.ts`):

- o arrasto e a asa usam o ar relativo (velocidade menos vento): vento contra tira
  velocidade de reta e dá mais carga na curva; a favor, o contrário;
- vento de través empurra de lado (área lateral 2,4 m²) com o centro de pressão 0,25 m à
  frente do centro de massa: o nariz vira a favor do vento;
- sem vento (e é assim nos testes de critério e nos pilotos) a conta é idêntica à
  anterior: teste novo confere bit a bit.

Medido nos testes (`vento.test.ts`): 8 m/s contra ou a favor mudam a velocidade depois
de 30 s de reta em mais de 1 m/s para cada lado; 10 m/s de través a 100 km/h deslocam o
carro entre 5 cm e 50 cm em 3 s (empurrão, não parede). No HUD, abaixo do mapa, uma seta
mostra para onde o ar vai visto do carro, a força e se é contra, a favor ou de lado. O
assobio do vento no som segue o ar relativo.

**Sensação de velocidade (`hud.ts`):** acima de 120 km/h aparecem traços nas bordas da
tela, correndo para fora a partir do horizonte, e uma vinheta escura nos cantos; os dois
crescem até 260 km/h. Ficam fora do meio da tela, onde está o carro.

**Telemetria (`telemetria.ts`):** grava a cada 5 m da volta a velocidade, o gás, o
freio, a marcha e a deriva. Por distância, não por tempo: duas voltas se comparam no
mesmo ponto da pista. A melhor volta válida fica salva no navegador
(`autodash_v4_telemetria:f4:...`), ao lado do fantasma. **J** mostra o gráfico no alto:
velocidade da atual (branco) contra a melhor (azul), gás e freio da atual, e quanto
tempo a atual perdeu ou ganhou até ali. Cada volta fechada deixa uma linha no console
(`[V4] volta 49.812 s · melhor · frente, muro`): é o registro da sessão, para o
próximo playtest dizer onde errou sem precisar de vídeo. Teste próprio.

**Setores (`setores.ts`):** a volta tem três setores de mesmo comprimento (~610 m). Ao
fechar cada um, o tempo aparece no meio da tela com a diferença para o mesmo setor da
melhor volta e uma cor: roxo é o melhor da sessão, verde é melhor que o da melhor volta,
amarelo é mais lento, cinza não vale (volta inválida). Três caixinhas no alto à esquerda
guardam as cores da volta em andamento. No fim da volta, o tempo grande no meio da tela
("MELHOR VOLTA!" em roxo, ou "NÃO VALEU"). Setor roxo e melhor volta tocam um sinal curto
(os do AudioBus antigo). É a notícia boa ou ruim a cada ~16 s, em vez de só no fim.

**A linha de corrida ficou mais conservadora por causa do vento:** com o vento do jogo,
o piloto automático seguindo a linha a 92% da aderência (o que passava limpo sem vento)
escapou de frente no Curvão em toda volta, sempre com vento a favor: na curva rápida a
asa pesa mais, e vento a favor tira carga dela. A 90% e a 89% ainda escapava às vezes;
a 88% fez 8 voltas limpas. A linha agora pinta pela velocidade de 88% (`LINHA.fator`),
com teste. Seguindo a linha certinho a volta fica em ~50,3 s; quem pilota bem anda acima.

**Verificado:** 444 testes (437 passam, 7 pulados) com o jogo fechado; com o jogo aberto
no navegador ao mesmo tempo, quatro testes pesados do AutoDash antigo estouram o tempo
por falta de CPU e passam sozinhos. Na tela (1280×720): carro, cenário, bandeiras,
indicador de vento ("VENTO 21 km/h CONTRA") e gráfico aparecem, sem erros no console.

**Não verificado:** se o vento se sente ao volante e se o carro novo e o cenário agradam.

### Medalhas e controle (rodada 6, continuação)

Os dois primeiros itens do `ESTUDO-EMOCAO-V4.md`, por serem baratos e de efeito grande.

**Medalhas (`medalhas.ts`):** bronze 53,0 s, prata 51,0 s, ouro 49,8 s no Autódromo de
Teste. Os tempos vêm dos pilotos automáticos com vento: seguir a linha pintada certinho
dá ~50,3 s (prata); ouro pede andar acima da linha. No HUD, abaixo dos setores, a
medalha que já tem e a próxima meta com quanto falta ("META OURO 49,800 · faltam 0,48").
Ganhar medalha nova mostra "MEDALHA DE PRATA!" no letreiro do fim de volta e toca o
sinal de recorde. A medalha sai do melhor tempo, que já fica salvo junto do fantasma.
Conferido com o piloto automático: bronze na volta de saída do grid (52,27 s), prata na
lançada (50,28 s).

**Controle (`gamepad.ts`):** Gamepad API do navegador, sem dependência. Analógico com
zona morta de 8% e curva (expoente 1,6: mais fino perto do centro), gatilhos de 0 a 1
direto no gás e no freio, sem a rampa do teclado. Tecla de direção apertada manda no
volante; gás e freio valem o maior dos dois; dá para misturar. O controle também liga o
som (se o navegador aceitar o botão como gesto) e acende a luz CONTROLE no HUD. Conferido
com um controle simulado na página: analógico a 60% para a esquerda dá volante 0,40 (e
ângulo assistido de 0,22 rad nos primeiros metros), RT no fundo leva a 129 km/h em 5 s,
Start pausa e despausa. **Não verificado com um controle de verdade.**

### Rivais na pista

Terceiro item do estudo. Três carros (`rivais.ts`) guiados pelo piloto automático, que
saiu de `__tests__/pilotos.ts` para `piloto.ts` (os testes importam de lá, sem mudança).
Cada um segue a linha de corrida a uma fração da aderência: ROCHA 86%, VIDAL 83%, KATO
80%, todos abaixo dos 88% que passam limpos com vento. Nascem 160 m, 520 m e 1000 m à
frente do jogador, já andando. Mesma física e mesmo vento do jogador; se rodarem ou
ficarem presos por 2,5 s, voltam para a linha sozinhos.

- **Colisão carro a carro:** cada carro é dois círculos de 1 m (frente e trás). O
  encontro mais fundo separa os dois e troca um impulso no ponto de contato, com giro:
  toque de lado na traseira roda o outro. Batida por trás conserva o momento (teste).
  Batida em rival não invalida a volta; faz o tranco de câmera e o baque do som.
- **Na tela:** carro com a pintura e o nome em cima, pontos coloridos no mapa e, acima da
  marcha, o mais perto à frente (até 400 m) e atrás (até 150 m), amarelo e vermelho quando
  colados.
- **No som:** o rival mais perto (até 120 m) ronca num motor sintetizado simples, mais
  alto e mais aberto quanto mais perto, no lado certo do estéreo e com Doppler (o tom
  sobe chegando e desce indo embora).
- **O** liga e desliga (salvo no navegador) e recomeça a volta.

Medido: nos testes, os três dão quase três voltas em 160 s com vento sem nenhum resgate.
No navegador, a física dos três junto com a do jogador custa ~18 µs por passo (4 ms por
segundo de jogo). 462 testes passam, build e lint limpos. **Não verificado:** se disputar
com eles é divertido, e se 80–86% é rápido o bastante para dar trabalho.

### Segunda pista: Circuito da Serra

Quinto item do estudo ("uma pista só cansa"). **X** troca de pista; a escolhida fica
salva (`autodash_v4_pista`), e fantasma, telemetria e medalhas são de cada pista (a chave
já tinha o id da pista). A cena 3D é montada de novo na troca, porque o cenário sai do
traçado; câmera e linha pintada continuam como estavam.

"Circuito da Serra" (`serra`), 2.013 m, 12 m de largura. É o contrário do Autódromo de
Teste: rápido, de reta longa, em vez de travado.

| Curva | Raio | O que pede |
|---|---|---|
| Gancho | 18 m, 120° | fim da Reta Principal (~500 m): frear do máximo ao mínimo, a maior freada do jogo |
| Chicane do Mirante | 30 m, 45° + 45° | no meio da diagonal; quem não alinha perde a saída da reta |
| Curvona | 220 m, 100° | longa e de pé embaixo se a linha for boa |
| Esquina | 45 m, −40° | aperta logo depois da Curvona: frear ainda virando |
| Curva da Ponte | 60 m, 90° | a curva de freada clássica |
| Esses | 140 m, −30° + 30° | rápidos, troca de lado sem tirar o pé |
| Dupla | 70 m, 50° + 40° | duas metades com 30 m de reta: o ritmo da saída vale a Reta Principal |

O traçado foi desenhado com um script que fecha a volta e mede a menor distância entre
trechos (mais que dois muros e um respiro: 62 m contra 36 m pedidos). A primeira versão
terminava num arco e o carro nascia na grama; agora termina numa reta de 80 m.

Medido (pilotos automáticos, voltas lançadas): a linha a 80% fecha em 54,98 s, a 88% em
53,54 s, a 92% em 52,93 s; com vento, 54,94 / 53,51 / 52,90 s, todas limpas. Medalhas:
bronze 56,3 s, prata 54,2 s, ouro 53,0 s, na mesma lógica do Autódromo (a linha pintada
fica entre prata e bronze; ouro pede andar acima dela). No navegador a troca não deu
erro e o desenho custa o mesmo nas duas pistas. `pistas.test.ts` cobre, para toda pista
da lista: volta fechada, sem trecho encostando em outro, grid no asfalto, medalhas em
ordem e a linha a 88% com vento limpa entre bronze e ouro. **Não verificado:** se a
pista é boa de pilotar, e se o gancho no fim de uma reta de 500 m é emoção ou só freada.

### Largada com semáforo

Quarto item do estudo. A cada começo (abrir o jogo, Enter, trocar de pista) cinco luzes
acendem no meio da tela, uma a cada 0,6 s, e apagam todas juntas depois de mais 0,3 a
1,4 s sorteados: não dá para decorar. Enquanto acesas, o carro fica preso no freio e os
rivais esperam; o gás pode ser apertado (o lançamento com o gás no fundo e sem tração
patina, o que já é o pequeno desafio da largada). Apagou: "VAI!", e depois o tempo de
reação, do apagar até o gás começar a subir (no teclado a rampa leva ~0,25 s até a
metade, então a reação conta desde 10% de gás). Até 0,3 s é "LARGADA PERFEITA", com o
som de lançamento perfeito do AudioBus; as luzes usam os sons de semáforo dele. A reação
vai para o console (`[V4] largada: reação ...`). O cronômetro da volta continua
começando na linha, 40 m depois do grid: a largada não mexe em tempos nem fantasmas.

Medido no navegador: o carro fica parado nas luzes (x muda 0,01 m) e a reação sai certa
(apertar 0,2 s depois de apagar dá 0,28 s). `largada.test.ts` cobre a sequência das
luzes, a janela sorteada e a medida de reação. **Não verificado:** se a espera de ~4 s a
cada Enter cansa (é fácil encurtar em `LARGADA`).

### Retorno do dono (04/12, sem vídeo)

"O jogo já está divertido, porém a direção ainda está estranha." Ele vai gravar uma
gameplay de Roblox para mostrar o que espera. Não mexi na direção sem essa referência:
mudar às cegas arrisca desfazer o que já ficou bom.

### Serra com cara de circuito de verdade (pedido: sensação "profissional")

- **Brita (física):** caixa de brita por fora do Gancho, da Chicane do Mirante e da Curva
  da Ponte, de 25 m antes da curva a 45 m depois (`PistaDef.britas`, `pista.brita`). Na
  brita o pneu segura menos que na grama e as rodas afundam (`BRITA`: mu 0,45, ~0,75 g
  sem frear): de 120 km/h o carro para em menos de 70 m, menos da metade da grama. Quem
  passa reto na freada do Gancho para antes do muro, perde tempo e a volta não vale.
  Levanta poeira bege e raspa mais alto no som. Rivais usam o mesmo chão. O Autódromo de
  Teste não tem brita, então a física dele não mudou (teste); a chave do fantasma segue
  `f4` porque só muda o que acontece fora da pista, onde a volta já não vale.
- **Fim de tarde na montanha (`AMBIENTES.serra` em `cenario.ts`):** sol baixo e quente,
  céu alaranjado no horizonte, serras recortadas mais altas e mais perto, neblina quente,
  mais que o dobro de pinheiros (620), nuvens rosadas. O Autódromo de Teste segue no dia
  claro.
- **Lugares com nome:** o rio corre por fora da Reta do Rio e desce para longe da pista
  nas duas pontas; uma passarela com a faixa "CIRCUITO DA SERRA" cruza a pista na reta
  antes da Curva da Ponte; o morro do Mirante, com a torre e a bandeira, fica por fora
  da chicane; pedras grandes por fora da Curvona.
- **Pórtico de largada (as duas pistas):** viga sobre a linha com o nome da pista e as
  cinco luzes, que acendem junto com o semáforo do HUD.
- **Defeito antigo corrigido:** as faixas do chão do lado direito da pista (linha branca
  da borda, zebras e brita) ficavam de costas para a câmera e não eram desenhadas desde a
  primeira versão. Agora aparecem dos dois lados (`faixa.test.ts`).

Medido no navegador (painel visível): desenho ~1,1 ms por quadro na Serra (52 chamadas)
e ~1,2 ms no Autódromo; conferi de cima e da cabine a brita, o rio, a passarela, o
mirante e o pórtico com as luzes. **Não verificado:** se a brita no Gancho é castigo
justo ou demais, e se o fim de tarde atrapalha enxergar os pontos de freada.

### O vídeo do Roblox (GT3 em pista longa, 04/12)

O dono mandou ~5 min de gameplay de um jogo de GT3 no Roblox para mostrar a direção que
ele quer, com destaque para o câmbio sequencial. O que o vídeo mostra e o que foi feito:

- **Câmera que segue o rumo, não o nariz** (commit 38caaa0): lá a câmera vem atrasada
  atrás da direção em que o carro anda, então na curva o carro aparece girado uns 20–25°,
  de lado, com as rodas da frente esterçadas à vista. Aqui a câmera segue `psi + deriva`
  com atraso de 1,5/s (`EMOCAO.segueRumo`). Medido pelo piloto automático: o carro
  aparecia girado 6–16° nas curvas, agora 12–33° (Grampo 33°, Curva do Lago 22°,
  Curvão 14°).
- **Câmbio sequencial (`motor.ts`, `Cambio.manual`):** E sobe e Q reduz (no controle, RB
  e LB); a primeira troca liga o modo, e Z volta ao automático. A escolha fica salva em
  `autodash_v4_cambio`. Uma marcha por toque, a troca leva 60% do tempo da automática, e
  o carro fica na marcha até o corte, como no vídeo. A redução que passaria do corte é
  recusada (folga de 250 rpm), e o HUD mostra "GIRO ALTO: NÃO REDUZ" debaixo da marcha.
  Embaixo da marcha o HUD também diz "SEQUENCIAL · E/Q" ou "AUTOMÁTICO". O freio de mão
  no controle passou para o A. A física do automático não mudou, então as chaves de
  recorde seguem as mesmas. Testes em `sequencial.test.ts`.
- **Chama no escapamento na redução:** um cone laranja aditivo em cada cano, que pisca
  0,15 s quando a marcha cai em movimento.
- **Já existia:** a barra de giro que fica vermelha antes da troca, as luzes de TC/ABS e
  as barras de uso dos pneus (frente/trás), que mudam de verde para laranja e vermelho
  como lá.
- **Não copiado:** os quatro pneus separados. A física mede o uso por eixo, não por
  roda; inventar quatro números seria mentir no HUD. Também não foi mexido em nada para
  facilitar andar de lado.

Verificado no navegador: E ligou o sequencial e subiu para 2ª. A 160 km/h em 4ª, Q foi
recusado com o aviso. A chama aparece atrás dos canos na redução e some sozinha. Suíte
completa verde (481). **Não verificado:** se a direção ficou menos "estranha" com a
câmera nova e o sequencial; isso só o dono diz jogando.

### "O volante não vira, tá faltando ângulo" (04/12, depois do sequencial)

Medido com a direção assistida e o volante no fundo: o carro já faz a curva no máximo
que o pneu aguenta (1,44 g a 60 km/h, 1,64 g a 160 km/h), e deixar a traseira mais solta
(equilíbrio 1,22 → 1,06) quase não fecha o raio (122,6 → 123,4 m a 160 km/h) e deixa a
tirada de pé mais nervosa (deriva máx. 7,6° → 24,9° a 60 km/h). O que faltava era na
tela: em alta a curva no limite pede 4–6° de roda, e tanto a roda desenhada (1,8× o
real, 7–9°) quanto a barra "roda" do HUD (contra o batente de 31°) mal se mexiam.

Agora as duas medem contra `anguloNoLimite` (geometria L/R + 35% do pico de deriva):
volante no fundo desenha a roda a 23–27° em qualquer velocidade (antes 34° parado e 7°
a 200 km/h), e a barra enche quando a curva está no limite. A física não mudou.
Teste: `roda-na-tela.test.ts`.

Depois do desenho, a física (física 5, chaves novas de fantasma e telemetria). Medido
com a direção assistida, tecla segurada:

- **Atraso não é:** metade do giro chega em 0,12 s; rampa mais rápida no teclado
  (3,5 → 7/s) quase não muda isso.
- **Traseira mais solta não é:** equilíbrio 1,08–1,12 aponta o carro só ~1° a mais
  para dentro, perde tempo e invalida volta do piloto a 92%.
- **Limite é:** pneu 1,5 → 1,6 e asa de GT3 (ClA 2,2 → 3,0 m²). Raio no limite a
  60/100/160 km/h: 19/53/122 m → 18/48/110 m. Com aderência 1,65 ou mais o carro gira
  freando na curva (31° de deriva a 100 km/h, o teste pede menos de 11°), em qualquer
  divisão de freio testada (0,68–0,80); por isso 1,6.
- **Custo:** a linha de corrida ganha menos do meio da pista (2,4% → 1,4%, ~0,7 s por
  volta). O critério do PROMPT-V4 só pede tempos diferentes; o teste passou a pedir 1%.
- **Medalhas refeitas** pelos pilotos com vento: Autódromo 48,6 / 49,7 / 51,6 (a 80%,
  88% e 92% fecham em 50,1 / 49,0 / 48,4 s); Serra 51,7 / 52,8 / 54,8 (53,4 / 52,1 /
  51,6 s).

**Não verificado:** se agora "vira" na mão do dono; recordes antigos não valem mais.

### Laboratório de acertos, gravação da mão e marcha na roda do mouse (04/12)

Depois do [estudo da curva](ESTUDO-CURVA-V4.md) ("não vira direito"):

- **U troca o acerto** (`acertos.ts`), salvo em `autodash_v4_acerto`, cada um com
  recordes e fantasma próprios (o `id` do carro entra na chave). O nome aparece no HUD,
  em cima da barra de giro.
  - **Atual:** 56% do peso na frente, estável, sai de frente no limite.
  - **Motor atrás:** 42% do peso na frente, equilíbrio 1,1. Mesmo raio, mas a traseira
    trabalha e no Gancho o nariz entra (~20° contra 6°).
  - **Aderência alta:** pneu 1,8, fecha a curva ~10% (R160 109 → 98 m). Precisou da
    direção assistida respeitar o círculo de atrito (`circuloNaAssistida`): freando
    forte, o giro pedido fica no que sobra do pneu. Sem isso ele rodava 50° numa freada
    virando; com isso, 4°.
  - Os três passam nas queixas da `sensacao.test` e fecham a Serra limpos a 88%
    (`acertos.test.ts`). As medalhas seguem as do Atual.
- **Telemetria da mão:** cada volta grava também volante, roda (fração do limite) e uso
  do pneu da frente e de trás, a cada 5 m. **Y** baixa um arquivo com as voltas da
  visita (pista, acerto e tudo isso) para a pasta Downloads, para estudar onde o carro
  não fez o que foi pedido.
- **Roda do mouse troca marcha** (pedido do dono): para cima sobe, para baixo reduz,
  e liga o sequencial como E/Q. Soma os eventos pequenos do touchpad e espera 0,15 s
  entre trocas: um gesto, uma marcha (`roda-marcha.test.ts`). A página não rola
  enquanto se joga.

Verificado no navegador: U passa pelos três (chaves `f5:proto-1:proto-gt-traseira` e
`...-aderente`). Na roda, para cima subiu para a 2ª, e para baixo a 86 km/h foi recusado
pela proteção de giro. Y sem volta avisa "Nenhuma volta ainda". Suíte completa verde
(506). **Não verificado:** o download do arquivo com voltas de verdade, e qual acerto é
o certo: isso é do dono.

### Rodada de voltas para análise (04/12)

O dono gostou do **Aderência alta** e perguntou do motor atrás. Entrou um quarto acerto,
**Motor atrás + aderência** (42% na frente, equilíbrio 1,1, pneu 1,8, círculo na
assistida), que passa nas mesmas queixas do `acertos.test.ts`.

O arquivo do Y agora traz, a cada 5 m: tempo desde a linha, distância do centro da
pista (a rota), piso (asfalto, zebra, grama, brita), além do que já trazia. Traz também,
por volta, os avisos com o metro onde aconteceram, o câmbio e as ajudas.

`__tests__/analisar-voltas.test.ts` lê o arquivo e escreve um relatório em markdown.
Por pista e acerto, compara cada volta e cada curva com o piloto automático no mesmo
acerto (92%, com vento): tempo no trecho, ponto de freada, velocidade de entrada,
mínima e saída, volante, roda contra o limite, uso de frente e trás, deriva, roda na
grama e posição na tangência. Também diz o que aconteceu em cada curva: saiu de
frente, freou cedo ou tarde, entrou rápido demais, saiu lento. No fim aponta onde mais
perdeu. Conferido com voltas do piloto a 78–84% salvas no mesmo formato.

    VOLTAS=arquivo.json SAIDA=relatorio.md npx vitest run analisar-voltas

### As 12 voltas do dono na Serra (05/12)

Arquivo do Y com 12 voltas, todas no sequencial e com as ajudas ligadas. Relatório
completo, curva por curva, em `relatorios/voltas-2026-12-05.md`.

| Acerto | Voltas | Válidas | Melhor | Desvio | Roda na grama por volta |
|---|---|---|---|---|---|
| Atual | 4 | 0 | 47,84 | 2,17 s | 75–135 m |
| Motor atrás | 2 | 0 | 48,26 | 1,93 s | 100–115 m |
| Aderência alta | 3 | 2 | 46,47 | 1,26 s | 0 nas válidas |
| Motor atrás + aderência | 3 | 2 | **43,73** | **1,03 s** | 0 nas válidas |

- **"Não vira" medido:** com pneu 1,6 o dono abre a curva e põe roda na grama em quase
  toda volta, e nenhuma volta vale. Com 1,8 as voltas valem, e com o peso atrás ainda
  ficam mais rápidas e mais regulares. O dado concorda com o que ele sentiu.
- **Como ele dirige:** no teclado, em toques. Volante no fundo ~28% do tempo, parcial
  ~29%, solto ~42%, e 50–70 liga-desliga por volta. Em toda curva o volante bate 100%.
  Com a assistida, volante no fundo põe a frente no pico, por isso o relatório marca
  "frente no limite e traseira folgada" em quase toda curva. Com o peso atrás a traseira
  trabalha mais (0,90–1,00 contra 0,80–0,94).
- **O piloto automático está lento demais:** o dono foi 4–6 s mais rápido que ele a 92%.
  Passou na Chicane do Mirante a 127–155 km/h, contra 76–85 do piloto, porque ela quase
  dá para fazer reta com a largura da pista. Na Esquina fez mínima de 131–148 km/h,
  contra 98. A linha de corrida (e a linha pintada, tecla L) é conservadora demais em
  curva curta, e as medalhas (ouro 51,7) ficaram fáceis: o dono fez 43,73.
- **Voltas guardadas:** cada volta fechada vai para o navegador (`autodash_v4_voltas`,
  as últimas 40, ~21 KB cada) e sobrevive a recarregar a página; Y baixa todas.

### Depois das voltas: padrão, câmera do capô e histórico (05/12)

- **Acerto padrão:** Motor atrás + aderência, que foi o mais rápido e o mais regular nas
  voltas do dono. A chave nova `autodash_v4_acerto2` faz todo mundo começar nele. Os
  outros três seguem no U: o dono quer manter os jeitos de dirigir.
- **Câmera do capô:** o dono controla melhor por ela, mas "não vê a pista à frente".
  Mudou de 1,15 m olhando reto 30 m à frente para 1,4 m olhando 38 m à frente e um
  pouco para baixo, com +8° de campo de visão. Na curva a "cabeça" vira para dentro: o
  giro do carro em 0,35 s, até 0,3 rad (`CAPO` em `render3d.ts`). A câmera escolhida
  fica salva (`autodash_v4_camera`). Conferido de dentro da Curva da Ponte: a pista que
  dobra aparece.
- **Histórico geral:** cada volta fechada deixa um resumo em `autodash_v4_historico`:
  quando, visita, ordem na visita, pista, acerto, tempo, se valeu, metros na grama,
  avisos, câmbio e câmera. Fica de todas as visitas, até 3000 voltas, e o Y baixa junto.
  O relatório ganhou a seção "Histórico geral" (primeiras contra últimas voltas de cada
  acerto e a ordem em que foram feitas), para separar o acerto do treino. O dono
  levantou isso: gostou mais do Aderência alta, que tinha treinado antes. Nas 12 voltas,
  o Atual testado por último, já com treino, ainda foi para a grama por 95 m.

### Serra com relevo, chicane de verdade e piloto que anda (05/12)

Retorno do dono depois de jogar a Serra: gostou, mas faltou subida e descida, e queria
curvas mais abertas para ultrapassar e se sentir no controle. As voltas dele
(`relatorios/voltas-2026-12-05.md`) mostraram ainda que a chicane dava para fazer quase
reta e que o piloto automático estava 4–6 s mais lento que ele.

- **Linha de corrida nova (`linha.ts`):** a antiga era um elástico (cada ponto ia para o
  meio dos vizinhos), que acha o caminho mais *curto*, não o mais aberto: na Chicane do
  Mirante e na Esquina ela tinha raio menor que o da própria pista. Agora é a linha de
  menor curvatura: cada ponto anda de lado até igualar a curvatura à dos vizinhos, do
  grosso (um ponto a cada 32 m) ao fino (a cada 2 m), a 1,8 m da borda. É a linha
  pintada da tecla L, a dos rivais e a dos pilotos dos testes. Na Serra de antes, com o
  acerto padrão, o piloto a 92% caiu de **49,91 para 44,76 s** (o dono fez 43,73,
  cortando a chicane). Por curva, contra o dono: Esquina 98 → 152 km/h (dono 131–161),
  Curvona 107 → 156 (dono 161–167), chicane 76 → 114 (dono 127–155).
- **Chicane do Mirante:** dois arcos de 18 m a 65° com 8 m entre eles (eram 30 m a 45°
  com 12 m). Medido pela linha de menor curvatura usando a pista inteira até a grama, o
  carro inteiro fora só na borda: não passa de ~86–90 km/h no limite do pneu (antes
  130–142). O piloto a 92% passa a 83 km/h.
- **Curvas mais abertas:** Curva da Ponte 60 → 90 m (uma curva longa de 141 m, para
  andar lado a lado) e Dupla 70 → 95 m, que solta o carro mais rápido na Reta Principal e
  dá vácuo até o Gancho. Piloto a 92%: Ponte 110 → 151 km/h, Dupla 162 → 191. A Reta do
  Rio, que fecha a volta, encolheu de 96 para 29 m (o rio continua ao lado).
- **Relevo (desenho e física, física 6):** as peças da pista ganharam altura (`alt`, no
  fim da peça). Entre elas a altura vai em rampa, alisada por três médias móveis de 80 m,
  e a pista guarda altura, inclinação e curva vertical por metro (`z`, `inclina`, `kv`).
  A Serra desce 33 m entre o alto e o fundo: a largada fica no alto, e 180 m depois da
  linha a Reta Principal passa uma lombada e despenca a ~7% para o Gancho, no fundo do
  vale. Depois sobe para a chicane na crista do Mirante, desce pela Curvona para um vale
  na Esquina, a Ponte sobe, os Esses têm crista no meio do S, a Reta do Rio fica embaixo
  e a Dupla sobe até 12% de volta. Rampa máxima 12%; raio vertical mínimo 495 m no vale
  e 663 m na crista.
  - *Por que na física também:* só no desenho, a subida seria decoração. Com a física, a
    freada do Gancho é morro abaixo (mais longa) e a crista dos Esses deixa o carro leve
    no meio do S. Em `carro.ts`, `Chao` leva a gravidade ao longo do chão (`rampa`) e o
    peso aparente (`carga = cos θ + v²·kv/g`, de 0,15 a 2,2), que multiplica a carga
    estática dos eixos e o rolamento; a asa não muda. Parado no freio, o carro não desce
    o morro. Na pista plana `chaoDaPista` devolve null e a conta é a mesma de antes: o
    Autódromo de Teste não mudou (testes). A linha (`perfil`) e a cor da freada da
    linha pintada levam rampa e carga em conta. Medido pelo piloto a 92%: a Esquina, no
    vale, passa a 162 km/h (152 sem relevo), e a Dupla, na compressão, a 191 (169).
  - *Desenho:* `terreno.ts` monta uma malha de 8 m que fica na altura exata do trecho
    mais próximo até um pouco além do muro e, mais longe, faz a média entre os trechos,
    ganha morros e baixa até o plano do horizonte (o rio cava um vale). Entre o asfalto
    e o muro há uma faixa de grama na altura da pista, e o muro desce 1 m para dentro do
    chão: o terreno nunca fura a pista (teste). Asfalto, zebras, brita, muro, linha
    pintada, placas, pórtico, cenário, árvores, rio, passarela e mirante assentam no
    chão. Carro, rivais e fantasma ficam na altura da pista e inclinados com ela.
  - *Câmera:* seguindo a inclinação, a rampa não aparecia na tela. A câmera de trás e a
    de longe agora andam na altura do carro e miram nele sem inclinar junto com a rampa,
    então a pista à frente aparece subindo ou despencando. A do capô inclina pela metade
    (`CAPO.rampa`).
- **Medalhas (`medalhas.ts`):** valem para o acerto padrão (`ACERTO_PADRAO`, Motor atrás
  + aderência) e seguem uma regra fixa: ouro = piloto a 92% − 0,2 s, prata = piloto a
  88% (a linha pintada) + 0,4 s, bronze = piloto a 80% + 1,2 s, todos com vento.
  Serra: 43,9 / 44,9 / 47,0 (pilotos em 44,10 / 44,52 / 45,80 s). Autódromo: 43,2 /
  44,2 / 46,1 (43,37 / 43,81 / 44,86 s). Antes eram 51,7 / 52,8 / 54,8 na Serra.
  `pistas.test` passou a correr com o acerto padrão.
- **Testes:** `relevo.test.ts` (Autódromo plano e com a física igual, a Serra sobe e desce
  mais de 30 m sem quina, rampa tira e dá velocidade, parado no freio não desce, vale
  vira mais e crista menos, terreno não fura a pista). Em `criterios.test` a varredura
  da freada foi até 24 m/s²: com a linha mais aberta, 22 ainda fica na pista e 24 sai.

Medido no navegador (Serra, piloto automático, 1280×720): o quadro inteiro (física,
desenho e HUD, esperando a GPU) custa 4,0–4,5 ms na mediana e 5,6 ms no p95, igual ao
Autódromo (4,7 / 5,6 ms); 60 fps pedem 16,7. O painel estava escondido, então medi o
custo de cada quadro e não os quadros por segundo. Conferido de trás, do capô e de longe:
a descida para o Gancho, a subida para o Mirante e o rio no vale. Recordes, fantasmas e
telemetria antigos não valem mais (chaves `f6`). **Não verificado:** se o relevo e a
chicane ficaram bons de pilotar, se a lombada da Reta Principal a mais de 250 km/h
assusta ou diverte, e se as medalhas novas têm a dificuldade certa. Isso é do dono.

### Ré, câmeras, retrovisor e Serra de 3,5 km (05/12, depois das voltas do dono)

O dono aprovou a pilotagem e pediu: câmera de dentro, ré, câmera de ré, retrovisor, olhar
para trás e uma Serra mais longa onde dê para passar de 250 km/h (o recorde dele era
~232–240 km/h no fim da Reta Principal, que tinha ~500 m).

- **Ré:** parado, segurar o freio 0,35 s engata; de ré o freio acelera para trás até
  42 km/h e o gás freia; parado, o gás volta para a 1ª. No sequencial, reduzir da 1ª
  parado engata. O HUD mostra R.
- **Câmeras:** C passa por atrás, capô, longe e **dentro** (banco do motorista, painel,
  volante que gira, preso ao chassi). Segurar **Tab** mostra o carro de frente; a ré liga
  uma câmera alta na frente, mirando atrás. O **retrovisor** espelhado fica no alto da
  tela (tecla 1, salvo). De ré, andar de costas não conta como deriva no HUD nem no som.
- **Serra de 3,49 km** (era 2,0): a Reta Principal tem ~1,1 km da linha ao Gancho, com
  um vale e a Lombada antes da descida; a subida para a chicane ganhou 200 m e a Esquina
  abre a Reta do Vale (560 m). O piloto a 92% chega a **260 km/h** no metro ~975.
- **Terreno:** na saída do Gancho um nó da malha puxava a altura da descida (mais alta) e
  a grama subia 0,10 m acima do asfalto no muro. Perto da pista nenhum nó passa da menor
  altura do asfalto em volta (menos o palmo de sempre); o teste segue com o limite antigo.
- **Medalhas** (acerto padrão, vento, volta lançada; pilotos 70,68 / 68,94 / 68,15 s):
  ouro 67,9, prata 69,3, bronze 71,9. A pista mudou de id para `serra-longa`: fantasma,
  telemetria e recordes da Serra de 2 km não se misturam (a física não mudou: `f6`).
- **Medido:** quadro na Serra nova 4,8 ms mediana, 5,1 ms p95 (com retrovisor); na Serra
  antiga o retrovisor custava ~1–1,7 ms a mais. Suíte, lint e build verdes.
  **Não verificado:** se a câmera de dentro e o retrovisor ficaram bons de usar pilotando,
  e se a Serra longa é divertida — isso é do dono.

### Três carros: N troca o carro (05/12, linha B2 da consolidação V5)

Estudo `estudos-v5/07-veiculos.md`, passos 1 e 2. Novo `v4/carros.ts` com a lista `CARROS`
(id, nome, resumo, motor sonoro, `CarroDef`). Os três são de tração traseira e só mudam
números: nenhuma física nova, nenhum carro antigo mexido, por isso `FISICA` segue 7.

- **CARCARÁ** (boxer 6): é o acerto padrão (`ACERTO_PADRAO.def`), mesmo objeto e mesmo id
  `proto-gt-traseira-aderente`. Recordes, fantasmas e medalhas de hoje seguem valendo.
- **TORMENTA** (V8 plano, 611 cv, id `tormenta-1`) e **ZÊNITE** (V12, 920 kg, muita asa,
  id `zenite-1`): os números do esboço medido (`anexos/07-carros-esboco.ts`), com o acerto
  abaixo. `largura` e `comprimento` estão no `CarroDef` de cada um (decisão C2); o desenho
  ainda é o cupê de hoje, nas proporções do carro (silhueta própria é depois).

**Decisão das teclas (o dono confirma jogando):**

- **N troca o carro** e com ele a física e o som. O som solto do carro saiu: a chave antiga
  `autodash_v4_motor` não é mais lida; a nova é `autodash_v4_carro`.
- **U segue sendo o laboratório de acertos, só no CARCARÁ.** Nos outros carros U avisa
  "Acertos são do CARCARÁ". O HUD mostra `CARCARÁ · MOTOR ATRÁS + ADERÊNCIA · N/U`.
- **Medalhas só no CARCARÁ** (decisão C3: as dos outros carros esperam o piloto novo, fase
  C). Nos outros a meta de medalha some do HUD, nenhuma medalha é dada, o HUD mostra
  `· MEDALHAS DO CARCARÁ`, e o console diz que as medalhas são do carro padrão.
- Os registros de volta (Y e o histórico) guardam o acerto no CARCARÁ e o id do carro nos
  outros. O câmbio nasce na lenta do motor do carro (`novoCambio`; a do CARCARÁ é a mesma).

**Acerto da TORMENTA e da ZÊNITE.** Na Serra de 3,5 km o esboço fazia volta inválida a 92%
(no estudo, com a Serra de 2 km, também a 84%). Medido trecho a trecho com o piloto:

- TORMENTA chegava à freada da descida (s ≈ 1080 m) **20 km/h acima** do alvo: mais rápida
  na reta, pedia mais desaceleração que o freio de 2,0 g dava, e rodava (46° de deriva).
  **Freio 2,0 → 2,3 g.** O 100→0 não mudou (23,8 m: ali quem limita é o pneu).
- Depois ela saía de frente na curva rápida de s ≈ 2170 m, abrindo 2 m além do CARCARÁ: a
  asa estava mais atrás (40% na frente) que o peso (46%), e em alta a frente saturava antes.
  **Asa na frente 0,40 → 0,48.**
- ZÊNITE saía de frente na curva rápida da crista (s ≈ 3430 m) a 92%, pelo mesmo motivo
  (asa 44%, peso 46%, com 4,0 m² de asa). **Asa na frente 0,44 → 0,46.**

**Medido** (física a 240 Hz, sem vento, piloto na linha de corrida, melhor de duas voltas
lançadas; todas válidas de 80 a 92%; a 94% TORMENTA e ZÊNITE saem num ponto e o CARCARÁ
roda, ou seja, a folga dos três é parecida):

| | CARCARÁ | TORMENTA | ZÊNITE |
|---|---|---|---|
| Serra 84% / 92% (s) | 69,78 / 68,14 | 65,05 / 63,60 | 59,83 / 58,43 |
| Autódromo 84% / 92% (s) | 44,21 / 43,24 | 41,89 / 40,90 | 38,85 / 37,87 |
| Uso médio do pneu frente / trás, Serra 92% | 0,32 / 0,41 | 0,37 / 0,49 | 0,33 / 0,45 |
| Deriva máxima / média na volta, Serra 92% (°) | 13,0 / 1,05 | 6,6 / 1,01 | 4,6 / 0,75 |
| Deriva no Gancho, 130 → 60 km/h (°) | 10,1 | 5,0 | 3,5 |
| Deriva freando e virando a 100 km/h (°) | 4,7 | 3,6 | 7,0 |
| 0–100 / 0–200 (s) | 3,34 / 11,62 | 2,63 / 7,66 | 2,33 / 5,93 |
| Máxima (km/h) | 278 | 315 | 299 |
| 100→0 (m) | 23,7 | 23,8 | 22,4 |
| Raio a 60 / 100 / 160 km/h (m) | 16 / 43 / 95 | 16 / 43 / 96 | 16 / 39 / 80 |

O CARCARÁ é o que mais mexe a traseira; a TORMENTA anda no trilho e ganha na reta; a ZÊNITE
ganha na curva rápida e na freada e fica ~10 s à frente do CARCARÁ na Serra. O teste
`carros.test.ts` guarda isso (ritmo, caráter, voltas limpas a 84 e 92%, freadas, o corte
de cada motor dentro da faixa gravada).

**Verificado no navegador (5174):** N passa por TORMENTA (física `tormenta-1`, som
`v8-plano`), ZÊNITE (`zenite-1`, `v12`, motor nasce a 1500 rpm) e volta ao CARCARÁ
(`boxer6`); U no ZÊNITE só avisa; sem erro no console. **Não verificado:** se os carros
novos são divertidos e se a ZÊNITE é rápida demais para o teclado e a câmera (se for,
baixar a asa: `cla` 3,8 e `mu` 1,7); não ouvi os motores com estas curvas. Isso é do dono.

### Piloto que chega a 100%, ritmo em tempo e medalhas por carro (05/12, linha C1 da V5)

Estudo `estudos-v5/08-npcs.md`, passos 3 e 4, e `07-veiculos.md`, passo 3. Só o piloto e o
perfil mudaram; a física do carro não (`FISICA` segue 7).

- **Piloto (`piloto.ts`):** a perseguição pura cortava 4–6 m para dentro da linha e só
  freava depois de passar do alvo. Agora a direção é feedforward: a curvatura da linha
  0,1 s adiante, mais a correção do erro de lado e de rumo, vira ângulo de roda pela
  geometria e pela deriva que o pneu da frente precisa (a curva do pneu invertida). O
  freio entra com a desaceleração que o perfil pede logo adiante. Como um piloto, solta o
  freio quando a traseira sai (deriva > 3°) e só acelera o tanto que deixa peso na frente
  na saída da curva. O erro de traçado caiu para ~1 m. Números em `PILOTO`.
- **Perfil (`linha.ts`):** duas causas do teto baixo estavam no perfil. (1) A curvatura
  de 3 pontos via picos a cada poucos metros (a pista é feita de pontos) e o perfil freava
  por eles: na Esquina da Serra o pneu ficava em 40–90% do limite. Agora a corda é de 16 m
  (`K_CURVA = 8`). (2) O perfil freava com 100% do pneu, e o carro freia menos (o ABS de
  trás corta em 80%; reto, ~95%; o CARCARÁ a 250 km/h, ~81%): o piloto chegava rápido e
  rodava na descida para o Gancho. Agora `FREADA = 0,85` (0,95 ainda roda o CARCARÁ; 0,90
  passa, mas com pouca margem). A linha pintada usa o mesmo perfil: o ponto de freada
  pintado ficou mais perto da curva, e mais certo.
- **Tempos** (vento, média de 2 voltas lançadas, todas válidas e sem resgate; tabela
  `RITMO` em `ritmo.ts`, conferida em `ritmo.test.ts`):

  | | 60% | 70% | 80% | 84% | 88% | 92% | 96% | 100% |
  |---|---|---|---|---|---|---|---|---|
  | Serra · CARCARÁ | 74,35 | 71,00 | 68,07 | 67,11 | 66,19 | 65,35 | 64,81 | 64,49 |
  | Serra · TORMENTA | 70,43 | 66,61 | 63,95 | 62,98 | 62,13 | 61,30 | 60,55 | 59,87 |
  | Serra · ZÊNITE | 64,74 | 61,23 | 58,74 | 57,64 | 56,67 | 55,93 | 55,51 | 55,16 |
  | Autódromo · CARCARÁ | 48,59 | 46,18 | 44,55 | 44,07 | 43,56 | 43,05 | 42,70 | 42,27 |
  | Autódromo · TORMENTA | 46,83 | 44,21 | 42,35 | 41,75 | 41,23 | 40,78 | 40,36 | 39,99 |
  | Autódromo · ZÊNITE | 43,88 | 41,18 | 39,29 | 38,70 | 38,19 | 37,73 | 37,30 | 36,92 |

  Antes, na Serra com o CARCARÁ: 70,68 a 80%, 68,15 a 92% (o melhor), 96% mais lento e
  100% fora da pista. Com 104% o CARCARÁ já sai no Autódromo: 100% é o teto de verdade.
- **Contra o dono** (`analisar-voltas`, agora agrupado pelo carro): Serra CARCARÁ 64,79
  (o piloto a 100% faz 64,49; o dono ganha ~1,2 s na Chicane do Mirante, que ele corta, e
  ~0,9 s da Esquina à Ponte), Autódromo CARCARÁ 42,44 (piloto 42,27), TORMENTA 40,99
  (piloto 39,99). ZÊNITE 38,93 não valeu e não entrou.
- **Ritmo em tempo de volta (`ritmo.ts`):** o rival é pedido em segundos e `fatorPara`
  devolve o fator pela tabela (entre 60% e 100%). Níveis na tecla O: o rival mais rápido
  fica a +2,0 s (tranquilos), 0 (páreo) ou −0,5 s (difíceis) da referência, e os outros
  0,4 s atrás um do outro. A referência é o recorde do jogador naquele carro e pista, ou o
  ouro sem recorde. Pedido abaixo do tempo a 100% fica em 100%. No laboratório de acertos
  (U) sem tabela os rivais usam os fatores fixos de antes (86/83/80%). Medido: rival
  pedido a T faz T ± 0,3 s sozinho com vento, do bronze ao teto; o grupo páreo contra os
  64,79 do dono fica a menos de 1 s dele. Nada do rival olha para o jogador durante a
  corrida (teste).
- **Medalhas por carro e pista (`medalhas.ts`, decisão C4):** uma regra só, tirada da
  tabela de ritmo; pista ou carro novo só ganham a sua linha em `RITMO`. Mesmo critério de
  antes, com o piloto mais rápido passando a ser o de 100%: ouro = piloto a 100% − 0,2 s,
  prata = 88% + 0,4 s, bronze = 80% + 1,2 s.

  | | Ouro | Prata | Bronze | Antes |
  |---|---|---|---|---|
  | Serra · CARCARÁ | 64,3 | 66,6 | 69,3 | 67,9 / 69,3 / 71,9 (−3,6 / −2,7 / −2,6 s) |
  | Serra · TORMENTA | 59,7 | 62,5 | 65,2 | — |
  | Serra · ZÊNITE | 55,0 | 57,1 | 59,9 | — |
  | Autódromo · CARCARÁ | 42,1 | 44,0 | 45,8 | 43,2 / 44,2 / 46,1 (−1,1 / −0,2 / −0,3 s) |
  | Autódromo · TORMENTA | 39,8 | 41,6 | 43,6 | — |
  | Autódromo · ZÊNITE | 36,7 | 38,6 | 40,5 | — |

  Com as voltas do dono: Serra CARCARÁ 64,79 = prata (antes, ouro com 3 s de sobra);
  Autódromo CARCARÁ 42,44 = prata; TORMENTA 40,99 = prata. O "medalhas só no CARCARÁ" saiu
  do HUD, do aviso do N e do console.
- **Testes:** `ritmo.test.ts` (novo). Em `criterios.test` o "nunca frear perde feio"
  passou a comparar com o piloto mais rápido (o de 100%, que fecha limpo), mesmo limite de
  15%: contra o de 92% o piloto novo sem freio ficava a 14,7%, porque segura melhor o carro
  derrapando. Rascunhos de medição em `estudos-v5/anexos/C1-*.test.ts.txt`.
- **Rivais:** 3 rivais sozinhos por 5 min, nas duas pistas, com o piloto antigo e o novo
  (nos fatores de antes e em páreo e difíceis): nenhum toque entre eles, no muro ou
  resgate. Largam espalhados (160, 520 e 1000 m), então quase não se encontram: a disputa
  de perto é o passo 5 do estudo 08.

**Não verificado:** no navegador (o jogo com os níveis da tecla O e as medalhas dos três
carros no HUD); se os rivais páreo e difíceis são divertidos e se as medalhas novas têm a
dificuldade certa. Isso é do dono.

### Rivais que disputam e batida entre carros (05/12, linhas C2 e C3 da V5)

Passos 5 e 6 do estudo 08 (C2) e passo 3 do estudo 09 (C3). O piloto e as medalhas da C1
não mudaram.

- **Mente do rival (`disputa.ts`, C2):** decide a 20 Hz (a cada 12 passos de física) e
  muda o deslocamento lateral devagar (≤ 2 m/s; 0,6 m/s dentro da curva). Regras:
  - **Seguir:** teto de velocidade `√(v_frente² + 2·6·folga)`, que cai com a distância.
    Nunca bate por trás na reta (teste).
  - **Atacar:** só na reta com curva a menos de 300 m, só quando está segurado, com lado
    travado até a saída da curva. Quem está por dentro é dono da curva; por fora, perde
    velocidade.
  - **Lado a lado:** nunca vai para cima de quem está emparelhado e mantém 2,4 m.
  - **Defender:** no máximo um movimento por reta, só com agressão ≥ 0,5.
  - **Ceder:** dá passagem a quem está uma volta à frente.
  - **Resgate seguro:** volta à pista só com o trecho de trás livre.
  - **Spotter no HUD:** "CARRO À ESQUERDA / À DIREITA" com uma barra na borda.
- **Personalidade (C2):** 3 parâmetros por rival (constância, erro, agressão) mais o ritmo
  da C1. ROCHA ataca e defende, VIDAL é constante, KATO erra.
  - **Erros:** frear tarde, gás cedo ou zebra, sorteados por volta a partir de uma
    semente fixa por corrida (`hashSemente(pista, carro, nº da corrida)`). Com
    `localStorage.autodash_v4_semente`, a semente é fixa.
  - **Pressão:** com alguém a menos de 1 s atrás, a chance de errar dobra.
  - **Determinismo:** sem `Math.random` e sem relógio. Nada olha para a distância do
    jogador (sem elástico; teste).
  - **Grade:** largam em fila dupla logo à frente do jogador, o mais rápido atrás.
- **Carro × carro (`rivais.ts` `contato`/`colisoes`, C3):**
  - **Forma e impulso:** cada carro é a caixa de largura × comprimento do `CarroDef`
    (eixos separadores; antes eram dois círculos, com 0,4 m de buraco na cintura). A
    separação pesa pela massa. Restituição 0,2, atrito de Coulomb μ 0,2, metade do giro de
    um corpo livre, com teto de 2,5 rad/s.
  - **Evento:** cada contato é um evento só (separados por 0,15 s para contar de novo),
    com tipo: raspão < 2 m/s, toque 2–6, batida > 6.
  - **Efeitos:** o jogador recebe o mesmo impacto do muro (som, tranco, vibração) e
    faíscas no ponto de contato quando não está no muro. O rival tocado (toque ou
    batida) fica cauteloso por 2 s.
  - **Volta:** encostar num rival não invalida a volta; só o muro e o corte de caminho invalidam (07/12: a grama sozinha não)
    (teste).

Medido no navegador: Chrome headless, dev server 5174, Serra, CARCARÁ, 3 rivais páreo,
3 voltas pelo `__v4` com o jogador no piloto automático a 92%. Os contatos e as batidas
por trás na reta são contados de fora, pela caixa de cada carro.

| | Toques entre rivais | Por trás na reta | Mais fundo | Grama / muro / resgate / preso | Trocas de posição |
|---|---|---|---|---|---|
| Antes (C1), largada espalhada | 0 | 0 | 0 | 0 / 0 / 0 / 0 | 0 |
| Antes (C1), mesma grade da C2 | 8 | 3 | 0,73 m | 1 / 0 / 0 / 0 | 1 |
| Depois C2 (sementes 1, 2, 3) | 1, 2, 0 | 0 | 0,40 m | 0 / 0 / 0 / 0 | 1 em cada |
| Depois C2+C3 (sementes 1, 2, 3) | 1, 2, 0 | 0 | 0 | 0 / 0 / 0 / 0 | 1 em cada |

Física por quadro, A/B intercalado com 3 rivais (3 rodadas de 8 s; as rodadas variam
±0,3 ms com a máquina):

| Comparação | Antes | Depois |
|---|---|---|
| C1 × C2 | 0,178 ms | 0,177 ms |
| C2 × C3 | 0,100 ms | 0,103 ms |

O quadro inteiro (com o desenho) não piorou.

- **Testes:**
  - `disputa.test.ts` (15):
    - **Regras:** seguir sem bater, lado a lado sem fechar, uma defesa por reta,
      resgate seguro, spotter, sem elástico.
    - **Erros do KATO:** 8 em 10 voltas, cada um custa de 0,28 a 2,37 s.
    - **Constância:** desvio das voltas limpas, VIDAL 0,10 s e KATO 0,53 s.
    - **Pressão:** mais erros com alguém a 0,8 s atrás.
    - **Corrida de 3 voltas na Serra, sementes 1 a 4:** ninguém preso, sem resgate, sem
      muro, sem batida por trás na reta, ao menos 4 trocas de posição somadas.
    - **Determinismo:** a mesma semente dá o mesmo rastro.
    - **Autódromo:** ninguém preso.
  - `batida-carros.test.ts` (9):
    - **Forma do `CarroDef`:** a caixa encosta pela largura, pelo comprimento e pela
      cintura.
    - **Física do impulso:** separação pela massa, momento linear conservado, tipo do
      contato.
    - **Penetração:** no máximo 0,1 m em T a 60 km/h e lado a lado fechando a 3 m/s.
    - **Toque traseiro:** a 170 contra 150 km/h, ninguém deriva mais de 10°.
    - **Raspão a 8°:** tira um pouco dos dois e não lança ninguém.
    - **Evento:** 2 s encostado é um evento só.
    - **Volta:** continua válida com toque de rival.

**Limites:**
- **Ultrapassagens:** os rivais têm o mesmo carro e diferenças de ritmo de ~1%, então
  passam pouco, só por erro ou pela curva por dentro. Na Serra houve 1 troca firme por
  corrida no navegador. No Autódromo, só 1 semente em 4 teve troca.
- **Custo dos erros:** o estudo pedia 0,5–3 s por erro; medido, de 0,28 a 2,37 s.

**Não verificado:**
- **Com o dono pilotando:** o jogador nunca encostou nos rivais nas medições, porque
  os rivais desviam dele.
- **Na tela:** o spotter e as faíscas do toque não foram vistos.
- **Diversão:** se a disputa é divertida. Isso é do dono.

## D1: lobby, pausa e recordes

Estudo `estudos-v5/03-lobby.md`, passos 1 a 3. Commits `3e8a62a` e `ba539ff`. Prints em
`estudos-v5/anexos/D1-lobby.jpg`, `D1-pausa.jpg` e `D1-recordes.jpg`.

- **Lobby** (`pages/autodash-v4/Lobby.tsx`): uma tela, sem rolagem em 1280×720. Cartões
  das pistas (traçado em SVG gerado de `montarPista`, comprimento, desnível, melhor tempo
  do carro escolhido entre os acertos, medalha e próxima meta), modo (contra o relógio ou
  rivais tranquilos, páreo, difíceis), carro, acerto (só CARCARÁ), pintura, câmera e
  câmbio. Foco inicial em CORRER: **um Enter leva ao semáforo**. ↑↓ muda de linha, ←→ a
  opção (em CORRER, a pista). "Como jogar" e "Recordes" no alto. Cada pista de `PISTAS`
  vira um cartão sozinha (a Rua do Porto da D3 apareceu sem mudança no lobby).
- **Chaves salvas** em `v4/salvos.ts`, saídas de `jogo.ts` sem mudar o texto de nenhuma
  (teste em `lobby.test.ts`). O lobby grava nelas a cada troca e de novo no CORRER; só
  então a página cria o `JogoV4`, que lê as mesmas chaves. X, N, U, O, V e C dentro do
  jogo gravam nelas, e o lobby mostra isso ao voltar.
- **Pintura em chave própria:** `visual.ts` gravava a receita em `autodash_v4_carro`, a
  chave do carro escolhido. Trocar a pintura apagava o carro e vice-versa. Agora
  `autodash_v4_visual`; a receita que estava na chave antiga ainda é lida.
- **Carregamento:** o jogo vem por `import()` só no CORRER. No build, o lobby baixa
  6,5 kB + 10,8 kB (brotli), sem WebGL e sem Web Audio; o chunk do jogo tem 152 kB. No
  dev server, a aba de rede do lobby não teve Three, `som.ts` nem `render3d.ts`. O chunk
  principal ficou em 72,0 kB.
- **Pausa** (Esc, P ou Start): menu em `<dialog>` com continuar, recomeçar do grid,
  voltar ao lobby, fantasma, linha de corrida, som e a lista de comandos. Pausado, o jogo
  só escuta Esc/P/Start, não dá `preventDefault` em setas, espaço, Tab nem Enter, e solta
  as teclas presas (`pausa.test.ts`). O "PAUSA" saiu do canvas; o quadro só escurece.
- **Voltar ao lobby** destrói o jogo e devolve o contexto WebGL (`Cena3D.encerrar`).
  Medido no dev server, 10 ciclos lobby → corrida → pausa → lobby: geometrias e
  texturas de cada jogo iguais (45 e 11), buffers WebGL vivos voltam a 0 a cada ciclo,
  os 10 contextos foram devolvidos e o heap JS ficou entre 55 e 69 MB, sem crescer. Sobram
  4 texturas por contexto, as vazias que o `WebGLRenderer` do Three cria e o `dispose` não
  apaga; a perda do contexto as libera.
- **Recordes:** carro/acerto × pista, com a medalha de cada tempo e as três metas de cada
  carro.

Não verificado: navegação com o controle no lobby e na pausa (passo 4 do estudo; no jogo,
Start pausa, mas A e o d-pad não andam no menu); o tempo do CORRER ao primeiro quadro com
a aba em primeiro plano (com o painel escondido, 0,6 a 1,7 s no dev server); 1920×1080;
tema claro.

## D3: ambiente como dado e a Rua do Porto (05/12)

Linha D3 da consolidação V5 (`estudos-v5/01-cenarios.md`, passos 1 e 2). Script, números e
prints: `estudos-v5/anexos/D3-medir.mjs`, `D3-medidas.json`, `D3-*.jpg`.

**Passo 1 (`c28fab7`).** Chão, alcance das árvores, vale e peças extras moram em `Ambiente`
(`cenario.ts`); o desenho não pergunta mais se a pista é a Serra. 11 prints fixos do
Autódromo e da Serra (trás, capô e longe) saíram iguais pixel a pixel antes e depois, com as
mesmas chamadas de desenho.

**Passo 2: Rua do Porto.** Traçado do estudo (1.107 m, plana, 10 m de asfalto, muro a 7 m),
terceira em `PISTAS` (ordem da tecla X e do lobby). Ambiente `porto`: noite azul, chão de
concreto, horizonte de prédios, 130 prédios em 3 `InstancedMesh` com janelas no
`emissiveMap`, neon, postes de sódio com mancha no chão e halo aditivo, água do porto,
contêineres e guindaste. Só sol, hemisfério e ambiente; sem luz pontual e sem tone mapping.
As placas de freada vão para a calçada quando o muro fica perto (só muda nesta pista).

| Medida | Rua do Porto |
|---|---|
| Piloto, 60% → 100% (CARCARÁ / TORMENTA / ZÊNITE) | 43,25 → 36,76 / 42,66 → 35,66 / 41,15 → 33,70 s, todas as voltas válidas |
| Medalhas (pela regra da C1) ouro / prata / bronze | CARCARÁ 36,6 / 38,4 / 40,3 · TORMENTA 35,5 / 37,3 / 39,2 · ZÊNITE 33,5 / 35,4 / 37,3 |
| Rivais (páreo, 3 voltas, sementes 1–3) | 0 preso, 0 resgate, 0 muro, 0 toque |
| Chamadas de desenho, laço real (média / pico) | 100 / 131 (teto 150 / 180); +11 do cenário próprio |
| Quadro, CPU 1× / 4× (mediana, p95) | 7,7 / 8,3 ms (127 fps) · 15,3 / 22,4 ms (67 fps, retrovisor desligado pela escala) |
| Cena parada, 120 quadros (mediana / p95), montar a cena | 4,5 / 5,5 ms, 120 ms |
| Prédio mais perto do muro | 3,35 m além dele |
| No jogo | lobby lista a pista em 3º; X: Porto → Autódromo → Serra; volta a 92% 38,16 s válida grava fantasma e telemetria na chave `porto` |

Não verificado: diversão (só o dono jogando); a "calçada" de 2 m tem a física da grama;
pouca disputa entre rivais (nenhuma troca de posição nas 3 sementes); celular e PC fraco
de verdade; a mancha de luz do poste e o halo vistos só em print parado.

## D2: garagem (cores, acabamento, rodas e aerofólio)

Estudo `estudos-v5/02-customizacao.md`, passos 2 e 3. Commits `dc179f5` (receita) e o da
garagem. Prints em `estudos-v5/anexos/D2-garagem.jpg` e `D2-furtivo-na-pista.jpg`.

- **Receita** (`v4/visual.ts`): cor da carroceria (paleta de 12; as 8 de antes mantêm o
  índice), cor do detalhe (faixa, asa e retrovisores: o par da cor ou qualquer das 12),
  acabamento (brilhante, metálico, fosco), aro (5 raios, multirraios, 3 raios, disco),
  cor do aro (prata, grafite, dourado, branco) e aerofólio (GT, baixa, alta, sem asa).
  Quatro visuais prontos: Clássico (o carro de antes), Furtivo, Prata e ouro, Rua. Salva
  por carro em `autodash_v4_visual`; dado velho ou estragado cai no padrão campo a campo.
- **Física intocada** (decisão C2): o "sem asa" e a asa alta só mudam o desenho. Teste:
  nas 192 combinações o `CarroDef` não muda, o jogador fica em ≤ 15 chamadas e ≤ 5 mil
  triângulos e o rival em ≤ 7. O padrão continua com 8 chamadas e 1.364 triângulos.
- **V** troca só a cor e mantém o detalhe e o acabamento escolhidos.
- **Garagem** (`pages/autodash-v4/Garagem.tsx`), aberta pelo botão "Garagem" do lobby:
  categorias em linhas (↑↓ muda de linha, ←→ a opção, Enter ou PRONTO fecha, Esc
  também), prévia 3D girando (arrastar com o mouse gira), aviso de contraste com o
  asfalto (`cosmetic/contraste.ts`). Edita o carro escolhido no lobby. Cada troca grava
  na hora.
- **Prévia** (`v4/vitrine.ts`): o mesmo `montarCarro` do jogo, num canvas próprio,
  baixada só quando a garagem abre (chunk de 1,8 kB mais o Three, que o lobby não baixa).
  Medido: 200 trocas seguidas, 1,5 ms por troca, e a memória do renderer igual antes e
  depois (9 geometrias, 1 textura). Fechar a garagem devolve o contexto WebGL.

Para o dono julgar jogando: se o metálico parece metálico, se o fosco fica bonito à
tarde na Serra, e se o aviso de contraste ajuda. A conta do WCAG olha só a luminância, então
o vermelho padrão aparece como "quase some" (1,1:1) mesmo se destacando pela cor.

Não verificado: navegação com o controle na garagem; tema claro; as câmeras de capô e de
dentro com a asa alta (só a de trás foi vista na pista).


### Pista longa: Circuito do Planalto (05/12, estudo 11 da V5)

Pedido do dono: pistas mais longas, com curvas abertas para ultrapassar e se sentir no
controle. Estudo `estudos-v5/11-pistas-longas.md`. Até ~6 km cabe sem pesar (medido com a
Serra esticada até 10,5 km), e uma pista nova saiu melhor que estender a Serra: estender
mudaria a Reta Principal e apagaria o recorde do dono. Commits `8361aec`, `5444faa`, `90364d4`.

- **Circuito do Planalto** (`planalto`, 5,46 km, ambiente da serra, desnível de 47 m):
  - **Retas:** a Reta do Planalto (~1,2 km da linha) sobe até a crista; a Reta da Subida
    tem ~0,8 km.
  - **Para passar:** três freadas fortes, no Gancho do Alto (r30), na Curva da Ponte (r55)
    e no Cotovelo (r35).
  - **Lado a lado:** a Descida Grande (r160) e a Curva Longa (r220, 345 m de curva).
  - **No meio:** a Serpente e os Esses.
  - **Cenário:** "Reta do Rio" e "Curva da Ponte" dão o rio e a passarela sem código novo.
- **Volta falsa consertada** (`projetar`). Quando as amostras somavam mais que a volta, o
  carro "cruzava a linha" antes dela e fazia uma volta **válida de 0,05 s** (recorde e
  fantasma). A Serra de hoje não tinha o caso; o Planalto tinha. Agora `s` vai pela fração
  da volta. Teste: `volta-falsa.test.ts`.
- **Placas de patrocínio** juntas por marca: no máximo 4 chamadas, a qualquer comprimento.
  - Na Serra: chamadas média/pico 127/162 → 116/151; texturas 47 → 32.
  - A faixa da passarela leva o nome da pista.
- **Chão** centrado na pista (múltiplos de 24 m, para a textura seguir alinhada).
- **Medalhas** (regra C4, `RITMO` gerado pelo piloto, com vento, volta lançada):

  | Carro | Piloto 80% / 88% / 100% (s) | Ouro / prata / bronze (s) |
  |---|---|---|
  | CARCARÁ | 100,45 / 98,69 / 96,73 | 96,5 / 99,1 / 101,7 |
  | TORMENTA | 93,20 / 91,14 / 88,90 | 88,7 / 91,5 / 94,4 |
  | ZÊNITE | 86,49 / 85,03 / 83,56 | 83,4 / 85,4 / 87,7 |

**Medido:**
- **Navegador** (Chrome sem janela, 1280×720, 3 rivais, piloto a 85%, CPU normal / 4× mais
  lenta):
  - montar a pista: 1,15 / 6,1 s (Serra 0,65 / 3,3);
  - chamadas média/pico: 112/148 e 86/106 (teto 150);
  - custo do jogo por quadro: 3,0 / 13,7 ms (Serra 2,8 / 12,9).
- **No jogo, 2 voltas a 92% com o CARCARÁ:** 102,3 s (largada parada) e 97,9 s, as duas
  válidas. O fantasma (144 KB) e a telemetria (183 KB) foram salvos com a chave do
  Planalto. Pelo `__v4`, sem teclado.
- **Rivais:** 3 páreo em 3 voltas (sementes 1 e 2), sem preso, resgate, muro ou batida por
  trás. Trocas de posição: 0 e 1, a mesma pouca disputa da Serra.
- **Lobby:** mostra o cartão sozinho (5,46 km, 47 m de desnível).
- **Prints:** `estudos-v5/anexos/11-*.jpg`.

**Em aberto:**
- **Diversão (do dono):**
  - se o Planalto diverte;
  - se as curvas longas dão a sensação de controle pedida;
  - se a volta de 1 min 37 s é longa demais.
- **Pista fácil?** A distância entre o piloto a 80% e a 100% é de 3,7 s; na Serra, 3,6 s
  (antes estimei 5). Ou seja, não ficou mais fácil nessa medida, mas ninguém jogou.
- **Montar a pista** com a CPU 4× mais lenta leva 6,1 s, sem aviso de "carregando". PC
  fraco real não foi medido.
- **Espaço no navegador:** fantasma e telemetria juntos são ~330 KB por carro nesta pista.
  Não medi quanto o navegador do dono já tem salvo.
- **Controle e cockpit:** não vi o Planalto com o controle nem na câmera de dentro.

### Modo Trânsito: desviar de carros, com voltas (05/12, estudo 10 da V5)

O modo do AutoDash 2D de que o dono gosta: andar rápido no meio do trânsito e passar
raspando. Estudo em `estudos-v5/10-trafego.md`; do 2D vieram as regras e os números, não
o código.

- **Onde:** botão "Trânsito" na linha MODO do lobby e último estado da tecla O (pista
  livre → tranquilos → páreo → difíceis → trânsito). A escolha fica salva em
  `autodash_v4_transito`. Sem rivais, fantasma e medalhas; não vale no desafio de amigo
  nem na sala ao vivo.
- **O trânsito (`trafego.ts`):**
  - 10 carros de rua (`CARRO_RUA`: a caixa do protótipo, com pneu e aerodinâmica de rua)
    em três faixas do centro: ±3,5 m, ou menos na pista estreita (Porto ±3,1 m);
  - cruzeiro de 70–110 km/h, limitado nas curvas pelo perfil da faixa a 70% da aderência;
  - cada um é um `Carro` com a física de sempre, guiado pelo `comandar` na linha da faixa,
    e segue quem vai na frente (jogador incluído) com o teto da disputa;
  - quem fica 200 m para trás (ou 1300 m à frente) reaparece entre 700 e 900 m à frente,
    onde a névoa já cobre boa parte;
  - não nasce em cima de outro, nem numa batida certa (freio > 3 m/s² para quem vem
    atrás), nem com as três faixas ocupadas em 120 m;
  - trava de pista cheia: quem chega atrás de dois carros lado a lado fica a 60 m deles;
  - preso à vista volta à faixa se ninguém vem atrás; longe, é reposto. Tudo pela semente.
- **Batida:** o trânsito entra na mesma `colisoes` do jogador e dos rivais.
- **Placar:**
  - QUASE vale quando o jogador passa um carro com menos de 1,0 m entre as laterais e
    pelo menos 15 km/h mais rápido: 200 × (1 + combo), combo até 7, janela de 5 s;
  - toque ou batida em carro, muro e as quatro rodas fora zeram o combo; o raspão
    (< 2 m/s) não;
  - na 3ª volta o placar congela e mostra pontos, QUASE, maior combo, batidas e tempo;
  - recorde de pontos por pista e carro em `autodash_v4_transito_recorde:f7:<pista>:<carro>`,
    mostrado no lobby.
- **Desenho (`trafego3d.ts`):** carroceria e rodas de todos os carros em duas
  `InstancedMesh`, com cor por carro e lanternas e faróis na cor do vértice.
- **HUD (`hud-transito.ts`):** pontos, volta n/3 e combo com a barra do tempo que sobra,
  logo abaixo do retrovisor; "QUASE! +600 x3" subindo e sumindo; o placar no fim.

**Medido no navegador** (`anexos/10-medir.mjs` e `10-medidas.json`): Chrome headless,
dev server 5174, Serra, 1280×720, jogador guiado pela mente da disputa, 8 s por linha.

| Modo | CPU | Chamadas, média (pico) | Mediana / p95 do quadro | Custo do jogo |
|---|---|---|---|---|
| Contra o relógio | 1× | 85 (124) | 7,6 / 8,1 ms | 1,54 ms |
| Rivais páreo | 1× | 109 (148) | 7,6 / 8,1 ms | 1,82 ms |
| **Trânsito** | 1× | **88 (128)** | 7,6 / 8,1 ms | 1,55 ms |
| Contra o relógio | 4× | 85 (124) | 8,2 / 16,0 ms | 8,16 ms |
| Rivais páreo | 4× | 109 (147) | 15,2 / 22,8 ms | 10,3 ms |
| **Trânsito** | 4× | **88 (128)** | 14,9 / 16,2 ms | 8,43 ms |

O trânsito custa +3 chamadas em média e +4 no pico (o retrovisor desenha de novo).

**A prova inteira**, pela física do jogo, sem desenhar:
- 3 voltas, de 101,8, 90,8 e 107,7 s;
- placar fechado e recorde salvo;
- o carro do trânsito mais tempo parado ficou 0,89 s;
- 0 resgates e 34 reposições;
- 35 passagens, 6 QUASE e 7 batidas do jogador de mentira.

A física custou 9,3 ms por segundo simulado.

- **Testes (`trafego.test.ts`, 7):**
  - 3 voltas na Serra, sementes 1 e 2: ninguém preso, penetração < 0,15 m (um passo de
    física a 30 m/s), nenhuma parede de três faixas em 50 m;
  - uma volta no Autódromo e no Porto;
  - nascer e repor;
  - QUASE perto e rápido, combo, fim na 3ª volta;
  - determinismo.
- **`lobby.test.ts`:** chave do modo e recorde do Trânsito.

**Limites:**
- O jogador de mentira é a mente dos rivais, que segue e espera a curva para passar:
  ~100 s por volta contra ~70 s sozinho, e poucos QUASE (6 em 35 passagens). Quem joga
  costura mais.
- Os carros do trânsito não trocam de faixa (passo 2 do estudo).
- Faixas sem pintura no asfalto.
- Carro surgindo ao longe pode aparecer na reta longa; não foi visto nos prints.

**Não verificado:**
- se é divertido, e os números do placar (janela, folga do QUASE): é do dono jogando;
- som próprio do QUASE (usa o aviso de setor roxo);
- controle (gamepad);
- Planalto com trânsito: só no navegador, nos testes não;
- celular e PC fraco.

### Cenário: hora, névoa, sombras pintadas, Litoral e vida (06/12, estudos 01 e 05 da V5)

O dono pediu "cenário". Quatro commits, cada um medido com `estudos-v5/anexos/CEN-medir.mjs`
(Chrome sem janela, 1280×720, 3 rivais, piloto a 85%, CPU 1× e 4×; números em
`CEN-medidas.json`, prints em `CEN-*.jpg`, os de antes em `CEN-antes-*`). O dev server
recarregava com outras sessões salvando; o script mede de novo quando a página cai, e o
quadro a 4× variou 13,7–15,5 ms entre rodadas iguais (ruído, não custo).

**Hora do dia e névoa (`1f317af`, estudo 01, passo 3).** Lobby: linhas Hora (Da pista,
Manhã, Tarde, Pôr do sol, Noite) e Névoa (sem / leve), abaixo do Câmbio. Só céu, luz e
névoa mudam (`hora.ts`, sem Three); morros, árvores, chão e peças são os da pista. A Rua do
Porto é sempre noite. À noite, estrelas (1 chamada) e a luz mais escura que a do Porto (a
grama verde parecia dia). A névoa leve começa a 25 m e fecha em ~380 m; céu e morros são
pintados já misturados no cinza. Física, medalhas, fantasma e online não sabem a hora.

**Sombras pintadas (`a4536d9`, estudo 05, passos 2 e 3).** Árvores, pilhas de pneus e a
faixa sob a passarela da Serra numa `InstancedMesh` de manchas (1 chamada); a da árvore sai
do tronco, estica para longe do sol (até 8 m com o sol baixo) e deita com o terreno. Pé do
muro: a parede escurece até 50 cm do chão (cor por vértice) e uma faixa de 0,9 m no chão
escurece até ele (1 chamada). Noite e névoa enfraquecem tudo. Sutil de propósito: nos
prints de corrida quase só se nota nas árvores perto do muro.

**Circuito do Litoral (`31313bf`, estudo 01, passo 4).** 2,14 km plano: Orla ao lado do
mar até o Pier (r35), Reta do Farol, Farolete (r30), Avenida das Palmeiras, esses do
Coqueiral e da Duna, Retorno e Ressaca (r150). Pôr do sol sobre o mar, restinga de areia,
palmeiras, mar com espuma, píer e guarda-sóis.

| Medida | Litoral |
|---|---|
| Piloto, 60% → 100% (CARCARÁ / TORMENTA / ZÊNITE) | 51,42 → 44,79 / 49,56 → 42,01 / 45,75 → 38,45 s, todas as voltas válidas (92%: 45,58 / 42,80 / 39,20) |
| Medalhas (regra C4) | geradas da tabela RITMO, como as outras pistas |
| Chamadas (média / pico), 1× / 4× | 107 / 143 · 105 / 141; à noite com névoa 107 / 144 |
| Quadro, mediana 1× / 4× | 7,5 / 8,3 ms |

**Mais vida (`2868648`).** Do barato ao caro: torcida em pé atrás do muro na largada (onde
há boxes; bonecos instanciados, 1 chamada), balões de ar quente parados ao longe de dia
(1 chamada) e, à noite, o facho dos faróis do jogador no chão e o brilho dos faróis
(mancha e pontos aditivos, 2 chamadas). Pássaros ficaram de fora (pediriam animação por
quadro).

| Chamadas (média / pico) e mediana do quadro | antes | depois |
|---|---|---|
| Autódromo, 1× / 4× | 96 / 130 · 7,0 ms / 13,8 ms (depois das sombras) | 98 / 134 · 7,5 ms / 14,8 ms |
| Serra, 1× / 4× | 117 / 157 · 7,0 / 13,7 ms (depois das sombras) | 120 / 161 · 7,6 / 14,5 ms |
| Serra à noite (faróis), 1× / 4× | 111 / 148 com névoa, antes das sombras | 120 / 160 · 122 / 163 |
| Litoral à noite, 1× / 4× | 107 / 144 (com névoa) | 110 / 147 · 7,6 / 14,4 ms |
| Porto (faróis, sem torcida nem balões), 1× / 4× | 99 / 137 | 101 / 139 · 104 / 139 |

Do começo ao fim desta rodada, a Serra foi de 112 / 148 para 120 / 161 chamadas (média /
pico; teto 150 / 180) e o Litoral, a pista nova, fica em 107–110 / 143–147.

**Não verificado:** se é bonito ou divertido (só o dono); celular e PC fraco; os faróis
dos rivais (só o jogador tem facho); 2880×1620; a sombra da passarela vista de perto.

### Bots: largada justa, rivais que enxergam o jogador, até 7 e mais vida (06/12, estudo 12 da V5)

O dono jogou contra os rivais e escreveu: "a corrida é meio injusta, eles começam antes,
traçado muito fixo (empurram, passam reto, não desviam e freiam sem consequências como se
eu não existisse), também senti falta de mais bots, posições de largada diferentes, senti
falta de mais vida no geral". O diagnóstico e o plano estão em `estudos-v5/12-bots.md`.

**O que mudou, por commit:**
- `30e7c72` **Largada.** Todos param na grade, em casas alternadas a 7 m uma da outra. O
  rival solta o freio entre 0,15 e 0,35 s depois do verde, pela semente. O lobby ganhou
  "Largada": sorteio, pole, meio ou último. O mais lento fica na frente.
- `2f761b0` **Enxergam o jogador.**
  - Novo estado `desvia`: o rival contorna carro parado ou muito lento, do lado com mais
    asfalto, e passa a passo se não couber.
  - Não cruza o bico de quem está ao lado, nem no canto.
  - O teto de seguir olha todos os carros adiante, não só o primeiro.
  - O resgate procura um lugar livre até 60 m adiante.
- `8f54b1b` **Freada e traçado.**
  - Seguir supõe a freada que o rival vê no carro da frente (quem ataca não supõe).
  - A correção de um erro com alguém a menos de 1 s atrás é só tirar o pé.
  - Espremido contra a borda por quem vai na frente, o rival tira o pé e entra atrás.
  - Na curva fechada, a folga lateral cresce com ds²·κ/2.
  - Cada rival tem um traçado próprio: entrada, ápice e saída de cada curva, sorteado por
    volta. Só vale nos estados livre e segue.
- `d7aa928` **Até 7 rivais.**
  - "Rivais na pista" no lobby: 3, 5 ou 7. Rivais novos: BRAGA, NUNES, IKEDA e SOUZA.
  - Com mais de 3, os tempos pedidos ficam 0,3 s um do outro.
  - Na arrancada ninguém conta como obstáculo.
  - Número e nome no HUD, sem sprite. O detalhe do rival foi junto com as peças foscas
    (6 malhas). A sombra só aparece até 70 m.
- `3c14457` **Mais vida.**
  - Faixa de posições no HUD: P1 a P8, número, nome e distância em metros.
  - Tocado pelo jogador, o rival buzina (onda sintetizada no `som.ts`), pisca as lanternas
    por 1,2 s e fica 8 s com agressão + 0,2. Tudo determinístico.

**Antes e depois, queixa por queixa.** "Antes" é o `anexos/12-medidas.json` da fase 1.
"Depois" vem dos testes `__tests__/bots.test.ts` e do mesmo harness rodado no `3c14457`.
O dono de teste anda a 86%, freia 25 m antes e fica 1,2 m fora da linha.

| Queixa | Antes | Depois |
|---|---|---|
| "começam antes" | Rivais lançados a 177–180 km/h, 80–104 m à frente. Aos 500 m o jogador está 6,0–6,3 s atrás. | Grade parada; reação de 0,15–0,35 s. Largando do meio, os rivais chegam aos 500 m entre 0,09 e 0,53 s **depois** do jogador. |
| "traçado muito fixo" | Desvio entre rivais 0,00 m (máximo 0,04). Entre voltas, 0,00–0,01 m. | Entre rivais 0,11 m em média, 0,33 no p90 e 0,45 no máximo. Entre voltas, 0,05–0,10 m. Custa ≤ 0,08 s por volta, sem saída nem muro a mais. |
| "não desviam" (jogador parado) | Na reta, um rival bate a 117 km/h (159 com o jogador a 2 m da linha). Dois ficam 44 s parados atrás. | Pior toque: 0 m/s na reta e 0,1 m/s no grampo. Todos passam em 0,9–2,0 s na reta e em 6,8–13,9 s no grampo (R 21 m). |
| "empurram" (rivais largam parados, harness) | De 0,67 a 2,33 toques por volta, até 2,85 m/s. | De 0 a 0,33 toque por volta, até 1,1 m/s. |
| "empurram" (12 corridas de 3 voltas, dono que olha) | No `2f761b0`: 15 toques em 36 voltas, 1 por trás e 6 de lado. | 9 toques em 36 voltas, 0 por trás e 2 de lado. |
| "freiam sem consequências" | Pico do rival −21,8 contra −21,7 do jogador. Com o jogador a menos de 1 s atrás: 3–4 freadas inesperadas por corrida, a pior a −5,3 m/s². | Erro com pressão só tira o pé. **Mas o rival freia mais quando o carro da frente freia:** ver "Em aberto". |
| "mais bots" | 3 fixos | 3, 5 ou 7 no lobby. Com 7 e o dono no meio: 0,89 toque por volta, o pior a 2,0 m/s, nenhum por trás acima de 1 m/s. |
| "posições de largada" | Jogador sempre atrás | Sorteio pela semente (pelo menos 6 casas diferentes nas sementes do teste), pole, meio ou último. |
| "mais vida" | Nada | Número e nome sobre cada rival, faixa de posições, buzina, alerta e irritação depois de um toque. |

**Quadro na Serra** (`anexos/12-quadro.mjs`, Chrome headless, 1280×720, jogador no último
lugar da grade, 8 s depois da largada):

| Rivais | CPU | Chamadas, média (pico) | Mediana / p95 do quadro | Custo do jogo |
|---|---|---|---|---|
| 3, antes de otimizar | 1× / 4× | 116 (159) | 7,6 / 8,1 · 14,8 / 16,0 ms | 1,64 · 8,97 ms |
| 7, antes de otimizar | 1× / 4× | 150 (191); 3,4% dos quadros acima de 180 | 7,6 / 8,1 · 15,4 / 22,7 ms | 1,78 · 10,8 ms |
| **3, depois** | 1× / 4× | **110 (153)** | 7,5 / 8,1 · 14,2 / 16,0 ms | 1,50 · 8,11 ms |
| **7, depois** | 1× / 4× | **136 (177)**; 0% acima de 180 | 7,6 / 8,1 · 15,1 / 16,4 ms | 1,85 · 9,75 ms |

O sprite do nome custava 7 chamadas e o detalhe do rival em malha própria, outras 7. A
sombra só até 70 m não mudou a medida, porque perto da largada todos andam juntos.

**Trânsito conferido:** os testes passam. A prova inteira pelo `passos()` do jogo, no
navegador, fechou as 3 voltas (105, 109 e 112 s) com o placar no fim, 5 QUASE, 7 batidas
do jogador automático e nenhum carro do trânsito parado. No estudo 10 tinham sido 6 QUASE,
7 batidas e 0,89 s parado no pior caso.

**Em aberto:**
- **Freadas de "segue".** Pelo harness da fase 1, as freadas do rival sem pedido do perfil
  foram de 3,8–5,9 para 6,7–19,4 por volta, quase todas em "segue". A causa é a regra de
  supor a freada do carro da frente: o rival freia junto com ele na freada de cada curva.
  O dono de teste do harness é cego (não segue ninguém) e por isso bate por trás a até
  25 m/s. O dono dos testes novos, que olha para frente, não bate (tabela acima). Foram
  testadas duas variantes no mesmo lote:
  - **Sem a regra:** a freada volta ao que era. Mas com 7 rivais os toques sobem de 35 para
    53 em 36 voltas e os fortes de 5 para 9. Volta também o "brake check": KATO a −17 m/s²,
    5 m à frente do jogador, no grampo.
  - **Só com a freada inesperada:** quebrou o Trânsito e as trocas de posição.

  Ficou a regra. Falta o dono dizer se "freia porque o da frente freou" parece justo na
  pista.
- **Saída do grampo da Serra.** Os toques que sobraram são quase todos ali, onde a linha
  cruza a pista a ~6 m/s e quem está por fora é espremido.
- **Testes sensíveis.** Uma semente sozinha muda muito com qualquer ajuste. Os testes de
  corrida somam sementes, e "os rivais trocam de posição" (≥ 4 em 4 sementes) está no
  limite.
- **Dois itens de vida não feitos:** o erro mais visível (fumaça na freada tarde, poeira
  na zebra) e o fim de corrida com ordem de chegada e buzina na volta lenta.
- **Um commit, dois passos:** a freada e o traçado ficaram juntos no `8f54b1b`.
- **Não verificado:**
  - a buzina de ouvido;
  - o lobby com as duas linhas novas em telas baixas;
  - o online, que continua com o sprite do nome;
  - se é justo e divertido (só o dono).
