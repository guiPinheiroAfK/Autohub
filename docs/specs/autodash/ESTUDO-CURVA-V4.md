# Estudo: tudo o que decide como o carro da V4 faz curva

Pedido do dono (04/12, depois da física 5): "não vira direito... pesquise quais são
todas as coisas que influenciam como ele faz curva". Este estudo lista cada peça do
caminho entre a tecla e o carro girando na tela. Para cada uma, diz onde está no código,
o valor de hoje e quanto ela muda o comportamento.

Todos os números foram medidos com o modelo da V4 (`passoCarro`, 240 passos/s, asfalto,
sem vento, direção assistida ligada), mexendo em uma coisa de cada vez. Física 5:
aderência 1,6, ClA 3,0.

## Como medi

| Métrica | O que é | Base hoje |
|---|---|---|
| R60 / R120 / R160 | raio da curva com A segurado e velocidade mantida (m) | 18 / 66 / 109 |
| uso F/T | quanto do pneu da frente e de trás está em uso nessa curva a 120 | 0,97 / 0,74 |
| β | ângulo entre o nariz e o rumo (negativo = nariz para dentro) a 120 | −2,0° |
| D90 A+S | metros para virar 90° segurando A e S a partir de 120 km/h | 48 m |
| D90 A | o mesmo só com A, sem gás | 86 m |
| Gancho | chega a 130, A+S até 60, depois A e gás para manter 60: metros até 90° e maior β acima de 30 km/h | 58 m, β 6° |

## 1. O que o jogador pede

| Peça | Onde | Hoje | Efeito |
|---|---|---|---|
| Rampa do volante no teclado | `controle.ts` `RAMPA.volanteSobe/Volta` | 3,5/s para virar, 6/s para voltar | Metade do giro chega em 0,12 s. Ir a 7/s quase não muda isso; atraso não é o problema. |
| Curva do analógico | `gamepad.ts` `PAD.curva` | expoente 1,6 | Meio manche dá 33% de volante. Só vale no controle. |
| Direção assistida (K) | `controle.ts` `anguloAssistido` | ligada | A tecla não vira a roda: pede **giro**. Volante no fundo = 95% do giro que a aderência total permite (`margemGrip`), com a deriva do pneu da frente presa no pico (8,6°). **É isso que decide quanto o carro vira:** o raio quase não muda com nenhuma outra peça (abaixo). |
| Margem da assistida | `ASSISTIDA.margemGrip` | 0,95 | 1,05 fecha só 1–2% (R160 109 → 107) e faz o carro rodar no fim da freada (40° a 30 km/h). |
| Ganho da assistida | `ASSISTIDA.ganho` | 0,6 | 1,2 não muda o raio; deixa o fim da freada mais solto. |
| Sem assistência | tecla K | — | Roda vai a `estercoMax(v)` (o pico + a geometria). Raio um pouco maior (R120 71 m), mas vira mais rápido sem freio (D90 A: 73 m contra 86 m). |

## 2. Caixa de direção

| Peça | Onde | Hoje | Efeito |
|---|---|---|---|
| Batente | `CarroDef.esterco` | 0,55 rad (31,5°) | Só manda abaixo de ~40 km/h; acima disso quem limita é o pneu. |
| Rapidez das rodas | `RAPIDEZ_VOLANTE` | 2,6 rad/s | Rápida o bastante para o ângulo pequeno de alta (4–6° em ~0,03 s). |
| Contraesterço extra | `passoCarro`, `contra` | até +1,44 rad | Só com a traseira saindo. |

## 3. Pneu

| Peça | Onde | Hoje | Efeito |
|---|---|---|---|
| Aderência | `CarroDef.mu` × `Superficie.mu` | 1,6 × (asfalto 1, grama 0,55, brita 0,45) | **A única peça que fecha o raio de verdade**: 1,8 dá R 16/60/98 contra 18/66/109. Com 1,65 ou mais o carro roda freando na curva (`sensacao.test`). |
| Forma da curva do pneu | `PNEU` B 10, C 1,6 | pico a 8,6°, cai até ~60% de lado | B 8 ou 13, ou C 1,3 (cai menos), quase não mudam o raio (±2 m); B 13 deixa o fim da freada solto. |
| Eixo saturado | `SATURADO.lateral` | 35% | Roda travada ou patinando quase não vira. Só fora do normal. |
| Círculo de atrito | `eixo()` | — | O que vai para freio ou motor sai da curva. Por isso frear forte virando abre a curva. |

## 4. Carga nos eixos (equilíbrio do carro)

| Peça | Onde | Hoje | Efeito |
|---|---|---|---|
| Distribuição de peso | `CarroDef.a`/`b` | 1,15 / 1,45 m = **56% na frente** | O 911 GT3 R do vídeo tem motor atrás (~40/60). Com 42% na frente o raio é igual, o carro aponta um pouco mais (β −2,5°) e fica mais estável freando. |
| Equilíbrio de aderência | `CarroDef.equilibrio` | 1,22 (traseira 22% mais aderente) | Saída de frente proposital (playtest: "saía de traseira só de tirar o pé"). Uso a 120: frente 0,97, trás 0,74, ou seja **um quarto da traseira sobra**. Com 1,0 a traseira trabalha (0,89), o nariz aponta mais (β −3,4°), mas no Gancho o carro escorrega 57°. |
| Asa | `cla` 3,0, `aeroFrente` 0,42 | 42% da asa na frente, com 56% do peso | Em alta a frente ganha menos que a traseira: sai mais de frente quanto mais rápido. Com 0,56 o R160 vai de 109 para 105, mas o Gancho chega a β 25°. |
| Altura do centro de massa | `altura` | 0,40 m | Transferência na freada: a 2 g a traseira perde ~70% da carga. 0,30 ou 0,50 quase não mudam o raio. |
| Transferência lateral | — | **não existe** (modelo de bicicleta) | Num carro real, roll e molas decidem o equilíbrio (barra estabilizadora mais dura atrás = mais solto). Aqui `equilibrio` faz esse papel. |
| Diferencial | — | **não existe** | Em GT de verdade (e no A-Chassis do Roblox) o autoblocante decide se o carro gira ou empurra na saída. |

## 5. Giro do corpo

| Peça | Onde | Hoje | Efeito |
|---|---|---|---|
| Inércia | `CarroDef.inercia` | 1900 kg·m² | 1400 entra mais rápido na freada (D90 A+S 44 m contra 48) e escorrega mais (β 12° no Gancho, 40° no fim da freada). Raio igual. |

## 6. Ajudas

| Peça | Onde | Hoje | Efeito |
|---|---|---|---|
| ABS guarda curva | `passoCarro`, `guarda` | 70% da frente × volante | Freia menos virando, para não sair reto. |
| ABS traseiro | `sR = 0,8 × sobra` | — | Traseira nunca trava. |
| Controle de tração/estabilidade | `TC`, corte com β > 5° | ligado | **Não deixa o gás girar o carro.** No Roblox o dono "joga de lado"; aqui, com T ligado, o motor corta assim que a traseira sai. |
| Corte de freio por β (testado) | — | não existe | Não muda nada: quem roda não roda freando, roda quando o freio solta e o gás entra (abaixo). |

## 7. O que se vê

| Peça | Onde | Hoje |
|---|---|---|
| Câmera | `EMOCAO.segueRumo` 1,5, `segueDeriva` 1 | Segue o rumo com atraso: o carro aparece girado 12–33° na curva. |
| Roda desenhada | `rodaNaTela` | 23–27° com o volante no fundo. |
| Barra "roda" do HUD | `fracaoDoLimite` | Cheia = curva no limite. |
| Campo de visão | `fovPorKmh` 0,07 | Alarga com a velocidade: curvas parecem mais abertas em alta. |

## 8. A pista

O Gancho da Serra (raio 18 m) e o Grampo do Autódromo pedem uns 55–60 km/h com
aderência 1,6. Quem chega a 90 km/h vai abrir, com qualquer acerto.

## 9. Fora da V4

- **Roblox A-Chassis**, o chassi da maioria dos carros do Roblox. A roda vai a 30–50°
  (`SteerInner`/`SteerOuter`) e diminui com a velocidade até um mínimo (`SteerDecay`,
  `MinSteer` de 10 a 80%). O pneu é o atrito do motor de física do Roblox, sem curva de
  pneu como a nossa. O carro vira pelo ângulo da roda, até derrapar.
- **Direção assistida de teclado** (BeamNG, mods "Advanced Steering"): mesma ideia da
  nossa, limitar o ângulo ao pico de aderência da frente. Isso é "o comum em jogos de
  corrida, arcade e sim".
- **Dinâmica veicular:** o quanto o carro sai de frente (gradiente de subesterço) vem da
  carga sobre a rigidez de cada eixo. Mexem nisso a distribuição de peso, a rigidez do
  pneu, a transferência lateral e a sensibilidade do pneu à carga, o torque de
  autoalinhamento e as folgas da direção.

## O que os números dizem

1. **O raio da curva só muda com aderência.** Peso, equilíbrio, asa, inércia, forma
   do pneu e ganho da assistida mudam o raio em no máximo 4%. A direção assistida põe o
   carro em 95% do limite, sempre. Para "virar mais na mesma velocidade" só há aderência,
   e ela esbarra no carro rodando freando a partir de 1,65.
2. **O que muda é o caráter.** Hoje um quarto da traseira sobra na curva (uso 0,74):
   o carro anda "no trilho" com o nariz quase reto (β −2°). O GT3 do vídeo tem motor
   atrás e aponta para dentro. Peso atrás (42% na frente) com equilíbrio 1,1 deixa o
   raio igual e o nariz entra mais. No Gancho ele escorrega até 20° na troca do freio
   para o gás, e entra 4 m mais cedo.
3. **Existe um penhasco.** Qualquer acerto mais solto que o de hoje faz o carro rodar
   (40–100°) no fim de uma freada virando, a 30–55 km/h, quando o freio solta e o gás
   entra. Freio mais fraco ou corte de freio por deriva não resolvem. Sem transferência
   de peso o problema some, então é a traseira descarregada.
4. **Não sei o que a mão do dono faz.** A telemetria salva só velocidade, gás, freio,
   marcha e deriva ao longo da volta. Não grava volante nem uso do pneu, então não dá para ver
   se o "não vira" é chegar rápido demais, frear virando ou a traseira presa.

## Próximos passos sugeridos

1. **Gravar a mão:** volante, ângulo da roda, uso da frente e de trás e deriva na
   telemetria da volta. Na próxima sessão do dono dá para ver, curva por curva, onde o
   carro não fez o que ele pediu.
2. **Laboratório no jogo:** uma tecla troca entre três acertos, cada um com seus
   recordes:
   - **atual:** saída de frente;
   - **"motor atrás":** 42% na frente, equilíbrio 1,1, o nariz entra;
   - **"aderência alta":** 1,8, vira mais, com a estabilidade da freada consertada antes.

   O dono escolhe jogando, porque o melhor caráter não é coisa de medir.
3. Depois da escolha, consertar o penhasco do fim da freada no acerto escolhido.

Feito em 04/12: os passos 1 e 2 (U troca o acerto, Y baixa as voltas). O conserto do
passo 3 já entrou no Aderência alta (`circuloNaAssistida`). Ver PROTOTIPO-V4.md.

Fontes externas: [A-Chassis Tune (DevForum)](https://devforum.roblox.com/t/vehicle-a-chassis-tune/1324988),
[A-Chassis Steering (DevForum)](https://devforum.roblox.com/t/a-chassis-steering/2951099),
[BeamNG Advanced Steering](https://beamng.com/resources/advanced-steering.24284),
[Aided Keyboard Steering (BeamNG)](https://www.beamng.com/threads/aided-keyboard-steering.4988/),
[Understeer and oversteer (Wikipedia)](https://en.wikipedia.org/wiki/Understeer_and_oversteer).
