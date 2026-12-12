import { describe, expect, it } from "vitest"
import { type Campeonato, COPAS, PONTOS, acabou, copaDe, gradeInvertida, novoCampeonato, pilotos, posicaoFinal, proximaProva, somarEtapa, tabela, temposDaEtapa } from "../campeonato"
import { EU } from "../corrida"
import { PISTAS } from "../pista"

const novo = (o: Partial<Campeonato> = {}) => novoCampeonato({ copa: "estreia", carro: "carcara", acerto: "media", nivel: "pareo", quantos: 3, classificacao: false, semente: 7, ...o })
const ordem = (...nomes: string[]) => nomes.map((nome) => ({ nome, fora: false }))

describe("campeonato", () => {
  it("as copas só usam pistas que existem", () => {
    for (const c of COPAS) for (const e of c.etapas) expect(PISTAS.some((p) => p.id === e.pista), e.pista).toBe(true)
  })

  it("soma os pontos por posição, e quem abandona fica sem", () => {
    let c = novo()
    const [eu, a, b, d] = pilotos(c)
    c = somarEtapa(c, 0, [...ordem(a, eu, b), { nome: d, fora: true }])
    const t = tabela(c)
    expect(t.map((l) => l.nome)).toEqual([a, eu, b, d])
    expect(t.map((l) => l.pontos)).toEqual([PONTOS[0], PONTOS[1], PONTOS[2], 0])
  })

  it("empate em pontos: ganha quem venceu mais", () => {
    // EU 2º e 2º (36); A 1º e fora (25); B 3º e 1º (40)
    let c = novo()
    const [eu, a, b, d] = pilotos(c)
    c = somarEtapa(c, 0, ordem(a, eu, b, d))
    c = somarEtapa(c, 1, ordem(b, eu, d, a))
    expect(tabela(c)[0].nome).toBe(b)
    const e = somarEtapa(somarEtapa(novo(), 0, ordem(a, eu, b, d)), 1, ordem(eu, a, b, d))
    expect(tabela(e).slice(0, 2).map((l) => l.pontos)).toEqual([43, 43])
    expect(tabela(e)[0].nome).toBe(eu) // mesmas vitórias: vale a última etapa
  })

  it("a mesma etapa não soma duas vezes, e a copa acaba na última", () => {
    let c = novo()
    const p = pilotos(c)
    c = somarEtapa(c, 0, ordem(...p))
    expect(somarEtapa(c, 0, ordem(...p))).toBe(c)
    expect(posicaoFinal(c)).toBeNull()
    c = somarEtapa(somarEtapa(c, 1, ordem(...p)), 2, ordem(...p))
    expect(acabou(c)).toBe(true); expect(posicaoFinal(c)).toBe(1); expect(proximaProva(c)).toBeNull()
    expect(somarEtapa(c, 3, ordem(...p))).toBe(c)
  })

  it("a grade invertida põe o líder atrás de todos; a primeira é sorteada e sempre a mesma", () => {
    const c = novo(), p = pilotos(c), g = gradeInvertida(c)
    expect([...g].sort()).toEqual([...p].sort())
    expect(gradeInvertida(c)).toEqual(g)
    expect(gradeInvertida(somarEtapa(c, 0, ordem(EU, p[1], p[2], p[3])))).toEqual([p[3], p[2], p[1], EU])
  })

  it("a prova da etapa leva a pista, as voltas, o tempo e a grade", () => {
    const c = novo({ copa: "chuvas" }), e = copaDe(c).etapas[0], p = proximaProva(c)!
    expect(p).toMatchObject({ modo: "corrida", pista: e.pista, voltas: e.voltas, nivel: "pareo", quantos: 3, campeonato: true, clima: { tempo: "nublado" } })
    expect(p.grade).toHaveLength(4)
    expect(proximaProva(novo({ classificacao: true }))!.grade).toBeUndefined()
  })

  it("os tempos dos rivais são os mesmos em outra ordem, e o vencedor muda de uma etapa para a outra", () => {
    const t = [90, 90.3, 90.6, 90.9, 91.2]
    const primeiros = new Set<number>()
    for (let s = 0; s < 30; s++) {
      const r = temposDaEtapa(t, s)
      expect([...r].sort((a, b) => a - b)).toEqual(t)
      primeiros.add(r.indexOf(90))
    }
    expect(primeiros.size).toBeGreaterThan(1)
  })
})
