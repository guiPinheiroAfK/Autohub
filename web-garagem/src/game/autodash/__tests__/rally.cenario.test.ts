// Modo rally (Fase 18): navegador, lama, parciais e penalidades no engine real.
import { describe, expect, it } from "vitest"
import { SEG_LEN } from "../data"
import { MODOS } from "../modes/registro"
import { circuitById, montarCircuito, validarCircuito } from "../world/circuits"
import { RALLY, PISTA_RALLY, aderenciaRally, chamadaDaCurva, grauDaCurva, lerRally, novoRally } from "../modes/rally"
import { medalhaDe } from "../modes/contrarrelogio"
import { runScenario } from "./harness"

/** Piloto automático de terra: segura a faixa e freia nas fechadas, como nos outros modos. */
async function etapa(preparar: (eng: any) => void, passo: (eng: any, t: number) => boolean | void, freio = 5, vFreio = 190) {
  const { update } = await import("../sim/update")
  const { modoById } = await import("../modes/registro")
  await runScenario(5, 31, () => {}, (i, eng) => {
    if (i !== 4) return
    eng.cfg.carIdx = 0; eng.modoCorrida = "rally"
    preparar(eng)
    modoById("rally").iniciar(eng)
    let t = 0
    for (let q = 0; q < 60 * 400; q++) {
      eng.immuneT = 10
      eng.keys.clear()
      if (eng.state === "racing") {
        t += 1 / 60
        const idx = Math.floor(eng.position / SEG_LEN)
        let curva = 0
        for (let n = 5; n < 45; n++) curva = Math.max(curva, Math.abs(eng.segments[(idx + n) % eng.segments.length].curve))
        eng.keys.add(curva >= freio && eng.speed > vFreio ? "s" : "w")
        if (eng.playerX > -0.15) eng.keys.add("a"); else if (eng.playerX < -0.35) eng.keys.add("d")
      }
      update(eng, 1 / 60)
      if (passo(eng, t) === false || eng.state === "raceresult") break
    }
  })
}

describe("circuito do rally", () => {
  it("é válido, sem atalho, com três poças de lama e tempo-base por trecho nomeado", () => {
    const def = circuitById(PISTA_RALLY)!
    expect(def).toBeTruthy()
    expect(validarCircuito(def)).toEqual([])
    const m = montarCircuito(def)
    expect(m.lamas).toHaveLength(3)
    expect(def.ramais).toHaveLength(0)
    expect(def.par, "par por trecho nomeado").toHaveLength(m.trechos.length)
  })
  it("está no registro, fora das salas online", () => {
    const m = MODOS.find((x) => x.id === "rally")!
    expect(m.online).toBe(false)
    expect(m.bots).toBe(false)
  })
})

describe("navegador (regras puras)", () => {
  it("o grau vai de 1 (grampo) a 6 (quase reta) e cresce quando a curva abre", () => {
    expect(grauDaCurva(6.6)).toBe(1)
    expect(grauDaCurva(-6)).toBe(1)
    expect(grauDaCurva(4)).toBe(3)
    expect(grauDaCurva(1.6)).toBe(6)
    const g = [6, 5, 4, 3, 2.2, 1.6].map(grauDaCurva)
    expect(g).toEqual([...g].sort((a, b) => a - b))
  })
  it("canta lado e o aperto máximo da curva à frente, e ignora a reta", () => {
    const reta = Array.from({ length: 200 }, () => ({ curve: 0 }))
    expect(chamadaDaCurva(reta, 0)).toBeNull()
    const segs = reta.map(() => ({ curve: 0 }))
    for (let i = 70; i < 90; i++) segs[i].curve = -4.4 // esquerda, fecha no meio
    const c = chamadaDaCurva(segs, 0)!
    expect(c.lado).toBe(-1)
    expect(c.grau).toBe(grauDaCurva(-4.4))
  })
  it("a terra e a lama seguram menos que o asfalto", () => {
    const eng: any = { rally: novoRally(PISTA_RALLY, 0) }
    expect(aderenciaRally(eng)).toBe(RALLY.gripTerra)
    eng.rally.naLama = true
    expect(aderenciaRally(eng)).toBe(RALLY.gripLama)
    expect(aderenciaRally({ rally: null } as any)).toBe(1)
    expect(RALLY.gripLama).toBeLessThan(RALLY.gripTerra)
    expect(RALLY.gripTerra).toBeLessThan(1)
  })
})

describe("rally no engine real", () => {
  it("fecha a etapa sem trânsito, com parciais por trecho, e as medalhas são alcançáveis", async () => {
    const f = { trans: 0, estado: "", clima: "", parciais: [] as number[], penal: 0, saidas: 0, final: null as number | null, lama: false, chamou: false, tempo: 0, recorde: false, salvo: 0 }
    await etapa(() => {}, (eng) => {
      const d = eng.rally
      f.trans = Math.max(f.trans, eng.traffic.length)
      f.estado = eng.state; f.clima = eng.clima
      f.parciais = d.parciais.map((p: any) => p.tempo); f.penal = d.penal; f.saidas = d.saidas; f.final = d.final
      f.lama = f.lama || d.naLama; f.chamou = f.chamou || !!d.chamada; f.tempo = d.t; f.recorde = d.recorde; f.salvo = lerRally(PISTA_RALLY, 0)?.tempo ?? 0
    })
    if (process.env.MEDIDAS) console.log("rally:", JSON.stringify({ ...f, parciais: f.parciais.map((p) => +p.toFixed(2)) }))
    expect(f.trans).toBe(0)
    expect(f.clima).toBe("limpo")
    expect(f.estado).toBe("raceresult")
    expect(f.lama).toBe(true)
    expect(f.chamou).toBe(true)
    const def = circuitById(PISTA_RALLY)!
    expect(f.parciais).toHaveLength(montarCircuito(def).trechos.length)
    expect(f.final).not.toBeNull()
    expect(f.final!).toBeCloseTo(f.tempo + f.penal, 5)
    expect(f.recorde).toBe(true)
    expect(f.salvo).toBeCloseTo(f.final!, 5)
    // o piloto automático (que escorrega na terra e paga penalidade) leva ao menos o bronze
    expect(medalhaDe(def, 0, f.final!)).not.toBeNull()
  }, 120_000)

  it("sair da pista soma penalidade e a prova segue (sem reset)", async () => {
    const f = { penal: 0, saidas: 0, estado: "", final: null as number | null }
    await etapa(() => {}, (eng, t) => {
      const d = eng.rally
      if (t > 6 && t < 6.2) eng.playerX = 1.4 // joga o carro na grama
      f.penal = d.penal; f.saidas = d.saidas; f.estado = eng.state; f.final = d.final
    })
    expect(f.saidas).toBeGreaterThanOrEqual(1)
    expect(f.penal).toBeGreaterThanOrEqual(RALLY.penFora)
    expect(f.estado).toBe("raceresult")
    expect(f.final).not.toBeNull()
  }, 120_000)

  it("andar devagar estoura o tempo-base dos trechos e soma segundos ao final", async () => {
    const f = { estouros: 0, penal: 0, tempo: 0, final: null as number | null }
    await etapa(() => {}, (eng) => {
      const d = eng.rally
      f.estouros = d.parciais.filter((p: any) => p.estouro > 0).length
      f.penal = d.penal; f.tempo = d.t; f.final = d.final
    }, 0, 100) // freia sempre que passa de 100 km/h
    expect(f.estouros).toBeGreaterThanOrEqual(3)
    expect(f.penal).toBeGreaterThan(2)
    expect(f.final!).toBeCloseTo(f.tempo + f.penal, 5)
  }, 120_000)
})
