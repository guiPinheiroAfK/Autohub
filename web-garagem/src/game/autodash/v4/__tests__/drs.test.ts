// A asa móvel de verdade (drs.ts, efeitos-carro.ts passoDRS; dono, 24/12): a regra, o intervalo
// na linha de detecção, o botão e o efeito na física.
import { describe, expect, it } from "vitest"
import { ASFALTO, HZ, novoCarro, passoCarro, velocidade } from "../carro"
import { CARROS } from "../carros"
import { DRS_AVISO, DRS_REGRA, type MomentoDRS, arrastoDoDRS, ateALinha, drsNaProva, intervaloAFrente, motivoSemDRS, naZonaDRS, pedeIntervalo, placaDRS } from "../drs"
import { novoDRS, passoDRS } from "../efeitos-carro"

const zenite = CARROS.find((c) => c.id === "zenite")!.def
const kitsune = CARROS.find((c) => c.id === "kitsune")!.def
const momento = (m: Partial<MomentoDRS>): MomentoDRS => ({ regra: "f1", corrida: false, voltaDoLider: 1, neutralizada: false, ...m })

describe("a regra", () => {
  it("desligado nunca abre; livre abre sempre, menos neutralizada", () => {
    expect(drsNaProva(momento({ regra: "desligado" }))).toBe(false)
    expect(drsNaProva(momento({ regra: "livre", corrida: true, voltaDoLider: 1 }))).toBe(true)
    expect(drsNaProva(momento({ regra: "livre", neutralizada: true }))).toBe(false)
  })
  it("F1: livre no treino; na corrida só da 3ª volta e com o carro da frente perto", () => {
    expect(drsNaProva(momento({}))).toBe(true)
    expect(pedeIntervalo(momento({}))).toBe(false)
    expect(drsNaProva(momento({ corrida: true, voltaDoLider: 2 }))).toBe(false)
    expect(drsNaProva(momento({ corrida: true, voltaDoLider: DRS_REGRA.voltaMin }))).toBe(true)
    expect(pedeIntervalo(momento({ corrida: true, voltaDoLider: 3 }))).toBe(true)
    expect(drsNaProva(momento({ corrida: true, voltaDoLider: 5, neutralizada: true }))).toBe(false)
  })
  it("o intervalo é até o carro mais perto à frente, passando pela linha de chegada", () => {
    const L = 1000
    expect(intervaloAFrente(100, 50, [{ s: 140 }, { s: 300 }, { s: 90 }], L)).toBeCloseTo(0.8)
    expect(intervaloAFrente(980, 50, [{ s: 20 }], L)).toBeCloseTo(0.8)
    expect(intervaloAFrente(100, 50, [], L)).toBe(Infinity)
    expect(intervaloAFrente(100, 0, [{ s: 130 }], L)).toBeCloseTo(30 / DRS_REGRA.vMin)
  })
})

describe("a asa no botão", () => {
  const n = 1000, zona = { linha: 200, fim: 400 }
  const andar = (e: ReturnType<typeof novoDRS>, de: number, ate: number, pedir: (i: number) => boolean, libera = true, pode = true) => {
    const sons: string[] = []
    for (let i = de; i <= ate; i++) { const s = passoDRS(e, i % n, n, zona, 0, pedir(i), libera, pode); if (s) sons.push(`${s}@${i}`) }
    return sons
  }
  it("liberada na linha, só abre quando o piloto aperta, e fecha no fim da zona", () => {
    const e = novoDRS()
    expect(andar(e, 150, 450, (i) => i >= 260)).toEqual(["abre@260", "fecha@401"])
  })
  it("sem liberar na linha (longe do carro da frente) não abre, aperte quanto quiser", () => {
    const e = novoDRS()
    expect(andar(e, 150, 450, () => true, false)).toEqual([])
    expect(e.liberado).toBe(false)
  })
  it("amarela no meio da zona fecha na hora", () => {
    const e = novoDRS()
    andar(e, 150, 250, () => true)
    expect(e.aberta).toBe(true)
    expect(passoDRS(e, 251, n, zona, 0, true, true, false)).toBe("fecha")
    expect(e.aberta).toBe(false)
  })
  it("fora da zona a liberação acaba (não guarda para a volta seguinte)", () => {
    const e = novoDRS()
    andar(e, 150, 450, () => false)
    expect(e.liberado).toBe(false)
  })
})

describe("a física", () => {
  /** Pé no fundo por `s` segundos numa reta, com a asa aberta ou não. */
  const reta = (def: typeof zenite, s: number, drs: boolean) => {
    const c = novoCarro(def)
    c.drs = drs
    for (let q = 0; q < s * HZ; q++) passoCarro(c, { volante: 0, gas: 1, freio: 0, mao: false }, ASFALTO)
    return velocidade(c)
  }
  it("a asa aberta tira mais arrasto de quem tem mais asa", () => {
    expect(arrastoDoDRS(zenite.cla) / zenite.cda).toBeGreaterThan(0.15)
    expect(arrastoDoDRS(kitsune.cla) / kitsune.cda).toBeLessThan(0.1)
  })
  it("o ZÊNITE de asa aberta chega mais rápido no fim da reta (uns km/h a mais em 15 s)", () => {
    const fechada = reta(zenite, 15, false), aberta = reta(zenite, 15, true)
    expect((aberta - fechada) * 3.6).toBeGreaterThan(4)
    expect((aberta - fechada) * 3.6).toBeLessThan(25)
  })
  it("asa fechada: o carro anda igual a antes (sem `drs`, nada muda)", () => {
    const c = novoCarro(zenite), d = novoCarro(zenite)
    d.drs = false
    for (let q = 0; q < 5 * HZ; q++) {
      passoCarro(c, { volante: 0, gas: 1, freio: 0, mao: false }, ASFALTO)
      passoCarro(d, { volante: 0, gas: 1, freio: 0, mao: false }, ASFALTO)
    }
    expect(velocidade(d)).toBe(velocidade(c))
  })
})

// dono, 27/12: "só senti falta do DRS, porque tipo, o jogo decide quando vale?"
describe("a placa do HUD", () => {
  const base = { regra: "f1" as const, aberta: false, liberado: false, naZona: false, ate: 9999, motivo: null, motivoNaLinha: null, botao: "aperte 8" }
  it("longe da zona só a etiqueta; chegando, quanto falta; desligado, OFF", () => {
    expect(placaDRS(base).tom).toBe("apagado")
    const perto = placaDRS({ ...base, ate: 243 })
    expect(perto.tom).toBe("perto"); expect(perto.texto).toBe("DRS EM 240 m")
    expect(placaDRS({ ...base, ate: DRS_AVISO.perto + 1 }).tom).toBe("apagado")
    expect(placaDRS({ ...base, regra: "desligado", naZona: true }).texto).toBe("DRS OFF")
  })
  it("na zona: disponível com o botão, aberto, ou fechado com o porquê", () => {
    const d = placaDRS({ ...base, naZona: true, liberado: true })
    expect(d.tom).toBe("disponivel"); expect(d.texto).toBe("DRS DISPONÍVEL"); expect(d.dica).toBe("aperte 8")
    expect(placaDRS({ ...base, naZona: true, liberado: true, aberta: true }).tom).toBe("aberto")
    const f = placaDRS({ ...base, naZona: true, motivoNaLinha: "só da 3ª volta" })
    expect(f.tom).toBe("fechado"); expect(f.dica).toBe("só da 3ª volta")
    // fechou no freio: só na próxima
    expect(placaDRS({ ...base, naZona: true }).dica).toBe("só na próxima zona")
  })
  it("o motivo de cada regra", () => {
    expect(motivoSemDRS(momento({}), Infinity)).toBeNull() // treino: vale sem ninguém na frente
    expect(motivoSemDRS(momento({ regra: "livre", corrida: true }), Infinity)).toBeNull()
    expect(motivoSemDRS(momento({ corrida: true, voltaDoLider: 2 }), 0.5)).toBe("só da 3ª volta")
    expect(motivoSemDRS(momento({ corrida: true, voltaDoLider: 4 }), 0.5)).toBeNull()
    expect(motivoSemDRS(momento({ corrida: true, voltaDoLider: 4 }), 1.43)).toBe("a 1,4 s do da frente (precisa de 1 s)")
    expect(motivoSemDRS(momento({ corrida: true, voltaDoLider: 4 }), Infinity)).toBe("ninguém a 1 s à frente")
    expect(motivoSemDRS(momento({ regra: "livre", neutralizada: true }), 0)).toBe("amarela: asa fechada")
    expect(motivoSemDRS(momento({ regra: "livre" }), 0, true)).toBe("fechado no box")
  })
  it("a zona e a distância até a linha dão a volta na chegada", () => {
    const zona = { linha: 950, fim: 80 }
    expect(naZonaDRS(990, zona, 1000)).toBe(true)
    expect(naZonaDRS(40, zona, 1000)).toBe(true)
    expect(naZonaDRS(100, zona, 1000)).toBe(false)
    expect(ateALinha(900, zona, 1000, 2)).toBe(100)
  })
  it("livre: liberada na linha, abre no botão e fecha no freio", () => {
    const e = novoDRS(), zona = { linha: 100, fim: 300 }
    passoDRS(e, 95, 1000, zona, 0, false)
    passoDRS(e, 101, 1000, zona, 0, false, true, drsNaProva(momento({ regra: "livre", corrida: true })))
    expect(e.liberado).toBe(true); expect(e.aberta).toBe(false)
    expect(passoDRS(e, 110, 1000, zona, 0, true)).toBe("abre")
    expect(passoDRS(e, 120, 1000, zona, 1, false)).toBe("fecha")
  })
})
