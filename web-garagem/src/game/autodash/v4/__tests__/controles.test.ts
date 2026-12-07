// Controles personalizados (controles.ts): trocar tecla e botão, as reservadas, o salvo
// estragado, e o controle lendo os botões escolhidos.
import { describe, expect, it } from "vitest"
import { CONTROLES_PADRAO, atribuirBotao, atribuirTecla, lerControles, limparTecla, mapaTeclas, nomeTecla, rotuloAcao, sombras } from "../controles"
import { acoesDosBotoes, converter } from "../gamepad"

const botoes = (v: Record<number, number> = {}) => Array.from({ length: 17 }, (_, i) => ({ value: v[i] ?? 0, pressed: (v[i] ?? 0) > 0.5 }))

describe("controles personalizados", () => {
  it("o padrão: WASD e setas, Shift freio de mão, Espaço embreagem, E/Q marchas", () => {
    const m = mapaTeclas(CONTROLES_PADRAO)
    expect(m.w).toBe("gas"); expect(m.arrowup).toBe("gas"); expect(m.shift).toBe("mao"); expect(m[" "]).toBe("embreagem")
    expect(m.e).toBe("sobe"); expect(m.q).toBe("reduz")
    expect(rotuloAcao(CONTROLES_PADRAO, "gas")).toBe("W / ↑")
    expect(nomeTecla(" ")).toBe("Espaço")
  })

  it("trocar a tecla tira ela de quem usava; Ctrl, Esc e Enter não entram", () => {
    const c = atribuirTecla(CONTROLES_PADRAO, "mao", 0, " ")!
    expect(c.teclas.mao).toEqual([" "])
    expect(c.teclas.embreagem).toEqual([]) // perdeu o Espaço
    expect(CONTROLES_PADRAO.teclas.embreagem).toEqual([" "]) // o padrão não muda
    expect(atribuirTecla(c, "embreagem", 0, "Control")).toBeNull()
    expect(atribuirTecla(c, "gas", 0, "Escape")).toBeNull()
    expect(atribuirTecla(c, "gas", 0, "Enter")).toBeNull()
    expect(atribuirTecla(c, "gas", 0, "")).toBeNull()
    const d = atribuirTecla(c, "embreagem", 1, "j")!
    expect(d.teclas.embreagem).toEqual(["j"])
    expect(sombras(d)).toEqual([{ tecla: "j", funcao: "telemetria" }])
    expect(limparTecla(d, "gas", 0).teclas.gas).toEqual(["arrowup"])
  })

  it("trocar o botão troca com quem usava", () => {
    const c = atribuirBotao(CONTROLES_PADRAO, "embreagem", 0) // A era o freio de mão
    expect(c.botoes.embreagem).toBe(0)
    expect(c.botoes.mao).toBe(1)
  })

  it("o salvo estragado ou com reservadas volta ao padrão no que não vale", () => {
    expect(lerControles("lixo")).toEqual(CONTROLES_PADRAO)
    expect(lerControles(null)).toEqual(CONTROLES_PADRAO)
    const c = lerControles(JSON.stringify({ teclas: { gas: ["control", "i"] }, botoes: { mao: 99, embreagem: 3 } }))
    expect(c.teclas.gas).toEqual(["i"])
    expect(c.botoes.mao).toBe(0)
    expect(c.botoes.embreagem).toBe(3)
    expect(lerControles(JSON.stringify(c))).toEqual(c)
  })

  it("o controle lê os botões escolhidos; um botão de dirigir sai das ações fixas", () => {
    const c = atribuirBotao(CONTROLES_PADRAO, "embreagem", 3) // Y era voltar para a pista
    expect(converter([0, 0], botoes({ 3: 1 }), c.botoes).embreagem).toBe(true)
    expect(converter([0, 0], botoes({ 1: 1 }), c.botoes).embreagem).toBe(false)
    expect(acoesDosBotoes(c.botoes)[3]).toBeUndefined()
    expect(acoesDosBotoes(CONTROLES_PADRAO.botoes)[3]).toBe("resgate")
    expect(acoesDosBotoes(atribuirBotao(CONTROLES_PADRAO, "sobe", 12).botoes)[12]).toBe("sobe")
  })

  it("a cruz vira quando o analógico está parado", () => {
    expect(converter([0, 0], botoes({ 14: 1 })).volante).toBe(1)
    expect(converter([0, 0], botoes({ 15: 1 })).volante).toBe(-1)
    expect(converter([-1, 0], botoes({ 15: 1 })).volante).toBe(1) // o analógico manda
  })
})
