// A rua do lobby (estudo 22; dono, 26/12: "o lobby tem que ficar mais a cara da abertura"): a esquina
// de Shibuya atrás do carro cabe no orçamento do celular (≤ 60 chamadas de desenho e ≤ 120 mil
// triângulos no quadro, com o carro mais pesado, o reflexo e o carro que passa), tem vida (gente
// andando, chuva, o carro que passa, o letreiro que falha), para inteira com a câmera calma, e a
// vitrine na rua desenha todo quadro, para quando uma janela cobre, e a Garagem segue na oficina.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { Group } from "three"

const desenhos = vi.hoisted(() => ({ n: 0 }))
vi.mock("three", async (orig) => {
  const t = await orig<typeof import("three")>()
  class WebGLRenderer {
    autoClear = true; info = { memory: {}, render: { calls: 0, triangles: 0 }, autoReset: true, reset() {} }
    setPixelRatio() {} setSize() {} clear() {} clearDepth() {} dispose() {} forceContextLoss() {}
    render() { desenhos.n++ }
  }
  return { ...t, WebGLRenderer }
})

const qualquer: unknown = new Proxy(function () {}, {
  get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === "then" ? undefined : k === "data" ? new Uint8ClampedArray(4 * 64 * 64) : qualquer),
  apply: () => qualquer, construct: () => qualquer as object, set: () => true,
})

const g = globalThis as Record<string, unknown>
let quadro: ((t: number) => void) | null = null, reduzido = false
const canvas = () => ({ width: 64, height: 64, clientWidth: 800, clientHeight: 600, style: {}, getBoundingClientRect: () => ({ width: 800, height: 600 }), getContext: () => qualquer })
beforeEach(() => {
  g.document = { createElement: () => canvas() }
  g.requestAnimationFrame = (f: (t: number) => void) => { quadro = f; return 1 }
  g.cancelAnimationFrame = () => {}
  g.matchMedia = () => ({ matches: reduzido })
  g.devicePixelRatio = 1
})
afterEach(() => { for (const k of ["document", "requestAnimationFrame", "cancelAnimationFrame", "matchMedia", "devicePixelRatio"]) delete g[k]; reduzido = false })

/** O pior carro (o que mais desenha): o reflexo desenha ele duas vezes. */
async function carroMaisPesado() {
  const { CARROS } = await import("../carros")
  const { montarCarro } = await import("../modelo")
  const { VISUAL_PADRAO } = await import("../visual")
  const { medirDesenho } = await import("../rua-do-lobby")
  let pior = { chamadas: 0, triangulos: 0 }
  for (const c of CARROS) {
    const m = medirDesenho(montarCarro(c.def, VISUAL_PADRAO, "jogador"))
    if (m.chamadas > pior.chamadas || (m.chamadas === pior.chamadas && m.triangulos > pior.triangulos)) pior = m
  }
  return pior
}

/** Anima até o carro que passa estar na rua (o quadro mais caro). */
function comCarroPassando(rua: import("../rua-do-lobby").RuaDoLobby) {
  for (let k = 0; k < 600; k++) {
    rua.animar(0.05)
    const passa = rua.refletido.children.find((o) => o.type === "Group" && o.visible && Math.abs(o.position.x) < 20) as Group | undefined
    if (passa) return passa
  }
  return null
}

describe("a rua do lobby: o orçamento do quadro", () => {
  it("completa, com o carro mais pesado e o que passa: ≤ 60 chamadas e ≤ 120 mil triângulos (as duas passadas)", async () => {
    const { RuaDoLobby, medirDesenho } = await import("../rua-do-lobby")
    const rua = new RuaDoLobby({ leve: false, parado: false })
    expect(comCarroPassando(rua)).not.toBeNull()
    const carro = await carroMaisPesado(), refl = medirDesenho(rua.refletido), resto = medirDesenho(rua.resto)
    // a 1ª passada desenha o que reflete (e o carro) de cabeça para baixo; a 2ª, tudo
    const chamadas = 2 * (refl.chamadas + carro.chamadas) + resto.chamadas
    const triangulos = 2 * (refl.triangulos + carro.triangulos) + resto.triangulos
    console.info(`rua do lobby: ${chamadas} chamadas (reflete ${refl.chamadas}, resto ${resto.chamadas}, carro ${carro.chamadas}), ${Math.round(triangulos)} triângulos`)
    expect(chamadas).toBeLessThanOrEqual(60)
    expect(triangulos).toBeLessThanOrEqual(120_000)
    // o cenário em si é miúdo: as fachadas são uma InstancedMesh só, as lojas uma malha, os letreiros duas
    expect(refl.chamadas).toBeLessThanOrEqual(12)
    expect(resto.chamadas).toBeLessThanOrEqual(8)
    rua.destruir()
  })

  it("leve (celular): menos gente e menos chuva, e nunca mais caro que a completa", async () => {
    const { RuaDoLobby, RUA_DO_LOBBY, medirDesenho } = await import("../rua-do-lobby")
    const cheia = new RuaDoLobby({ leve: false, parado: false }), leve = new RuaDoLobby({ leve: true, parado: false })
    const gente = (r: InstanceType<typeof RuaDoLobby>) => r.resto.children.filter((o) => (o as { isInstancedMesh?: boolean }).isInstancedMesh).reduce((s, o) => s + ((o as { count?: number }).count ?? 0), 0)
    expect(gente(leve)).toBe(RUA_DO_LOBBY.gente.leve)
    expect(gente(cheia)).toBe(RUA_DO_LOBBY.gente.n)
    const riscos = (r: InstanceType<typeof RuaDoLobby>) => r.resto.children.filter((o) => (o as { isLine?: boolean }).isLine).reduce((s, o) => s + ((o as { geometry: { getAttribute: (n: string) => { count: number } } }).geometry.getAttribute("position").count / 2), 0)
    expect(riscos(leve)).toBe(RUA_DO_LOBBY.chuva.leve)
    expect(riscos(cheia)).toBe(RUA_DO_LOBBY.chuva.n)
    expect(medirDesenho(leve.resto).chamadas).toBeLessThanOrEqual(medirDesenho(cheia.resto).chamadas)
  })
})

describe("a rua do lobby: a vida no fundo", () => {
  it("o carro passa de vez em quando (some entre uma passada e outra), e o neon falha de vez em quando", async () => {
    const { RuaDoLobby } = await import("../rua-do-lobby")
    const rua = new RuaDoLobby({ leve: false, parado: false })
    const passa = rua.refletido.children.find((o) => o.type === "Group") as Group
    const placa = rua.refletido.children.find((o) => (o as { material?: { blending?: number; transparent?: boolean } }).material?.transparent && (o as { geometry?: { getAttribute: (n: string) => { count: number } } }).geometry?.getAttribute("position").count === 4)
    let viu = 0, sumiu = 0, apagou = 0
    for (let k = 0; k < 40 * 20; k++) { // 40 s
      rua.animar(0.05)
      if (passa.visible) viu++; else sumiu++
      if (placa && (placa as unknown as { material: { opacity: number } }).material.opacity < 0.5) apagou++
    }
    expect(viu).toBeGreaterThan(0)
    expect(sumiu).toBeGreaterThan(viu) // a maior parte do tempo a rua fica vazia
    expect(apagou).toBeGreaterThan(0)
    expect(apagou).toBeLessThan(40 * 20 * 0.15) // aceso quase sempre
  })

  it("câmera calma (parado): nada mexe e não há chuva; `anima` falso", async () => {
    const { RuaDoLobby } = await import("../rua-do-lobby")
    const rua = new RuaDoLobby({ leve: false, parado: true })
    expect(rua.anima).toBe(false)
    expect(rua.resto.children.some((o) => (o as { isLine?: boolean }).isLine)).toBe(false)
    const passa = rua.refletido.children.find((o) => o.type === "Group") as Group
    for (let k = 0; k < 400; k++) rua.animar(0.05)
    expect(passa.visible).toBe(false)
  })
})

describe("a vitrine na rua", () => {
  const base = performance.now() + 1e5
  const rodar = (t0: number, n: number) => { const a = desenhos.n; for (let k = 1; k <= n; k++) quadro!(base + t0 + k * 1000 / 60); return (desenhos.n - a) / 2 }

  it("com o fundo vivo desenha a 30 quadros; pausada (uma janela por cima) não desenha; volta ao tirar a pausa", async () => {
    const { Vitrine } = await import("../vitrine")
    const { RuaDoLobby } = await import("../rua-do-lobby")
    const { CARROS } = await import("../carros")
    const { VISUAL_PADRAO } = await import("../visual")
    const v = new Vitrine(canvas() as unknown as HTMLCanvasElement, CARROS[0].def, VISUAL_PADRAO, undefined, { leve: false }, new RuaDoLobby({ leve: false, parado: false }))
    rodar(-1000, 5)
    expect(rodar(0, 60)).toBeGreaterThanOrEqual(28)
    v.pausar(true)
    expect(rodar(1000, 60)).toBe(0)
    v.pausar(false)
    expect(rodar(2000, 60)).toBeGreaterThanOrEqual(28)
    v.destruir()
  })

  it("com a câmera calma a rua para, e a vitrine volta a só desenhar quando algo muda", async () => {
    const { Vitrine } = await import("../vitrine")
    const { RuaDoLobby } = await import("../rua-do-lobby")
    const { CARROS } = await import("../carros")
    const { VISUAL_PADRAO } = await import("../visual")
    const v = new Vitrine(canvas() as unknown as HTMLCanvasElement, CARROS[0].def, VISUAL_PADRAO, undefined, { calma: true }, new RuaDoLobby({ leve: false, parado: true }))
    rodar(-1000, 5)
    expect(rodar(100, 120)).toBe(0)
    v.angulo += 0.2
    expect(rodar(3000, 2)).toBe(1)
    v.destruir()
  })
})
