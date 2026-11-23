# ADR 0008 — Tráfego do AutoDash com padrão strategy

**Status:** Aceito

## Contexto
O tráfego (civis, motos, polícia, contramão) tinha comportamento misturado dentro do engine. Adicionar um novo tipo de IA significava mexer no engine inteiro.

## Decisão
- `traffic/types.ts`: domínio. `Traffic` com `role: "civilian" | "police" | ...`, `TrafficKind`, `KINDS`, e `WorldView` (contrato somente leitura do mundo).
- `traffic/driver.ts`: `Driver` base com helpers compartilhados (`laneFree`, `tryLaneChange`, `applyMovement`, `antiOverlap`), `CivilianDriver`, `PoliceDriver` e o registro `DRIVERS` por role.
- O engine monta o `WorldView` por frame e chama `DRIVERS[t.role].drive(t, world, dt)`.
- Colisão, pontuação, near-miss, reciclagem e render continuam no engine.
- Motos não têm classe própria: são civis com `kind` mais agressivo.

## Consequências
- Novas IAs (contramão, blitz) são uma classe nova e um registro, sem mexer no loop.
- Regra de design validada no jogo: polícia respeita o trânsito (`antiOverlap`). Atravessar carros quebra a sensação de perseguição.
- A polícia usa `TOP = 215`, abaixo da velocidade máxima dos carros, de propósito. Ver `docs/specs/autodash/README.md`.
- Entidades persistentes (polícia, eventos) não passam pelo reciclador do trânsito.

## Atualização 23/11 — civil com física e batida (`traffic/fisica.ts`)
Playtest: "os NPCs freiam do nada e param com tudo". Causa: o civil não tinha inércia. A velocidade caía no mesmo quadro (`antiOverlap` derrubava para `da frente − 70`, a freada de susto cortava 45%, a trava de pista cheia 40%) e ele só olhava o carro da frente a 1500 u.

- **Dinâmica:** o driver calcula uma velocidade *desejada* e `passoVelocidade` leva `vReal` até ela no limite do carro (`PERFIL`: aceleração, freio de conforto, freio máximo, massa por tipo; caminhão freia pior). `speed` segue sendo o cruzeiro.
- **Cabeça do motorista:** `reacao` (a velocidade do da frente é percebida com atraso, `enxergar`), `headway` (distância que ele gosta de manter) e distração (olhando o celular, só longe da janela que o jogador lê). Olha 30000 u à frente e planeja o freio (`velSegura`).
- **Desvio:** quando o freio de conforto não basta (`freioNecessario`), puxa para a faixa livre sem esperar a seta, a 1,1 faixa/s (o normal é 0,45). Sem faixa livre, só freia.
- **Troca de faixa e nascimento** olham a velocidade (`cabeNaFaixa`, `nasceSemRisco`): entrar a 124 km/h colado num ônibus a 90 era batida certa.
- **Batida (`resolverBatidas`):** corpos que se sobrepõem. Quem vem atrás e mais rápido empurra; a velocidade comum sai da conservação do momento (o caminhão quase não sente um carro). Abaixo de 7 km/h de diferença é só um toque. A *severidade* de cada um é a parte da diferença que ele absorve: acima do limite fica **batido**: escorrega com atrito, gira, vai para o lado, para, e vira `parked` com pisca-alerta e fumaça. Os outros civis o tratam como bloqueio (desviam ou esperam). No máximo 4 batidos ao mesmo tempo (acima disso vira toque).
- **Contra o jogador:** civil que não freou a tempo e te acerta por trás **não mata** (mesma regra do encostão da viatura: você não vê o que vem atrás). Você leva um tranco e ele fica batido.
- **Pista cheia:** a trava que impedia 4 faixas fechadas só segura, perto do jogador, quem chega por trás do grupo. Longe da vista ela vale para todos.

Frequência medida (3 min, jogador a 150 km/h): calmo ~1 veículo batido, médio 1–5, caótico ~10. A freada de susto do trânsito caótico caiu de 0,05 para 0,02 por s. O que ainda é rigidez: polícia, racha e comboio continuam sem batida entre si.
