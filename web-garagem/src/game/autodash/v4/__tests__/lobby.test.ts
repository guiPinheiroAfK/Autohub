// Lobby (estudo 03-lobby.md): as chaves salvas são as de antes, o lobby lê e grava as
// mesmas que o jogo, e o cartão e os recordes aguentam dado salvo, vazio e estragado.
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { CARROS } from "../carros"
import { CHAVE_HORA, CHAVE_NEVOA } from "../hora"
import { MEDALHAS } from "../medalhas"
import { VARIANTES, cartao, gravarEscolhas, lerEscolhas, miniatura, quadroDeRecordes, recorde, recordeDrift, recordeTransito, tempo } from "../lobby"
import { PISTAS } from "../pista"
import {
  CHAVE_ACERTO, CHAVE_CAMBIO, CHAVE_CAMERA, CHAVE_CARRO, CHAVE_DRIFT, CHAVE_HISTORICO, CHAVE_LARGADA, CHAVE_PISTA, CHAVE_QUANTOS, CHAVE_RETROVISOR, CHAVE_RIVAIS, CHAVE_SEMENTE,
  CHAVE_TRANSITO, CHAVE_VOLTAS, FISICA, chaveFantasma, chaveRecordeDrift, chaveRecordeTransito, chaveTelemetria, lerAcerto, lerCarro, lerNivelRivais, lerPista,
} from "../salvos"
import { CHAVE_VISUAL, CHAVE_VISUAL_DIVIDIDA, lerVisual, salvarVisual } from "../visual"

const DUAS = ["proto-1", "serra-longa"] // as pistas com medalhas hoje

let m: Map<string, string>
beforeEach(() => {
  m = new Map()
  ;(globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k),
  }
})
afterEach(() => { delete (globalThis as { localStorage?: unknown }).localStorage })

/** Um fantasma que passa na checagem de lerFantasmaSalvo, com a volta em `t` s. */
const fantasma = (t: number) => JSON.stringify({ tempo: t, x: Array(20).fill(0), y: Array(20).fill(0), psi: Array(20).fill(0), s: Array(20).fill(0) })

describe("chaves salvas", () => {
  it("o texto de cada chave é o mesmo de antes de sair do jogo.ts", () => {
    expect(FISICA).toBe(7)
    expect(chaveFantasma("proto-1", "proto-gt-traseira-aderente")).toBe("autodash_v4_fantasma:f7:proto-1:proto-gt-traseira-aderente")
    expect(chaveTelemetria("serra-longa", "zenite-1")).toBe("autodash_v4_telemetria:f7:serra-longa:zenite-1")
    expect([CHAVE_CARRO, CHAVE_PISTA, CHAVE_CAMBIO, CHAVE_ACERTO, CHAVE_VOLTAS, CHAVE_CAMERA, CHAVE_RETROVISOR, CHAVE_HISTORICO, CHAVE_RIVAIS, CHAVE_SEMENTE]).toEqual([
      "autodash_v4_carro", "autodash_v4_pista", "autodash_v4_cambio", "autodash_v4_acerto3", "autodash_v4_voltas", "autodash_v4_camera",
      "autodash_v4_retrovisor", "autodash_v4_historico", "autodash_v4_rivais", "autodash_v4_semente",
    ])
  })

  it("a pintura não mora mais na chave do carro: trocar um não apaga o outro", () => {
    expect(CHAVE_VISUAL).not.toBe(CHAVE_CARRO)
    m.set(CHAVE_CARRO, "zenite")
    salvarVisual("zenite", { forma: "cupe", pintura: 4 })
    expect(lerCarro().id).toBe("zenite")
    expect(lerVisual("zenite").pintura).toBe(4)
  })

  it("a receita que estava na chave dividida ainda é lida", () => {
    m.set(CHAVE_VISUAL_DIVIDIDA, JSON.stringify({ v: 1, carros: { carcara: { forma: "cupe", pintura: 2 } } }))
    expect(lerVisual("carcara").pintura).toBe(2)
    expect(lerCarro()).toBe(CARROS[0]) // o JSON não é um carro: o padrão
  })

  it("sem armazenamento, valor estranho ou antigo: o padrão, sem erro", () => {
    delete (globalThis as { localStorage?: unknown }).localStorage
    expect(lerPista()).toBe(PISTAS[0]); expect(lerAcerto(CARROS[0])).toBe(CARROS[0].acertos[0]); expect(CARROS[0].acertos[0].def).toBe(CARROS[0].def); expect(lerNivelRivais()).toBe("tranquilos")
    ;(globalThis as { localStorage?: unknown }).localStorage = { getItem: () => { throw new Error("bloqueado") }, setItem: () => { throw new Error("cheio") } }
    expect(lerCarro()).toBe(CARROS[0])
    expect(() => gravarEscolhas(lerEscolhas())).not.toThrow()
    ;(globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }
    m.set(CHAVE_PISTA, "serra"); m.set(CHAVE_RIVAIS, "0"); m.set(CHAVE_ACERTO, "nada")
    expect(lerPista().id).toBe("serra-longa"); expect(lerNivelRivais()).toBeNull(); expect(lerAcerto(CARROS[1])).toBe(CARROS[1].acertos[0])
  })
})

describe("escolhas do lobby", () => {
  it("grava nas chaves que o jogo lê, e lê de volta o que as teclas gravaram", () => {
    gravarEscolhas({ pista: "serra-longa", picape: true, carro: "tormenta", acerto: "alta", rivais: "pareo", transito: false, dano: true, policia: false, via: "dupla", drift: false, traseira: "media", parque: true, largada: "meio", quantos: 7, voltas: 5, safety: false, combustivel: true, drs: "livre", classificacao: false, camera: 1, sequencial: true, embreagem: false, pintura: 6, hora: "noite", nevoa: true, estacao: "outono", tempo: "chuva", pneu: "duro", tc: "leve", abs: false, contra: true, hibridoManual: true })
    expect(m.get(CHAVE_LARGADA)).toBe("meio")
    expect(m.get(CHAVE_QUANTOS)).toBe("7")
    expect(m.get(CHAVE_PISTA)).toBe("serra-longa"); expect(m.get(CHAVE_CARRO)).toBe("tormenta"); expect(m.get(CHAVE_ACERTO)).toBe("alta")
    expect(m.get(CHAVE_RIVAIS)).toBe("pareo"); expect(m.get(CHAVE_CAMERA)).toBe("1"); expect(m.get(CHAVE_CAMBIO)).toBe("sequencial")
    expect(lerVisual("tormenta").pintura).toBe(6)
    expect(m.get(CHAVE_HORA)).toBe("noite"); expect(m.get(CHAVE_NEVOA)).toBe("1")
    expect(m.get("autodash_v4_via")).toBe("dupla")
    expect(JSON.parse(m.get("autodash_v4_ajudas")!)).toEqual({ tc: true, tcLeve: true, abs: false, contra: true, hibridoManual: true })
    expect(m.get("autodash_v4_safety_car")).toBe("0")
    expect(m.get("autodash_v4_combustivel")).toBe("1")
    expect(m.get("autodash_v4_drs")).toBe("livre")
    expect(m.get("autodash_v4_classificacao")).toBe("0")
    expect(lerEscolhas()).toEqual({ modo: "corrida", pista: "serra-longa", picape: true, carro: "tormenta", acerto: "alta", rivais: "pareo", transito: false, dano: true, policia: false, via: "dupla", drift: false, traseira: "media", parque: true, largada: "meio", quantos: 7, voltas: 5, safety: false, combustivel: true, drs: "livre", classificacao: false, camera: 1, sequencial: true, embreagem: false, pintura: 6, hora: "noite", nevoa: true, estacao: "outono", tempo: "chuva", pneu: "duro", tc: "leve", abs: false, contra: true, hibridoManual: true })
    // a tecla O do jogo grava "0" (pista livre); X grava a pista
    m.set(CHAVE_RIVAIS, "0"); m.set(CHAVE_PISTA, "proto-1")
    expect(lerEscolhas()).toMatchObject({ rivais: null, pista: "proto-1" })
  })

  it("dano desligado e polícia ligada de início; o recorde com dano não se mistura com o sem dano", () => {
    expect(lerEscolhas()).toMatchObject({ dano: false, policia: true })
    const chaves = (["dupla", "expressa"] as const).flatMap((v) => [false, true].map((d) => chaveRecordeTransito("rodovia", "x", v, d)))
    expect(new Set(chaves).size).toBe(4)
    // a mão dupla sempre rodou com dano: o recorde antigo é o dela com dano
    expect(chaves[1]).toBe(chaveRecordeTransito("rodovia", "x"))
    expect(chaveRecordeDrift("parque", "x", true)).not.toBe(chaveRecordeDrift("parque", "x"))
  })

  it("hora e névoa: só desenho, com chave própria; valor estranho volta para a hora da pista", () => {
    m.set(CHAVE_HORA, "meia-noite"); m.set(CHAVE_NEVOA, "sim")
    expect(lerEscolhas()).toMatchObject({ hora: "pista", nevoa: false })
  })

  it("o Trânsito tem chave própria e guarda o nível dos rivais para quando sair dele", () => {
    gravarEscolhas({ ...lerEscolhas(), rivais: "dificeis", transito: true })
    expect(m.get(CHAVE_TRANSITO)).toBe("1"); expect(m.get(CHAVE_RIVAIS)).toBe("dificeis")
    expect(lerEscolhas()).toMatchObject({ transito: true, rivais: "dificeis" })
    m.set(CHAVE_TRANSITO, "0")
    expect(lerEscolhas().transito).toBe(false)
  })

  it("o Drift tem chave própria, também guarda o nível dos rivais e nunca liga junto com o Trânsito", () => {
    gravarEscolhas({ ...lerEscolhas(), rivais: "pareo", transito: false, drift: true })
    expect(m.get(CHAVE_DRIFT)).toBe("1"); expect(m.get(CHAVE_RIVAIS)).toBe("pareo")
    expect(lerEscolhas()).toMatchObject({ drift: true, transito: false })
    gravarEscolhas({ ...lerEscolhas(), transito: true, drift: true })
    expect(m.get(CHAVE_DRIFT)).toBe("0")
    m.set(CHAVE_DRIFT, "1")
    expect(lerEscolhas().drift).toBe(false) // o Trânsito manda
  })

  it("recorde do Drift: o melhor entre as variantes do carro", () => {
    expect(recordeDrift("serra-longa", "carcara")).toBeNull()
    const [a, b] = VARIANTES.filter((v) => v.carro.id === "carcara")
    m.set(chaveRecordeDrift("serra-longa", a.idFisica), JSON.stringify({ pontos: 9000, tempo: 200, maior: 3000, sequencias: 12 }))
    m.set(chaveRecordeDrift("serra-longa", b.idFisica), JSON.stringify({ pontos: 12000, tempo: 210, maior: 4000, sequencias: 15 }))
    expect(recordeDrift("serra-longa", "carcara")).toBe(12000)
    expect(recordeDrift("serra-longa", "tormenta")).toBeNull()
  })

  it("recorde do Trânsito (na rodovia): o melhor entre as variantes do carro; estragado e o do circuito antigo não contam", () => {
    expect(recordeTransito("carcara")).toBeNull()
    m.set(chaveRecordeTransito("rodovia", VARIANTES[0].idFisica), JSON.stringify({ pontos: 4200, km: 3.1, quase: 9, combo: 3 }))
    m.set(chaveRecordeTransito("rodovia", VARIANTES[1].idFisica), "{estragado")
    m.set(chaveRecordeTransito("serra-longa", VARIANTES[1].idFisica), JSON.stringify({ pontos: 9999, tempo: 220, quase: 9, combo: 3 }))
    expect(recordeTransito(VARIANTES[0].carro.id)).toBe(4200)
    expect(chaveRecordeTransito("serra-longa", "x")).toBe("autodash_v4_transito_recorde:f7:serra-longa:x")
  })
})

describe("cartão e recordes", () => {
  it("vazio: sem tempo, sem medalha, meta bronze", () => {
    for (const p of DUAS) for (const c of CARROS) {
      const k = cartao(p, c.id)
      expect(k).toMatchObject({ melhor: null, com: null, tem: null, proxima: "bronze", alvo: MEDALHAS[p][c.id].bronze })
    }
    for (const l of quadroDeRecordes()) for (const t of l.tempos) expect(t).toEqual({ tempo: null, medalha: null })
  })

  it("com dados: o melhor entre as asas do carro, dizendo qual, e a medalha do carro", () => {
    for (const p of DUAS) {
      const md = MEDALHAS[p].carcara
      const alta = CARROS[0].acertos.find((a) => a.id === "alta")!
      m.set(chaveFantasma(p, CARROS[0].def.id), fantasma(md.bronze - 0.1))
      m.set(chaveFantasma(p, alta.def.id), fantasma(md.ouro - 0.1))
      const k = cartao(p, "carcara")
      expect(k.melhor).toBeCloseTo(md.ouro - 0.1); expect(k.com).toBe(alta.nome); expect(k.tem).toBe("ouro"); expect(k.proxima).toBeNull()
      // o tempo de um carro não vale para outro
      expect(cartao(p, "zenite").melhor).toBeNull()
    }
    const linhas = quadroDeRecordes()
    expect(linhas).toHaveLength(CARROS.length * 3)
    const padrao = linhas.find((l) => l.variante.idFisica === CARROS[0].def.id)!
    for (const [i, p] of PISTAS.entries()) if (DUAS.includes(p.id)) expect(padrao.tempos[i].medalha).toBe("bronze")
  })

  it("estragado: JSON quebrado, tempo zero, listas curtas ou de tamanhos diferentes viram 'sem volta'", () => {
    const ruins = ["{", "null", "42", '{"tempo":0,"x":[],"s":[]}', JSON.stringify({ tempo: 40, x: [1, 2], s: [1, 2] }), JSON.stringify({ tempo: 40, x: Array(20).fill(0), s: Array(5).fill(0) })]
    for (const p of DUAS) for (const v of VARIANTES) for (const r of ruins) {
      m.set(chaveFantasma(p, v.idFisica), r)
      expect(recorde(p, v.idFisica)).toBeNull()
    }
    for (const p of DUAS) for (const c of CARROS) expect(cartao(p, c.id).melhor).toBeNull()
  })
})

describe("miniatura e tempo", () => {
  it("o traçado sai de montarPista, fechado, com o comprimento da pista", () => {
    for (const p of PISTAS) {
      const mi = miniatura(p)
      expect(mi.caminho.startsWith("M")).toBe(true); expect(mi.caminho.endsWith("Z")).toBe(true)
      expect(mi.largura).toBeGreaterThan(50); expect(mi.altura).toBeGreaterThan(50)
      expect(mi.comprimento).toBeGreaterThan(500)
    }
  })
  it("escreve o tempo como o HUD", () => {
    expect(tempo(43.984)).toBe("43,98"); expect(tempo(64.49)).toBe("1:04,49"); expect(tempo(null)).toBe("—")
  })
})
