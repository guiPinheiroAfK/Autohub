// Shibuya precisa de gente andando: quem passa na calçada na frente das lojas e a multidão que
// atravessa o cruzamento quando o sinal abre. Tudo na mesma malha da torcida, a pose no shader.
import { describe, expect, it } from "vitest"
import { Euler, Matrix4, Object3D, Quaternion, Scene, Vector3 } from "three"
import { PISTA_TESTE, montarPista } from "../pista"
import { type Andar, type Assento, TORCIDA, Torcida, assentosDaCena } from "../torcida3d"

const pista = montarPista(PISTA_TESTE)
const atributos = (t: Torcida) => {
  const g = t.malha.geometry.attributes
  return {
    aS: Array.from(g.aS.array), aFase: Array.from(g.aFase.array), aPe: Array.from(g.aPe.array),
    aAnda: Array.from(g.aAnda.array), cor: Array.from(t.malha.instanceColor!.array), mat: Array.from(t.malha.instanceMatrix.array),
  }
}

describe("a gente que anda", () => {
  it("assentosDaCena leva o `andam` de cada lugar para o assento (no mesmo índice)", () => {
    const s = new Scene(), o = new Object3D()
    const vai: Andar = { comp: 18, vel: 1.4, sinal: true }, calcada: Andar = { comp: 30, vel: 1.2 }
    o.userData = { lugares: [new Vector3(0, 0, 0), new Vector3(1, 0, 0), new Vector3(2, 0, 0)], giros: [0, 1, 2], emPe: true, andam: [vai, null, calcada] }
    s.add(o)
    const as = assentosDaCena(s)
    expect(as[0].anda).toEqual(vai)
    expect(as[1].anda).toBeUndefined()
    expect(as[2]).toMatchObject({ giro: 2, anda: calcada })
  })

  it("aAnda tem (comp, vel, sinal) de quem anda e zeros para os outros; quem anda é de pé", () => {
    const as: Assento[] = [
      { x: 0, h: 0, z: 0, giro: 0 },
      { x: 1, h: 0, z: 0, giro: 0.5, anda: { comp: 18, vel: 1.4, sinal: true } },
      { x: 2, h: 0, z: 0, giro: 1, anda: { comp: 30, vel: 1.2 } },
    ]
    const t = new Torcida(as, pista)
    const a = Array.from(t.malha.geometry.attributes.aAnda.array)
    expect(a.slice(0, 3)).toEqual([0, 0, 0])
    expect(a.slice(3, 6).map((v) => +v.toFixed(4))).toEqual([18, 1.4, 1])
    expect(a.slice(6, 9).map((v) => +v.toFixed(4))).toEqual([30, 1.2, 0])
    expect(Array.from(t.malha.geometry.attributes.aPe.array)).toEqual([0, 1, 1])
  })

  it("quem anda não ganha o giro torto: a rotação da instância é o giro, certinho", () => {
    const giros = [0.3, -1.2, 2.5, Math.PI]
    const as: Assento[] = giros.map((g, k) => ({ x: k * 3, h: 0, z: 0, giro: g, pe: true, anda: { comp: 20, vel: 1.3 } }))
    const t = new Torcida(as, pista)
    const m = new Matrix4(), p = new Vector3(), q = new Quaternion(), e = new Vector3()
    giros.forEach((g, k) => {
      t.malha.getMatrixAt(k, m); m.decompose(p, q, e)
      const alvo = new Quaternion().setFromEuler(new Euler(0, g, 0))
      expect(Math.abs(q.dot(alvo))).toBeCloseTo(1, 6)
    })
  })

  it("os outros não mudam: `andam: [null, ...]` e gente andando em outro objeto não mexem no sorteio", () => {
    const lugares = Array.from({ length: 40 }, (_, k) => new Vector3(k, 0, 0))
    const cena = (andam?: (Andar | null)[], comAndantes = false) => {
      const s = new Scene(), o = new Object3D()
      o.userData = { lugares, ...(andam ? { andam } : {}) }; s.add(o)
      if (comAndantes) {
        const w = new Object3D()
        w.userData = { lugares: [new Vector3(0, 0, 5), new Vector3(3, 0, 5)], emPe: true, andam: [{ comp: 20, vel: 1.3 }, { comp: 15, vel: 1.5, sinal: true }] }
        s.add(w)
      }
      return assentosDaCena(s)
    }
    const base = atributos(new Torcida(cena(), pista))
    expect(atributos(new Torcida(cena(new Array(40).fill(null)), pista))).toEqual(base)
    // com quem anda depois, os 40 primeiros são os mesmos de antes (cores, fases, matrizes)
    const com = atributos(new Torcida(cena(undefined, true), pista))
    expect(com.aFase.slice(0, 40)).toEqual(base.aFase)
    expect(com.cor.slice(0, 120)).toEqual(base.cor)
    expect(com.mat.slice(0, 640)).toEqual(base.mat)
    expect(com.aAnda.slice(0, 120).every((v) => v === 0)).toBe(true)
  })

  it("na chuva quem anda fica (como quem está em pé)", () => {
    const as: Assento[] = Array.from({ length: 200 }, (_, k) => ({ x: k, h: 0, z: 0, giro: 0, anda: { comp: 10, vel: 1.2 } }))
    expect(new Torcida(as, pista, 31, { estacao: "verao", tempo: "chuva" }).total).toBe(200)
  })

  it("o shader traz o andar: o sinal, a calçada, a tesoura das pernas e o caminho", () => {
    const t = new Torcida([{ x: 0, h: 0, z: 0, giro: 0 }], pista)
    const mat = t.malha.material as unknown as { onBeforeCompile: (sh: unknown) => void; customProgramCacheKey: () => string }
    const sh = { uniforms: {} as Record<string, unknown>, vertexShader: "#include <begin_vertex>" }
    mat.onBeforeCompile(sh)
    expect(mat.customProgramCacheKey()).toBe("torcida-v4c")
    const v = sh.vertexShader
    expect(v).toContain("attribute vec3 aAnda;")
    expect(v).not.toContain("#include <begin_vertex>")
    expect(v).toContain(TORCIDA.sinal.ciclo.toFixed(1))
    expect(v).toContain("transformed *= vis;")
    expect(v).toContain("transformed.z -= prog * aAnda.x")
    expect(v).toContain("sin(passo) * sign(position.x)")
    expect(sh.uniforms).toHaveProperty("uT")
    // sanidade: parênteses e chaves fechados
    const conta = (c: string) => v.split(c).length - 1
    expect(conta("(")).toBe(conta(")"))
    expect(conta("{")).toBe(conta("}"))
  })
})
