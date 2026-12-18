// Corrida no jeito do kart (dono, 07/12): a classificação (1 min 45 s, 09/12) decide a grade, N voltas,
// e o corte de caminho vira segundos no tempo final.
import { describe, expect, it } from "vitest"
import { CORRIDA, EU, abrirClassificacao, casaNaGrade, fecharVoltaClass, restaClass, largar, montarGrade, novaCorrida, passoCorrida, penalidade, posicaoDoJogador, resultado, tempoCorrida, voltaAtual } from "../corrida"

const rivais = [{ nome: "A", tempo: 60 }, { nome: "B", tempo: 61 }, { nome: "C", tempo: 62 }]

describe("corrida com classificação", () => {
  it("a classificação é de 1 min 45 s contados da linha; a volta aberta no fim ainda vale", () => {
    const c = novaCorrida(3)
    expect(CORRIDA.tempoClass).toBe(105)
    expect(restaClass(c, 30)).toBeNull() // volta de saída
    abrirClassificacao(c, 30)
    abrirClassificacao(c, 90) // só a primeira passagem abre
    expect(restaClass(c, 40)).toBe(95)
    expect(fecharVoltaClass(c, 59, false, 89)).toBe(false) // inválida não conta como tempo
    expect(c.melhorClass).toBeNull()
    expect(fecharVoltaClass(c, 61.5, true, 130)).toBe(false) // ainda dentro do tempo: segue
    expect(c.melhorClass).toBe(61.5)
    expect(restaClass(c, 140)).toBe(0)
    expect(fecharVoltaClass(c, 60.9, true, 191)).toBe(true) // começou antes do fim: vale e fecha
    expect(c.melhorClass).toBe(60.9)
    expect(c.fase).toBe("grade")
  })

  it("a grade sai do mais rápido para o mais lento, com o jogador no lugar do tempo dele", () => {
    const c = novaCorrida(3); c.melhorClass = 61.5
    const g = montarGrade(c, rivais, 7)
    expect(g.map((q) => q.nome)).toEqual(["A", "B", EU, "C"])
    expect(casaNaGrade(c)).toBe(2)
    c.melhorClass = 50; montarGrade(c, rivais, 7)
    expect(casaNaGrade(c)).toBe(0) // pole
    c.melhorClass = null; montarGrade(c, rivais, 7)
    expect(casaNaGrade(c)).toBe(3) // sem volta válida: último
  })

  it("a bandeirada é de quem completa as voltas; o corte soma segundos e muda a ordem", () => {
    const L = 1000, c = novaCorrida(2)
    c.fase = "grade"; largar(c, 10, 4) // 4 cortes de antes (classificação) não contam
    passoCorrida(c, 20, L, [{ nome: EU, m: 500 }, { nome: "A", m: 400 }])
    expect(c.fase).toBe("corrida")
    expect(voltaAtual(c, 1500, L)).toBe(2)
    passoCorrida(c, 130, L, [{ nome: EU, m: 2000 }, { nome: "A", m: 1990 }], 6) // 2 cortes na corrida: 1 advertência e 1 penalidade
    expect(c.fase).toBe("fim")
    expect(c.chegada.get(EU)).toBe(120)
    passoCorrida(c, 131, L, [{ nome: EU, m: 2050 }, { nome: "A", m: 2001 }], 6)
    expect(c.chegada.get("A")).toBe(121)
    expect(penalidade(c, 9)).toBe(CORRIDA.penalidade) // congelada na bandeirada
    const r = resultado(c, 131, L, [{ nome: EU, m: 2050, v: 50 }, { nome: "A", m: 2001, v: 50 }], 5) // 1 corte na corrida
    expect(r.map((q) => q.nome)).toEqual(["A", EU])
    expect(r[1].tempo).toBe(120 + CORRIDA.penalidade)
  })

  it("quem não chegou entra com o tempo estimado pelo que falta", () => {
    const L = 1000, c = novaCorrida(2); c.fase = "grade"; largar(c, 0, 0)
    passoCorrida(c, 100, L, [{ nome: EU, m: 2000 }])
    const r = resultado(c, 100, L, [{ nome: EU, m: 2000, v: 50 }, { nome: "B", m: 1900, v: 50 }], 0)
    expect(r[1]).toMatchObject({ nome: "B", estimado: true, tempo: 102 })
  })

  it("a penalidade congela na bandeirada: cortar na volta de desaceleração não muda o resultado", () => {
    const L = 1000, c = novaCorrida(2); c.fase = "grade"; largar(c, 0, 0)
    passoCorrida(c, 120, L, [{ nome: EU, m: 2000 }], 2) // chegou com dois cortes (o primeiro é advertência)
    const r = (cortes: number) => resultado(c, 130, L, [{ nome: EU, m: 2300, v: 50 }], cortes)[0]
    expect(r(1).tempo).toBe(120 + CORRIDA.penalidade)
    expect(r(4).tempo).toBe(120 + CORRIDA.penalidade) // três cortes depois da chegada não contam
    expect(r(4).penal).toBe(CORRIDA.penalidade)
  })

  it("a primeira infração é a preta e branca (só aviso); cada ultrapassagem sob amarela soma", () => {
    const c = novaCorrida(2); c.fase = "grade"; largar(c, 0, 0)
    expect(penalidade(c, 1)).toBe(0)
    expect(penalidade(c, 3)).toBe(2 * CORRIDA.penalidade)
    c.amarelas = 1
    expect(penalidade(c, 0)).toBe(CORRIDA.penalidade)
    expect(penalidade(c, 1)).toBe(CORRIDA.penalidade)
  })

  it("o tempo escreve como o HUD", () => {
    expect(tempoCorrida(43.981)).toBe("43,98")
    expect(tempoCorrida(252.35)).toBe("4:12,35")
  })

  it("a posição do jogador conta quem tem mais metros (empate fica com o jogador, como antes)", () => {
    const q = (nome: string, m: number) => ({ nome, m })
    expect(posicaoDoJogador([q(EU, 500), q("A", 800), q("B", 300), q("C", 500)])).toBe(2)
    expect(posicaoDoJogador([q(EU, 900), q("A", 800)])).toBe(1)
    expect(posicaoDoJogador([q("A", 1)])).toBe(0)
  })
})

describe("sons da corrida", () => {
  it("cada momento tem notas audíveis e curtas; o sino é o mais longo", async () => {
    const { NOTAS_EVENTO } = await import("../som")
    for (const [nome, notas] of Object.entries(NOTAS_EVENTO)) {
      expect(notas.length, nome).toBeGreaterThan(0)
      for (const n of notas) { expect(n.f, nome).toBeGreaterThan(80); expect(n.f, nome).toBeLessThan(4000); expect(n.em + n.dur, nome).toBeLessThan(2) }
    }
    const fim = (k: keyof typeof NOTAS_EVENTO) => Math.max(...NOTAS_EVENTO[k].map((n) => n.em + n.dur))
    expect(fim("ultima")).toBeGreaterThan(fim("ganhou"))
  })
})
