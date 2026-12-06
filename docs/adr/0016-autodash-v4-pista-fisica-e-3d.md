# ADR 0016 — AutoDash V4: pista real, física nova e desenho em 3D

**Status:** Opção B escolhida pelo dono em 2026-12-04 para o protótipo
([`PROTOTIPO-V4.md`](../specs/autodash/PROTOTIPO-V4.md)). A migração só começa se o
protótipo for aprovado no playtest (etapa 3 do `PROMPT-V4-ENGENHARIA.md`).
Se a opção B for aceita, este ADR substitui o 0007 **para os modos de circuito**.

## Contexto
O [diagnóstico](../specs/autodash/DIAGNOSTICO-V4.md) mediu que as curvas não custam
tempo: nunca frear dá ouro em todos os carros e circuitos, e a trajetória não muda um
centésimo. As causas são a física (carro sem direção própria) e a geometria (curvas com
raio de 12 a 17 m que duram meio segundo, em voltas que não fecham).

## O que toda opção precisa fazer
Isto não depende do desenho e é onde está a melhora de jogabilidade:

1. **Pista como geometria.** Linha central em planta (x, y, altura), em metros, com raios
   plausíveis e volta fechada. Os circuitos atuais são **redesenhados**, não convertidos:
   ficam o nome, o tema e a ideia de cada trecho. Voltas de cerca de 2 a 3 km.
2. **Física em planta.** Modelo de bicicleta: posição, direção, velocidade de frente e de
   lado, e giro. Pneu com pico e queda, círculo de atrito (frear e virar disputam a mesma
   aderência) e transferência de peso. Linha, ponto de freada e deriva saem daí, sem regra
   especial.
3. **Passo fixo** (120 Hz), separado do desenho. Hoje o passo é o do quadro, e isso torna
   tempo e fantasma dependentes da máquina.
4. **Ajuda de teclado** explícita e testável: volante que anda a uma taxa, limite pela
   velocidade e um pouco de contraesterço. Sem ela, tecla liga/desliga não controla um
   modelo destes.
5. **Núcleo sem desenho** (`autodash/v4/`), testável no Vitest sem canvas.

## Opções

### A. Canvas pseudo-3D com física nova
- **Melhora:** linha, freada e deriva passam a valer tempo.
- **Perde:** a leitura. O pseudo-3D por segmentos não gira a câmera e só mostra o carro
  de costas. O ângulo entre para onde o carro aponta e para onde vai, que é o coração do
  drift, teria de ser truque de desenho. "O erro é legível" fica difícil de cumprir.
- **Reaproveita:** é a que mais reaproveita desenho, mas menos do que parece. 37 arquivos
  (10,6 mil linhas) leem `playerX` ou `.curve`, e as pistas mudam de qualquer jeito.
- **Bundle:** zero. **Desempenho:** igual a hoje (6 a 10 ms por quadro).
- **Risco:** alto de fazer a parte difícil e não sentir a diferença. **Tamanho:** 5 fases.

### B. Three.js com a física nova (recomendada)
- **Melhora:** tudo da A, mais câmera que acompanha a deriva, curva que se lê de longe,
  zebra e ponto de freada como referência no espaço, e marca de pneu mostrando o erro.
- **Perde:** o cenário desenhado à mão em Canvas (Shibuya, serra, pessoas, marcos) não
  passa direto. Volta aos poucos, em parte como textura. A primeira versão será mais
  simples no visual que o jogo de hoje.
- **Bundle:** Three 0.187 tem até ~159 KB em brotli (núcleo + renderizador WebGL, tamanho
  cheio no CDN, sem tree-shaking). O AutoDash hoje tem 118 KB e a RunPage, com MapLibre,
  225 KB. Tudo em chunk próprio, sob demanda; o resto do site não muda.
- **Desempenho:** sonda de WebGL puro nesta máquina (Radeon integrada, MSAA, luz simples):

  | Cena | Mediana |
  |---|---|
  | 960×540, 100 mil triângulos, 200 chamadas, 4 camadas | 5,2 ms |
  | 1920×1080, 50 mil, 150 chamadas, 3 camadas | 8,8 ms |
  | 1920×1080, 100 mil, 200 chamadas, 4 camadas | 17,3 ms (**estoura**) |

  O limite é preencher pixel. Orçamento inicial: até 50 mil triângulos e 150 chamadas, sem
  sombra dinâmica, resolução interna que cai sozinha. É uma sonda sintética sem o Three;
  o protótipo mede de verdade. **Celular: não medido.**
- **Risco:** médio. Modelar carros é o maior trabalho visual (geometria por código, sem
  baixar modelos). **Tamanho:** 6 fases.

### C. Física nova com câmera de verdade em Canvas 2D
Projetar a pista em planta com uma câmera que gira, em polígonos, sem biblioteca.
- **Melhora:** a câmera gira e a linha se lê, com zero de bundle.
- **Perde:** sem buffer de profundidade, a ordem de desenho é por nossa conta (morros,
  túneis, carros lado a lado). Carro em ângulo exige modelo 3D desenhado na mão.
- **Reaproveita:** o mesmo que a B, porque `road.ts` e o cenário também seriam refeitos.
- **Risco:** acabar escrevendo um Three.js pior. **Tamanho:** 6 a 7 fases.

### Comparação

| | A | **B** | C |
|---|---|---|---|
| Habilidade (linha, freio, deriva) | sim | sim | sim |
| Dá para **ver** por que errou | pouco | **sim** | quase |
| Visual no primeiro dia | igual ao de hoje | mais simples | mais simples |
| Teto visual | o de hoje | **alto** | médio |
| Bundle a mais (br, sob demanda) | 0 | até ~159 KB | 0 |
| Código de desenho nosso para manter | alto | **menor** | muito alto |

## O que se reaproveita na B (22.967 linhas fora dos testes)

| Parte | Linhas | Destino |
|---|---|---|
| Som (`sound/`, `audio.ts`) | ~2.230 | Como está |
| Motor, câmbio e turbo (`physics/`, `sim/longitudinal.ts`) | ~850 | Fica a curva de força; a conversão para newtons e metros é nova |
| Menus, garagem, HUD, entrada, config | ~2.400 | Como está, num canvas 2D por cima do 3D |
| Sessão, modos, salas (`race/`, `modes/`) | ~2.350 | Regras e placar sim; o que lê `playerX`/`z` passa por adaptador |
| Pista, mundo, trânsito, desenho da estrada e o resto | ~15.100 | **Fica no jogo atual (solo).** Nos modos de circuito é refeito |

Os valores por parte são somas aproximadas de pastas, não uma auditoria linha a linha.

## Decisão proposta: B, só nos modos de circuito
- **O solo continua em pseudo-3D.** A graça dele é costurar o trânsito, e é onde está a
  maior parte do cenário pronto. Decidir o futuro do solo só depois da migração.
- **O protótipo é o filtro.** Física e pista ficam num núcleo sem Three. Se não ficar
  divertido, joga-se fora pouco desenho e muda-se o modelo.

### Fases
1. **Protótipo** (etapa 3): rota própria `/autodash/v4`, um carro, uma pista com 6 curvas
   diferentes, cronômetro e fantasma. **Para e espera o dono jogar.**
2. Contrarrelógio completo: um circuito refeito, carros com caráter, medalhas calibradas
   por pilotos bons.
3. Drift e rally na física nova.
4. Corrida com bots que pilotam a mesma física.
5. Cenário, clima e os outros circuitos.
6. Salas online, e só então aposentar os modos antigos de circuito.

Cada fase termina jogável, com os modos antigos no ar ao lado.

### Testes que provam a melhora (critérios do pedido)
- Duas trajetórias na mesma curva: a linha fora-dentro-fora ganha da faixa fixa.
- Varredura do ponto de freada: o tempo tem um **mínimo no meio**, e não na ponta.
- Nunca frear perde feio. É o teste que o jogo atual reprova.
- O autopiloto simples fica claramente atrás de uma trajetória boa.
- Deriva: existe entrada que roda o carro e contraesterço que salva.

## Consequências
- Dependência nova (`three`, mais os tipos em desenvolvimento), só no chunk da V4.
- **Recordes e fantasmas:** chaves novas (`autodash_v4_*`). Os antigos não são lidos.
- **Salas:** a API monta o estado campo a campo e descarta o que não conhece. A V4 precisa
  de campos novos (direção, versão) e deploy da API. Salas V3 e V4 não podem se misturar,
  então a versão entra já na criação da sala. Fica para a fase 6.
- **Dois jogos no ar** até a fase 6: mais código para manter durante a transição.
- **Custo de infra:** continua zero.
