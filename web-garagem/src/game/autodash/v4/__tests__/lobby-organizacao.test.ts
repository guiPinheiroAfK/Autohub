// Lobby claro (estudo 20, frente A): os modos em grupos sem linha sobrando, toda pista com o
// ambiente escrito, as miniaturas em fileiras parelhas e a faixa de primeira vez, que só aparece
// para quem nunca jogou e some de vez ao fechar.
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { CHAVE_CARREIRA, novaCarreira } from "../carreira"
import { PISTA_PARQUE } from "../drift"
import {
  CHAVE_BOAS_VINDAS, CHAVE_MODO_LOBBY, GRUPOS_MODOS, MODOS_LOBBY, NOME_AMBIENTE, VARIANTES,
  ambienteDe, colunasPistas, fecharBoasVindas, gravarEscolhas, jaJogou, lerEscolhas, mostrarBoasVindas,
} from "../lobby"
import { PISTAS } from "../pista"
import { chaveFantasma } from "../salvos"

let m: Map<string, string>
beforeEach(() => {
  m = new Map()
  ;(globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k),
  }
})
afterEach(() => { delete (globalThis as { localStorage?: unknown }).localStorage })

/** Um fantasma que passa na checagem de lerFantasmaSalvo (como em lobby.test.ts). */
const fantasma = (t: number) => JSON.stringify({ tempo: t, x: Array(20).fill(0), y: Array(20).fill(0), psi: Array(20).fill(0), s: Array(20).fill(0) })

describe("modos em grupos", () => {
  it("os grupos têm os sete modos, cada um uma vez, na ordem de MODOS_LOBBY (← → anda pelos sete)", () => {
    expect(GRUPOS_MODOS.flatMap((g) => g.modos)).toEqual(MODOS_LOBBY)
    expect(GRUPOS_MODOS.map((g) => g.nome)).toEqual(["Corrida rápida", "Aprender"])
  })

  it("Aprender é Tutorial e Escola; a corrida rápida cabe em 3 + 2 no celular, sem linha sobrando", () => {
    expect(GRUPOS_MODOS[1].modos).toEqual(["tutorial", "escola"])
    // a grade de 6 colunas do celular: os 3 primeiros ocupam 2 cada, os outros 3 cada
    const vaos = GRUPOS_MODOS[0].modos.map((_, i) => (i < 3 ? 2 : 3))
    expect(vaos.reduce((a, b) => a + b, 0)).toBe(12)
    expect(GRUPOS_MODOS[0].modos).toHaveLength(5)
  })
})

describe("pistas no lobby", () => {
  it("toda pista do lobby (e o Parque do Drift) diz onde é, as três novas inclusive", () => {
    for (const p of [...PISTAS, PISTA_PARQUE]) expect(ambienteDe(p), p.id).toMatch(/\S/)
    const por = Object.fromEntries(PISTAS.map((p) => [p.id, ambienteDe(p)]))
    expect(por.centro).toBe(NOME_AMBIENTE.cidade)
    expect(por.centro).toContain("noite")
    expect(por.quarto).toContain("dentro de casa")
    expect(por.subsolo).toContain("garagem")
  })

  it("as miniaturas vão em duas fileiras parelhas (11 com Shibuya: 6 + 5; 12 no Drift: 6 + 6), até 8 por fileira", () => {
    expect(colunasPistas(PISTAS.length)).toBe(6)
    expect(colunasPistas(PISTAS.length + 1)).toBe(6)
    expect(colunasPistas(4)).toBe(4)
    expect(colunasPistas(0)).toBe(1)
    expect(colunasPistas(30)).toBe(8)
    for (let n = 7; n <= 16; n++) {
      const c = colunasPistas(n), fileiras = Math.ceil(n / c)
      expect(fileiras, `${n} pistas`).toBe(2)
      expect(c * fileiras - n, `${n} pistas: vagas na última fileira`).toBeLessThanOrEqual(1)
    }
  })
})

describe("faixa de primeira vez", () => {
  it("aparece para quem nunca jogou e some de vez ao fechar", () => {
    expect(jaJogou()).toBe(false)
    expect(mostrarBoasVindas()).toBe(true)
    fecharBoasVindas()
    expect(m.get(CHAVE_BOAS_VINDAS)).toBe("1")
    expect(mostrarBoasVindas()).toBe(false)
  })

  it("a chave é nova e da V4", () => {
    expect(CHAVE_BOAS_VINDAS).toMatch(/^autodash_v4_/)
    expect(CHAVE_BOAS_VINDAS).not.toBe(CHAVE_MODO_LOBBY)
  })

  it("quem já gravou as escolhas no lobby (todo CORRER grava) não vê", () => {
    gravarEscolhas(lerEscolhas())
    expect(m.has(CHAVE_MODO_LOBBY)).toBe(true)
    expect(mostrarBoasVindas()).toBe(false)
  })

  it("quem tem carreira, nota da escola, conquista ou volta salva não vê", () => {
    const casos: [string, () => void][] = [
      ["carreira", () => m.set(CHAVE_CARREIRA, JSON.stringify(novaCarreira()))],
      ["escola", () => m.set("autodash_v4_escola", JSON.stringify({ freada: 2 }))],
      ["conquista", () => m.set("autodash_v4_conquistas", JSON.stringify({ valor: {}, ganhas: { bronze: 1 } }))],
      ["volta", () => m.set(chaveFantasma(PISTAS[0].id, VARIANTES[0].idFisica), fantasma(61.2))],
    ]
    for (const [nome, salvar] of casos) {
      m.clear()
      expect(mostrarBoasVindas(), `${nome}: antes`).toBe(true)
      salvar()
      expect(jaJogou(), nome).toBe(true)
      expect(mostrarBoasVindas(), nome).toBe(false)
    }
  })

  it("save estragado não conta como jogo, e sem armazenamento nada quebra", () => {
    m.set("autodash_v4_escola", "{nada")
    m.set("autodash_v4_conquistas", "[]")
    expect(jaJogou()).toBe(false)
    ;(globalThis as { localStorage?: unknown }).localStorage = { getItem: () => { throw new Error("bloqueado") }, setItem: () => { throw new Error("cheio") } }
    expect(() => mostrarBoasVindas()).not.toThrow()
    expect(() => fecharBoasVindas()).not.toThrow()
  })
})
