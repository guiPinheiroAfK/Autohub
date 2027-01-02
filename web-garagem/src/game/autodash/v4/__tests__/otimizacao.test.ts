// Otimização geral (estudo 18, frente 7; dono, 24/12: "otimizar o máximo"): nada muda de
// comportamento. A física de 240 Hz reaproveita os rascunhos com as mesmas contas, o som do rival
// solta os bancos dos motores que saíram da prova, o do jogador solta o do carro trocado, e a
// vitrine do lobby só desenha quando algo muda.
import { readFileSync } from "node:fs"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { CARROS } from "../carros"
import { chaoEm } from "../carro"
import { trechosDaSalsicha } from "../detalhes3d"
import { chaoDaPista, novoMundo } from "../mundo"
import { cantosDaSombra, rumoDaSombra } from "../modelo"
import { forcaMaxMotor, torque } from "../motor"
import { PISTA_SERRA, montarPista } from "../pista"
import { contato } from "../rivais"
import { novoCarro } from "../carro"
import { VENTO_PADRAO, ventoEm } from "../vento"
import { GRAVACAO_DO_PERFIL, TEXTURA } from "../../sound/profiles"

const serra = montarPista(PISTA_SERRA)
const def = CARROS[0].def

describe("a física sem objeto novo por passo, com as mesmas contas", () => {
  it("o torque por índice é o mesmo da interpolação de antes, em todo o giro", () => {
    for (const c of CARROS) {
      const m = c.def.motor, k = m.curva
      for (let rpm = 0; rpm <= m.rpmCorte + 500; rpm += 37) {
        // a conta de antes, com o `[r0, t0] = …`
        let antes = k[k.length - 1][1]
        if (rpm <= k[0][0]) antes = k[0][1]
        else for (let i = 1; i < k.length; i++) if (rpm <= k[i][0]) { const [r0, t0] = k[i - 1], [r1, t1] = k[i]; antes = t0 + (t1 - t0) * (rpm - r0) / (r1 - r0); break }
        expect(torque(m, rpm)).toBe(antes)
      }
      expect(forcaMaxMotor(m, 30)).toBeGreaterThan(0)
    }
  })

  it("o chão da pista sai sempre no mesmo objeto, com os números de chaoEm", () => {
    const w = novoMundo(serra, def), c = w.carro
    c.vx = 40
    const a = chaoDaPista(serra, w.proj, c)!
    const novo = chaoEm(serra.inclina[w.proj.i], serra.kv[w.proj.i], serra.rumo[w.proj.i], 40 * Math.cos(c.psi - serra.rumo[w.proj.i]))
    expect(a.carga).toBeCloseTo(novo.carga, 12)
    expect(chaoDaPista(serra, w.proj, c)).toBe(a)
  })

  it("o vento escrito no objeto do mundo é o mesmo vento de um objeto novo", () => {
    const ar = { x: 0, y: 0 }
    for (let t = 0; t < 60; t += 0.37) {
      const novo = ventoEm(VENTO_PADRAO, t)
      expect(ventoEm(VENTO_PADRAO, t, ar)).toBe(ar)
      expect(ar).toEqual(novo)
    }
  })

  it("os trechos de salsicha são contados uma vez por pista", () => {
    expect(trechosDaSalsicha(serra)).toBe(trechosDaSalsicha(serra))
    expect(trechosDaSalsicha(serra).length).toBeGreaterThan(0)
  })

  it("o contato entre dois carros dá o mesmo de antes (eixos sem lista)", () => {
    const a = novoCarro(def, 0, 0, 0), b = novoCarro(def, 3.9, 1.2, 0.3)
    a.vx = 30; b.vx = 25
    const t = contato(a, b)!
    expect(t).not.toBeNull()
    expect(t.fundo).toBeGreaterThan(0)
    // longe: nem monta as caixas
    expect(contato(novoCarro(def, 0, 0, 0), novoCarro(def, 50, 0, 0))).toBeNull()
  })

  it("a sombra no rascunho é a mesma da conta com listas novas", () => {
    const sol = [3, 5, -2] as const, em = { x: 0, z: 0 }, cantos: [number, number][] = [[0, 0], [0, 0], [0, 0], [0, 0]]
    for (const psi of [0, 0.4, -2.2, 3]) {
      const d = rumoDaSombra(sol, psi)
      expect(rumoDaSombra(sol, psi, undefined, undefined, em)).toEqual(d)
      expect(cantosDaSombra(4.6, 1.9, em, cantos)).toEqual(cantosDaSombra(4.6, 1.9, d))
    }
    expect(cantosDaSombra(4, 2, { x: 0, z: 0 })).toEqual([[-2, -1], [2, -1], [2, 1], [-2, 1]])
  })
})

// ---------- som: os bancos gravados que saíram da prova ----------

/** MB de um banco já em PCM (float de 32 bits a 48 kHz, mono): o que o worklet guarda. */
export function mbDoBanco(banco: string) {
  const j = JSON.parse(readFileSync(new URL(`../../../../../public/autodash/som/${banco}.json`, import.meta.url), "utf8")) as { duracao: number }
  return (j.duracao * 48000 * 4) / 1e6
}
const bancoDo = (motor: string) => (GRAVACAO_DO_PERFIL[motor] ?? TEXTURA).banco

// um "qualquer coisa" do Web Audio: chamável, construível, toda propriedade é ele mesmo
const { barramentos, qualquer } = vi.hoisted(() => {
  const zero = () => 0
  const qualquer: unknown = new Proxy(function () {}, {
    get: (_t, k) => (k === Symbol.toPrimitive ? zero : k === "then" ? undefined : qualquer),
    apply: () => qualquer, construct: () => qualquer as object, set: () => true,
  })
  return { barramentos: [] as { perfis: string[]; fechado: boolean }[], qualquer }
})
vi.mock("../../audio", () => ({
  AudioBus: class {
    perfis: string[] = []; fechado = false
    ctx = qualquer; master = qualquer
    constructor() { barramentos.push(this) }
    ensure() {} stopMusic() {} setMuted() {} ambiente() {}
    setProfile(p: { id: string }) { this.perfis.push(p.id) }
    dispose() { this.fechado = true }
    engine() {} shift() {}
    precarregar() { return Promise.resolve() }
  },
}))

describe("o som solta os bancos de motor que saíram da prova", () => {
  const g = globalThis as Record<string, unknown>
  beforeEach(() => {
    barramentos.length = 0
    g.AudioContext = function () { return qualquer }
    g.fetch = () => new Promise(() => {}) // os sons do box e da plateia nunca chegam (não importa aqui)
  })
  afterEach(() => { delete g.AudioContext })

  it("o rival: troca de prova com outros motores fecha o AudioBus dele; a mesma prova não", async () => {
    const { SomMotor } = await import("../som")
    const som = new SomMotor("v8-cruzado-ford")
    const r = { rpm: 5000, dist: 20, aproxima: 0, lado: 0 }
    // GT: os rivais em dois motores, o do rival nasce no primeiro que soa
    som.rival({ ...r, motor: "v8-cruzado" }); som.rival({ ...r, motor: "v8-plano" })
    const rival = barramentos[1]
    expect(rival.perfis).toEqual(["v8-cruzado", "v8-plano"])
    som.motoresDaCorrida(["v8-cruzado-ford", "v8-cruzado", "v8-plano"]) // recomeçou a mesma prova
    expect(rival.fechado).toBe(false)
    som.motoresDaCorrida(["i4", "i4-turbo"]) // outra classe: os dois bancos saem
    expect(rival.fechado).toBe(true)
    som.rival({ ...r, motor: "i4" })
    expect(barramentos[2].perfis).toEqual(["i4"]) // o novo nasce só com o de agora
    const solto = mbDoBanco(bancoDo("v8-cruzado")) + mbDoBanco(bancoDo("v8-plano"))
    expect(solto).toBeGreaterThan(5)
  })

  it("o jogador: trocar de carro fecha o AudioBus com o banco do carro de antes", async () => {
    const { SomMotor } = await import("../som")
    const som = new SomMotor("v8-cruzado-ford")
    const antes = barramentos[0]
    som.trocarMotor("v12")
    expect(antes.fechado).toBe(true)
    expect(barramentos[1].perfis).toEqual(["v12"])
    expect(barramentos[1].fechado).toBe(false)
  })
})

// ---------- a vitrine do lobby: só desenha quando algo muda ----------

const desenhos = vi.hoisted(() => ({ n: 0 }))
vi.mock("three", async (orig) => {
  const t = await orig<typeof import("three")>()
  class WebGLRenderer {
    autoClear = true; info = { memory: {}, render: { calls: 0 } }
    setPixelRatio() {} setSize() {} clear() {} clearDepth() {} dispose() {} forceContextLoss() {}
    render() { desenhos.n++ }
  }
  return { ...t, WebGLRenderer }
})

describe("a vitrine só desenha quando algo muda", () => {
  const g = globalThis as Record<string, unknown>
  let quadro: ((t: number) => void) | null = null, reduzido = false
  const canvas = () => ({ width: 0, height: 0, clientWidth: 800, clientHeight: 600, style: {}, getBoundingClientRect: () => ({ width: 800, height: 600 }), getContext: () => qualquer })
  beforeEach(() => {
    g.document = { createElement: () => canvas() }
    g.requestAnimationFrame = (f: (t: number) => void) => { quadro = f; return 1 }
    g.cancelAnimationFrame = () => {}
    g.matchMedia = () => ({ matches: reduzido })
    g.devicePixelRatio = 1
  })
  afterEach(() => { for (const k of ["document", "requestAnimationFrame", "cancelAnimationFrame", "matchMedia", "devicePixelRatio"]) delete g[k]; reduzido = false })

  /** Roda `n` quadros de 1/60 s a partir de `t0` ms; devolve quantos desenharam (2 passadas cada). */
  // (o relógio da vitrine começa no performance.now() de quando ela nasce)
  const base = performance.now() + 1e5
  const rodar = (t0: number, n: number) => { const a = desenhos.n; for (let k = 1; k <= n; k++) quadro!(base + t0 + k * 1000 / 60); return (desenhos.n - a) / 2 }

  it("girando sozinha segue a 30 quadros; com o movimento reduzido, parada, não desenha", async () => {
    const { Vitrine } = await import("../vitrine")
    const gira = new Vitrine(canvas() as unknown as HTMLCanvasElement, CARROS[0].def, (await import("../visual")).VISUAL_PADRAO)
    rodar(-1000, 5)
    expect(rodar(0, 60)).toBeGreaterThanOrEqual(28) // 1 s: o giro automático continua
    gira.destruir()
    reduzido = true
    const parada = new Vitrine(canvas() as unknown as HTMLCanvasElement, CARROS[0].def, (await import("../visual")).VISUAL_PADRAO)
    rodar(-1000, 5) // o primeiro quadro depois de montar
    expect(rodar(100, 120)).toBe(0) // 2 s parada: nenhum desenho (antes eram 60)
    parada.trocar(CARROS[1].def, (await import("../visual")).VISUAL_PADRAO)
    expect(rodar(3000, 10)).toBe(1) // trocou o carro: um desenho, e para de novo
    parada.arrastando = true
    expect(rodar(4000, 30)).toBe(0) // o dedo parado no arrasto: nada muda
    parada.angulo += 0.2
    expect(rodar(5000, 2)).toBe(1) // girou com o dedo: desenha
    parada.destruir()
  })
})
