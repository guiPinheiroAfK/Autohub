// Dono, 15/12: "tinham um som que anunciava que estava chegando… o motor ter o som mais alto
// quando visto de fora". O ouvido é a câmera: volume, agudos, Doppler e lado vêm de onde ela está.
import { describe, expect, it } from "vitest"
import { DE_FORA, OuvidoDaCamera, agudosDeFora, doppler, ganhoDeFora } from "../som-de-fora"

/** Um carro em (x, y) andando a `v` m/s para o rumo `psi`. */
const carro = (x: number, y: number, v: number, psi = 0) => ({ x, y, vx: v, vy: 0, psi })
/** A câmera parada em (x, y) da física, olhando para `fx, fy`. Three: (x, altura, -y). */
function camera(x: number, y: number, fx: number, fy: number) {
  const o = new OuvidoDaCamera()
  o.passo({ x, z: -y }, { x: fx, z: -fy }, 1 / 60)
  o.passo({ x, z: -y }, { x: fx, z: -fy }, 1 / 60)
  return o
}

describe("o som ouvido da câmera", () => {
  it("de perto (atrás do carro, de dentro) é o de sempre; de longe cai 6 dB a cada dobro", () => {
    expect(ganhoDeFora(0)).toBe(1)
    expect(ganhoDeFora(DE_FORA.perto)).toBe(1)
    expect(ganhoDeFora(100) / ganhoDeFora(200)).toBeCloseTo(2)
    // um carro a 200 m ainda se ouve chegando (antes, a 120 m já calava)
    expect(ganhoDeFora(200)).toBeGreaterThan(0.04)
  })
  it("o ar come os agudos de longe", () => {
    expect(agudosDeFora(5)).toBe(DE_FORA.agudos)
    expect(agudosDeFora(300)).toBeLessThan(agudosDeFora(50))
    expect(agudosDeFora(300)).toBeGreaterThan(1000) // ainda é um ronco, não um zumbido abafado
  })
  it("Doppler: o tom sobe chegando e cai passando, e não passa do dobro nem da metade", () => {
    expect(doppler(0)).toBe(1)
    expect(doppler(70)).toBeGreaterThan(1.2) // 250 km/h chegando: uns 4 semitons acima
    expect(doppler(-70)).toBeLessThan(0.85)
    expect(doppler(400)).toBe(2)
  })
  it("da câmera na beira da pista: chegando, passando e indo embora; e de que lado", () => {
    // câmera na beira (y = -10), olhando para a pista (+y); o carro anda em +x a 60 m/s
    const o = camera(0, -10, 0, 1)
    const vem = o.de(carro(-150, 0, 60)), passa = o.de(carro(0, 0, 60)), vai = o.de(carro(150, 0, 60))
    expect(vem.aproxima).toBeGreaterThan(55)
    expect(Math.abs(passa.aproxima)).toBeLessThan(1)
    expect(vai.aproxima).toBeLessThan(-55)
    expect(passa.dist).toBeCloseTo(10)
    // olhando para +y, a direita é +x: vem da esquerda e vai para a direita
    expect(vem.lado).toBeLessThan(-0.9)
    expect(vai.lado).toBeGreaterThan(0.9)
  })
  it("a câmera que acompanha o carro não faz Doppler", () => {
    const o = new OuvidoDaCamera()
    for (let k = 0; k < 30; k++) o.passo({ x: k - 6, z: 0 }, { x: 1, z: 0 }, 1 / 60 * 60)
    // a câmera andou 1 m por 1 s, e o carro anda junto a 1 m/s, 6 m à frente
    expect(Math.abs(o.de(carro(29, 0, 1)).aproxima)).toBeLessThan(0.05)
  })
})
