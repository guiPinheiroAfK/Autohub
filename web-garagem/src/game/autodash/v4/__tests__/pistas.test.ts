// As pistas do protótipo: fecham, não se cruzam, o grid fica no asfalto, e a linha de
// corrida com o vento do jogo fecha voltas limpas dentro das medalhas.
import { describe, expect, it } from "vitest"
import { ACERTO_PADRAO } from "../acertos"
import { HZ } from "../carro"
import { CARROS } from "../carros"
import { MEDALHAS } from "../medalhas"
import { novoMundo, passoMundo } from "../mundo"
import { PISTAS, montarPista } from "../pista"
import { VENTO_PADRAO } from "../vento"
import { comandar, linhaDeCorrida, perfil } from "./pilotos"

describe.each(PISTAS.map((d) => [d.id, d] as const))("pista %s", (_id, def) => {
  const p = montarPista(def)

  it("fecha a volta sem se encostar em outro trecho", () => {
    expect(Math.hypot(p.x[p.n - 1] - p.x[0], p.y[p.n - 1] - p.y[0])).toBeLessThan(2)
    // amostras longe na volta precisam estar a mais de dois muros (e um respiro) uma da outra
    let menor = Infinity
    for (let i = 0; i < p.n; i += 2) for (let j = i + 100; j < p.n; j += 2) {
      if (p.n - j + i < 100) continue
      menor = Math.min(menor, Math.hypot(p.x[i] - p.x[j], p.y[i] - p.y[j]))
    }
    expect(menor).toBeGreaterThan(2 * p.muro + 6)
  })

  it("o grid fica no asfalto (o carro nasce 40 m antes da linha, no rumo da reta)", () => {
    const w = novoMundo(p, ACERTO_PADRAO.def)
    expect(Math.abs(w.proj.lado) + ACERTO_PADRAO.def.largura / 2).toBeLessThan(p.meia)
  })

  // as medalhas são por carro; o CARCARÁ é o acerto padrão (Motor atrás + aderência, 05/12)
  it("tem medalhas em ordem, e a linha a 88% com vento fecha limpa entre ouro e bronze", () => {
    for (const c of CARROS) expect(MEDALHAS[def.id]?.[c.id]).toBeDefined()
    const m = MEDALHAS[def.id].carcara
    expect(m.ouro).toBeLessThan(m.prata)
    expect(m.prata).toBeLessThan(m.bronze)
    const t = linhaDeCorrida(p), v = perfil(t, ACERTO_PADRAO.def, { fator: 0.88 })
    const w = novoMundo(p, ACERTO_PADRAO.def); w.vento = VENTO_PADRAO
    const pil = { trajeto: t, alvo: (_: unknown, i: number) => v[i] }
    const tempos: number[] = []
    let linhas = 0, invalidas = 0
    for (let q = 0; q < 300 * HZ && tempos.length < 2; q++) {
      const antes = w.voltaIni
      passoMundo(w, comandar(w, pil))
      if (w.voltaIni !== antes && ++linhas >= 2) { tempos.push(w.ultima!); if (!w.ultimaValida) invalidas++ }
    }
    expect(tempos).toHaveLength(2)
    expect(invalidas).toBe(0)
    expect(w.eventos).toHaveLength(0)
    // a volta lançada: bate o bronze, não chega ao ouro (ouro pede passar da linha pintada)
    expect(tempos[1]).toBeLessThan(m.bronze)
    expect(tempos[1]).toBeGreaterThan(m.ouro)
  })
})
