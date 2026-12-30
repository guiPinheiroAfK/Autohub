// Os níveis de gráficos (graficos.ts; dono, 28/12: "achei muito interessante o controle de
// gráficos"): o Automático pelo aparelho, a migração do guardado de antes, a tabela que só cresce
// do Baixo ao Alto, o acabamento que não nasce sem WebGL2 de verdade e o molhado encadeado.
import { afterEach, describe, expect, it } from "vitest"
import { MeshLambertMaterial, ShaderChunk, type WebGLRenderer } from "three"
import { ESCALA } from "../escala"
import { JANELAS_PARA_BAIXAR, NIVEIS, ORDEM_NIVEIS, baixarNaVisita, detectarNivel, deveBaixarNivel, esquecerVisita, nivelAbaixo, nivelDe, nivelDetectado } from "../graficos"
import { lerOpcoes } from "../opcoes"
import { Acabamento, GRADES, OMBRO_NO_THREE, materialDoAcabamento } from "../acabamento"
import { MOLHADO_REFLEXO, molharAsfalto } from "../molhado3d"

afterEach(() => esquecerVisita())

describe("o Automático escolhe pelo aparelho", () => {
  it("computador: Alto com placa boa, Médio na integrada antiga, Baixo sem placa", () => {
    expect(detectarNivel({ toque: false, gpu: "ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0)" })).toBe("alto")
    expect(detectarNivel({ toque: false, gpu: "ANGLE (Intel, Intel(R) Iris(R) Xe Graphics Direct3D11)" })).toBe("alto")
    expect(detectarNivel({ toque: false, gpu: "ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11 vs_5_0 ps_5_0)" })).toBe("medio")
    expect(detectarNivel({ toque: false, gpu: "Google SwiftShader" })).toBe("baixo")
    expect(detectarNivel({ toque: false, gpu: "" })).toBe("alto")
  })
  it("celular: Médio só no forte (8 núcleos, memória boa, placa que não é fraca); o resto, Baixo", () => {
    expect(detectarNivel({ toque: true, nucleos: 8, memoria: 8, gpu: "Adreno (TM) 740" })).toBe("medio")
    expect(detectarNivel({ toque: true, nucleos: 8, gpu: "Adreno (TM) 750" })).toBe("medio")
    expect(detectarNivel({ toque: true, nucleos: 8, memoria: 8, gpu: "Adreno (TM) 610" })).toBe("baixo")
    expect(detectarNivel({ toque: true, nucleos: 8, memoria: 4, gpu: "Adreno (TM) 740" })).toBe("baixo")
    expect(detectarNivel({ toque: true, nucleos: 4, memoria: 8, gpu: "Adreno (TM) 740" })).toBe("baixo")
    expect(detectarNivel({ toque: true, nucleos: 8, memoria: 8, gpu: "Mali-G57" })).toBe("baixo")
    expect(detectarNivel({ toque: true, nucleos: 8, memoria: 8, gpu: "Apple GPU" })).toBe("baixo")
    expect(detectarNivel({ toque: true, nucleos: 8, memoria: 8, gpu: "" })).toBe("baixo") // placa escondida
  })
  it("a escolha manda; no auto vale o detectado, com o teto da visita", () => {
    expect(nivelDe({ graficos: "medio" }, true, "baixo")).toBe("medio")
    expect(nivelDe({ graficos: "auto" }, false, "medio")).toBe("medio")
    expect(nivelDetectado(false)).toBe("alto") // sem document: placa "" no computador
    baixarNaVisita("medio")
    expect(nivelDetectado(false)).toBe("medio")
    expect(nivelDe({ graficos: "alto" }, false)).toBe("alto") // o teto é só do Automático
  })
})

describe("o guardado de antes", () => {
  it("leve vira Baixo, completo vira Alto, estranho vira Automático", () => {
    expect(lerOpcoes(JSON.stringify({ graficos: "leve" })).graficos).toBe("baixo")
    expect(lerOpcoes(JSON.stringify({ graficos: "completo" })).graficos).toBe("alto")
    expect(lerOpcoes(JSON.stringify({ graficos: "medio" })).graficos).toBe("medio")
    expect(lerOpcoes(JSON.stringify({ graficos: "ultra" })).graficos).toBe("auto")
  })
})

describe("o Automático baixa quando pesa", () => {
  it("só depois de 3 janelas pesadas seguidas com a resolução no piso", () => {
    expect(deveBaixarNivel(JANELAS_PARA_BAIXAR, ESCALA.piso)).toBe(true)
    expect(deveBaixarNivel(JANELAS_PARA_BAIXAR - 1, ESCALA.piso)).toBe(false)
    expect(deveBaixarNivel(10, ESCALA.piso + ESCALA.passo)).toBe(false)
    expect(nivelAbaixo("alto")).toBe("medio")
    expect(nivelAbaixo("medio")).toBe("baixo")
    expect(nivelAbaixo("baixo")).toBe("baixo")
  })
})

describe("a tabela dos níveis", () => {
  it("do Baixo ao Alto nenhum número cai e nada que liga desliga", () => {
    const num = (v: unknown): number[] => typeof v === "number" ? [v] : typeof v === "boolean" ? [v ? 1 : 0] : v && typeof v === "object" ? Object.values(v).flatMap(num) : []
    for (let i = 1; i < ORDEM_NIVEIS.length; i++) {
      const a = NIVEIS[ORDEM_NIVEIS[i - 1]], b = NIVEIS[ORDEM_NIVEIS[i]]
      for (const k of Object.keys(a) as (keyof typeof a)[]) {
        if (k === "cena") continue // a fração da cena 3D vale junto com o teto de pixels (abaixo)
        const va = num(a[k]), vb = num(b[k])
        va.forEach((x, j) => expect(vb[j], `${ORDEM_NIVEIS[i]}.${k}`).toBeGreaterThanOrEqual(x))
      }
      // os pixels da cena 3D (teto × fração; 30/12) também não caem
      for (const l of ["toque", "mesa"] as const) expect(b.pixel[l] * b.cena[l], `${ORDEM_NIVEIS[i]}.pixel×cena`).toBeGreaterThanOrEqual(a.pixel[l] * a.cena[l])
    }
  })
  it("o Baixo é o leve de antes: sem pós-processo, sem retrovisor, um terço da torcida, 1 pixel por pixel", () => {
    const b = NIVEIS.baixo
    expect(b).toMatchObject({ posProcesso: false, retrovisor: false, hudSombra: false, sombras: false, reflexoPx: 0, marcas: 2400, faiscas: 160 })
    expect(b.torcida).toBeCloseTo(1 / 3)
    expect(b.pixel).toEqual({ toque: 1, mesa: 1 })
  })
})

describe("o acabamento", () => {
  it("não nasce sem WebGL2 de verdade (os renderers de mentira dos testes)", () => {
    const mentira = { capabilities: { isWebGL2: true }, info: { render: {} } } as unknown as WebGLRenderer
    expect(Acabamento.possivel(mentira)).toBe(false)
    expect(Acabamento.possivel({ getContext: () => ({}), capabilities: { isWebGL2: false } } as unknown as WebGLRenderer)).toBe(false)
    expect(Acabamento.possivel({ getContext: () => ({}), capabilities: { isWebGL2: true } } as unknown as WebGLRenderer)).toBe(true)
  })
  it("o ombro do Neutral entrou no chunk do Three e o passe final chama o mesmo tom", () => {
    expect(OMBRO_NO_THREE).toBe(true)
    expect(ShaderChunk.tonemapping_pars_fragment).toContain("return OmbroNeutro( color * toneMappingExposure )")
    const m = materialDoAcabamento()
    expect(m.fragmentShader).toContain("#include <tonemapping_pars_fragment>")
    expect(m.fragmentShader).toContain("CustomToneMapping( c )")
    expect(m.fragmentShader).toContain("sRGBTransferOETF")
    for (const u of ["tDiffuse", "toneMappingExposure", "uContraste", "uSat", "uLift", "uGain", "uVinheta", "uBorrao", "uCentro"]) expect(m.uniforms[u], u).toBeDefined()
  })
  it("toda pista tem a cor dela", () => {
    for (const nome of ["dia", "serra", "porto", "litoral", "rodovia", "sertao", "cidade", "quarto", "subsolo", "toquio"] as const) expect(GRADES[nome].exposicao).toBeGreaterThan(0)
  })
})

describe("o molhado do asfalto encadeia o remendo que já havia", () => {
  it("os dois remendos entram e a chave de cache leva os dois", () => {
    const mat = new MeshLambertMaterial()
    mat.customProgramCacheKey = () => "ruido-teste"
    mat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace("#include <map_fragment>", "#include <map_fragment>\n// RUIDO") }
    molharAsfalto(mat, true, { zenite: 0x334455, horizonte: 0x778899 }, false)
    const sh = { vertexShader: "void main() {\n#include <project_vertex>\n}", fragmentShader: "void main() {\n#include <map_fragment>\n#include <normal_fragment_maps>\n#include <opaque_fragment>\n}", uniforms: {} as Record<string, { value: unknown }> }
    mat.onBeforeCompile(sh as never, {} as never)
    expect(sh.fragmentShader).toContain("// RUIDO")
    expect(sh.fragmentShader).toContain(MOLHADO_REFLEXO.trim().split("\n")[0])
    expect(sh.fragmentShader).toContain("#include <map_fragment>")
    expect(sh.uniforms.uMolhado).toBeDefined()
    expect(mat.customProgramCacheKey()).toContain("ruido-teste")
    expect(mat.customProgramCacheKey()).toContain("asfalto-molhado")
  })
})
