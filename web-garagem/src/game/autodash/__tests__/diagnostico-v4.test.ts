// Medidas do diagnóstico da V4 (docs/specs/autodash/DIAGNOSTICO-V4.md).
//
// Não é teste de regra: roda o engine REAL com pilotos diferentes e imprime
// tabelas. Só roda quando pedido, para não pesar no `npm test`:
//   MEDIDAS=1 npx vitest run diagnostico-v4
import { describe, it } from "vitest"
import { CARS, KMH2UPS, ROAD_WIDTH, SEG_LEN } from "../data"
import { CIRCUITS, montarCircuito, type CircuitDef } from "../world/circuits"
import { runScenario } from "./harness"

const DT = 1 / 60
const U_POR_M = KMH2UPS * 3.6 // unidades de mundo por metro
const PISTAS = CIRCUITS.map((c, i) => ({ c, i })).filter(({ c }) => ["anel-shibuya", "serra-do-pier", "marginal-neon", "pico-do-dragao"].includes(c.id))

interface Piloto {
  alvo: (idx: number, segs: { curve: number }[]) => number // faixa desejada
  freia: (curvaAFrente: number, v: number) => boolean
  shift?: boolean
  semCurva?: boolean // pista reta: limite inferior da volta
}

interface Volta { melhor: number; foraS: number; freioS: number; vMin: number }

const curvaMax = (segs: { curve: number }[], idx: number, de: number, ate: number) => {
  let m = 0
  for (let n = de; n < ate; n++) { const c = segs[(idx + n) % segs.length].curve; if (Math.abs(c) > Math.abs(m)) m = c }
  return m
}

async function correr(pista: number, carIdx: number, p: Piloto): Promise<Volta> {
  const { update } = await import("../sim/update")
  const { modoById } = await import("../modes/registro")
  const out: Volta = { melhor: NaN, foraS: 0, freioS: 0, vMin: 999 }
  await runScenario(5, 31, () => {}, (i, eng) => {
    if (i !== 4) return
    eng.cfg.carIdx = carIdx; eng.modoCorrida = "tempo"; eng.raceVoltas = 3; eng.racePista = pista + 1
    modoById("tempo").iniciar(eng)
    eng.ramais = []
    eng.obstacles = []
    const reais = eng.segments.map((s: { curve: number }) => ({ curve: s.curve }))
    if (p.semCurva) for (const s of eng.segments) s.curve = 0
    for (let q = 0; q < 60 * 300; q++) {
      eng.immuneT = 10
      eng.keys.clear()
      if (eng.state === "racing") {
        const idx = Math.floor(eng.position / SEG_LEN)
        const freia = p.freia(Math.abs(curvaMax(reais, idx, 5, 45)), eng.speed)
        eng.keys.add(freia ? "s" : "w")
        const alvo = p.alvo(idx, reais)
        if (eng.playerX > alvo + 0.05) eng.keys.add("a"); else if (eng.playerX < alvo - 0.05) eng.keys.add("d")
        const aqui = reais[(idx + 4) % reais.length].curve
        if (p.shift && Math.abs(aqui) > 2) { eng.keys.add("shift"); eng.keys.delete("a"); eng.keys.delete("d"); eng.keys.add(aqui > 0 ? "d" : "a") }
        if (eng.contrarrelogio?.voltas > 0) {
          if (Math.abs(eng.playerX) > 1.05) out.foraS += DT
          if (freia) out.freioS += DT
          out.vMin = Math.min(out.vMin, eng.speed)
        }
      }
      update(eng, DT)
      if (eng.state === "raceresult" || eng.race?.finished) break
    }
    out.melhor = Math.min(...(eng.contrarrelogio?.tempos ?? []))
  })
  return out
}

const nunca = () => false
const simples = (c: number, v: number) => c >= 5 && v > 190
const fixa = (x: number) => () => x
/** Linha clássica: fora na entrada, dentro no miolo, fora na saída. */
const linha = (idx: number, segs: { curve: number }[]) => {
  const aqui = segs[(idx + 4) % segs.length].curve
  if (Math.abs(aqui) > 1.5) return Math.sign(aqui) * 0.75
  const vem = curvaMax(segs, idx, 5, 90)
  return Math.abs(vem) > 1.5 ? -Math.sign(vem) * 0.75 : 0
}

const PILOTOS: Record<string, Piloto> = {
  "pista reta (limite inferior)": { alvo: fixa(0), freia: nunca, semCurva: true },
  "autopiloto dos testes": { alvo: fixa(-0.25), freia: simples },
  "faixa esquerda -0,6": { alvo: fixa(-0.6), freia: simples },
  "faixa direita +0,6": { alvo: fixa(0.6), freia: simples },
  "linha fora-dentro-fora": { alvo: linha, freia: simples },
  "linha ao contrário": { alvo: (i, s) => -linha(i, s), freia: simples },
  "nunca freia, meio": { alvo: fixa(0), freia: nunca },
  "nunca freia, linha": { alvo: linha, freia: nunca },
  "nunca freia, Shift em toda curva": { alvo: fixa(0), freia: nunca, shift: true },
}

describe.runIf(process.env.MEDIDAS)("diagnóstico V4", () => {
  it("geometria: raio, duração e aceleração lateral das curvas desenhadas", () => {
    console.log(`1 m = ${U_POR_M.toFixed(0)} u; segmento ${(SEG_LEN / U_POR_M).toFixed(2)} m; pista ${(2 * ROAD_WIDTH / U_POR_M).toFixed(1)} m de largura`)
    for (const c of CIRCUITS as CircuitDef[]) {
      const { segments } = montarCircuito(c)
      // o desenho soma `curve` ao deslocamento por segmento: curvatura = curve / SEG_LEN²
      const raio = (k: number) => SEG_LEN * SEG_LEN / Math.abs(k) / U_POR_M
      const blocos: { max: number; n: number }[] = []
      let giro = 0
      for (let i = 0; i < segments.length; i++) {
        const k = segments[i].curve
        giro += k / SEG_LEN
        const ant = i ? segments[i - 1].curve : 0
        if (Math.abs(k) > 0.5) {
          if (Math.abs(ant) <= 0.5 || Math.sign(ant) !== Math.sign(k)) blocos.push({ max: 0, n: 0 })
          const b = blocos[blocos.length - 1]; b.max = Math.max(b.max, Math.abs(k)); b.n++
        }
      }
      const dur = blocos.map((b) => b.n * SEG_LEN / (200 * KMH2UPS)).sort((a, b) => a - b)
      const pior = Math.max(...blocos.map((b) => b.max))
      const g = (200 / 3.6) ** 2 / raio(pior) / 9.81
      console.log(`${c.id}: ${(segments.length * SEG_LEN / U_POR_M).toFixed(0)} m, ${blocos.length} curvas, duração a 200 km/h min ${dur[0].toFixed(2)} mediana ${dur[dur.length >> 1].toFixed(2)} máx ${dur[dur.length - 1].toFixed(2)} s; raio mínimo ${raio(pior).toFixed(1)} m = ${g.toFixed(0)} g a 200; giro líquido ${(giro * 180 / Math.PI).toFixed(0)}°`)
    }
  })

  it("força lateral: até que velocidade o volante segura cada curva", () => {
    const seguraAte = (c: number, grip: number) => {
      for (let v = 60; v <= 300; v++) {
        const maxSteer = (0.95 + grip * 0.85) * (1 - 0.38 * Math.min(1, v / 240)) * (0.35 + 0.65 * Math.min(1, v / 55))
        if (c * Math.pow(v / 240, 2.2) * (0.42 - grip * 0.22) > maxSteer) return v
      }
      return 999
    }
    for (const id of ["gt", "muscle", "ninja", "apex", "kaiju", "roadster"]) {
      const s = CARS.find((x) => x.id === id)!
      console.log(`${id} (grip ${s.grip}, máx ${s.topSpeed}): ` + [3, 4, 5, 6, 6.9].map((c) => { const v = seguraAte(c, s.grip); return `c${c}: ${v > s.topSpeed ? "nunca pede freio" : `${v} km/h`}` }).join(" | "))
    }
  })

  it("pilotos: o que muda o tempo de volta", async () => {
    for (const { c, i } of PISTAS) {
      for (const carro of [0, 1]) {
        const linhas: string[] = []
        for (const [nome, p] of Object.entries(PILOTOS)) {
          const r = await correr(i, carro, p)
          linhas.push(`  ${nome.padEnd(34)} ${r.melhor.toFixed(2)} s | fora ${r.foraS.toFixed(1)} s | freio ${r.freioS.toFixed(1)} s | v mín ${r.vMin.toFixed(0)}`)
        }
        console.log(`${c.id} / ${CARS[carro].id}\n${linhas.join("\n")}`)
      }
    }
  }, 600_000)

  it("freada: varredura do ponto e da velocidade", async () => {
    for (const { c, i } of PISTAS) {
      const l: string[] = []
      for (const v of [130, 150, 170, 190, 200, 210, 220, 230]) {
        const r = await correr(i, 0, { alvo: linha, freia: (k, s) => k >= 5 && s > v })
        l.push(`${v}: ${r.melhor.toFixed(2)} (fora ${r.foraS.toFixed(1)})`)
      }
      console.log(`${c.id} freia nas fechadas até X km/h: ${l.join(" | ")}`)
    }
  }, 600_000)

  // Contraprova: pista como o jogador pega (ramais, cones e colisão ligados) e um
  // piloto que nunca freia, só busca o meio, e enxerga a própria posição com atraso.
  it("contraprova: nunca frear, com reação humana, em todos os carros", async () => {
    const { update } = await import("../sim/update")
    const { modoById } = await import("../modes/registro")
    const { medalhaDe, temposDeMedalha } = await import("../modes/contrarrelogio")
    for (const atraso of [0, 0.15, 0.25, 0.35]) {
      for (const { c, i } of PISTAS) {
        const l: string[] = []
        for (let carro = 0; carro < 12; carro++) {
          let melhor = NaN, fora = 0
          await runScenario(5, 31, () => {}, (q0, eng) => {
            if (q0 !== 4) return
            eng.cfg.carIdx = carro; eng.modoCorrida = "tempo"; eng.raceVoltas = 3; eng.racePista = i + 1
            modoById("tempo").iniciar(eng)
            const visto: number[] = []
            for (let q = 0; q < 60 * 200; q++) {
              eng.keys.clear()
              if (eng.state === "racing") {
                visto.push(eng.playerX)
                const x = visto[Math.max(0, visto.length - 1 - Math.round(atraso * 60))]
                eng.keys.add("w")
                if (x > 0.12) eng.keys.add("a"); else if (x < -0.12) eng.keys.add("d")
                if (eng.contrarrelogio?.voltas > 0 && Math.abs(eng.playerX) > 1.05) fora += DT
              }
              update(eng, DT)
              if (eng.state === "raceresult" || eng.race?.finished) break
            }
            melhor = Math.min(...(eng.contrarrelogio?.tempos ?? []))
          })
          l.push(`${CARS[carro].id} ${melhor.toFixed(1)} ${medalhaDe(c, carro, melhor) ?? "-"}${fora > 0.05 ? ` (fora ${fora.toFixed(1)})` : ""}`)
        }
        console.log(`atraso ${atraso * 1000} ms, ${c.id} (ouro do gt: ${temposDeMedalha(c, 0)[0].tempo.toFixed(1)}): ${l.join(" | ")}`)
      }
    }
  }, 600_000)

  it("rally e drift: o piloto mais preguiçoso possível", async () => {
    const { update } = await import("../sim/update")
    const { modoById } = await import("../modes/registro")
    const { medalhaDrift } = await import("../modes/drift")
    for (const [modo, shift] of [["rally", false], ["drift", true]] as const) {
      for (const carro of [0, 1, 4]) {
        await runScenario(5, 31, () => {}, (q0, eng) => {
          if (q0 !== 4) return
          eng.cfg.carIdx = carro; eng.modoCorrida = modo; eng.raceVoltas = 1
          modoById(modo).iniciar(eng)
          let t = 0, fora = 0
          for (let q = 0; q < 60 * 200; q++) {
            eng.keys.clear()
            if (eng.state === "racing") {
              t += DT
              eng.keys.add("w")
              if (shift) eng.keys.add("shift")
              if (eng.playerX > 0.12) eng.keys.add("a"); else if (eng.playerX < -0.12) eng.keys.add("d")
              if (Math.abs(eng.playerX) > 1.05) fora += DT
            }
            update(eng, DT)
            if (eng.state === "raceresult" || eng.race?.finished) break
          }
          const d = eng.driftModo
          console.log(`${modo} / ${CARS[carro].id}: ${t.toFixed(1)} s, fora ${fora.toFixed(1)} s` + (d ? `, ${d.total} pts, ${medalhaDrift(d.total, 1) ?? "sem medalha"}` : `, referência ${CIRCUITS.find((c) => c.id === eng.pistaId)?.referencia}`))
        })
      }
    }
  }, 600_000)
})
