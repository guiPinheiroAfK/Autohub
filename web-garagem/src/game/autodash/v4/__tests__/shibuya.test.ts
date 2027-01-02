// O Circuito de Shibuya (estudo 22, frente 3): a pista de rua de Tóquio, sempre de noite. A volta
// fecha sem box, o chão fora do asfalto é calçada, o piloto automático roda com todos os carros no
// tempo da tabela de ritmo, os rivais largam e andam, e o cenário (prédios, neon, telões, trilho do
// trem, multidão do Cruzamento) cabe no orçamento das pistas de cidade de antes.
import { Frustum, InstancedMesh, Matrix4, Mesh, type Object3D, PerspectiveCamera, Points, Scene } from "three"
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest"
import { jogadorQueOlha, montarCorrida, passoDoJogo } from "./apoio-corrida"
import { AMBIENTES, ambienteDe } from "../ambiente"
import { ASFALTO, HZ } from "../carro"
import { CARROS } from "../carros"
import { montarCenario } from "../cenario"
import { NEON_TOQUIO, TELAO, TOQUIO, VERTICAIS_TOQUIO, verticeDoCruzamento } from "../cenario-toquio"
import { NOME_AMBIENTE } from "../lobby"
import { superficie, temCalcada } from "../mundo"
import { HORA_FIXA, PISTAS, PISTA_SHIBUYA, type Pista, montarPista, pontoLateral, projetar } from "../pista"
import { FATORES, ritmoDe, tempoDoPiloto } from "../ritmo"
import { definirReflexo } from "../reflexo"
import { pontoDoVoo } from "../abertura"

beforeAll(() => {
  const ctx = new Proxy({}, { get: (_t, k) => (k === "measureText" ? () => ({ width: 100 }) : k === "createRadialGradient" || k === "createLinearGradient" ? () => ({ addColorStop: () => {} }) : k === "createImageData" ? (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }) : () => {}), set: () => true })
  ;(globalThis as unknown as { document: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) }
})
afterEach(() => { vi.restoreAllMocks() })

const montada = () => montarPista(PISTA_SHIBUYA)

/** Chamadas de desenho e triângulos da cena (a InstancedMesh vazia não desenha). */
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

/** A média por quadro do que a câmera de trás vê numa volta (o que a placa de vídeo desenha de fato). */
function porQuadro(s: Scene, p: Pista) {
  const cam = new PerspectiveCamera(62, 16 / 9, 0.3, 2500), f = new Frustum(), pm = new Matrix4()
  s.updateMatrixWorld(true)
  let tri = 0, ch = 0, n = 0
  for (let i = 0; i < p.n; i += 10, n++) {
    const a = pontoLateral(p, i, 0), h = p.rumo[i]
    cam.position.set(a.x - Math.cos(h) * 6, p.z[i] + 2.2, -(a.y - Math.sin(h) * 6))
    cam.lookAt(a.x + Math.cos(h) * 20, p.z[i] + 1, -(a.y + Math.sin(h) * 20)); cam.updateMatrixWorld()
    f.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse))
    s.traverse((o) => {
      if (!(o instanceof Mesh || o instanceof Points) || !o.visible) return
      const c = o instanceof InstancedMesh ? o.count : 1
      if (!c || (o.frustumCulled && !f.intersectsObject(o))) return
      ch++
      if (o instanceof Mesh) tri += ((o.geometry.index ? o.geometry.index.count : o.geometry.getAttribute("position").count) / 3) * c
    })
  }
  return { chamadas: ch / n, tri: tri / n }
}

function cenaDe(id: string) {
  const p = montarPista(PISTAS.find((q) => q.id === id)!), s = new Scene()
  montarCenario(s, p, () => 0, ambienteDe(p), 0x4f7a38)
  return { p, s }
}

describe("Shibuya: o traçado", () => {
  it("está na lista das pistas (no fim, a ordem das de antes não muda), em Tóquio, sempre de noite", () => {
    expect(PISTAS.at(-1)).toBe(PISTA_SHIBUYA)
    expect(PISTAS.slice(0, 7).map((d) => d.id)).toEqual(["proto-1", "serra-longa", "porto", "planalto", "litoral-longo", "internacional", "sertao"])
    expect(PISTA_SHIBUYA.ambiente).toBe("toquio")
    expect(HORA_FIXA.has("toquio")).toBe(true)
    const a = AMBIENTES.toquio
    expect(a.escuro).toBe(true)
    expect(a.hora).toBe("noite")
    expect(a.horaFixa).toBe(true)
    expect(NOME_AMBIENTE.toquio).toContain("noite")
  })
  it("fecha a volta, sem box, uns 2 km com o Cruzamento e as esquinas fechadas", () => {
    const p = montada(), n = p.n - 1
    expect(Math.hypot(p.x[n] - p.x[0], p.y[n] - p.y[0])).toBeLessThan(2)
    expect(p.pit).toBeFalsy()
    expect(p.comprimento).toBeGreaterThan(1900)
    expect(p.comprimento).toBeLessThan(2200)
    expect(p.curvas.map((c) => c.nome)).toEqual(expect.arrayContaining(["Cruzamento", "Esquina das Lanternas", "Esquina do Neon", "Curva do Trilho", "Chicane do Trem", "Esquina da Estação", "Esquina da Ladeira"]))
    // as esquinas de rua são fechadas de verdade (raio ≤ 22 m)
    expect(p.curvas.filter((c) => c.raio <= 22).length).toBeGreaterThanOrEqual(5)
  })
  it("fora do asfalto é calçada (chão duro até o muro), como nas outras pistas de rua", () => {
    const p = montada()
    expect(temCalcada(p)).toBe(true)
    for (const i of [100, 500, 1000, 1700]) {
      const q = pontoLateral(p, i, p.meia + 0.8)
      expect(superficie(p, projetar(p, q.x, q.y, i), true)).toBe(ASFALTO)
    }
  })
})

describe("Shibuya: o piloto automático e a tabela de ritmo", () => {
  // todos os carros (a tabela tem os 14), do piloto mais lento ao de 100%: roda sem travar (NaN se
  // travou ou cortou) e no tempo da tabela (±0,05 s), de onde saem os rivais e as medalhas
  for (const c of CARROS.filter((x) => !x.so)) it(`${c.id}: roda a volta no tempo da tabela`, () => {
    const p = montada(), tab = ritmoDe("shibuya", c.id)
    expect(tab).not.toBeNull()
    for (const k of [0, FATORES.length - 1]) {
      const t = tempoDoPiloto(p, c.def, FATORES[k])
      expect(Number.isFinite(t), `fator ${FATORES[k]}`).toBe(true)
      expect(Math.abs(t - tab![k]), `fator ${FATORES[k]}`).toBeLessThan(0.05)
    }
  }, 20_000)
})

describe("Shibuya: largada e rivais", () => {
  it("grade de 8 sem ninguém em cima de ninguém, e em 60 s todos andam sem travar", () => {
    const p = montada()
    const { rs, w } = montarCorrida(p, 7, "pareo", 3)
    const cs = [w.carro, ...rs.map((r) => r.carro)]
    for (let a = 0; a < cs.length; a++) for (let b = a + 1; b < cs.length; b++) expect(Math.hypot(cs[a].x - cs[b].x, cs[a].y - cs[b].y)).toBeGreaterThan(4)
    const cmd = jogadorQueOlha(p, 0.92, () => rs), longe: number[] = [], L = p.comprimento
    const ult = rs.map((r) => r.proj.s), anda = rs.map(() => 0)
    for (let q = 0; q < 60 * HZ; q++) {
      passoDoJogo(w, rs, p, cmd(w), longe)
      rs.forEach((r, k) => { let d = r.proj.s - ult[k]; if (d < -L / 2) d += L; if (d > L / 2) d -= L; anda[k] += d; ult[k] = r.proj.s })
    }
    // em 60 s cada rival anda mais de meia volta (nenhum preso numa esquina)
    for (const [k, r] of rs.entries()) expect(anda[k], r.nome).toBeGreaterThan(L / 2)
    expect(rs.every((r) => !r.guinchado)).toBe(true)
  }, 30_000)
})

describe("Shibuya: o cenário", () => {
  it("cabe no orçamento das pistas de antes: chamadas no teto do Centro, triângulos abaixo do Sertão", () => {
    const antes = ["proto-1", "serra-longa", "porto", "planalto", "litoral-longo", "internacional", "sertao", "centro", "subsolo"].map((id) => contar(cenaDe(id).s))
    const { s } = cenaDe("shibuya"), c = contar(s)
    expect(c.chamadas).toBeLessThanOrEqual(Math.max(...antes.map((x) => x.chamadas)))
    expect(c.tri).toBeLessThanOrEqual(Math.max(...antes.map((x) => x.tri)))
    // e não passa muito da cidade de antes (o Centro): no máximo 15% a mais de triângulos
    expect(c.tri).toBeLessThan(contar(cenaDe("centro").s).tri * 1.15)
  }, 30_000)
  it("por quadro, com a câmera de trás, desenha quase o mesmo que o Centro", () => {
    const sh = cenaDe("shibuya"), ce = cenaDe("centro")
    const a = porQuadro(sh.s, sh.p), b = porQuadro(ce.s, ce.p)
    expect(a.chamadas).toBeLessThanOrEqual(b.chamadas + 1)
    expect(a.tri).toBeLessThan(b.tri * 1.3)
  }, 30_000)
  it("a multidão espera nas esquinas do Cruzamento, fora da pista e de frente para a praça", () => {
    const { p, s } = cenaDe("shibuya"), v = verticeDoCruzamento(p)!
    const gente: { x: number; y: number }[] = []
    // (quem anda, nas calçadas e nas faixas, e os parados nos becos ficam num grupo à parte: `andam`)
    s.traverse((o) => { const l = o.userData.lugares as { x: number; z: number }[] | undefined; if (l && o.userData.emPe && !o.userData.andam) for (const q of l) gente.push({ x: q.x, y: -q.z }) })
    expect(gente.length).toBeGreaterThan(100)
    expect(gente.length).toBeLessThanOrEqual(4 * TOQUIO.gente)
    for (const g of gente) {
      expect(Math.hypot(g.x - v.x, g.y - v.y)).toBeLessThan((TOQUIO.praca + 1 + TOQUIO.calcadao.esquina) * Math.SQRT2 + 1) // as quatro esquinas além da praça (28/12: espalhadas por 13 m)
      const q = projetar(p, g.x, g.y)
      expect(Math.abs(q.lado)).toBeGreaterThan(p.muro)
    }
  })
  it("a cidade tem fundo: duas fileiras atrás da primeira, cada vez mais longe, e becos acesos", () => {
    const { p, s } = cenaDe("shibuya")
    // os prédios são as InstancedMesh da textura de fachada: a distância de cada um até a pista
    const longe: number[] = []
    s.traverse((o) => {
      if (!(o instanceof InstancedMesh) || o.count < 20) return
      const m = new Matrix4()
      for (let k = 0; k < o.count; k++) { o.getMatrixAt(k, m); const x = m.elements[12], y = -m.elements[14]; longe.push(Math.abs(projetar(p, x, y).lado)) }
    })
    const alem = (d: number) => longe.filter((x) => x > d).length
    // a primeira fileira fica a uns 20 m; a 2ª passa dos 35, a 3ª dos 55
    expect(alem(35)).toBeGreaterThan(longe.length * 0.3)
    expect(alem(55)).toBeGreaterThan(longe.length * 0.12)
    // e o resto da cidade até perto da silhueta (dono: "quando a câmera sobe... tem um vazio ali")
    expect(alem(150)).toBeGreaterThan(150)
    expect(alem(300)).toBeGreaterThan(20)
  }, 30_000)
  it("o helicóptero da abertura voa por cima da praça sem atravessar prédio", () => {
    const { p, s } = cenaDe("shibuya"), v = verticeDoCruzamento(p)!
    const batidas: string[] = []
    s.traverse((o) => {
      if (!(o instanceof InstancedMesh) || o.count < 20) return
      o.geometry.computeBoundingBox()
      const alto = o.geometry.boundingBox!.max.y, m = new Matrix4()
      for (let k = 0; k < o.count; k++) {
        o.getMatrixAt(k, m)
        const e = m.elements, x = e[12], y = -e[14], larg = Math.hypot(e[0], e[1], e[2]), fundo = Math.hypot(e[8], e[9], e[10])
        const ux = e[0] / larg, uy = -e[2] / larg
        for (let u = 0; u <= 1; u += 0.02) {
          const [cx, cy, ch] = pontoDoVoo(v, u), dx = cx - x, dy = cy - y
          const a = Math.abs(dx * ux + dy * uy) - larg / 2, b = Math.abs(-dx * uy + dy * ux) - fundo / 2
          // a câmera (com 3 m de folga) dentro da caixa do prédio
          if (a < 3 && b < 3 && ch < e[13] + alto + 3) { batidas.push(`u=${u.toFixed(2)} prédio ${alto} m a ${Math.hypot(dx, dy).toFixed(0)} m`); break }
        }
      }
    })
    expect(batidas).toEqual([])
  }, 30_000)
  it("gente anda nas calçadas e atravessa as faixas do Cruzamento no sinal, sem passar pela pista nem por dentro de prédio", () => {
    const { p, s } = cenaDe("shibuya"), v = verticeDoCruzamento(p)!
    let calcada = 0, faixa = 0
    s.traverse((o) => {
      const andam = o.userData.andam as ({ comp: number; vel: number; sinal?: boolean } | null)[] | undefined
      if (!andam) return
      const l = o.userData.lugares as { x: number; z: number }[], g = o.userData.giros as number[]
      andam.forEach((a, k) => {
        if (!a) return
        if (a.sinal) faixa++; else calcada++
        expect(a.vel).toBeGreaterThan(0.9); expect(a.vel).toBeLessThan(2.1)
        // o caminho todo, do começo (o lugar) para o -z do giro, fora da pista
        for (let t = 0; t <= 1; t += 0.25) {
          const x = l[k].x - Math.sin(g[k]) * a.comp * t, y = -(l[k].z - Math.cos(g[k]) * a.comp * t)
          expect(Math.abs(projetar(p, x, y).lado), `${a.sinal ? "faixa" : "calçada"} ${k}`).toBeGreaterThan(p.muro)
        }
        if (a.sinal) expect(Math.hypot(l[k].x - v.x, -l[k].z - v.y)).toBeLessThan(TOQUIO.praca * 1.6)
      })
    })
    expect(calcada).toBeGreaterThan(150)
    expect(faixa).toBeGreaterThan(20)
  }, 30_000)
  it("a lataria reflete o neon da rua: as laterais do cubo mudam, cada uma a sua", () => {
    const neon = AMBIENTES.toquio.neonNoReflexo!
    expect(neon.length).toBeGreaterThanOrEqual(5)
    const sem = definirReflexo({ zenite: AMBIENTES.toquio.zenite })!, com = definirReflexo({ zenite: AMBIENTES.toquio.zenite, neon })!
    expect(com).not.toBe(sem)
    // as quatro laterais (px, nx, pz, nz) são quatro ruas; sem neon, a mesma face nas quatro
    const lados = [0, 1, 4, 5].map((k) => (com.images as unknown[])[k])
    expect(new Set(lados).size).toBe(4)
    const lados0 = [0, 1, 4, 5].map((k) => (definirReflexo({ zenite: 0x123456 })!.images as unknown[])[k])
    expect(new Set(lados0).size).toBe(1)
  })
  it("os letreiros são inventados e o telão troca de anúncio sem desenhar nada de novo", () => {
    // nada de marca real: só as palavras de rua e as marcas do próprio jogo
    expect(NEON_TOQUIO.length).toBeGreaterThanOrEqual(10)
    expect(VERTICAIS_TOQUIO.length).toBeGreaterThanOrEqual(10)
    const { s } = cenaDe("shibuya")
    const animados: Mesh[] = []
    s.traverse((o) => { if (o instanceof Mesh && o.onBeforeRender.toString() !== Mesh.prototype.onBeforeRender.toString()) animados.push(o) })
    expect(animados.length).toBe(2) // o telão e o trem
    const telao = animados.find((m) => m.frustumCulled)!, trem = animados.find((m) => !m.frustumCulled)!
    const tex = (telao.material as { map: { offset: { y: number } } }).map
    const agora = vi.spyOn(performance, "now")
    const chamar = (m: Mesh, t: number) => { agora.mockReturnValue(t * 1000); m.onBeforeRender(null as never, null as never, null as never, m.geometry, m.material as never, null as never) }
    chamar(telao, 0.1); const y0 = tex.offset.y
    chamar(telao, TELAO.troca + 0.1); expect(tex.offset.y).not.toBe(y0)
    // o trem anda pelo trilho (e volta: ida e volta, parando na estação)
    chamar(trem, 1); const x0 = trem.position.x, z0 = trem.position.z
    chamar(trem, 6); expect(Math.hypot(trem.position.x - x0, trem.position.z - z0)).toBeGreaterThan(50)
    expect(trem.position.y).toBeGreaterThan(TOQUIO.trilho.alto - 0.5)
  })
})
