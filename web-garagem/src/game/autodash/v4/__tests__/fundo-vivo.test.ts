// O fundo vivo de cada terra (estudo 22, frente 8; dono, 26/12: "mapas bem detalhados de fundo…
// que cria uma história daquela terra"): cabe no orçamento (até +4 chamadas e +25% de triângulos por
// pista; no Sertão, o mais pesado, +10%), nada cai na pista nem na área de escape (tudo além do
// muro), os gráficos leves cortam a vida pela metade e a fumaça, e a noite acende as janelas.
import { writeFileSync } from "node:fs"
import { InstancedMesh, Mesh, type Object3D, Points, Scene } from "three"
import { afterEach, beforeAll, describe, expect, it } from "vitest"
import { ambienteDe } from "../ambiente"
import { montarCenario } from "../cenario"
import { livre } from "../cenario-pecas"
import { PISTA_PARQUE } from "../drift"
import { PISTA_PATIO } from "../drift-tutorial"
import { FUNDO_VIVO, MOV } from "../fundo-vivo"
import { type Hora } from "../hora"
import { PISTAS, type PistaDef, montarPista } from "../pista"
import { PISTA_RODOVIA } from "../trafego"

beforeAll(() => {
  const ctx = new Proxy({}, { get: (_t, k) => (k === "measureText" ? () => ({ width: 100 }) : k === "createRadialGradient" || k === "createLinearGradient" ? () => ({ addColorStop: () => {} }) : k === "createImageData" ? (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }) : () => {}), set: () => true })
  ;(globalThis as unknown as { document: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) }
})
afterEach(() => { FUNDO_VIVO.leve = undefined; FUNDO_VIVO.desligado = false })

/** Chamadas de desenho e triângulos da cena, como pistas-novas.test.ts. */
function contar(s: Object3D) {
  let chamadas = 0, tri = 0
  s.traverse((o) => {
    if (!(o instanceof Mesh || o instanceof Points) || !o.visible) return
    const g = o.geometry, n = o instanceof InstancedMesh ? o.count : 1
    if (n === 0) return
    chamadas += Array.isArray(o.material) ? o.material.length : 1
    if (o instanceof Mesh) tri += ((g.index ? g.index.count : g.getAttribute("position").count) / 3) * n
  })
  return { chamadas, tri }
}

/** As pistas de fundo aberto (as de dentro de casa e Shibuya têm o fundo delas). */
const ABERTAS: PistaDef[] = [...PISTAS.filter((d) => !["quarto", "subsolo", "shibuya"].includes(d.id)), PISTA_RODOVIA, PISTA_PATIO, PISTA_PARQUE]

function cena(d: PistaDef, hora: Hora = "pista", desligado = false) {
  FUNDO_VIVO.desligado = desligado; FUNDO_VIVO.leve = false
  const p = montarPista(d), s = new Scene()
  montarCenario(s, p, () => 0, ambienteDe(p, hora), 0x4f7a38)
  FUNDO_VIVO.desligado = false
  return { p, s, f: desligado ? null : FUNDO_VIVO.ultimo }
}

describe("fundo vivo: o orçamento", () => {
  it("cada pista: no máximo +4 chamadas e +25% de triângulos (Sertão +10%), de dia e de noite", () => {
    const linhas: string[] = []
    for (const d of ABERTAS) for (const hora of ["pista", "noite"] as Hora[]) {
      const antes = contar(cena(d, hora, true).s), { s, f } = cena(d, hora), depois = contar(s)
      linhas.push(`${d.id} ${hora}: ${antes.chamadas}→${depois.chamadas} chamadas, ${antes.tri}→${depois.tri} triângulos (+${((depois.tri / antes.tri - 1) * 100).toFixed(1)}%)`)
      expect(f, d.id).not.toBeNull()
      expect(depois.chamadas - antes.chamadas, `${d.id} ${hora} chamadas`).toBeLessThanOrEqual(4)
      expect(depois.tri / antes.tri, `${d.id} ${hora} triângulos`).toBeLessThanOrEqual(d.id === "sertao" ? 1.1 : 1.25)
      // e ganha alguma coisa (o fundo não ficou vazio)
      expect(depois.tri - antes.tri, `${d.id} ${hora} ganhou`).toBeGreaterThan(1500)
    }
    if (process.env.MEDIDA_ARQ) writeFileSync(process.env.MEDIDA_ARQ, linhas.join("\n"))
  }, 120_000)
})

describe("fundo vivo: fora da pista", () => {
  it("nenhuma peça no chão (nem o caminho de quem anda) entra além do muro: nada na pista nem no escape", () => {
    for (const d of ABERTAS) {
      const { p, f } = cena(d)
      let chao = 0
      for (const q of f!.postas) {
        if (q.ceu) continue
        chao++
        expect(livre(p, q.x, q.y, p.muro + Math.max(1, q.r)), `${d.id} peça (${q.x.toFixed(0)}, ${q.y.toFixed(0)}) r ${q.r}`).toBe(true)
        if (q.caminho) for (const t of [-0.5, -0.25, 0.25, 0.5]) {
          const x = q.x + q.caminho[0] * t, y = q.y - q.caminho[2] * t
          expect(livre(p, x, y, p.muro + 2), `${d.id} caminho (${x.toFixed(0)}, ${y.toFixed(0)})`).toBe(true)
        }
      }
      expect(chao, d.id).toBeGreaterThan(20)
    }
  }, 120_000)

  it("nem um vértice parado e baixo da malha cai além do muro", () => {
    for (const d of ABERTAS) {
      const { p, s } = cena(d)
      for (const m of s.children) {
        if (!(m instanceof Mesh) || m.name !== "fundo-vivo") continue
        const pos = m.geometry.getAttribute("position"), piv = m.geometry.getAttribute("aPivo"), mov = m.geometry.getAttribute("aMov")
        for (let k = 0; k < pos.count; k += 3) {
          if (mov.getX(k) !== MOV.parado || piv.getY(k) + pos.getY(k) > 12) continue
          const x = piv.getX(k) + pos.getX(k), y = -(piv.getZ(k) + pos.getZ(k))
          expect(livre(p, x, y, p.muro), `${d.id} vértice (${x.toFixed(0)}, ${y.toFixed(0)})`).toBe(true)
        }
      }
    }
  }, 120_000)
})

describe("fundo vivo: leve, noite e montado uma vez", () => {
  it("gráficos leves: a vida que se mexe cai pela metade e a fumaça some", () => {
    for (const d of ABERTAS.filter((q) => ["proto-1", "serra-longa", "sertao", "litoral-longo"].includes(q.id))) {
      const cheio = cena(d).f!
      const vivas = (ps: typeof cheio.postas) => ps.filter((q) => q.tipo !== MOV.parado && q.tipo !== MOV.fumaca).length
      const nCheio = vivas(cheio.postas), fumacaCheio = cheio.nevoa.triangulos
      FUNDO_VIVO.leve = true
      const p = montarPista(d), s = new Scene()
      montarCenario(s, p, () => 0, ambienteDe(p), 0x4f7a38)
      const leve = FUNDO_VIVO.ultimo!
      expect(vivas(leve.postas), d.id).toBeLessThan(nCheio * 0.7)
      expect(leve.nevoa.triangulos, d.id).toBe(0)
      if (d.id !== "litoral-longo") expect(fumacaCheio, d.id).toBeGreaterThan(0)
    }
  }, 60_000)

  it("de noite as janelas acendem (malha de luz) e o avião passa; de dia, pássaro e pipa", () => {
    const porto = cena(PISTAS.find((d) => d.id === "porto")!).f!
    expect(porto.luz.triangulos).toBeGreaterThan(500)
    expect(porto.postas.some((q) => q.tipo === MOV.linha && q.ceu)).toBe(true) // o avião
    const dia = cena(PISTAS.find((d) => d.id === "proto-1")!).f!
    expect(dia.postas.filter((q) => q.tipo === MOV.orbita).length).toBeGreaterThan(15)
    expect(dia.postas.some((q) => q.tipo === MOV.balanco && q.ceu)).toBe(true)
  })

  it("as malhas vivas são três no máximo, sem frustum, e o quadro só mexe no uniforme do tempo", () => {
    const { s } = cena(PISTAS.find((d) => d.id === "porto")!)
    const vivas = s.children.filter((m): m is Mesh => m instanceof Mesh && m.name === "fundo-vivo")
    expect(vivas.length).toBeGreaterThan(0)
    expect(vivas.length).toBeLessThanOrEqual(3)
    for (const m of vivas) {
      expect(m.frustumCulled).toBe(false)
      const antes = s.children.length
      ;(m.onBeforeRender as () => void)()
      expect(s.children.length).toBe(antes)
    }
  })

  it("a mesma pista sai igual nas duas montagens (sorteio com semente)", () => {
    const d = PISTAS.find((q) => q.id === "sertao")!
    const a = contar(cena(d).s), b = contar(cena(d).s)
    expect(a).toEqual(b)
  })
})
