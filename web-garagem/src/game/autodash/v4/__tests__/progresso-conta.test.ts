// Pacote 3, frente 5: o progresso da V4 na conta. Juntar é pelo melhor de cada coisa.
import { describe, expect, it } from "vitest"
import { HISTORICO_NA_CONTA, type Pacote, aplicar, coletar, juntar, juntarChave, juntarDaVez, CHAVE_BASE, sincronizarProgresso, vaiParaConta } from "../progresso-conta"

class Mem {
  m = new Map<string, string>()
  get length() { return this.m.size }
  key(i: number) { return [...this.m.keys()][i] ?? null }
  getItem(k: string) { return this.m.get(k) ?? null }
  setItem(k: string, v: string) { this.m.set(k, v) }
}
const j = (v: unknown) => JSON.stringify(v)

describe("o que vai para a conta", () => {
  it("o progresso vai; preferências, fantasmas e o token, não", () => {
    expect(vaiParaConta("autodash_v4_conquistas")).toBe(true)
    expect(vaiParaConta("autodash_v4_drift_recorde:f7:serra-longa:x")).toBe(true)
    expect(vaiParaConta("autodash_v4_fantasma:f7:serra-longa:x")).toBe(false)
    expect(vaiParaConta("autodash_v4_opcoes")).toBe(false)
    expect(vaiParaConta("autohub_token")).toBe(false)
    const a = new Mem(); a.setItem("autodash_v4_trofeus", "{}"); a.setItem("autodash_v4_carro", "oni"); a.setItem("autohub_token", "x")
    expect(Object.keys(coletar(a).chaves)).toEqual(["autodash_v4_trofeus", "autodash_v4_carro"])
  })
  it("o histórico vai cortado nas voltas mais novas", () => {
    const a = new Mem(); a.setItem("autodash_v4_historico", j(Array.from({ length: HISTORICO_NA_CONTA + 50 }, (_, k) => ({ quando: String(k).padStart(5, "0"), sessao: "s", ordem: k }))))
    expect(JSON.parse(coletar(a).chaves.autodash_v4_historico)).toHaveLength(HISTORICO_NA_CONTA)
  })
})

describe("juntar pelo melhor", () => {
  it("conquistas: o maior valor e a primeira data", () => {
    const a = j({ valor: { voltas: 10, drift: 1 }, ganhas: { voltas: "2026-12-10" } }), b = j({ valor: { voltas: 4, drift: 7, pole: 1 }, ganhas: { voltas: "2026-12-01", pole: "2026-12-02" } })
    expect(JSON.parse(juntarChave("autodash_v4_conquistas", a, b)!)).toEqual({ valor: { voltas: 10, drift: 7, pole: 1 }, ganhas: { voltas: "2026-12-01", pole: "2026-12-02" } })
  })
  it("troféus: a melhor posição; escola: a maior nota", () => {
    expect(JSON.parse(juntarChave("autodash_v4_trofeus", j({ a: 3, b: 1 }), j({ a: 1, c: 2 }))!)).toEqual({ a: 1, b: 1, c: 2 })
    expect(JSON.parse(juntarChave("autodash_v4_escola", j({ freada: 2 }), j({ freada: 3, volta: 1 }))!)).toEqual({ freada: 3, volta: 1 })
  })
  it("recordes: drift e trânsito por pontos, arrancada pelo menor tempo", () => {
    expect(juntarChave("autodash_v4_drift_recorde:x", j({ pontos: 5 }), j({ pontos: 9 }))).toBe(j({ pontos: 9 }))
    expect(juntarChave("autodash_v4_transito_recorde:x", j({ pontos: 9 }), j({ pontos: 5 }))).toBe(j({ pontos: 9 }))
    expect(juntarChave("autodash_v4_arrancada_recorde:x", j({ et: 12.1 }), j({ et: 11.8 }))).toBe(j({ et: 11.8 }))
  })
  it("campeonato: o mais adiantado; desafio do dia: a sequência de quem fez mais", () => {
    expect(juntarChave("autodash_v4_campeonato", j({ resultados: [1] }), j({ resultados: [1, 2] }))).toBe(j({ resultados: [1, 2] }))
    expect(juntarChave("autodash_v4_campeonato", j({ resultados: [1] }), "null")).toBe(j({ resultados: [1] }))
    expect(JSON.parse(juntarChave("autodash_v4_desafio_dia", j({ ultimo: "d2", seguidos: 1, melhor: 5, total: 3 }), j({ ultimo: "d1", seguidos: 4, melhor: 4, total: 9 }))!)).toEqual({ ultimo: "d1", seguidos: 4, melhor: 5, total: 9 })
  })
  it("histórico: os dois juntos, sem repetir, em ordem", () => {
    const v = (q: string) => ({ quando: q, sessao: "s", ordem: 1 })
    expect(JSON.parse(juntarChave("autodash_v4_historico", j([v("b"), v("c")]), j([v("a"), v("b")]))!)).toEqual([v("a"), v("b"), v("c")])
  })
  it("só de um lado: fica; estragado de um lado: vale o outro", () => {
    const a: Pacote = { v: 1, chaves: { autodash_v4_trofeus: j({ a: 1 }) } }, b: Pacote = { v: 1, chaves: { autodash_v4_escola: j({ freada: 2 }), autodash_v4_opcoes: "{}" } }
    expect(juntar(a, b).chaves).toEqual({ autodash_v4_trofeus: j({ a: 1 }), autodash_v4_escola: j({ freada: 2 }) })
    expect(juntarChave("autodash_v4_trofeus", "{", j({ a: 2 }))).toBe(j({ a: 2 }))
  })
  it("aplicar grava só o que mudou e não corta o histórico grande do navegador", () => {
    const a = new Mem(), longo = Array.from({ length: 1000 }, (_, k) => ({ quando: String(k).padStart(5, "0"), sessao: "s", ordem: k }))
    a.setItem("autodash_v4_historico", j(longo)); a.setItem("autodash_v4_trofeus", j({ a: 1 }))
    const n = aplicar(a, { v: 1, chaves: { autodash_v4_trofeus: j({ a: 1 }), autodash_v4_historico: j(longo.slice(-600)) } })
    expect(n).toBe(0)
    expect(JSON.parse(a.getItem("autodash_v4_historico")!)).toHaveLength(1000)
  })
})

describe("sincronizar", () => {
  it("sem login não chama o servidor", async () => {
    let chamou = false
    const r = await sincronizarProgresso(new Mem(), (async () => { chamou = true; return new Response("{}") }) as typeof fetch)
    expect(r.r).toBe("sem-conta"); expect(chamou).toBe(false)
  })
  it("com login: traz o da conta, junta e grava o resultado", async () => {
    const a = new Mem(); a.setItem("autohub_token", "t"); a.setItem("autodash_v4_trofeus", j({ a: 3 }))
    const conta: Pacote = { v: 1, chaves: { autodash_v4_trofeus: j({ a: 1 }), autodash_v4_escola: j({ volta: 2 }) } }
    let gravado: Pacote | null = null
    const buscar = (async (_u: string, o?: RequestInit) => {
      expect((o?.headers as Record<string, string>).Authorization).toBe("Bearer t")
      if (o?.method === "PUT") { gravado = JSON.parse(String(o.body)).dados; return new Response(j({ ok: true })) }
      return new Response(j({ dados: conta }))
    }) as typeof fetch
    const r = await sincronizarProgresso(a, buscar)
    expect(r.mudouAqui).toBe(2)
    expect(a.getItem("autodash_v4_trofeus")).toBe(j({ a: 1 }))
    expect(a.getItem("autodash_v4_escola")).toBe(j({ volta: 2 }))
    expect(r.r).toBe("igual") // juntou e deu o mesmo que a conta: nada para gravar
    expect(gravado).toBeNull()
  })
  it("servidor fora: erro, e o navegador fica como estava", async () => {
    const a = new Mem(); a.setItem("autohub_token", "t"); a.setItem("autodash_v4_trofeus", j({ a: 3 }))
    const r = await sincronizarProgresso(a, (async () => { throw new Error("rede") }) as typeof fetch)
    expect(r.r).toBe("erro"); expect(a.getItem("autodash_v4_trofeus")).toBe(j({ a: 3 }))
  })
})

describe("as chaves da vez (carreira, garagem, piloto, carro, nome)", () => {
  const carreira = (provas: number) => JSON.stringify({ numeros: { provas }, xp: 0, extrato: [] })
  it("vale quem mudou desde a última vez", () => {
    expect(juntarDaVez("autodash_v4_carro", "kitsune", "taifu", "kitsune")).toBe("taifu")
    expect(juntarDaVez("autodash_v4_carro", "brasa", "kitsune", "kitsune")).toBe("brasa")
  })
  it("sem base, a conta vale; os dois mudaram, este aparelho", () => {
    expect(juntarDaVez("autodash_v4_nome", "EU", "CONTA", undefined)).toBe("CONTA")
    expect(juntarDaVez("autodash_v4_nome", "EU", "CONTA", "VELHO")).toBe("EU")
  })
  it("a carreira mudada nos dois fica com a mais adiantada", () => {
    expect(juntarDaVez("autodash_v4_carreira", carreira(3), carreira(9), carreira(1))).toBe(carreira(9))
    expect(juntarDaVez("autodash_v4_carreira", carreira(9), carreira(3), undefined)).toBe(carreira(9))
  })
  it("a garagem junta carro por carro", () => {
    const g = (carros: Record<string, unknown>) => JSON.stringify({ v: 1, carros })
    const r = JSON.parse(juntarDaVez("autodash_v4_visual", g({ a: { p: 2 }, b: { p: 1 } }), g({ a: { p: 1 }, c: { p: 5 } }), g({ a: { p: 1 } }))!)
    expect(r.carros).toEqual({ a: { p: 2 }, b: { p: 1 }, c: { p: 5 } })
  })
  it("a base não vai para a conta", () => {
    expect(vaiParaConta(CHAVE_BASE)).toBe(false)
    expect(vaiParaConta("autodash_v4_carreira")).toBe(true)
  })
})
