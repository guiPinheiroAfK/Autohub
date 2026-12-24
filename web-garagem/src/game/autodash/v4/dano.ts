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
}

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
  d[zona] = Math.min(1, antes + ganho)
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
  if (!d.furos) return totalAtivo(d)
  const furos = d.furos.filter((f) => f).length
  return totalAtivo(d) + 0.35 * furos + 0.4 * Math.max(...d.rodas)
}

/** O carro está destruído: o motor morreu e ele sai de guincho. */
export const destruido = (d: Dano) => totalDano(d) >= DANO.fora || !!d.capotado

/** Algo nas rodas: pneu furado ou roda torta que já se sente. */
export const rodasRuins = (d: Dano) => !!d.furos && (d.furos.some((f) => f) || d.rodas.some((r) => r >= 0.25))

// Os efeitos, em funções soltas (sem objeto novo a cada passo do carro, 240 Hz).

/** Multiplica a força do motor: a frente amassada tira força; destruído, o motor morre. */
export const motorDano = (d: Dano) => (destruido(d) ? 0 : 1 - DANO.motor * ativo(d, "frente"))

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

/** Só as rodas e os pneus saem novos (a parada "só pneus"): a lataria fica como está. */
export function trocarRodas(d: Dano) {
  d.rodas = [0, 0, 0, 0]
  d.furos = [false, false, false, false]
  d.brita = 0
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
