// Dono, 19/12: "lembra das estações? Garante que elas estejam ornando com todas as novas
// modificações" e "pode planejar uma nova pista também". O Sertão (estudo 15-sertao.md) e as
// estações no Litoral, na torcida e no para-brisa de dentro.
import { describe, expect, it } from "vitest"
import { AMBIENTES, COPAS_CAATINGA, COPAS_PALMEIRA, ambienteDe } from "../ambiente"
import { SOIS_NO_CLIMA } from "../cenario-litoral"
import { aguaDoAcude } from "../cenario-sertao"
import { climaDe } from "../clima"
import { MEDALHAS } from "../medalhas"
import { LIMPADOR, anguloDoLimpador, desdeQuePassou } from "../parabrisa3d"
import { PISTAS, PISTA_SERTAO, montarPista } from "../pista"

const verde = (c: number) => ((c >> 8) & 255) > ((c >> 16) & 255)

describe("o Circuito do Sertão", () => {
  const p = montarPista(PISTA_SERTAO)

  it("é a sétima pista, com uns 4,1 km e a Reta do Açude de quase 900 m", () => {
    expect(PISTAS[6]?.id).toBe("sertao") // as pistas de rua e de interior (estudo 19) vêm depois
    expect(p.comprimento).toBeGreaterThan(4000)
    expect(p.comprimento).toBeLessThan(4400)
    const acude = p.retas.find((r) => r.nome === "Reta do Açude")!
    expect(acude.fim - acude.ini).toBeGreaterThan(800)
    expect(p.curvas.find((c) => c.nome === "Mandacaru")?.raio).toBe(28)
  })

  it("nenhum trecho chega a 50 m de outro (o cenário cabe entre eles)", () => {
    let menor = Infinity
    for (let i = 0; i < p.n; i += 3) for (let j = i + 100; j < p.n; j += 3) {
      if (p.n - j + i < 100) continue
      menor = Math.min(menor, Math.hypot(p.x[i] - p.x[j], p.y[i] - p.y[j]))
    }
    expect(menor).toBeGreaterThan(50)
  })

  it("sobe uns 20 m do açude até o alto do Lajedo", () => {
    const z = Array.from(p.z)
    expect(Math.max(...z) - Math.min(...z)).toBeGreaterThan(15)
  })

  it("tem medalhas para todos os carros", () => {
    expect(Object.keys(MEDALHAS.sertao)).toHaveLength(14)
  })

  it("tem chapadas, terra e caatinga, com sol alto", () => {
    const a = AMBIENTES.sertao
    expect(a.chapada).toBe(true)
    expect(a.chao).toBe("terra")
    expect(a.arvore).toBe("caatinga")
    expect(a.sol.pos[1]).toBeGreaterThan(500)
  })

  it("a caatinga é cinza na seca e verde na chuva; o açude enche na chuva", () => {
    expect(COPAS_CAATINGA.chuva.every(verde)).toBe(true)
    expect(COPAS_CAATINGA.verao.filter(verde).length).toBeLessThan(COPAS_CAATINGA.verao.length)
    const chuva = ambienteDe(p, "pista", false, climaDe("pista", "chuva"))
    expect(chuva.copas).toBe(COPAS_CAATINGA.chuva)
    expect(aguaDoAcude(climaDe("pista", "chuva"))).toBeGreaterThan(aguaDoAcude(climaDe("pista", "seco")))
    expect(aguaDoAcude(climaDe("inverno", "seco"))).toBeLessThan(aguaDoAcude(climaDe("primavera", "seco")))
  })
})

describe("as estações no Litoral", () => {
  it("guarda-sol só com tempo firme, e menos fora do verão", () => {
    expect(SOIS_NO_CLIMA(climaDe("pista", "chuva"))).toBe(0)
    expect(SOIS_NO_CLIMA(climaDe("inverno", "neve"))).toBe(0)
    expect(SOIS_NO_CLIMA(climaDe("inverno", "seco"))).toBeLessThan(SOIS_NO_CLIMA(climaDe("verao", "seco")))
  })
  it("a palmeira segue verde no outono e na primavera (não fica laranja nem rosa)", () => {
    for (const e of ["outono", "primavera", "inverno"] as const) {
      const cores = COPAS_PALMEIRA[e]
      expect(cores.filter(verde).length / cores.length).toBeGreaterThan(0.7)
    }
    const litoral = montarPista(PISTAS.find((d) => d.id === "litoral-longo")!)
    expect(ambienteDe(litoral, "pista", false, climaDe("outono", "seco")).copas).toBe(COPAS_PALMEIRA.outono)
  })
  it("o ambiente guarda o clima com que foi montado (o cenário de cada pista lê dele)", () => {
    const litoral = montarPista(PISTAS.find((d) => d.id === "litoral-longo")!)
    expect(ambienteDe(litoral, "pista", false, climaDe("inverno", "neve")).clima).toEqual({ estacao: "inverno", tempo: "neve" })
    // o verão seco não muda a tabela da pista (a cópia não vaza para AMBIENTES)
    expect(AMBIENTES.litoral.clima).toBeUndefined()
  })
})

describe("o limpador do para-brisa", () => {
  const ida = 1, ciclo = 2
  it("sai do descanso, sobe até o alto e volta; parado na pausa", () => {
    expect(anguloDoLimpador(0, ida)).toBeCloseTo(LIMPADOR.de)
    expect(anguloDoLimpador(ida / 2, ida)).toBeCloseTo(LIMPADOR.ate)
    expect(anguloDoLimpador(1.5, ida)).toBe(LIMPADOR.de)
  })
  it("onde a palheta acabou de passar o vidro está limpo; à frente dela, não", () => {
    const meio = (LIMPADOR.de + LIMPADOR.ate) / 2
    // na subida, a palheta passa pelo meio em ida/4
    expect(desdeQuePassou(meio, ida / 4 + 0.02, ida, ciclo)).toBeLessThan(0.05)
    expect(desdeQuePassou(meio, ida / 4 - 0.02, ida, ciclo)).toBeGreaterThan(1)
    // na pausa, o tempo desde a volta cresce
    expect(desdeQuePassou(meio, 1.8, ida, ciclo)).toBeGreaterThan(desdeQuePassou(meio, 1.2, ida, ciclo))
  })
})
