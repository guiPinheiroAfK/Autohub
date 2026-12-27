/**
 * Dano do carro (lote 3, item 3; dano 2 em 09/12).
 *
 * O carro guarda o dano em quatro zonas: frente, traseira, esquerda e direita, de 0 (inteiro) a
 * 1 (destruído). Cada batida soma dano na zona que encostou, pela velocidade com que entrou
 * no obstáculo (a componente normal, a mesma `vn` que o muro e o trânsito já medem). Os
 * efeitos são graduais: o motor perde força com a frente amassada, o carro puxa para o lado
 * batido e o arrasto sobe.
 *
 * Dano 2 (dono, 09/12):
 * - as **rodas** também sofrem: a batida de lado entorta a roda daquele canto, e uma pancada
 *   forte (ou a roda já muito torta) **fura** o pneu. Roda torta e pneu furado tiram aderência
 *   do eixo e puxam o carro para o lado deles, e mesmo numa corrida curta pedem o box;
 * - o **box conserta 70% do dano recebido** (não 70% da vida): o que sobra é a **cicatriz**
 *   (`resto`), que não tira desempenho ("anda normal"), mas conta para quebrar ("quebra mais
 *   fácil na próxima batida"). Rodas e pneus saem novos;
 * - com a média das zonas em `fora` o carro está **destruído**: o motor morre e ele sai de
 *   guincho (jogo.ts).
 *
 * Resistência (estudo 22, dono 26/12: "imagina se o cara sacrifica um chassi mais duradouro, motor
 * mais pika e tudo mais, porém ele tem um carro que tem 4 voltas incríveis e 4 voltas com freio 50%"):
 * o dilema do endurance, peça leve e forte que dura pouco contra peça que aguenta a prova. Com o dano
 * ligado (a mesma regra), o carro também gasta:
 * - o **freio**: a pastilha tem vida (J/kg de freada) e o disco esquenta. Quente além do ponto da
 *   pastilha ele perde força (fading) e volta ao esfriar; a pastilha passada da metade perde de vez,
 *   até o box trocar (`FREIO_GASTO`);
 * - o **motor**: tem vida (s de carga plena); o forte gasta mais rápido, perde força depois de
 *   amaciado e no fim quebra (`MOTOR_GASTO`). O calor do limitador (carro.ts MOTOR_QUENTE) gasta mais;
 * - a **lataria**: o alívio de peso amassa mais a cada batida; a gaiola, menos (`Durabilidade.lataria`).
 * A peça de cada um vem da preparação (`CarroDef.durabilidade`); sem ela, a de fábrica (`DE_FABRICA`),
 * que numa corrida normal não chega aos limites: o carro de fábrica anda como antes, bit a bit.
 */

export type ZonaDano = "frente" | "traseira" | "esquerda" | "direita"
export const ZONAS_DANO: readonly ZonaDano[] = ["frente", "traseira", "esquerda", "direita"]
const ZONAS = ZONAS_DANO

/** Rodas na ordem dianteira esquerda, dianteira direita, traseira esquerda, traseira direita. */
export type Rodas = [number, number, number, number]
export type Furos = [boolean, boolean, boolean, boolean]

export interface Dano {
  frente: number
  traseira: number
  esquerda: number
  direita: number
  /** O que o box não consertou em cada zona: conta para quebrar, não tira desempenho. */
  resto: Record<ZonaDano, number>
  /** Roda torta (0 reta, 1 toda torta), na ordem de `Rodas`. */
  rodas: Rodas
  /** Pneu furado, na ordem de `Rodas`. */
  furos: Furos
  /** s seguidos na brita com o pneu já passado do penhasco (fura em `DANO.britaFura`). */
  brita: number
  /** Parou de lado ou de teto (capotar.ts): só sai de guincho. */
  capotado?: boolean
  /** Vida da pastilha (1 nova, 0 acabou; FREIO_GASTO). Sem ela, nova. */
  pastilha?: number
  /** °C do disco da frente (o que mais trabalha): passa do `fading` da peça e o freio cede. */
  disco?: number
  /** Vida do motor (1 novo, 0 quebrou; MOTOR_GASTO). Sem ela, novo. */
  motorVida?: number
  /** Quanto cada batida amassa (a `lataria` da peça, que o carro põe a cada passo). Sem ela, 1. */
  lataria?: number
  /** 0..1: o tranco da última batida, que vai sumindo (o volante com força e o HUD leem; a física não). */
  golpe?: number
  /** De que lado veio o golpe (> 0 da esquerda, < 0 da direita, 0 de frente ou de trás). */
  golpeLado?: number
}

/**
 * A resistência das peças (preparacao.ts): o freio (vida da pastilha em J/kg de freada, °C em que
 * ela começa a ceder e kg do disco, que esquenta mais rápido quanto mais leve), quanto o motor gasta
 * a mais que o de fábrica, e quanto a lataria amassa a mais em cada batida.
 */
export interface Durabilidade { pastilha: number; fading: number; disco: number; motor: number; lataria: number }

/**
 * A de fábrica. O gasto anda com o tempo de pista, não com a volta (resistencia.test.ts: o piloto
 * freia 47 a 89 J/kg por segundo de volta conforme a pista, ~70 no meio, e o motor faz ~0,55 s de
 * carga plena por segundo). A pastilha de rua fica forte por ~1 hora de corrida (~40 voltas de
 * 1min30) e só cede acima de 700 °C, que o carro de fábrica não alcança (o GT no Planalto: 445 °C).
 */
export const DE_FABRICA: Durabilidade = { pastilha: 500_000, fading: 700, disco: 6, motor: 1, lataria: 1 }

/**
 * O freio que gasta e esquenta:
 * - o disco esquenta com a potência da freada (a parte do disco da frente, ÷ massa × calor do
 *   ferro, ~500 J/kg·K) e esfria pelo ar, mais rápido andando (como freio3d.ts, o brilho);
 * - acima do `fading` da peça a força cai até `perdeQuente` em `faixa` °C a mais (volta ao esfriar);
 * - a pastilha gasta pela energia da freada, `gastaQuente` mais rápido por 100 °C acima do fading;
 *   até a metade (`forte`) freia inteira, dali perde até sobrar `resto` com ela no fim;
 * - o box troca a pastilha abaixo de `troca` (com as rodas: DANO.tempoRodas a mais).
 */
export const FREIO_GASTO = {
  calor: 500, ar: 25, esfria: 0.017, esfriaPorMs: 0.0011,
  perdeQuente: 0.45, faixa: 250, gastaQuente: 0.8,
  forte: 0.55, resto: 0.45, troca: 0.6,
}

/**
 * O motor que sofre: gasta `gasta` da vida por s de carga plena (o gás × o giro², do corte) vezes o
 * `motor` da peça; no limitador quente (MOTOR_QUENTE acima de 1) `quente` vezes mais, e com o nitro
 * aberto `nitro` vezes. Amaciado até `amaciado` da vida, entrega tudo; dali perde até `perde` da força
 * com a vida no fim, e em 0 quebra (o carro fica destruído: guincho).
 */
export const MOTOR_GASTO = { gasta: 1e-4, quente: 4, nitro: 3, amaciado: 0.9, perde: 0.3 }

export const DANO = {
  /** m/s: abaixo disto a batida não amassa (raspar no muro e toque leve). */
  minimo: 3,
  /** m/s acima do mínimo que levam uma zona de inteira a destruída numa batida só. */
  destroi: 22,
  /** Fração da força do motor perdida com a frente destruída. */
  motor: 0.35,
  /** rad de volante que o carro puxa para o lado destruído. */
  puxa: 0.04,
  /** Fração do volante disponível (na velocidade) que o puxão toma no máximo. */
  puxaMax: 0.15,
  /** Freio (0 a 1) que o carro destruído aplica sozinho até parar. */
  parando: 0.35,
  /** m² de CdA a mais com a frente e a traseira destruídas. */
  arrasto: 0.15,
  /** Média das zonas a partir da qual o carro está destruído (motor morto, guincho). */
  fora: 0.85,
  /** Quanto da batida vai para a roda do canto (de lado) ou para as duas do eixo (de frente ou de trás). */
  rodaDeLado: 0.8,
  rodaDeFrente: 0.35,
  /** m/s: uma pancada destas na roda fura o pneu, e a roda torta além de `furaTorta` também. */
  furaEm: 16,
  furaTorta: 0.7,
  /** Aderência que sobra no pneu furado e na roda toda torta (o eixo tira a média das duas). */
  gripFuro: 0.45,
  gripTorta: 0.85,
  /** rad que o pneu furado e a roda toda torta puxam para o lado deles. */
  puxaFuro: 0.05,
  puxaTorta: 0.03,
  /** Fração do dano recebido que o box conserta. */
  conserta: 0.7,
  /** s de conserto com o carro na metade (as zonas ativas, ou rodas e pneus a trocar). */
  tempoConserto: 30,
  /** s a mais com roda torta ou pneu furado (a equipe troca a roda inteira e alinha). */
  tempoRodas: 4,
  /** s seguidos na brita, com o pneu passado do penhasco e andando, para furar. */
  britaFura: 1.5,
}

export const novoDano = (): Dano => ({
  frente: 0, traseira: 0, esquerda: 0, direita: 0,
  resto: { frente: 0, traseira: 0, esquerda: 0, direita: 0 },
  rodas: [0, 0, 0, 0], furos: [false, false, false, false], brita: 0,
  pastilha: 1, disco: FREIO_GASTO.ar, motorVida: 1, lataria: 1, golpe: 0, golpeLado: 0,
})

/** Dano da zona que ainda tira desempenho (o recebido menos a cicatriz). */
export const ativo = (d: Dano, z: ZonaDano) => Math.max(0, d[z] - (d.resto?.[z] ?? 0))

/**
 * A zona do carro que encostou. `nx, ny`: normal da batida, do obstáculo para o carro (como o
 * `contatoMuro` do mundo); `psi`: rumo do carro.
 */
export function zonaDa(nx: number, ny: number, psi: number): ZonaDano {
  // de onde veio o golpe, visto do carro: o contrário da normal
  const fx = Math.cos(psi), fy = Math.sin(psi)
  const frente = -(nx * fx + ny * fy)
  const esquerda = -(nx * -fy + ny * fx)
  if (Math.abs(frente) >= Math.abs(esquerda)) return frente > 0 ? "frente" : "traseira"
  return esquerda > 0 ? "esquerda" : "direita"
}

/**
 * Soma o dano de uma batida a `vn` m/s na zona; devolve quanto a zona ganhou. `ao`: onde, ao
 * longo do carro, foi o contato (m, > 0 para a frente do centro): de lado, escolhe a roda.
 */
export function bater(d: Dano, zona: ZonaDano, vn: number, ao = 1): number {
  const ganho = Math.max(0, vn - DANO.minimo) / DANO.destroi
  const antes = d[zona]
  // a lataria da peça (alívio amassa mais, gaiola menos); as rodas sofrem igual
  d[zona] = Math.min(1, antes + ganho * (d.lataria ?? 1))
  // o tranco que o volante sente (forca-volante.ts) e o HUD pisca, pela força da pancada
  if (ganho > 0) {
    const g = Math.min(1, (vn - DANO.minimo) / 15)
    if (g >= (d.golpe ?? 0)) { d.golpe = g; d.golpeLado = zona === "esquerda" ? 1 : zona === "direita" ? -1 : 0 }
  }
  if (ganho > 0 && d.rodas) {
    const frenteDoCarro = ao >= 0
    const cantos = zona === "frente" ? [0, 1] : zona === "traseira" ? [2, 3]
      : zona === "esquerda" ? [frenteDoCarro ? 0 : 2] : [frenteDoCarro ? 1 : 3]
    const parte = cantos.length === 1 ? DANO.rodaDeLado : DANO.rodaDeFrente
    for (const k of cantos) {
      d.rodas[k] = Math.min(1, d.rodas[k] + ganho * parte)
      if ((cantos.length === 1 && vn >= DANO.furaEm) || d.rodas[k] >= DANO.furaTorta) d.furos[k] = true
    }
  }
  return d[zona] - antes
}

/** Média das quatro zonas, de 0 a 1, com a cicatriz (é o que decide se o carro quebrou). */
export const totalDano = (d: Dano) => (d.frente + d.traseira + d.esquerda + d.direita) / 4

/** Média do dano que ainda tira desempenho. */
export const totalAtivo = (d: Dano) => (ativo(d, "frente") + ativo(d, "traseira") + ativo(d, "esquerda") + ativo(d, "direita")) / 4

/**
 * Quanto o carro pede o box (0 nada, ~1 muito): o dano que tira desempenho, mais pneu furado
 * e roda torta. A partir de 0,3 o jogo oferece a parada.
 */
export function gravidade(d: Dano): number {
  // o freio fraco também pede o box (a pastilha é o que a parada resolve; o motor gasto, não):
  // com 70% da força já passa do que leva os rivais (boxRival.ts BOX_RIVAL.dano)
  const freio = 1.5 * (1 - fatorDaPastilha(d))
  if (!d.furos) return totalAtivo(d) + freio
  const furos = d.furos.filter((f) => f).length
  return totalAtivo(d) + 0.35 * furos + 0.4 * Math.max(...d.rodas) + freio
}

/** O carro está destruído: o motor morreu (ou quebrou de gasto) e ele sai de guincho. */
export const destruido = (d: Dano) => totalDano(d) >= DANO.fora || !!d.capotado || motorQuebrou(d)

/** O motor gastou até o fim (MOTOR_GASTO). */
export const motorQuebrou = (d: Dano) => d.motorVida !== undefined && d.motorVida <= 0

/** A pastilha já pede troca (FREIO_GASTO.troca): a equipe troca com a roda fora. */
export const pastilhaGasta = (d: Dano) => (d.pastilha ?? 1) < FREIO_GASTO.troca

/**
 * Algo nas rodas: pneu furado, roda torta que já se sente ou a pastilha gasta (a pastilha troca com
 * a roda fora, no mesmo tempo a mais).
 */
export const rodasRuins = (d: Dano) => (!!d.furos && (d.furos.some((f) => f) || d.rodas.some((r) => r >= 0.25))) || pastilhaGasta(d)

// Os efeitos, em funções soltas (sem objeto novo a cada passo do carro, 240 Hz).

/** Multiplica a força do motor: a frente amassada e o motor gasto tiram força; destruído, o motor morre. */
export const motorDano = (d: Dano) => (destruido(d) ? 0 : (1 - DANO.motor * ativo(d, "frente")) * fatorDoMotor(d))

/** A força que o motor gasto entrega (1 até amaciado; MOTOR_GASTO). */
export function fatorDoMotor(d: Dano): number {
  const v = d.motorVida ?? 1, M = MOTOR_GASTO
  if (v >= M.amaciado) return 1
  return 1 - M.perde * Math.pow(Math.max(0, M.amaciado - v) / M.amaciado, 1.2)
}

/** A força que a pastilha gasta deixa (1 até a metade; FREIO_GASTO). */
export function fatorDaPastilha(d: Dano): number {
  const v = d.pastilha ?? 1, F = FREIO_GASTO
  if (v >= F.forte) return 1
  const u = Math.max(0, v) / F.forte
  return F.resto + (1 - F.resto) * u * u * (3 - 2 * u)
}

/** A força que o disco quente deixa, com a pastilha que começa a ceder a `fading` °C. */
export function fatorDoCalor(d: Dano, fading: number): number {
  const t = d.disco ?? FREIO_GASTO.ar
  if (t <= fading) return 1
  return 1 - FREIO_GASTO.perdeQuente * Math.min(1, (t - fading) / FREIO_GASTO.faixa)
}

/** Multiplica a força do freio: a pastilha gasta e o disco quente (1 com o freio inteiro e frio). */
export const fatorDoFreio = (d: Dano, dur: Durabilidade) => fatorDaPastilha(d) * fatorDoCalor(d, dur.fading)

/**
 * Um passo do gasto (carro.ts, só com o dano ligado; números soltos, sem objeto novo): `watts`, a
 * potência da freada no carro todo, de `massa` kg; `carga`, o gás × o giro² (0..1); `quente`, o motor
 * acima do limite (MOTOR_QUENTE); `nitro`, o nitro aberto; `v`, m/s (o ar que esfria o disco);
 * `frente`, a fração do freio na dianteira.
 */
export function gastarPecas(d: Dano, dur: Durabilidade, watts: number, massa: number, carga: number, quente: boolean, nitro: boolean, v: number, frente: number, dt: number) {
  const F = FREIO_GASTO, t = d.disco ?? F.ar
  // o disco da frente (um dos dois do eixo) leva a parte dele da potência
  const entra = watts * frente / 2 / (dur.disco * F.calor), wkg = watts / massa
  const k = F.esfria + F.esfriaPorMs * v
  d.disco = Math.max(F.ar, t + (entra - k * (t - F.ar)) * dt)
  if (wkg > 0) {
    const acima = t > dur.fading ? 1 + F.gastaQuente * (t - dur.fading) / 100 : 1
    d.pastilha = Math.max(0, (d.pastilha ?? 1) - wkg * dt / dur.pastilha * acima)
  }
  if (carga > 0) {
    const M = MOTOR_GASTO
    d.motorVida = Math.max(0, (d.motorVida ?? 1) - M.gasta * dur.motor * carga * (quente ? M.quente : 1) * (nitro ? M.nitro : 1) * dt)
  }
  if (d.golpe) d.golpe = Math.max(0, d.golpe - 2.5 * dt)
}

/** rad somados ao volante (> 0 puxa para a esquerda): o lado batido, a roda torta e o pneu furado. */
export function puxaDano(d: Dano): number {
  let p = DANO.puxa * (ativo(d, "esquerda") - ativo(d, "direita"))
  if (d.rodas) {
    p += DANO.puxaTorta * (d.rodas[0] + d.rodas[2] - d.rodas[1] - d.rodas[3]) / 2
    p += DANO.puxaFuro * ((d.furos[0] ? 1 : 0) + (d.furos[2] ? 1 : 0) - (d.furos[1] ? 1 : 0) - (d.furos[3] ? 1 : 0))
  }
  return p
}

/** m² somados ao CdA. */
export const arrastoDano = (d: Dano) => DANO.arrasto * (ativo(d, "frente") + ativo(d, "traseira")) / 2

/** Aderência que sobra num eixo (a média das duas rodas): pneu furado e roda torta. */
export function gripEixo(d: Dano, frente: boolean): number {
  if (!d.rodas) return 1
  const a = frente ? 0 : 2
  return (gripRoda(d, a) + gripRoda(d, a + 1)) / 2
}
const gripRoda = (d: Dano, k: number) => (d.furos[k] ? DANO.gripFuro : 1) * (1 - (1 - DANO.gripTorta) * d.rodas[k])

export interface EfeitoDano {
  /** Multiplica a força do motor. */
  motor: number
  /** rad somados ao volante (> 0 puxa para a esquerda). */
  puxa: number
  /** m² somados ao CdA. */
  arrasto: number
  /** O carro não anda mais (a corrida acaba). */
  fora: boolean
}

/** O que o dano faz no carro agora (para o HUD e os testes; o carro usa as funções soltas). */
export function efeitoDano(d: Dano): EfeitoDano {
  return { motor: motorDano(d), puxa: puxaDano(d), arrasto: arrastoDano(d), fora: destruido(d) }
}

/**
 * Pneu passado do penhasco andando na brita: a pedra fura (a roda de fora, do lado em que o
 * carro saiu). Devolve true no passo em que furou.
 */
export function pedrada(d: Dano, naBrita: boolean, gasto: boolean, andando: boolean, ladoFora: number, dt: number): boolean {
  if (!d.furos) return false
  d.brita = naBrita && gasto && andando ? d.brita + dt : 0
  if (d.brita < DANO.britaFura) return false
  d.brita = 0
  const k = ladoFora > 0 ? 2 : 3 // a traseira do lado de fora da curva
  if (d.furos[k]) return false
  d.furos[k] = true
  return true
}

/** s que a equipe leva para consertar o carro como está (0 se não há nada a fazer). */
export function tempoDeConserto(d: Dano): number {
  return tempoDasZonas(d) + (rodasRuins(d) ? DANO.tempoRodas : 0)
}

/** s de lataria: as quatro zonas, pelo dano que ainda tira desempenho. */
export const tempoDasZonas = (d: Dano) => Math.min(1, totalAtivo(d) / 0.5) * DANO.tempoConserto

/**
 * Só as rodas e os pneus saem novos (a parada "só pneus"): a lataria fica como está. A pastilha
 * gasta troca junto (a roda está fora; o tempo a mais já conta em `rodasRuins`). O motor gasto não
 * tem conserto no box: é o preço do motor forte.
 */
export function trocarRodas(d: Dano) {
  d.rodas = [0, 0, 0, 0]
  d.furos = [false, false, false, false]
  d.brita = 0
  if (pastilhaGasta(d)) d.pastilha = 1
}

/**
 * O box conserta: 70% do que cada zona recebeu sai; o que sobra vira cicatriz (não tira
 * desempenho, mas conta para quebrar). Rodas e pneus saem novos.
 */
export function consertar(d: Dano) {
  for (const z of ZONAS) {
    const sobra = d[z] * (1 - DANO.conserta)
    d[z] = sobra
    d.resto[z] = sobra
  }
  d.capotado = false
  trocarRodas(d)
}
