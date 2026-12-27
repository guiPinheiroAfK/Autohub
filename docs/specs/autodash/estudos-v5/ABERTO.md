# O que ficou em aberto no AutoDash V4 (começado em 06/12/2026; atualizado em 25/12)

Junta o "em aberto" de cada sessão. Os detalhes estão nas seções do `../PROTOTIPO-V4.md`.
Ordem: primeiro o que só o dono pode fazer, depois o que é risco técnico.

## Respostas do dono (09/12) e o plano que sai delas

Respostas às 22 perguntas de 09/12, com as palavras do dono resumidas. O que virou trabalho
está nos lotes abaixo; o que ainda precisa de resposta está marcado **(perguntar)**.

**Dano**
- Trânsito: a corrida só acaba com o carro destruído.
- Carro muito batido pode ir ao box: ~30 s para consertar **70% do dano recebido** (não 70% da
  vida) e voltar com a velocidade normal, mas com menos vida. Destruído de vez: perde a corrida
  e sai de guincho, ~15 s esperando o guincho vir por fora.
- Arrancada tem dano.
- O dano não é só motor: **rodas e pneus** também (roda torta, pneu furado ou murcho: o carro
  puxa, perde ou ganha grip). Mesmo em corrida curta isso obriga a ir ao box. Um aviso
  **opcional** ("ir ao box?", pode recusar) e o carro é guiado ao box da sua equipe.
- Amassado no 3D: sim. E os bots também levam dano ("já bateram na minha bunda e ignoraram").
- 35% de motor pesa, mas é aceitável. Não sabe se na vida real o motor perderia assim.

**Box e corrida**
- Pneus na sala ao vivo: opção, **desligada por padrão**.
- Rivais param no box como o jogador.
- Corridas mais longas: limite de voltas maior **e** pistas mais longas (mais curvas, retas
  maiores, curvas mais bruscas).
- A pit lane precisa de uma vaga por equipe (entradinha e saída próprias): hoje todos param no
  mesmo lugar.
- Parar só compensa se todos param ou o clima muda: parada opcional, não obrigatória.
- Classificação: no lugar de 2 voltas, **1 min 45 s** para fazer a melhor volta (não dá para
  se preparar a primeira volta inteira para a segunda).

**Arrancada (precisa de skill, não só W)**
- Mais perigo: o jogador posiciona o carro na linha sozinho (estágio).
- Carro "preparado" para arrancada, mais forte.
- Clutch kick bem mais forte, como um turbo de giro alto que às vezes sai de lado.
- "Se não, quem larga melhor sempre ganha."

**Outros**
- Carros que faltam: **fazer**. Depois, listar os motores que precisam de gravação.
- Medalhas: por carro e por classe, conforme o modo (todos iguais → por carro; torneio com
  diferenças → por classe).
- V4 no menu: só quando estiver 100% pronta. Por enquanto, só a URL.
- Chicane do Mirante: continua sem mexer.
- Neve: parece neve, mas podia ser mais fofinha (neve bem feita, estilo blocos macios). Chuva:
  razoável; vai testar mais.
- Desgaste de pneu: não sabe dizer ainda.
- Muscle cars: gostosos.
- Embreagem: o tranco está bom; falta força no clutch kick.
- Tutorial de drift: no ponto; quer mais níveis (mais fáceis e mais difíceis). **Bug:** no fim
  da volta tem uma parede fantasma.
- 11 rivais: diverte, mas depois de passar ninguém alcança. Largar em P12 e passar todo mundo
  na primeira volta é o divertido, porque eles vão todos pelo melhor caminho e não se
  ultrapassam.
- Freiam mais ou menos em bloco; às vezes continuam.
- Planalto: não achou longo (jogou pouco).
- Celular: jogou e gostou; o problema é o navegador.

**Segunda rodada (09/12)**
- Depois do conserto, o dano que sobra não tira desempenho: o carro anda normal, mas quebra
  mais fácil na próxima batida.
- Pneu furado: o dono não soube dizer (zebra é normal pisar; a brita às vezes escorrega).
  **Proposta:** só fura em batida forte, ou na brita com o pneu já passado do penhasco; zebra
  nunca fura. Rever no playtest.
- Na sala ao vivo: tudo configurável ao criar a sala (dano, guincho ou espectador, pneus).
- Carros novos: o dono vai pesquisar. A única ideia firme é uma **picape de arrancada** com um
  2JZ de ~1000 whp. Eu proponho uma lista para ele aprovar.
- KITSUNE (350Z) ainda está estranho, a traseira principalmente. Os outros lembram.
- Limite de 1,5 m por dentro da curva: justo.
- Sons de evento: dá para ouvir e não incomodam; poderiam ser um pouco mais altos. Com vários
  rivais juntos, os motores se misturam nas frequências e às vezes fica estranho.
- ZÊNITE: rápido demais só no drift.
- Modo Trânsito: ainda estranho, mas razoável.
- Garagem nova: "bonita é muito forte", mas dá para entender. Pede capricho.
- Controle (gamepad) e volante (G29): não testados.

### Lotes (ordem proposta)

**Lote 1 feito em 09/12** (branch `feat/autodash-v4-dano-e-pneus-online`):
- clutch kick mais forte: o volante do motor foi de 0,3 para 0,6 kg·m² e a traseira solta mais
  (0,55 → 0,4). No acerto de drift, a 60 km/h, 0,5 s depois de soltar: 6° de lado viraram 12°;
- classificação de 1 min 45 s contados da linha (a volta aberta no fim vale);
- pneus e dano na sala como opções do dono, desligadas por padrão (protocolo 6).

**Lote 2 (dano 2) feito em 09/12:**
- rodas: a batida de lado entorta a roda daquele canto, e uma pancada de 58 km/h ou mais
  (ou a roda já muito torta) fura o pneu;
- o pneu passado do penhasco fura depois de 1,5 s na brita;
- pneu furado e roda torta tiram aderência do eixo e puxam para o lado deles;
- aviso opcional "ir ao box?" (tecla 5 aceita) quando o carro piora, e o HUD mostra os metros
  até a entrada;
- o box conserta 70% do recebido, em até ~30 s; o resto vira cicatriz, que não tira
  desempenho mas conta para quebrar. Rodas e pneus saem novos;
- carro destruído: o motor morre e o guincho chega em 15 s. Na corrida, ABANDONOU no
  resultado; na classificação, o guincho leva para a grade (larga com o tempo que fez); no
  Trânsito, a prova acaba ao quebrar (a batida forte não acaba mais sozinha);
- os rivais levam dano (muro e toque) e saem de guincho também;
- dano na arrancada solo (sem box).
- **Falta:** o guincho é só o relógio e o carro some (o caminhão vindo por fora fica para o
  lote 3, o do 3D); os rivais ainda não param no box (lote 4); na sala, destruído fica parado.

**Lote 3 (dano no 3D) feito em 09/12:**
- a lataria amassa por zona (frente encolhe o bico e afunda o capô, traseira idem, os lados
  ganham mossas na porta), com o metal enrugado e facetado; o box desamassa os 70%;
- motor batido fumega: fumaça cinza do capô com a frente a partir de ~40%, preta com o
  carro destruído;
- o caminhão do guincho (laranja, giroflex) vem por fora do muro, para à frente do carro,
  leva o carro na prancha aos 15 s e vai embora. Vale para o jogador e para os rivais;
- **Retorno do dono (09/12) e ajustes:** o caminhão entrava na pista atravessando as coisas,
  o amassado e as rodas não apareciam de trás, e o "5" fazia o carro ir para a direita sem parar.
  - o "5" não era a tecla: era o puxão do dano, um ângulo fixo na roda que a 150 km/h comia
    quase todo o volante. Agora é uma fração do volante disponível (no máximo 15%);
  - o amassado aparece com batida média (raiz do dano) e a cicatriz do box pela metade; a roda
    torta cambeia e abre, e o pneu furado arria o canto (dá para ver da câmera de trás);
  - o guincho anda só por fora do muro, para ao lado e um guindaste passa o carro por cima do
    muro até a prancha. Na reta dos boxes o caminhão ainda pode cruzar o público de enfeite.
- **Box de verdade** (dono): a pit lane precisa de garagens dentro, talvez com retas mais
  longas. Entra no lote 4 (box por equipe).

**Lote 4 (box 2) feito em 09/12:**
- sete garagens no lugar do muro da pit lane: uma por equipe dos rivais e a do jogador no meio,
  com letreiro, cores da equipe, mecânicos na porta e duas vagas pintadas no chão;
- a pit lane tem faixa de passagem (perto da mureta) e faixa de trabalho (na porta);
- os rivais param: pelo pneu (no meio da prova longa, se o pneu chegaria gasto ao fim) ou pelo
  dano (grave como o aviso do jogador). Entram, param na vaga da equipe, trocam/consertam e
  voltam. Corrida de 3 voltas: ninguém para pelo pneu;
- carro destruído freia sozinho até parar, o guincho pega de onde ele parou de fato, e a
  câmera sai do carro e mostra o guindaste (antes olhava a pista vazia).
- **(testar)** uma corrida de 8 voltas com 7 ou 11 rivais: quando param, e se a pit lane
  embola.

**Lote 5 (arrancada 2) feito em 09/12:**
- estágio: sozinho, o carro começa 3 m atrás da linha; o jogador encosta até as luzes de
  pré-estágio e estágio acenderem e para; a árvore arma em 0,6–1,4 s. Passar da linha antes é
  queimar. Na sala ao vivo continua na linha (a árvore é a da sala);
- carro preparado na arrancada: +15% de aderência e +35% de torque (o rival também). O recorde
  da arrancada recomeçou (é outro carro);
- turbo na largada: soltar a embreagem depois da verde com giro alto dá um empurrão por 0,6 s
  (no CARCARÁ preparado: 60 pés de 1,48 → 1,31 s e ET de 9,64 → 9,42 s). Quanto mais alto o
  giro, mais chance (10% a 60%) de a traseira escapar: sem corrigir, o carro sai da faixa
  (desclassificado); corrigindo, quase não perde tempo.
- **(testar)** se encostar no estágio no teclado é possível sem ser chato, e se o turbo de
  lado assusta na medida.

A parede fantasma do tutorial de drift **não foi achada**: a volta do Pátio roda sem
nenhuma batida no muro, do centro a 22 m para cada lado, e a vista da linha não mostra nada
estranho. **(perguntar)** um print, ou em qual lição e onde ela aparece.

1. **Ajustes rápidos:**
   - parede fantasma do tutorial;
   - clutch kick mais forte;
   - classificação por tempo (1 min 45 s);
   - pneus da sala como opção desligada.
2. **Dano 2:**
   - rodas e pneus no dano (furo, roda torta);
   - aviso opcional de box;
   - conserto de 70% do recebido em ~30 s;
   - guincho de 15 s com o carro destruído;
   - dano nos bots e no Trânsito.
3. **Amassado no 3D:** lataria deformada e fumaça.
4. **Box 2:**
   - uma vaga por equipe com entrada e saída;
   - rivais param;
   - limite de voltas maior.
5. **Arrancada 2:**
   - estágio na linha;
   - carro preparado;
   - turbo de giro alto que sai de lado.
6. **Rivais que se ultrapassam:** traçados diferentes e ataque entre eles; a sanfona.
7. **Carros novos:** FAÍSCA, TROPEIRO, SUÇUARANA, BRASA, CANGACEIRO e ESTRELA. Depois, a lista
   de motores para gravar.
8. ~~**Pistas mais longas**, neve fofinha, mais níveis no tutorial de drift, medalhas por classe.~~
   (11/12, ver Rodagem.)
9. ~~**Som e visual:**~~ (11/12, ver Acabamento):
   - ~~mixagem dos rivais (frequências que se somam)~~;
   - ~~eventos um pouco mais altos~~;
   - ~~traseira do KITSUNE~~;
   - ~~capricho na garagem~~;
   - ~~o modo Trânsito~~.

## Só o dono pode fazer

### Rodar ou publicar
- **Migrações v9 e v10 da API** (fantasma de amigo e sinalização das salas). Nada foi rodado
  no Neon. Precisam de `bun run migrate` antes de qualquer deploy.
- **Teste online com amigos de verdade**, em redes diferentes, com um no 4G (ADR 0017). Só foi
  testado entre duas abas do mesmo PC. Ainda não sabemos quantos pares falham sem TURN.
- **Sala por chave sem API:** conectou e correu entre abas, mas as recargas do dev server
  cortaram a volta antes da chegada. O resultado final por esse caminho não foi visto.

### Jogar e dizer se é divertido
- **Pistas:** Planalto (a volta de 1 min 37 s é longa demais?), Litoral e Rua do Porto.
- **Modo Trânsito:** placar, janela e folga do "QUASE".
- **Bots v2:** a largada, os 7 rivais, o grid sorteado e as reações a toque.
  - O rival agora freia quando o carro da frente freia. É justo na pista? Tirar a regra traz
    de volta os toques e o "brake check".
  - Os toques que sobraram ficam quase todos na saída do grampo da Serra.
- **Visual:** sombra em duas camadas, hora do dia e névoa, torcida, balões e faróis. O
  metálico da garagem parece metálico?
- **ZÊNITE:** fica rápida demais para o teclado? Se ficar, `cla` 3,8 e `mu` 1,7.

- **Classes (06/12):** Rua (RAIJIN, HAYATE, KITSUNE, TAIFU, ONI), GT (CARCARÁ, TORMENTA) e
  Protótipo (ZÊNITE). Cada um tem três asas e forma própria. (A GT mudou em 07/12: ver
  "Muscle cars por dentro".) Os japoneses estão bons de dirigir no teclado? A asa baixa ou a alta vale a
  troca? As formas lembram as inspirações?

- **Feição de cada carro (06/12, noite; "parece tudo igual"):** teto na cor do carro com vidros
  e colunas, e faróis, boca, lanternas, asa e escapamento de cada inspiração (`feicao.ts`):
  RAIJIN com 4 lanternas redondas, HAYATE com a barra, KITSUNE com o bumerangue e o pato,
  TAIFU com as redondas duplas e a asa em arco, ONI sedã de 4 portas com o bocão, o respiro e a
  asa dupla, CARCARÁ com os olhos redondos e a faixa atrás, TORMENTA com as aletas de lado e a
  grade, ZÊNITE com os LEDs e a barbatana. Lembram as inspirações? Visto na galeria e numa
  largada na Serra; ninguém jogou com eles.
- **Limite da pista com meio-termo (07/12):** sair do asfalto só invalida a volta quando corta
  caminho (mais de 1,5 m ganhos sobre a borda, por dentro da curva). Abrir por fora, escapar
  na reta ou ser empurrado custa tempo na grama e a volta vale. O 1,5 m está bom? A Chicane do
  Mirante ainda invalida as voltas do dono?
- **Arredores (07/12):** placas de patrocínio no muro reto, arquibancadas por fora das curvas
  lentas, tendas e postos de fiscal. Visto só em vistas paradas e numa volta de teste.
- **Corrida com classificação (07/12):** VOLTAS no lobby (Livre, 3, 5, 8). Duas voltas sozinho
  decidem a grade, depois semáforo e N voltas; cada corte soma 3 s. Testado só com o piloto
  automático (venceu da pole no Autódromo de Teste). As duas voltas de classificação são
  demais? Os 3 s pesam?
- **Sons de evento (07/12):** corte, ganhar e perder posição, sino da última volta, torcida
  na bandeirada e fanfarra da vitória. Ninguém ouviu: só se viu que tocam sem erro.
- **Carros (07/12):** lataria lisa (chanfro em 5 passos, luz escorrendo nas curvas) e
  retrovisores presos na porta. Lembram mais as inspirações?
- **Carros de rua pela foto (07/12; "a frente tá muito longa"):** a causa eram os dois
  balanços forçados iguais. Agora cada carro de rua tem o comprimento e o balanço dianteiro do
  carro real, o perfil traçado sobre uma foto de lado do Wikimedia Commons e caixas de roda
  escuras. KITSUNE: 350Z 2003 (TeEmKah, CC BY-SA 4.0). TAIFU: Supra JZA80 RZ. RAIJIN: GT-R R32
  ("Skyline r32.jpg", Accord14, CC BY-SA 4.0). ONI: Evo IX ("EVO9.jpg", Accord14, CC BY-SA 4.0,
  um pouco de 3/4). O HAYATE não tem foto de lado limpa do Eclipse 2G no Commons: foi montado
  pelas medidas e por uma foto 3/4 (IFCAR, domínio público), então é o menos fiel. A física
  não mudou: o entre-eixos continua o da física (diferença de até 4 cm para o real). O cockpit
  continua no lugar antigo (de dentro a lataria some, então não se vê). Conferido só de lado,
  na vista ortográfica; ninguém olhou correndo. Ficaram parecidos?
- **GTs viram muscle cars (07/12; dono: "Carcará e Tormenta podia ser tipo muscle car, Camaro
  e Mustang"):** CARCARÁ ganhou a carroceria de um Mustang S550 ("White Ford Mustang GT 5.0
  (side) 2015 (2).jpg", Fiver, der Hellseher, CC BY-SA 4.0) e TORMENTA a de um Camaro VI
  ("Chevrolet Camaro VI 02 China 2019-03-13.jpg", Navigator84, CC BY-SA 4.0). A troca da ordem
  foi pelo entre-eixos: o do CARCARÁ (2,70 m) bate com o do Mustang (2,72) e o da TORMENTA
  (2,85) com o do Camaro (2,81). O ZÊNITE fica protótipo, sem inspiração.
- **Muscle cars por dentro (07/12, noite; dono: "ajusto som, texto e comportamento"):** os dois
  viraram V8 na frente com tração atrás, com o som do V8 de virabrequim cruzado (CARCARÁ com a
  ordem de ignição da Ford, TORMENTA com a gravação do LS) e o texto novo no lobby. CARCARÁ é o
  da reta: a maior máxima da GT (310 km/h) e a traseira que mais mexe freando em curva.
  TORMENTA é o da curva: mais pneu e asa. Empatam na média das cinco pistas (balanco.test),
  com até 1% de diferença em cada uma. A física nova tem `id` novo (`carcara-v8`,
  `tormenta-v8`): **os recordes dos dois recomeçam**, e as medalhas saem da tabela refeita. O
  acerto antigo do laboratório (`proto-gt-traseira-aderente`) continua só como reserva online.
  Ninguém dirigiu nem ouviu. A traseira mexendo dá gosto ou irrita no teclado?
- **Arrancada 3 e boxes (09/12, tarde):** a saída de cada um conta de onde parou (o estágio vai
  de 0,4 m antes a 0,4 m depois da linha; antes o bot largava na linha e o jogador até 0,4 m
  atrás); sem controle de tração para os dois; patinando, a ondulação da faixa empurra a traseira
  (`RABISCO`) e o rival dosa o pé com uma mão sorteada. Um primeiro acerto (pneu ×0,95, motor
  ×1,6, volante cru) o dono achou impossível; ficou pneu ×1,0, motor ×1,35 e a direção como o
  jogador deixou. Boxes: vão de 8 m entre garagens (28–30 m de uma equipe à outra; o limitador
  começa a 55 m da entrada, era 70), anel de luz na cor da equipe nas vagas do jogador, e as
  garagens inclinadas com a reta (na Serra as vagas afundavam até 37 cm). Arrancada nova ainda
  não jogada pelo dono.
- **Lote 6, rivais que se ultrapassam (09/12):** medido antes de mexer: com 11 rivais na Serra
  eles atacavam ~210 vezes em 8 voltas e só 5–9 viravam ultrapassagem; quase todo ataque
  acabava a 12–30 m do outro, sem nem emparelhar. Duas causas: atrás de outro rival cada um
  supunha frear 80% do da frente, o que pedia ~22 m a mais de espaço justo na freada, onde se
  passa; e o mergulho (frear por último) era pequeno. Agora atrás de outro rival ele confia em
  frear igual (`acompanha` 1) e atacando outro rival, já na outra faixa, pede 10% a mais na
  freada (`mergulho` 0,10). A rampa do mergulho ficou no ritmo de antes (`mergulhoVel`), senão
  ficava mais brusca contra o jogador. Contra o jogador nada mudou. Duelo de dois rivais: o
  2 s/volta mais rápido passa em ~83 s na Serra (levava 150–220) e em ~53 s no Autódromo
  (55–98); o 0,6 s mais rápido às vezes passa; o 0,2 s, não. Na corrida de 11 a troca subiu
  pouco (5–7 → 8 na Serra), porque os vizinhos de grade têm só 0,2–0,3 s por volta de
  diferença: lado a lado, de ritmo quase igual, ninguém passa, como numa corrida de verdade.
  Testado e descartado: o vácuo aproveitado pelo piloto (quase nada mudou e deu um toque forte
  no jogador) e um DRS dos rivais (12–20 trocas na Serra, mas batidas e muro no Planalto: lado a
  lado nas curvas eles ainda não se ajeitam). Ninguém viu na tela.
- **Rivais com os muscle cars (07/12, noite):** com o carro novo eles quase não trocavam de
  posição (1 troca em 8 corridas na Serra). A causa era a fila: atrás de outro rival, cada um
  supunha frear a 6 m/s² contra os ~14 do da frente e ficava 30–40 m para trás, longe demais
  para atacar. Agora, atrás de outro rival, ele confia em frear a 80% do da frente
  (`acompanha`), e atacando outro rival já fora da faixa dele freia por último, 5% a mais, com
  rampa de 1 s (`mergulho`). Contra o jogador nada mudou. Os toques no jogador ficaram iguais
  em 12 sementes (0,25 → 0,28 por volta) e com 7 rivais caíram (1,33 → 1,22). O traçado de
  cada rival pode ir até 0,85 m da linha (era 0,8). Ficou no limite dos testes: a diferença
  entre os traçados (0,30) e o custo do traçado do KATO (~0,1 s por volta). As ultrapassagens
  entre rivais parecem justas na pista?
- **Lobby no PC e nomes dos rivais (07/12, noite):** o lobby não rolava em tela baixa (a página
  tinha a altura da janela e cortava o resto); agora a parte de baixo rola com o cabeçalho
  parado. Os nomes sobre os rivais ficaram menores (9 px na tela de 540 linhas, eram 14). Visto
  numa largada no Autódromo de Teste. Ficaram legíveis?
- **Tela de criar sala (07/12, noite; dono: "dar uma revisada no front"):** agora no jeito do
  lobby: pistas em cartões com o mapa, voltas em botões e o cartão "Seu carro" com o botão
  grande ao lado (duas colunas a partir do tablet). "Entrar com chave" segue o mesmo desenho.
  Visto no PC, no tablet e no celular emulado, e criando a sala sem a API (copiar e colar).
  O painel da sala, já na pista, não mudou.
- **Garagem nova (06/12, noite):** bodykit (Rua, Widebody, Time attack), capô (tomada de ar,
  respiros, carbono), adesivos (faixas de corrida, faixa no capô, faixa lateral, dois tons,
  chamas, raio, xadrez) e número na porta; 8 visuais prontos. Os rivais também ganharam kit,
  adesivo e número. Ficou bonito? Algum adesivo some contra alguma cor?
- **11 rivais (06/12):** a opção nova do lobby. Fica divertido ou vira engarrafamento na
  primeira curva? O tempo de quadro com 11 não foi medido (o painel do navegador estava em
  segundo plano); são ~7 chamadas de desenho por rival, ~30 a mais que com 7.
- **CARCARÁ curvando mais (07/12):** o dono disse que ele "anda bem de reta mas não faz
  curva nenhuma". Agora tem mais pneu (1,74 → 1,78) e o peso mais para trás (47 → 50%); para
  a volta não ficar mais rápida, perdeu torque embaixo (−15% até 2000 rpm). A máxima segue
  310 km/h, o 0–100 foi de 3,1 para 3,2 s e o raio a 100 km/h caiu 3% (45,6 → 44,2 m; a
  TORMENTA faz 42,2). A TORMENTA ganhou um pouco de asa (3,0 → 3,4) para empatar de novo.
  Curva o bastante? Ainda dá para ir além, mas aí a classe toda fica mais rápida.
- **Embreagem (07/12, `13-modos.md`):** o Espaço virou embreagem (o freio de mão ficou só no
  Shift) e o lobby ganhou o câmbio "Manual com embreagem". O tranco do clutch kick está no ponto,
  forte demais ou fraco? O motor deveria morrer quando a embreagem é solta sem gás?
- **Drift, 2ª rodada (07/12, `13-modos.md`):** direção de drift (não endireita sozinha),
  volante de 52°, acerto de drift com traseira Presa/Média/Solta no lobby e RODOU só depois de
  100°. **Tutorial de drift** no lobby (com o modo Drift): zerinho, entrar de lado e segurar a
  sequência, repetindo até acertar. Ficou natural? As lições estão no ponto (fáceis ou difíceis
  demais)? A pontuação do modo Drift nas pistas está boa?

- **Estações e tempo (08/12):** verão, outono, inverno e primavera; seco, nublado, chuva e
  neve. Neve com textura (ondas de vento, capim, lama pisada na beira), pinheiros nevados e
  bonecos de neve; chuva com garoa e pancada, poças e spray. A pista fica escorregadia de
  verdade. A neve parece neve? A chuva pesa demais na aderência? Visto em capturas e numa
  volta de teste.
- **Pneus (08/12):** macio, médio, duro, chuva e cravos, só na corrida com voltas. O pneu gasta
  e, passando de 75%, cai rápido (penhasco). O engenheiro escolhe sozinho, ou você escolhe no
  lobby. O macio dura o bastante? O penhasco aparece cedo demais? Numa volta da Serra, o médio
  gasta 5–10%. Ninguém fez uma corrida longa com parada.
- **Pit lane (08/12):** Autódromo, Serra, Planalto e Litoral. Mureta, limitador de 80 km/h,
  parar na faixa amarela troca o pneu (tecla 4 escolhe qual), e a volta de desaceleração
  termina no box antes do pódio. A entrada e a saída são fáceis de achar? A parada de ~2,6 s
  compensa? Os rivais não param.
- **Dano (09/12):** as batidas amassam a frente, a traseira ou os lados. Frente batida tira até
  35% do motor, lado batido puxa o volante, e o arrasto sobe. O box conserta (até 8 s a mais).
  HUD com o carrinho das quatro zonas. Só onde há pneus. É punição demais ou de menos? Raspar
  no muro a menos de 11 km/h não amassa; 90 km/h de bico destroem a zona.

### Decidir
- **Dano nos outros modos (09/12):** Trânsito (trocar o "bateu, acabou" por dano acumulado?),
  Drift e Arrancada. Hoje só na corrida com voltas e na sala ao vivo.
- **Carro destruído abandona?** Hoje segue com −35% de motor; `fora` (média ≥ 85%) já existe,
  mas não acaba a corrida.
- **Amassado no 3D e som (09/12):** mostrar a lataria amassada e fumaça com a frente ruim?
- **Pneus na sala ao vivo (09/12):** ligados para todos (jogador e bots). Opção na sala para
  desligar?
- **Rivais parando no box:** hoje eles nunca param, e com 3–8 voltas nem precisam. Em corridas
  longas o jogador que para perde para quem não para?
- **Os carros que faltam do plano de 06/12:** FAÍSCA e TROPEIRO (Rua), SUÇUARANA, BRASA e
  CANGACEIRO (GT) e ESTRELA (Protótipo). Cada um é uma forma nova mais a potência achada pelo
  piloto (`balanco.test.ts`). Não há som de motor rotativo.
- **Medalhas por classe ou por carro:** hoje são por carro; as asas usam as da asa média.
- **A V4 entra no menu do AutoDash?** Hoje só se chega por URL.
- **Arrancada (07/12, `13-modos.md`):** feita com o quarto de milha e um rival lado a lado, numa
  reta própria (botão "Arrancada" no lobby). O rival está no ponto? Ele usa o mesmo carro e
  reação de 0,25 a 0,45 s.
- **Chicane do Mirante:** ainda invalida a maioria das voltas do dono. Ele mandou não mexer.

## Riscos e lacunas técnicas

- **Rivais com o CARCARÁ de 07/12:** quatro limites dos testes de rivais estavam na borda e
  passaram dela com o carro novo, então foram afrouxados (com os números nos comentários):
  toques leves por volta com 7 rivais (1,11 → 1,33; limite 1,2 → 1,4), o pico do traçado
  (0,30; limite 0,3 → 0,28), quanto o traçado de cada um custa (KATO 0,10 → 0,15 s; limite
  0,1 → 0,2) e o desvio do VIDAL (0,138 → 0,151; limite 0,15 → 0,16). Toque forte, batida
  por trás e rival preso seguem em zero. Reajustar a `disputa.ts` para o carro novo
  devolveria a folga.
- **Toque no celular (06/12):** lobby e garagem cabem na tela, e a corrida tem botões
  (◀ ▶, GÁS, FREIO, pausa, câmera, resgate) e pede para girar o celular. Visto só no
  navegador emulando o celular; ninguém jogou num celular de verdade. Dá para fazer curva
  com ◀ ▶ (liga/desliga, com a mesma rampa do teclado) ou precisa de volante inclinando?
- **Celular e PC fraco de verdade:** nada foi medido. Só o navegador com a CPU desacelerada
  4×, que chega a 15–16 ms por quadro na Serra com 7 rivais.
- **Montar o Planalto** leva 6,1 s com a CPU 4× mais lenta, sem aviso de "carregando".
- **localStorage:** fantasma e telemetria somam ~330 KB por carro no Planalto. Ninguém mediu o
  total salvo.
- **Online:**
  - **Aba escondida:** o jogo quase para (o host fez 2:38 no teste).
  - **Pausa:** a corrida ao vivo não pausa.
  - ~~**Limpeza no banco**~~ (feita em 21/12, no fim deste arquivo).
  - **Upload real:** não foi medido com `getStats`.
  - **Nome do carro remoto:** continua no sprite antigo.
- **Controle (gamepad):** não foi visto no lobby, na pausa, na garagem, no Trânsito nem no
  Planalto.
- **Tela:** tema claro, 1920×1080 e lobby em telas baixas não foram vistos.
- **Câmeras:** de capô e de dentro não foram vistas com a asa alta.
- **Rua do Porto:** a "calçada" de 2 m tem a física da grama.
- **Faróis:** só o jogador tem facho de farol; os rivais não.
- **Disputa entre rivais:** há poucas trocas de posição entre eles no Porto e no Planalto.
- ~~**Rivais freando em bloco nas retas (dono, 06/12)**~~: estudado e reduzido em 21/12 (no fim
  deste arquivo).

- **Som:** a buzina e o som do "QUASE" não foram ouvidos.
- **Clima, pneus e pit (08–09/12):**
  - A sala ao vivo usa o clima do dono (protocolo 5); entre duas pessoas reais não foi visto.
  - ~~Pneus e dano dos remotos no pacote; volta de desaceleração da sala no box~~ (21/12).
  - Recordes e fantasmas são separados por tempo (seco, chuva, neve); o desgaste não entra.
  - `jogo.ts` (1556 linhas) e `render3d.ts` (1295) continuam os maiores arquivos.

**Pneus por roda e boxes largos (09/12, depois do lote 5):**
- botão EVENTO no lobby (modo Corrida): começa na 4ª de 8 voltas, todos com o pneu gasto pela
  metade, sem classificação;
- dono: "os pneus não gastam tanto para chegar na 5ª e já trocar". O gasto passou a ser por
  volta (~0,12 do médio por volta em qualquer pista, o penhasco lá pela 6ª; antes ~0,04) e
  por roda: o eixo que trabalha mais e a roda de fora da curva gastam mais, e a aderência de
  cada eixo segue as rodas dele. No HUD, as quatro rodas no carrinho, coloridas e com o que
  resta. O rival para pelo pneu se ele vai passar de 0,8 no fim (antes 0,45);
- dono: "os boxes são muito apertados, a saída fica sufocada, um bot se perdeu". Na F1 a faixa
  rápida tem até 3,5 m e os pontos de parada ficam a ~14–16 m. Aqui: o muro recua 4 m no
  trecho das garagens (a pit lane vai de ~6,4 m a ~10 m ali), garagens de 22 m, vagas a 9 m
  uma da outra, e o rival sai da vaga em diagonal curta sem esperar o carro parado da frente
  (o alvo de corrida o segurava atrás dele). No evento com 7 rivais todos pararam e voltaram,
  sem muro e sem sair da pista; a maior espera foi de 3 s (companheiro de equipe).
- **(testar)** a parada do jogador na garagem recuada, e se o gasto novo pede a estratégia certa.

## Levantamento de 11/12: o que falta adicionar

Feito desde 09/12: lotes 1 a 6, guincho dirigindo com a física dos rivais (rodas girando e
carroceria inclinando desde 11/12), sala com reviver e voltas livres, garagem 3D na sala, botões
novos no lobby (PR #47).

**Conteúdo novo**
- Os seis carros do plano: ~~FAÍSCA~~ (11/12: hatch de tração dianteira na Rua, som do 1.6
  aspirado, empatado com o RAIJIN nas três asas; forma inventada, não traçada de foto), TROPEIRO
  (Rua), SUÇUARANA, BRASA e CANGACEIRO (GT), ESTRELA (Protótipo); depois, a picape de arrancada
  (2JZ de ~1000 whp) e a lista de motores para gravar (não há som de rotativo). TROPEIRO feito
  em 11/12: sedã de tração traseira com o seis em linha aspirado. SUÇUARANA feito em 11/12: GT
  de motor central com o V8 plano, empatado com o CARCARÁ. BRASA (GT, V10 de motor dianteiro), CANGACEIRO (GT, boxer 6
  de motor traseiro) e ESTRELA (Protótipo fechado, V6 biturbo) feitos em 11/12: o plano de 06/12
  está completo, com 14 carros.
- ~~Tutorial de drift com mais níveis~~ (11/12: seis lições, com a meia-volta antes do zerinho e
  a curva longa e a sequência longa de 8.000 pontos no fim).
- ~~Pistas mais longas~~ (11/12: Circuito Internacional, 6,9 km, duas retas de quase 1 km, o
  Grampo de 16 m e a Chicane de 18 m; as pistas de antes não mudaram).
- ~~Medalhas por classe~~ (11/12: a meta da classe é a média das metas dos carros dela; nos
  Recordes, a tabela "Por classe" em cima).
- ~~Neve "fofinha"~~ (11/12: montes em pilhas de almofadas de quinas redondas e capa de neve em
  cima do muro).

**Acabamento**
- ~~Mixagem dos motores dos rivais~~ (11/12: no giro do jogador, até um semitom, o rival é
  empurrado até 70 cents para longe e baixa até 60%) ~~e eventos um pouco mais altos~~ (0,22 → 0,3).
- ~~Traseira do KITSUNE~~ (11/12: bumerangue grande em moldura fumê, tampa afinando entre os
  para-lamas); ~~capricho na garagem~~ (11/12: lobby com o carro em exposição e a ficha, garagem em
  abas); ~~o modo Trânsito no jeito do No Hesi~~ (11/12: via "Expressa", quatro faixas na mão,
  sem dano, a batida zera a rodada e grava o melhor; a "Mão dupla" de antes continua).

**Direção (11/12, o que falta na física e nas ajudas)**
- ~~Turbo com atraso~~ (11/12: pressão que sobe com atraso, o "pssh" do alívio na troca e o
  fio azul da pressão no HUD; o KITSUNE é aspirado).
- ~~Diferencial~~ (11/12: o FAÍSCA tem o aberto, que tira força da roda de dentro na curva; os
  outros seguem autoblocantes; no Parque de drift todos travam).
- ~~Controle de largada~~ (11/12: parado, freio e gás juntos seguram o giro e enchem o turbo;
  solta o freio e sai; vale no toque).
- ~~Ajudas no lobby~~ (11/12: controle de tração Forte, Leve ou Desligado e "Freio e direção";
  T troca o nível, B e K ligam e desligam, tudo gravado).
- ~~Comandos de toque~~ (11/12: botão MÃO, o freio de mão, em cima do FREIO; velocidade e marcha
  fora de baixo dos botões).
- ~~Faróis dos rivais~~ (11/12: à noite os rivais acendem o facho no chão, só de perto, e o
  brilho dos faróis de todos num Points só).
- ~~Aviso de "carregando"~~ (11/12: o "Montando a pista…" já existia; agora a montagem espera
  ele ser pintado antes de travar a página).
- Nome do carro remoto ainda no sprite antigo.

**Online**
- Teste de verdade em redes diferentes (um no 4G): quantos pares falham sem TURN.
- O caso da amiga que "não estava na mesma partida" (10/12): mitigado com o relógio de
  reserva da aba escondida, não confirmado entre duas máquinas.
- ~~Pneus e dano dos remotos no pacote; volta de desaceleração da sala no box; limpeza de
  fantasmas e vagas no banco~~ (21/12).

**Decidir**
- ~~V4 no menu do AutoDash~~ (12/12: botão "AutoDash 3D" com a marca Beta no menu do 2D).
- Reviver da sala ligado por padrão (hoje sim) ou desligado.
- ~~Dano no Drift e no Trânsito~~ (12/12: opção do lobby, desligada de início, com recorde separado).

## Feito em 12/12

**Trânsito**
- Cenário da rodovia em trechos, como no 2D (`cenario-rodovia.ts`, `marcos-rodovia.ts`): ponte, túnel,
  viaduto, posto e placas; à noite acendem janelas, postes, refletores e as luzes dos veículos.
- Polícia de 1 a 5 estrelas com radar, despiste e prisão (`policia.ts`); obras, carro quebrado e
  acidente (`bloqueios.ts`); moto, van, picape, ônibus e caminhão, que abrem vácuo.
- Com amigos: uma sala ao vivo na rodovia, até 8. O dono simula os veículos e os manda a 10 Hz
  (`online/transito-sala.ts`, protocolo 8). Vale a melhor rodada de cada um; R leva para perto do
  amigo. Sem polícia, obras nem recorde.

**Fora da pista**
- Campeonato de três copas (`campeonato.ts`), desafio do dia (`desafio-do-dia.ts`, sai da data, sem
  servidor) e conquistas (`conquistas.ts`). O jogo só conta feitos (`prova.ts`); quem soma é a
  página (`useFeitos.ts`).
- Lobby novo em abas, com a garagem 3D atrás e o CORRER sempre à vista.

**Na corrida**
- Buzina, farol, setas e alerta (H, F, `,` `.` e `;`); a ajuda passou para 0 e o fps para 9.
- Replay dos últimos 25 s e modo foto (tecla 8; `replay.ts`, `sala-de-replay.ts`).
- Rebobinar 5 s (Backspace; `rebobinar.ts`) na pista livre e na corrida solo, sem valer recorde.
- VAQUEIRO, a picape só da Arrancada.
- Quem fica entre a câmera e o carro se dissolve em pontos (`some-perto.ts`).
- Celular: volante, inclinação, tamanho dos botões, marchas, sinais, box e "Correr de novo".

**Onde mora o desenho:** `cenario.ts` só escolhe as peças. O céu está em `cenario-ceu.ts`; cada
lugar, em `cenario-serra.ts`, `cenario-litoral.ts`, `cenario-porto.ts` e `cenario-rodovia.ts`; as
peças comuns, em `cenario-pecas.ts`; luz e névoa, em `ambiente.ts`. De `render3d.ts` saíram
`fitas-da-pista.ts`, `farois3d.ts` e `placas3d.ts`.

**Revisão:** SonarQube local (só a V4) sem vulnerabilidade, ponto sensível nem código repetido. A
revisão de código achou e corrigiu metas impossíveis (combo x10 e 300 km/h nos 402 m), o erro com
o armazenamento do navegador bloqueado e o controle preso no replay e no fim da etapa.

**Falta o dono ver**
- Trânsito com amigos entre duas redes de verdade.
- Inclinar, vibrar, pinça no modo foto e compartilhar a foto num celular de verdade.
- O som: sirene, buzina e relé da seta.
- Se as metas do desafio do dia estão fáceis ou difíceis demais.

## Feito em 14/12

**Carroceria por seções** (`carroceria.ts`; dono: "o KITSUNE igual ao carro original de formato,
detalhes diferentes e marca fictícia, tipo GTA"). Até aqui cada carro era o perfil de lado
extrudado na largura. Agora o mesmo perfil vira seções ao longo do comprimento, com ombro
redondo, para-lamas que saltam sobre as rodas, arco aberto na lataria e quinas arredondadas no
bico e na traseira. O capô afunda entre os para-lamas, ou sobe no meio, como o domo do muscle car.
Cada forma liga isso com `secoes` (visual.ts); sem `secoes`, ela segue extrudada.
- Com seções: KITSUNE (350Z), CARCARÁ (Mustang) e TAIFU (Supra).
- Falta: os outros 12 carros, depois do dono aprovar estes três. Faróis e lanternas ainda são
  as peças de antes, só acompanhando a lataria nova.
- O ZÊNITE virou V10 e o BRASA, V12 (PRs #51 e #52).

## Feito em 18/12

- **#70 e #71** (na master): ZÊNITE com a malha do R15, área de escape azul e vermelha com a regra
  de limite da F1, zona de DRS, números no grid, tela do muro com o braço dobrado, Litoral com
  3,3 km (`litoral-longo`, restinga e praia) e os sons e efeitos novos (DRS, zebra, estouro na
  redução, faíscas, pedrinhas, marcas do pneu, calor do escape). Na corrida com voltas, corte e
  limite só dão penalidade; a volta não é apagada.
- **#72** (na master): o resultado congela na bandeirada, o celular em pé pausa, o seletor de dano
  só no drift, o aviso do box abaixo do resultado, opções do lobby com 44 px no celular, e as
  **bandeiras** (`bandeiras.ts`, `bandeiras3d.ts`): amarela (ultrapassar sob ela soma +3 s),
  verde, azul e a preta e branca (a primeira infração só adverte). Painéis de luz dos fiscais
  acima da tela do muro.
- **#73**: cabine própria para cada carro (`cabine3d.ts`): rua (porta-luvas, console, alavanca em H),
  GT (gaiola na cor do carro, extintor, volante de corrida) e protótipo (volante retangular com a
  tela dos instrumentos; o ZÊNITE aberto). Cada carro com as suas cores de painel, teto, faixa,
  bancos e volante, e os instrumentos em arco ou barra digital.
- **Migrações v9 e v10** rodadas no Neon pelo dono; sala ao vivo testada no preview (criar, entrar
  pelo link, pronto, bots, largada e posições iguais nos dois lados).

**Falta**
- Os rivais respeitarem a amarela e abrirem passagem na azul.
- Sala ao vivo entre duas redes de verdade (a Sonda, na página Amigos, mostra se a rede deixa).
- Pacote 2 (celular): HUD legível deitado, modo leve (retrovisor, torcida, HUD) e FPS num celular
  de verdade. Pacote 3: controles, acessibilidade, tutorial de pilotagem, progresso na conta e
  rivais que ultrapassam.
- Trocar a senha do banco (ficou numa conversa) e atualizar o `DATABASE_URL` no Netlify.

## Feito em 19/12

- **Estações ornando com o que veio depois:**
  - Litoral: a praia fica escura na chuva e coberta de neve na neve; o mar fica cinza no céu
    fechado; os guarda-sóis rareiam fora do verão e somem na chuva e na neve; a restinga e as
    moitas secam no outono e no inverno; as palmeiras ficam verdes o ano todo (antes ficavam
    laranja no outono e rosa na primavera) e ganham neve por cima.
  - A mata ao longe fica polvilhada na neve.
  - A torcida veste o clima: casaco no frio; na chuva vem menos gente e parte abre o
    guarda-chuva (só a malha da chuva tem a lona: no seco, nenhum vértice a mais).
  - A cabine na chuva e na neve: gotas ou flocos juntando no para-brisa e o limpador limpando
    de verdade (o shader sabe onde a palheta acabou de passar); na pancada ele não para.
  - O ambiente guarda o clima com que foi montado (`Ambiente.clima`), e o cenário de cada
    pista recebe o clima (`extras`).
- **Pista nova, o Circuito do Sertão** ([estudo 15](15-sertao.md)): 4,15 km de sol a pino,
  com chapadas no horizonte, terra vermelha, caatinga (cinza na seca, verde na chuva),
  mandacarus e xique-xiques, lajedos, o açude (baixo na seca, cheio na chuva, congelado na
  neve), casas de taipa com cerca e bodes, e cata-ventos. Ritmo e medalhas dos 14 carros
  gerados pelo piloto; entrou no Grande Prêmio (agora as sete pistas).
- A curva sem nome depois de outra sem nome não vira mais "Bossa (saída) (saída)".

- Depois do primeiro teste do dono (19/12):
  - o Esc deixa o jogo quieto: motor, rivais, plateia e box somem na pausa e voltam ao
    continuar (o replay segue com som; na sala ao vivo, que não pausa, o som segue);
  - as bandeiras valem também nas voltas livres com rivais (o lobby vem em "Livre", e lá elas
    não existiam): amarela, verde e azul no HUD e nos painéis do muro; ultrapassar sob amarela
    só avisa, sem penalidade (não há tempo de prova). A preta e branca segue só na corrida;
  - o Sertão ficou mais leve (cactos, caatinga e mata ao longe com menos faces: 1,14 → 0,98
    milhão de triângulos; a Serra tem 0,74). O dono ouviu o som do motor picotar lá; o giro
    do motor no piloto é igual ao das outras pistas, então a suspeita é o quadro caindo.
    **Falta o dono ouvir de novo.**

**Falta (do dono julgar):** se o Sertão é divertido e bonito, a densidade da caatinga e se ele
entra em mais alguma copa. A física das pistas antigas não mudou.

## Feito em 20/12: pacote 2 do celular

- **HUD legível deitado** (`hud-zoom.ts`): num celular deitado (~360–390 px de altura) cada
  bloco do HUD cresce a partir do seu canto, até 1,35× (letra de ~0,95 px por unidade): a volta
  e as posições do alto à esquerda, a velocidade e a marcha de baixo à direita, o letreiro, o
  semáforo e o painel da corrida do alto no meio, o pneu da direita, o vento para a esquerda. O
  mapa fica do tamanho de sempre (maior, descia por cima do pneu). No computador nada muda.
- **Gráficos: Automático / Completo / Leve** (Controles e som, e na pausa em "Câmera, ajudas,
  volume e gráficos"). O automático é leve no celular e no tablet. Leve: o retrovisor começa
  desligado, um terço da torcida, o HUD sem sombra borrada no texto, a cena em 1 pixel por pixel
  de tela (era até 1,5) e o HUD em 1,5 (era até 2). HUD e espelho mudam na hora; torcida e
  resolução, na próxima corrida.
- **FPS no canto** como opção (no celular não há a tecla 9).

**Falta:** medir num celular de verdade (o dono: ligar "FPS: No canto" e correr com Completo e
com Leve), e o dono dizer se o HUD maior ficou bom. Só foi visto no navegador emulando um celular
de 760×360.


## Feito em 20/12: pacote 3 (plano no estudo 16)

- **Rivais respeitam a amarela**: na zona de uma bandeira amarela o rival não começa ataque e
  larga o que estiver fazendo (desviar do carro parado continua). Na azul eles já cediam.
- **Sensibilidade** (Controles e som): rapidez da direção nas teclas, nas setas do toque e no
  volante e na inclinação do celular; zona morta e curva do analógico; curva dos gatilhos. O
  padrão é igual ao de antes.
- **Câmera livre**: segurando o botão direito do mouse, arrastar gira a câmera em volta do
  carro; soltou, ela volta para trás dele. Na câmera do capô e na de dentro, nada muda.
- **Força no volante (experimental)**, no menu do volante: Logitech G29, G27, G25 e Driving Force
  GT pelo WebHID (Chrome e Edge no computador). Puxa para o centro com a força das rodas da frente
  e fica leve quando a frente escorrega; tem força e "inverter". O G920/G923 e o MOZA usam outro
  protocolo e ficaram de fora.
- **Acessibilidade** (Controles e som): câmera calma (sem tremida, sem inclinar, sem abrir a
  visão com a velocidade), letras do HUD com contorno, cores para daltônico (azul e laranja no
  lugar de verde e vermelho) e legendas dos sons (posição, última volta, bandeirada, infração,
  radar, buzina com o lado, sirene, box, batida, melhor volta).
- **Escola de pilotagem** (modo novo no lobby): cinco lições (seis desde 22/12, com o vácuo) no Autódromo de Teste (frear em
  linha reta, ápice, saída, chicane sem cortar, volta limpa no tempo da medalha), de 1 a 3
  estrelas, repetem até passar. Calibradas com o piloto-robô. O vácuo ficou de fora (precisa de
  um rival de treino).
- **Progresso na conta**: com a conta do AutoHub, a cada volta ao lobby o jogo junta o progresso
  do navegador com o da conta pelo melhor de cada coisa (conquistas, troféus, escola, recordes de
  drift, trânsito e arrancada, campeonato, desafio do dia, histórico). Os fantasmas e a telemetria
  das voltas ficam só no navegador.

**Falta o dono:**
- rodar a migração v11 no Neon (`bun run migrate` na pasta api, com o `DATABASE_URL` de
  produção). Sem ela, o lobby de quem tem conta diz "Não deu para falar com a conta agora";
- testar a força no volante num G29 (feito sem volante: o sentido pode sair trocado, e aí vale o
  "inverter");
- jogar a escola e dizer se as metas estão justas (vistas só com o robô e no navegador);
- dizer se a câmera livre e a câmera calma ficaram boas.

## Feito em 21/12: rivais em bloco e sala ao vivo

- **Rivais freando em bloco:** medido com 7 rivais, 240 s, na Serra, no Planalto e no Porto, 3
  sementes cada. As causas eram duas: quem saía da linha para atacar supunha uma freada fraca
  demais e levantava o pé cedo, e atrás de outro rival a conta supunha 6 m/s² quando os carros
  freiam a 16–22. Agora supõe até 12 (`DISPUTA.freadaRival`), menos com pneu gasto ou chuva.
  - Tempo freando cedo numa reta: ~5,8% → ~3,7%. Três ou mais juntos: ~10,7 s → ~6,3 s.
  - Trocas de posição que duram, entre rivais: 21 → 28.
  - Toques no jogador por volta, na Serra: com 3 rivais 0,47 → 0,40; **com 7, 0,90 → 1,31** (o
    pior caiu de 6,5 para 4,3 m/s). `sanfona.test.ts` guarda o ganho.
  - Acidente que já existia: o rival que mergulhava para atacar levava 2 s para largar o excesso,
    entrava virando rápido demais e ia pela grama até o muro. Agora larga em 0,5 s
    (`DISPUTA.mergulhoSai`). Corridas com carro preso, muro ou resgate: 3 → 1 em 16 (sobra a
    semente 3 do Planalto).
- **Pneu e dano dos amigos (protocolo 10):** o pacote de estado foi de 52 para 60 bytes. Cada um
  vê nos outros o amassado, a fumaça, a roda torta, o pneu furado e o guincho, e a lista da sala
  mostra o composto, o pneu que resta e o dano. A física de cada um segue só no computador dele.
- **Fim da prova na sala:** o jogador já ia para a garagem; agora os bots também vão, cada um na
  sua.
- **Entrar na sala:** a API só deixava 3 convidados entrarem na vida toda da sala, e quem
  recarregava a página gastava outra vaga. Agora ela conta só quem está entrando (até 11, por 60 s)
  e quem decide se a sala está cheia é o dono dela.
- **Desafios publicados** valem por seis meses; os vencidos somem quando alguém publica outro. Sem
  migração nova.

**Falta:** o dono dizer se os rivais ficaram melhores de correr contra, sobretudo com 7; e a sala
entre duas redes de verdade (foi vista com duas abas no mesmo computador).

## Feito em 21/12: o piloto dentro do carro e a cabine do ZÊNITE

- **Piloto ao volante** (dono: "não parecer ter algum motorista é meio estranho"): `piloto3d.ts` põe
  em todo carro de malha, do jogador, dos rivais e dos amigos, um piloto sentado (capacete com
  viseira, macacão, braços no volante), os bancos e o painel. O vidro das malhas ficou
  transparente conforme o tom escolhido (`VIDROS.tapa`). Tudo vai na malha fosca do carro: nenhuma
  chamada de desenho a mais. O fantasma continua sem piloto, e no pódio e na garagem, onde ele
  está em pé, o carro fica vazio. Os amigos da sala aparecem com o traje de fábrica (o traje não
  vai pela rede).
- **Capacete claro** quando o detalhe do carro é escuro (`traje.ts`): atrás do vidro sumia.
- **Cabine do ZÊNITE:** o olho ficava 80 cm atrás do banco de verdade, entre paredes que o carro não
  tem. Agora fica no banco da malha e o que se vê em volta é a própria lataria.
- **Mãos** com dedos, em todas as cabines (eram dois blocos).
- Em aberto: os carros do trânsito (rodovia) continuam sem motorista.

## Feito em 21/12: assistir a quem ainda corre

- Depois da bandeirada (ou do guincho), com alguém ainda na pista, **F**, **Y** no controle ou o botão
  **Assistir** tiram a câmera do carro do jogador, que segue sozinho para a garagem. Vale na corrida
  contra os rivais, no campeonato e na sala ao vivo de voltas (`espectador.ts`, `Espectador.tsx`).
- **Câmeras:** atrás, a bordo, TV, helicóptero, livre (arrastar gira, roda ou pinça aproxima, réguas de
  zoom, lente e mira) e **voo livre** (W A S D, espaço e Z, Shift; no celular, botões na tela).
- **Pilotos:** ← → ou a lista da classificação. Quem recebe a bandeirada fica na tela 2,5 s e a câmera
  passa para o próximo; quando todos chegam, volta sozinha para o carro.
- **Pódio:** espera a pessoa terminar de assistir. Quem já está nele também pode assistir e voltar.
- O som é ouvido da câmera; o chão, o vento e as batidas do carro do jogador se calam.
- Visto no navegador com 3 rivais, no computador e em tamanho de celular. **Falta ver:** celular de
  verdade, controle e a sala ao vivo com gente (a lista da sala tem teste).

## Feito em 22/12: a chuva que chega no meio da corrida

- **"Vai chover"** é um tempo novo no lobby (aba Clima). A prova larga no seco com o céu nublado, e
  a chuva começa entre 25% e 50% da corrida, contando pelo carro da frente. Em 45% das provas ela
  para de novo, de 25% a 40% da prova depois. O roteiro sai da semente da corrida, e cada corrida
  tem o seu (`clima.ts`: `roteiroDaChuva`, `passoDaChuva`).
- **A pista molha aos poucos:** uns 35 s de chuva forte a encharcam, e ela leva uns 110 s para
  secar depois que a chuva para. A aderência vai da do seco à da chuva, e o pneu sente a água na
  mesma medida (`Superficie.molhado`, em `pneus.ts`). O pneu de chuva passa o de seco com a pista
  ~27% molhada. As poças só aparecem acima de 35%. A chuva fixa de antes não mudou.
- **Rádio e box:** o rádio avisa quando a chuva começa, quando a pista molha com pneu de seco (o box
  já sugere o de chuva e oferece a parada, tecla 5) e quando ela seca com o de chuva.
- **Rivais:** cada um tem o seu ponto de molhado para ir buscar o pneu de chuva e volta para o de
  seco quando seca (`pneuQueAPistaPede`, motivo "tempo" em `boxRival.ts`). Podem parar de novo
  mesmo depois de já terem parado pelo desgaste.
- **Desenho:** a chuva cai só quando chove, o asfalto escurece e ganha brilho com a pista, as poças
  aparecem com ela, e o spray e as gotas no para-brisa seguem a chuva.
- **Fora da sala ao vivo:** cada um veria a chuva chegar num instante diferente. Recorde e fantasma
  ficam à parte (`:instavel`), e vencer com a pista molhada conta para "Dança na chuva".
- Visto no navegador numa corrida de 3 voltas com 3 rivais: chuva, rádio, os três trocando para o
  de chuva e voltando para o de seco. Falta o dono julgar se a chuva chega cedo ou tarde demais e
  se o pneu de seco fica difícil demais no molhado.

## Feito em 22/12: safety car

- **Quando sai:** um rival parado na pista (a amarela dele) ou destruído há 6 s, faltando ao menos 2
  voltas, até 2 vezes por corrida. Só na corrida solo com voltas e rivais (`safetycar.ts`).
- **Na pista:** um CARCARÁ branco com barra de luzes âmbar no teto. Entra 140 m à frente do líder e
  anda a 62% do ritmo de corrida da linha (entre 24 e 42 m/s). Amarela na pista toda: os rivais não
  atacam e seguem em fila. O jogador que passa alguém, ou o próprio safety car, leva a penalidade da
  amarela. Dá para bater nele como num rival (ele não amassa).
- **Volta ao box:** com a pista limpa (o guincho levou o carro) e o líder tendo andado meia volta
  atrás dele, ele apaga as luzes e entra pela pit lane. A corrida volta (verde) quando o líder cruza
  a linha; se a entrada do box fica logo depois da linha e o líder acabou de cruzá-la, volta na hora.
- **HUD e rádio:** bandeira "SC" (e "SC↓" na relargada) no lugar da amarela; rádio quando ele sai,
  quando entra e na verde.
- Visto no navegador (Autódromo de Teste, 5 voltas, 3 rivais, um rival quebrado de propósito):
  saiu, fila a ~95 km/h, entrou no box depois de ~1 volta e a verde veio na linha. Falta o dono
  julgar o ritmo dele e quanto tempo fica na pista.
- **Revisão do dono (22/12: "os bots ultrapassaram ele, e eu ultrapassei tb"):** duas causas. A
  posição na pista que os rivais enxergavam se perdia (a projeção com dica o punha a ~180 m de
  lado), então eles não o viam à frente; agora sai do próprio caminho dele. E o rival só segurava
  atrás de quem ia na mesma faixa: agora cada um recebe o carro da frente na ordem
  (`Mente.fila`) e segura atrás dele mesmo de lado. Medido com 7 rivais: nenhum à frente do
  safety car e nenhuma troca de posição durante ele. O jogador que passa leva +3 s por
  ultrapassagem (a regra da amarela).

## Feito em 22/12: a sala ao vivo igual para todos (chuva e safety car)

Dono, 22/12: "como podemos tratar as salas ao vivo para todo mundo poder ver as coisas iguais?".

- **O dono decide, os outros seguem.** Evento novo `pista` (protocolo 11, `PistaDaSala`): a
  chuva (quanta cai e quanto a pista está molhada) e o safety car (fase, onde está, velocidade),
  4 vezes por segundo, 10 com o safety car na pista. O convidado não sorteia nada: põe na pista o
  que chegou (`porChuva`) e segue o safety car (`seguirSafetyCar`), adiantado pelo atraso da rede.
  Se o dono sai, cada um continua sozinho do ponto em que estava.
- **"Vai chover" na sala.** Volta a aparecer no Tempo da sala. A prova anda pelo carro da frente,
  contado pelas linhas cruzadas (igual em todo lugar).
- **Safety car na sala de corrida com voltas.** Um carro parado ou destruído na pista há 6 s o
  chama (bot, amigo ou o dono), a partir de 5 s depois das luzes apagarem (`SALA_LARGOU`: o grid
  parado não conta). Um amigo parado conta só até o tempo do guincho (sem reviver o carro dele
  fica ali). Os bots do dono fazem a fila; cada um vê a bandeira SC, recebe os avisos do rádio e
  leva +3 s por ultrapassagem sob ele, somados ao tempo da prova na chegada.
- **Medido:** no teste (`sala-igual.test.ts`, 80 ± 15 ms de rede) o convidado fica a até 1,5 m do
  safety car do dono e a até 1% da chuva. No navegador, com duas abas na mesma sala e 3 bots: o
  safety car saiu, a fila se formou, o rádio veio nas duas abas e a chuva bateu (pista 100%
  molhada nas duas).
- **Falta:** testar com duas pessoas de verdade (dois aparelhos, rede real). Os bots da sala não
  trocam de pneu na chuva (eles não vão ao box na sala; só ao fim da prova).

## Feito em 22/12: os bots da sala com pneu, dano e box

Os bots da sala ao vivo não tinham pneu nem dano (só os rivais da corrida solo tinham), e na sala
só iam ao box no fim da prova. Agora as regras da sala valem para eles: com "Pneus com desgaste"
cada um larga com o pneu do engenheiro (um passo mais macio ou mais duro pelo jeito dele), com
"Dano ligado" as batidas amassam, e eles param no box como os rivais do solo
(`botsDaSalaAoBox`): pneu gasto, carro amassado ou, no "Vai chover", o pneu que a pista pede
(cada um no seu ponto, `limiarDaChuva`). Medido no navegador (sala só com 3 bots, chuva
adiantada): os três foram buscar o pneu de chuva em instantes diferentes e voltaram com ele.
Um bot destruído é guinchado e sai da prova (o "reviver" da sala é só para gente).

## Feito em 22/12: safety car opcional, lição do vácuo, motorista no trânsito, macacão na sala

- **Safety car ligado ou desligado:** no lobby da corrida com voltas (salvo neste navegador,
  `autodash_v4_safety_car`) e na sala, onde o dono escolhe (`CfgSala.safety`; quem joga uma
  versão de antes chega com ele ligado, como era). Ligado é o padrão.
- **Escola, lição 5 · Use o vácuo:** na reta grande do Autódromo de Teste o jogo põe um rival de
  treino 18 m à frente. Ele tira o pé na reta (teto de 1,25× a velocidade de começo), não erra e
  não se defende (`JEITO_TREINO`). A lição pede passar antes da freada do Grampo e conta os
  segundos no vácuo (3 s dão três estrelas). Passar sem usar o vácuo não vale, e bater nele
  reprova. O robô do teste passa com os 14 carros. No jogo de verdade, saindo de trás dele a uns
  16 m, deu duas estrelas; colado na traseira, bate. A Escola agora tem seis lições.
- **Motorista nos carros do trânsito:** o vidro deles é opaco, então o motorista é a sombra da
  cabeça e dos ombros colada no vidro do lado esquerdo, no para-brisa e no vidro de trás (sedã,
  hatch, táxi, viatura, picape, van, caminhão e ônibus; a moto já tinha piloto). É a mesma malha
  instanciada: nenhuma chamada de desenho a mais. Vista de perto pelo vidro de trás, lê como uma
  pessoa; de longe quase some no vidro escuro (o dono julga).
- **Macacão dos amigos na sala:** o traje (traje.ts) vai no "ola" de quem entra, e cada um vê o
  macacão do outro no carro dele. Sem o campo (versão de antes), o de fábrica.
- **Ficou de fora: força no G920/G923/MOZA.** O G920 e o G923 de Xbox falam HID++ e o MOZA o
  PID do USB. Sem um desses para testar seria mandar relatórios às cegas, e a força errada pode
  dar tranco no volante. A do G29 (forca-volante.ts) ainda espera o teste num volante de verdade:
  primeiro ela.
- **Ficou de fora: dividir jogo.ts e render3d.ts.** Mexer na estrutura dos dois maiores arquivos
  sem pedido e sem bug que peça é risco sem ganho para quem joga. (O dono pediu logo depois:
  feito na seção abaixo.)

## Feito em 22/12: jogo.ts e render3d.ts divididos

Dono: "pode separar tudo". Sem mudar o que o jogo faz.

- **render3d.ts** (1.893 → 1.179 linhas). A `Cena3D` guarda uma instância de cada parte e repassa
  as chamadas; quem usa a cena chama tudo como antes.

  | Arquivo | O que tem |
  |---|---|
  | `particulas3d.ts` (`Particulas`) | marcas de pneu, fumaça, faíscas, brita, assoalho, vapor e escape |
  | `resgate3d.ts` (`Resgates`) | os guinchos |
  | `cenario3d.ts` | pit lane com as garagens e a equipe, poças, árvores com as sombras, pórtico com as luzes, faixas da rodovia |
  | `linha3d.ts` (`LinhaDeCorrida`) | a linha de corrida pintada |
  | `retrovisor3d.ts` (`Retrovisor`) | o espelho de cima |
  | `suspensao3d.ts`, `cores3d.ts` | constantes usadas por mais de um arquivo |

- **jogo.ts** (3.156 → 1.614 linhas). Cada método virou `export function nome(jg: JogoV4, ...)`, e a
  classe guarda um repasse de uma linha. As páginas, os testes e os próprios módulos chamam pelo
  `JogoV4` como antes. No jogo.ts ficam os campos, o construtor, o laço de física (`passos`) e o
  quadro.

  | Arquivo | O que tem |
  |---|---|
  | `jogo-bandeiras.ts` | quando as bandeiras valem, o safety car solo e o da sala, o que vai para a tela e o rádio |
  | `jogo-box.ts` | engenheiro, regras da sala, pneus dos rivais e dos bots, tempo da prova, quem vai ao box |
  | `jogo-corrida.ts` | rivais e bots, grade, largada, voltas, destruídos, fim, pódio e a aula da Escola |
  | `jogo-arrancada.ts` | a arrancada solo e a da sala, os recordes, os sons e a árvore |
  | `jogo-transito.ts` | rodovia, buzina, drift, o fim de cada prova e os recordes |
  | `jogo-espectador.ts` | assistir a quem ainda corre e a fita do replay |
  | `jogo-entrada.ts` | teclado, controle e toque |
  | `jogo-desenho.ts` | o quadro: cena, HUD, sons dos rivais e sinais |

- **Como foi conferido:** um script comparou o corpo das 99 funções movidas com o da master: é o
  mesmo texto, só com `this` trocado por `jg`. Duas diferem de propósito: `carrosNoBox`, porque
  `EQUIPE_SAI` virou constante do módulo, e `sonsDaCorrida`, porque um comentário perdido voltou
  para o `passos`. Também passaram tsc, lint, build e os testes, e cada modo foi jogado no
  navegador: corrida com safety car e pódio, sala com bots, trânsito, drift, arrancada, Escola,
  tutorial e relógio.
- Como os módulos leem os campos do jogo, vários campos deixaram de ser `private`.

## Feito em 22/12: a arrancada como carro de verdade

Dono: "melhorar a arrancada, toda a parte de ajeitar o carro, a regra de engatou a ré no
sequencial e dps aperta W para dar ré… como se fosse um carro de vdd… todas essas coisinhas".

- **Ré no sequencial (e no manual):** a ré entra reduzindo da 1ª, quase parado (abaixo de
  1,5 m/s, `RE.troca`). Aí o **W leva para trás e o S freia**, e é o jogador quem sobe para a 1ª.
  Segurar o freio não engata nada. Trocar andando (1ª↔R) não entra: o HUD pisca "PARE PARA
  ENGATAR A RÉ" (ou "A 1ª"). No automático segue como era: parado, segurar o freio engata a ré e
  o freio vira o gás para trás.
- **Passou do estágio:** com a árvore apagada não queima mais. As duas luzes do estágio apagam, o
  HUD diz "PASSOU DO ESTÁGIO · DÊ RÉ" e explica a ré do câmbio em uso. Dá para voltar e encostar
  de novo. Só quem passa 6 m da linha sem armar a árvore foi embora e queima
  (`ESTAGIO.desiste`). Com a árvore armada, sair antes da verde continua sendo queimar.
- **Atrás da reta:** dando ré para antes do começo, a distância agora fica negativa. Antes ela
  dava a volta para o fim do traçado (uns 3,4 km) e contava como ir embora.
- **O rival também encosta:** ele começa 3 m atrás, anda devagar até a linha e para no estágio.
  A árvore só arma com os dois prontos, e o HUD mostra "NO ESTÁGIO · ESPERANDO O RIVAL".
- **A árvore 3D** acende o pré-estágio (as duas lâmpadas de cima) e o estágio (as de baixo) pela
  posição de cada carro, como a árvore do HUD. Antes as quatro ficavam acesas até o carro sair.
- **Pé no freio esperando a verde:** no estágio e com a árvore armada, o automático não engata a
  ré (`semRe` do controle). Antes, segurar o freio por 0,35 s parado engatava a ré e o carro
  saía para trás. No sequencial, se a R ficou engatada no estágio, o HUD avisa: "DE RÉ · SUBA PARA
  A 1ª ANTES DA VERDE".
- **Tempos certos:** quem queima não ganha parcial. Um salto da projeção (o carro fora da faixa,
  perto da volta de retorno) também não marca. Antes o placar mostrava os 201 m e os 402 m iguais
  (8,834 s), porque os dois eram marcados no mesmo passo.
- Na lista de comandos há uma linha da ré, e a dica da arrancada diz "passou, dê ré".
- **Testes:** `re-sequencial.test.ts` e `arrancada4.test.ts`. O teste antigo "passar do fundo do
  estágio é queimar" virou "parado logo depois do fundo não queima; as luzes apagam".
- **No navegador:**
  - passou 2 m do estágio, as luzes apagaram, reduziu para R, voltou com o W e as luzes acenderam;
  - parado no estágio com o pé no freio por 5 s, a ré não engatou;
  - a prova inteira saiu limpa: reação 0,32 s, 201 m em 6,80 s, 402 m em 10,28 s.
- **Fica com o dono:** a sensação da ré no teclado e no volante, e se o rival encostando
  (uns 4 s) deixa a espera longa demais.

## Feito em 23/12: braços, burnout, widebody na malha, mecânica e sala entre redes

O dono testou a ré ("tudo ok") e pediu o resto: "sinto uma leve falta dos braços dos
personagens, kit estética vdd, isso também conta com modificações mecanicas a mais no carro, e
burnout é legal só tem que subir o nível da fumaça", e depois "salas diferentes tb". O Regera do
ZÊNITE ficou: "estou satisfeito".

- **Braços dos motoristas do trânsito:** eles eram só cabeça e ombros no vidro. Agora têm
  braço na janela, do ombro até o volante, e os dois braços descendo até o aro, vistos pelo
  para-brisa. Usa a mesma malha instanciada, sem chamada de desenho a mais. Os pilotos dos
  carros de corrida já tinham braços (piloto3d.ts), e os da cabine também (cabine3d.ts).
- **Burnout na arrancada** (arrancada.ts `BURNOUT`, carro.ts `travaLinha`):
  - antes do estágio, parado, freio e gás juntos travam a frente e soltam a traseira, que gira
    na caixa molhada (`TRAVA_LINHA.agua`). O carro fica no lugar (andou 22 cm no teste);
  - no estágio, os mesmos pedais voltam a ser o controle de largada;
  - só nos de tração traseira. No 4×4 e na tração dianteira não há eixo solto, e o HUD avisa;
  - o pneu esquenta em 2,5 s de roda girando e esfria em 45 s. A barra "PNEU" no HUD vai de
    FRIO a QUENTE;
  - quente, tira 40% do pneu frio da largada (`sabao`): de 0,1 a 0,25 s nos 402 m. Sem
    burnout, a largada é a de sempre, número por número;
  - o rival faz o dele por 1,6 s antes de encostar, sem ganhar o calor (o equilíbrio dele
    segue o mesmo).
- **A fumaça do burnout** (particulas3d.ts `BURNOUT_FUMACA`): a fumaça de pneu só saía acima de
  3 m/s, então o burnout parado não soltava nada. Agora sai uma nuvem branca que cresce no ar
  (até 3,4× o tamanho da de sempre) e fica 3,4 s, do jogador e do rival. O lote passou de 220
  para 900 partículas, ainda numa chamada só. A opacidade ficou no meio: forte demais, a nuvem
  tapava o carro inteiro na câmera de trás.
- **Widebody nos carros de malha:** antes era só lábio, saia e difusor, porque o para-lama da
  malha não abre. Agora vão alargadores na cor do carro sobre as quatro rodas, retos em cima e
  inclinados nos lados, como os de parafusar, e as rodas saem 60% do alargamento. Para o HAYATE
  caber nos 5 mil triângulos, a saia e o difusor perderam as faces que nunca aparecem.
- **Mecânica** (preparacao.ts, aba nova "Mecânica" na Garagem):
  - motor: Estágios 1 a 3, de +6% a +20% de torque;
  - câmbio: curto ou longo;
  - pneus: esportivo ou semi-slick, +3% e +6%;
  - peso: alívio ou pelado, −5% e −10%;
  - freios: esportivo ou corrida, +8% e +15%.

  A ficha mostra 0–100, 0–200 e 100–0 de fábrica e com as peças, calculados pela própria
  física. Tudo "Original" é o carro de sempre. Com peça trocada:
  - o id de física muda, e recordes, fantasma e o recorde da arrancada ficam à parte;
  - a volta não dá medalha;
  - os rivais (da corrida, da arrancada e o de treino da Escola) seguem no carro de fábrica;
  - na sala e no desafio vale o carro de fábrica.
- **Sala entre redes diferentes** ([ADR 0018](../../../adr/0018-autodash-v4-turn.md)): a API dá
  uma credencial curta do TURN do Cloudflare para a sala, e o jogo usa o TURN quando a conexão
  direta não passa. **Só liga quando o dono puser `CLOUDFLARE_TURN_KEY_ID` e
  `CLOUDFLARE_TURN_KEY_TOKEN` no Netlify.** Sem elas, fica como antes.
- **Testes:** `burnout.test.ts`, `preparacao.test.ts`, `turn-sala.test.ts` e três testes da
  rota na API.
- **No navegador:**
  - a aba Mecânica com o Estágio 3 mudou a ficha: 0–100 de 3,1 para 2,6 s, 0–200 de 9,8 para
    8,1 s;
  - o widebody no CARCARÁ mostrou os alargadores;
  - a arrancada completa saiu limpa: burnout a 100%, 82% na verde, 402 m em 9,69 s a 245 km/h,
    com o Estágio 3.
- **Fica com o dono:**
  - a quantidade de fumaça e se o alargador anguloso combina com cada carro;
  - se a vantagem do pneu quente e das peças está boa;
  - ligar o TURN e testar a sala com um amigo noutra rede (4G).

## Feito em 23/12 (tarde): bots na pit lane e carreira

O dono perdeu uma corrida para um bot parado na reta ("alguns bots bugam e ficam no meio da
corrida parados ou no meio da pit lane") e pediu: "pode começar pelos bots e dps carreira".

- **Bot travado no box** (PR #84, já na master): quem passava da vaga ficava parado na pit lane,
  e o resgate o punha parado na reta. Agora ele desiste da parada, e o resgate cancela a parada.
- **Bot no box enxerga quem está na pit lane** (`rivais.ts` `seguraNaPitLane`, `PIT_LANE_VE`):
  - freia para parar atrás de quem está na mesma faixa, em vez de passar por cima e ser empurrado
    para além da vaga;
  - esperar atrás não conta como preso, até 20 s;
  - com os 11 bots parando juntos nas 7 pistas, o box ficou igual (todos trocam, ±1 s).
- **Carreira** (`carreira.ts`, `Carreira.tsx`, cartão "Carreira" no lobby):
  - começa com R$ 25 mil e sem carro. A concessionária vende os 14 carros de corrida, de R$ 12
    mil (FAÍSCA) a R$ 210 mil (ZÊNITE);
  - a oficina vende as peças da Mecânica, carro por carro, mais caras em GT e protótipo. Peça
    comprada fica guardada. As peças da carreira são só dela, e a aba Mecânica da Garagem segue
    livre;
  - as copas são as do Campeonato, marcadas como da carreira. Cada etapa paga pela posição, o
    troféu paga a mais, e rivais difíceis e copas longas pagam mais;
  - a copa seguinte abre com pódio na anterior;
  - os rivais correm com os outros carros da mesma classe, de fábrica, no ritmo do tempo de
    referência: as peças dão vantagem de verdade;
  - fica só no aparelho (não vai para a conta).
- **No navegador:** comprar, instalar o Estágio 2 e começar a Copa Estreia; a etapa saiu com
  `faisca-1-prep20000`; o prêmio entrou pelo mesmo `aoEtapa` do jogo e o aviso apareceu.
- **Fica com o dono:** os preços e prêmios (se a carreira anda rápida ou lenta demais).
- **Depois do teste do dono** ("poderia ter mais voltas", "a primeira copa é MUITO difícil",
  "sempre que chega na 3ª volta eles vão trocar pneu, eu só não troco"):
  - as etapas das copas têm 5 voltas (antes 3), e a última do Grande Prêmio tem 8;
  - na carreira, os rivais da Copa Estreia andam 3% mais devagar que a referência, e os da Copa
    das Águas 1,5% (`FOLGA_CARREIRA`). Sem recorde do jogador a referência é o ouro, e o páreo já
    pedia o ouro na primeira copa;
  - o rival troca o pneu numa janela (dono: "entre 60 a 40% ... dependendo de quantas voltas
    faltam e também do tipo de pneu"; `BOX_RIVAL.janela`). No seco ele para com 60% a 40%
    restando, mais cedo com muita prova pela frente. O de chuva e o de cravos param com 80% a 70%
    ("abaixo de 70% se torna genuinamente perigoso"). Quem chega ao fim sem passar do que o pneu
    aguenta (25% restando no seco, 70% no de chuva) não para. Cada rival adianta ou atrasa um
    pouco, para não pararem todos juntos. O médio na corrida de 8 entra lá pela 5ª volta.
  - a física do pneu é a mesma para todos os compostos (a aderência cai devagar até 25% restando
    e depois despenca). O pneu de chuva não perde mais que os outros.


## Feito em 24/12: pacote do carro (plano no estudo 17)

- **Câmbio** (`motor.ts` `longa` e `LIMITADOR`, `carros.ts` `SEXTA_LONGA`):
  - nos carros da Rua, a 6ª ficou 16% mais longa, e a máxima de antes virou um limitador de
    velocidade. O KITSUNE chega aos 250 km/h a 6.377 de 7.400 rpm, sem tocar no corte (antes
    passava 13 s de cada reta no limitador);
  - a máxima e o 0–200 de cada carro ficaram iguais. O pior caso é o FAÍSCA, 0,3 s mais lento no
    0–200;
  - GT e protótipo ficaram como estavam. Eles já chegavam à máxima pelo arrasto, e com a 6ª 5%
    mais longa o freio-motor caía e o CARCARÁ a 100% rodava no fim da reta do Planalto;
  - a tabela de ritmo da Rua foi refeita, e as medalhas saem dela. A picape não tem limitador;
  - o rival que ataca não pede mais do que 97% do pneu na freada (`disputa.ts`
    `mergulhoQueCabe`). Nas 8 sementes do Planalto, nenhum preso, resgate ou muro (antes, a
    semente 3 já batia).
- **Híbrido:**
  - é um grupo novo da Mecânica (rua 60 kW, corrida 120 kW), vendido também na oficina da
    carreira;
  - a bateria carrega na freada e um pouco tirando o pé. O motor elétrico empurra até o
    limitador de velocidade;
  - sozinho no gás cheio da 3ª para cima, ou só na tecla 7 / botão 2 (Direção → Híbrido);
  - o HUD mostra a barra verde e "⚡ ELÉTRICO", e o som tem um zunido.
- **Temperatura do pneu** (`pneus.ts` `TEMPERATURA`):
  - cada roda esquenta com o trabalho;
  - na janela boa vale a aderência de sempre. Frio perde até 12%; fervendo (o drift longo),
    também perde;
  - larga dentro da janela, e o pneu novo do box sai frio (~15 s de curvas para esquentar);
  - o HUD mostra um anel azul ou vermelho na roda e "PNEU FRIO" ou "PNEU QUENTE";
  - vale para os rivais.
- **Combustível** (opção do lobby na corrida com voltas, desligada de início):
  - larga com o tanque da prova, com sobra, até 60 L. Cada volta gasta uns 6 L (o GT, mais);
  - a gasolina pesa 0,75 kg por litro, e o carro cheio acelera menos;
  - seco, o motor morre, e parado fora do box vem o guincho;
  - o box põe o que falta para o fim, a 6 L/s, junto com a troca;
  - o HUD mostra os litros e "BAIXO";
  - os rivais não gastam combustível. Na sala ao vivo e no desafio fica desligado.
- **Acerto fino** (Garagem → Mecânica, de graça):
  - asa, freio na frente e balanço de −3 a +3, e pressão do pneu de −2 a +2. A pressão baixa
    agarra mais e gasta mais;
  - mexer em qualquer um dá o `-prep`, sem medalha;
  - fica fora da oficina da carreira.
- **Detalhes:**
  - **motor quente** (só com o dano, como nas corridas): ~17 s batendo no limitador e ele perde
    força. O HUD avisa "MOTOR QUENTE −N%". O automático troca antes e não sofre;
  - **chama no escape** também ao tirar o pé com giro alto e no limitador;
  - **luzes de troca:** 10 LEDs em cima da marcha, que piscam em azul na hora de subir.
- **Bancada do carro, no F7** (dono: "um bgl tipo o atalho do F8 para eu poder testar tudo"):
  - abre um painel sem parar o jogo. Cada número muda o carro: 1 híbrido, 2 pneu frio, 3 pneu
    fervendo, 4 tanque na reserva, 5 tanque cheio, 6 motor quente e 0 tudo normal;
  - o painel mostra os números ao vivo;
  - com ela aberta, o 4 é dela (não chama o box). Usada, as voltas não valem recorde;
  - é só no teclado, e fica fora da sala, da carreira e do desafio.
- **Conferido no navegador:**
  - o lobby com Combustível e Híbrido;
  - a Garagem com o acerto fino;
  - na pista, a bancada, o "PNEU FRIO", as luzes de troca, o elétrico entrando sozinho na 3ª e
    o tanque no HUD.
- **Falta o dono ver:**
  - a sensação de tudo: o câmbio novo, a força do híbrido, quanto o pneu frio escorrega, o peso
    do tanque e o motor quente;
  - o zunido do elétrico e a chama;
  - o celular (lá o híbrido é só o automático).
- **Memória e CPU** (dono, 24/12: "parado no lobby tá indo quase 500 MB, jogando bateu quase 1 GB"):
  - medido no navegador:
    - o JS usa ~16 MB no lobby e 40–100 MB na corrida;
    - a cena tem ~11 MB de geometria e ~10 MB de textura;
    - os sons gravados somam até ~75 MB, com todos os motores carregados;
  - não há vazamento: em 6 recomeços e 5 idas e voltas ao lobby, a memória volta ao mesmo
    lugar. O resto do número do gerenciador é do próprio navegador com WebGL;
  - a vitrine do lobby e da Garagem desenhava o carro duas vezes por quadro, a 60 quadros e
    em até 2× a resolução, mesmo parada. Agora são 30 quadros girando sozinha (60 arrastando ou
    na entrada) e no máximo 1,5×;
  - **falta o dono ver** quanto cai no gerenciador de tarefas dele.

## Feito em 24/12 (tarde): guincho de verdade, abastecimento, DRS, largada e polimento (plano no estudo 18)

- **Guincho de verdade:**
  - um caminhão plataforma (7,6 t, diesel, 6 marchas) anda com a física do jogo;
  - ele sai do posto de cada pista (galpão com dois portões, pátio, placa SOCORRO, segundo
    caminhão) pela faixa de serviço por fora do muro e entra pelos portões de serviço;
  - encosta de ré com bipe, a prancha desce, o cabo puxa o carro e o desvira se for preciso,
    o operador põe 4 cintas e o caminhão volta ao galpão;
  - giroflex, setas, luz de freio e de ré;
  - câmera de TV de fora;
  - HUD: "GUINCHO A CAMINHO · 0:ss" → "NO GUINCHO" → "NO POSTO";
  - som de diesel, bipe, guincho e correntes;
  - no treino e na classificação o carro volta consertado ao box quando o caminhão chega ao
    posto (60 s); na corrida, é abandono aos 15 s, como antes;
  - o caminhão chega de verdade entre 16 e 26 s (mediana 20 s; 140 casos medidos).
- **Abastecimento:**
  - um 7º mecânico leva a mangueira à boca do tanque (o lado de cada carro numa tabela) e
    segura enquanto a bomba corre;
  - os litros sobem durante a parada, com barra e texto ("ABASTECENDO 11,4 → 26,2 L");
  - som de borbulhar e o clique no fim;
  - o tempo da parada é o mesmo de antes;
  - cena nova no F8.
- **DRS com física:**
  - com a asa aberta, menos arrasto (porCla 0,05: ~18% no ZÊNITE, ~7% no KITSUNE) e 30% a
    menos de pressão atrás;
  - regra no lobby: regra da F1 (o padrão), livre ou desligado. Na F1, livre no treino; na
    corrida, da 3ª volta do líder, a até 1 s do carro da frente na linha, sem amarela nem
    safety car;
  - tecla 8 / R3 (mudam em Controles); no fim da prova, o 8 volta a ser o replay;
  - os rivais abrem sozinhos. Em todas as pistas, com a asa sempre aberta, eles não batem mais
    no muro que sem ela (drs-rivais.test);
  - na sala, vale a regra da F1 (a opção do lobby é só do solo).
- **Botões:** o híbrido e o DRS na tela de Controles e no painel de teclas; no celular, ⚡ e
  DRS só quando valem.
- **Largada sem classificação** (lobby): direto no grid, na casa de Largada, com os rivais pelo
  ritmo. A carreira, o campeonato e o evento seguem com classificação.
- **Pneu:** quem tem muita asa (ClA acima de 2) esquenta o pneu um pouco menos (aquecimentoDoCarro):
  o ZÊNITE fica perto de 100 °C em vez de 104–107. O carro de rua não muda.
- **Bancada:** também no menu de pausa (o celular não tem F7), com a aderência roda por roda.
  Os números ficaram os mesmos: todos os dígitos já têm outra função no jogo.
- **Animações polidas:**
  - a equipe anda acelerando e freando (antes saía e parava num quadro);
  - braços sem pulo, o carro desce do macaco pela gravidade;
  - na troca, o mecânico leva o pneu até a roda;
  - o martelo soa na pancada;
  - a bandeira presa na mão;
  - a fumaça nasce fina e engrossa;
  - os braços do pódio sem pulo, e o papel picado nasce fora do quadro;
  - a câmera da chegada do F8 não entra mais nas garagens;
  - a chama do escape sem sorteio por quadro;
  - as rodas do safety car pelo tempo do quadro e esterçando.

**Falta o dono ver:**
- se o guincho parece real: o caminhão, o posto em cada pista, os portões no muro a cada
  ~80 m, a câmera e o som;
- se os 60 s de espera no treino e na classificação incomodam;
- a sensação do DRS e o botão;
- o som e o visual do abastecimento;
- o andar da equipe;
- o celular (⚡, DRS e a bancada na pausa).

**Ficou para depois:**
- a aba da asa não se mexe no desenho: o modelo tem a asa numa peça só;
- a câmera de trás não tem colisão com o muro;
- a capotagem é desenhada sem interpolar entre passos da física;
- o mecânico da asa ainda entra ~0,3 m na quina do carro por ~0,2 s (a troca de asa é rápida demais).

## Feito em 25/12: outro nível (plano no estudo 19)

- **Pistas novas** (sem box): Circuito do Centro (rua à noite, ~1,85 km, túnel, viaduto, neon de
  marcas inventadas), Autorama do Quarto (1,35 km, rampa de livros, debaixo da cama) e Garagem do
  Subsolo (três andares, espirais). Dentro de casa não chove nem tem morro; a faixa até o muro é
  calçada. O desafio do dia só sorteia as novas a partir de 01/01/2027.
- **Carreira:** temporadas de 12 semanas, 9 tipos de evento (copa, prova, eliminação, contra o
  relógio, duelo, arrancada, drift, resistência, noite na cidade), 11 rivais com nome e arquirrival
  com aposta de carro, 10 níveis, patrocínio com metas e adesivo no carro, engenheiro, reparo
  (fiado se faltar), caixa de mensagens e o hub novo. Save antigo migrado.
- **Estética:** 8 rodas, cor do aro e da pinça, kits avulsos (widebody, splitter, difusor), 8
  aerofólios, perolizado, cromo, flocos, teto em duas cores, 5 envelopes, neon, vidro fumê, fumaça
  colorida, ponteiras e placa. Pior caso ≤13 chamadas e ≤4962 triângulos; rival ≤7.
- **Mecânica:** turbo, suspensão, diferencial, embreagem/volante do motor, aero e nitro (tecla
  "/", botão N₂O no celular), dinamômetro na bancada e a aba Mecânica com o efeito medido de cada
  peça. Com tudo Original a volta é idêntica bit a bit.
- **Animações:** braços que seguem o volante e trocam de pegada, troca de marcha no H, na alavanca
  sequencial e na borboleta (com tranco do corpo e da câmera), macaco de alavanca e semáforo do
  box, champanhe no pódio, destroços e faíscas, pessoal saindo do grid, chama azul do nitro.
- **Otimização:** Subsolo −26% e Centro −29% de triângulos por quadro; menos lixo por quadro na
  equipe, cabine, grid e pódio.

**Falta o dono ver:**
- a cara das três pistas novas (neon, escala do quarto, se o subsolo fica escuro demais);
- a graça e o ritmo da carreira (XP e dinheiro só foram medidos em simulação);
- o shader da pintura nova (envelopes, perolizado, cromo) e as faixas, que mudaram um pouco;
- o som do turbo e do nitro, a força da garrafa recarregável;
- os braços, o tranco da troca de marcha (`TRANCO_CAMERA`) e quem troca na borboleta ou na
  alavanca (`JEITO_DE_TROCAR`, troca3d.ts);
- ~~o freio "Corrida" diz +15% mas quase não encurta~~ (texto refeito com o medido, estudo 20);
- as luzes de largada (0,6 s entre luzes; na F1 é 1 s).

**Ficou para depois:** tudo feito no estudo 20 (seção seguinte), menos parte do lixo por passo.

## Feito em 25/12 (tarde): finalizar (plano no estudo 20)

- **Lobby:** a Carreira em destaque ("Comece aqui"), os modos em "Corrida rápida" e "Aprender"
  numa fileira só no PC (3+2 e 2 no celular, sem linha sobrando), a pista num cartão grande com
  setas e as dez em miniatura com a medalha, as três pistas novas descritas, uma linha do que
  faz cada opção, a faixa "Primeira vez?" (some no X; não aparece para quem já jogou), "Com
  amigos" sem corte e um cartão da V4 no AutoDash 2D. Visto no navegador no PC e em 375 px (sem
  rolagem lateral).
- **Contra o relógio da carreira:** três voltas contra o fantasma do ouro (linha do piloto com o
  perfil esticado para fechar no alvo), a diferença no alto, o fim sozinho e o placar. Drift e
  arrancada da carreira voltam ao hub no Enter; a pausa de uma prova da carreira volta à
  carreira. "Montando a pista…" enquanto a cena monta. Todo tipo de evento da carreira tem teste
  de ponta a ponta.
- **Animações:** mão sobre mão no grampo (cabine e piloto de fora), o indicador puxando a
  borboleta, destroços e faíscas dos rivais do mesmo pool (2 chamadas na cena toda).
- **Mecânica:** o texto dos freios com o medido (de 200 a 80 km/h: Esportivo até 3,5%, Corrida
  até 5%; de 100 a 0 o pneu é o limite), a frenagem de 200 a 80 na aba, e a medida da aba em
  fatias (o clique leva 1–2 ms). O passo da física aloca 1251 → ~890 B, idêntico bit a bit.
- **Auditoria Haiku:** "grid" virou "grade" no que aparece na tela; os títulos do lobby voltaram
  a ser títulos para o leitor de tela; o foco volta ao CORRER ao fechar a faixa.

**Falta o dono ver:** o lobby novo (cores do cartão da Carreira e da faixa), se a faixa deve
sumir também ao tocar em Escola ou Carreira, se 3 voltas é o certo no contra o relógio e se o
fantasma do ouro parece natural, o mão sobre mão (e se o protótipo devia cruzar os braços como
na F1), o dedo na borboleta.

**Ficou para depois:** resolvido no estudo 21 (seção seguinte).

## Feito em 25/12 (noite): estudo 21, as sobras

- **Lixo por passo:** o jogador, os rivais, o tráfego, a polícia, a arrancada e o muro escrevem
  na própria projeção (`projetar(..., em)`): o `projetar` do passo foi de 104 B para ~1 B e o
  passo inteiro de ~890 para ~800 B, idêntico bit a bit (teste `passo-sem-lixo`).
- **Placar do contra o relógio:** mostra o R$ que a medalha pagou ("Prêmio: R$ …") e o que o
  ouro ainda paga; o que já foi recebido aparece como tal. Recomeçar a mesma prova desconta o
  que a tentativa de antes pagou (cada volta vale na carreira na hora).
- **Cena 14 do F8, "Batida de rival":** o 1º rival da prova pega o muro a 90 km/h e solta as
  lascas na cor dele; sem rivais na prova, a cena avisa. Teste: o detector do tranco vê uma
  batida só, no toque.
- **Câmera de trás:** para a 0,5 m do muro (do lado do box, o muro de lá) em vez de passar por
  ele na curva.
- **Visto e não mudado:** a batida dos rivais segue pelo tranco (vale também no replay, no online
  e no espectador, onde não há `r.impacto`); a chuva no contra o relógio não acontece: o evento
  da carreira é sempre seco.

**Falta o dono ver:** a câmera de trás encostada no muro numa curva de verdade (só o código e os
testes viram) e a cena da batida de rival.

**Ficou para depois:** a aba da asa parada no desenho, a capotagem sem interpolar, o mecânico
da asa entrando ~0,3 m na quina.

## Feito em 26/12: estudo 22, rua de verdade (plano em `22-rua-de-verdade.md`)

**Para ver tudo de uma vez:** `/autodash/v4?tour` (ou o botão "Novidades: ver tudo" no lobby):
uma barra no alto com ‹ Anterior / Próximo ›, ↻ (abrir de novo) e Sair; teclado PageUp/PageDown
ou `[` `]`; F6 no jogo esconde a barra. 12 assuntos em 14 paradas. Sair devolve as opções de
antes (carro, pista, visual, preparação); progresso de carreira e recordes feitos no tour ficam.

- **Rivais duros:** estilos limpo/duro/sujo/kamikaze; opção Educados/Duros/Sujos no lobby
  ("Estilo", padrão Duros): fecham a porta, espremem na saída, mergulham na freada, freada de
  teste rara. A direção de prova (+3 s) agora vale na corrida solo. Não batem de propósito nem
  empurram para a grama.
- **Resistência:** pastilha e disco que esquentam e gastam, motor que sofre no giro alto,
  chassi leve que amassa mais; peças novas na Mecânica (freio "Leve de corrida", Gaiola); estado
  FREIO/MOTOR/CHASSI no HUD. Medido pelo bot: freio Original fica em 100% em 8 voltas; o Leve
  cai para ~50%.
- **Circuito de Shibuya** (noite de neon, sempre um pouco molhado) e a **abertura** de 43 s na
  chuva com quatro JDM preparados (pula com qualquer tecla; "Ver a abertura" no lobby).
- **Chuva de verdade:** película d'água com reflexo e anéis, spray, gotas no para-brisa que
  sobem com a velocidade e refratam, limpador que varre, feixe dos faróis na chuva.
- **Fim de corrida:** volta de desaceleração, parque fechado, pódio com troféu e champanhe
  (garrafa chacoalha, rolha, jato em arco, espuma). F8: cenas "Chuva de verdade", "Champanhe no
  pódio" e "Fim de corrida inteiro".
- **Fundos vivos:** cada terra com vila, feira, cata-ventos, terminal, barcos, trânsito ao
  longe; no tour, uma câmera de passeio mostra.
- **Carreira-história:** 7 capítulos (do Porto a Shibuya), o rival Rafa "Rochedo" Rocha, o
  mentor Tião, a Dani da Garagem 41, cenas com retrato, objetivos com prêmio; save antigo entra
  no capítulo do nível.
- **Sorteio online:** sala aleatória, voto de classe e de classificação, carro e pista
  sorteados, oficina de 60 s com orçamento (acerto, suspensão, aero e estética de graça), bots
  aos 30 s, cada um com um carro.
- **Bot avaliador** (`avaliador-*.test.ts`, relatório em `22-briefs/avaliacao-do-bot.md`): 11
  pistas × 3 carros com voltas limpas, 4 pistas × 3 níveis com 7 rivais, todos os modos, a
  resistência. Achou e foi consertado: rivais que paravam no box com pneu que chegava ao fim;
  rivais raspando no muro em Shibuya (de ~4 para ~1,6 por corrida).
- **Consertos vistos na tela:** abertura em branco (o modo estrito do React fechava o renderer
  no mesmo canvas: agora um canvas por montagem); equipe tapando o pódio; jato quase invisível;
  vidro sem gota na largada da chuva; o tour passado muito rápido esgotava a GPU do Chrome
  (agora monta só o último item).

**Falta o dono ver/julgar:** a sensação dos rivais duros e sujos, os números do desgaste, o
texto e o ritmo da história (o cap. 7 pede nível 6), os retratos 2D, a abertura (cortes, poucas
ultrapassagens), o jato e o tom dourado, os pontos do passeio no Porto e no Litoral, o som da
rolha (sintetizado), Shibuya sempre molhada, se o rival em Shibuya ficou manso demais nas esquinas.

**Ficou para depois:** desgaste de câmbio e suspensão; pódio nas salas online e do 4º em
diante; direção de prova nas salas online; a projeção do box com distância fracionada
(`jogo-box.ts`); o F8 não abre em pista sem box (Shibuya).
