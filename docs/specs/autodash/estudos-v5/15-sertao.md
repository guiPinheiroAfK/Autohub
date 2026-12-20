# Estudo 15: Circuito do Sertão (a sétima pista)

Pedido do dono em 19/12: "pode planejar uma nova pista também, de madrugada acho que você
consegue finalizar isso, às vezes até já montar a pista".

## Por que o Sertão

As seis pistas cobrem o dia claro (Autódromo e Internacional), o morro no fim da tarde (Serra e
Planalto), a cidade à noite (Porto) e a praia no pôr do sol (Litoral). Falta uma paisagem
**seca, aberta e de sol a pino**. O sertão também é o lugar do CANGACEIRO e conversa com as
estações como nenhum outro: a caatinga é cinza na seca e fica verde quando chove.

## O traçado (4,15 km, sentido anti-horário)

| Trecho | Tipo | O que pede |
|---|---|---|
| Reta dos Boxes + **Reta do Açude** | ~1,1 km | a reta maior, beirando o açude; DRS |
| **Mandacaru** | grampo de 28 m, 180° | a freada do máximo, brita por fora |
| reta de 250 m | subida | aceleração em 2ª e 3ª |
| **Lajedo** | 170 m de raio, 90° para a direita | de pé se a linha for boa, subindo a pedra |
| reta de 120 m + **Xique-Xique** | esses de 65 m | ritmo, pouco volante |
| **Reta da Vaquejada** | 460 m | a segunda zona de ultrapassagem |
| **Porteira** | 38 m, 130° | freada forte, brita por fora |
| reta de 270 m + **Cacimba** | 95 m, 70° para a direita | descida, fácil de chegar rápido demais |
| reta de 250 m + **Juazeiro** | 120 m, 120° | longa, de apoio |
| **Reta do Retorno** | ~680 m | a terceira reta |
| **Curva do Vaqueiro** | 60 m, 90° | a última, sai em pé para a linha |

O relevo sobe uns 20 m do açude até o alto do Lajedo e desce pela Cacimba. As retas livres
(Açude e Retorno) fecham a volta; o traçado saiu de uma busca que pedia a volta perto de
4,5 km, retas livres de 700 a 900 m e nenhum trecho a menos de 50 m de outro.

## A paisagem (ambiente `sertao`)

- **Céu e luz:** sol alto e forte, céu azul que clareia num horizonte de poeira quente, poucas nuvens.
- **Horizonte:** chapadas de topo plano e cor de barro (os morros ganham a opção `chapada`).
- **Chão:** terra vermelha batida, com rachaduras, cascalho e tufos de capim seco (`texTerra`).
- **Mata:** caatinga, árvores baixas de copa larga e galhos claros; mandacarus e
  xique-xiques entre elas.
- **Peças:** o açude com a margem rachada, lajedos (pedras grandes e redondas), cata-ventos,
  casas de taipa com telhado de barro, cerca de pau e bodes perto das casas.

## As estações no Sertão

| Clima | O que muda |
|---|---|
| Verão (da pista) | a caatinga seca: copas cinza e marrons, chão vermelho, açude baixo |
| Outono e inverno | ainda mais seco: capim palha e copas sem folha |
| Primavera | algumas copas de amarelo (craibeira) e flores no chão |
| **Chuva** | a caatinga verde: copas verdes, verde no chão, o açude cheio |
| Neve | a mesma neve das outras pistas (é escolha do jogador) |

## O que entra no código

1. `pista.ts`: `PISTA_SERTAO` em `PISTAS`, `NomeAmbiente` com `sertao`.
2. `ambiente.ts`: o ambiente `sertao` e as copas da caatinga por estação, com a da chuva.
3. `texturas.ts`: `texTerra(estacao, tempo)`.
4. `cenario-ceu.ts`: chapadas (o morro de topo plano).
5. `cenario-sertao.ts`: açude, lajedos, mandacarus, xique-xiques, cata-ventos, casas, cerca e bodes.
6. `render3d.ts`: a árvore da caatinga (`arvore: "caatinga"`).
7. `ritmo.ts`: a linha da pista gerada pelo piloto; as medalhas saem dela.
8. Lobby: "sertão · sol a pino" no cartão da pista.

O que fica para o dono julgar: se a pista é divertida, se a paisagem está bonita e se o
Sertão entra numa das copas do campeonato.
