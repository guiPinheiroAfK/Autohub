// Replay: a fita guarda os últimos segundos, toca interpolando e as câmeras olham o carro.
import { describe, expect, it } from "vitest"
import { novoCarro } from "../carro"
import { CARRO_PADRAO } from "../carros"
import { CAMERAS_REPLAY, LIMITES, ORBITA, TV, ajustarOrbita, cameraDeTv, cameraDoAlto, cameraLivre } from "../camera-replay"
import { novoDano } from "../dano"
import { PISTA_TESTE, montarPista } from "../pista"
import { type Ambiente, Gravador, REPLAY, SEM_MARCAS } from "../replay"
import { guardarVeiculo } from "../sala-de-replay"
import { type CarroTransito, TIPOS_VEICULO } from "../trafego"

const ar: Ambiente = { zebra: 0, grama: 0, brita: 0, impacto: 0, raspa: 0, contato: null, ar: { x: 0, y: 0 }, luzes: 0, cacando: false }

/** Um carro a 50 m/s no eixo x, por `s` segundos, a 60 quadros. */
function gravar(s: number, mexe?: (c: ReturnType<typeof novoCarro>, t: number) => void) {
  const g = new Gravador(), c = novoCarro(CARRO_PADRAO.def)
  for (let k = 0; k <= s * 60; k++) {
    const t = k / 60
    c.x = 50 * t; c.vx = 50; mexe?.(c, t)
    if (g.quer(t, 1)) { g.comecar(t, ar); g.por(c, { ...SEM_MARCAS, i: Math.round(c.x), freando: t > 1 }) }
  }
  return { g, c }
}

describe("a fita", () => {
  it("guarda só os últimos segundos e devolve a pose no meio de dois quadros", () => {
    const r = gravar(60).g.tirar()!
    expect(r.dura).toBeGreaterThan(REPLAY.dura - 0.2); expect(r.dura).toBeLessThanOrEqual(REPLAY.dura)
    const x0 = r.bonecos[0].x
    r.ir(1.2345)
    expect(r.bonecos[0].x - x0).toBeCloseTo(50 * 1.2345, 1)
    expect(r.marcas[0].freando).toBe(true)
  })

  it("com menos de um segundo não há replay; prova nova (relógio para trás) recomeça a fita", () => {
    const { g, c } = gravar(0.5)
    expect(g.tirar()).toBeNull()
    const h = gravar(5)
    expect(h.g.dura).toBeGreaterThan(4.9)
    expect(h.g.quer(0, 1)).toBe(true); h.g.comecar(0, ar); h.g.por(c, SEM_MARCAS)
    expect(h.g.dura).toBe(0)
  })

  it("o carro de verdade não anda com o replay", () => {
    const { g, c } = gravar(3), x = c.x, r = g.tirar()!
    r.ir(0.5)
    expect(c.x).toBe(x)
  })

  it("um salto (resgate) corta em vez de atravessar a pista, e o ângulo dá a volta pelo lado curto", () => {
    const r = gravar(4, (c, t) => { if (t >= 2) c.x += 500; c.psi = t < 1 ? 3.1 : -3.1 }).g.tirar()!
    for (let t = 1.9; t < 2.1; t += 0.004) { r.ir(t); const x = r.bonecos[0].x; expect(x < 101 || x > 590).toBe(true) }
    for (let t = 0.95; t < 1.05; t += 0.004) { r.ir(t); expect(Math.abs(Math.cos(r.bonecos[0].psi))).toBeGreaterThan(0.99) }
  })

  it("a lataria amassa na hora da batida, não antes", () => {
    const r = gravar(4, (c, t) => { c.dano ??= novoDano(); if (t >= 2) c.dano.frente = 0.6 }).g.tirar()!
    r.ir(1.5); expect(r.bonecos[0].dano!.frente).toBe(0)
    r.ir(2.5); expect(r.bonecos[0].dano!.frente).toBeCloseTo(0.6)
  })

  it("o tipo, a cor e a faixa do trânsito cabem inteiros num número da fita", () => {
    for (const tipo of TIPOS_VEICULO) {
      const n = guardarVeiculo({ tipo, cor: 63, faixa: 3, troca: { de: 2, resta: 1 } } as CarroTransito)
      expect(new Float32Array([n])[0]).toBe(n)
      expect(TIPOS_VEICULO[n % 8]).toBe(tipo); expect(Math.floor(n / 8) % 64).toBe(63); expect(Math.floor(n / 512) % 8).toBe(3); expect(Math.floor(n / 4096)).toBe(3)
    }
  })
})

describe("câmeras", () => {
  const p = montarPista(PISTA_TESTE), alvo = (i: number) => ({ x: p.x[i], y: p.y[i], z: p.z[i], psi: p.rumo[i], i })
  it("a TV fica dentro do muro, acima do chão e com a lente no limite, na pista toda", () => {
    for (let i = 0; i < p.n; i += 7) {
      const o = cameraDeTv(p, alvo(i))
      expect(o.fov).toBeGreaterThanOrEqual(TV.fov[0]); expect(o.fov).toBeLessThanOrEqual(TV.fov[1])
      let perto = Infinity
      for (let j = 0; j < p.n; j++) perto = Math.min(perto, Math.hypot(p.x[j] - o.de[0], p.y[j] - o.de[1]))
      expect(perto).toBeLessThan(p.muro)
      expect(Math.hypot(o.de[0] - o.para[0], o.de[1] - o.para[1])).toBeLessThan(130)
    }
  })
  it("a livre gira em volta do carro sem entrar no chão, e a do alto fica acima", () => {
    const a = alvo(100)
    expect(cameraLivre(a, ajustarOrbita(ORBITA, { sobe: -50 }), () => a.z).de[2]).toBeGreaterThan(a.z)
    expect(ajustarOrbita(ORBITA, { dist: 999 }).dist).toBe(LIMITES.dist[1])
    expect(cameraDoAlto(p, a).de[2]).toBeGreaterThan(a.z + 10)
    expect(CAMERAS_REPLAY).toHaveLength(5)
  })
})
