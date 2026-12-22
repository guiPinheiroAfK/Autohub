// O safety car (safetycar.ts): entra à frente do líder, anda calmo pela linha, fica ao menos
// quase uma volta com a fila, entra pela pit lane e a corrida volta quando o líder cruza a linha.
import { describe, expect, it } from "vitest"
import { novasBandeiras, passoBandeiras } from "../bandeiras"
import { CARRO_TESTE } from "../carro"
import { linhaGuardada, perfilGuardado } from "../linha"
import { PISTAS, montarPista, projetar } from "../pista"
import { SAFETY_CAR, chamarSafetyCar, comandaACorrida, naPistaSC, novoSafetyCar, passoSafetyCar } from "../safetycar"

const comPit = PISTAS.map((d) => montarPista(d)).find((p) => p.pit)!

describe("safety car", () => {
  it("entra à frente do líder e anda calmo, colado na linha de corrida", () => {
    const p = comPit, t = linhaGuardada(p), perfil = perfilGuardado(t, CARRO_TESTE, 1), sc = novoSafetyCar(CARRO_TESTE)
    expect(comandaACorrida(sc)).toBe(false)
    chamarSafetyCar(sc, p, t, 100, 1000, 60)
    expect(sc.s).toBeCloseTo(100 + SAFETY_CAR.frente, 6)
    expect(sc.v).toBe(SAFETY_CAR.teto)
    expect(naPistaSC(sc)).toBe(true)
    let lider = { s: 100, m: 1000 }
    for (let k = 0; k < 60 * 30; k++) {
      passoSafetyCar(sc, p, t, perfil, p.pit, lider, 1 / 60)
      lider = { s: (lider.s + 20 / 60) % p.comprimento, m: lider.m + 20 / 60 }
      expect(sc.v).toBeLessThanOrEqual(SAFETY_CAR.teto + 1e-9); expect(sc.v).toBeGreaterThanOrEqual(SAFETY_CAR.piso - 1e-9)
      expect(Math.abs(sc.proj.lado)).toBeLessThan(p.meia) // na pista
      // onde os rivais o enxergam bate com onde ele está desenhado (antes se perdia a 180 m)
      if (k % 60 === 0) {
        const q = projetar(p, sc.carro.x, sc.carro.y)
        expect(Math.min(Math.abs(q.s - sc.proj.s), p.comprimento - Math.abs(q.s - sc.proj.s))).toBeLessThan(3)
        expect(Math.abs(q.lado - sc.proj.lado)).toBeLessThan(0.6)
      }
    }
    expect(sc.fase).toBe("pista") // a pista não ficou limpa: segue na frente
  })

  it("com a pista limpa e a fila feita, entra pela pit lane; a relargada é quando o líder cruza a linha", () => {
    const p = comPit, L = p.comprimento, pit = p.pit!, t = linhaGuardada(p), perfil = perfilGuardado(t, CARRO_TESTE, 1), sc = novoSafetyCar(CARRO_TESTE)
    chamarSafetyCar(sc, p, t, 0, 0, 30)
    sc.limpa = true
    const eventos: string[] = []
    let lider = { s: 0, m: 0 }, naPit = false
    for (let k = 0; k < 60 * 600 && sc.fase !== "fora"; k++) {
      const ev = passoSafetyCar(sc, p, t, perfil, pit, lider, 1 / 60)
      if (ev) eventos.push(ev)
      if (sc.naPit) naPit = true
      // o líder vem logo atrás dele (60 m), e depois que ele sai segue no mesmo passo
      const m = naPistaSC(sc) ? sc.m - 60 : lider.m + 30 / 60
      lider = { s: ((m % L) + L) % L, m }
    }
    expect(eventos[0]).toBe("entra"); expect(eventos.at(-1)).toBe("verde")
    expect(naPit).toBe(true)
    expect(sc.fase).toBe("fora")
    expect(lider.m % L).toBeLessThan(30) // a verde veio logo depois de cruzar a linha
  })

  it("com o líder colado, que cruza a linha antes de ele entrar no box, a corrida volta logo", () => {
    const p = comPit, L = p.comprimento, t = linhaGuardada(p), perfil = perfilGuardado(t, CARRO_TESTE, 1), sc = novoSafetyCar(CARRO_TESTE)
    chamarSafetyCar(sc, p, t, 0, 0, 30)
    sc.limpa = true
    let lider = { s: 0, m: 0 }, verdeEm = -1
    for (let k = 0; k < 60 * 600 && sc.fase !== "fora"; k++) {
      if (passoSafetyCar(sc, p, t, perfil, p.pit, lider, 1 / 60) === "verde") verdeEm = lider.m
      const m = naPistaSC(sc) ? sc.m - 6 : lider.m + 30 / 60
      lider = { s: ((m % L) + L) % L, m }
    }
    expect(verdeEm).toBeGreaterThan(0)
    expect(verdeEm % L).toBeLessThan(SAFETY_CAR.linhaAtras) // não esperou mais uma volta
  })

  it("com ele na pista, passar qualquer um em qualquer lugar é ultrapassar sob amarela, e passar o próprio safety car também", () => {
    const L = 2000
    for (const geral of [false, true]) {
      const b = novasBandeiras()
      passoBandeiras(b, 0, 0.1, L, { nome: "eu", s: 500, m: 500, v: 40 }, [{ nome: "SAFETY CAR", s: 520, m: 520, v: 30, semIncidente: true }], geral)
      passoBandeiras(b, 0.1, 0.1, L, { nome: "eu", s: 540, m: 540, v: 40 }, [{ nome: "SAFETY CAR", s: 523, m: 523, v: 30, semIncidente: true }], geral)
      expect(b.ultrapassagens).toBe(geral ? 1 : 0)
      expect(b.amarelas.has("SAFETY CAR")).toBe(false)
    }
  })
})

