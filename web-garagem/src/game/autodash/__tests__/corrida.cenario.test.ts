// Playtest 01/12: níveis da corrida com bots (race/niveis.ts) e o modo
// espectador (modes/espectador.ts), no engine real.
import { describe, expect, it } from "vitest"
import { SEG_LEN, CARS } from "../data"
import { NIVEIS_CORRIDA, ritmoDoNivel } from "../race/niveis"
import { ESPECTADOR } from "../modes/espectador"
import { runScenario } from "./harness"

interface Volta { eu: number; bots: number[] }

/**
 * Entra na corrida pelo menu e depois avança só a simulação (sem desenhar): um
 * piloto automático de pista limpa (não colide, segura a faixa, freia nas curvas
 * fechadas) dá uma volta. Devolve os tempos de chegada.
 */
async function umaVolta(nivel: number, aoChegar?: (eng: any, update: (e: any, dt: number) => void) => void, fracao?: number, semente = 21): Promise<Volta> {
  const { update } = await import("../sim/update")
  const { startRace } = await import("../modes/race")
  const volta: Volta = { eu: 0, bots: [] }
  await runScenario(40, semente, (i, api) => {
    if (i === 2) api.tap("c")
    if (i === 20) api.tap("Enter")
  }, (i, eng) => {
    if (i !== 39) return
    // refaz a largada com uma volta, o nível pedido e o circuito 1
    eng.cfg.nivelCorrida = nivel; eng.cfg.carIdx = 0
    eng.raceVoltas = 1; eng.raceBots = 3; eng.racePista = 1
    eng.race = (eng.race.constructor as any).soloComBots("EU", 1, 3, ritmoDoNivel({ ...NIVEIS_CORRIDA[nivel], ...(fracao ? { fracao } : {}) }, CARS[0]), 1)
    startRace(eng, eng.race.cfg.seed)
    const chegou = new Map<string, number>()
    let t = 0
    for (let q = 0; q < 60 * 240 && chegou.size < 4; q++) {
      eng.immuneT = 10
      if (eng.state === "racing") {
        const idx = Math.floor(eng.position / SEG_LEN)
        let curva = 0
        for (let n = 5; n < 45; n++) curva = Math.max(curva, Math.abs(eng.segments[(idx + n) % eng.segments.length].curve))
        const freia = curva >= 5 && eng.speed > 190
        eng.keys.clear()
        if (!freia) eng.keys.add("w"); else eng.keys.add("s")
        if (eng.playerX > -0.15) eng.keys.add("a"); else if (eng.playerX < -0.35) eng.keys.add("d")
        t += 1 / 60
      }
      update(eng, 1 / 60)
      if (eng.race.finished && !chegou.has("eu")) { chegou.set("eu", t); aoChegar?.(eng, update); if (aoChegar) break }
      for (const r of eng.race.rivais) if (r.finished && !chegou.has(r.id)) chegou.set(r.id, t)
      if (eng.state === "raceresult") break
    }
    volta.eu = chegou.get("eu") ?? Infinity
    volta.bots = eng.race.rivais.map((r: any) => chegou.get(r.id) ?? Infinity).sort((a: number, b: number) => a - b)
  })
  return volta
}

describe("níveis da corrida com bots", () => {
  // um piloto só tem sorte e azar de trânsito: vale a média de várias largadas
  it("quanto mais difícil, mais rápidos os bots; no difícil eles andam junto da pista limpa", async () => {
    const media = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length
    const bots: number[] = [], eu: number[] = []
    for (let n = 0; n < NIVEIS_CORRIDA.length; n++) {
      const tempos: number[] = []
      for (const semente of [21, 22, 23, 24, 25, 26]) {
        const v = await umaVolta(n, undefined, undefined, semente)
        tempos.push(...v.bots); eu.push(v.eu)
      }
      bots.push(media(tempos))
    }
    if (process.env.MEDIDAS) console.log(`pista limpa ${media(eu).toFixed(2)} s | média dos bots: ${bots.map((b, n) => `${NIVEIS_CORRIDA[n].nome} ${b.toFixed(2)}`).join("  ")}`)
    // cada degrau é mais rápido que o anterior
    for (let n = 1; n < bots.length; n++) expect(bots[n]).toBeLessThan(bots[n - 1] - 0.5)
    // o piloto automático atravessa o trânsito, não usa nitro nem atalho (com nitro: ~30,0 s contra 31,6)
    const limpa = media(eu)
    expect(bots[0]).toBeGreaterThan(limpa + 1)     // fácil: dá folga
    expect(Math.abs(bots[1] - limpa)).toBeLessThan(2) // médio: disputa
    expect(bots[2]).toBeLessThan(limpa - 1.5)      // difícil: exige nitro e linha
    expect(bots[3]).toBeLessThan(limpa - 2.5)      // insano: exige tudo
    expect(bots[3]).toBeGreaterThan(limpa - 5)     // ...mas não é impossível: com nitro o automático faz ~1,6 s a menos, e há atalhos
  }, 240_000)
})

describe("espectador", () => {
  it("depois da chegada a câmera segue um rival que corre, troca com ← → e não dá game over", async () => {
    const visto = { alvos: new Set<string>(), longe: 0, estados: new Set<string>(), velocidade: 0 }
    // bots bem lentos e uma volta: o piloto automático chega com os três ainda correndo
    await umaVolta(0, (eng, update) => {
      for (let q = 0; q < 60 * 6 && eng.state === "racing"; q++) {
        eng.keys.clear()
        update(eng, 1 / 60)
        visto.estados.add(eng.state)
        if (eng.raceSpectT > ESPECTADOR.depois + 0.3 && eng.espectando) {
          const alvo = eng.race.rivais.find((r: any) => r.id === eng.espectando)
          if (alvo && !alvo.finished) {
            visto.alvos.add(alvo.id)
            // a câmera está no carro dele (a menos de meio segmento além da distância da lente)
            const dz = ((alvo.z - eng.position) % eng.trackLen + eng.trackLen) % eng.trackLen
            visto.longe = Math.max(visto.longe, dz)
            visto.velocidade = Math.max(visto.velocidade, eng.speed)
          }
        }
        if (q === 60 * 4) eng.onKeyDown({ key: "ArrowRight", preventDefault() {} })
      }
    }, 0.55)
    expect(visto.alvos.size).toBeGreaterThanOrEqual(2)
    expect(visto.longe).toBeLessThan(1200)
    expect(visto.velocidade).toBeGreaterThan(80)
    expect(visto.estados.has("gameover")).toBe(false)
  }, 120_000)
})
