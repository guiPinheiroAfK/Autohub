# Outro nível: carreira, pistas de cidade e de quarto, peças e animações

Status: concluído em 25/12 (o que ficou em aberto está em `ABERTO.md`, "Feito em 25/12").

Pedido do dono em 24/12:

> "vamos polir TUDO, quero que você suba o nível do carreira (suba mesmo, outro nível), quero tracks
> mais diversas, tipo cidade ou quartos, nível NFS, quero mais modificações estéticas, mecânicas,
> tudo, quero outro nível, e quero todas as animações mais polidas e mais fiéis a vida real, TUDO,
> monta um plano de tudo; levanta tudo e bota o 5.6 pra fazer"

"Nível NFS" é a régua de capricho (cidade à noite, reflexo, neon, garagem cheia de peça), não cópia:
nomes, pistas, marcas e desenho seguem próprios do AutoDash.

## Como vai ser feito

- **Quem faz:** cada frente é de um subagente **Opus 5.6**. Eu (coordenador) divido os arquivos,
  ligo as frentes entre si, reviso, confiro na tela e commito. No fim, um **Haiku 5.5** faz a
  auditoria de conformidade e eu corrijo o que ele achar.
- **Branch e PR:** `feat/autodash-v4-outro-nivel`, saindo da master com o PR #86. Um PR só, com um
  commit por frente.
- **Arquivos:** cada frente só mexe nos seus (lista em cada uma). Arquivo de duas frentes roda uma
  depois da outra. Regras comuns: `19-briefs/00-regras-comuns.md`.
- **Física:** o "Original" de cada carro continua número por número. Peça nova é multiplicador por
  cima, com `id` de física próprio (recordes separados), como em `preparacao.ts`.
- **Desempenho:** carro do jogador ≤15 chamadas e ≤5000 triângulos, rival ≤7. Pista nova no mesmo
  orçamento das atuais (medido no fim, frente 7).
- **Antes do push:** tsc, lint, build, vitest nas duas metades, bun test na api.
- **Merge:** só com o ok do dono.

## Ondas

| Onda | Frentes (em paralelo) | Por quê |
|---|---|---|
| 1 | 1 Pistas · 3 Estética · 4 Mecânica (lógica) · 5 Animações | arquivos separados |
| 2 | 2 Carreira · 4b Mecânica (aba da Garagem) | a carreira usa as pistas e as peças novas; a aba entra depois da Estética mexer na Garagem |
| 3 | 6 Ligação online e lobby · 7 Otimização | depois de tudo existir |
| 4 | 8 Auditoria (Haiku) · documentação · checagem completa · preview | fecha |

## Frentes

### 1. Pistas novas: cidade, quarto e subsolo (Opus 5.6)

Três pistas, cada uma com o seu ambiente (`NomeAmbiente`) e cenário próprio:

- **Centro (`centro`, ambiente `cidade`)**: circuito de rua à noite. Muro de concreto colado na pista
  (grama ~1 m), curvas de 90° em esquina, uma chicane de rotatória, um túnel curto, uma reta de
  avenida. Prédios de vários tamanhos com janelas acesas (textura gerada, uma só, instanciada),
  postes com luz, letreiros de neon de marcas inventadas, faixa de pedestre, bueiro, placa de rua,
  ponte/viaduto sobre um trecho. Asfalto que reflete as luzes com chuva (o `reflexo.ts` atual).
  Sem pit lane (box na rua: a parada é num "box de rua" improvisado, ou corrida sem parada).
- **Quarto (`quarto`, ambiente `quarto`)**: o carro é um brinquedo correndo num quarto gigante. Pista
  de autorama de plástico (com emendas) sobre tapete e piso de taco, passando por baixo da cama,
  subindo uma rampa de livros, contornando a perna da escrivaninha e passando por uma lombada de régua (looping não dá: a física é 2D
  com relevo). Tudo em escala: móveis de dezenas de metros, abajur como
  "sol", janela com a noite lá fora, blocos de montar, lápis, um tênis, uma caixa de jogo inventada.
  O muro é a borda do autorama. Som com eco de quarto (menos vento, mais reverberação).
- **Subsolo (`subsolo`, ambiente `subsolo`)**: estacionamento de prédio em três andares, com rampas
  em espiral (o relevo do `pista.ts`), pilares, faixas pintadas, luz fria de tubo, carros parados nas
  vagas (tráfego parado, `trafego3d` reaproveitado), sinalização de saída. Pista estreita e técnica.

Para cada uma: `PistaDef` em `pista.ts`, cenário em `cenario-cidade.ts`, `cenario-quarto.ts`,
`cenario-subsolo.ts`, ambiente registrado em `cenario.ts`, medalhas e ritmo gerados pelo piloto
(como as outras), posto do guincho em lugar válido, linha de largada, os rivais dando volta sem bater.

**Arquivos:** `pista.ts` (só a adição), os três `cenario-*.ts` novos, `cenario.ts` (só o registro),
`ambiente.ts`/`hora.ts` se o ambiente pedir, `medalhas.ts`/`ritmo.ts` (os números das novas),
testes novos. **Testes:** a volta fecha, todo carro dá 3 voltas com o piloto sem bater nem ficar preso,
o posto do guincho fica fora da pista, orçamento de desenho do cenário medido.

### 2. Carreira de outro nível (Opus 5.6, onda 2)

Hoje: dinheiro, concessionária, peças, três copas em ordem. O que entra:

- **Temporadas e calendário:** a carreira vira anos de temporada. Cada temporada tem um calendário de
  eventos (copas, provas avulsas, convites) com data; alguns só aparecem se você tiver reputação.
- **Tipos de evento** (todos com o motor que já existe): copa por pontos, prova única, **eliminação**
  (o último sai a cada volta), **contra o relógio** (volta rápida com fantasma), **duelo** 1×1 com um
  rival nomeado, **arrancada** (modo que já existe), **drift** (pontuação do drift.ts), **resistência**
  (prova longa com parada obrigatória, pneu e gasolina valendo), **noite na cidade** (Centro, valendo).
- **Rivais com nome e cara:** uma lista de pilotos inventados com personalidade (agressivo, limpo,
  freia tarde), carro, cor e frase. Um deles vira seu **arquirrival** (o que mais te ganhou): duelos,
  mensagens provocando, aposta de carro (pink slip) no fim da temporada, opcional.
- **Reputação e níveis:** XP por posição, ultrapassagem limpa, volta rápida, sem batida. O nível abre
  eventos, peças e carros (concessionária com estoque que muda).
- **Patrocínio:** contratos com metas ("termine no top 5 três vezes", "sem batida", "uma vitória na
  chuva") que pagam por meta e mudam a pintura (adesivo do patrocinador inventado no carro).
- **Equipe e oficina:** pagar um engenheiro melhor (parada mais rápida, acerto sugerido), reparo de
  dano custa dinheiro entre provas.
- **Caixa de mensagens:** o empresário, o patrocinador e o arquirrival mandam mensagem entre provas.
- **Tela da carreira nova:** hub com o calendário, a próxima prova, dinheiro, nível, patrocínio, a
  garagem dos seus carros, a caixa de mensagens e a tabela da temporada. Fim de temporada com
  retrospectiva (pódios, dinheiro ganho, melhor volta).
- **Dificuldade:** a curva de dificuldade sobe com a temporada; a Copa Estreia continua acessível
  (dono, 23/12: "a primeira copa é MUITO difícil").
- O save antigo (`autodash_v4_carreira`) é migrado, sem perder dinheiro, carros e peças.

**Arquivos:** `carreira.ts`, `campeonato.ts` (copas novas), novos `carreira-*.ts` (temporada, eventos,
rivais, patrocínio, mensagens), `pages/autodash-v4/Carreira.tsx` e novos componentes em
`pages/autodash-v4/carreira/`, o ponto de ligação em `jogo.ts`/`prova.ts` para os tipos de evento.
**Testes:** migração do save, economia (não dá para ficar rico em 3 provas nem travar sem dinheiro),
cada tipo de evento termina e paga, o arquirrival é escolhido certo.

### 3. Estética de outro nível (Opus 5.6)

O que entra no `VisualCarro` (cada um com o padrão "de fábrica" igual ao de hoje):

- **Rodas:** 8 desenhos de aro (raios, multirraio, disco, pinça à mostra) e a cor do aro, a cor da
  pinça do freio, o tamanho do aro (só desenho).
- **Kits de carroceria:** para-choque, saias, alargador (widebody), aerofólio (4 tipos), splitter,
  difusor, capô com tomada, entrada no teto. Tudo achado na geometria do carro (como `estetica3d.ts`).
- **Pintura:** perolizado, cromado, fosco, metálico com flocos, duas cores (teto/corpo), e envelopamento
  com padrões gerados (listras, camuflagem, chamas, fibra, "rasgo") em textura única por carro.
- **Neon embaixo do carro** (luz no chão, cor escolhida) e **vidro fumê** em níveis.
- **Fumaça do pneu colorida** no burnout e no drift.
- **Ponteira de escape** (1, 2, 4 saídas), **placa** com texto escolhido.
- A prévia da Garagem gira, aproxima e acende o neon. A aba Estética ganha as linhas novas.

**Arquivos:** `visual.ts`, `estetica3d.ts`, novos `rodas3d.ts`, `kit3d.ts`, `envelope.ts`, `neon3d.ts`,
`modelo.ts` (só onde monta as peças), `particulas3d.ts` (só a cor da fumaça), `pages/autodash-v4/Garagem.tsx`
e `PreviaCarro.tsx`. **Testes:** o padrão é igual ao de hoje, cada combinação cabe no orçamento de
desenho e de triângulos, o save antigo continua lendo.

### 4. Mecânica de outro nível (Opus 5.6; a aba da Garagem na onda 2)

Grupos novos em `preparacao.ts`, cada um com 3-4 níveis e preço na carreira:

- **Turbo/compressor:** mais torque no alto e um atraso (lag) no turbo, com o som do turbo e da válvula
  de alívio (blow-off) no `som.ts`.
- **Suspensão:** altura e rigidez (muda `equilibrio`, rolagem e o quanto o carro pula na zebra).
- **Diferencial:** aberto, autoblocante, travado (muda a tração na saída e o drift).
- **Embreagem e volante do motor:** troca de marcha mais rápida, motor sobe de giro mais rápido.
- **Aerodinâmica:** já tem a asa; entra o splitter e o difusor com número (`cla`/`cda`).
- **Nitro** (NFS): garrafa com carga por volta, botão próprio (como o híbrido), chama azul no escape,
  barra no HUD. Desligado na sala ao vivo e no desafio, como o resto da preparação. Na carreira, só
  em evento que deixa.
- **Dinamômetro:** a bancada (F7) ganha a curva de torque e potência antes e depois da peça.

**Arquivos:** `preparacao.ts`, `carro.ts` (só os pontos de entrada novos, com o padrão sem efeito),
`motor.ts`/`som.ts` (turbo, blow-off, nitro), novo `nitro.ts`, `hud.ts` (só a barra do nitro),
`bancada.ts`, `jogo-entrada.ts`/`controles.ts` (o botão do nitro). Na onda 2: a aba Mecânica em
`Garagem.tsx`. **Testes:** com tudo no Original, a volta é idêntica à de hoje (mesmo tempo, até a
casa do milésimo); cada peça muda o que diz e nada mais; o nitro acaba e recarrega.

### 5. Animações mais fiéis (Opus 5.6)

Passar cena por cena, medindo e comparando com a vida real (tempos de parada de verdade, como o
mecânico segura a pistola, como o piloto vira o volante):

- **Piloto:** braços que seguem o volante (com a mão trocando de posição em curva fechada), a mão
  direita no câmbio na troca de marcha, a cabeça que inclina na curva e olha para a tangência.
- **Box:** a equipe com o passo de verdade (corre até o carro, ajoelha, pistola, levanta a mão quando
  termina), o macaco que levanta o carro com o peso, o pirulito/semáforo.
- **Carro:** a suspensão que afunda na freada e levanta na aceleração (pitch e roll medidos da física),
  a roda que vira o ângulo certo, o disco do freio brilhando quente, faísca no fundo quando bate.
- **Batida e capotagem:** peças que soltam e quicam, vidro estilhaçado, fumaça do motor.
- **Pódio:** champanhe, o troféu levantado, confete. **Largada:** a luz, o pessoal saindo do grid.
- **Bandeiras e fiscais:** o fiscal agitando de verdade. **Safety car e guincho:** revisão final.
- Toda cena nova entra na vitrine (F8).

**Arquivos:** `piloto3d.ts`, `equipe3d.ts`, `suspensao3d.ts`, `freio3d.ts`, `capotar.ts`, `podio.ts`,
`bandeiras3d.ts`, `largada.ts`, `vitrine-animacoes.ts`, `particulas3d.ts` (depois da frente 3 mexer
nele). **Testes:** sem pulo de pose entre quadros (derivada limitada), mão nunca atravessa o volante,
tempos dentro da faixa real.

### 6. Ligação: lobby, sala ao vivo, desafio do dia (eu)

As pistas novas no lobby e na sala, as peças novas desligadas onde a preparação já é desligada, o
nitro e a estética passando pela sala (estética sim, física não).

### 7. Otimização (Opus 5.6, onda 3)

Medir antes/depois com os números do PR #86 (heap, geometria, textura, programas de shader, quadros
por segundo) nas pistas novas, que são as mais pesadas (prédios, luzes, móveis). Instâncias, texturas
compartilhadas, luzes falsas em vez de luz de verdade.

### 8. Auditoria (Haiku 5.5) e fecho (eu)

Regras do repo, textos em português, marcas inventadas, celular funcionando. Depois: documentação,
checagem completa, preview e o tour do bot (F9) passando pelas pistas novas.

## O que só o dono julga

A cara das pistas, a graça da carreira, o som do turbo e do nitro, a sensação das peças e se as
animações ficaram fiéis. Eu digo o que medi e o que não deu para medir.
