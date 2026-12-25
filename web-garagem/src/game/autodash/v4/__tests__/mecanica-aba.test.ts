// A aba Mecânica (estudo 19, frente 4, etapa 2): as seções cobrem todos os grupos uma vez, e o
// efeito de cada peça é medido (a ficha, a máxima, o dinamômetro e uma volta do piloto), não chutado.
import { describe, expect, it } from "vitest"
import { CARROS } from "../carros"
import { tocar } from "../jogo-entrada"
import { SECOES_MECANICA, efeitoDaPeca, medirVolta, soComAPeca } from "../medir-pecas"
import { GRUPOS_PREP } from "../preparacao"
import { LeitorPad } from "../gamepad"

const def = (id: string) => CARROS.find((c) => c.id === id)!.def

describe("aba Mecânica", () => {
  it("as seções têm cada grupo exatamente uma vez", () => {
    const todos = SECOES_MECANICA.flatMap((s) => s.grupos)
    expect([...todos].sort()).toEqual(GRUPOS_PREP.map((g) => g.chave).sort())
  })

  it("o efeito da peça é o medido: turbo grande ganha torque, 0–100 e volta; o semi-slick freia mais curto", () => {
    const d = def("kitsune"), t = efeitoDaPeca(d, "turbo", 3, true)
    expect(t.torque).toBeGreaterThan(0.15)
    expect(t.zeroCem).toBeLessThan(-0.1)
    expect(t.volta!).toBeLessThan(-0.5)
    const f = efeitoDaPeca(d, "pneu", 2)
    expect(f.freio).toBeLessThan(-0.5); expect(f.torque).toBe(0); expect(f.volta).toBeUndefined()
    // a volta fica guardada pelo id de física: medir de novo devolve o mesmo número
    expect(medirVolta(soComAPeca(d, "turbo", 3))).toBe(medirVolta(soComAPeca(d, "turbo", 3)))
  }, 30000)

  it("o nitro do toque segura o mesmo botão da tecla (e não entra pausado)", () => {
    const jg = { criarSom() {}, pausado: false, nitroTecla: false, teclas: {} } as unknown as Parameters<typeof tocar>[0]
    tocar(jg, "nitro", true); expect(jg.nitroTecla).toBe(true)
    tocar(jg, "nitro", false); expect(jg.nitroTecla).toBe(false)
    ;(jg as { pausado: boolean }).pausado = true
    tocar(jg, "nitro", true); expect(jg.nitroTecla).toBe(false)
  })

  it("o controle lê o botão do nitro pela ação (sem botão de fábrica, nada)", () => {
    const l = new LeitorPad()
    expect(l.segura("nitro")).toBe(false)
  })
})
