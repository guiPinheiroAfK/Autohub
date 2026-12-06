# Tráfego: desviar de carros na V4, com voltas
Status: concluído (estudo e passo 1 implementado; ver PROTOTIPO-V4.md, "Modo Trânsito")

## Propósito e veredito

O dono gosta do modo solo do AutoDash 2D: ir rápido no meio do trânsito, passar raspando
e somar "QUASE!" em combo. Ele pediu isso na V4, "com voltas e tudo mais".

**Vale o tempo, mas só a versão pequena.** O que dá a sensação do 2D cabe em uma sessão:
- carros lentos na mesma direção, em três faixas;
- pontos por ultrapassagem perto, em combo;
- 3 voltas, placar no fim e recorde salvo.

Quase tudo vem da própria V4:
- **física e piloto:** o carro do tráfego anda com `passoCarro` e segue a faixa com
  `comandar`;
- **batida:** `colisoes` da C3;
- **resgate:** a ideia de `livreAtras`.

**O que não vale agora:**
- portar o motorista do 2D (`traffic/driver.ts`, 814 linhas);
- polícia, contramão, perfis de táxi e ônibus, estágios de intensidade;
- caminhões com malha própria.

Do 2D se aproveitam **as regras e os números**, não o código (veja abaixo).

**Risco principal:** a ultrapassagem fica menos frequente que no 2D. A pista é um
circuito com curvas lentas, onde a diferença de velocidade some. Se o dono achar o modo
morno, o segundo passo (troca de faixa e pelotões) é o que mais muda isso.

## O que já temos (arquivo:linha)

### No 2D (`web-garagem/src/game/autodash/`)

| O quê | Onde | Aproveita? |
|---|---|---|
| Pontuação do "QUASE!": passou por ele (`prevD > 0 && d <= 0`), folga de lado < soma das meias-larguras + margem, mais rápido que ele +15 km/h; combo até 7, janela de 4 s, 200 × (1 + combo) | `traffic/spawner.ts:277-293` | **Sim, a regra e os números.** O código está preso ao `AutoDashEngine` (floaters, nitro, som). |
| "Nunca fechar todas as faixas": numa janela à frente, o novo carro não pode ocupar a última faixa livre | `traffic/spawner.ts:85-95`, `traffic/faixas.ts:128` (`FECHA_Z`) | **Sim, a regra.** Na V4 vira "no máximo 2 das 3 faixas ocupadas em 120 m". |
| Nascer sem batida certa: não nascer colado num mais lento, nem na frente de um mais rápido | `traffic/fisica.ts:69-78` (`velSegura`, `freioNecessario`), `:99-115` (`nasceSemRisco`) | **Sim, a fórmula (3 linhas).** Está em unidades do 2D (`u`, `KMH2UPS`): copiar em metros, sem importar. |
| Reciclar quem ficou longe e repor à frente, com as regras de nascimento | `traffic/spawner.ts:311-316`, `:153` | **Sim, a ideia central.** É ela que põe o trânsito em volta do jogador, e não espalhado pela pista. |
| Quantidade e jeito pela intensidade (12 → 30 carros, ondas, estágios CALMO… CAÓTICO) | `traffic/intensidade.ts:203-249` | **Depois** (passo 2), com números próprios. Os do 2D são para uma estrada infinita. |
| Ondas: pelotão de 2–3 lado a lado com uma faixa livre | `traffic/spawner.ts:104-125` | **Depois** (passo 2). |
| Motorista civil: reação, headway, distração, desvio de emergência, troca de faixa com seta | `traffic/driver.ts:258-477`, `traffic/fisica.ts:33-52` | **Não agora.** Trabalha em fração de pista e Z, e mistura mão dupla, viaduto, posto e racha. Na V4 o "seguir" já existe (disputa) e a troca de faixa é o passo 2. |
| Batida entre civis por conservação de momento, batido escorrega e vira obstáculo | `traffic/fisica.ts:127-208` | **Não.** A V4 já tem batida de verdade (C3). |
| Perfis (táxi para, ônibus no ponto), polícia, contramão, comboio | `traffic/perfis.ts`, `traffic/driver.ts:478-807` | **Não.** |
| Batida no solo = fim de jogo; na corrida = "RODOU!" (velocidade × 0,1) | `modes/solo.ts:35-55` | **Não.** Na V4 a física já cobra a batida; o modo só zera o combo. |
| Modos como registro (nome, resumo, `iniciar`) | `modes/registro.ts`, ADR 0015 | O formato. Na V4 o modo entra na tecla O e no lobby (frente 3). |
| Quantos carros o 2D põe numa corrida por voltas: 5 a 10 | `race/niveis.ts:9-12` | Referência para a densidade. |

ADR 0008 (`docs/adr/0008-autodash-strategy-para-trafego.md`) registra uma regra que vale
aqui: "atravessar carros quebra a sensação". Na V4 a caixa da C3 já impede atravessar.

### Na V4 (`web-garagem/src/game/autodash/v4/`)

| O quê | Onde | Uso no tráfego |
|---|---|---|
| Física do carro a 240 Hz | `carro.ts:12`, `passoCarro` | O carro do tráfego é um `Carro` comum: bate, roda e escorrega como os rivais. |
| Forma para a batida (`largura`, `comprimento`, `massa`, `inercia`) | `carro.ts:14-49` (decisão C2) | A caixa do tráfego. Caminhão depois é só outro `CarroDef`. |
| Linha do centro da pista | `linha.ts:14` (`centro`) | O trajeto das faixas: centro com deslocamento de −3,5, 0 ou +3,5 m. |
| Perfil de velocidade num trajeto | `linha.ts:124` (`perfil`) | Velocidade segura de curva do tráfego, com teto de cruzeiro. |
| Piloto que segue trajeto e alvo | `piloto.ts:43-79` (`comandar`) | Dirige o tráfego. O deslocamento de faixa usa o mesmo truque da disputa: a "vista" desloca a projeção (`disputa.ts:567-570`). |
| Seguir quem vai na frente: `√(vF² + 2·6·folga)` | `disputa.ts:551-562` | A regra do tráfego para não bater por trás. É curta: copiar a conta, não a `Mente` inteira. |
| Resgate seguro (`livreAtras`) | `disputa.ts:584-593`, `rivais.ts:127-133` | Tráfego preso: reciclar se estiver fora da vista, resgatar como o rival se estiver à vista. |
| Batida carro × carro com caixa, impulso e evento | `rivais.ts:201-272` (`contato`, `colisoes`), `CONTATO` em `:60-69` | Igual: entra na mesma lista de `colisoes`. O tipo (raspão, toque, batida) decide se zera o combo. |
| O laço de colisão do jogo (impacto, faísca, `tocou`) | `jogo.ts:458-480` | O tráfego entra na lista. Hoje é `[jogador, ...rivais]`; passa a ser `[jogador, ...rivais, ...tráfego]`. |
| Sorteio com semente, sem `Math.random` | `disputa.ts:143` (`hashSemente`) | Tráfego determinístico: a mesma semente dá a mesma corrida (testes). |
| Muro, piso, chão | `bordas.ts` (`segurarNoMuro`), `mundo.ts:180-193` | Igual ao rival (`rivais.ts:120-126`). |
| Tecla O: contra o relógio → rivais tranquilos → páreo → difíceis | `jogo.ts:199-205`, `ritmo.ts:88-89` | O modo novo entra no fim desse ciclo. |
| Recordes e chaves salvas | `salvos.ts` (novo, sem commit, da sessão do lobby) | Chave nova para o recorde do modo. |
| Desenho do rival: 8 chamadas cada | `render3d.ts:680-705`, `__tests__/visual.test.ts:92` | **Não serve para o tráfego.** 10 carros × 8 = 80 chamadas. |
| `InstancedMesh` já usado nas árvores e nas rodas | `render3d.ts:485-486`, `modelo.ts:11` | O tráfego inteiro em 2 a 3 chamadas. |
| Névoa da Serra: 260 → 1300 m | `cenario.ts:55` | Onde o carro pode surgir sem aparecer do nada. |

## Estudo

### Por que o circuito muda o modo

No 2D a estrada é infinita e de mão única. O trânsito nasce à frente, fica para trás e é
reciclado (`spawner.ts:311-316`). Na V4 a Serra é um circuito de 3,49 km e 12 m de
largura. Há dois jeitos de pôr carros nele:

| | A. N carros espalhados pela volta, sem reciclar | **B. Reciclar em volta do jogador (como o 2D)** |
|---|---|---|
| Ultrapassagens em 3 voltas (estimativa) | Com tráfego a ~60% do jogador, cada carro é passado ~1,2 vez. 20 carros dão ~24 passagens, uma a cada ~8 s. | 10 carros numa janela de −200 a +700 m dão um carro a cada ~90 m. Com 50 km/h de diferença, uma passagem a cada ~6 s nas retas. |
| Custo de física | 20 a 40 carros a 240 Hz | 10 a 12 carros |
| Surgir do nada | nunca | Possível na reta longa. Mitigação: nascer a ≥ 700 m, onde a névoa da Serra já cobre ~42%. Um carro de 2 m a 700 m ocupa poucos pixels. |
| Parece o 2D | não: o trânsito "acaba" | sim |

**Escolha: B.** É a ideia central do 2D e a mais barata. O carro que fica mais de 200 m
para trás é reposto entre 700 e 900 m à frente. A posição sai do sorteio com semente e
respeita três regras: não nascer em cima de outro, não nascer em batida certa e não fechar
as três faixas.

### Faixas

A pista tem 12 m, sem faixas pintadas. O carro tem ~1,9 m.
- **Três faixas:** centros em −3,5, 0 e +3,5 m da linha do centro.
- **Limite do rival:** `lim = meia − meia-largura − borda` = 6 − 0,95 − 0,8 = 4,25 m
  (`disputa.ts:494`). As faixas de fora cabem.
- **Lado a lado:** dois carros em faixas vizinhas deixam 1,6 m entre si, e o jogador não
  passa nesse vão. Por isso a regra do 2D vira "**em 120 m, no máximo 2 das 3 faixas
  ocupadas**". 120 m são ~2 s do jogador.
- **Faixa livre:** fica com pelo menos 5 m. Dá para costurar.

As faixas seguem o centro, não a linha de corrida. A linha do jogador cruza as faixas, e
é daí que vem o desvio.

### Velocidade do tráfego

- **Cruzeiro:** sorteado entre 70 e 110 km/h. No 2D o carro anda a 85–125 e o jogador a
  200 ou mais (`traffic/types.ts:32`).
- **Na curva:** o alvo é `min(cruzeiro, perfil da faixa a 70%)`. O tráfego freia nas
  curvas sem sair da pista.
- **Seguir:** atrás de alguém na mesma faixa, jogador incluído, vale o teto da disputa,
  `√(vF² + 2·6·folga)`.
- **Curvas lentas:** a Chicane do Mirante sai a 76–85 km/h para o piloto, e ali o jogador
  quase iguala o tráfego. Nesses trechos não há "QUASE!", porque falta a diferença mínima
  de 15 km/h. Os pontos vêm das retas e das curvas médias. Isso é do circuito, não um
  defeito.

### Pontuação (a regra do 2D, em metros)

- **Quando conta:** no passo em que o jogador passa o carro, com a distância ao longo da
  pista mudando de sinal. A folga entre as laterais precisa ficar abaixo de 1,0 m, e o
  jogador precisa estar 15 km/h ou mais acima dele. Então vale "QUASE!".
- **Pontos:** 200 × (1 + combo), com combo até 7.
- **Janela do combo:** 5 s, contra 4 s no 2D, porque a passagem é mais espaçada. Calibrar
  medindo.
- **O que zera o combo:** toque ou batida em carro (`CONTATO.raspao` = 2 m/s), muro e
  grama. O raspão abaixo de 2 m/s não zera: é o "passou raspando" que o modo quer.
- **Sem fim de jogo na batida.** A física já cobra: o carro perde velocidade e às vezes
  roda.
- **Placar:**
  - durante a prova: pontos, combo e volta n/3;
  - no fim: pontos, número de "QUASE!", maior combo, batidas, tempo total e recorde.
- **Recorde:** os pontos, por pista e carro, numa chave nova
  `autodash_v4_trafego:f<FISICA>:<pista>:<carro>`.
- **Fora deste modo:** fantasma e medalhas. Medem outra coisa.

### Desenho dentro de 150 chamadas

- **Hoje na Serra:** 127 chamadas em média, pico 163, com 3 rivais (B1, CPU 1×). O pico
  inclui o quadro do retrovisor. No modo trânsito não há rivais, o que tira 24 chamadas.
  Isso dá ~103 de base (estimativa; a sombra B3 e o Porto podem ter mexido nisso, então
  medir de novo antes).
- **O tráfego:**
  - uma `InstancedMesh` para o corpo (caixa baixa mais cabine numa geometria, cor por
    instância);
  - uma para as rodas (4 por carro);
  - opcional, uma para a mancha de sombra.
- **Total:** +2 a +3 chamadas, não importa quantos carros. O retrovisor desenha de novo,
  mais 2 a 3. Fica perto de 110 de média, bem dentro de 150.
- **Assentar no relevo:** o `assentar` do rival (`render3d.ts:692-705`) põe um `Group`.
  Para a instância é preciso a mesma conta escrita numa `Matrix4`. É uma função pequena
  ao lado dele.

### Custo de física (estimativa)

- **Medido:** 3 rivais com disputa custam ~0,10 ms por quadro (C3, `C2-medidas.json`).
- **Estimado:**
  - o carro do tráfego, sem a `Mente`, deve custar ≤ 0,03 ms;
  - 10 carros, ~0,3 ms com a CPU 1× e ~1,2 ms com a CPU 4×.
- **Pares de colisão:** 11 carros dão 55 pares. O `contato` sai cedo pela distância
  (`rivais.ts:203-205`).

Estimativa, a medir na implementação. Se passar do orçamento, o carro a mais de 300 m
pode andar "de trilho": só avança `s` na faixa, sem pneu.

## O que é ruim, caro ou desnecessário

- **Tráfego num autódromo é estranho.** Na Serra, que é "estrada de serra", passa. No
  Autódromo, menos. A Rua do Porto (D3) seria a pista natural, mas ainda está sendo feita.
  O primeiro passo vale para Serra e Autódromo, e o Porto entra quando estiver commitado.
- **Faixas sem pintura.** O jogador lê as faixas pelos carros, não pelo asfalto. Pintar
  faixa é do `pista.ts`/`render3d.ts`, de outras sessões. Fica para depois, se o dono
  pedir.
- **Carro surgindo ao longe na reta.** A névoa esconde parte. Na Serra o risco é baixo,
  porque há muita curva e morro. No Autódromo, a reta é longa.
- **Faixa fixa no primeiro passo.** O 2D é vivo porque o civil troca de faixa com seta
  (`driver.ts`). Sem isso, o primeiro passo é um slalom de carros parados na faixa. É
  jogável, mas menos vivo. A troca de faixa é o passo 2.
- **Passagens mais raras que no 2D** (estimativa de uma a cada 5–8 s, contra 1–2 s no
  trânsito pesado do 2D). Mais carros custam física. Os pelotões (passo 2) concentram a
  passagem sem custar mais.
- **Desnecessário agora:**
  - tráfego junto com rivais: a disputa não sabe o que é tráfego e ia atacar carro de rua;
  - tráfego online: o determinismo por semente deixa sincronizar depois, mas sem pressa;
  - nitro, escudo, polícia, perfis, buzina, seta;
  - caminhões e ônibus: outro modelo e outro `CarroDef`, no passo 3.
- **Uma decisão do dono, sem travar nada:** o placar principal pode ser **pontos** (como
  o 2D) ou **tempo das 3 voltas**. Recomendo pontos, com o tempo no placar.

## Fronteiras com as outras frentes

| Frente / sessão | Encosta onde | Como fica |
|---|---|---|
| D1 Lobby (trabalhando agora) | `jogo.ts`, `salvos.ts`, linha MODO do lobby, tecla O | **A implementação espera o commit da D1.** O modo entra como mais um botão na linha MODO e como o último estado do ciclo da tecla O. A chave do recorde vai em `salvos.ts`. |
| D3 Rua do Porto (trabalhando) | `pista.ts`, `cenario.ts`, `render3d.ts` | O tráfego só lê `Pista` (`meia`, `comprimento`, `x`/`y`). Em `render3d.ts` entram dois métodos pequenos (`montarTrafego`, `desenharTrafego`), e o modelo instanciado fica num arquivo novo. Porto com tráfego depois do commit dela. |
| Pistas longas (trabalhando) | `pista.ts` | Nada de específico: o tráfego usa `p.comprimento` e `p.n`. |
| 08 NPCs / C2 disputa | `disputa.ts`, `rivais.ts` | Só leitura: `difS`, `livreAtras`, `hashSemente` e a conta do teto. Rivais e tráfego juntos ficam fora. |
| 09 batida / C3 | `rivais.ts` (`colisoes`, `CONTATO`) | O tráfego entra na mesma lista. Nenhum número da batida muda. |
| 04 otimização | orçamento de 150 | +2 a 3 chamadas por desenho. Medir com `anexos/04-medir.mjs`, CPU 1× e 4×. |
| 05 sombra | mancha sob o carro | Opcional: uma instância de mancha para todo o tráfego (+1). |
| 06 online | determinismo | Tráfego por semente. Online fica fora. |
| 03 lobby | "recorde separado para com rivais" (pendente do dono) | O modo trânsito tem recorde próprio, que é outra medida (pontos). |

## Recomendação (em ordem, menor passo útil primeiro)

1. **Modo Trânsito mínimo (1 sessão; parar e o dono joga).**
   - **`trafego.ts` novo, puro, sem Three:**
     - 10 carros em 3 faixas do centro (`centro` com deslocamento pela "vista"), com
       `comandar` e `passoCarro`;
     - cruzeiro de 70–110 km/h, limitado pelo perfil da faixa a 70%;
     - seguir com o teto da disputa;
     - reciclar atrás de 200 m para 700–900 m à frente, com as três regras de nascimento
       (sem sobrepor, `nasceSemRisco` em metros, no máximo 2 faixas em 120 m);
     - preso à vista: resgate com `livreAtras`;
     - semente por corrida.
   - **Pontos:** "QUASE!" em combo e o que o zera (regra acima), em funções puras.
   - **`jogo.ts`:**
     - o modo como último estado da tecla O e um botão no lobby;
     - o tráfego na lista de `colisoes`;
     - 3 voltas e depois o placar;
     - recorde em `salvos.ts`.
   - **Desenho:** modelo instanciado num arquivo novo (`trafego3d.ts`) e os dois métodos
     no `render3d.ts`. HUD com pontos, combo, volta n/3 e o "QUASE! +400 x2".
   - **Testes (`__tests__/trafego.test.ts`):**
     - 3 voltas na Serra com um piloto-jogador da disputa entre o tráfego: ninguém preso
       e penetração máxima < 0,1 m;
     - nunca 3 faixas ocupadas em 120 m;
     - nascimento sem batida certa;
     - "QUASE!" conta só perto e mais rápido;
     - o toque zera o combo e o raspão não;
     - determinismo.
2. **Tráfego vivo (1 sessão, se o dono pedir mais):**
   - troca de faixa com seta (pisca) a 0,45 faixa/s, só com vaga (`cabeNaFaixa` do 2D, em
     metros);
   - pelotões de 2 lado a lado com uma faixa livre;
   - densidade que sobe com os pontos (a ideia de `intensidade.ts`, com números próprios).
3. **Caminhão e Porto (1 sessão):**
   - `CarroDef` longo e pesado e um segundo modelo instanciado;
   - o modo na Rua do Porto, depois da D3;
   - faixa pintada, se o dono quiser.

**Total: 1 sessão para o que o dono pediu, 3 para o modo completo.** Pare depois do
passo 1: só o dono diz se diverte.

## Prompt para a sessão de implementação

```
Repo C:\Users\guiva\Downloads\Autohub, branch feat/autodash-v3-mundo-e-modos, em
web-garagem/src/game/autodash/v4/. Leia docs/specs/autodash/estudos-v5/10-trafego.md
(este estudo), README.md e CONSOLIDACAO.md da pasta. Antes de começar, confira que a
sessão do lobby (D1) commitou jogo.ts/salvos.ts; se não, pare e pergunte.

Faça o passo 1 da Recomendação: modo "Trânsito" (3 voltas, tráfego na mesma direção em
3 faixas, mais lento, pontos por "QUASE!" em combo, placar e recorde salvo).
- trafego.ts puro (sem Three): Carro + passoCarro + comandar no centro deslocado;
  seguir com √(vF²+2·6·folga); reciclar atrás de 200 m para 700–900 m à frente sem
  sobrepor, sem batida certa e com no máximo 2 de 3 faixas ocupadas em 120 m; semente.
- Batida: o tráfego entra na lista de colisoes de jogo.ts (rivais.ts não muda).
- Desenho: InstancedMesh (corpo com cor por instância + rodas) num arquivo novo;
  render3d.ts só ganha montarTrafego/desenharTrafego.
- Modo: último estado da tecla O e botão na linha MODO do lobby; sem rivais, fantasma
  ou medalhas no modo; recorde (pontos) por pista e carro numa chave nova em salvos.ts.
- Regras: npm só, custo zero, dependência nova pede ADR; não editar engine.ts nem legacy/.

Feito quando:
- o modo roda 3 voltas na Serra com tráfego, sem carro preso nem atravessando outro
  (teste com piloto-jogador da disputa; penetração < 0,1 m);
- fica dentro de 150 chamadas, com o quadro medido (anexos/04-*), CPU 1× e 4×;
- npm run build, npm run lint (sem erro novo) e npx vitest run src/game/autodash/v4
  passam em web-garagem.
Commits por mudança verificável, "tipo: descrição" em português, com Co-Authored-By.
git add só dos seus arquivos; sem push. Dev server em 5174 (não suba outro; não toque
na 4174). No fim, "Em aberto" com o que não foi verificado; diversão é do dono.
```

## Registro

- 05/12/2026 · Estudo escrito: leitura do tráfego do 2D (`traffic/`, `modes/solo.ts`,
  ADRs 0008 e 0015) e da V4 (`rivais.ts`, `disputa.ts`, `piloto.ts`, `linha.ts`,
  `jogo.ts`, `render3d.ts`, notas B1 e C2/C3). Nada medido no navegador neste estudo; o
  custo de física e as chamadas são estimativas a partir das medidas da B1 e da C3.
- 05/12/2026 · Passo 1 implementado: `trafego.ts`, `trafego3d.ts`, `hud-transito.ts`, o modo no
  lobby e na tecla O. Medido no navegador com `anexos/10-medir.mjs`: Serra, Trânsito 88 chamadas
  em média (pico 128) contra 85 (124) sem nada; a estimativa de ~110 era para cima.
  Diferenças do plano: trava de pista cheia (quem chega atrás de dois lado a lado segura), que
  o estudo não previa e os testes pediram.
