// Pacote 3, frente 2 (dono, 20/12): "controle de sensibilidade + câmera livre quando aperta o
// botão direito (igual o Roblox) + force feedback (na medida do possível)".
import { describe, expect, it } from "vitest"
import { novoCarro, velocidade } from "../carro"
import { CARROS } from "../carros"
import { AJUDAS_PADRAO, lerTeclas, novoControle } from "../controle"
import { FORCA_VOLANTE, RELATORIO, byteDaForca, forcaDoCarro } from "../forca-volante"
import { AJUSTE_PAD, converter } from "../gamepad"
import { OPCOES_PADRAO, lerOpcoes, volanteDoDedo, volanteDoGiro } from "../opcoes"

const def = CARROS[0].def
const solto = { value: 0, pressed: false }
const botoes = (gas: number) => Array.from({ length: 17 }, (_, i) => (i === 7 ? { value: gas, pressed: gas > 0.5 } : solto))

describe("sensibilidade", () => {
  it("o padrão é o de sempre e as opções salvas ficam dentro da faixa", () => {
    expect(OPCOES_PADRAO).toMatchObject({ sensibilidade: 1, zonaMorta: 0.08, curva: 1.6, gatilho: 1 })
    const o = lerOpcoes(JSON.stringify({ sensibilidade: 9, zonaMorta: -1, curva: "x" }))
    expect(o.sensibilidade).toBe(1.6)
    expect(o.zonaMorta).toBe(0.02)
    expect(o.curva).toBe(1.6)
  })

  it("nas teclas, mais sensibilidade vira o volante mais rápido; 1 é igual a antes", () => {
    const c = novoCarro(def)
    const vira = (s?: number) => { const ct = novoControle(); lerTeclas(ct, { esq: true, dir: false, gas: false, freio: false, mao: false }, c, AJUDAS_PADRAO, 0.05, null, s); return ct.volante }
    expect(vira(1)).toBe(vira())
    expect(vira(1.5)).toBeCloseTo(vira() * 1.5, 5)
    expect(vira(0.5)).toBeLessThan(vira())
  })

  it("no toque, mais sensibilidade chega ao batente com menos dedo e menos giro", () => {
    expect(volanteDoDedo(35, 70)).toBeGreaterThan(-1)
    expect(volanteDoDedo(35, 70, 2)).toBe(-1)
    expect(Math.abs(volanteDoGiro(15, 1.5))).toBeGreaterThan(Math.abs(volanteDoGiro(15)))
  })

  it("no controle, a zona morta, a curva do analógico e a dos gatilhos valem", () => {
    const b = botoes(0.5)
    expect(converter([0.1], b).volante).not.toBe(0) // 0,1 passa da zona de 0,08
    expect(converter([0.1], b, undefined, { ...AJUSTE_PAD, zonaMorta: 0.15 }).volante).toBe(0)
    const fino = converter([0.5], b, undefined, { ...AJUSTE_PAD, curva: 2.4 }).volante
    expect(Math.abs(fino)).toBeLessThan(Math.abs(converter([0.5], b).volante))
    expect(converter([0], b).gas).toBe(0.5) // reto: como sempre
    expect(converter([0], b, undefined, { ...AJUSTE_PAD, gatilho: 2 }).gas).toBeCloseTo(0.25)
  })
})

describe("força no volante (experimental)", () => {
  it("parado e reto, nada; parado e virado, uma mola leve puxa de volta", () => {
    const c = novoCarro(def)
    expect(forcaDoCarro(c)).toBe(0)
    c.delta = 0.3
    const f = forcaDoCarro(c)
    expect(f).toBeLessThan(0)
    expect(f).toBeGreaterThanOrEqual(-FORCA_VOLANTE.molaParado)
  })

  it("andando, segue a força lateral da frente e fica leve quando a frente escorrega", () => {
    const c = novoCarro(def); c.vx = 30
    const peso = def.massa * 9.81 * def.b / (def.a + def.b) * def.mu
    c.fyF = 0.5 * peso; c.usoF = 0.8
    const firme = forcaDoCarro(c)
    expect(firme).toBeCloseTo(-0.5)
    c.usoF = 1.3
    expect(Math.abs(forcaDoCarro(c))).toBeLessThan(Math.abs(firme))
    expect(velocidade(c)).toBe(30)
  })

  it("os relatórios do protocolo têm 7 bytes e a força vai de 0 a 255 com 0x80 no meio", () => {
    expect(byteDaForca(0)).toBe(0x80)
    expect(byteDaForca(1)).toBe(0xff)
    expect(byteDaForca(-1)).toBe(0x01)
    expect(byteDaForca(5)).toBe(0xff)
    for (const r of [RELATORIO.constante(0x90), RELATORIO.parar(), RELATORIO.semCentro()]) expect(r.length).toBe(7)
    expect([...RELATORIO.constante(0x90)].slice(0, 3)).toEqual([0x11, 0x08, 0x90])
  })
})
