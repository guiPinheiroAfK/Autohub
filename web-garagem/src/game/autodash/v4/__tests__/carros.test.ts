// Os carros da V4 (carros.ts, estudo 07): cada um passa nas mesmas queixas de playtest
// da sensacao.test, fecha voltas limpas com o piloto de hoje e tem o seu caráter medido.
import { describe, expect, it } from "vitest"
import { ACERTO_PADRAO } from "../acertos"
import { ASFALTO, type CarroDef, HZ, deriva, novoCarro, passoCarro, velocidade } from "../carro"
import { CARROS, CARRO_PADRAO, FAIXA_GRAVADA } from "../carros"
import { AJUDAS_PADRAO, lerTeclas, novoControle, type Teclas } from "../controle"
import { PISTA_SERRA, PISTA_TESTE, montarPista } from "../pista"
import { MOTORES_V4 } from "../som"
import { correr, linhaDeCorrida, perfil } from "./pilotos"

const T = (o: Partial<Teclas>): Teclas => ({ esq: false, dir: false, gas: false, freio: false, mao: false, ...o })
function dirigir(def: CarroDef, kmh: number, teclas: (v: number) => Teclas, dur: number) {
  const c = novoCarro(def); c.vx = kmh / 3.6
  const ct = novoControle(), psi0 = c.psi
  let dist = 0, betaMax = 0
  for (let i = 0; i < dur * HZ; i++) {
    const v = velocidade(c), t = teclas(v)
    passoCarro(c, lerTeclas(ct, t, c, AJUDAS_PADRAO, 1 / HZ), ASFALTO)
    dist += v / HZ
    betaMax = Math.max(betaMax, Math.abs(deriva(c)))
    if (t.freio && velocidade(c) < 0.3) break
  }
  return { dist, betaMax, giro: Math.abs(c.psi - psi0), c }
}
const raio = (def: CarroDef, kmh: number) => {
  const { c } = dirigir(def, kmh, (v) => T({ esq: true, gas: v < kmh / 3.6 }), 2.5)
  return velocidade(c) / c.r
}
/** Pé no fundo saindo parado: tempo até 100 km/h e a máxima em 60 s. */
function arranque(def: CarroDef) {
  const c = novoCarro(def), ct = novoControle()
  let t100 = 0, vmax = 0
  for (let i = 0; i < 60 * HZ; i++) {
    passoCarro(c, lerTeclas(ct, T({ gas: true }), c, AJUDAS_PADRAO, 1 / HZ), ASFALTO)
    const k = velocidade(c) * 3.6
    if (!t100 && k >= 100) t100 = i / HZ
    vmax = Math.max(vmax, k)
  }
  return { t100, vmax }
}
/** O Gancho: freia de 130 a 60 km/h virando e acelera de novo; a maior deriva. */
const gancho = (def: CarroDef) => {
  let fr = true
  return dirigir(def, 130, (v) => { if (v < 60 / 3.6) fr = false; return T({ esq: true, freio: fr, gas: !fr && v < 60 / 3.6 }) }, 4).betaMax
}
const por = <K extends string>(f: (d: CarroDef) => number) => Object.fromEntries(CARROS.map((c) => [c.id, f(c.def)])) as Record<K, number>

describe("carros", () => {
  it("começa no CARCARÁ, que desde 07/12 é muscle car com física própria (o acerto do laboratório segue lá)", () => {
    expect(CARRO_PADRAO).toBe(CARROS[0])
    expect(CARRO_PADRAO.id).toBe("carcara")
    expect(CARRO_PADRAO.def.id).toBe("carcara-v8")
    expect(CARRO_PADRAO.def.id).not.toBe(ACERTO_PADRAO.def.id)
  })

  it("cada carro tem recordes próprios (id do carro e da física diferentes) e um som que existe", () => {
    expect(new Set(CARROS.map((c) => c.id)).size).toBe(CARROS.length)
    expect(new Set(CARROS.map((c) => c.def.id)).size).toBe(CARROS.length)
    // só o V10 se repete: BRASA e ZÊNITE (o dono pediu o V10 no ZÊNITE, 12/12)
    const sons = CARROS.map((c) => c.motor)
    expect(sons.filter((m, i) => sons.indexOf(m) !== i)).toEqual(["v10"])
    for (const c of CARROS) expect(MOTORES_V4).toContain(c.motor)
  })

  it("o corte de cada carro fica dentro da faixa gravada do seu motor", () => {
    for (const c of CARROS) {
      const [lenta, corte] = FAIXA_GRAVADA[c.motor]!
      expect(c.def.motor.rpmCorte).toBeLessThanOrEqual(corte)
      expect(c.def.motor.rpmLenta).toBeGreaterThanOrEqual(lenta - 100)
    }
  })

  it("a forma que a física, a sombra e a batida leem está no CarroDef", () => {
    for (const { def } of CARROS) {
      expect(def.largura).toBeGreaterThan(1.6); expect(def.largura).toBeLessThan(2.2)
      expect(def.comprimento).toBeGreaterThan(def.a + def.b + 1)
      expect(def.comprimento).toBeLessThan(5)
    }
  })

  it("o câmbio nasce na lenta do motor do carro", () => {
    for (const { def } of CARROS) expect(novoCarro(def).cambio.rpm).toBe(def.motor.rpmLenta)
  })

  describe.each(CARROS.map((c) => [c.nome, c.def] as const))("%s", (_n, def) => {
    it("freia de 100 a 0 em menos de 33 m, reto", () => {
      const r = dirigir(def, 100, () => T({ freio: true }), 6)
      expect(r.dist).toBeLessThan(33)
      expect(r.betaMax).toBeLessThan(0.02)
    })
    it("vira freando sem rodar", () => {
      const r = dirigir(def, 100, () => T({ freio: true, esq: true }), 1.5)
      expect(r.giro).toBeGreaterThan((25 * Math.PI) / 180)
      expect(r.betaMax).toBeLessThan(0.2)
    })
    it("tirar o pé na curva rápida não roda", () => {
      expect(dirigir(def, 150, () => T({ esq: true }), 1.5).betaMax).toBeLessThan(0.25)
    })
  })

  // o piloto de hoje é 4–6 s mais lento que o dono: "pilotável" é fechar limpo a 84 e 92%
  const voltas: Record<string, number> = {}
  describe.each(CARROS.flatMap((c) => [PISTA_SERRA, PISTA_TESTE].flatMap((pd) => [0.84, 0.92].map((f) => [c.nome, pd.nome, f, c.id, pd] as const))))(
    "%s fecha %s limpa com o piloto a %s", (_n, _p, fator, id, pd) => {
      it("duas voltas lançadas válidas", () => {
        const def = CARROS.find((c) => c.id === id)!.def
        const p = montarPista(pd), t = linhaDeCorrida(p), v = perfil(t, def, { fator })
        const r = correr(p, def, { trajeto: t, alvo: (_w, i) => v[i] })
        expect(r.tempos).toHaveLength(2)
        expect(r.invalidas).toBe(0)
        voltas[`${id}:${pd.id}:${fator}`] = r.melhor
      })
    })

  it("ritmo: o protótipo ZÊNITE anda mais de 4 s à frente dos GT na Serra (o empate dos GT é o balanco.test)", () => {
    for (const f of [0.84, 0.92]) {
      const s = (id: string) => voltas[`${id}:${PISTA_SERRA.id}:${f}`]
      expect(s("zenite") + 4).toBeLessThan(Math.min(s("carcara"), s("tormenta")))
    }
  })

  it("o caráter aparece medido", () => {
    const a = por((d) => arranque(d).t100), vmax = por((d) => arranque(d).vmax), r160 = por((d) => raio(d, 160)), g = por(gancho)
    // ZÊNITE: a curva rápida mais fechada e o melhor 0–100
    expect(r160.zenite).toBeLessThan(Math.min(r160.carcara, r160.tormenta) - 5)
    expect(a.zenite).toBeLessThan(Math.min(a.carcara, a.tormenta))
    // TORMENTA: o muscle car de pista faz a curva rápida mais fechada que o CARCARÁ
    expect(r160.tormenta).toBeLessThan(r160.carcara - 5)
    // CARCARÁ: o muscle car da reta tem a maior máxima e a traseira que mais mexe no Gancho
    expect(vmax.carcara).toBeGreaterThan(Math.max(vmax.tormenta, vmax.zenite) + 8)
    expect(g.carcara).toBeGreaterThan(Math.max(g.tormenta, g.zenite) + 0.04)
  })
})
