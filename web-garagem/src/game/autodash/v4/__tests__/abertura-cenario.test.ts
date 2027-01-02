// As câmeras do filme da abertura longe do cenário (dono, depois de ver o filme gravado: "tem umas
// horas que a câmera meio que entra dentro do carro"; no vídeo dele, um boneco tampando a lente e os
// blocos da barreira enchendo o primeiro plano do ápice): a cena de Shibuya inteira montada com um
// WebGL de mentira (como em chuva-orcamento.test.ts), o cenário de perto da pista virado em pontos
// (folga-da-camera.ts) e o filme inteiro rodado: as câmeras paradas no chão ficam a 1,5 m ou mais do
// cenário e dos carros, e nenhuma câmera de fora do carro encosta no cenário nem entra num carro.
import { describe, expect, it, vi } from "vitest"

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

describe("abertura: as câmeras longe do cenário", () => {
  it("as paradas no chão a 1,5 m ou mais do cenário e dos carros; nenhuma de fora do carro dentro do cenário", async () => {
    const g = globalThis as Record<string, unknown>
    const canvas = () => ({ width: 64, height: 64, clientWidth: 800, clientHeight: 600, style: {}, getBoundingClientRect: () => ({ width: 800, height: 600 }), getContext: () => qualquer })
    g.document = { createElement: () => canvas() }
    g.window = { devicePixelRatio: 1 }
    g.devicePixelRatio = 1
    g.localStorage = { getItem: () => null, setItem: () => {} }
    const { Cena3D } = await import("../render3d")
    const { montarPista, PISTA_SHIBUYA } = await import("../pista")
    const { climaDe } = await import("../clima")
    const { CARROS } = await import("../carros")
    const { HZ } = await import("../carro")
    const A = await import("../abertura")
    const p = montarPista(PISTA_SHIBUYA), heroi = CARROS.find((c) => c.id === A.ELENCO[A.HEROI].id)!
    const cena = new Cena3D(canvas() as unknown as HTMLCanvasElement, p, heroi.def, A.visualDoElenco(A.HEROI), climaDe("verao", "chuva"), false, true)
    cena.montarRivais(A.ELENCO.flatMap((e, k) => (k === A.HEROI ? [] : [{ nome: e.nome, pintura: A.visualDoElenco(k).pintura, def: CARROS.find((c) => c.id === e.id)!.def, visual: A.visualDoElenco(k) }])))
    const t0 = performance.now(), obst = cena.obstaculos(), ms = performance.now() - t0
    expect(obst.pontos).toBeGreaterThan(10_000)

    const rs = A.montarElenco(p), cs = rs.map((r) => r.carro), longe: number[] = []
    const m = A.novaMemoria(), mCru = A.novaMemoria()
    const falhas: string[] = []
    const pior = new Map<string, { cenario: number; carro: number; antes: number }>()
    for (let q = 0; q < A.DURACAO * HZ; q++) {
      A.passoElenco(rs, p, longe, cs)
      if (q % 6) continue
      const t = (q + 1) / HZ, { tomada, k, u } = A.tomadaEm(t), is = rs.map((r) => r.proj.i)
      const o = A.olharDaTomada(tomada, k, u, p, cs, is, m, 6 / HZ, obst)
      const cru = A.olharDaTomada(tomada, k, u, p, cs, is, mCru, 6 / HZ, null)
      if (o.cabine) continue
      const chao = p.z[is[tomada.alvo]] ?? 0
      if (o.de[2] - chao > 8) continue // as do alto (a cidade, o topo, a grua lá em cima)
      const dc = obst.maisPerto(o.de[0], o.de[1], o.de[2], 3)
      const antes = obst.maisPerto(cru.de[0], cru.de[1], cru.de[2], 3)
      const dcar = Math.min(...cs.map((c) => A.ateOCarro(o.de[0], o.de[1], o.de[2], c, chao)))
      const e = pior.get(tomada.tipo) ?? { cenario: Infinity, carro: Infinity, antes: Infinity }
      e.cenario = Math.min(e.cenario, dc); e.antes = Math.min(e.antes, antes)
      if (!A.PRESAS.has(tomada.tipo)) e.carro = Math.min(e.carro, dcar)
      pior.set(tomada.tipo, e)
      const nome = `${tomada.tipo} em ${t.toFixed(2)} s`
      const min = A.FIXAS.has(tomada.tipo) ? 1.5 : A.PRESAS.has(tomada.tipo) ? 0.35 : 0.8
      if (dc < min) falhas.push(`${nome}: cenário a ${dc.toFixed(2)} m`)
      // as que andam junto: nunca dentro de um carro (a perseguição ficava na cabine do de trás)
      if (!A.FIXAS.has(tomada.tipo) && !A.PRESAS.has(tomada.tipo) && dcar < 0.8) falhas.push(`${nome}: carro a ${dcar.toFixed(2)} m`)
      if (A.FIXAS.has(tomada.tipo) && dcar < 1.5) falhas.push(`${nome}: carro a ${dcar.toFixed(2)} m` + (process.env.DBG ? ` cam ${o.de.map((x) => x.toFixed(2))} cru ${cru.de.map((x) => x.toFixed(2))} chao ${chao.toFixed(2)} carros ${cs.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join()}` : ""))
    }
    console.log(`cenário: ${obst.pontos} pontos em ${ms.toFixed(0)} ms; a menor folga por tomada (m, cenário antes → depois; e o carro mais perto):\n` +
      [...pior].map(([t, e]) => `  ${t}: ${e.antes.toFixed(2)} → ${e.cenario.toFixed(2)}${Number.isFinite(e.carro) ? `, carro ${e.carro.toFixed(2)}` : ""}`).join("\n"))
    expect(falhas.slice(0, 40)).toEqual([])
  }, 240_000)
})
