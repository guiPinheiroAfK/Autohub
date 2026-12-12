// Drift no teclado (revisão do dono, 08/12: "o ZÊNITE parece 0 controle… não acho que o clutch
// kick esteja muito funcional"). Um jogador de teclado, só com teclas que ligam e desligam,
// entra de lado na Curva 1 do Pátio; e o clutch kick (Espaço 0,25 s com o gás no fundo) tem de
// abrir o ângulo de verdade.
import { describe, expect, it } from "vitest"
import { type CarroDef, HZ, novoCarro, velocidade } from "../carro"
import { CARROS } from "../carros"
import { AJUDAS_PADRAO, DIRECAO_DRIFT, gasDeDrift, lerTeclas, novoControle, type Teclas } from "../controle"
import { type Traseira, defDrift, escalaMotorDrift } from "../drift"
import { LICOES, PISTA_PATIO, novoTutorial, posicionar } from "../drift-tutorial"
import { novoMundo, passoMundo } from "../mundo"
import { montarPista } from "../pista"

const patio = montarPista(PISTA_PATIO)
const aj = { ...AJUDAS_PADRAO, tc: false, drift: true }
const curva1 = patio.curvas.find((c) => c.nome === "Curva 1")!
const def = (id: string) => CARROS.find((c) => c.id === id)!.def

/** Chega a `kmh`, puxa o freio de mão virando e segura o gás, corrigindo pelo ângulo (25°–45°). */
function entrarDeLado(d: CarroDef, traseira: Traseira = "media", kmh = 60) {
  const w = novoMundo(patio, defDrift(d, traseira)); w.rodouEm = Infinity
  const tu = novoTutorial(); tu.licao = LICOES.findIndex((l) => l.id === "curva"); posicionar(w, tu) // largada da lição da curva
  const ct = novoControle()
  let fase = 0, t0 = 0, deLado = 0, rodou = false
  for (let i = 0; i < 9 * HZ && !rodou; i++) {
    const c = w.carro, ang = -Math.atan2(c.vy, c.vx) * 180 / Math.PI
    const k: Teclas = { esq: false, dir: false, gas: false, freio: false, mao: false }
    if (fase === 0) { k.gas = velocidade(c) < kmh / 3.6; if (w.proj.i >= curva1.ini - 10) { fase = 1; t0 = w.t } }
    if (fase === 1) { k.mao = true; k.esq = true; if (w.t - t0 > 0.3) fase = 2 }
    if (fase === 2) {
      k.gas = true
      if (ang < 25) k.esq = true
      else if (ang > 45) k.dir = true
      if (ang > 15 && ang < 70) deLado += 1 / HZ
      rodou = ang > 110
    }
    passoMundo(w, lerTeclas(ct, k, w.carro, aj, 1 / HZ))
  }
  return { deLado, rodou }
}

/** Ângulo (graus) 0,6 s depois de soltar o Espaço, a `kmh` na `marcha`, virando com o gás no fundo. */
function angulo(d: CarroDef, kick: boolean, kmh = 50, marcha = 2) {
  const w = novoMundo(patio, defDrift(d, "media")); w.rodouEm = Infinity
  const c = w.carro; c.vx = kmh / 3.6; c.cambio.marcha = marcha
  const ct = novoControle()
  for (let i = 0; i < 1.25 * HZ; i++) {
    const t = i / HZ
    passoMundo(w, lerTeclas(ct, { esq: t > 0.3, dir: false, gas: true, freio: false, mao: false, embreagem: kick && t > 0.4 && t < 0.65 }, c, aj, 1 / HZ))
  }
  return Math.abs(Math.atan2(c.vy, c.vx)) * 180 / Math.PI
}

describe("drift no teclado", () => {
  it("o acerto de drift só tira motor de quem tem demais: o ZÊNITE fica com ~3/4", () => {
    expect(escalaMotorDrift(def("zenite"))).toBeLessThan(0.8)
    for (const c of CARROS) expect(escalaMotorDrift(c.def)).toBeLessThanOrEqual(1)
    expect(defDrift(def("zenite"), "media").inercia).toBeGreaterThan(def("zenite").inercia)
  })

  it("o pé de drift: gás inteiro de frente, alivia passando de 37°, e não mexe no zerinho devagar", () => {
    const c = novoCarro(def("kitsune")), v = 20
    const de = (graus: number, vel = v) => { const b = graus * Math.PI / 180; c.vx = vel * Math.cos(b); c.vy = vel * Math.sin(b); return gasDeDrift(c) }
    expect(de(20)).toBe(1)
    expect(de(70)).toBeCloseTo(DIRECAO_DRIFT.gasMin)
    expect(de(45)).toBeLessThan(1); expect(de(45)).toBeGreaterThan(DIRECAO_DRIFT.gasMin)
    expect(de(70, 4)).toBe(1)
  })

  it("ZÊNITE: com o gás no fundo no teclado ele entra de lado e não roda (antes rodava em 0,5 s)", () => {
    const r = entrarDeLado(def("zenite"))
    expect(r.rodou).toBe(false)
    expect(r.deLado).toBeGreaterThan(2.5)
  })

  it.each(CARROS.map((c) => [c.nome, c.def] as const))("%s: o clutch kick abre o ângulo (Espaço 0,25 s)", (_n, d) => {
    // quem já vai de lado só no gás (o ZÊNITE, 45°–50°) não precisa do tranco; os outros abrem
    const sem = angulo(d, false), sem80 = angulo(d, false, 80, 3)
    if (sem < 40) expect(angulo(d, true)).toBeGreaterThan(sem + 4)
    if (sem80 < 40) expect(angulo(d, true, 80, 3)).toBeGreaterThan(sem80 + 10)
  })

  // dono, 08/12: "o carro parece que tem sabão nas rodas… você acelera, faz clutch kick e nada,
  // o carro continua indo pro lado, mesmo lento". De lado, o giro vinha só da parte da velocidade
  // para a frente: a 70° o motor ficava na lenta na 3ª e não empurrava.
  it("de lado e devagar, o gás empurra: o motor sobe de giro e o carro não perde velocidade", () => {
    const parado = def("kitsune"), w = novoMundo(patio, defDrift(parado, "media")); w.rodouEm = Infinity
    const c = w.carro, b = 70 * Math.PI / 180, v = 30 / 3.6
    c.vx = v * Math.cos(b); c.vy = v * Math.sin(b); c.cambio.marcha = 3
    const ct = novoControle()
    for (let i = 0; i < HZ / 2; i++) passoMundo(w, lerTeclas(ct, { esq: false, dir: false, gas: true, freio: false, mao: false }, w.carro, aj, 1 / HZ))
    expect(c.cambio.rpm).toBeGreaterThan(2500)
    expect(velocidade(c) * 3.6).toBeGreaterThan(25)
  })

  // dono, 08/12: "a traseira escapa DEMAIS no ZÊNITE". Quem tem motor demais para o pneu no
  // acerto de drift ganha inércia de giro na mesma proporção: a traseira sai mais devagar.
  it("o ZÊNITE gira mais devagar no acerto de drift (inércia por kg acima dos outros)", () => {
    const porKg = (id: string) => { const d = defDrift(def(id), "media"); return d.inercia / d.massa }
    expect(porKg("zenite")).toBeGreaterThan(1.2 * porKg("kitsune"))
  })

  // dono, 08/12: "o carro voltou a ser manco". Tirar o pé no meio do drift (55°, 85 km/h, na 3ª)
  // fazia o câmbio descer para a 1ª; o gás voltava com o motor no corte e o carro perdia embalo.
  it("tirar o pé no meio do drift não joga o câmbio para a 1ª (nem deixa o motor no corte)", () => {
    const w = novoMundo(patio, defDrift(def("kitsune"), "media")); w.rodouEm = Infinity
    const c = w.carro, b = 55 * Math.PI / 180, v = 85 / 3.6
    c.vx = v * Math.cos(b); c.vy = v * Math.sin(b); c.cambio.marcha = 3; c.cambio.rpm = 5000
    const ct = novoControle()
    let corte = 0, menor = 3
    for (let i = 0; i < HZ; i++) {
      passoMundo(w, lerTeclas(ct, { esq: false, dir: false, gas: i > 0.4 * HZ, freio: false, mao: false }, c, aj, 1 / HZ))
      if (c.cambio.cortou) corte += 1 / HZ
      menor = Math.min(menor, c.cambio.marcha)
    }
    expect(menor).toBeGreaterThanOrEqual(2)
    expect(corte).toBe(0)
  })
})

