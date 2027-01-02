// O custo da chuva de verdade (estudo 22, frente 6): a cena inteira montada com um WebGL de mentira,
// contando as chamadas de desenho e os triângulos de tudo que está visível (sem o corte da câmera:
// é o teto). No Gráficos Leve a chuva não pode custar mais chamadas que antes da frente 6, medido
// em 26/12 com a mesma conta: a mais do seco para a chuva, de trás 2 (dia) e 3 (noite), de dentro 5
// (dia) e 6 (noite). Os números do normal saem no console para o relatório.
import { describe, expect, it, vi } from "vitest"
import { Mesh, Points, Line, type Object3D, type BufferGeometry, InstancedMesh } from "three"

vi.mock("three", async (orig) => {
  const t = await orig<typeof import("three")>()
  class WebGLRenderer {
    autoClear = true; info = { memory: {}, render: { calls: 0 } }
    capabilities = { getMaxAnisotropy: () => 8, isWebGL2: true }
    domElement = { width: 1280, height: 720 }
    shadowMap = {}
    extensions = { has: () => false, get: () => null }
    setPixelRatio() {} setSize() {} clear() {} clearDepth() {} dispose() {} forceContextLoss() {} setRenderTarget() {} getRenderTarget() { return null }
    setViewport() {} setScissor() {} setScissorTest() {} setClearColor() {} getPixelRatio() { return 1 }
    getDrawingBufferSize(v: { set: (a: number, b: number) => unknown }) { return v.set(1280, 720) }
    getSize(v: { set: (a: number, b: number) => unknown }) { return v.set(1280, 720) }
    copyFramebufferToTexture() {}
    render() {}
  }
  return { ...t, WebGLRenderer }
})

const qualquer: unknown = new Proxy(function () {}, {
  get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === "then" ? undefined : k === "data" ? new Uint8ClampedArray(4 * 64 * 64) : qualquer),
  apply: () => qualquer, construct: () => qualquer as object, set: () => true,
})

function contar(o: Object3D) {
  let chamadas = 0, tri = 0, linhas = 0
  const vis = (x: Object3D | null): boolean => !x || (x.visible && vis(x.parent))
  o.traverse((x) => {
    if (!vis(x)) return
    const g = (x as Mesh).geometry as BufferGeometry | undefined
    if (!g) return
    const n = g.index ? g.index.count : (g.getAttribute("position")?.count ?? 0)
    const inst = (x as InstancedMesh).isInstancedMesh ? (x as InstancedMesh).count : ((g as unknown as { instanceCount?: number }).instanceCount ?? 1)
    const dr = g.drawRange.count === Infinity ? n : Math.min(n, g.drawRange.count)
    if ((x as Mesh).isMesh) { chamadas++; tri += (dr / 3) * (Number.isFinite(inst) ? inst : 1) }
    else if ((x as Points).isPoints) chamadas++
    else if ((x as Line).isLine) { chamadas++; linhas += dr / 2 }
  })
  return { chamadas, tri: Math.round(tri), linhas }
}

/** O que a chuva custou a mais que o seco antes da frente 6 (Leve; chamadas de trás e de dentro). */
// De trás, de dia: 3 desde as poças da pista molhada (cenario3d.ts `montarPocas`, uma chamada que
// o dono quis ver); antes era 2
const ANTES = { dia: [3, 5], noite: [3, 6] }

describe("o custo da chuva", () => {
  it("no Leve, a chuva não custa mais chamadas que antes; os números saem no console", async () => {
    const g = globalThis as Record<string, unknown>
    const canvas = () => ({ width: 64, height: 64, clientWidth: 800, clientHeight: 600, style: {}, getBoundingClientRect: () => ({ width: 800, height: 600 }), getContext: () => qualquer })
    g.document = { createElement: () => canvas() }
    g.window = { devicePixelRatio: 1 }
    g.devicePixelRatio = 1
    g.localStorage = { getItem: () => null, setItem: () => {} }
    const { Cena3D } = await import("../render3d")
    const { montarPista, PISTA_SHIBUYA, PISTA_CENTRO, PISTA_INTERNACIONAL } = await import("../pista")
    const { climaDe } = await import("../clima")
    const { CARROS } = await import("../carros")
    const { novoCarro } = await import("../carro")
    const def = CARROS[0].def
    const medir = (pd: typeof PISTA_CENTRO, tempo: "seco" | "chuva", leve: boolean) => {
      const p = montarPista(pd)
      const c3 = new Cena3D(canvas() as unknown as HTMLCanvasElement, p, def, undefined, climaDe("verao", tempo), leve)
      c3.montarRivais(Array.from({ length: 7 }, (_, k) => ({ nome: "R" + k, pintura: k })))
      const c = novoCarro(def, p.x[0], p.y[0], p.rumo[0]); c.vx = 30
      return [0, 3].map((modo) => {
        c3.modoCamera = modo
        c3.desenharRivais([], 1 / 60)
        for (let k = 0; k < 3; k++) c3.desenhar(c, false, null, 1 / 60, 0)
        return contar(c3.scene)
      })
    }
    for (const [pd, quando] of [[PISTA_INTERNACIONAL, "dia"], [PISTA_CENTRO, "noite"], [PISTA_SHIBUYA, "noite"]] as const) for (const leve of [true, false]) {
      const seco = medir(pd, "seco", leve), chuva = medir(pd, "chuva", leve)
      console.log(`${pd.id} ${leve ? "leve" : "normal"}: de trás +${chuva[0].chamadas - seco[0].chamadas} chamadas, +${chuva[0].tri - seco[0].tri} tri, ${chuva[0].linhas} linhas; de dentro +${chuva[1].chamadas - seco[1].chamadas} chamadas, +${chuva[1].tri - seco[1].tri} tri`)
      if (leve) for (const k of [0, 1]) expect(chuva[k].chamadas - seco[k].chamadas, `${pd.id} ${k ? "de dentro" : "de trás"}`).toBeLessThanOrEqual(ANTES[quando][k])
    }
  }, 180000)
})
