/**
 * Dano do carro (lote 3, item 3 — só o básico, ainda não ligado ao jogo).
 *
 * O carro guarda o dano em quatro zonas: frente, traseira, esquerda e direita, de 0 (inteiro) a
 * 1 (destruído). Cada batida soma dano na zona que encostou, pela velocidade com que entrou
 * no obstáculo (a componente normal, a mesma `vn` que o muro e o trânsito já medem). Os
 * efeitos são pequenos e graduais: o motor perde força com a frente amassada, o carro puxa
 * para o lado batido e o arrasto sobe. O plano para ligar no jogo está em 13-modos.md.
 */

export type ZonaDano = "frente" | "traseira" | "esquerda" | "direita"

export interface Dano {
  frente: number
  traseira: number
  esquerda: number
  direita: number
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
  /** m² de CdA a mais com a frente e a traseira destruídas. */
  arrasto: 0.15,
  /** Média das zonas a partir da qual o carro não anda mais. */
  fora: 0.85,
}

export const novoDano = (): Dano => ({ frente: 0, traseira: 0, esquerda: 0, direita: 0 })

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

/** Soma o dano de uma batida a `vn` m/s na zona; devolve quanto a zona ganhou. */
export function bater(d: Dano, zona: ZonaDano, vn: number): number {
  const ganho = Math.max(0, vn - DANO.minimo) / DANO.destroi
  const antes = d[zona]
  d[zona] = Math.min(1, antes + ganho)
  return d[zona] - antes
}

/** Média das quatro zonas, de 0 a 1. */
export const totalDano = (d: Dano) => (d.frente + d.traseira + d.esquerda + d.direita) / 4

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

/** O que o dano faz no carro agora. */
export function efeitoDano(d: Dano): EfeitoDano {
  return {
    motor: 1 - DANO.motor * d.frente,
    puxa: DANO.puxa * (d.esquerda - d.direita),
    arrasto: DANO.arrasto * (d.frente + d.traseira) / 2,
    fora: totalDano(d) >= DANO.fora,
  }
}
