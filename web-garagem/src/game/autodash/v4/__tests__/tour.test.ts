// O tour das novidades (estudo 22, frente 9): a lista, o que cada item grava, Próximo e Anterior
// nas pontas, e as opções do jogador de volta ao sair.
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { CARROS } from "../carros"
import { lerTempo } from "../clima"
import { lerHora } from "../hora"
import { gravarEscolhas, lerEscolhas } from "../lobby"
import { gravarJeitoDosRivais, lerJeitoDosRivais } from "../opcoes"
import { PISTAS } from "../pista"
import { PREPARACAO_ORIGINAL, gravarPreparacao, lerPreparacao } from "../preparacao"
import { CHAVE_CARRO, CHAVE_PISTA, lerCamera, lerCarro, lerNivelRivais, lerPista, lerQuantosRivais, lerVoltasCorrida } from "../salvos"
import {
  CHAVE_TOUR, CHAVE_TOUR_ANTES, ITENS_TOUR, TOTAL_TOUR, alternarBarraDoTour, anterior, comecarTour, devolverOpcoes, devolverSeSobrou,
  irPara, lerTour, montarItem, proximo, relerTour, sairDoTour,
} from "../tour"
import { CHAVE_VISUAL, lerVisual, salvarVisual } from "../visual"
import { CENAS_ANIMACAO } from "../vitrine-animacoes"

let local: Map<string, string>, sessao: Map<string, string>
const armazem = (m: Map<string, string>) => ({
  getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k),
})
const g = globalThis as { localStorage?: unknown; sessionStorage?: unknown }
beforeEach(() => {
  local = new Map(); sessao = new Map()
  g.localStorage = armazem(local); g.sessionStorage = armazem(sessao)
  relerTour()
})
afterEach(() => { delete g.localStorage; delete g.sessionStorage; relerTour() })

const item = (numero: string) => ITENS_TOUR.find((i) => i.numero === numero)!

describe("a lista", () => {
  it("tem os 12 assuntos na ordem pedida, o 9 com três pistas, cada um com título e o que olhar", () => {
    expect(ITENS_TOUR.map((i) => i.numero)).toEqual(["1", "2", "3", "4", "5", "6", "7", "8", "9a", "9b", "9c", "10", "11", "12"])
    expect(TOTAL_TOUR).toBe(12)
    for (const i of ITENS_TOUR) { expect(i.titulo).toMatch(/\S/); expect(i.olhar).toMatch(/\S/) }
    expect(ITENS_TOUR.map((i) => i.abre.tipo)).toEqual(["abertura", "jogo", "jogo", "jogo", "jogo", "jogo", "jogo", "jogo", "jogo", "jogo", "jogo", "sorteio", "carreira", "garagem"])
  })

  it("pista, carro e cena existem; cena do F8 só em pista com boxes", () => {
    for (const i of ITENS_TOUR) {
      const pista = i.escolhas?.pista
      if (pista) expect(PISTAS.map((p) => p.id), i.numero).toContain(pista)
      if (i.escolhas?.carro) expect(CARROS.map((c) => c.id), i.numero).toContain(i.escolhas.carro)
      if (i.abre.tipo === "jogo" && i.abre.cena) {
        expect(CENAS_ANIMACAO.map((c) => c.id as string)).toContain(i.abre.cena)
        expect(PISTAS.find((p) => p.id === pista)!.pit, i.numero).toBeTruthy()
      }
    }
    expect(["4", "7", "8"].map((n) => (item(n).abre as { cena?: string }).cena)).toEqual(["chuva", "fim", "champanhe"])
  })

  it("cada item grava o que diz, e o jogo lê de volta", () => {
    for (const i of ITENS_TOUR) {
      montarItem(i)
      if (!i.escolhas) continue
      expect(lerPista().id, i.numero).toBe(i.escolhas.pista)
      expect(lerCarro().id, i.numero).toBe(i.escolhas.carro)
      expect(lerVoltasCorrida(), i.numero).toBe(i.escolhas.voltas ?? 0)
      expect(lerNivelRivais(), i.numero).toBe(i.escolhas.rivais ?? null)
    }
    montarItem(item("3"))
    expect([lerTempo(), lerCamera(), lerHora()]).toEqual(["chuva", 3, "noite"])
    montarItem(item("5"))
    expect([lerQuantosRivais(), lerNivelRivais(), lerJeitoDosRivais(), lerVoltasCorrida(), lerTempo()]).toEqual([7, "pareo", "sujos", 5, "seco"])
    montarItem(item("6"))
    expect([lerPista().id, lerCarro().id, lerVoltasCorrida(), lerPreparacao("kitsune").freio, lerJeitoDosRivais()]).toEqual(["serra-longa", "kitsune", 8, 3, "duros"])
  })
})

describe("Próximo e Anterior", () => {
  it("param nas pontas e não pedem para montar de novo", () => {
    comecarTour()
    const { vez } = lerTour()
    anterior()
    expect(lerTour()).toMatchObject({ i: 0, vez })
    proximo()
    expect(lerTour()).toMatchObject({ i: 1, vez: vez + 1 })
    irPara(99)
    const fim = lerTour()
    expect(fim.i).toBe(ITENS_TOUR.length - 1)
    proximo()
    expect(lerTour()).toBe(fim)
  })

  it("o índice sobrevive ao recarregar, e `?tour` de novo não volta ao começo", () => {
    irPara(5)
    relerTour()
    expect(sessao.has(CHAVE_TOUR)).toBe(true)
    comecarTour()
    expect(lerTour()).toMatchObject({ ativo: true, i: 5 })
  })

  it("o F6 só abre, esconde e mostra a barra: não monta nada", () => {
    alternarBarraDoTour()
    expect(lerTour()).toMatchObject({ ativo: true, visivel: true, montou: false, vez: 0 })
    alternarBarraDoTour()
    expect(lerTour().visivel).toBe(false)
    alternarBarraDoTour()
    sairDoTour()
    expect(lerTour()).toMatchObject({ ativo: false, vez: 0 })
  })
})

describe("as opções do jogador", () => {
  const doJogador = () => {
    gravarEscolhas({ ...lerEscolhas(), modo: "drift", drift: true, pista: "porto", carro: "oni", camera: 2, tempo: "neve" })
    gravarJeitoDosRivais("educados")
    gravarPreparacao("kitsune", { ...PREPARACAO_ORIGINAL, motor: 2 })
  }

  it("voltam ao sair, inclusive a preparação e o visual, e o que não existia some", () => {
    doJogador()
    salvarVisual("taifu", { ...lerVisual("taifu"), pintura: 3 })
    const antes = new Map(local)
    comecarTour()
    for (const i of ITENS_TOUR) montarItem(i)
    salvarVisual("taifu", { ...lerVisual("taifu"), pintura: 8 })
    sairDoTour(); devolverOpcoes()
    expect([lerPista().id, lerCarro().id, lerCamera(), lerTempo(), lerJeitoDosRivais()]).toEqual(["porto", "oni", 2, "neve", "educados"])
    expect(lerPreparacao("kitsune")).toEqual({ ...PREPARACAO_ORIGINAL, motor: 2 })
    expect(local.get(CHAVE_VISUAL)).toBe(antes.get(CHAVE_VISUAL))
    expect(local.has(CHAVE_TOUR_ANTES)).toBe(false)
  })

  it("quem nunca escolheu nada continua sem chaves de escolha", () => {
    montarItem(item("2"))
    devolverOpcoes()
    expect([local.has(CHAVE_PISTA), local.has(CHAVE_CARRO)]).toEqual([false, false])
  })

  it("o item sem escolhas fica com as do jogador, não com as do anterior", () => {
    doJogador()
    montarItem(item("5"))
    montarItem(item("10"))
    expect([lerPista().id, lerCarro().id, lerJeitoDosRivais()]).toEqual(["porto", "oni", "educados"])
  })

  it("aba fechada no meio do tour: na visita seguinte voltam", () => {
    doJogador()
    comecarTour(); montarItem(item("2"))
    sessao.clear(); relerTour()
    devolverSeSobrou()
    expect([lerPista().id, lerCarro().id]).toEqual(["porto", "oni"])
  })
})
