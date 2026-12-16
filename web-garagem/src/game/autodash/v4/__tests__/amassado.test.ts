// Lote 3 (dono, 09/12): a lataria amassa por zona e volta ao original sem dano; o caminhão do
// guincho vem por fora, encosta no carro e vai embora.
import type { Mesh } from "three"
import { beforeAll, describe, expect, it } from "vitest"
import { amassarCarro } from "../amassado"
import { CARRO_TESTE } from "../carro"
import { novoDano } from "../dano"
import { CAMINHAO, CaminhaoIndo, GUINCHO_3D, poseDoGuincho } from "../guincho3d"
import { deriva, velocidade } from "../carro"
import { montarCarro } from "../modelo"
import { FORMAS, VISUAL_PADRAO } from "../visual"
import { PISTAS, PISTA_TESTE, montarPista } from "../pista"

// o carro pinta adesivos e a sombra num canvas: no Node basta um de mentira (como visual.test)
beforeAll(() => {
  const base = { createImageData: (width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }), putImageData() {}, createLinearGradient: () => ({ addColorStop() {} }) }
  const ctx = new Proxy(base as Record<string, unknown>, { get: (o, k) => (k in o ? o[k as string] : () => {}), set: () => true })
  ;(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) }
})

const pontas = (g: ReturnType<typeof montarCarro>) => {
  let x1 = -Infinity, zMin = Infinity
  for (const m of g.userData.carroceria as Mesh[]) {
    const P = m.geometry.getAttribute("position").array as Float32Array
    for (let k = 0; k < P.length; k += 3) { x1 = Math.max(x1, P[k]); zMin = Math.min(zMin, P[k + 2]) }
  }
  return { x1, zMin }
}

describe("carro amassado", () => {
  it("a frente destruída encolhe o bico, a esquerda entra a porta, e sem dano volta igual", () => {
    const g = montarCarro(CARRO_TESTE, undefined, "rival"), antes = pontas(g)
    amassarCarro(g, { ...novoDano(), frente: 1 })
    expect(pontas(g).x1).toBeLessThan(antes.x1 - 0.2)
    amassarCarro(g, { ...novoDano(), esquerda: 1 })
    expect(pontas(g).x1).toBeCloseTo(antes.x1, 5) // a frente voltou
    expect(pontas(g).zMin).toBeGreaterThan(antes.zMin + 0.02) // a esquerda (-z) entrou (a mossa ondula: a ponta mais de fora entra menos)
    amassarCarro(g, novoDano())
    expect(pontas(g)).toEqual(antes)
  })

  // dono, 16/12: "quando eu aperto o f8 o jogo crasha" (a asa virou um grupo e o amassado lia a geometria dele)
  it("o carro do jogador com asa amassa sem quebrar", () => {
    let comAsa = 0
    for (const forma of FORMAS) for (const asa of [0, 2]) {
      const g = montarCarro(CARRO_TESTE, { ...VISUAL_PADRAO, forma: forma.id, asa, kit: 3 }, "jogador")
      if (g.userData.asa) comAsa++
      expect(() => amassarCarro(g, { ...novoDano(), traseira: 1, frente: 1 })).not.toThrow()
    }
    expect(comAsa).toBeGreaterThan(0)
  })
})

describe("guincho", () => {
  it("anda só por fora do muro, passa o carro por cima até a prancha em 15 s e some", () => {
    const p = montarPista(PISTA_TESTE), q = { x: p.x[300], y: p.y[300], psi: p.rumo[300], i: 300, s: 300 * (p.comprimento / p.n), lado: 2 }
    const fora = (pose: { x: number; y: number; i: number }) => Math.hypot(pose.x - p.x[pose.i], pose.y - p.y[pose.i])
    // o caminhão nunca entra na pista: em todo o roteiro fica além do muro
    for (let t = 0; t < GUINCHO_3D.some; t += 0.5) expect(fora(poseDoGuincho(p, q, t))).toBeGreaterThan(p.muro + 1)
    // o carro fica no chão até o braço alcançar, passa alto pelo muro e desce na prancha
    expect(poseDoGuincho(p, q, GUINCHO_3D.alcanca - 0.1).carro).toBeNull()
    const meio = poseDoGuincho(p, q, (GUINCHO_3D.sobe + GUINCHO_3D.passa) / 2)
    expect(meio.carro!.alt).toBeCloseTo(GUINCHO_3D.alto, 5)
    const levou = poseDoGuincho(p, q, GUINCHO_3D.levanta)
    expect(levou.levou).toBe(true)
    expect(levou.carro!.alt).toBeCloseTo(GUINCHO_3D.prancha, 5)
    expect(Math.hypot(levou.carro!.x - levou.x, levou.carro!.y - levou.y)).toBeCloseTo(GUINCHO_3D.carroAtras, 1)
    expect(poseDoGuincho(p, q, GUINCHO_3D.some).sumiu).toBe(true)
  })

  it("vai embora dirigindo: física e piloto de carro na faixa de fora, sem rodar nem sair dela (dono, 10/12)", () => {
    for (const d of [PISTA_TESTE, ...PISTAS]) {
      const p = montarPista(d), L = p.comprimento
      for (const s0 of [0.2, 0.55, 0.8].map((f) => Math.round(f * p.n))) for (const lado of [-1, 1]) {
        const q = { x: p.x[s0], y: p.y[s0], psi: p.rumo[s0], i: s0, s: s0 * (L / p.n), lado }
        const pose = poseDoGuincho(p, q, GUINCHO_3D.levanta + 1), faixa = lado * (p.muro + GUINCHO_3D.fora)
        const v = new CaminhaoIndo(p, pose.x, pose.y, pose.psi, pose.i, faixa)
        let pior = 0, maxDer = 0, maxVel = 0
        for (let k = 0; k < 11 * 60; k++) {
          v.andar(1 / 60)
          pior = Math.max(pior, Math.abs(v.proj.lado - faixa))
          // (devagar, numa esquina de rua, o ângulo da virada é geometria, não derrapagem)
          if (velocidade(v.carro) > 6) maxDer = Math.max(maxDer, Math.abs(deriva(v.carro))); maxVel = Math.max(maxVel, velocidade(v.carro))
        }
        const andou = ((v.proj.s - q.s) % L + L) % L

        expect(andou).toBeGreaterThan(50) // devagar nas esquinas da rua
        // (na Rua do Porto a faixa de fora de uma esquina de 14 m de raio passa pelo centro dela)
        expect(pior).toBeLessThan(2)
        expect(maxDer).toBeLessThan(0.15)
        expect(maxVel).toBeLessThan(CAMINHAO.maxima + 1)
      }
    }
  })
})
