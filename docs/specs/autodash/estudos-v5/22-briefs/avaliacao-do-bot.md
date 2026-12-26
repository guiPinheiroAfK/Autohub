# Avaliação do bot (estudo 22, frente 10)

Gerado por `MEDIR=1 npx vitest run avaliador --maxWorkers=3` (em `web-garagem`). O bot joga o jogo de
verdade (`JogoV4.passos`, 240 Hz) com o piloto automático; só a cena 3D e o som são de mentira. Com a
mesma semente o resultado é o mesmo. Não mede: visual, som, sensação no teclado, celular e sala online.

## 1. Voltas sozinho (todas as pistas x Rua, GT e Proto)

Piloto a 92% da aderência, sessão livre do jogo. Diferença contra a tabela de ritmo (mesmo fator) e contra o ouro.

| pista | carro | volta 2 (s) | volta 3 (s) | vs ritmo | vs ouro | saídas/batidas | fantasma | resultado |
|---|---|---|---|---|---|---|---|---|
| proto-1 | kitsune | 47.05 | 47.09 | 0.0% | 2.6% | 0 | gravado | ok |
| proto-1 | carcara | 42.91 | 42.90 | -0.0% | 2.4% | 0 | gravado | ok |
| proto-1 | zenite | 37.72 | 37.75 | 0.0% | 2.8% | 0 | gravado | ok |
| serra-longa | kitsune | 72.72 | 72.55 | 0.0% | 1.9% | 0 | gravado | ok |
| serra-longa | carcara | 65.73 | 65.64 | 0.0% | 2.2% | 0 | gravado | ok |
| serra-longa | zenite | 55.81 | 56.04 | 0.0% | 1.7% | 0 | gravado | ok |
| porto | kitsune | 40.98 | 40.99 | -0.0% | 2.7% | 0 | gravado | ok |
| porto | carcara | 37.66 | 37.67 | 0.0% | 2.6% | 0 | gravado | ok |
| porto | zenite | 34.45 | 34.52 | -0.0% | 2.9% | 0 | gravado | ok |
| planalto | kitsune | 107.17 | 107.14 | -0.0% | 1.7% | 0 | gravado | ok |
| planalto | carcara | 96.37 | 96.40 | -0.1% | 1.4% | 0 | gravado | ok |
| planalto | zenite | 84.44 | 84.43 | -0.1% | 1.2% | 0 | gravado | ok |
| litoral-longo | kitsune | 72.84 | 72.71 | 0.0% | 2.1% | 0 | gravado | ok |
| litoral-longo | carcara | 65.85 | 65.79 | 0.0% | 2.0% | 0 | gravado | ok |
| litoral-longo | zenite | 56.69 | 56.83 | 0.0% | 2.3% | 0 | gravado | ok |
| internacional | kitsune | 124.99 | 125.06 | -0.0% | 1.7% | 0 | gravado | ok |
| internacional | carcara | 110.85 | 110.76 | -0.0% | 1.9% | 0 | gravado | ok |
| internacional | zenite | 99.34 | 99.28 | -0.0% | 0.8% | 0 | gravado | ok |
| sertao | kitsune | 88.67 | 88.57 | -0.0% | 1.5% | 0 | gravado | ok |
| sertao | carcara | 80.06 | 80.06 | -0.1% | 1.3% | 0 | gravado | ok |
| sertao | zenite | 69.16 | 69.27 | -0.1% | 1.8% | 0 | gravado | ok |
| centro | kitsune | 56.18 | 56.23 | 0.0% | 2.2% | 0 | gravado | ok |
| centro | carcara | 51.62 | 51.64 | -0.0% | 2.2% | 0 | gravado | ok |
| centro | zenite | 46.07 | 46.09 | 0.1% | 2.6% | 0 | gravado | ok |
| quarto | kitsune | 46.98 | 46.98 | 0.0% | 2.6% | 0 | gravado | ok |
| quarto | carcara | 42.93 | 42.93 | -0.0% | 2.5% | 0 | gravado | ok |
| quarto | zenite | 38.99 | 38.99 | 0.0% | 2.9% | 0 | gravado | ok |
| subsolo | kitsune | 48.77 | 48.77 | 0.0% | 2.2% | 0 | gravado | ok |
| subsolo | carcara | 45.12 | 45.13 | 0.0% | 2.3% | 0 | gravado | ok |
| subsolo | zenite | 40.91 | 40.91 | 0.0% | 2.5% | 0 | gravado | ok |
| shibuya | kitsune | 58.70 | 58.75 | -0.0% | 2.3% | 0 | gravado | ok |
| shibuya | carcara | 53.67 | 53.66 | 0.0% | 2.4% | 0 | gravado | ok |
| shibuya | zenite | 47.41 | 47.44 | -0.0% | 2.9% | 0 | gravado | ok |

## 2. Corrida com rivais (7 rivais, 3 voltas, carro GT, pneu e dano ligados)

Toques entre rivais contados como na régua da frente 1 (contato novo, raspão incluído) por volta de corrida. Teto: 2,8 (educados e duros) e 3,2 (sujos).

**Achado (para o coordenador decidir; o código do jogo não foi mexido):** na corrida de 3 voltas, onde há pit
lane, 6 dos 7 rivais param no box na 2ª volta com o macio ainda com ~75% (gasto 0,25). Reprodução: serra-longa,
carcara, 3 voltas, 7 rivais duros, semente 1: KATO, BRAGA e VIDAL decidem aos ~92 s, ROCHA aos ~97 s, IKEDA e
SOUZA aos ~99 s (motivo "pneu"). Causa: em boxRival.ts `querBox`, 0,25 por volta x 3 passa raspando do que o
macio aguenta (0,75) e `faltam <= 2` manda entrar sem olhar a janela de 60 a 40% que o dono pediu em 23/12.
Marcado com `it.fails` em avaliador-rivais.test.ts.

| pista | nível | chegaram | abandonos | toques/volta rivais | toques do bot | batidas | punições trás / fora (do bot) | raspadas no muro | resgates | paradas | resultado |
|---|---|---|---|---|---|---|---|---|---|---|---|
| serra-longa | educados | 7/7 | 0 | 1.00 | 1 | 1 | 0 / 0 (0) | 0 | 0 | 6 | ok |
| serra-longa | duros | 7/7 | 0 | 1.67 | 1 | 1 | 0 / 0 (0) | 0 | 0 | 6 | ok |
| serra-longa | sujos | 7/7 | 0 | 1.00 | 1 | 0 | 0 / 0 (0) | 0 | 0 | 6 | ok |
| porto | educados | 7/7 | 0 | 0.67 | 2 | 0 | 0 / 0 (0) | 1 | 0 | 0 | ok |
| porto | duros | 7/7 | 0 | 1.00 | 2 | 0 | 0 / 0 (0) | 1 | 0 | 0 | ok |
| porto | sujos | 7/7 | 0 | 0.67 | 2 | 0 | 0 / 0 (0) | 1 | 0 | 0 | ok |
| litoral-longo | educados | 7/7 | 0 | 2.00 | 2 | 2 | 0 / 0 (0) | 2 | 0 | 6 | ok |
| litoral-longo | duros | 7/7 | 0 | 1.33 | 2 | 2 | 0 / 0 (0) | 0 | 0 | 6 | ok |
| litoral-longo | sujos | 7/7 | 0 | 1.00 | 2 | 0 | 0 / 0 (0) | 0 | 0 | 6 | ok |
| shibuya | educados | 7/7 | 0 | 1.00 | 0 | 0 | 0 / 0 (0) | 5 | 0 | 0 | ok |
| shibuya | duros | 7/7 | 0 | 1.33 | 0 | 0 | 0 / 0 (0) | 6 | 0 | 0 | ok |
| shibuya | sujos | 7/7 | 0 | 1.33 | 0 | 0 | 0 / 0 (0) | 5 | 0 | 0 | ok |

## 3. Outros modos

| modo | medido | resultado |
|---|---|---|
| arrancada (semente 1) | 402.336 m em 8.442 s a 234 km/h, total 11.863, vencedor rival | ok |
| arrancada (semente 2) | 402.336 m em 8.466 s a 234 km/h, total 11.853, vencedor rival | ok |
| arrancada (semente 3) | 402.336 m em 8.500 s a 233 km/h, total 11.839, vencedor rival | ok |
| drift (kitsune) | 118589 pontos, 22 sequências, 0 perdidas, 0 toques no muro, 128 s | ok |
| drift (carcara) | 105475 pontos, 18 sequências, 0 perdidas, 0 toques no muro, 125 s | ok |
| drift (zenite) | 139848 pontos, 11 sequências, 5 perdidas, 0 toques no muro, 136 s | ok |
| trânsito (expressa) | 6.06 km em 180 s, 11945 pontos, 6 QUASE, 0 toques, veículo parado no máximo 1.1 s | ok |
| trânsito (dupla) | 6.06 km em 180 s, 29329 pontos, 24 QUASE, 0 toques, veículo parado no máximo 2.6 s | ok |
| escola (6 lições) | freada 2★, apice 3★, saida 3★, chicane 3★, vacuo 2★, volta 2★ | ok |
| relógio da carreira (serra-longa, GT) | voltas 68.66 / 65.73 / 65.64; fantasma salvo 65.644 s; ouro 64.3 | ok |

## 4. Resistência (8 voltas, dano ligado, 3 rivais)

Força do freio = pastilha gasta x disco quente (mínimo da corrida e, no fim, só a pastilha).

Para o dono julgar: com este bot o freio Leve quase não muda o tempo de volta (nem ganha nas primeiras, nem
perde mais que ~1,5 s na última), apesar de chegar a ~50% da força. O bot anda a 86% e freia cedo, então esconde
diferença: não prova que um jogador no limite não sinta. O exemplo do dono falava em 30 km/h a menos nas curvas.

| carro / pista | freio | força mínima | pastilha no fim (força) | vida da pastilha | disco máx | voltas (s) | muro / cortes | chegou |
|---|---|---|---|---|---|---|---|---|
| kitsune / serra-longa | Original | 100.0% | 100.0% | 92% | 333 °C | 79.5 76.0 76.1 76.0 76.1 76.3 76.7 77.1 | 0 / 0 | sim |
| kitsune / serra-longa | Leve de corrida | 52.2% | 52.2% | 12% | 568 °C | 79.4 76.0 76.0 75.9 75.9 75.4 76.3 77.2 | 0 / 0 | sim |
| carcara / planalto | Original | 100.0% | 100.0% | 88% | 426 °C | 105.5 100.0 99.9 99.9 100.0 100.1 100.5 101.3 | 0 / 0 | sim |
| carcara / planalto | Leve de corrida | 45.0% | 45.0% | 0% | 660 °C | 105.4 99.9 99.8 99.5 100.0 101.2 101.9 102.7 | 0 / 0 | sim |
