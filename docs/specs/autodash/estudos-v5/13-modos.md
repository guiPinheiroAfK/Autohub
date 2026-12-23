# Modos novos: Drift e Arrancada
Status: Drift implementado (07/12), com acerto de drift e tutorial depois do 1º teste; Arrancada implementada (07/12)

## Propósito

O dono, depois de testar o PR #37 (07/12):

> "podemos fazer push e PR e depois focar no detalhes e talvez em modos novos/customizações
> novas (Arrancada, Drift, a parte da corrida toda organizada com grid sendo decidido nas
> primeiras voltas de reconhecimento…)"

A corrida com grid decidido na classificação já existe (VOLTAS 3/5/8 com rivais, `corrida.ts`).
Faltavam o Drift e a Arrancada.

## Drift (feito)

Entra no lobby como mais um **Modo**, ao lado do Trânsito, e no jogo pela tecla O (pista livre →
rivais → trânsito → drift → pista livre). Como o Trânsito, é sem rivais e sem fantasma, dura
3 voltas em qualquer pista e guarda um recorde de pontos por pista e carro.

- **Pontos** (`drift.ts`): enquanto o carro anda de lado (deriva ≥ 10°, ≥ 30 km/h), a sequência
  soma graus × m/s por segundo (30° a 90 km/h ≈ 750 por segundo).
- **Multiplicador**: sobe um a cada 1,5 s de lado e na hora em que o carro troca de lado (o vai e
  volta), até x5.
- **Fechar e perder**: a sequência só entra no placar depois de 0,8 s com o carro reto. Muro,
  quatro rodas na grama ou na brita, ou rodar (> 75°) perdem a sequência inteira.
- **Sem controle de tração**: o modo desliga só o TC; ABS e contraesterço seguem como o jogador
  deixou. O freio de mão já existia (Shift/Espaço).
- **HUD** (`hud-drift.ts`): no lugar do placar do Trânsito, em lilás. Mostra os pontos, a volta n/3,
  a sequência em andamento com o multiplicador, o ângulo e a barra do próximo degrau. Cada
  sequência termina com "+1.240 x3" ou "PERDEU", e a prova com o placar final.

Medido: `drift.test.ts` (o placar com o carro posto de lado e o CARCARÁ de verdade derrapando
no freio de mão sem TC) e `lobby.test.ts` (chave própria, nunca junto com o Trânsito, recorde
entre as variantes). No jogo, pelo navegador: uma deriva de 25° a 94 km/h somou 179 pontos e
entrou no placar quando o carro endireitou; o placar final e o recorde salvaram. **Ninguém
jogou o modo de verdade ainda**: os números (10°, 0,8 s, 1,5 s, x5) são chute de partida.

### Depois do primeiro teste do dono (07/12)

> "o drift ta estranho ainda… falta uma parte de setup pra drift, e tb o carro não tinha que
> ficar 'Rodou!!!'… falta esterçar mais e tals, e seria bom um tutorial no começo de como fazer
> um zerinho ou como entrar de lado numa curva simples… pique aqueles mapas de tutorial do
> Rocket League que ficam repetindo até você acertar"

O que estava errado, medido:
- **A direção assistida brigava com o drift.** Ela endireita o carro sozinha (é para isso que
  serve na pista); no drift, solto o freio de mão, ela matava a derrapagem.
- **31° de roda no batente**, como num carro de pista.
- **RODOU a 69°**, um ângulo normal de drift.

O que mudou:
- **Direção de drift** (`controle.ts`, `anguloDrift`): no modo Drift, com a direção (K) ligada,
  as rodas apontam para onde a frente do carro anda (o contraesterço sai sozinho) e a tecla soma
  17° para um lado ou para o outro. Passando de 40° de lado ela contraesterça mais e segura o
  giro, só acima de ~22 km/h (no zerinho o carro gira de lado, e é para girar). Sem isso, um
  toque de 0,35 s no freio de mão a 60 km/h passava de 80° e o carro dava meia-volta.
- **Acerto de drift** (`drift.ts`, `defDrift`), posto por cima do carro no modo Drift:
  - volante de 52°;
  - tração só atrás (os de Rua com tração integral não saíam de lado);
  - freio de mão que solta mais (sobram 35% de aderência de lado atrás, contra 60%);
  - traseira escolhida no lobby, **Presa, Média ou Solta**, igual em todo carro (o ONI, de
    traseira 1,22, não saía de lado com a traseira dele).

  Fantasma e telemetria do Drift não se misturam com os da pista.
- **RODOU só passando de 100°** no modo Drift (e a sequência só se perde aí).
- **Tutorial** (`drift-tutorial.ts`, botão "Tutorial de drift" no lobby com o modo Drift): o
  **Pátio**, um triângulo de cantos redondos com 40 m de asfalto e curvas de 45 m de raio, fora
  da lista de pistas. Três lições:
  1. **Zerinho:** 2 voltas do carro de lado, parado.
  2. **Entrar de lado:** 1,5 s com mais de 20° de lado na Curva 1, chegando a 60 km/h.
  3. **Segurar a sequência:** 2.000 pontos numa derrapagem só.

  Errou (saiu, bateu, rodou, passou da curva, acabou o tempo), aparece "DE NOVO" com o motivo
  e o carro volta ao começo da lição. Acertou, "BOA!" e a próxima. Enter repete a lição, R
  também. No fim, o Pátio fica livre.

Medido (`drift-tutorial.test.ts`): um piloto de teste faz o zerinho e entra de lado na Curva 1
com **os oito carros** na traseira Média. Ele mira um ponto à frente com o analógico, dosa o gás
para ficar a ~30° e dá um toque de 0,35 s no freio de mão. Na Presa, seis dos oito conseguem.
O CARCARÁ faz as três lições. No jogo, pelo navegador: o zerinho passou em 6,8 s e a lição 2
começou a 60 km/h; ir reto na curva deu "DE NOVO · Saiu do asfalto". Ninguém jogou com as mãos.

**2º teste do dono (07/12):** "não consegui fazer zerinho… deixa eu ver o piloto de teste
fazendo". Duas mudanças:
- **Tecla 3 no tutorial:** o piloto de teste mostra a lição de agora (o mesmo dos testes,
  agora em `drift-tutorial.ts`). Não conta tentativa e devolve o carro no fim.
- **Freio de mão com gás** (`maoComGas`, só no acerto de drift): antes, segurar Shift com gás
  deixava o carro parado, porque o freio de mão cortava a tração atrás. Agora, com gás, ele só
  solta a traseira. Medido no teclado (gás + ← + Shift seguros): zerinho em 6 a 7 s com os oito
  carros. Antes, todos ficavam parados.

**Rodar não é erro (07/12):** "por que quando eu faço um 360, um cavalinho de pau ou giro eu
perco sequência ou tomo volta inválida na track? isso não faz sentido".
- **Na pista**, rodar nunca invalidou a volta: só invalidam encostar no muro, cortar caminho
  pela grama e o R. Um 360 no asfalto, medido nas cinco pistas, não invalida; no Porto, o
  carro encosta no muro.
- **No Drift**, passar de 100° perdia a sequência na hora. Agora a deriva é contada
  desenrolada: dar a volta inteira e seguir andando é um **360**, que sobe o multiplicador e
  mostra "360!" no HUD. Durante o giro não pontua. Perde só quem fica de costas por 1,5 s ou
  para rodado (abaixo de 7 km/h). O aviso RODOU sai do modo Drift.
- **Tutorial:** a lição 2 só pede o tempo de lado na curva. A 3 erra quando a sequência se perde.

## Embreagem (feito, 07/12)

> "falta um botão para embreagem (ou ctrl ou espaço, para poder fazer clutch kick ou dirigir o
> carro no manual de verdade não sequencial)"

- **Espaço = embreagem** (B no controle); o freio de mão ficou só no Shift. O Ctrl ficou de
  fora: Ctrl+W (gás + embreagem) fecha a aba do navegador, e a página não consegue impedir.
- **Apertada** (`motor.ts`, `EMBREAGEM`): o motor solta das rodas e o gás sobe o giro até o corte.
- **Clutch kick:** soltando com o giro alto, o giro cai em ~0,2 s até o das rodas, e o volante
  do motor (0,3 kg·m²) despeja essa energia na roda por 0,3 s. Nesse tempo o automático não troca.
  Medido no acerto de drift, a 60 km/h em 2ª com um pouco de volante: o carro vai a ~72° de lado
  contra ~34° só no gás. Reto, ou com pouco volante, o tranco só empurra.
- **No grid**, preso no freio até a verde: com a embreagem, o gás sobe o giro. Soltar na verde é
  largar no tranco.
- **Câmbio "Manual com embreagem"** no lobby: E/Q (ou a roda do mouse) só trocam com a
  embreagem apertada; sem ela, o HUD pisca "APERTE A EMBREAGEM". Com ela, a troca entra na hora
  e sem o corte da troca. A redução que passaria do corte segue recusada. O motor não morre.
- Testes: `embreagem.test.ts`. No jogo, pelo navegador: sem a embreagem a troca foi recusada,
  com ela entrou, e soltar armou o tranco. Ninguém jogou com as mãos.

## Controles personalizados (feito, 07/12)

> "deixar o player alterar os controles com controle personalizado"

- **Lobby → Controles:** cada ação de dirigir tem duas teclas e um botão do controle. As ações
  são gás, freio e ré, esquerda, direita, freio de mão, embreagem, subir e reduzir marcha.
  Clique na vaga e aperte; Esc cancela. Salva na hora (`autodash_v4_controles`), e há um botão
  "Voltar ao padrão".
- **Padrão:** WASD e as setas; Shift é o freio de mão, Espaço a embreagem, E/Q as marchas. No
  controle: RT/LT, A freio de mão, B embreagem, RB/LB marchas. A cruz agora também vira
  quando o analógico está parado.
- **Fora:** Ctrl, Alt e ⌘ (Ctrl+W fecha a aba), F5, e Esc/P, Enter e Tab, que são do jogo.
- **Conflitos:** uma tecla de dirigir em cima de outra do jogo (C câmera, J telemetria…) manda
  nela, e o editor avisa. Um botão de dirigir em cima de Y, X, Start ou Back tira a função fixa
  dele. Trocar uma tecla tira ela de quem já a usava; trocar um botão troca com o outro.
- O painel de teclas, a ajuda (H), a lista de comandos e os avisos do câmbio mostram as teclas
  escolhidas.
- Testes: `controles.test.ts`. No navegador: o Espaço foi para o freio de mão (a embreagem
  ficou sem tecla), o Esc cancelou a escolha sem fechar a janela, e no jogo o Espaço puxou o
  freio de mão e o painel mostrou "ESPAÇO · freio de mão". O botão do controle não foi testado
  com um controle de verdade.

## Arrancada (feita, 07/12)

O dono mandou partir para a Arrancada sem responder às duas perguntas do plano. Ficou assim:
- **Quarto de milha:** 402 m, com o oitavo (201 m) e os 60 pés como parciais.
- **Rival lado a lado** desde a primeira versão.

**Onde:** numa reta própria (`PISTA_ARRANCADA`, fora de PISTAS, como o Pátio), e não na maior
reta de cada pista como dizia o plano. Assim a prova é sempre de 402 m, cabem duas faixas e
sobra área de frenagem. A reta tem 1 km, 24 m de largura e um triângulo de retorno de curvas
largas para fechar o traçado. Entra pelo botão "Arrancada" no lobby, no carro e acerto
escolhidos. N, X, U, O, Y e 2 ficam travados; Esc volta ao lobby.

**A prova** (`arrancada.ts`):
- **Árvore:** depois de 1,2 a 2,4 s sorteados, três amarelas, meio segundo cada, e a verde.
- **Ninguém segura o carro:** andar 15 cm antes da verde é queimar (luz vermelha) e perder. Com
  a embreagem dá para subir o giro parado e soltar na verde, a largada no tranco.
- **Reação:** da verde até o carro andar 15 cm. Por isso inclui uns 0,2 s do carro arrancar.
- **ET:** conta da saída, com 60 pés, 201 m, 402 m e a velocidade na passagem.
- **Quem ganha:** reação + ET. O recorde é o menor ET por carro e acerto
  (`autodash_v4_arrancada_recorde:f<FISICA>:<carro>` desde 08/12); queimar não vale recorde.
- **O rival:** o mesmo carro, câmbio automático e controle de tração, na faixa da direita.
  Pisa 0,05 a 0,25 s depois da verde (a reação medida fica entre 0,25 e 0,45 s) e segue o meio
  da faixa.

**HUD** (`hud-arrancada.ts`): a árvore à direita do retrovisor, o tempo correndo, a reação, as
duas faixas até os 402 m e, no fim, o placar VOCÊ × RIVAL.

**Medido** (`arrancada.test.ts`):
- O CARCARÁ faz os 402 m em 10,8 s a ~208 km/h (60 pés em 1,72 s).
- Sair na verde ganha do rival; sair 0,8 s depois perde; sair antes queima e perde.
- A embreagem segura o giro parado sem queimar.
- O rival anda reto na faixa com os oito carros.

**No jogo**, pelo navegador: a prova inteira, com W apertado 0,15 s depois da verde. Reação de
0,465 s e 10,805 s a 207 km/h; o rival venceu por 0,238 s, e o placar e o recorde apareceram.
Ninguém jogou com as mãos.

**08/12:** o painel de volta (ATÉ A LINHA, melhor, última, setores, medalhas) saiu da arrancada
e do tutorial (`semVolta` no HUD). Ali não há volta.

### Lote 3: a arrancada de verdade (08/12)

O dono: "Arrancada falta estética, pista própria, design própria, peculiaridades da arrancada
(divisões de track), punições por escorregadas, freiada bruta com paraquedas para nível
profissional… falta detalhes importantes que diferenciam a arrancada de andar reto".

**Regras novas** (`arrancada.ts`):
- **Faixas:** a reta agora tem 20 m e muro a 2 m do asfalto. Cada um tem a sua faixa, do meio
  da pista até a borda. Passar da linha amarela do meio, ou da borda, com qualquer canto do
  carro até os 402 m desclassifica ("SAIU DA FAIXA").
- **Escorregada:** a traseira sai mais de 4° acima de 30 km/h. Cada uma custa +0,2 s no total
  e volta a contar quando o carro endireita abaixo de 2°.
- **Freio de arrancada:** depois da saída o pedal dá 25% do freio do carro (pneu fino na
  frente, disco leve).
- **Paraquedas:** depois da saída, o freio de mão puxa o paraquedas e não trava a traseira.
  São +8 m² de arrasto (`Carro.paraquedas`), cheios em 0,5 s depois de 0,3 s. O rival puxa o
  dele 0,35 s depois da chegada.
- **Área de frenagem:** 250 m depois da chegada. Quem passa dela andando é desclassificado
  ("NÃO PAROU NA ÁREA DE FRENAGEM").
- **Fim da prova:** com o jogador parado depois da chegada, e não mais na linha. O freio e o
  paraquedas fazem parte da prova. Desclassificado não vale recorde.

**Por que 25% e 250 m** (medido com reação de 0,4 s na chegada):

| Como freou | Onde parou, depois da chegada |
|---|---|
| Só no freio | 231 a 308 m: só o TORMENTA e o ONI cabem |
| Paraquedas e freio | 166 a 204 m |
| Paraquedas e freio, 1 s atrasado | 191 a 233 m |

O paraquedas é o que separa o carro rápido do desclassificado: o "nível profissional".

**Desenho próprio** (`cenario-arrancada.ts`):
- placa de concreto na largada, com a borracha das saídas;
- caixa de burnout molhada antes da linha;
- linha amarela no meio, linhas da largada e do oitavo, chegada quadriculada e faixa vermelha
  no fim da área de frenagem;
- árvore de Natal 3D no meio, uma coluna por faixa: estágio, três amarelas, verde e vermelha;
- placas de 60 pés, 100 m, 1/8, 305 m e 1/4, e a contagem 200/150/100/50 até o fim da área;
- placares da chegada por faixa, com ET e km/h;
- arquibancadas dos dois lados da largada;
- paraquedas listrado atrás de cada carro, que enche com o arrasto. Com ele aberto, a câmera de
  trás recua e sobe para o pano não tampar o carro.

Sem o pórtico, o quadriculado do começo e as placas de freada das curvas de retorno.

**HUD:** depois da chegada pisca "PARAQUEDAS!" e mostra quanto falta da área. O placar ganhou
"Punição" e "Parou após 402 m". Som novo para o paraquedas; a escorregada toca o aviso de corte.

### Arrancada 4: ajeitar o carro (22/12)

Dono: "toda a parte de ajeitar o carro… como se fosse um carro de vdd".

- Com a árvore apagada, passar do estágio não queima: as luzes apagam e dá para voltar de ré.
  Só passar 6 m da linha sem armar é ir embora (`ESTAGIO.desiste`).
- O rival também encosta, e a árvore espera os dois.
- A árvore 3D separa o pré-estágio do estágio.
- No estágio armado, o pé no freio não engata a ré do automático.
- No sequencial, a ré entra reduzindo da 1ª parado, e o W leva o carro para trás.
- Quem queimou não tem parciais, e um salto da projeção não marca tempo.

O detalhe está em ABERTO.md, "Feito em 22/12: a arrancada como carro de verdade".

**Burnout (23/12):** antes do estágio, parado, freio e gás juntos (só tração traseira) giram a
traseira com a frente presa. A nuvem de fumaça fica no ar, e o pneu esquenta. Quente, larga
melhor: de 0,1 a 0,25 s nos 402 m. O rival faz o dele antes de encostar. Detalhe em ABERTO.md,
"Feito em 23/12".

## Trânsito na rodovia, no jeito do AutoDash 1 (08/12)

O dono: "o modo de trânsito tá bem ruim, não passa nenhuma sensação, o trânsito é estranho e…
tem trânsito no meio de uma pista de track???? Tinha que literalmente seguir a lógica do
AutoDash 1". O modo saiu dos circuitos e virou o do motor antigo (`modes/solo.ts`,
`sim/update.ts`, `traffic/`): estrada sem fim, mão dupla, pontos pela velocidade e por passar
raspando, e bateu acabou.

**Rodovia** (`PISTA_RODOVIA` em `trafego.ts`, fora de `PISTAS`): ~9,8 km fechados com curvas de
raio ≥ 520 m, 16 m de asfalto e quatro faixas de 3,5 m. As faixas 0 e 1 (à direita) são a sua
mão; a 2 e a 3 vêm na contramão. Desenho próprio em `render3d.ts` (`pintarRodovia`): faixa
dupla amarela no meio, tracejado branco entre as faixas de cada mão, linha branca de bordo e
acostamento. O ambiente `rodovia` (`cenario.ts`) tem guard-rail no lugar do muro, mais árvores
e nenhuma placa de muro, posto de fiscal, pórtico, grade, quadriculado, placa de freada ou
linha de corrida. No lobby o Trânsito ganhou o seu lugar ("Rodovia") como a Arrancada, e a
tecla O não passa mais por ele (corrida → drift → livre). Na rodovia O, X, 2 e Y ficam travados.

**Trânsito** (`trafego.ts`):
- Carros (75–115 km/h), caminhões (62–82) e ônibus (70–92), com modelo e cor próprios
  (`trafego3d.ts`, uma malha instanciada por tipo).
- Número fixo de vagas (27). As ativas seguem a intensidade: de 9 + 3 (calmo) a 20 + 7
  (caótico) na sua mão + na contramão. Caminhão e ônibus ficam mais comuns no caótico.
- Cada um guia na sua faixa e troca de faixa dentro da sua mão, nunca para a sua se você vem
  logo atrás (45 m).
- **Nunca fecha a pista:** ao nascer, as duas faixas da sua mão nunca ficam ocupadas juntas em
  70 m. Andando, até 900 m à sua frente, quem vem atrás segura meia janela atrás de quem está
  na outra faixa. Na contramão, um veículo a cada 90 m no mínimo.
- Quem nasce não nasce em batida certa (precisaria de mais de 3 m/s² de freio).
- Reposição como no AutoDash 1: na sua mão, quem fica 220 m para trás volta 650–1000 m
  adiante; na contramão, 80 m depois de passar por você, volta 850–1300 m adiante.

**Pontos** (`Placar`):
- 0,35 ponto por km/h por segundo, vezes o multiplicador.
- Multiplicador = (1 + combo) e dobra na contramão ("CONTRAMÃO · PONTOS x2" pisca na tela).
- **QUASE:** passar por alguém com ≤ 1,8 m entre as laterais e ≥ 15 km/h mais rápido. Vale 200,
  ou 300 por quem vem na contramão. Abaixo de 0,6 m vale o dobro ("RASPOU!").
- **Combo:** até x8 (combo 7), com 4 s para o próximo QUASE.
- **Intensidade:** os pontos sobem o trânsito por quatro fases, calmo, movimentado (20%),
  pesado (50%) e caótico (80% de 90 000 pontos). A cada fase nova aparece "TRÂNSITO X!".
- **Fim:** encostar a mais de 6 m/s num veículo acaba a corrida ("BATEU!"). Abaixo disso é toque:
  perde o combo. O muro não acaba a corrida, só atrasa.
- Recorde por carro: pontos, km, QUASE e maior combo (`autodash_v4_transito_recorde:f7:rodovia:…`).
  O recorde dos circuitos antigos não vale mais.

**Testes** (`trafego.test.ts`): um robô que costura o trânsito por minutos, nas duas
intensidades e na contramão, sem nunca achar as duas faixas da sua mão fechadas, sem
batida entre veículos, com o número de ativos certo, QUASE e combo contando, e a batida
acabando a corrida.

**Visto no navegador:** a rodovia, o caminhão e o ônibus vindo na contramão, o aviso de
contramão e o painel "BATEU!" (com o carro posto na frente de quem vinha, pelo `__v4` de dev).
Não visto: a fase caótica jogando de verdade, nem se o modo diverte. Isso é com o dono.

## Revisão do dono (08/12) — lote 1: bugs e acabamento

O dono jogou tudo e listou o que sentiu. Este lote fecha os bugs e o acabamento; o resto
(drift por carro, arrancada completa com pista e paraquedas, trânsito no jeito do AutoDash 1,
batidas com dano, garagem 3D, mais acertos, modelos) fica para os próximos.

- **Capô tremendo nas subidas:** a câmera do capô subia pela altura da amostra da pista
  (degraus de 1 m), e o carro pela altura suave. Numa subida de 12% a diferença ia a ~12 cm em
  dente de serra; agora varia 0,03 cm (medido no navegador, na Serra). Não era o câmbio.
- **"O outro lado levanta":** a câmera do capô rola com a carroceria (o capô fica nivelado na
  tela: 0,06° com o carro rolando 3,6°), e a rolagem caiu de 4°/g para 2,5°/g.
- **Câmera do volante:** olho 9 cm mais alto, volante mais baixo e mais perto, campo de visão
  66° → 72°. A pista aparece por cima do aro.
- **Rival da arrancada:** reação de pé entre 0,15 e 0,42 s (medida ~0,35–0,6 s), queima em 6%
  das provas e, na largada, às vezes erra o pé (até 0,6 s com 45% de gás). O tempo muda de prova
  para prova. Bate no jogador que invade a faixa (antes atravessava).
- **Fim de prova:** acabou a corrida (bandeirada, também na sala ao vivo), a 3ª volta do drift
  ou do trânsito, ou os 402 m da arrancada, o carro sai das mãos do jogador: anda a 65 km/h pela
  direita enquanto alguém ainda corre e, sem ninguém, freia até parar. Nada mais conta (volta,
  setor, telemetria). A sessão livre e a corrida "Livre" não acabam.
- **Grade pintada:** 12 caixas brancas na reta da largada, nas casas de `casaDaGrade`.
- **Lobby e pausa:** Arrancada e Tutorial viraram cartões lado a lado; na pausa o HUD some.
- **Da revisão do código:** o Z não esquece o Manual com embreagem; Alt+Tab solta as teclas;
  recorde da arrancada com a versão da física (`autodash_v4_arrancada_recorde:f<FISICA>:<carro>`,
  o salvo antigo some); o 3 funciona com Shift; a embreagem acorda o controle; o editor avisa
  quando um botão de dirigir tira a função de um botão fixo.

## Revisão do dono (08/12) — lote 2: drift no teclado e clutch kick

"O ZÊNITE parece 0 controle, o KITSUNE foi o que melhor desempenhei… não acho que o clutch kick
esteja muito funcional, porém estou jogando no teclado." Medido com um jogador de teclado de
teste (teclas que só ligam e desligam; entra na Curva 1 do Pátio com o freio de mão e segura o
gás, corrigindo pelo ângulo entre 25° e 45°), em `drift-teclado.test.ts`:

- **ZÊNITE:** rodava em 0,5 s com o gás no fundo. Ele empurra a 60 km/h 0,91 do que o pneu
  segura (os outros, 0,49–0,74) e gira rápido (inércia 1,25 kg·m²/kg; os outros, 1,38–1,51).
  Três mudanças, só no acerto de drift:
  - **Motor de drift:** tira torque de quem passa de 0,7 × peso × aderência a 60 km/h (o ZÊNITE
    fica com 77%; ninguém ganha). Com 0,6 o piloto de teste do tutorial não segurava o ZÊNITE nem
    o TAIFU.
  - **Inércia mínima** de 1,42 kg·m²/kg.
  - **Pé de drift no teclado** (`gasDeDrift`): de 37° a 60° de deriva o gás alivia até 20%. Some
    abaixo de 12 m/s (o zerinho segue girando); vem com a ajuda de direção (K) e não mexe no
    gatilho do controle.
  Agora ele entra de lado e segura (3,4 s de lado, máximo 41°) sem rodar.
- **Clutch kick:** o tranco acontecia, mas o pneu de trás já estava no limite e o giro a mais
  quase não mudava nada (+10° em 0,6 s). Faltava o principal: a roda que patina no tranco segura
  menos de lado. Durante a janela do tranco, empurrando, sobram 55% da aderência de lado atrás
  (`EMBREAGEM.soltaTraseira`). Espaço 0,25 s virando: o KITSUNE vai de 20° para 42° (50 km/h, 2ª)
  e de 13° para 34° (80 km/h, 3ª); todos os carros abrem 15–25°. O ZÊNITE já anda a 45–50° só
  no gás e não precisa do tranco.
- Efeito colateral aceito: no Manual com embreagem, soltar a embreagem com o gás no fundo depois
  de subir marcha também solta a traseira um instante (como no carro de verdade).

Não verificado com as mãos: a sensação no teclado é do dono.

## Lobby por modo (08/12)

"O lobby está mais feio que antes, parece que uniu as coisas ruins dos dois modos." A fileira
"Modo" misturava níveis de rival, Trânsito e Drift, e a Arrancada e o Tutorial eram cartões
soltos embaixo do CORRER. Agora a tela segue a ordem de quem vai jogar:

1. **Modo**, em seis cartões no topo: Corrida, Contra o relógio, Drift, Trânsito, Arrancada e
   Tutorial de drift (`ModoLobby`, lembrado em `autodash_v4_modo_lobby`; os quatro primeiros
   também saem das chaves de sempre).
2. **Onde e as opções do modo:** as pistas numa fileira (desenho e nome; os detalhes e as metas só
   da escolhida, embaixo) e só o que o modo usa: rivais, voltas, largada e quantos na Corrida; a
   traseira no Drift. Arrancada e Tutorial mostram o lugar deles (a reta e o recorde do carro; o
   Pátio e as três lições).
3. **Com o quê:** carro, acerto, pintura, câmera, câmbio, hora e névoa; o botão diz o que vai
   acontecer (CORRER, ARRANCAR, COMEÇAR).

Em 1280×800 cabe tudo sem rolar. Visto no navegador nos modos Corrida, Drift e Arrancada (que
abre a reta direto do botão).

## Parque de Drift

Pedido do dono (08/12): "drift melhorou, só estamos sem espaço por causa do mapa". As pistas de corrida têm 10–14 m de asfalto e muro perto.

- `PISTA_PARQUE` (drift.ts), fora de `PISTAS`: ~1,04 km, 26 m de asfalto, 14 m de escape. Tem Primeira (r60, 140°), um S, o Grampo (r38) e uma onda. O traçado saiu de uma busca entre combinações que fecham sem chegar a menos de 60 m de si mesmo.
- No lobby, o modo Drift lista o Parque como primeira pista. Ele é o padrão, gravado em `autodash_v4_drift_parque`, e escolhê-lo não muda a pista salva das outras modalidades.
- No jogo, o Drift com o Parque escolhido monta essa pista. O e X ficam travados lá (Esc volta ao lobby). Não tem grid pintado. O recorde é por pista (`chaveRecordeDrift`).
- Teste `parque-drift.test.ts`: a volta fecha, a pista não passa perto de si mesma e é larga. No teclado, ZÊNITE e TAIFU atravessam a Primeira de lado sem rodar nem bater.

## Piloto de drift, motor de lado e ZÊNITE (08/12)

- **"Sabão nas rodas"** ("acelera, faz clutch kick e nada, o carro continua indo pro lado, mesmo lento"): o giro do motor vinha só da parte da velocidade para a frente. A 70° de deriva e 30 km/h, o motor ficava na lenta na 3ª e não empurrava. O câmbio também não reduzia com o carro de lado.
  - Agora, de lado com gás, o motor gira com a velocidade do carro (carro.ts, `vMotor`).
  - O automático reduz mesmo de lado quando o motor afoga, abaixo de 40% do corte (motor.ts, `AFOGADO`).
- **ZÊNITE** ("a traseira escapa DEMAIS"): quem tem motor demais para o pneu no acerto de drift ganha inércia de giro na mesma proporção do corte de torque (`inercia / k`). Na prática só o ZÊNITE (~1,84 kg·m²/kg) e um pouco o TAIFU. Um jogador que corrige atrasado deixou de passar de 70° a 60 km/h.
- **Piloto de drift** (tecla 3 no modo Drift, drift-tutorial.ts, `pilotoDeDrift`): dá a volta inteira de lado, curva a curva.
  - Freia para a entrada (√(5 × raio)) e dá um toque no freio de mão, que solta assim que o carro está de lado.
  - Mira por dentro da curva e dosa o gás pela deriva que vem (olha 0,25 s à frente).
  - Na curva emendada não puxa de novo.
  - A prova em que ele dirigiu não vale recorde.
  - Teste: os oito carros dão a volta no Parque sem passar de 100° e sem bater, mais de 8 s de lado por volta.
- **Piloto mais agressivo** (dono: "nem tem graça… tem que fazer drift longo, acelerar, tem reta que dá para pegar +120 km/h"):
  - Entra a √(9 × raio), ~85 km/h na Primeira, e vai a até 140 km/h na reta.
  - Mira a deriva de 0,65 rad e solta o freio de mão pelo ângulo ou pelo giro (1,9 rad/s).
  - Segue de lado nas retas de menos de 60 m entre curvas e mira até 8 m por dentro.
  - Contraesterça tudo quando gira além da conta.
  - No Parque: volta de 39 a 45 s (antes 52 a 61), de lado a 77–93 km/h (antes 30–57), de 12 a 29 s de lado por volta, sem rodar nem bater com os oito carros.
- **Mais bruto nas retas** (dono: "andou muito reto… poderia continuar reto, só que acelerar e frear mais"):
  - Na Reta do Meio e na reta da chegada (as de mais de 90 m), o gás fica no fundo até o ponto de frear, e a freada é calculada para 12 m/s² em vez de 6.
  - Nas retas curtas entre curvas segue como antes.
  - Dentro da curva tira o pé a 8% acima da velocidade de entrada. Na área de escape, o gás cai para 60%.
  - O Kitsune chega a 124 km/h na Reta do Meio (antes 117) e a 136 antes da Primeira (antes 127).
- **"O carro voltou a ser manco"**: a correção do sabão só valia com gás. Ao tirar o pé no meio do drift (55°, 85 km/h, 3ª), o câmbio lia o giro pela velocidade para a frente e descia para a 1ª. O gás voltava com o motor no corte (8.565 rpm) e o carro caía de 85 para 69 km/h. Agora, de lado, o giro usa a velocidade do carro com ou sem gás (carro.ts, `vMotor`). O piloto de drift foi reacertado depois da mudança, por varredura (deriva 0,7, `rapido` 1,05): os oito carros seguem limpos.
- **O piloto não trocava marcha no sequencial** ("ele não tá deixando o câmbio automático, continua sequencial… não troca de marcha por nada"): o bot não pede marcha. Com o piloto de teste ou o de drift no volante, o câmbio passa a ser o automático, e volta a ser o do jogador (sequencial, com ou sem embreagem) quando o carro volta (jogo.ts, `passos`).
- **O piloto se perdia com o ZÊNITE** (dono: "se perdeu algumas vezes"): o piloto foi acertado só com a traseira Média. Com a Solta, o ZÊNITE rodava 8 vezes em 3 voltas (e ficava 21 s parado), e o KITSUNE batia 4 vezes.
  - Agora o piloto lê a traseira do carro. Com a Solta, mira 0,3 rad a menos, põe até 45% menos gás e dá um toque 40% mais curto no freio de mão.
  - Nas 24 combinações (8 carros × 3 traseiras), 3 voltas cada: zero batidas, e só o HAYATE com Solta roda uma vez.
  - No jogo ele ainda rodava: o jogo tem vento (`VENTO_PADRAO`, 5 m/s com rajadas) e os testes não tinham.
    - Com vento, em 216 voltas (8 carros × 3 traseiras × 3 momentos do vento × 3 voltas), o piloto rodava 25 vezes e batia 12, quase sempre na saída das curvas: a traseira voltava num chicote e ele virava a favor do giro.
    - Agora amortece o giro na reta e quando está de lado para o lado errado, e alivia o gás no chicote: 3 rodadas e 2 batidas nas mesmas 216 voltas.
    - O custo é menos tempo de lado (~11 s por volta, antes ~15).
    - O teste do ZÊNITE roda com o vento do jogo.


## Batidas com dano (lote 3, item 3) — LIGADO em 09/12 (passos 1 e 2; 3 a 5 esperam o dono)

**09/12:** `Carro.dano` opcional (como o pneu): vale só onde há pneus, na corrida com voltas e na
sala ao vivo de voltas. Muro (`passoMundo`) e toque de carro (`jogo.ts`, os dois laços) amassam a
zona; `passoCarro` aplica motor, puxa e arrasto; o box conserta junto com a troca (+8 s com o
carro destruído, `PIT.conserto`). HUD: carrinho de quatro zonas ao lado do pneu e "DANO n%".
`fora` ainda não acaba a corrida (o pior é −35% de motor). Decidir com o dono: trânsito, drift
e arrancada; carro amassado no 3D; som.

### Plano original

Branch `feat/autodash-v4-dano`, sobre o trânsito (#40). Feito até aqui só o modelo, puro e
testado, ainda **sem ligar no jogo**:

- `dano.ts`: quatro zonas (frente, traseira, esquerda, direita) de 0 a 1. `zonaDa(nx, ny, psi)`
  acha a zona pela normal da batida; `bater(d, zona, vn)` soma `(vn − 3) / 22` (raspar a menos de
  3 m/s não amassa; 25 m/s destroem a zona numa batida só). `efeitoDano(d)`: motor até −35% com
  a frente destruída, puxa até 0,04 rad para o lado batido, +0,15 m² de CdA, e `fora` com a média
  ≥ 0,85.
- `__tests__/dano.test.ts`: zona pela normal, o limiar e o teto, e os efeitos.

**O que falta, nesta ordem:**
1. Guardar um `Dano` no `Mundo` (zerado no recomeço) e somar nas batidas que já são medidas: no
   muro em `passoMundo` (`m.vn`, `w.contatoMuro`), e com o trânsito em `jogo.ts` (o `vn` do
   contato que hoje chama `bater(pl)`/`perderCombo`).
2. Aplicar `efeitoDano` em `passoCarro`: força do motor × `motor`, `puxa` somado ao volante, e
   `arrasto` no CdA, como o paraquedas (`Carro.paraquedas`). Conferir que os testes calibrados
   (voltas, rivais, drift) continuam iguais com o dano zerado.
3. Decidir com o dono em quais modos vale: corrida e trânsito sim? Drift e arrancada talvez não.
   No trânsito, substituir o "bateu acabou" por dano acumulado (`fora` acaba a corrida)?
4. Mostrar: carro amassado no 3D (deslocar vértices da zona em `modelo.ts`, fumaça do motor com
   a frente ruim) e um ícone das quatro zonas no HUD.
5. Som de batida mais forte por dano, e o "R volta à pista" sem consertar o carro.

## Paraquedas mais físico (anotado em 08/12, para depois do lote 4)

O dono: "acho que o paraquedas tem que ser mais 'físico', mexer com o vento, sentir o vento na
tela, mais detalhes". Hoje ele é só +8 m² de CdA puxando reto para trás, e o pano é um desenho
que enche com o arrasto.

Ideias, da mais física para a mais visual:
1. **Puxa pela corda, não pelo centro:** a força sai do engate na traseira, na direção do pano.
   Com o pano fora do eixo, dá um momento de guinada que o jogador corrige no volante.
2. **Vento lateral:** o vento do jogo (`w.ar`) empurra o pano para o lado e muda o arrasto
   (vento de frente freia mais, de trás menos). Com vento de lado o carro puxa, e é preciso
   corrigir sem sair da faixa (a área de frenagem continua valendo).
3. **Pano vivo:** balança e treme (mola e amortecedor no ângulo do pano), atrasa para encher
   com pouca velocidade e murcha arrastando no chão parado.
4. **Abrir rápido demais:** acima de um limite de velocidade o pano pode rasgar (sem freio extra)
   ou dar um tranco que desalinha o carro: abrir na hora certa vira parte da habilidade.
5. **Na tela:** tranco da câmera quando enche, tremor leve enquanto puxa, riscos de vento,
   corda esticada e o som do pano batendo.

Cuidado: as contas de "por que 25% e 250 m" acima valem para o pano reto. Com o vento mexendo,
medir de novo onde cada carro para (o pior caso com vento contra e a favor) antes de mudar a
área de frenagem.

## Lote 4: pinturas de equipe e pódio (08/12)

**Pinturas de equipe** (`EQUIPES` em `visual.ts`, desenho em `adesivos.ts`): oito equipes
inventadas, com patrocínios inventados (nenhuma marca de verdade): Escuderia Ipê, Tucano Racing,
Maré Alta GP, Pampa Corse, Jaguatirica Motorsport, Cerrado Racing, Aurora F e Sucata Corse.
- Cada uma tem três cores (carroceria, detalhe e acento) e um desenho: flecha, onda, diagonal
  ou bico.
- A lateral leva o desenho, um filete de acento na cintura, o nome da equipe na porta da frente
  e dois patrocínios em placas entre o número e a roda de trás. As placas e o nome ficam claros ou
  escuros pelo que está por baixo.
- A receita ganhou `equipe` (−1 = nenhuma). Uma receita salva antes, ou que chega de outra versão
  pela sala ao vivo, vem sem equipe.
- Na garagem, a linha "Equipe" fica logo abaixo de "Prontos". Escolher cor, detalhe ou adesivo
  tira a equipe; o V na pista também (a lateral da equipe some).
- Os rivais correm em dupla por equipe (`VISUAIS_RIVAIS`), como na F1. Continua uma malha só por
  lateral (≤ 15 chamadas no jogador, ≤ 7 no rival).

**Pódio e piloto** (`podio.ts`): 3 s depois da bandeirada da corrida com rivais (fora da sala ao
vivo), os três primeiros sobem no pódio. Quem não chegou entra pelo tempo estimado.
- O pódio fica 40 m depois da largada, na pista, de frente para a largada. O 1º sobe no degrau do
  meio, o 2º à esquerda e o 3º à direita, com faixas de ouro, prata e bronze e uma placa com os
  nomes.
- O piloto é feito de caixas e esferas, com ~1,8 m. O macacão leva a cor do carro e o capacete a
  do detalhe (com equipe, as cores dela). O vencedor ergue os dois braços e os outros acenam.
- O carro do 1º fica na frente; os do 2º e do 3º, dos lados, virados para a câmera.
- A câmera vai e volta devagar na frente do pódio. Os carros da corrida e a linha somem. O Enter
  recomeça e tira o pódio.

Visto no navegador: as equipes na garagem (Pampa Corse, Tucano e Maré Alta) e o pódio, chamado pelo
`__v4` de dev com dois rivais e o jogador. Não visto: o pódio chegando por uma corrida inteira
(3 voltas), nem o painel final da corrida por cima dele.

Fica para depois no lote 4: garagem 3D (a vitrine é um palco simples), mais acertos, modelos 3D
novos, o piloto sentado dentro do carro e uma pintura de equipe própria do jogador (cores livres).

## Próximo depois do lote 4: rivais que ultrapassam (pedido do dono, 08/12)

O dono: "tá na hora deles ultrapassarem, se não a corrida fica decidida nas posições do grid…
depois que eu passo os NPCs uma vez, eles não têm mais chance, não por serem ruins, mas porque
eles simplesmente não ultrapassam, só se eu estiver parado; se eu estiver lento mas não bater
neles nem parar, não fazem nada". Rival mais rápido atrás do jogador (ou de outro rival) tem que
buscar o lado, emparelhar e passar na freada ou na saída da curva, como já fazem uns com os outros
quando um para.

### Feito (08/12): vácuo e ataque que não desiste

**Medido antes** (jogador-robô que nunca abre espaço, largando 35 m à frente de um rival páreo, os
dois andando, 200 s):
- com o jogador a 80% do ritmo, o rival passou em 2 de 4 corridas;
- a 86%, nunca;
- com 3 rivais atrás, nenhum passou. Na maior parte do tempo o rival só "seguia".

Com o mesmo carro a velocidade final é igual na reta. O rival só ganhava na curva, e andar fora da
linha para atacar custava justamente isso.

**O que mudou:**
- **Vácuo** (`VACUO` em `carro.ts`, `vacuoAtras` em `disputa.ts`), para todos, o jogador também.
  - Colado atrás de outro carro na mesma faixa, o arrasto cai até 30%. É cheio até 8 m atrás e
    some aos 45 m; de lado, cheio até 1 m e nada a 2,2 m.
  - A asa perde até 25% da pressão ("ar sujo").
  - Para os rivais só vale depois de 30 s de corrida (`VACUO_LARGADA`). Com o bolo da largada, um
    rodava no primeiro grampo.
- **Ataque em qualquer reta:** antes só começava com uma curva a menos de 300 m. Agora, sem curva
  perto, vai pelo lado em que já está.
- **O ataque segue na saída:** se na saída da curva ele ainda está colado (até o comprimento + 10 m),
  tenta de novo na próxima. Teto de 14 s, antes 10.
- **Frear por último contra o jogador:** só já na outra faixa, com folga de lado, e menos que contra
  rival (3,5% contra 5%). Sai na hora se o jogador volta para a faixa dele.
- **Não fecha a porta:** passou, só volta para a linha com 8 m de folga. Acompanhando o alvo de
  lado, não cruza a frente de quem vem no canto.

**Medido depois:**
- a 80%, o rival passa em todas, entre 45 e 90 s;
- a 86%, passa em metade (no Planalto);
- os contatos com o jogador são raspões e toques leves, sem batida.

`ultrapassagem.test.ts` guarda o caso de 80% em duas pistas e o vácuo.

O teste de 7 rivais (`bots.test.ts`) passou a contar "por trás" a partir de toque (2 m/s, o mesmo
limite do jogo). Com os rivais atacando mais, saem raspões de ~1 m/s no canto de trás quando estão
emparelhados. Toque forte e por trás continuam em zero.

**Não visto:** se passar e ser passado ficou divertido jogando. O vácuo também não aparece no
HUD. O jogador tem vácuo desde a largada e os rivais só depois de 30 s.
