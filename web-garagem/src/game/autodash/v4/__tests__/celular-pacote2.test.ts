// Pacote 2 do celular (levantamento de 18/12): HUD legível deitado e gráficos leves.
import { describe, expect, it } from "vitest"
import { ZOOM_HUD, noCanto, zoomDoHud } from "../hud-zoom"
import { OPCOES_PADRAO, graficosLeves, lerOpcoes } from "../opcoes"

describe("o HUD no celular deitado", () => {
  it("cresce na tela baixa até a letra ficar no tamanho certo, e nada no computador", () => {
    expect(zoomDoHud(1080)).toBe(1)
    expect(zoomDoHud(540)).toBe(1)
    const z = zoomDoHud(390) // celular comum deitado
    expect(z).toBeGreaterThan(1.25)
    expect(390 / 540 * z).toBeCloseTo(ZOOM_HUD.alvo, 1)
    expect(zoomDoHud(300)).toBe(ZOOM_HUD.maximo) // nunca passa do teto
    expect(zoomDoHud(0)).toBe(1)
  })
  it("o canto do bloco fica parado e o resto cresce a partir dele", () => {
    const chamadas: string[] = []
    const x = { translate: (a: number, b: number) => chamadas.push(`t${a},${b}`), scale: (a: number) => chamadas.push(`s${a}`) } as unknown as CanvasRenderingContext2D
    noCanto(x, 100, 540, 1); expect(chamadas).toEqual([])
    noCanto(x, 100, 540, 1.3); expect(chamadas).toEqual(["t100,540", "s1.3", "t-100,-540"])
  })
})

describe("gráficos leves", () => {
  // dono, 28/12: "leve"/"completo" viraram os níveis Baixo/Médio/Alto (graficos.ts); sem placa
  // conhecida (os testes), o automático segue leve no toque e cheio no computador
  it("no automático: leve no toque, cheio no computador; a escolha manda", () => {
    expect(graficosLeves({ graficos: "auto" }, true)).toBe(true)
    expect(graficosLeves({ graficos: "auto" }, false)).toBe(false)
    expect(graficosLeves({ graficos: "alto" }, true)).toBe(false)
    expect(graficosLeves({ graficos: "medio" }, true)).toBe(false)
    expect(graficosLeves({ graficos: "baixo" }, false)).toBe(true)
  })
  it("as opções antigas (sem gráficos nem FPS) abrem no automático e sem FPS", () => {
    expect(lerOpcoes(JSON.stringify({ direcao: "volante", geral: 0.5 }))).toMatchObject({ direcao: "volante", graficos: "auto", fps: false })
    expect(lerOpcoes(JSON.stringify({ graficos: "leve", fps: true }))).toMatchObject({ graficos: "baixo", fps: true })
    expect(lerOpcoes(JSON.stringify({ graficos: "completo" })).graficos).toBe("alto")
    expect(lerOpcoes(JSON.stringify({ graficos: "ultra" })).graficos).toBe(OPCOES_PADRAO.graficos)
  })
})
