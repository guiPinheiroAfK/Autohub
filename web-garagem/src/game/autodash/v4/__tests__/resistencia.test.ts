// Estudo 22, frente 2 (dono, 26/12: "imagina se o cara sacrifica um chassi mais duradouro, motor
// mais pika e tudo mais, porém ele tem um carro que tem 4 voltas incríveis e 4 voltas com freio 50%
// e tendo que reduzir uns 30 km/h em todas as curvas"): o freio que gasta e esquenta, o motor que
// sofre e a lataria do alívio e da gaiola, medidos com o piloto de teste nas pistas. As tabelas saem
// no console (--silent=false) e vão para o relatório da frente.
import { describe, expect, it } from "vitest"
import { ASFALTO, type CarroDef, HZ, novoCarro, passoCarro, velocidade } from "../carro"
import { CARROS } from "../carros"
import { DANO, DE_FABRICA, type Dano, MOTOR_GASTO, bater, consertar, destruido, fatorDaPastilha, fatorDoFreio, fatorDoMotor, gravidade, motorDano, novoDano, rodasRuins, tempoDeConserto, totalDano, trocarRodas } from "../dano"
import { linhaDeCorrida, perfil } from "../linha"
import { novoMundo, passoMundo, resgatar } from "../mundo"
import { comandar } from "../piloto"
import { PISTAS, montarPista } from "../pista"
import { DADOS_LATARIA, FREIOS_PREP, PESOS_PREP, PREPARACAO_ORIGINAL, type Preparacao, duracaoDaPeca, preparar } from "../preparacao"
import { querBox } from "../boxRival"
import { estadoDoCarro } from "../hud-estado"

const carroDe = (id: string) => CARROS.find((c) => c.id === id)!.def
const pistaDe = (id: string) => montarPista(PISTAS.find((q) => q.id === id)!)
const prep = (p: Partial<Preparacao>) => ({ ...PREPARACAO_ORIGINAL, ...p })
const kmh = (v: number) => v / 3.6
const pc = (x: number) => `${Math.round(x * 100)}%`

interface Volta { t: number; pastilha: number; discoMax: number; freioMin: number; freioFim: number; motor: number; forcaMotor: number; dano: Dano }

/**
 * `voltas` voltas do piloto de teste com o dano ligado (sem pneu: o freio e o motor sozinhos; as
 * batidas não contam). O piloto sabe do freio: no começo de cada volta ele refaz os pontos de freada
 * pela força que a pastilha deixa (quem sente o pedal afundar e freia antes).
 */
function correr(def: CarroDef, pista: string, voltas: number, fator = 0.95): Volta[] {
  const p = pistaDe(pista), t = linhaDeCorrida(p)
  const w = novoMundo(p, def), d = (w.carro.dano = novoDano()), dur = def.durabilidade ?? DE_FABRICA
  let v = perfil(t, def, { fator })
  const pil = { trajeto: t, alvo: (_w: unknown, i: number) => v[i] }
  const out: Volta[] = []
  let linhas = 0, parado = 0, ini = 0, discoMax = 0, freioMin = 1
  for (let q = 0; q < voltas * 300 * HZ && out.length < voltas && !destruido(d); q++) {
    const antes = w.voltaIni, cmd = comandar(w, pil)
    passoMundo(w, cmd)
    d.frente = d.traseira = d.esquerda = d.direita = 0
    discoMax = Math.max(discoMax, d.disco!); freioMin = Math.min(freioMin, fatorDoFreio(d, dur))
    parado = velocidade(w.carro) < 1.5 ? parado + 1 / HZ : 0
    if (parado > 1.5) { resgatar(w); parado = 0 }
    if (w.voltaIni === antes || w.voltaIni === null) continue
    if (++linhas >= 2) {
      out.push({ t: w.t - ini, pastilha: d.pastilha!, discoMax, freioMin, freioFim: fatorDaPastilha(d), motor: d.motorVida!, forcaMotor: fatorDoMotor(d), dano: structuredClone(d) })
      discoMax = 0; freioMin = 1
      const f = fatorDaPastilha(d)
      if (f < 1) v = perfil(t, def, { fator, freada: def.freio * 9.81 * f * 0.85 })
    }
    ini = w.t
  }
  return out
}

/**
 * Frenagem numa reta plana de `de` a `ate` km/h com o freio como está em `d` (o disco já frio, de
 * volta à reta): os metros e o km/h com que o carro passa pelo ponto em que o freio novo já chegava a
 * `ate` (o quanto ele "não para" freando no mesmo ponto).
 */
function frear(def: CarroDef, d: Dano | null, de: number, ate: number, ponto = Infinity) {
  const c = novoCarro(def)
  c.vx = kmh(de)
  if (d) { c.dano = structuredClone(d); c.dano.disco = 150 }
  let x = 0, noPonto = NaN
  for (let k = 0; k < 30 * HZ && velocidade(c) > kmh(ate); k++) {
    const x0 = c.x
    passoCarro(c, { volante: 0, gas: 0, freio: 1, mao: false }, ASFALTO)
    x += c.x - x0
    if (Number.isNaN(noPonto) && x >= ponto) noPonto = velocidade(c) * 3.6
  }
  return { m: x, noPonto: Number.isNaN(noPonto) ? ate : noPonto }
}

const CASOS = [
  { carro: "kitsune", pista: "serra-longa", de: 160, ate: 70 },
  { carro: "carcara", pista: "planalto", de: 230, ate: 90 },
] as const

describe("o freio que gasta e esquenta (estudo 22)", () => {
  const r = new Map<string, Volta[]>()
  const de = (carro: string, pista: string, k: number) => {
    const ch = `${carro} ${pista} ${k}`
    if (!r.has(ch)) r.set(ch, correr(preparar(carroDe(carro), prep({ freio: k })), pista, 8))
    return r.get(ch)!
  }

  it("a tabela: 8 voltas com cada freio", () => {
    for (const c of CASOS) {
      const def0 = carroDe(c.carro), novo = frear(def0, null, c.de, c.ate)
      const linhas: string[] = [`${c.carro} na ${c.pista}, freada de ${c.de} a ${c.ate} km/h (freio novo: ${novo.m.toFixed(1)} m)`]
      for (let k = 0; k < FREIOS_PREP.length; k++) {
        const def = preparar(def0, prep({ freio: k })), vs = de(c.carro, c.pista, k), ref = frear(def, null, c.de, c.ate)
        linhas.push(`  ${FREIOS_PREP[k].nome}:`)
        vs.forEach((v, i) => {
          const f = frear(def, v.dano, c.de, c.ate, ref.m)
          linhas.push(`    v${i + 1} ${v.t.toFixed(1)} s · pastilha ${pc(v.pastilha)} · disco máx ${v.discoMax.toFixed(0)} °C · freio mín na volta ${pc(v.freioMin)}, no fim ${pc(v.freioFim)} · freada ${f.m.toFixed(1)} m (+${(f.m - ref.m).toFixed(1)}), no ponto de sempre passa a ${f.noPonto.toFixed(0)} km/h (+${(f.noPonto - c.ate).toFixed(0)})`)
        })
      }
      console.log(linhas.join("\n"))
    }
  }, 300000)

  it("o Original quase não muda numa corrida de 8 voltas; o Leve tem 4 voltas boas e acaba fraco", () => {
    for (const c of CASOS) {
      const orig = de(c.carro, c.pista, 0), leve = de(c.carro, c.pista, 3)
      expect(orig).toHaveLength(8)
      // o de fábrica: a força inteira as 8 voltas, o disco longe do ponto de ceder
      for (const v of orig) { expect(v.freioMin).toBe(1); expect(v.discoMax).toBeLessThan(DE_FABRICA.fading - 150) }
      expect(orig[7].pastilha).toBeGreaterThan(0.8)
      // o leve: forte nas 3 primeiras (no GT, o disco quente já cede um pouco), fraco no fim
      for (const v of leve.slice(0, 3)) expect(v.freioFim).toBeGreaterThan(0.97)
      expect(leve[3].freioFim).toBeGreaterThan(0.75)
      expect(leve[leve.length - 1].freioFim).toBeLessThan(0.6)
    }
  }, 300000)

  it("o disco quente cede e volta ao esfriar; a pastilha gasta, não", () => {
    const d = novoDano(), dur = { ...DE_FABRICA, fading: 600 }
    d.disco = 750
    expect(fatorDoFreio(d, dur)).toBeCloseTo(1 - 0.45 * 150 / 250, 5)
    d.disco = 300
    expect(fatorDoFreio(d, dur)).toBe(1)
    d.pastilha = 0
    expect(fatorDoFreio(d, dur)).toBeCloseTo(0.45, 5)
  })

  it("o box troca a pastilha gasta com as rodas (+4 s) e o rival para por ela", () => {
    const d = novoDano()
    expect(rodasRuins(d)).toBe(false)
    d.pastilha = 0.2
    expect(rodasRuins(d)).toBe(true)
    expect(tempoDeConserto(d)).toBe(DANO.tempoRodas)
    expect(gravidade(d)).toBeGreaterThan(0.45)
    const c = novoCarro(carroDe("kitsune")); c.dano = d
    expect(querBox(c, 3, 8, 0)).toBe("dano")
    trocarRodas(d)
    expect(d.pastilha).toBe(1)
    // a pastilha ainda boa fica (não troca de graça na parada "só pneus")
    d.pastilha = 0.8; trocarRodas(d)
    expect(d.pastilha).toBe(0.8)
  })
})

describe("o motor que sofre (estudo 22)", () => {
  it("o forte perde força com as voltas e quebra; o de fábrica aguenta", () => {
    const linhas: string[] = []
    const casos = [["Original", prep({})], ["Estágio 3", prep({ motor: 3 })], ["Estágio 3 + turbo grande", prep({ motor: 3, turbo: 3 })]] as const
    const res: Record<string, Volta[]> = {}
    for (const [nome, p] of casos) {
      const def = preparar(carroDe("kitsune"), p), vs = correr(def, "serra-longa", 20)
      res[nome] = vs
      linhas.push(`  ${nome} (gasta ${(def.durabilidade?.motor ?? 1).toFixed(1)}×): ${vs.map((v, i) => `v${i + 1} ${pc(v.motor)}/${(v.forcaMotor * 100).toFixed(0)}% ${v.t.toFixed(1)} s`).join(" · ")}${vs.length < 20 ? ` · QUEBROU na volta ${vs.length + 1}` : ""}`)
    }
    console.log(`kitsune na serra-longa, 20 voltas: vida do motor / força\n${linhas.join("\n")}`)
    expect(res["Original"]).toHaveLength(20)
    for (const v of res["Original"]) expect(v.forcaMotor).toBe(1)
    expect(res["Estágio 3"][7].forcaMotor).toBeGreaterThan(0.97)
    const forte = res["Estágio 3 + turbo grande"]
    expect(forte[3].forcaMotor).toBeGreaterThan(0.95)
    expect(forte[7].forcaMotor).toBeLessThan(0.92)
    expect(forte.length).toBeLessThan(20) // quebrou antes da 20ª
  }, 300000)

  it("motor gasto até o fim: o carro está destruído (guincho), e o box não conserta o motor", () => {
    const d = novoDano()
    d.motorVida = 0.5
    expect(motorDano(d)).toBeCloseTo(1 - MOTOR_GASTO.perde * Math.pow(0.4 / 0.9, 1.2), 6)
    consertar(d)
    expect(d.motorVida).toBe(0.5)
    d.motorVida = 0
    expect(destruido(d)).toBe(true)
    expect(motorDano(d)).toBe(0)
  })
})

describe("a lataria: alívio mais frágil, gaiola protege (estudo 22)", () => {
  it("dano por batida e batidas até quebrar", () => {
    const linhas: string[] = []
    const ate = (lat: number, vn: number) => {
      const d = novoDano(); d.lataria = lat
      const zs = ["frente", "esquerda", "traseira", "direita"] as const
      let n = 0
      while (!destruido(d) && n < 100) bater(d, zs[n++ % 4], vn)
      return n
    }
    for (let k = 0; k < PESOS_PREP.length; k++) {
      const lat = DADOS_LATARIA[k]
      const uma = (vn: number) => { const d = novoDano(); d.lataria = lat; return bater(d, "frente", vn) }
      linhas.push(`  ${PESOS_PREP[k].nome} (×${lat}): frente a 10 m/s ${pc(uma(10))}, a 15 ${pc(uma(15))}, a 20 ${pc(uma(20))} · batidas de 15 m/s até quebrar: ${ate(lat, 15)}`)
    }
    console.log(`dano numa zona por batida (36 km/h = 10 m/s de entrada no muro)\n${linhas.join("\n")}`)
    expect(ate(DADOS_LATARIA[2], 15)).toBeLessThan(ate(1, 15))
    expect(ate(DADOS_LATARIA[3], 15)).toBeGreaterThan(ate(1, 15))
  })

  it("o carro põe a lataria da peça no dano; o de fábrica fica 1", () => {
    for (const [k, lat] of DADOS_LATARIA.entries()) {
      const c = novoCarro(preparar(carroDe("kitsune"), prep({ peso: k }))); c.dano = novoDano()
      passoCarro(c, { volante: 0, gas: 1, freio: 0, mao: false }, ASFALTO)
      expect(c.dano.lataria).toBe(lat)
      expect(totalDano(c.dano)).toBe(0)
    }
  })

  it("o golpe da batida vai para o volante e some em menos de meio segundo", () => {
    const c = novoCarro(carroDe("kitsune")); c.dano = novoDano(); c.vx = 30
    bater(c.dano, "esquerda", 18)
    expect(c.dano.golpe).toBeCloseTo(1, 5)
    expect(c.dano.golpeLado).toBe(1)
    for (let k = 0; k < HZ / 2; k++) passoCarro(c, { volante: 0, gas: 0.5, freio: 0, mao: false }, ASFALTO)
    expect(c.dano.golpe).toBe(0)
  })
})

describe("as peças novas e o texto da Garagem (estudo 22)", () => {
  it("o carro de fábrica não ganha resistência; a gaiola e o freio leve têm id próprio", () => {
    const k = carroDe("kitsune")
    expect(preparar(k, PREPARACAO_ORIGINAL)).toBe(k)
    expect(preparar(k, prep({ cambio: 1 })).durabilidade).toBeUndefined()
    const ids = new Set([preparar(k, prep({ peso: 3 })).id, preparar(k, prep({ freio: 3 })).id, preparar(k, prep({ peso: 2 })).id, preparar(k, prep({ freio: 2 })).id])
    expect(ids.size).toBe(4)
    expect(preparar(k, prep({ peso: 3 })).massa).toBeCloseTo(k.massa * 1.04, 6)
    expect(preparar(k, prep({ freio: 3 })).massa).toBeCloseTo(k.massa - 9, 6)
    // os freios de antes pesam o mesmo de antes
    expect(preparar(k, prep({ freio: 2 })).massa).toBe(k.massa)
  })

  it("a Garagem diz quanto cada peça dura", () => {
    const linhas = [
      ...FREIOS_PREP.map((p, k) => `  freio ${p.nome}: ${duracaoDaPeca("freio", k)?.t ?? "—"}`),
      ...[1, 2, 3].map((k) => `  motor ${k}: ${duracaoDaPeca("motor", k)?.t ?? "—"} · turbo ${k}: ${duracaoDaPeca("turbo", k)?.t ?? "—"}`),
      ...PESOS_PREP.map((p, k) => `  chassi ${p.nome}: ${duracaoDaPeca("peso", k)?.t ?? "—"}`),
    ]
    console.log(`o que a Garagem mostra\n${linhas.join("\n")}`)
    expect(duracaoDaPeca("freio", 3)?.bom).toBe(false)
    expect(duracaoDaPeca("freio", 1)?.bom).toBe(true)
    expect(duracaoDaPeca("peso", 3)?.bom).toBe(true)
    expect(duracaoDaPeca("cambio", 1)).toBeNull()
  })
})

describe("o estado do carro no HUD (estudo 22)", () => {
  it("freio, motor e chassi, com o aviso de cada um", () => {
    const c = novoCarro(preparar(carroDe("kitsune"), prep({ freio: 3, peso: 2 })))
    expect(estadoDoCarro(c)).toEqual([]) // sem o dano ligado, nada
    c.dano = novoDano(); c.dano.lataria = DADOS_LATARIA[2]
    expect(estadoDoCarro(c).map((l) => [l.nome, l.resta, l.aviso])).toEqual([["FREIO", 1, null], ["MOTOR", 1, null], ["CHASSI", 1, "FRÁGIL"]])
    c.dano.pastilha = 0.1; c.dano.disco = 700; c.dano.motorVida = 0
    const [f, m] = estadoDoCarro(c)
    expect(f.aviso).toBe("PASTILHA"); expect(f.resta).toBeLessThan(0.5)
    expect(m.aviso).toBe("QUEBROU"); expect(m.resta).toBe(0)
  })
})
