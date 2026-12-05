# 7 · Veículos que combinam com os motores que temos

Status: concluído

## Propósito e veredito (vale a pena? o quê, sim; o quê, não)

Hoje o jogador troca o som (N) sem mudar o carro: `trocarMotor` é "só o som; a física é a mesma"
(`v4/som.ts:252`). Dar a cada motor um carro com jeito próprio é a forma mais barata de criar
variedade: quase tudo é número em `CarroDef` e `MotorDef`.

**Vale, em duas etapas.**

- **Sim, já:** três carros de tração traseira (só dados, nenhuma física nova): boxer 6, V8 plano e V12.
- **Sim, depois:** integral (i6) e dianteira (i4). Pedem um campo `tracaoFrente` na física (umas 4 linhas).
- **Não:** sexto carro para o V10. Seria um clone do V8. O som fica guardado para um acerto ou skin.
- **Não:** peças, upgrades, suspensão, diferencial, turbo lag. Nada disso é preciso para os carros serem diferentes.
- **Ressalva:** as medições abaixo são de piloto automático. Dizem que os carros são diferentes e
  pilotáveis, não que são divertidos. Isso só o dono diz, jogando.

## O que já temos (arquivo:linha)

Caminhos a partir de `web-garagem/src/game/autodash/`. Linhas de 05/12, com alterações não commitadas
de outra sessão na árvore; confira antes de editar.

- `v4/carro.ts` `CarroDef`: massa, inércia, a, b, altura, mu, equilíbrio, motor, asa, freio, esterço, tamanho.
- `v4/carro.ts` `passoCarro`: o motor empurra **só o eixo traseiro** (`pedeR = ... + motor`); TC só atrás.
- `v4/motor.ts` `MotorDef` / `MOTOR_TESTE`: curva de torque, giro de corte, marchas. Já é por carro.
  `novoCambio` usa `MOTOR_TESTE.rpmLenta` fixo (detalhe a corrigir).
- `v4/acertos.ts`: quatro acertos; padrão `traseira-aderente` (42% na frente, mu 1,8).
- `v4/som.ts` `MOTORES_V4`: v8-plano, i6-corrida, boxer6, v10, v12, i4.
- `sound/profiles.ts` `ENGINE_PROFILES`, `GRAVACAO_DO_PERFIL`, `CREDITO_GRAVACAO`; créditos em `web-garagem/public/autodash/som/CREDITOS.md`.
- `v4/rivais.ts:38` `novosRivais(p, def)`: o rival já aceita qualquer `CarroDef`.
- `v4/rivais.ts` `colidir`: usa massa e inércia, mas o tamanho é fixo (`CONTATO.raio`, `braco`).
- `v4/modelo.ts:70`: desenho segue largura, comprimento, a e b; a forma é um cupê só e a roda é fixa.
- `v4/medalhas.ts:12`: medalhas por pista, **não por carro**.
- `v4/jogo.ts:166`: fantasma e telemetria já separados por `def.id`.

## Estudo (com fontes: link de cada referência externa)

### O que muda o quê (de `../ESTUDO-CURVA-V4.md`)

`mu` e a asa (`cla`, em alta) mudam o raio da curva. Peso (a/b), `equilibrio` e inércia mudam o
jeito (nariz, traseira), quase não o raio. Soltar a traseira demais faz o carro rodar no fim da
freada. Por isso a diferença entre os carros vem de: massa + potência, asa, onde está o peso e qual
eixo puxa.

### Os cinco carros

Nomes provisórios e inventados, sem marca nem modelo copiado. Não fiz busca formal de marca.

| | **CARCARÁ** | **TORMENTA** | **ZÊNITE** | **GRANITO** | **FAÍSCA** |
|---|---|---|---|---|---|
| Arquétipo | cupê GT de motor traseiro | supercarro de motor central | protótipo aberto de pista | sedã/cupê turbo integral | hatch leve de tração dianteira |
| Motor (som) | `boxer6` | `v8-plano` | `v12` | `i6-corrida` | `i4` |
| Tração | traseira | traseira | traseira | integral 40/60 | dianteira |
| Massa (kg) | 1350 | 1380 | 920 | 1520 | 1060 |
| Peso na frente | 42% | 46% | 46% | 53% | 58% |
| Potência (cv) | 409 | 611 | 611 | 478 | 243 |
| Asa `cla` | 3,0 | 3,2 | 4,0 | 2,4 | 1,4 |
| `mu` | 1,8 | 1,75 | 1,75 | 1,75 | 1,75 |
| Na pista | o equilibrado; nariz entra e a traseira mexe | reta e saída de curva; freia cedo | curva rápida e freada; o mais exigente | planta e puxa; pesado na entrada | carrega velocidade, sai de frente; para aprender |
| Quando entra | etapa 1 | etapa 1 | etapa 1 | etapa 2 | etapa 2 |

CARCARÁ é o acerto padrão de hoje, **sem mudar um número**, com o som boxer. Assim as medalhas,
os recordes (mesmo `id`) e a sensação já aprovada continuam valendo.

### Medido

Física da V4 a 240 Hz, asfalto, sem vento, numa cópia de `v4/` fora do repositório
(`anexos/07-medir.test.ts.txt`). A linha do CARCARÁ a 80/88/92% na Serra deu 45,81 / 44,52 / 44,03 s,
contra 45,80 / 44,52 / 44,10 s anotados em `medalhas.ts` (lá com vento): a bancada confere.

| | CARCARÁ | TORMENTA | ZÊNITE | GRANITO | FAÍSCA |
|---|---|---|---|---|---|
| 0–100 / 0–200 (s) | 3,3 / 11,6 | 2,6 / 7,7 | 2,3 / 5,9 | 2,9 / 10,6 | 4,8 / 17,1 |
| Máxima (km/h) | 278 | 315 | 299 | 292 | 238 |
| 100→0 (m) | 23,7 | 24,0 | 22,4 | 24,7 | 23,7 |
| Raio a 60 / 100 / 160 (m) | 16 / 43 / 95 | 17 / 43 / 97 | 16 / 40 / 81 | 17 / 44 / 105 | 17 / 45 / 108 |
| Deriva freando e virando (°) | 4,7 | 3,5 | 7,0 | 4,4 | 4,2 |
| Deriva no gancho (°) | 10,1 | 4,7 | 3,4 | 4,6 | 4,6 |
| Serra 80% (s) | 45,81 | 43,49 | 39,90 | 46,29 | 49,38 |
| Serra 84% | 45,12 | 42,85 **inválida** | 39,15 | 45,61 | 48,65 |
| Serra 88% | 44,52 | 42,35 | 38,52 | 45,01 | 48,20 |
| Serra 92% | 44,03 | 41,87 **inválida** | 38,02 **inválida** | 44,53 | 47,76 |
| Autódromo 88% (s) | 43,71 | 41,36 | 38,36 | 43,83 | 47,01 |

("inválida" = pelo menos uma das duas voltas lançadas saiu da pista ou bateu.)

O que os números mostram:

- **Três grupos de ritmo.** GT (TORMENTA, CARCARÁ, GRANITO) dentro de 2,7 s na Serra; ZÊNITE 6 s mais
  rápido que o CARCARÁ; FAÍSCA 3,7 s mais lento. Num grid misto o ZÊNITE some e a FAÍSCA fica para trás.
- **TORMENTA ainda não está pronta:** fecha limpa a 80 e 88% e não a 84 e 92%. Não investiguei onde sai
  (chegada rápida demais, zebra ou muro). É o primeiro ajuste da implementação.
- **FAÍSCA precisou de muita ajuda para não rodar freando** (`equilibrio` 1,45). Com 1,15 a deriva
  freando e virando chegava a 33°. Dianteira no modelo de bicicleta, sem diferencial, é o ponto mais incerto.
- Nos carros de tração traseira, a diferença no gancho ficou menor que o esperado (3–10°). O caráter
  aparece mais em ritmo, aceleração e asa do que em derrapagem.

### Esboço de `CarroDef`

Valores completos (curvas de torque e marchas) em `anexos/07-carros-esboco.ts`. Resumo:

```ts
// CARCARÁ = ACERTO_PADRAO.def (mantém id "proto-gt-traseira-aderente")
// TORMENTA
{ massa: 1380, inercia: 1750, a: 1.45, b: 1.25, altura: 0.36, mu: 1.75, equilibrio: 1.14,
  cda: 0.82, cla: 3.2, aeroFrente: 0.40, freio: 2.0, freioFrente: 0.68, esterco: 0.55,
  largura: 2.0, comprimento: 4.5 }  // 610 N·m a 6500, corte 8600, até 315 km/h
// ZÊNITE
{ massa: 920, inercia: 1150, a: 1.55, b: 1.30, altura: 0.30, mu: 1.75, equilibrio: 1.18,
  cda: 1.05, cla: 4.0, aeroFrente: 0.44, freio: 2.8, freioFrente: 0.64, esterco: 0.50,
  largura: 2.0, comprimento: 4.6 }  // 420 N·m a 9500, corte 11500, troca 0,07 s
// GRANITO (precisa de tracaoFrente)
{ massa: 1520, inercia: 2350, a: 1.22, b: 1.40, altura: 0.40, mu: 1.75, equilibrio: 1.30,
  cda: 0.80, cla: 2.4, freio: 1.85, tracaoFrente: 0.4, comprimento: 4.6 }  // 570 N·m de 3500 a 5500, corte 7800
// FAÍSCA (precisa de tracaoFrente)
{ massa: 1060, inercia: 1350, a: 1.05, b: 1.45, altura: 0.40, mu: 1.75, equilibrio: 1.45,
  cda: 0.68, cla: 1.4, freio: 1.9, freioFrente: 0.76, esterco: 0.60, tracaoFrente: 1,
  largura: 1.8, comprimento: 4.0 }  // 225 N·m a 7600, corte 8400
```

Todos com `circuloNaAssistida: true`. Os cortes cabem nas faixas gravadas anotadas em
`sound/profiles.ts` (F136 até 8860, 412 T2 até 11690, RB26 até 7900, boxer até 7920, B18C5 até 8400);
fora delas a síntese assume. **Não ouvi** nenhum carro com essas curvas.

`tracaoFrente` (0 a 1, padrão 0), o que foi aplicado na cópia:

```ts
const tf = d.tracaoFrente ?? 0
let pedeF = -freio * d.freioFrente + motor * tf
let pedeR = -freio * (1 - d.freioFrente) + motor * (1 - tf)
// TC também na frente, quando tf > 0 e motor > 0 e não está de ré:
if (pedeF > sobra(capF, c.fyF)) pedeF = sobra(capF, c.fyF)
```

Referências externas: nenhuma nova. Os números partem do modelo e de `ESTUDO-CURVA-V4.md`
(que lista as fontes de dinâmica veicular). Potência e massa são escolhas de jogo, não dados de carros reais.

## O que é ruim, caro ou desnecessário

- **Cinco silhuetas 3D é a parte cara**, não a física. `modelo.ts` desenha um cupê só. Sem forma
  própria o jogador mal percebe a troca. Mínimo: proporção + cor + um traço por carro (asa, cockpit aberto).
- **Cinco carros multiplicam o balanceamento:** medalhas por carro × pista (10 trios hoje, mais a cada
  pista). Gerar por script a partir do piloto, não à mão.
- **Mudar a física invalida recordes** do carro mexido: troque o `id` quando mudar números.
- **ZÊNITE é arriscado:** 38 s na Serra em pista desenhada para ~44 s. Pode ficar rápido demais para o
  teclado e para a câmera. Se o dono não gostar, baixe a asa (`cla` 3,8 + `mu` 1,7 deu 39,2 s).
- A tecla N (som solto do carro) deixa de fazer sentido.

## Fronteiras com as outras frentes

- **2 · Customização:** aqui se define carro (física, motor, proporções). A 2 cuida de aparência e do
  que o jogador muda. Sugestão: customização **não** mexe em `CarroDef`; se mexer, os recordes precisam
  separar. Formas 3D por carro precisam de um dono só (sugiro a 2).
- **3 · Lobby:** a escolha do carro é tela da 3. Ela consome a lista `CARROS`. A tecla U (laboratório de
  acertos) pode virar escolha de carro; decisão do dono.
- **8 · NPCs:** primeiro passo, rivais no mesmo carro do jogador (já é o que `novosRivais(p, def)` faz).
  Grid misto só dentro do grupo GT. O piloto não foi testado dirigindo no meio do tráfego com estes carros.
- **9 · Batida:** massas de 920 a 1520 kg (1,65×) e inércias de 1150 a 2350. O leve vai ser arremessado.
  `colidir` usa círculos de tamanho fixo, mesmo com comprimentos de 4,0 a 4,6 m.
- **6 · Online:** basta enviar o `id` do carro.

## Recomendação (em ordem, menor passo útil primeiro)

1. Lista `CARROS` (id, nome, `CarroDef`, motor sonoro, resumo); escolher o carro troca física **e** som. Começa com o CARCARÁ.
2. TORMENTA e ZÊNITE (só dados); acertar a TORMENTA a 84/92%. Dono joga os três.
3. Medalhas por carro e pista, geradas pelo piloto.
4. Se o dono aprovou: `tracaoFrente`, GRANITO e FAÍSCA.
5. Silhuetas (com a frente 2).

## Prompt para a sessão de implementação (pronto para colar; com critérios de "feito")

> Em `C:\Users\guiva\Downloads\Autohub`, AutoDash V4 (`web-garagem/src/game/autodash/v4/`). Leia
> `docs/specs/autodash/estudos-v5/07-veiculos.md`, o anexo `anexos/07-carros-esboco.ts`,
> `ESTUDO-CURVA-V4.md` e o `COORDENACAO.md`. Antes, confira `git status`: não sobrescreva mudanças de
> outra sessão. Sem dependência nova; npm apenas.
>
> **Etapa 1:** criar `v4/carros.ts` com `{ id, nome, resumo, motor: MotorV4, def: CarroDef }` para
> CARCARÁ (`ACERTO_PADRAO.def` sem mudar número nem `id`, som `boxer6`), TORMENTA (`v8-plano`) e
> ZÊNITE (`v12`). Escolher o carro troca física e som; a escolha persiste; a tecla N sai. Perguntar ao
> dono se U vira troca de carro e o laboratório de acertos sai. `novoCambio` passa a usar a lenta do
> motor do carro. Medalhas por carro e pista, pela regra de `medalhas.ts`.
>
> **Pare e peça ao dono para jogar os três.** Etapa 2 só com o "sim": campo `tracaoFrente` (padrão 0,
> física atual idêntica), GRANITO (`i6-corrida`) e FAÍSCA (`i4`).
>
> **Feito quando** (teste `v4/__tests__/carros.test.ts`, no molde de `acertos.test.ts`), para cada carro:
> 1. fecha 2 voltas lançadas válidas na Serra e no Autódromo com o piloto a 80, 84 e 88%;
> 2. 100→0 reto em menos de 33 m; freando e virando a 100 km/h gira mais de 25° com deriva abaixo de 0,2 rad;
> 3. tirar o pé a 150 km/h virando: deriva abaixo de 0,25 rad;
> 4. o caráter aparece medido, com margem de pelo menos metade da diferença desta tabela: ZÊNITE tem o
>    menor raio a 160 km/h e o melhor 0–100; TORMENTA a maior máxima; FAÍSCA a menor potência
>    e o pior 0–200; GRANITO o pior 100→0; CARCARÁ a maior deriva no gancho;
> 5. nenhum par de carros fica a menos de 0,4 s na Serra a 88% **ou**, se ficar, difere em 20% ou mais no 0–200
>    (CARCARÁ × GRANITO: 0,5 s);
> 6. com `tracaoFrente` ausente, `passoCarro` dá o mesmo resultado de antes; testes antigos passam;
> 7. o giro de corte de cada carro fica dentro da faixa da gravação do seu motor;
> 8. verificado no navegador (`/autodash/v4`): os carros trocam, o som muda, sem erro no console.

## Registro (data, hora, o que mudou neste arquivo; uma linha por entrada)

- 05/12/2026 · versão completa: cinco carros, medições do piloto, prompt; anexos `07-*`. Nenhum código do jogo alterado.
