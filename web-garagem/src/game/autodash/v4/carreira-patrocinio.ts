// AutoDash V4 — patrocínio da carreira (dono, 24/12: "suba o nível do carreira"): contratos de uma
// temporada com metas ("termine no top 5 três vezes", "sem batida", "uma vitória na chuva") que
// pagam cada uma quando cumpridas, e o adesivo do patrocinador no carro. Marcas inventadas.
// Cada prova vira um `Fato` (o que aconteceu nela) e o contrato anda com ele.
import { type Carreira, type Contrato, type Meta, type MetaContrato, somar } from "./carreira"
import { hashSemente } from "./disputa"

export interface Patrocinador {
  id: string
  nome: string
  ramo: string
  /** O adesivo: texto em `cor` sobre `fundo`. */
  cor: number
  fundo: number
  /** Nível de reputação que ele pede, e o que paga na assinatura. */
  nivel: number
  luvas: number
}

export const PATROCINADORES: readonly Patrocinador[] = [
  { id: "capivara", nome: "Capivara Seguros", ramo: "seguro de carro", cor: 0xffffff, fundo: 0x2e7d4f, nivel: 1, luvas: 1500 },
  { id: "jabuti", nome: "Jabuti Refrigerantes", ramo: "refrigerante", cor: 0xfff200, fundo: 0x1a1a1a, nivel: 1, luvas: 2000 },
  { id: "quati", nome: "Quati Entregas", ramo: "aplicativo de entrega", cor: 0x1a1a1a, fundo: 0xff8a00, nivel: 1, luvas: 2500 },
  { id: "siriema", nome: "Siriema Pneus", ramo: "pneus", cor: 0xffffff, fundo: 0xc62828, nivel: 3, luvas: 4500 },
  { id: "tamandua", nome: "Tamanduá Lubrificantes", ramo: "óleo de motor", cor: 0xffd54f, fundo: 0x0d2a5c, nivel: 4, luvas: 6000 },
  { id: "boto", nome: "Boto Açaí", ramo: "açaí", cor: 0xffffff, fundo: 0x5b2a86, nivel: 5, luvas: 8000 },
  { id: "lobo", nome: "Lobo-Guará Energia", ramo: "energia solar", cor: 0x1a1a1a, fundo: 0xf2c014, nivel: 6, luvas: 12000 },
]
export const patrocinadorDe = (id: string) => PATROCINADORES.find((p) => p.id === id)

/** O que aconteceu numa prova, para as metas: posição (null fora de corrida), limpa, chuva, etc. */
export interface Fato {
  pos: number | null
  /** Sem batida forte e sem penalidade (corrida), ou sem tocar o muro. */
  limpa: boolean
  chuva: boolean
  ultrapassagens: number
  drift?: number
  arrancada?: boolean
}

/** A meta escrita como o patrocinador pede. */
export function textoDaMeta(m: Meta): string {
  switch (m.tipo) {
    case "top": return `Termine no top ${m.n} ${m.vezes === 1 ? "uma vez" : `${m.vezes} vezes`}`
    case "vitoria": return m.vezes === 1 ? "Vença uma prova" : `Vença ${m.vezes} provas`
    case "podio": return `Suba ao pódio ${m.vezes === 1 ? "uma vez" : `${m.vezes} vezes`}`
    case "limpa": return `${m.vezes} ${m.vezes === 1 ? "corrida" : "corridas"} sem batida nem penalidade`
    case "chuva": return "Uma vitória na chuva"
    case "ultrapassa": return `${m.vezes} ultrapassagens na temporada`
    case "drift": return `${m.pontos.toLocaleString("pt-BR")} pontos num drift`
    case "arrancada": return `Vença ${m.vezes === 1 ? "uma arrancada" : `${m.vezes} arrancadas`}`
  }
}
/** Quanto a meta pede para acabar (o "3" de "3 vezes"). */
export const alvoDaMeta = (m: Meta): number => ("vezes" in m ? m.vezes : m.tipo === "drift" ? m.pontos : 1)

/** Quanto este fato anda nesta meta. */
function avanco(m: Meta, f: Fato): number {
  switch (m.tipo) {
    case "top": return f.pos !== null && f.pos <= m.n ? 1 : 0
    case "vitoria": return f.pos === 1 ? 1 : 0
    case "podio": return f.pos !== null && f.pos <= 3 ? 1 : 0
    case "limpa": return f.pos !== null && f.limpa ? 1 : 0
    case "chuva": return f.pos === 1 && f.chuva ? 1 : 0
    case "ultrapassa": return Math.max(0, f.ultrapassagens)
    case "drift": return 0 // o drift é o maior, não soma (abaixo)
    case "arrancada": return f.arrancada ? 1 : 0
  }
}

/** Anda o contrato com o fato. Devolve o contrato novo e as metas que acabaram de ser cumpridas. */
export function avancar(ct: Contrato, f: Fato): { contrato: Contrato; cumpridas: MetaContrato[] } {
  const cumpridas: MetaContrato[] = []
  const metas = ct.metas.map((mc) => {
    if (mc.cumprida) return mc
    const feito = mc.meta.tipo === "drift" ? Math.max(mc.feito, f.drift ?? 0) : mc.feito + avanco(mc.meta, f)
    const nova = { ...mc, feito: Math.min(feito, alvoDaMeta(mc.meta)), cumprida: feito >= alvoDaMeta(mc.meta) }
    if (nova.cumprida) cumpridas.push(nova)
    return nova
  })
  return { contrato: { ...ct, metas }, cumpridas }
}

/** As metas possíveis, das mais fáceis às mais difíceis (o nível escolhe de onde tirar). */
const METAS: readonly { meta: Meta; peso: number }[] = [
  { meta: { tipo: "top", n: 5, vezes: 3 }, peso: 1 },
  { meta: { tipo: "limpa", vezes: 2 }, peso: 1 },
  { meta: { tipo: "ultrapassa", vezes: 10 }, peso: 1 },
  { meta: { tipo: "arrancada", vezes: 1 }, peso: 1 },
  { meta: { tipo: "podio", vezes: 2 }, peso: 1.4 },
  { meta: { tipo: "drift", pontos: 20000 }, peso: 1.4 },
  { meta: { tipo: "top", n: 3, vezes: 4 }, peso: 1.6 },
  { meta: { tipo: "limpa", vezes: 4 }, peso: 1.6 },
  { meta: { tipo: "vitoria", vezes: 1 }, peso: 1.8 },
  { meta: { tipo: "ultrapassa", vezes: 25 }, peso: 1.8 },
  { meta: { tipo: "chuva" }, peso: 2.2 },
  { meta: { tipo: "vitoria", vezes: 3 }, peso: 2.6 },
]

/** R$ por meta cumprida, por ponto de peso, no nível 1 (sobe com o nível). */
export const PAGA_META = 2500

/**
 * As três propostas da temporada: patrocinadores que o seu nível abre, cada um com três metas que
 * sobem com ele. Sai da semente da temporada: a mesma carreira vê as mesmas propostas.
 */
export function propostas(t: number, nivel: number): Contrato[] {
  const abertos = PATROCINADORES.filter((p) => p.nivel <= nivel)
  const escolhidos = [...abertos].sort((a, b) => hashSemente(t, a.id, "prop") - hashSemente(t, b.id, "prop")).slice(0, 3)
  const teto = Math.min(METAS.length, Math.floor(5 + nivel * 1.5))
  return escolhidos.map((p) => {
    const lista = METAS.slice(0, teto)
    const metas = [...lista].sort((a, b) => hashSemente(t, p.id, a.peso, alvoDaMeta(a.meta)) - hashSemente(t, p.id, b.peso, alvoDaMeta(b.meta))).slice(0, 3)
    return {
      id: p.id, temporada: t,
      metas: metas.map((m) => ({ meta: m.meta, feito: 0, cumprida: false, paga: Math.round(m.peso * PAGA_META * (1 + 0.15 * (nivel - 1)) / 100) * 100 })),
    }
  })
}

/** Assina o contrato (substitui o anterior da temporada, se houver): paga as luvas. */
export function assinar(c: Carreira, ct: Contrato): Carreira {
  const p = patrocinadorDe(ct.id)
  if (!p || c.patrocinio?.temporada === c.temporada) return c
  return somar({ ...c, patrocinio: ct }, { oque: `Luvas: ${p.nome}`, quanto: p.luvas })
}

/** O adesivo do patrocinador (prova.ts `adesivo`), ou nada sem contrato. */
export function adesivoDe(c: Carreira): { texto: string; cor: number; fundo: number } | undefined {
  const p = c.patrocinio ? patrocinadorDe(c.patrocinio.id) : undefined
  return p ? { texto: p.nome.toUpperCase(), cor: p.cor, fundo: p.fundo } : undefined
}
