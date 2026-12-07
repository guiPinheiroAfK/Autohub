# Modos novos: Drift e Arrancada
Status: Drift implementado (07/12); Arrancada planejada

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

## Arrancada (plano)

**Ideia:** 402 m (o quarto de milha) saindo parado, sozinho ou contra um rival lado a lado. O
semáforo é a "árvore" do drag: três amarelas e a verde. Saiu antes da verde, queimou. Conta o
tempo de reação e o tempo dos 402 m, mais a velocidade na passagem.

**Onde correr:** as pistas são voltas fechadas (`pista.ts`), e uma faixa reta aberta pediria um
modelo de pista novo. A saída barata é usar **a maior reta de cada pista** (`Trecho` já tem os
nomes): larga no começo dela, a chegada fica 402 m à frente (ou 201 m, o oitavo de milha, onde a
reta não dá) e depois vem a freada. O Planalto e o Litoral têm retas longas; a Serra e o Porto,
só o oitavo.

**O que reaproveita:**
- `largada.ts` já tem semáforo, reação e queima. Falta o jeito da árvore de drag (amarelas em
  sequência rápida, 0,4 s cada).
- O câmbio sequencial (opção Câmbio no lobby) já deixa trocar na mão. É aí que a arrancada tem
  graça: trocar no corte ganha décimos. O automático segue valendo, com aviso de que perde tempo.
- `rivais.ts` põe um rival na faixa do lado, pedido em tempo pela tabela, como nos níveis de hoje.

**Passos:**
1. `arrancada.ts` (sem desenho): estado da prova (árvore → corrida → chegada), reação, queima,
   tempo e velocidade nos 402 m, e o recorde por pista e carro. Testes como os do drift.
2. Onde larga e onde chega em cada pista (a reta mais longa; 402 ou 201 m).
3. HUD: a árvore grande no meio, o tempo correndo e o placar (reação · 60 pés · 201 m · 402 m ·
   velocidade).
4. Modo no lobby e na tecla O, como o Drift.
5. O rival lado a lado.

**Para o dono decidir:** só o quarto de milha ou também o oitavo? Rival lado a lado já na
primeira versão ou só contra o relógio?
