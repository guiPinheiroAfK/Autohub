// Quando os efeitos novos (DRS, estouro, faísca do assoalho, pedra da brita, marca de pneu,
// calor do escape e zebra) disparam. Só as contas: o som e o desenho leem daqui.
import { describe, expect, it } from "vitest"
import { CARRO_TESTE, novoCarro } from "../carro"
import { linhaDoDRS, retaDoDRS } from "../drs3d"
import {
  EFEITOS, aquecerEscape, compressao, estouroNaReducao, faiscaDoAssoalho, marcasDoPneu, novoDRS, passoDRS,
  pedrasDaBrita, somDaZebra, vaporDoEscape,
} from "../efeitos-carro"
import { PISTA_TESTE, montarPista } from "../pista"

describe("DRS (só som e HUD)", () => {
  const n = 1000, zona = { linha: 200, fim: 500 }
  const andar = (e: ReturnType<typeof novoDRS>, de: number, ate: number, freio = 0) => {
    const sons: string[] = []
    for (let i = de; i <= ate; i++) { const s = passoDRS(e, i % n, n, zona, freio); if (s) sons.push(`${s}@${i % n}`) }
    return sons
  }

  it("abre ao cruzar a linha e fecha no fim da reta, um clack de cada", () => {
    const e = novoDRS()
    expect(andar(e, 150, 600)).toEqual(["abre@200", "fecha@501"])
    expect(e.aberta).toBe(false)
  })

  it("cruzar a linha num passo grande (quadro lento) também abre", () => {
    const e = novoDRS()
    passoDRS(e, 190, n, zona, 0)
    expect(passoDRS(e, 207, n, zona, 0)).toBe("abre")
  })

  it("fecha no freio e não reabre na mesma reta", () => {
    const e = novoDRS()
    andar(e, 190, 260)
    expect(e.aberta).toBe(true)
    expect(passoDRS(e, 261, n, zona, 0.8)).toBe("fecha")
    expect(andar(e, 262, 480)).toEqual([])
  })

  it("passando a linha freando não abre", () => {
    const e = novoDRS()
    expect(andar(e, 190, 230, 0.5)).toEqual([])
  })

  it("rebobinar ou resetar (salto) fecha calado; de ré não abre", () => {
    const e = novoDRS()
    andar(e, 190, 300)
    expect(passoDRS(e, 100, n, zona, 0)).toBeNull()
    expect(e.aberta).toBe(false)
    // de ré, cruzando a linha de trás para a frente
    const r = novoDRS()
    for (let i = 210; i >= 190; i--) expect(passoDRS(r, i, n, zona, 0)).toBeNull()
  })

  it("funciona com a zona passando pela amostra 0", () => {
    const e = novoDRS(), z = { linha: 980, fim: 120 }
    const sons: string[] = []
    for (let k = 950; k <= 1150; k++) { const s = passoDRS(e, k % n, n, z, 0); if (s) sons.push(`${s}@${k % n}`) }
    expect(sons).toEqual(["abre@980", "fecha@121"])
  })

  it("sem zona nunca toca", () => {
    const e = novoDRS()
    for (let i = 0; i < 300; i++) expect(passoDRS(e, i, n, null, 0)).toBeNull()
  })

  it("na pista de teste a linha fica dentro da reta mais comprida", () => {
    const p = montarPista(PISTA_TESTE), r = retaDoDRS(p), l = linhaDoDRS(p)
    expect(r).not.toBeNull(); expect(l).not.toBeNull()
    const e = novoDRS(), sons: string[] = []
    for (let k = r!.ini - 20; k <= r!.fim + 20; k++) { const s = passoDRS(e, (k + p.n) % p.n, p.n, { linha: l!, fim: r!.fim }, 0); if (s) sons.push(s) }
    expect(sons).toEqual(["abre", "fecha"])
  })
})

describe("estouro do escape na redução", () => {
  it("só na redução, andando e com giro alto", () => {
    expect(estouroNaReducao(4, 3, 7000, 7600, 40)).toBeGreaterThanOrEqual(EFEITOS.estouro.min)
    expect(estouroNaReducao(3, 4, 7000, 7600, 40)).toBe(0) // subindo
    expect(estouroNaReducao(4, 3, 3000, 7600, 40)).toBe(0) // giro baixo
    expect(estouroNaReducao(4, 3, 7000, 7600, 2)).toBe(0) // parado
    expect(estouroNaReducao(1, 0, 7000, 7600, 20)).toBe(0) // ponto morto
  })

  it("mais pipocos perto do corte", () => {
    const baixo = estouroNaReducao(5, 4, 4400, 7600, 50), alto = estouroNaReducao(5, 4, 7600, 7600, 50)
    expect(alto).toBe(EFEITOS.estouro.max)
    expect(baixo).toBeLessThan(alto)
  })
})

describe("faísca do assoalho", () => {
  it("a compressão é v²·kv/g", () => {
    expect(compressao(30, 0.01)).toBeCloseTo(0.917, 2)
    expect(compressao(30, -0.01)).toBe(0) // crista: alivia, não comprime
  })

  it("no fundo do vale em alta sai faísca; devagar ou no plano, não", () => {
    expect(faiscaDoAssoalho(60, 0.002, 0, false)).toBeGreaterThan(0.5) // 0,73 g
    expect(faiscaDoAssoalho(15, 0.02, 0, false)).toBe(0) // devagar demais
    expect(faiscaDoAssoalho(60, 0, 0, false)).toBe(0)
  })

  it("zebra em alta dá um fio, a salsicha um jorro", () => {
    expect(faiscaDoAssoalho(45, 0, 1, false)).toBe(EFEITOS.assoalho.zebra)
    expect(faiscaDoAssoalho(30, 0, 1, false)).toBe(0) // zebra devagar: só o baque
    expect(faiscaDoAssoalho(30, 0, 0, true)).toBe(EFEITOS.assoalho.salsicha)
  })
})

describe("pedrinhas da brita", () => {
  it("só na brita e andando; mais rápido, mais pedra", () => {
    expect(pedrasDaBrita(0, 30)).toBe(0)
    expect(pedrasDaBrita(1, 2)).toBe(0)
    expect(pedrasDaBrita(1, 10)).toBeGreaterThan(0)
    expect(pedrasDaBrita(1, 30)).toBe(1)
    expect(pedrasDaBrita(1, 10)).toBeLessThan(pedrasDaBrita(1, 20))
  })
})

describe("marcas de pneu", () => {
  const carro = () => { const c = novoCarro(CARRO_TESTE); c.vx = 30; return c }

  it("andando reto e dentro da aderência não risca", () => {
    expect(marcasDoPneu(carro())).toEqual({ frente: false, tras: false })
  })

  it("travada no freio risca com a frente; patinada e derrapagem com a traseira", () => {
    const t = carro(); t.travouF = true
    expect(marcasDoPneu(t)).toEqual({ frente: true, tras: false })
    const p = carro(); p.patinouR = true
    expect(marcasDoPneu(p).tras).toBe(true)
    const d = carro(); d.vy = 8 // ~15° de lado
    expect(marcasDoPneu(d).tras).toBe(true)
  })

  it("parado não risca nem patinando", () => {
    const c = novoCarro(CARRO_TESTE); c.patinouR = true; c.travouF = true
    expect(marcasDoPneu(c)).toEqual({ frente: false, tras: false })
  })
})

describe("calor do escape", () => {
  const esquentar = (s: number, rpm: number, gas: number, v: number, de = 0) => {
    let c = de
    for (let t = 0; t < s; t += 1 / 60) c = aquecerEscape(c, rpm, 7600, gas, v, 1 / 60)
    return c
  }

  it("esquenta no giro alto com o pé embaixo e fica entre 0 e 1", () => {
    const c = esquentar(20, 7400, 1, 0)
    expect(c).toBeGreaterThan(0.5)
    expect(c).toBeLessThanOrEqual(1)
    expect(esquentar(20, 1000, 0, 0)).toBe(0) // marcha lenta não esquenta
  })

  it("esfria mais rápido andando", () => {
    const parado = esquentar(5, 900, 0, 0, 0.8), andando = esquentar(5, 900, 0, 50, 0.8)
    expect(andando).toBeLessThan(parado)
  })

  it("o vapor só aparece quente e devagar", () => {
    expect(vaporDoEscape(0.8, 0)).toBeGreaterThan(0)
    expect(vaporDoEscape(0.8, 30)).toBe(0)
    expect(vaporDoEscape(0.01, 0)).toBe(0)
  })
})

describe("zebra", () => {
  it("bate na frequência dos blocos e já forte a ~45 km/h", () => {
    expect(somDaZebra(30, 1).hz).toBeCloseTo(20)
    expect(somDaZebra(200, 1).hz).toBe(EFEITOS.zebra.hzMax)
    expect(somDaZebra(12.5, 1).ganho).toBe(1)
    expect(somDaZebra(30, 0).ganho).toBe(0)
  })
})
