// As bandeiras de durante a corrida (dono, 18/12: "faz as bandeiras")
import { describe, expect, it } from "vitest"
import { BANDEIRAS, bandeiraDoJogador, corDoTrecho, naZona, novasBandeiras, passoBandeiras } from "../bandeiras"

const L = 2000
const carro = (nome: string, s: number, v: number, voltas = 1) => ({ nome, s, m: voltas * L + s, v })

describe("bandeiras", () => {
  it("a zona da amarela: 250 m antes do carro parado e 30 m depois, passando pela linha", () => {
    expect(naZona(1000, 1200, L)).toBe(true)
    expect(naZona(900, 1200, L)).toBe(false)
    expect(naZona(1220, 1200, L)).toBe(true)
    expect(naZona(1300, 1200, L)).toBe(false)
    expect(naZona(1900, 100, L)).toBe(true) // a 200 m, do outro lado da linha
  })

  it("carro parado na pista: amarela para quem vem; volta a andar, verde por uns segundos e some", () => {
    const b = novasBandeiras(), eu = carro("EU", 1000, 50)
    passoBandeiras(b, 10, 0.016, L, eu, [carro("A", 1100, 2)])
    expect(bandeiraDoJogador(b, L, eu, [])).toBe("amarela")
    expect(corDoTrecho(b, L, 1050)).toBe("amarela")
    let t = 10
    for (; t < 10 + BANDEIRAS.segura + 0.1; t += 0.1) passoBandeiras(b, t, 0.1, L, eu, [carro("A", 1100, 30)])
    expect(bandeiraDoJogador(b, L, eu, [])).toBe("verde")
    passoBandeiras(b, t + BANDEIRAS.verde + 0.1, 0.1, L, eu, [carro("A", 1300, 30)])
    expect(bandeiraDoJogador(b, L, eu, [])).toBeNull()
  })

  it("no grid ninguém é incidente, e o jogador não vê a amarela dele mesmo", () => {
    const b = novasBandeiras()
    passoBandeiras(b, 0, 0.016, L, { nome: "EU", s: 10, m: 10, v: 0 }, [{ nome: "A", s: 20, m: 20, v: 0 }])
    expect(b.amarelas.size).toBe(0)
    const eu = carro("EU", 500, 1)
    passoBandeiras(b, 5, 0.016, L, eu, [])
    expect(b.amarelas.has("EU")).toBe(true)
    expect(bandeiraDoJogador(b, L, eu, [])).toBeNull()
  })

  it("passar quem ainda anda sob amarela conta; passar o carro parado, não", () => {
    const b = novasBandeiras()
    passoBandeiras(b, 1, 0.016, L, carro("EU", 1000, 40), [carro("P", 1150, 1), carro("B", 1010, 30)])
    passoBandeiras(b, 1.1, 0.1, L, carro("EU", 1020, 40), [carro("P", 1150, 1), carro("B", 1015, 30)])
    expect(b.ultrapassagens).toBe(1)
    passoBandeiras(b, 1.2, 0.1, L, carro("EU", 1160, 40), [carro("P", 1150, 1), carro("B", 1030, 30)])
    expect(b.ultrapassagens).toBe(1) // o parado (P) pode ser passado
  })

  it("sem amarela, ultrapassar é livre", () => {
    const b = novasBandeiras()
    passoBandeiras(b, 1, 0.016, L, carro("EU", 1000, 40), [carro("B", 1010, 30)])
    passoBandeiras(b, 1.1, 0.1, L, carro("EU", 1020, 40), [carro("B", 1015, 30)])
    expect(b.ultrapassagens).toBe(0)
  })

  it("azul: alguém uma volta à frente vem logo atrás", () => {
    const b = novasBandeiras(), eu = carro("EU", 1000, 40)
    expect(bandeiraDoJogador(b, L, eu, [carro("R", 900, 50, 2)])).toBe("azul") // 1 volta − 100 m à frente
    expect(bandeiraDoJogador(b, L, eu, [carro("R", 700, 50, 2)])).toBeNull()  // ainda longe
    expect(bandeiraDoJogador(b, L, eu, [carro("R", 900, 50, 1)])).toBeNull()  // mesma volta
  })
})
