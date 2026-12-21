import { describe, expect, it } from "vitest"
import { ACERTO_PADRAO } from "./acertos"
import { novoCarro } from "./carro"
import { CAMERAS_ESPECTADOR, ESPECTADOR, Espectador, type PilotoNaPista, porOrdem } from "./espectador"
import { alturaNaPista } from "./fitas-da-pista"
import type { Mundo } from "./mundo"
import { CorridaOnline } from "./online/corrida"
import type { Sessao } from "./online/sala"
import { montarPista, PISTAS } from "./pista"

const pista = montarPista(PISTAS[0])
const chao = (x: number, y: number, i: number) => alturaNaPista(pista, x, y, i)
const piloto = (id: string, i: number, acabou = false): PilotoNaPista => {
  const carro = novoCarro(ACERTO_PADRAO.def, pista.x[i], pista.y[i])
  carro.psi = pista.rumo[i]
  return { id, nome: id, carro, i, m: i, acabou }
}
const lista = () => [piloto("A", 400, true), piloto("B", 300), piloto("C", 200), piloto("D", 100)]
const novo = (alvo = "B") => new Espectador(pista, chao, alvo)
const longe = (a: number[], c: { x: number; y: number }) => Math.hypot(a[0] - c.x, a[1] - c.y)

describe("espectador da volta de desaceleração", () => {
  it("troca de piloto só entre quem ainda corre, dando a volta na lista", () => {
    const e = novo(), l = lista()
    e.trocar(l, 1); expect(e.alvo).toBe("C")
    e.trocar(l, 1); e.trocar(l, 1); expect(e.alvo).toBe("B")
    e.trocar(l, -1); expect(e.alvo).toBe("D")
  })

  it("quem chega fica na tela um instante e a câmera passa para o próximo; sem ninguém, acaba", () => {
    const e = novo(), l = lista()
    l[1].acabou = true
    expect(e.quadro(l, 1)).not.toBeNull(); expect(e.alvo).toBe("B")
    e.quadro(l, ESPECTADOR.chegou); expect(e.alvo).toBe("C")
    for (const p of l) p.acabou = true
    expect(e.quadro(l, 1)).not.toBeNull()
    expect(e.quadro(l, ESPECTADOR.chegou)).toBeNull()
  })

  it("quem sai da sala ou vai de guincho passa a vez na hora", () => {
    const e = novo(), f = novo(), l = lista()
    e.quadro(lista().filter((p) => p.id !== "B"), 0.016)
    expect(e.alvo).toBe("C")
    l[1].acabou = l[1].fora = true
    f.quadro(l, 0.016)
    expect(f.alvo).toBe("C")
  })

  it("toda câmera dá números válidos, acima do chão, e as de carro ficam perto dele", () => {
    for (const c of CAMERAS_ESPECTADOR) {
      const e = novo(), l = lista()
      e.quadro(l, 0.016); e.mudarCamera(c)
      const o = e.quadro(l, 0.016)!
      for (const v of [...o.de, ...o.para, o.fov]) expect(Number.isFinite(v), c).toBe(true)
      expect(o.de[2]).toBeGreaterThan(chao(o.de[0], o.de[1], -1))
      expect(longe(o.de, l[1].carro), c).toBeLessThan(200)
    }
  })

  it("arrastar sai da câmera de trás sem pulo e gira em volta do carro", () => {
    const e = novo(), l = lista(), antes = e.quadro(l, 0.016)!
    e.girar(0, 0)
    expect(e.camera).toBe("livre")
    const igual = e.quadro(l, 0.016)!
    expect(Math.hypot(igual.de[0] - antes.de[0], igual.de[1] - antes.de[1])).toBeLessThan(0.05)
    e.girar(180 / ESPECTADOR.gira, 0)
    const o = e.quadro(l, 0.016)!, c = l[1].carro
    // meia volta: a câmera está na frente do carro
    expect((o.de[0] - c.x) * Math.cos(c.psi) + (o.de[1] - c.y) * Math.sin(c.psi)).toBeGreaterThan(5)
  })

  it("o zoom aproxima na livre e fecha a lente nas prontas, dentro dos limites", () => {
    const e = novo(), l = lista(), d = e.orbita.dist
    e.aproximar(0.5); expect(e.orbita.dist).toBeCloseTo(d / 2)
    e.mudarCamera("tv")
    const aberto = e.quadro(l, 0.016)!.fov
    for (let k = 0; k < 50; k++) e.aproximar(0.8)
    expect(e.zoom).toBe(ESPECTADOR.zoom[1])
    expect(e.quadro(l, 0.016)!.fov).toBeLessThan(aberto)
  })

  it("o voo sai de onde a câmera estava, anda com as teclas e não entra no chão nem foge da pista", () => {
    const e = novo(), l = lista(), antes = e.quadro(l, 0.016)!
    e.mudarCamera("voo")
    const ini = e.quadro(l, 0)!
    expect(ini.de[0]).toBeCloseTo(antes.de[0]); expect(ini.de[2]).toBeCloseTo(antes.de[2])
    expect(e.tecla("w", true, l)).toBe(true)
    const depois = e.quadro(l, 1)!
    expect(Math.hypot(depois.de[0] - ini.de[0], depois.de[1] - ini.de[1], depois.de[2] - ini.de[2])).toBeGreaterThan(20)
    e.girar(0, -5000)
    for (let k = 0; k < 100; k++) e.quadro(l, 0.25)
    const o = e.quadro(l, 0.25)!
    expect(o.de[2]).toBeGreaterThanOrEqual(chao(o.de[0], o.de[1], -1) + ESPECTADOR.voo.chao - 1e-6)
    e.tecla("w", false, l)
    const p = e.quadro(l, 1)!.de
    expect(e.quadro(l, 1)!.de).toEqual(p)
  })

  it("no voo, escolher um piloto leva a câmera até ele", () => {
    const e = novo(), l = lista()
    e.quadro(l, 0.016); e.mudarCamera("voo"); e.mirar("D")
    expect(e.camera).toBe("atras")
    expect(longe(e.quadro(l, 0.016)!.de, l[3].carro)).toBeLessThan(10)
  })

  it("a ordem: quem chegou, quem corre pelos metros e, no fim, quem saiu", () => {
    const fora = { ...piloto("F", 0, true), fora: true }
    const l = [fora, piloto("X", 10), piloto("P1", 0, true), piloto("Y", 50), piloto("P2", 90, true)]
    expect(l.sort(porOrdem).map((p) => p.id)).toEqual(["P1", "P2", "Y", "X", "F"])
  })

  it("Esc e M continuam do jogo", () => {
    const e = novo()
    for (const k of ["escape", "m", "p", "enter"]) expect(e.tecla(k, true, lista())).toBe(false)
  })
})

describe("quem está na pista da sala ao vivo", () => {
  const w = { carro: novoCarro(ACERTO_PADRAO.def, 0, 0), proj: { i: 0, s: 0 } } as unknown as Mundo
  const remoto = (volta: number, s: number, terminou = false) => ({ carro: novoCarro(ACERTO_PADRAO.def, pista.x[s], pista.y[s]), ultimo: { volta, s, terminou } })
  const sala = (final = false) => {
    const nomes = new Map([[0, "EU"], [1, "ANA"], [2, "BIA"], [3, "CAIO"], [4, "DAVI"]])
    const sessao = {
      eu: 0, voltas: 3, emClassificacao: false, nomes, jogadores: [...nomes].map(([id, nome]) => ({ id, nome })),
      resultado: { final, ordem: [{ id: 2, tempo: 80 }, { id: 0, tempo: 90 }] },
      // o 4 entrou e ainda não mandou o carro
      remotos: new Map([[1, remoto(3, 100)], [2, remoto(4, 20, true)], [3, remoto(3, 200)]]),
    }
    const on = new CorridaOnline(sessao as unknown as Sessao, pista)
    on.meuTempo = 90
    return on
  }

  it("quem chegou na frente pela chegada, quem corre pelos metros, e fora quem não mandou o carro", () => {
    const l = sala().naPista(w)
    expect(l.map((p) => p.nome)).toEqual(["BIA", "EU", "CAIO", "ANA"])
    expect(l.filter((p) => !p.acabou).map((p) => p.nome)).toEqual(["CAIO", "ANA"])
  })

  it("com o resultado final da sala, não há mais a quem assistir", () => {
    expect(sala(true).naPista(w).every((p) => p.acabou)).toBe(true)
  })
})
