// Pacote C dos gráficos (28/12): os lotes de partículas por nível, o que cada piso levanta e marca, e o
// ruído do chão encadeado no shader.
import { beforeAll, describe, expect, it, vi } from "vitest"
import { type BufferAttribute, type BufferGeometry, type Mesh, MeshLambertMaterial, MeshPhongMaterial, type Points, Scene, ShaderLib, Vector3 } from "three"
import { novoCarro } from "../carro"
import { CARROS } from "../carros"
import { montarEstacao } from "../estacao3d"
import { NIVEIS, ORDEM_NIVEIS } from "../graficos"
import { FAISCA, type ExtraDasParticulas, PNEU_SUJO, Particulas } from "../particulas3d"
import { PISTAS, montarPista, pontoLateral } from "../pista"
import { texRuidoDoChao, variarChao } from "../variacao-chao"

beforeAll(() => {
  const gr = { addColorStop() {} }
  const ctx = new Proxy({}, { get: (_t, k) => (k === "createRadialGradient" ? () => gr : () => {}), set: () => true })
  vi.stubGlobal("document", { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) })
})

const pista = montarPista(PISTAS[0])
interface Privado { fumacaVida: Float32Array; faiscaVida: Float32Array; faiscaTipo: Uint8Array; marcas: BufferGeometry; marcaIdx: number; faiscas: Points }

function montar(extra: ExtraDasParticulas, spray: readonly [number, number, number] | null = null) {
  const s = new Scene(), pt = new Particulas(s, pista, spray, 0x111111, null, extra)
  return { s, pt, p: pt as unknown as Privado }
}

/** O carro andando a `v` m/s, `lado` m fora do meio da pista, no ponto `i`. */
function carroEm(i: number, lado: number, v: number) {
  const c = novoCarro(CARROS[0].def), q = pontoLateral(pista, i, lado)
  c.x = q.x; c.y = q.y; c.psi = pista.rumo[i]; c.vx = v
  return c
}

/** Anda um segundo e devolve os tipos de ponto vivos no lote das faíscas. */
function tipos(extra: ExtraDasParticulas, grama: number, spray: readonly [number, number, number] | null = null) {
  const { pt, p } = montar(extra, spray), c = carroEm(20, grama ? pista.meia + 3 : 0, 30)
  pt.sentir(grama, 0, undefined, { x: 0, y: 0 }, 0, null, 0)
  for (let k = 0; k < 30; k++) pt.soltarFaiscas(c, 1 / 60, pista.z[20])
  return new Set([...p.faiscaVida].flatMap((v, k) => (v > 0 ? [p.faiscaTipo[k]] : [])))
}

describe("os lotes por nível", () => {
  it.each(ORDEM_NIVEIS)("%s", (nivel) => {
    const { p } = montar({ nivel })
    expect(p.fumacaVida.length).toBe(NIVEIS[nivel].fumaca)
    expect(p.faiscaVida.length).toBe(NIVEIS[nivel].faiscas)
    expect(p.marcas.getAttribute("position").count).toBe(NIVEIS[nivel].marcas * 4)
  })

  it("sem nível ficam os de sempre, e o desenho segue em três chamadas", () => {
    const { s, p } = montar({})
    expect([p.fumacaVida.length, p.faiscaVida.length]).toEqual([900, 160])
    expect(s.children.length).toBe(3)
  })
})

describe("o que sai de cada piso", () => {
  it("asfalto seco: nada", () => expect(tipos({ chao: "grama", tempo: "seco" }, 0).size).toBe(0))
  it("neve", () => expect([...tipos({ chao: "grama", tempo: "neve" }, 0)]).toEqual([FAISCA.neve]))
  it("fora da pista na terra", () => expect([...tipos({ chao: "terra", tempo: "seco" }, 1)]).toEqual([FAISCA.terra]))
  it("fora da pista no concreto: nada", () => expect(tipos({ chao: "concreto", tempo: "seco" }, 1).size).toBe(0))
  it("chuva", () => expect([...tipos({ chao: "grama", tempo: "chuva" }, 0, [0.8, 0.8, 0.9])]).toEqual([FAISCA.agua]))
})

describe("as marcas", () => {
  /** Anda 20 m em linha reta sem escorregar e conta os quadriláteros. */
  function andar(extra: ExtraDasParticulas, lado: number) {
    const { pt, p } = montar(extra), c = carroEm(20, lado, 20)
    for (let k = 0; k < 60; k++) { pt.marcar(c, 20); c.x += Math.cos(c.psi) / 3; c.y += Math.sin(c.psi) / 3 }
    return p
  }

  it("sem escorregar: nada no asfalto seco, sulco na neve e no chão mole fora da pista", () => {
    expect(andar({ chao: "terra", tempo: "seco" }, 0).marcaIdx).toBe(0)
    expect(andar({ chao: "terra", tempo: "neve" }, 0).marcaIdx).toBeGreaterThan(20)
    const p = andar({ chao: "terra", tempo: "seco" }, pista.meia + 3)
    expect(p.marcaIdx).toBeGreaterThan(20)
    const cor = p.marcas.getAttribute("color") as BufferAttribute, borda = p.marcas.getAttribute("marcaBorda") as BufferAttribute
    expect(cor.getW(0)).toBeCloseTo(0.65 * 0.5, 5) // fraco: o carro só passou
    expect(borda.getX(0)).toBeGreaterThan(cor.getX(0)) // a beira mais clara que o fundo
    // a face olha para cima (virada para baixo ela não aparece)
    const pos = p.marcas.getAttribute("position") as BufferAttribute, idx = p.marcas.getIndex()!
    for (let t = 0; t < 2; t++) {
      const [a, b, d] = [0, 1, 2].map((k) => new Vector3().fromBufferAttribute(pos, idx.getX(t * 3 + k)))
      expect(b.sub(a).cross(d.sub(a)).y).toBeGreaterThan(0)
    }
    const uv = p.marcas.getAttribute("marcaUv") as BufferAttribute
    expect(uv.getX(2)).toBeGreaterThan(uv.getX(0))
    expect([uv.getY(0), uv.getY(1)]).toEqual([0, 1])
  })

  it("na neve, em cima do asfalto, o rastro é lama escura (não o risco branco da neve fofa)", () => {
    const cor = andar({ chao: "terra", tempo: "neve" }, 0).marcas.getAttribute("color") as BufferAttribute
    expect(Math.max(cor.getX(0), cor.getY(0), cor.getZ(0))).toBeLessThan(0.1)
  }, 30_000)

  it("o pneu sujo (dono, 28/12): pega a terra fora da pista e larga um rastro que apaga no asfalto", () => {
    const { pt, p } = montar({ chao: "terra", tempo: "seco" })
    const c = carroEm(20, pista.meia + 3, 20)
    for (let k = 0; k < 15; k++) { pt.marcar(c, 20); c.x += Math.cos(c.psi) / 3; c.y += Math.sin(c.psi) / 3 }
    expect(pt.sujeiraDaRoda(0)).toBe(1)
    // de volta ao meio da pista, andando reto sem escorregar
    const q = pontoLateral(pista, 22, 0); c.x = q.x; c.y = q.y
    const antes = p.marcaIdx
    for (let k = 0; k < 300; k++) { pt.marcar(c, 22); c.x += Math.cos(c.psi) / 3; c.y += Math.sin(c.psi) / 3 }
    expect(p.marcaIdx).toBeGreaterThan(antes + 20)
    expect(pt.sujeiraDaRoda(0)).toBeLessThan(0.2) // 100 m rodados: mais de duas meias-vidas
    expect(pt.corDaSujeira(0)![0]).toBeGreaterThan(pt.corDaSujeira(0)![2]) // a cor do barro, não cinza
    const cor = p.marcas.getAttribute("color") as BufferAttribute
    expect(cor.getW(((p.marcaIdx - 1) % 2400) * 4)).toBeLessThan(cor.getW((antes % 2400) * 4)) // apagando
    expect(PNEU_SUJO.meiaVida).toBeGreaterThan(20)
  }, 30_000)
})

/** O shader do Three depois do remendo do material. */
function compilar(m: MeshLambertMaterial | MeshPhongMaterial) {
  const lib = (m as MeshPhongMaterial).isMeshPhongMaterial ? ShaderLib.phong : ShaderLib.lambert
  const sh = { vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader, uniforms: {} as Record<string, unknown> }
  m.onBeforeCompile(sh as never, {} as never)
  return sh
}

describe("o ruído do chão", () => {
  it("uma textura só, de 256, ocupando de 0 a 255", () => {
    const t = texRuidoDoChao()
    expect(texRuidoDoChao()).toBe(t)
    expect(t.image.width).toBe(256)
    const d = t.image.data as Uint8Array
    let lo = 255, hi = 0
    for (let k = 0; k < d.length; k += 4) { lo = Math.min(lo, d[k]); hi = Math.max(hi, d[k]) }
    expect([lo, hi]).toEqual([0, 255])
  })

  it("encadeia o remendo anterior, mantém o map_fragment e muda a chave", () => {
    const m = new MeshLambertMaterial()
    m.onBeforeCompile = (s) => { s.uniforms.antes = { value: 1 } }
    variarChao(m, "chao", "baixo")
    const sh = compilar(m)
    expect(sh.uniforms.antes).toBeDefined()
    expect(sh.uniforms.uRuidoV).toBeDefined()
    expect(sh.fragmentShader).toContain("#include <map_fragment>")
    expect(sh.fragmentShader).not.toContain("#define RUIDO2")
    expect(m.customProgramCacheKey()).toContain("|ruido-chao-1")
  })

  it("neve com quina azulada; cristais só do Médio para cima; brilho em manchas no asfalto Phong do Alto", () => {
    const neve = (n: "baixo" | "medio") => { const m = new MeshLambertMaterial(); variarChao(m, "neve", n); return compilar(m).fragmentShader }
    expect(neve("baixo")).toContain("vec3(0.04, 0.07, 0.11)")
    expect(neve("baixo")).not.toContain("pisca")
    expect(neve("medio")).toContain("pisca")
    const asfalto = new MeshPhongMaterial()
    variarChao(asfalto, "asfalto", "alto")
    expect(compilar(asfalto).fragmentShader).toContain("specularStrength *=")
  })

  it("os montes e os bonecos de neve recebem o remendo", () => {
    const s = new Scene()
    montarEstacao(s, pista, { tempo: "neve", estacao: "inverno" }, () => 0, () => false, () => true, "medio")
    const chaves = s.children.map((o) => ((o as Mesh).material as MeshLambertMaterial).customProgramCacheKey())
    expect(chaves.filter((k) => k.includes("|ruido-neve")).length).toBeGreaterThanOrEqual(5)
  })
})
