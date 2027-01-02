// A aula da abertura (dono, 27/12: "mais fluido, menos 'errou? recomece.' [...] no começo o carro
// vai sozinho [...] não PARA e começa a corrida, ele só continua como se já fosse a corrida"): a 1ª
// volta da corrida de Shibuya, lançada de onde o filme acabou, com o carro ajudando e as dicas na hora
// da pista. Primeiro a conta pura (aula-abertura.ts); depois o jogo de verdade (jogo-aula.ts), com a
// cena 3D e o som de mentira como em pausa.test.ts.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { HZ, type Comando, velocidade } from "../carro"
import { type Adiante, AULA, type Aula, CHAVE_AULA, DICAS, type PassoDaAula, acabarAula, aulaFeita, dicaAtual, gravarAula, indiceDaDica, lerAula, medirAdiante, misturar, novaAula, passoAula } from "../aula-abertura"
import { distanciaCorrida } from "../disputa"

const L = 2000
const nada = (): Comando => ({ volante: 0, gas: 0, freio: 0, mao: false })
const livre = (): Adiante => ({ freada: Infinity, alvoKmh: 0 })
const passo = (o: Partial<PassoDaAula> = {}): PassoDaAula => ({ t: 0, dt: 1 / HZ, kmh: 120, m: 0, L, beira: 5, carroFreia: false, ...o })

/** Roda a aula `seg` s com o comando e a pista adiante de cada instante, contando os eventos. */
function rodar(a: Aula, e: PassoDaAula, seg: number, cmd: () => Comando, ad: () => Adiante = livre, depois?: () => void) {
  const evs: string[] = []
  for (let k = 0; k < seg * HZ; k++) {
    e.t += e.dt
    const ev = passoAula(a, e, cmd(), ad())
    if (ev) evs.push(ev)
    depois?.()
  }
  return evs
}

describe("a aula: as dicas vêm na hora da pista e ninguém volta para trás", () => {
  it("na aula o carro começa fazendo tudo e a primeira dica vem logo; na corrida, nada", () => {
    const a = novaAula("aula")
    expect(a.ajuda).toEqual({ volante: 1, pedais: 1 })
    expect(dicaAtual(a)).toBeNull()
    rodar(a, passo(), AULA.primeira + 0.1, nada)
    expect(dicaAtual(a)?.id).toBe("guiar")
    const c = novaAula("corrida")
    expect(c.ajuda).toEqual({ volante: 0, pedais: 0 })
    expect(passoAula(c, passo(), nada(), livre())).toBeNull()
    expect(dicaAtual(c)).toBeNull()
  })

  it("quem não faz nada não perde nada: as dicas passam sozinhas, a ajuda fica e a linha da 1ª volta acaba a aula", () => {
    const a = novaAula("aula"), e = passo()
    // a pista: uma freada a cada 10 s (para 60 km/h), uma curva fechada no fim
    const ad = (): Adiante => {
      const fase = e.t % 10
      return { freada: fase < 6 ? 400 - fase * 60 : fase < 7.5 ? 0 : Infinity, alvoKmh: e.m > L - 900 ? 55 : 60 }
    }
    const fases = new Set<string>()
    const evs = rodar(a, e, 90, nada, ad, () => {
      e.m += (e.kmh / 3.6) * e.dt * 0.75
      e.carroFreia = e.t % 10 >= 6 && e.t % 10 < 7.5
      fases.add(a.fase)
    })
    expect([...fases].sort()).toEqual(["espera", "mostra"]) // nem um "de novo": só esperando a pista ou mostrando
    expect(evs).toEqual(["corrida"])
    expect(a.parte).toBe("corrida")
    expect(a.feitas).toBe(0)
    expect(a.ajuda).toEqual({ volante: 0, pedais: 0 })
  })

  it("quem faz ganha o elogio, e a ajuda daquele comando vai saindo (volta quando ele larga)", () => {
    const a = novaAula("aula"), e = passo()
    rodar(a, e, AULA.primeira + 0.1, nada)
    const evs = rodar(a, e, 0.5, () => ({ ...nada(), volante: 0.5 }))
    expect(evs).toEqual(["boa"])
    expect(a.fase).toBe("boa")
    expect(a.alvo.volante).toBe(AULA.ajuda.guiando)
    // guiando, a ajuda do volante desce até o alvo
    rodar(a, e, 6, () => ({ ...nada(), volante: 0.3, gas: 0.5 }))
    expect(a.ajuda.volante).toBeCloseTo(AULA.ajuda.guiando, 1)
    // largou o volante: o carro volta a guiar
    rodar(a, e, AULA.parado + 1, () => ({ ...nada(), gas: 0.5 }))
    expect(a.ajuda.volante).toBe(1)
    // na beira da pista também
    rodar(a, e, 1, () => ({ ...nada(), volante: 0.3, gas: 0.5 }))
    e.beira = 1
    rodar(a, e, 1, () => ({ ...nada(), volante: 0.3, gas: 0.5 }))
    expect(a.ajuda.volante).toBe(1)
  })

  it("a freada: frear na hora vale o elogio; sem frear, o carro freia e a dica seguinte vem do mesmo jeito", () => {
    for (const freia of [true, false]) {
      const a = novaAula("aula"), e = passo({ kmh: 150 })
      a.dica = indiceDaDica("frear")
      let ad: Adiante = { freada: 40, alvoKmh: 70 }
      rodar(a, e, 0.1, nada, () => ad)
      expect(dicaAtual(a)?.id).toBe("frear")
      e.carroFreia = true; ad = { freada: 0, alvoKmh: 70 }
      const evs = rodar(a, e, 1, () => ({ ...nada(), freio: freia ? 0.8 : 0 }), () => ad)
      e.carroFreia = false; ad = livre()
      rodar(a, e, 2, nada, () => ad)
      expect(evs).toEqual(freia ? ["boa"] : [])
      expect(a.feitas).toBe(freia ? 1 : 0)
      expect(DICAS[a.dica].id).toBe("acelerar")
    }
  })

  it("o freio de mão só aparece na curva fechada e é opcional", () => {
    const a = novaAula("aula"), e = passo({ kmh: 140, m: 500 })
    a.dica = indiceDaDica("mao")
    rodar(a, e, 1, nada, () => ({ freada: 30, alvoKmh: 110 }))
    expect(dicaAtual(a)).toBeNull() // curva aberta: nada
    rodar(a, e, 0.1, nada, () => ({ freada: 30, alvoKmh: 50 }))
    expect(dicaAtual(a)?.id).toBe("mao")
    expect(rodar(a, e, 0.1, () => ({ ...nada(), mao: true }), () => ({ freada: 0, alvoKmh: 50 }))).toEqual(["boa"])
    // sem curva fechada até perto da linha: ela não vem, e vem o "agora é com você"
    const b = novaAula("aula"), f = passo({ kmh: 140, m: L - AULA.soltaAntes + 10 })
    b.dica = indiceDaDica("mao")
    rodar(b, f, 0.5, nada)
    expect(dicaAtual(b)?.id).toBe("solta")
    expect(b.soltando).toBe(true)
  })

  it("a mistura: com ajuda cheia o carro faz o do piloto da linha; o freio do jogador soma; sem ajuda, só o jogador", () => {
    const a = novaAula("aula"), auto: Comando = { volante: -0.4, gas: 0, freio: 0.6, mao: false }
    const j = misturar(a, { ...nada(), volante: 0.2, gas: 1 }, auto, 0.5)
    expect(j.volante).toBeCloseTo(-0.4)
    expect(j.freio).toBeCloseTo(0.6)
    expect(j.gas).toBe(0) // freando, sem gás
    expect(misturar(a, { ...nada(), freio: 1 }, { ...auto, freio: 0.2 }, 0.5).freio).toBe(1)
    // quem pede o ângulo direto (a direção assistida) recebe o ângulo do piloto
    expect(misturar(a, { ...nada(), angulo: 0.1 }, auto, 0.5).angulo).toBeCloseTo(-0.2)
    acabarAula(a, 0)
    expect(misturar(a, { ...nada(), volante: 0.2, gas: 1 }, auto, 0.5)).toEqual({ ...nada(), volante: 0.2, gas: 1 })
  })

  it("adiante: sem freada no perfil, Infinity; com a curva adiante, quantos metros até frear e para quanto", () => {
    const v = new Float64Array(1000).fill(50), ad = livre()
    expect(medirAdiante(ad, v, 0, 40, 1).freada).toBe(Infinity)
    for (let i = 200; i < 240; i++) v[i] = 20
    medirAdiante(ad, v, 0, 50, 1)
    expect(ad.alvoKmh).toBeCloseTo(72)
    expect(ad.freada).toBeCloseTo(200 - (50 * 50 - 20 * 20) / (2 * AULA.desacelera), 0)
  })

  it("guarda onde parou (e a primeira versão, que guardava a reta e as curvas, volta para a aula)", () => {
    const m = new Map<string, string>(), st = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) } }
    expect(lerAula(st)).toBeNull()
    gravarAula("corrida", st)
    expect(lerAula(st)).toBe("corrida")
    m.set(CHAVE_AULA, "curvas")
    expect(lerAula(st)).toBe("aula")
    expect(aulaFeita(st)).toBe(false)
    gravarAula("feita", st)
    expect(aulaFeita(st)).toBe(true)
    m.set(CHAVE_AULA, "lixo")
    expect(lerAula(st)).toBeNull()
  })
})

// ---------- no jogo de verdade (jogo-aula.ts), com a cena e o som de mentira ----------

vi.mock("../render3d", () => ({
  Cena3D: class {
    modoCamera = 0; retrovisorLigado = true; olharTras = false; linhaVisivel = false; escala = 1; zonaDRS = null
    scene = { add() {}, remove() {} }
    tamanho() {} montarRivais() {} safetyCar() {} montarTrafego() {} limparMarcas() {} esconderPodio() {} mostrarPodio() {} destruir() {} corte() {}
    encerrar() {}
  },
}))
vi.mock("../som", () => ({
  SomMotor: class { mudo = false; emPausa = false; alternar() {} pausar() {} volumes() {} fechar() {} trocarMotor() {} motoresDaCorrida() {} aviso() {} },
  descreverMotor: () => ({ nome: "" }),
}))

describe("a aula no jogo: a corrida de Shibuya lançada de onde o filme acabou", () => {
  const janela = new EventTarget(), g = globalThis as Record<string, unknown>, guardado = new Map<string, string>()
  beforeEach(() => {
    g.addEventListener = janela.addEventListener.bind(janela)
    g.removeEventListener = janela.removeEventListener.bind(janela)
    g.requestAnimationFrame = () => 1
    g.cancelAnimationFrame = () => {}
    g.window = globalThis
    g.document = Object.assign(new EventTarget(), { hidden: false })
    guardado.clear()
    g.localStorage = { getItem: (k: string) => guardado.get(k) ?? null, setItem: (k: string, v: string) => { guardado.set(k, v) }, removeItem: (k: string) => { guardado.delete(k) } }
  })
  afterEach(() => { for (const k of ["addEventListener", "removeEventListener", "requestAnimationFrame", "cancelAnimationFrame", "window", "document", "localStorage"]) delete g[k] })

  async function abrir(parte: "aula" | "corrida", aoSeguir = () => {}) {
    const { JogoV4 } = await import("../jogo")
    const caixa = { getBoundingClientRect: () => ({ width: 1280, height: 720 }), addEventListener() {}, removeEventListener() {} }
    const hud = { getContext: () => ({ canvas: { width: 0, height: 0 } }) }
    return new JogoV4({} as HTMLCanvasElement, hud as unknown as HTMLCanvasElement, caixa as unknown as HTMLElement, { aula: parte, aoSeguir })
  }

  it("começa no TAIFU, no lugar e na velocidade do fim do filme, com os três em volta e a corrida já valendo (sem grade nem semáforo)", async () => {
    const { fimDoFilme } = await import("../jogo-aula")
    const jg = await abrir("aula"), w = jg.mundo, fim = fimDoFilme()
    expect(jg.carro.id).toBe("taifu")
    expect(jg.pista.def.id).toBe("shibuya")
    const eu = fim.find((f) => f.nome === "TAIFU")!
    expect(w.carro.x).toBeCloseTo(eu.x); expect(w.carro.y).toBeCloseTo(eu.y); expect(w.carro.vx).toBeCloseTo(eu.vx)
    expect(velocidade(w.carro) * 3.6).toBeGreaterThan(120)
    expect(jg.rivais.map((r) => r.nome).sort()).toEqual(["KITSUNE", "ONI", "RAIJIN"])
    for (const r of jg.rivais) {
      const f = fim.find((q) => q.nome === r.nome)!
      expect(r.carro.x).toBeCloseTo(f.x); expect(r.carro.y).toBeCloseTo(f.y)
    }
    const c = jg.corrida!
    expect(c.fase).toBe("corrida")
    expect(c.inicio).toBe(w.t)
    expect(c.voltas).toBe(AULA.voltas)
    expect(jg.largada).toBeNull()
    expect(c.grade[c.grade.length - 1].nome).toBe("VOCÊ") // o TAIFU vinha atrás no filme
    expect(jg.mundo.carro.cambio.manual).toBe(false)
    expect(jg.cena.linhaVisivel).toBe(true)
    expect(lerAula()).toBe("aula")
  })

  it("sem ninguém nas teclas, o carro faz a 1ª volta sozinho (sem muro), as dicas passam, e na linha a corrida segue valendo sem parar", async () => {
    const jg = await abrir("aula"), a = () => jg.aulaJogo!.aula, Lp = jg.pista.comprimento, c = jg.corrida!, inicio = c.inicio
    const vistas = new Set<string>()
    let menor = Infinity
    for (let k = 0; k < 90 * 4 && a().parte === "aula"; k++) {
      jg.passos(HZ / 4)
      const d = dicaAtual(a())
      if (d) vistas.add(d.id)
      if (distanciaCorrida(jg.mundo, Lp) > 0) menor = Math.min(menor, velocidade(jg.mundo.carro) * 3.6)
      for (const r of jg.rivais) expect(distanciaCorrida(r, Lp) - distanciaCorrida(jg.mundo, Lp)).toBeLessThan(300)
    }
    expect(a().parte).toBe("corrida")
    expect(jg.mundo.toquesMuro).toBe(0)
    expect(menor).toBeGreaterThan(30) // nunca parou
    expect([...vistas]).toEqual(["guiar", "frear", "acelerar", "marchas", "mao", "solta"])
    expect(a().ajuda).toEqual({ volante: 0, pedais: 0 })
    expect(lerAula()).toBe("corrida")
    // a mesma corrida, sem grade nem semáforo: a 2ª volta de 3
    expect(jg.corrida).toBe(c)
    expect(c.fase).toBe("corrida")
    expect(c.inicio).toBe(inicio)
    expect(jg.largada).toBeNull()
    expect(Math.floor(distanciaCorrida(jg.mundo, Lp) / Lp) + 1).toBe(2)
    expect(jg.aviso?.titulo).toBe("Valendo: 2ª volta de 3")
  })

  it("as teclas valem o elogio, e o câmbio do jogador não é gravado na aula", async () => {
    const jg = await abrir("aula")
    jg.passos(Math.round((AULA.primeira + 0.1) * HZ))
    expect(dicaAtual(jg.aulaJogo!.aula)?.id).toBe("guiar")
    jg.teclas.esq = true; jg.passos(Math.round(0.6 * HZ)); jg.teclas.esq = false
    expect(jg.aulaJogo!.aula.feitas).toBe(1)
    jg.trocarMarcha(1)
    expect(guardado.has("autodash_v4_cambio")).toBe(false)
  })

  it("Tab pula a aula sem corte (a ajuda sai, a corrida vale), e na corrida vai ao lobby", async () => {
    let foi = 0
    const jg = await abrir("aula", () => { foi++ })
    jg.passos(HZ)
    const x = jg.mundo.carro.x, y = jg.mundo.carro.y
    expect(jg.proximoDaAula).toBe("aula")
    jg.pularAula()
    expect(jg.aulaJogo!.aula.parte).toBe("corrida")
    expect(jg.aulaJogo!.aula.ajuda).toEqual({ volante: 0, pedais: 0 })
    expect(jg.mundo.carro.x).toBe(x); expect(jg.mundo.carro.y).toBe(y)
    expect(jg.corrida!.fase).toBe("corrida")
    expect(jg.proximoDaAula).toBe("lobby")
    expect(lerAula()).toBe("corrida")
    jg.pularAula()
    expect(foi).toBe(1)
    expect(aulaFeita()).toBe(true)
  })

  it("Enter na aula não recomeça nada; na bandeirada vai ao lobby e a aula fica feita", async () => {
    let foi = 0
    const jg = await abrir("corrida", () => { foi++ })
    expect(jg.aulaJogo!.aula.ajuda).toEqual({ volante: 0, pedais: 0 })
    jg.passos(HZ)
    const x = jg.mundo.carro.x
    jg.recomecarOuSeguir()
    expect(jg.mundo.carro.x).toBe(x)
    expect(foi).toBe(0)
    jg.corrida!.fase = "fim"
    expect(jg.etapaValeu).toBe(true)
    jg.recomecarOuSeguir()
    expect(foi).toBe(1)
    expect(aulaFeita()).toBe(true)
  })
})
