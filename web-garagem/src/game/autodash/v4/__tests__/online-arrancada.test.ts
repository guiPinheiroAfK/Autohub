// Sala de arrancada ao vivo (dono, 08/12: "criar sala para arrancada"): dois jogadores, uma
// faixa para cada, a mesma árvore (a sorte da sala) e o resultado da sala decidindo quem ganhou.
// Sem rede de verdade: canais falsos num relógio virtual, como online-sala.test.ts.
import { describe, expect, it } from "vitest"
import { ARRANCADA, type Arrancada, PISTA_ARRANCADA, comandoDaArrancada, medir, novaArrancada, passoArrancada, porNaFaixa, total } from "../arrancada"
import { CARRO_PADRAO } from "../carros"
import { type Comando, HZ } from "../carro"
import { type Mundo, novoMundo, passoMundo } from "../mundo"
import { montarPista } from "../pista"
import { FISICA } from "../salvos"
import { CorridaOnline } from "../online/corrida"
import { lerEvento } from "../online/protocolo"
import { SalaConvidado, SalaHost, type Sessao, ehArrancada, maxJogadores } from "../online/sala"
import { RelogioVirtual, comDesvio, parFalso } from "../online/transporte"
import { VISUAL_PADRAO } from "../visual"

const pista = montarPista(PISTA_ARRANCADA)
const def = CARRO_PADRAO.def
const CFG = { pista: PISTA_ARRANCADA.id, voltas: 1, fisica: FISICA }
const eu = (nome: string, k: number) => ({ nome, idFisica: def.id, carro: "padrao", pintura: k, visual: { ...VISUAL_PADRAO, pintura: k } })

interface Lado { sessao: Sessao; corrida: CorridaOnline; w: Mundo; a: Arrancada | null; queimaEm: number | null }

/** O piloto da reta: pé no fundo na verde (ou antes, `queimaEm` s depois da 1ª amarela), na faixa; depois da chegada, paraquedas e freio. */
function comando(l: Lado): Comando {
  const a = l.a!, c = l.w.carro, j = a.jog
  const erroLado = l.w.proj.lado - j.lado * ARRANCADA.faixa
  const erroRumo = Math.atan2(Math.sin(c.psi - pista.rumo[l.w.proj.i]), Math.cos(c.psi - pista.rumo[l.w.proj.i]))
  const volante = Math.max(-1, Math.min(1, -0.08 * erroLado - 2.5 * erroRumo))
  const vai = a.verde || (l.queimaEm !== null && a.t > a.amarelaEm + l.queimaEm)
  if (j.t402 !== null) return { volante, gas: 0, freio: 1, mao: true }
  return vai ? { volante, gas: 1, freio: 0, mao: false } : { volante, gas: 0, freio: 1, mao: false }
}

function correr(queimaConvidado: number | null) {
  const rel = new RelogioVirtual(), rede = { atrasoMs: 50, jitterMs: 10, perda: 0.02 }
  const host = new SalaHost(comDesvio(rel, 0), eu("HOST", 0), CFG)
  const [a, b] = parFalso(rel, rede, 7)
  host.adicionar(a)
  const conv = new SalaConvidado(comDesvio(rel, 54_321), b, eu("ANA", 1), CFG)
  const lados: Lado[] = [host, conv].map((s) => ({ sessao: s, corrida: new CorridaOnline(s, pista), w: novoMundo(pista, def), a: null, queimaEm: null }))
  lados[1].queimaEm = queimaConvidado
  const Q = 1000 / 60, passos = Math.round(HZ / 60), dt = 1 / HZ
  const quadro = () => {
    rel.avancar(rel.t + Q)
    for (const l of lados) {
      for (let k = 0; k < passos && l.a; k++) {
        if (l.corrida.preso || l.a.fase === "fim") continue
        const cmd = comandoDaArrancada(l.a, l.w.carro, comando(l))
        passoMundo(l.w, cmd)
        const ev = passoArrancada(l.a, dt, medir(l.w.proj, l.w.carro), { s: 0, v: 0, lado: 0, deriva: 0, largura: 2 }, true)
        if (ev.some((e) => e.tipo === "fim")) { const t = total(l.a.jog); l.corrida.chegarArrancada(Number.isFinite(t) ? t : null) }
      }
      const sorte = l.corrida.quadro(l.w, Q / 1000)
      if (sorte !== null) {
        // como o jogo: a árvore da sorte da sala, o dono na esquerda e o convidado na direita
        l.a = novaArrancada(sorte, 0.5, 0.5)
        const lado = l.sessao.eu === 0 ? 1 : -1
        l.a.jog.lado = lado; l.a.rival.lado = lado === 1 ? -1 : 1
        l.w.proj = porNaFaixa(pista, l.w.carro, lado * ARRANCADA.faixa)
      }
    }
  }
  for (let t = 0; t < 2500; t += Q) quadro()
  for (const l of lados) l.w.proj = porNaFaixa(pista, l.w.carro, (l.sessao.eu === 0 ? 1 : -1) * ARRANCADA.faixa)
  host.largar(0.4)
  for (let t = 0; t < 90_000 && !lados.every((l) => l.sessao.resultado?.final); t += Q) quadro()
  return { host, conv, lados }
}

describe("sala de arrancada ao vivo", () => {
  it("a sala de arrancada é de dois: o terceiro é recusado", () => {
    expect(ehArrancada(PISTA_ARRANCADA.id)).toBe(true)
    expect(maxJogadores(PISTA_ARRANCADA.id)).toBe(2)
    expect(maxJogadores("serra-longa")).toBe(12)
    const rel = new RelogioVirtual(), rede = { atrasoMs: 30, jitterMs: 0, perda: 0 }
    const host = new SalaHost(rel, eu("HOST", 0), CFG)
    const entrar = () => { const [a, b] = parFalso(rel, rede); host.adicionar(a); return new SalaConvidado(rel, b, eu("X", 1), CFG) }
    const segundo = entrar()
    rel.avancar(rel.t + 1000)
    const terceiro = entrar()
    rel.avancar(rel.t + 2000)
    expect(segundo.aviso).toBeNull()
    expect(segundo.eu).toBe(1)
    expect(terceiro.aviso).toMatch(/arrancada é de dois/)
    expect(host.jogadores.length).toBe(2)
  })

  it("os dois largam na mesma árvore, cada um na sua faixa, e veem o mesmo resultado", () => {
    const { host, lados } = correr(null)
    const [h, c] = lados
    // a mesma sorte: a verde na mesma hora da sala para os dois
    expect(h.a!.verdeEm).toBe(c.a!.verdeEm)
    expect(h.corrida.apagaEm).toBeCloseTo(c.corrida.apagaEm!, -1)
    for (const l of lados) {
      expect(l.a!.jog.falta).toBeNull()
      expect(l.a!.jog.queimou).toBe(false)
      expect(l.corrida.meuTempo).toBeGreaterThan(5)
      expect(Math.sign(l.w.proj.lado)).toBe(l.sessao.eu === 0 ? 1 : -1)
    }
    const res = host.resultado!
    expect(res.final).toBe(true)
    expect(res.ordem.map((o) => o.tempo)).toEqual([...res.ordem.map((o) => o.tempo)].sort((x, y) => x! - y!))
    expect(c.sessao.resultado).toEqual(res)
    expect(res.ordem.find((o) => o.id === 1)!.tempo).toBeCloseTo(c.corrida.meuTempo!, 6)
  }, 60_000)

  it("quem queima fica sem tempo no resultado e o outro ganha", () => {
    const { host, lados } = correr(0.3)
    const c = lados[1]
    expect(c.a!.jog.queimou).toBe(true)
    expect(c.corrida.fora).toBe(true)
    expect(c.corrida.terminou).toBe(true)
    const res = host.resultado!
    expect(res.final).toBe(true)
    expect(res.ordem[0]).toEqual({ id: 0, tempo: lados[0].corrida.meuTempo })
    expect(res.ordem[1]).toEqual({ id: 1, tempo: null })
  }, 60_000)

  it("a chegada sem tempo passa no protocolo", () => {
    expect(lerEvento(JSON.stringify({ t: "chegada", tempo: null }))).toEqual({ t: "chegada", tempo: null })
    expect(lerEvento(JSON.stringify({ t: "chegada", tempo: 12.5 }))).toEqual({ t: "chegada", tempo: 12.5 })
    expect(lerEvento(JSON.stringify({ t: "chegada" }))).toBeNull()
  })
})
