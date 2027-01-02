// Opções do aparelho (opcoes.ts): o que está salvo errado cai no padrão, o celular inclinado vira
// para o lado certo nas duas paisagens, e o armazenamento cheio abre espaço sozinho (salvos.ts).
import { afterEach, describe, expect, it } from "vitest"
import { INCLINAR, OPCOES_PADRAO, giroDoCelular, larguraDoToque, lerOpcoes, volanteDoDedo, volanteDoGiro } from "../opcoes"
import { CHAVE_VOLTAS, gravar } from "../salvos"

describe("opções salvas", () => {
  it("vazio ou estragado: padrão", () => {
    for (const t of [null, "", "{", "3", "null"]) expect(lerOpcoes(t)).toEqual(OPCOES_PADRAO)
  })
  it("cada campo se defende sozinho", () => {
    const o = lerOpcoes(JSON.stringify({ direcao: "volante", tamanho: "gigante", geral: 4, motor: "alto", efeitos: 0.5, vibrar: false }))
    expect(o).toEqual({ direcao: "volante", tamanho: "normal", vibrar: false, graficos: "auto", fps: false, reflexo: "bonito", nitidez: "nativa", retroModo: "sempre", retroSegundos: 15, retroQps: 30, sensibilidade: 1, zonaMorta: 0.08, curva: 1.6, gatilho: 1, calma: false, contraste: false, daltonico: false, legendas: false, geral: 1, motor: 1, efeitos: 0.5, musica: 1, dev: false })
  })
  it("gráficos: o guardado de antes de 28/12 migra para os níveis, o estranho vira automático", () => {
    expect(lerOpcoes(JSON.stringify({ graficos: "leve" })).graficos).toBe("baixo")
    expect(lerOpcoes(JSON.stringify({ graficos: "completo" })).graficos).toBe("alto")
    for (const g of ["baixo", "medio", "alto", "auto"] as const) expect(lerOpcoes(JSON.stringify({ graficos: g })).graficos).toBe(g)
    for (const g of ["ultra", 3, null, "Medio"]) expect(lerOpcoes(JSON.stringify({ graficos: g })).graficos).toBe("auto")
  })
  it("botões grandes e câmbio manual pedem mais espaço do HUD", () => {
    expect(larguraDoToque({ ...OPCOES_PADRAO, tamanho: "grande" }, true)).toBeGreaterThan(larguraDoToque(OPCOES_PADRAO, false))
  })
})

describe("virar inclinando", () => {
  // paisagem com o topo do aparelho para a esquerda (angle 90): em pé na mão, gamma = -90 e
  // beta = 0; girar como um volante no sentido do relógio muda o beta
  it("reto não vira, nas duas paisagens", () => {
    expect(Math.abs(giroDoCelular(0, -80, 90))).toBeLessThan(0.01)
    expect(Math.abs(giroDoCelular(0, 80, 270))).toBeLessThan(0.01)
    expect(Math.abs(giroDoCelular(80, 0, 0))).toBeLessThan(0.01)
  })
  it("virar o aparelho para os dois lados dá sinais contrários, e nas duas paisagens o mesmo lado", () => {
    const a = giroDoCelular(20, -70, 90), b = giroDoCelular(-20, -70, 90), c = giroDoCelular(-20, 70, 270)
    expect(Math.sign(a)).toBe(-Math.sign(b))
    expect(Math.sign(a)).toBe(Math.sign(c))
  })
  it("deitado na mesa não vira", () => expect(giroDoCelular(2, -3, 90)).toBe(0))
  it("zona morta no meio, batente no cheio e esquerda positiva", () => {
    expect(volanteDoGiro(INCLINAR.morta)).toBe(0)
    expect(volanteDoGiro(INCLINAR.cheio + 20)).toBe(-1)
    expect(volanteDoGiro(-INCLINAR.cheio)).toBe(1)
    expect(volanteDoDedo(-70, 70)).toBe(1)
    expect(volanteDoDedo(200, 70)).toBe(-1)
  })
})

describe("armazenamento cheio", () => {
  const g = globalThis as Record<string, unknown>, antes = g.localStorage
  afterEach(() => { g.localStorage = antes })
  it("joga fora a metade mais velha das voltas até caber", () => {
    const m = new Map<string, string>(), LIMITE = 400
    g.localStorage = {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => {
        let t = v.length
        for (const [c, x] of m) if (c !== k) t += x.length
        if (t > LIMITE) throw new Error("QuotaExceededError")
        m.set(k, v)
      },
    }
    const voltas = Array.from({ length: 30 }, (_, i) => `volta-${i}`)
    expect(gravar(CHAVE_VOLTAS, JSON.stringify(voltas))).toBe(true)
    expect(gravar("outra", "x".repeat(200))).toBe(true)
    const ficou = JSON.parse(m.get(CHAVE_VOLTAS)!) as string[]
    expect(ficou.length).toBeLessThan(30)
    expect(ficou.at(-1)).toBe("volta-29")
    expect(gravar("enorme", "x".repeat(900))).toBe(false) // não cabe nem com tudo fora
  })
})
