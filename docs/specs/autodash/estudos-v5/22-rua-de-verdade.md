# Estudo 22: bots de verdade, abertura em Shibuya, resistência do carro, carreira-história e lobby sorteado

Status: em andamento (plano aprovado pelo dono em 26/12).

## Decisões do dono (26/12)

- Opus 5.6 em todas as frentes.
- PR #87 mergeado; o estudo 22 sai num PR novo, branch `feat/autodash-v4-rua-de-verdade`.
- Bots podem tudo, até freada de teste (brake check), mas: "eles não podem ficar nessas de se bater na sacanagem, ou simplesmente te empurrarem pra fora da grama". Jogo duro sim; batida de propósito e jogar o outro para fora, não.
- Sorteio online: espera 30 s por gente e completa com bots.

Pedido do dono em 26/12:

> 1. Quero bots mais realistas, menos honestos, podem empurrar, ultrapassar, movimento perigosos que
>    me forcem, enfim, subir o nível da IA
> 2. Na primeira vez que entra no jogo ter uma animação muito pika dos carros correndo; som, cidade
>    pique Shibuya (inclusive tinha que ter uma track de Shibuya né?), carros bem JDM bem modificados
>    (estética, mecânica, som, tudo), neon e pá
> 3. Batidas do carro. [...] imagina se o cara sacrifica um chassi mais duradouro, motor mais pika e
>    tudo mais, porém ele tem um carro que tem 4 voltas incríveis e 4 voltas com freio 50% e tendo que
>    reduzir uns 30 km/h em todas as curvas?
> 4. [...] tem que ser Opus 5.6 pra animação e outro pros itens diversos
>
> [...] fazer o modo carreira lembrar um modo história. [...] lobby aleatório [...] sorteia carro,
> track específica e te dá um tanto de dinheiro X para modificar o básico daquele carro (acerto,
> suspensão, aero e estética pode mexer em tudo sem custo) e aí começa uma corrida a 2 com ou sem
> classificação (quem estiver na partida pode votar na hora, mesma coisa pra classe de carro)

Regras de sempre: marcas e lugares fictícios ou genéricos (a pista é "inspirada em Shibuya", sem
placa, loja ou marca real), física do "Original" intocada (peça nova é multiplicador com `id` de
física próprio), orçamento de desenho do carro, celular funcionando, um PR só, merge só com o ok do
dono.

## Frente 1: IA que joga duro (`disputa.ts`, `rivais.ts`, `carreira-rivais.ts`)

Hoje o bot é educado: ataca, emparelha com margem de 2,8–3,1 m, cede e fica com "cautela" 2 s depois
de um toque. A ideia é dar a ele o repertório de um piloto de verdade, dosado por personalidade:

- **Empurrão de vácuo e "toque de para-choque"** na reta e na freada (bump draft), sem rodar o da
  frente: força limitada, só traseira com frente.
- **Mergulho (divebomb)** na freada de quem tem agressão alta: freia mais tarde que dá e às vezes
  passa reto ou bate (o erro já existe em `ERROS`; aqui ele vira escolha tática).
- **Espremer no muro** na saída da curva: deixa só a largura de um carro (regra de "deixar espaço"
  só quem é limpo respeita).
- **Bloqueio**: uma mudança de linha para defender (regra F1), e os sujos fazem duas (zigue-zague).
- **Cruzar a linha** (cross-over): cede a entrada e volta por dentro na saída.
- **Freada de teste (brake check)**: só o mais sujo, raro, e só fora da carreira inicial.
- **Lembrar de você**: quem levou toque seu guarda rancor por várias voltas (hoje são 8 s) e na
  carreira por várias corridas.
- **Personalidades**: limpo, duro, sujo e kamikaze, com nome e jeito na carreira.
- **Opção no lobby "Rivais": educados / duros / sujos**, e a direção de prova pune o que passar do
  limite (penalidade de tempo que já existe para o safety car).

Medido como no estudo 12: toques por volta, ultrapassagens por volta e acidentes, em todas as pistas,
para não virar demolição.

## Frente 2: resistência, desgaste e batida que se sente (`dano.ts`, `carro.ts`, `preparacao.ts`, Garagem)

O exemplo do dono é realista: é o dilema de endurance (peça leve e forte, mas que não dura). Proposta:

- **Freio que gasta e esquenta**: pastilha e disco com vida e temperatura. Freio quente perde força
  (fading) e volta ao esfriar; pastilha gasta perde de vez até o box. Freio de corrida leve gasta
  rápido; o de rua dura.
- **Motor que sofre**: motor forte com vida curta perde força com as voltas e, no limite, quebra (já
  existe "motor quente/chama"); um motor "durável" aguenta a prova inteira.
- **Chassi e resistência**: a peça "peso" vira escolha de verdade: alívio de peso deixa a lataria mais
  frágil (mais dano por batida, quebra antes). Gaiola de proteção pesa e protege.
- **Câmbio e suspensão** também com vida (troca que falha, amortecedor que bate).
- **Batida que se sente**: tranco na câmera, volante que puxa, som de metal, peças que soltam, roda
  que bambeia, fumaça; e no HUD um "estado do carro" com cada sistema.
- Box conserta e troca (pastilha, por exemplo), com tempo a mais.

## Frente 3: abertura e pista de Shibuya (Opus 5.6)

- **Pista nova "inspirada em Shibuya"**: centro de Tóquio à noite, cruzamento largo de faixas,
  telões, neon, prédios estreitos, viaduto e trilhos, chão molhado refletindo.
- **Abertura cinematográfica na primeira vez** (e um botão "ver de novo" nas opções): 30–45 s de
  câmeras de filme com 3–4 carros JDM bem preparados (TAIFU, KITSUNE, RAIJIN, ONI, com widebody, aro,
  neon por baixo, adesivos), som de turbo e escape, e o logo no fim. Pula com qualquer tecla. Roda
  no motor do jogo (sem vídeo pesado).
- Os carros da abertura viram "visuais prontos" que dá para usar na garagem.

## Frente 4: carreira como modo história (Opus 5.6 no texto e nas cenas)

- Capítulos com começo, meio e fim: chegada na cidade, primeira equipe, rival principal com nome e
  cara, traição, final em Shibuya.
- Cenas curtas entre corridas (no motor do jogo, com os pilotos 3D e balões de fala).
- Rivais com história que aparecem na pista com a personalidade da frente 1.
- Objetivos de capítulo (não só ganhar: "termine na frente do Ryu", "chegue sem bater").

## Frente 5: lobby sorteado online (`online/`, Lobby)

- Botão "Sorteio" no modo online: entra numa sala aberta ou cria uma.
- Votação na hora: classe do carro (Rua, GT, Proto ou "qualquer") e com ou sem classificação.
- O jogo sorteia a pista e um carro da classe para cada um.
- Orçamento de R$ X para a mecânica básica; acerto, suspensão, aero e estética livres.
- Corrida a 2 (e mais, se tiver gente); sem ninguém em 30 s, completa com bots.

## Ordem e quem faz

| Onda | Frentes (em paralelo) | Quem |
|---|---|---|
| 1 | 3 Shibuya + abertura · 1 IA · 2 Resistência (arquivos separados) | Opus 5.6 cada |
| 2 | 4 Carreira-história (usa a pista e os rivais novos) · 5 Lobby sorteado | Opus 5.6 cada |
| 3 | Auditoria, documentação, checagem completa, preview | eu |

Eu coordeno: divido arquivos, reviso, confiro na tela, commito uma frente por commit.

**Estado (27/12):** frentes 1 a 10 feitas e vistas na tela; resumo em `ABERTO.md` ("Feito em 26/12"). PR #88.

## Pedidos do dono no mesmo dia (26/12, antes de sair por ~11 h)

> quero aquela camada fina de agua quando chove, mapas bem detalhados de fundo - não qualidade alta,
> mas com todo o conteúdo que faz um cenário e vivo e meio que cria uma história daquela terra -, quero
> que a chuva fique mais legal no pára-brisa - mais real, chuva de vdd, não aquele png, e com limpador
> de vdd -, faróis que iluminam e passam pela chuva com aquela sensação [...], possivelmente animações
> de finalização no pódio, carros entrando na pit lane e dps o vencedor estourando um champanhe [...]
> E além disso que citei, é encontrar tudo que possa "lembrar" essas situações e resolver também
>
> [...] montar dps um preview de tudo que eu preciso ver - inclusive, coloca uma opção pra eu poder
> passar ou voltar pro próximo item do preview blz, pique do f8

Autonomia total até ele voltar; qualidade e nada perdido ("até mesmo com um bot jogando o jogo e
avaliando"). Eu coordeno; implementação por Opus 5.6 (animação) e Sonnet 5.6 (brief detalhado);
pesquisa por Sonnet/Haiku (`22-briefs/pesquisa-*.md`).

- **Frente 6, chuva de verdade:** película de água na pista (reflexo das luzes, poças, anéis das
  gotas, spray), gotas no para-brisa que escorrem e refratam, limpador que varre de verdade, faróis
  com feixe atravessando a chuva.
- **Frente 7, fim de corrida:** volta de desaceleração, carros entrando na pit lane, parque fechado,
  pódio com troféu e o vencedor estourando e espirrando champanhe.
- **Frente 8, fundos vivos:** cada mapa ganha fundo com a história da terra (silhuetas em camadas,
  vida ambiente), barato.
- **Frente 9, tour do preview:** um modo tipo F8 com "próximo/voltar" passando por tudo que o dono
  precisa ver.
- **Frente 10, bot avaliador:** o bot joga cada pista e modo, mede e acusa o que quebrou.

| Onda | Frentes |
|---|---|
| 2 | 6 Chuva · 7 Fim de corrida |
| 3 | 4 Carreira-história · 5 Sorteio · 8 Fundos vivos |
| 4 | 9 Tour · 10 Bot avaliador · auditoria · checagem · preview |
