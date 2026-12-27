// O som da turbina (dono, 26/12: "mais spool e solto, menos zumbido, mais cheio"): o eixo que
// gira atrasado, o ar por cima do assobio, o flutter tirando o pé e os pipocos do turbo.
import { describe, expect, it } from "vitest"
import { ASFALTO, HZ as HZ_FISICA, novoCarro, passoCarro } from "../carro"
import { CARROS } from "../carros"
import { BLIP, FLUTTER, PIPOCOS, TURBO_SOM, flutterDoTurbo, passoDaTurbina, passoDoEixo, pipocosDoPunta, puntaTaccoNoMotor, rajadaDePipocos, somDoTurbo } from "../som"

const HZ = 60
/** Segundos até o eixo passar de `de` para perto de `para` (90 % do caminho). */
function tempo(de: number, para: number) {
  let e = de, s = 0
  while (Math.abs(para - e) > 0.1 * Math.abs(para - de) && s < 10) { e = passoDoEixo(e, para, 1 / HZ); s += 1 / HZ }
  return s
}
/** Sorteio fixo (o mesmo nos dois carros comparados). */
const fixo = (x: number) => () => x

describe("som da turbina", () => {
  it("o eixo enche em menos de um segundo e desenrola mais devagar", () => {
    const sobe = tempo(0, 1), desce = tempo(1, 0)
    expect(sobe).toBeGreaterThan(0.3); expect(sobe).toBeLessThan(0.8)
    expect(desce).toBeGreaterThan(sobe * 1.8); expect(desce).toBeLessThan(1.6)
  })

  it("o ar abre e afina com o eixo e o giro, mas largo (ar, não um tom); o assobio fica bem abaixo do ar", () => {
    const meio = somDoTurbo(0.6, 0.6, 5000, 2300, 1, 0.5), cheio = somDoTurbo(1, 1, 5000, 2300, 1, 0.5), emCima = somDoTurbo(1, 1, 7000, 2300, 1, 0.5)
    expect(cheio.centro).toBeGreaterThan(meio.centro); expect(cheio.q).toBeGreaterThan(meio.q)
    expect(emCima.hz).toBeGreaterThan(cheio.hz) // o tom sobe com a marcha (e cai na troca)
    expect(cheio.ganhoAr).toBeGreaterThan(meio.ganhoAr)
    for (const x of [meio, cheio, emCima]) { expect(x.q).toBeLessThanOrEqual(TURBO_SOM.q.max); expect(x.ganhoAssobio).toBeLessThan(x.ganhoAr * 0.1) }
    expect(TURBO_SOM.q.max).toBeLessThan(3) // os passa-bandas de Q 5,5 e 8,8 eram o zumbido
  })

  it("cruzeiro e pressão baixa: mudo", () => {
    for (const p of [0, 0.15, 0.3]) {
      const s = somDoTurbo(p, p, 5500, 2300, 0.3, 0)
      expect(s.ganhoAr).toBe(0); expect(s.ganhoAssobio).toBe(0)
    }
    expect(somDoTurbo(0.45, 0.45, 5500, 2300, 0.45, 0).ganhoAr).toBeLessThan(0.15 * somDoTurbo(1, 1, 5500, 2300, 1, 1).ganhoAr)
  })

  it("sem zumbido eterno: com a pressão parada o ar e o assobio ficam bem abaixo de enchendo", () => {
    const parado = somDoTurbo(1, 1, 6000, 2300, 1, 0), enchendo = somDoTurbo(1, 1, 6000, 2300, 1, 1)
    expect(parado.ganhoAr).toBeLessThan(0.3 * enchendo.ganhoAr)
    expect(parado.ganhoAssobio).toBeLessThan(0.4 * enchendo.ganhoAssobio)
  })

  it("tirando o pé o ar cai na hora e o assobio some; o eixo desenrolando fica baixinho", () => {
    const pe = somDoTurbo(1, 1, 6000, 2300, 1, 0), solto = somDoTurbo(1, 1, 6000, 2300, 0, 0)
    expect(solto.ganhoAr).toBeLessThan(0.15 * pe.ganhoAr); expect(solto.ganhoAr).toBeGreaterThan(0)
    expect(solto.ganhoAssobio).toBeLessThan(0.12 * pe.ganhoAssobio)
  })

  it("numa puxada de verdade (RAIJIN): enche alto, segura mais baixo, tirando o pé cai em 0,15 s e no cruzeiro cala; o flutter sai", () => {
    const d = CARROS.find((x) => x.id === "raijin")!.def, tb = d.motor.turbo!
    const c = novoCarro(d); c.vx = 55 / 3.6
    const s = { eixo: 0, enche: 0, pe: 0 }, dt = 1 / HZ
    const ar = (gas: number) => {
      for (let k = 0; k < HZ_FISICA / HZ; k++) passoCarro(c, { volante: 0, gas, freio: 0, mao: false }, ASFALTO)
      passoDaTurbina(s, c.cambio.pressao, gas, dt)
      return somDoTurbo(s.eixo, c.cambio.pressao, c.cambio.rpm, tb.entra, s.pe, s.enche, d.motor.rpmCorte)
    }
    for (let i = 0; i < 1.5 * HZ; i++) ar(0.15) // devagar: pouca pressão
    expect(ar(0.15).ganhoAr).toBe(0)
    let pico = 0
    for (let i = 0; i < 0.8 * HZ; i++) pico = Math.max(pico, ar(1).ganhoAr)
    for (let i = 0; i < 3 * HZ; i++) ar(1)
    const segura = ar(1)
    expect(c.cambio.pressao).toBeGreaterThan(0.9)
    expect(segura.ganhoAr).toBeLessThan(0.5 * pico) // pressão cheia parada: bem abaixo do encher
    const pressao = c.cambio.pressao
    for (let i = 0; i < 0.15 * HZ; i++) ar(0)
    const tirou = ar(0)
    expect(tirou.ganhoAr).toBeLessThan(0.25 * segura.ganhoAr)
    expect(tirou.ganhoAssobio).toBeLessThan(0.2 * segura.ganhoAssobio)
    expect(flutterDoTurbo(pressao, tb.entra).pulsos).toBeGreaterThanOrEqual(FLUTTER.pulsos.max - 1)
    for (let i = 0; i < 1.5 * HZ; i++) ar(0)
    for (let i = 0; i < 3 * HZ; i++) ar(0.25) // cruzeiro
    const cruzeiro = ar(0.25)
    expect(cruzeiro.ganhoAr).toBeLessThan(0.05 * segura.ganhoAr)
  })

  it("o flutter só vem com pressão e bate mais vezes com mais pressão", () => {
    expect(flutterDoTurbo(FLUTTER.limiar - 0.01, 2300).pulsos).toBe(0)
    expect(flutterDoTurbo(0, 2300).pulsos).toBe(0)
    const fraco = flutterDoTurbo(0.45, 2300), forte = flutterDoTurbo(1, 2300)
    expect(fraco.pulsos).toBeGreaterThanOrEqual(FLUTTER.pulsos.min); expect(forte.pulsos).toBe(FLUTTER.pulsos.max)
    expect(forte.pulsos).toBeGreaterThan(fraco.pulsos); expect(forte.forca).toBeGreaterThan(fraco.forca)
    expect(forte.hz).toBeGreaterThanOrEqual(12); expect(forte.hz).toBeLessThanOrEqual(18)
    expect(flutterDoTurbo(1, 4000).hz).toBeLessThan(forte.hz) // a grande bate mais devagar
  })

  it("com turbo a rajada de pipocos é maior e mais forte que no aspirado no mesmo giro", () => {
    for (const x of [0, 0.5, 1]) {
      const asp = rajadaDePipocos(7000, 7500, 0, false, fixo(x)), tur = rajadaDePipocos(7000, 7500, 0.9, true, fixo(x))
      expect(tur.length).toBeGreaterThan(asp.length)
      const media = (r: { forca: number }[]) => r.reduce((s, p) => s + p.forca, 0) / r.length
      expect(media(tur)).toBeGreaterThan(media(asp))
    }
    expect(rajadaDePipocos(7400, 7500, 1, true, fixo(1)).length).toBe(PIPOCOS.turbo.max)
    expect(rajadaDePipocos(7400, 7500, 0, false, fixo(1)).length).toBe(PIPOCOS.aspirado.max)
  })

  it("os pipocos ficam no grave, com espaço irregular, e não vêm em giro baixo", () => {
    expect(rajadaDePipocos(3000, 7500, 1, true)).toEqual([])
    const r = rajadaDePipocos(7300, 7500, 1, true)
    for (let i = 0; i < r.length; i++) {
      expect(r[i].hz).toBeGreaterThanOrEqual(PIPOCOS.hz.min); expect(r[i].hz).toBeLessThanOrEqual(PIPOCOS.hz.max)
      expect(r[i].grave).toBeGreaterThanOrEqual(60); expect(r[i].grave).toBeLessThanOrEqual(90)
      if (i > 0) { const d = r[i].em - r[i - 1].em; expect(d).toBeGreaterThanOrEqual(0.04 - 1e-9); expect(d).toBeLessThanOrEqual(0.14 + 1e-9) }
    }
  })

  it("nada vira NaN com entrada ruim", () => {
    const ruins = [NaN, Infinity, -1, 0, 2]
    for (const x of ruins) {
      expect(Number.isFinite(passoDoEixo(x, x, 1 / HZ))).toBe(true)
      for (const v of Object.values(somDoTurbo(x, x, x, x, x, x, x))) expect(Number.isFinite(v)).toBe(true)
      for (const v of Object.values(flutterDoTurbo(x, x))) expect(Number.isFinite(v)).toBe(true)
      for (const p of rajadaDePipocos(x, 7500, x, true, () => x)) for (const v of Object.values(p)) expect(Number.isFinite(v)).toBe(true)
    }
  })
})

// O punta-tacco (dono, 26/12: "o punta-taco só achei feio no Zênite"): só no V10 dele; nos outros
// a redução segue a de antes (o corte do gravado e os pipocos do giro).
describe("punta-tacco na redução", () => {
  it("só no motor do ZÊNITE", () => {
    expect(puntaTaccoNoMotor("v10")).toBe(true)
    const zenite = CARROS.find((x) => x.id === "zenite")!
    expect(puntaTaccoNoMotor(zenite.motor)).toBe(true)
    for (const c of CARROS) if (c.id !== "zenite") expect(puntaTaccoNoMotor(c.motor), c.id).toBe(false)
  })

  it("reduzindo em seguida, um pipoco só e mais baixo (não vira metralhadora)", () => {
    expect(pipocosDoPunta(3, Infinity)).toEqual({ n: 3, volume: 1 })
    expect(pipocosDoPunta(3, 0.6)).toEqual({ n: 3, volume: 1 })
    const seguido = pipocosDoPunta(3, 0.35)
    expect(seguido.n).toBe(1); expect(seguido.volume).toBeLessThan(1)
    expect(pipocosDoPunta(0, 0.35).n).toBe(0)
    // o ZÊNITE reduz a cada ~0,35 s na freada forte: cabe no respiro
    expect(BLIP.respiro).toBeGreaterThan(0.4)
  })
})
