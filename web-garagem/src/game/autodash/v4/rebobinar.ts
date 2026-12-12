// AutoDash V4 — rebobinar (12/12): errou a curva, volta uns segundos e tenta de novo, como nos
// jogos de corrida de console. Só onde o mundo é todo daqui (pista livre e corrida sozinho), e a
// volta em que se usou não vale recorde nem fantasma.
//
// De meio em meio segundo guarda-se uma foto do estado: a lista de todos os objetos simples que se
// alcançam a partir das raízes (mundo, rivais, corrida…), cada um com uma cópia rasa dos campos.
// Voltar é escrever os campos de novo nos mesmos objetos: quem aponta para eles (a mente de um
// rival, a lista da corrida) continua apontando certo. O que não muda (pista, física, piloto,
// fantasma salvo) e os vetores numéricos grandes ficam de fora.

export const REBOBINAR = {
  /** s entre duas fotos e quantas ficam. */
  passo: 0.5, guarda: 24,
  /** s que cada uso volta. */
  volta: 5,
  /** Usos por corrida contra os rivais (sozinho na pista, à vontade). */
  porCorrida: 3,
  /** s em câmera lenta depois de voltar, e a velocidade dela: dá tempo de pegar o volante. */
  retoma: 1.1, lento: 0.35,
} as const

/** Campos que nunca mudam durante a corrida: a foto guarda a referência e não entra neles. */
const FIXOS = new Set(["pista", "def", "piloto", "fantasma", "jeito", "vento"])

type Copia =
  | { o: object; campos: Record<string, unknown> }
  | { o: unknown[]; itens: unknown[] }
  | { o: Map<unknown, unknown>; pares: [unknown, unknown][] }
  | { o: Set<unknown>; valores: unknown[] }

const simples = (o: object) => { const p = Object.getPrototypeOf(o); return p === Object.prototype || p === null }

/** Guarda tudo o que se alcança das raízes. */
export function fotografarEstado(raizes: readonly unknown[]): Copia[] {
  const vistos = new Set<object>(), fotos: Copia[] = [], fila: unknown[] = [...raizes]
  while (fila.length) {
    const o = fila.pop()
    if (!o || typeof o !== "object" || vistos.has(o) || Object.isFrozen(o)) continue
    vistos.add(o)
    if (Array.isArray(o)) {
      fotos.push({ o, itens: o.slice() })
      if (typeof o[0] !== "number") for (const x of o) fila.push(x)
    } else if (o instanceof Map) {
      const pares = [...o.entries()]
      fotos.push({ o, pares })
      for (const [, v] of pares) fila.push(v)
    } else if (o instanceof Set) {
      const valores = [...o]
      fotos.push({ o, valores })
      fila.push(...valores)
    } else if (simples(o)) {
      const campos = { ...o } as Record<string, unknown>
      fotos.push({ o, campos })
      for (const k in campos) if (!FIXOS.has(k)) fila.push(campos[k])
    }
  }
  return fotos
}

/** Escreve a foto de volta nos mesmos objetos. */
export function devolverEstado(fotos: readonly Copia[]) {
  for (const f of fotos) {
    if ("itens" in f) { f.o.length = 0; for (const x of f.itens) f.o.push(x) }
    else if ("pares" in f) { f.o.clear(); for (const [k, v] of f.pares) f.o.set(k, v) }
    else if ("valores" in f) { f.o.clear(); for (const v of f.valores) f.o.add(v) }
    else {
      const o = f.o as Record<string, unknown>
      for (const k in o) if (!(k in f.campos)) delete o[k]
      Object.assign(o, f.campos)
    }
  }
}

/** As últimas fotos, por hora do mundo. */
export class Rebobinador {
  private fotos: { t: number; copia: Copia[] }[] = []
  usos = 0

  limpar() { this.fotos = []; this.usos = 0 }

  /** A cada passo: tira a foto quando é hora. Relógio que andou para trás (mundo novo) recomeça a fita. */
  passo(t: number, raizes: () => readonly unknown[]) {
    const u = this.fotos.at(-1)
    if (u && t < u.t) this.limpar()
    else if (u && t - u.t < REBOBINAR.passo) return
    this.fotos.push({ t, copia: fotografarEstado(raizes()) })
    if (this.fotos.length > REBOBINAR.guarda) this.fotos.shift()
  }

  /** Há pelo menos um segundo para voltar? */
  pode(t: number) { return this.fotos.length > 0 && t - this.fotos[0].t > 1 }

  /** Volta `REBOBINAR.volta` s (ou o que houver). Devolve quantos segundos voltou, ou null. */
  voltar(t: number): number | null {
    if (!this.pode(t)) return null
    let k = this.fotos.length - 1
    while (k > 0 && t - this.fotos[k].t < REBOBINAR.volta) k--
    const f = this.fotos[k]
    this.fotos.length = k + 1
    devolverEstado(f.copia)
    this.usos++
    return t - f.t
  }
}
