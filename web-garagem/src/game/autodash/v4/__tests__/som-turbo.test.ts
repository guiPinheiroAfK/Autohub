// O som da turbina (dono, 26/12: "mais spool e solto, menos zumbido, mais cheio"): o eixo que
// gira atrasado, o ar por cima do assobio, o flutter tirando o pé e os pipocos do turbo.
import { describe, expect, it } from "vitest"
import { FLUTTER, PIPOCOS, flutterDoTurbo, passoDoEixo, rajadaDePipocos, somDoTurbo } from "../som"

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

  it("o ar sobe com o eixo e a pressão, abre e afina; o assobio fica bem abaixo do ar", () => {
    const parado = somDoTurbo(0.1, 0.1, 5000, 2300, 1), meio = somDoTurbo(0.5, 0.5, 5000, 2300, 1), cheio = somDoTurbo(1, 1, 5000, 2300, 1)
    expect(meio.centro).toBeGreaterThan(parado.centro); expect(cheio.centro).toBeGreaterThan(meio.centro)
    expect(cheio.q).toBeGreaterThan(parado.q)
    expect(meio.ganhoAr).toBeGreaterThan(parado.ganhoAr); expect(cheio.ganhoAr).toBeGreaterThan(meio.ganhoAr)
    // mesmo eixo, mais pressão: mais alto
    expect(somDoTurbo(0.8, 1, 5000, 2300, 1).ganhoAr).toBeGreaterThan(somDoTurbo(0.8, 0.2, 5000, 2300, 0.2).ganhoAr)
    for (const s of [parado, meio, cheio]) expect(s.ganhoAssobio).toBeLessThan(s.ganhoAr * 0.25)
  })

  it("tirando o pé, o eixo que ainda gira segue soando (o desenrolar)", () => {
    const solto = somDoTurbo(0.7, 0, 5000, 2300, 0)
    expect(solto.ganhoAr).toBeGreaterThan(0.2 * somDoTurbo(1, 1, 5000, 2300, 1).ganhoAr)
  })

  it("a turbina grande é mais grave e mais cheia", () => {
    const p = somDoTurbo(1, 1, 6000, 2000, 1), g = somDoTurbo(1, 1, 6000, 4000, 1)
    expect(g.centro).toBeLessThan(p.centro); expect(g.hz).toBeLessThan(p.hz); expect(g.ganhoAr).toBeGreaterThan(p.ganhoAr)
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
      for (const v of Object.values(somDoTurbo(x, x, x, x, x))) expect(Number.isFinite(v)).toBe(true)
      for (const v of Object.values(flutterDoTurbo(x, x))) expect(Number.isFinite(v)).toBe(true)
      for (const p of rajadaDePipocos(x, 7500, x, true, () => x)) for (const v of Object.values(p)) expect(Number.isFinite(v)).toBe(true)
    }
  })
})
