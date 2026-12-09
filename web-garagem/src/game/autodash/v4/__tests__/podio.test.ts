import { beforeAll, describe, expect, it } from "vitest"
import type { Group, Mesh, Object3D } from "three"
import { CARRO_TESTE } from "../carro"
import { PODIO, animarPodio, montarPiloto, montarPodio } from "../podio"
import { EQUIPES, VISUAL_PADRAO } from "../visual"

// a placa e os adesivos pintam num canvas: no Node basta um canvas de mentira
beforeAll(() => {
  const base = { createImageData: (width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }), putImageData() {}, createLinearGradient: () => ({ addColorStop() {} }) }
  const ctx = new Proxy(base as Record<string, unknown>, { get: (o, k) => (k in o ? o[k as string] : () => {}), set: () => true })
  ;(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) }
})

const malhas = (g: Object3D) => { let n = 0; g.traverse((o) => { if ((o as Mesh).isMesh) n++ }); return n }

describe("pódio (lote 4)", () => {
  const top = [
    { nome: "ROCHA", def: CARRO_TESTE, visual: { ...VISUAL_PADRAO, equipe: 0 } },
    { nome: "VOCÊ", def: CARRO_TESTE, visual: { ...VISUAL_PADRAO, pintura: 1 } },
    { nome: "VIDAL", def: CARRO_TESTE, visual: { ...VISUAL_PADRAO, equipe: 0 } },
  ]

  it("o 1º no degrau mais alto, no meio; o 2º à esquerda e o 3º à direita, cada um com o seu carro", () => {
    const g = montarPodio(top)
    const pilotos = g.userData.pilotos as Group[]
    expect(pilotos).toHaveLength(3)
    expect(pilotos[0].position.y).toBeGreaterThan(pilotos[1].position.y)
    expect(pilotos[1].position.y).toBeGreaterThan(pilotos[2].position.y)
    expect(pilotos[1].position.x).toBeLessThan(0)
    expect(pilotos[2].position.x).toBeGreaterThan(0)
    expect(PODIO.degraus[0].alto).toBeGreaterThan(PODIO.degraus[1].alto)
    // só o vencedor ergue os dois braços
    expect((pilotos[0].userData.bracos as Group[]).length).toBe(2)
    expect((pilotos[1].userData.bracos as Group[]).length).toBe(1)
  })

  it("com menos de três (corrida com 1 rival), monta só os que há", () => {
    expect((montarPodio(top.slice(0, 2)).userData.pilotos as Group[]).length).toBe(2)
  })

  it("o piloto fica em pé no chão, tem ~1,8 m e a comemoração mexe os braços", () => {
    const p = montarPiloto(EQUIPES[0].corpo, EQUIPES[0].detalhe, "vitoria")
    let alto = 0, baixo = Infinity
    p.updateMatrixWorld(true)
    p.traverse((o) => { if ((o as Mesh).isMesh) { o.getWorldPosition(o.position.clone()); const y = o.getWorldPosition(o.position.clone()).y; alto = Math.max(alto, y); baixo = Math.min(baixo, y) } })
    expect(baixo).toBeGreaterThanOrEqual(0)
    expect(alto).toBeGreaterThan(1.6); expect(alto).toBeLessThan(2.4)
    expect(malhas(p)).toBeLessThan(20)
    const g = montarPodio(top), b = ((g.userData.pilotos as Group[])[0].userData.bracos as Group[])[0]
    animarPodio(g, 0); const a0 = b.rotation.z
    animarPodio(g, 0.3)
    expect(b.rotation.z).not.toBeCloseTo(a0)
  })
})
