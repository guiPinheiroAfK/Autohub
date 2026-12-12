// AutoDash V4 — estação e tempo (dono, 08/12: "correndo na chuva, outono, inverno, verão,
// primavera, neve… mais de um design para cada mapa… e até dinâmicas quando estiver chovendo").
// Sem Three (o lobby e a física importam daqui).
//
// A estação muda só o desenho (cor das copas e do chão, folhas, flores, bonecos de neve). O
// tempo muda o desenho e a física: na chuva o asfalto perde aderência, e não por igual: a
// chuva aperta e alivia (ondas de alguns minutos) e as poças, na beira da pista e nas zonas de
// freada, pegam menos ainda. Na neve a pista fica lisa e a grama vira um sabão.
import type { CarroDef, Superficie } from "./carro"
import { ASFALTO, BRITA, GRAMA } from "./carro"
import type { Pista } from "./pista"
import { gravar, ler } from "./salvos"

export type Estacao = "pista" | "verao" | "outono" | "inverno" | "primavera"
export type Tempo = "seco" | "nublado" | "chuva" | "neve"

export const ESTACOES: { id: Estacao; nome: string }[] = [
  { id: "pista", nome: "Da pista" }, { id: "primavera", nome: "Primavera" }, { id: "verao", nome: "Verão" },
  { id: "outono", nome: "Outono" }, { id: "inverno", nome: "Inverno" },
]
export const TEMPOS: { id: Tempo; nome: string; dica: string }[] = [
  { id: "seco", nome: "Seco", dica: "Céu da pista, asfalto seco." },
  { id: "nublado", nome: "Nublado", dica: "Céu fechado e luz baixa; o asfalto segue seco." },
  { id: "chuva", nome: "Chuva", dica: "Asfalto molhado: a chuva aperta e alivia, e as poças na beira e nas freadas pegam menos." },
  { id: "neve", nome: "Neve", dica: "Inverno branco: a pista fica lisa, a grama é um sabão. Freie cedo." },
]

export const CHAVE_ESTACAO = "autodash_v4_estacao"
export const CHAVE_TEMPO = "autodash_v4_tempo"

export interface Clima { estacao: Exclude<Estacao, "pista">; tempo: Tempo }

export function lerEstacao(): Estacao {
  const e = ler(CHAVE_ESTACAO)
  return ESTACOES.find((x) => x.id === e)?.id ?? "pista"
}
export function lerTempo(): Tempo {
  const t = ler(CHAVE_TEMPO)
  return TEMPOS.find((x) => x.id === t)?.id ?? "seco"
}
export const gravarEstacao = (e: Estacao) => gravar(CHAVE_ESTACAO, e)
export const gravarTempo = (t: Tempo) => gravar(CHAVE_TEMPO, t)

/**
 * A estação e o tempo de verdade: "Da pista" é o verão em que as pistas foram desenhadas; a
 * neve só cai no inverno (escolher neve leva o inverno junto).
 */
export function climaDe(estacao: Estacao = lerEstacao(), tempo: Tempo = lerTempo()): Clima {
  return { estacao: tempo === "neve" ? "inverno" : estacao === "pista" ? "verao" : estacao, tempo }
}

export const molhado = (t: Tempo) => t === "chuva" || t === "neve"

/**
 * A escolha do lobby e da sala depois de mudar a estação ou o tempo: neve só no inverno
 * (escolher neve põe o inverno; sair do inverno com neve volta ao seco).
 */
export function ajustarClima(atual: { estacao: Estacao; tempo: Tempo }, muda: { estacao?: Estacao; tempo?: Tempo }): { estacao: Estacao; tempo: Tempo } {
  if (muda.tempo) return { tempo: muda.tempo, estacao: muda.tempo === "neve" ? "inverno" : atual.estacao }
  const estacao = muda.estacao ?? atual.estacao
  return { estacao, tempo: atual.tempo === "neve" && estacao !== "inverno" ? "seco" : atual.tempo }
}

// ── física ────────────────────────────────────────────────────────────────────

export const TEMPO_FISICA = {
  /** Chuva: o asfalto vai de `seco` (garoa) a `cheio` (pancada), em ondas de alguns minutos. */
  chuva: { garoa: 0.86, pancada: 0.7, grama: 0.62, poca: 0.55 },
  /** Neve: liso e constante. */
  neve: { asfalto: 0.6, grama: 0.5, poca: 0.45 },
  /** Uma poça a cada tantos metros, em média (na beira e antes das curvas). */
  pocaCada: 120,
}

/**
 * A intensidade da chuva no instante `t` (s de simulação): 0 garoa, 1 pancada. Duas ondas
 * (uns 3 min e uns 50 s) somadas, a mesma para todos os carros da pista.
 */
export function intensidade(t: number): number {
  const v = 0.55 + 0.3 * Math.sin(t / 30 + 0.8) + 0.15 * Math.sin(t / 8 + 2.1)
  return Math.min(1, Math.max(0, v))
}

/** O tempo vivo de uma pista: as superfícies (o mesmo objeto, mudado a cada quadro) e as poças. */
export interface TempoNaPista {
  tempo: Tempo
  asfalto: Superficie; grama: Superficie; brita: Superficie; poca: Superficie
  /** Poças: em cada amostra da pista, o centro (lado, m) e a meia-largura; NaN sem poça. */
  pocaLado: Float32Array; pocaMeia: Float32Array
  /** A aderência que os rivais planejam (a pior da chuva, para não rodarem na pancada). */
  planejada: number
  /** Agora (0..1), para o desenho e o som: quanta chuva cai. */
  forca: number
}

/** Sorteio simples e repetível. */
function sorteio(semente: number) {
  let s = semente >>> 0 || 1
  return () => ((s = (s * 16807) % 2147483647) / 2147483647)
}

/**
 * As poças da pista: na chuva e na neve (água e neve derretida), poucas e curtas, mais na
 * frente das curvas fechadas (zona de freada) e quase sempre perto da borda, onde a água
 * corre: quem segue a linha de corrida pega uma de vez em quando; quem vai pela beira, mais.
 */
export function pocasDa(p: Pista, semente = 5): { i: number; lado: number; comp: number; meia: number }[] {
  const rnd = sorteio(semente + p.n), passo = p.comprimento / p.n, lista: { i: number; lado: number; comp: number; meia: number }[] = []
  const freadas = p.curvas.filter((c) => c.raio < 150).map((c) => (c.ini - Math.round(40 / passo) + p.n) % p.n)
  const quantas = Math.max(4, Math.round(p.comprimento / TEMPO_FISICA.pocaCada))
  for (let k = 0; k < quantas; k++) {
    const i = k < freadas.length && rnd() < 0.7 ? freadas[k] : Math.floor(rnd() * p.n)
    const borda = (rnd() < 0.5 ? -1 : 1) * (p.meia - 0.8 - rnd() * 1.6)
    lista.push({ i, lado: rnd() < 0.25 ? borda * 0.3 : borda, comp: 5 + rnd() * 9, meia: 0.7 + rnd() * 1 })
  }
  return lista.sort((a, b) => a.i - b.i)
}

/** Monta o tempo vivo da pista (null no seco e no nublado: a física segue a de sempre). */
export function novoTempo(p: Pista, tempo: Tempo): TempoNaPista | null {
  if (!molhado(tempo)) return null
  const passo = p.comprimento / p.n
  const pocaLado = new Float32Array(p.n).fill(Number.NaN), pocaMeia = new Float32Array(p.n)
  for (const q of pocasDa(p)) {
    const n = Math.max(1, Math.round(q.comp / passo))
    for (let k = 0; k < n; k++) { const i = (q.i + k) % p.n; pocaLado[i] = q.lado; pocaMeia[i] = q.meia }
  }
  const f = TEMPO_FISICA
  const neve = tempo === "neve"
  const w: TempoNaPista = {
    tempo, pocaLado, pocaMeia,
    asfalto: { ...ASFALTO, mu: neve ? f.neve.asfalto : f.chuva.garoa, agua: tempo },
    grama: { ...GRAMA, mu: GRAMA.mu * (neve ? f.neve.grama : f.chuva.grama), agua: tempo },
    brita: { ...BRITA, agua: tempo },
    poca: { ...ASFALTO, mu: neve ? f.neve.poca : f.chuva.poca, rolamento: 0.6, agua: tempo },
    planejada: neve ? f.neve.asfalto : f.chuva.pancada,
    forca: neve ? 0.6 : 0,
  }
  atualizarTempo(w, 0)
  return w
}

/** A chuva no instante `t`: o asfalto entre garoa e pancada. A neve não muda. */
export function atualizarTempo(w: TempoNaPista, t: number) {
  if (w.tempo !== "chuva") return
  const c = TEMPO_FISICA.chuva, k = intensidade(t)
  w.forca = k
  w.asfalto.mu = c.garoa + (c.pancada - c.garoa) * k
}

/** O chão na chuva ou na neve, no lugar de `superficie` (mundo.ts) quando a pista tem tempo. */
export function superficieNoTempo(w: TempoNaPista, i: number, lado: number, fora: boolean, britaLado: number): Superficie {
  if (fora) return britaLado !== 0 && Math.sign(lado) === britaLado ? w.brita : w.grama
  const c = w.pocaLado[i]
  return !Number.isNaN(c) && Math.abs(lado - c) < w.pocaMeia[i] ? w.poca : w.asfalto
}

const molhados = new WeakMap<CarroDef, Map<number, CarroDef>>()
/**
 * A física que o rival usa para planejar (perfil de velocidade): o mesmo carro com o pneu da
 * chuva ou da neve. Guardada (o perfil é guardado pelo objeto da física).
 */
export function defNoTempo(def: CarroDef, mu: number): CarroDef {
  if (mu >= 1) return def
  let m = molhados.get(def)
  if (!m) { m = new Map(); molhados.set(def, m) }
  let d = m.get(mu)
  if (!d) { d = { ...def, mu: def.mu * mu }; m.set(mu, d) }
  return d
}
