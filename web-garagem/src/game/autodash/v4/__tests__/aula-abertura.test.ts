// A aula da abertura (dono, 27/12): a reta que ensina a virar, frear, acelerar e trocar de marcha,
// as curvas com o traçado e o freio de mão, e a corrida em Shibuya já na penúltima volta. Primeiro
// a conta pura (aula-abertura.ts) com um piloto-robô; depois o jogo de verdade (jogo-aula.ts), com a
// cena 3D e o som de mentira como em pausa.test.ts.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { HZ, type Comando, velocidade } from "../carro"
import { CARROS } from "../carros"
import { faltaDe } from "../drift"
import { AULA, type Aula, CHAVE_AULA, PASSOS, PISTA_AULA, aulaFeita, comecarPasso, curvaDoPasso, gasSozinho, gravarAula, indiceDoPasso, lerAula, novaAula, parteAtual, passoAtual, passoAula, pontosDaCurva, pularParte } from "../aula-abertura"
import { linhaGuardada, perfilGuardado } from "../linha"
import { novoMundo, passoMundo, type Mundo } from "../mundo"
import { comandar } from "../piloto"
import { PASSO, montarPista, projetar } from "../pista"

const taifu = CARROS.find((c) => c.id === "taifu")!
const p = montarPista(PISTA_AULA)
const SEM: Comando = { volante: 0, gas: 0, freio: 0, mao: false }

/** O carro parado no metro `s` da Avenida da Aula, andando a `kmh`. */
function mundoEm(s: number, kmh: number, def = taifu.def): Mundo {
  const w = novoMundo(p, def), i = Math.round(s / PASSO), c = w.carro
  c.x = p.x[i]; c.y = p.y[i]; c.psi = p.rumo[i]; c.vx = kmh / 3.6
  c.cambio.marcha = kmh > 70 ? 3 : 2
  w.proj = projetar(p, c.x, c.y, i)
  return w
}

/** `seg` s de física com o comando de `cmd` (recalculado a cada passo), a aula olhando. */
function rodar(a: Aula, w: Mundo, seg: number, cmd: (w: Mundo) => Comando) {
  let ultimo: ReturnType<typeof passoAula> = "nada"
  for (let k = 0; k < seg * HZ; k++) {
    const c = cmd(w), muros = w.toquesMuro
    passoMundo(w, c)
    const r = passoAula(a, w, c, faltaDe(w, muros), 1 / HZ)
    if (r !== "nada") ultimo = r
  }
  return ultimo
}

/** Como `rodar`, mas para quando a lição sai de "fazendo" (acertou ou errou). */
function rodarAte(a: Aula, w: Mundo, seg: number, cmd: (w: Mundo) => Comando) {
  for (let k = 0; k < seg * HZ && a.fase === "fazendo"; k++) {
    const c = cmd(w), muros = w.toquesMuro
    passoMundo(w, c)
    passoAula(a, w, c, faltaDe(w, muros), 1 / HZ)
  }
}

/** O gás sozinho por cima do comando (o jogo faz isso em jogo-aula.ts comandoDaAula). */
const comGasSozinho = (c: Comando, w: Mundo): Comando => ({ ...c, gas: c.freio > 0.05 ? 0 : Math.max(c.gas, gasSozinho(velocidade(w.carro) * 3.6)) })

describe("a pista da aula", () => {
  it("fecha a volta, tem a avenida longa, a Curva do Ápice e o Grampo, sem trechos se cruzando", () => {
    expect(p.retas.find((r) => r.nome === "Avenida da Aula")!.fim * PASSO).toBeGreaterThan(800)
    expect(p.curvas.some((c) => c.nome === "Curva do Ápice")).toBe(true)
    expect(p.curvas.find((c) => c.nome === "Grampo")!.raio).toBeLessThanOrEqual(16)
    // nenhum ponto chega a menos de 30 m de outro trecho da pista (a calçada e a rua não se sobrepõem)
    let min = Infinity
    for (let i = 0; i < p.n; i += 4) for (let j = 0; j < p.n; j += 4) {
      const d = Math.abs(i - j)
      if (Math.min(d, p.n - d) > 150) min = Math.min(min, Math.hypot(p.x[i] - p.x[j], p.y[i] - p.y[j]))
    }
    expect(min).toBeGreaterThan(30)
  })

  it("os pontos da curva vêm em ordem: freada, entrada, ápice, saída, fim", () => {
    const v = perfilGuardado(linhaGuardada(p), taifu.def, 0.88)
    for (const nome of ["Curva do Ápice", "Grampo"]) {
      const pt = pontosDaCurva(p, nome, 230, v)!
      expect(pt.freia).toBeLessThan(pt.vira)
      expect(pt.freia).toBeGreaterThan(30) // a freada não começa no lugar do carro
      expect(pt.vira).toBeLessThan(pt.apice)
      expect(pt.apice).toBeLessThan(pt.sai)
      expect(pt.sai).toBeLessThan(pt.fim)
      expect(pt.maxKmh).toBeGreaterThan(40)
    }
  })
})

describe("as lições da reta", () => {
  it("o carro acelera sozinho até ~60 km/h e o freio do jogador corta o gás", () => {
    const a = novaAula("reta"), w = mundoEm(40, 20)
    comecarPasso(a, w, 0)
    rodar(a, w, 8, (w) => comGasSozinho(SEM, w))
    expect(velocidade(w.carro) * 3.6).toBeGreaterThan(AULA.sozinhoKmh - 6)
    expect(velocidade(w.carro) * 3.6).toBeLessThan(AULA.sozinhoKmh + 6)
    expect(comGasSozinho({ ...SEM, freio: 1 }, w).gas).toBe(0)
  })

  it("virar só passa depois dos dois lados; então vem a freada", () => {
    const a = novaAula("reta"), w = mundoEm(40, 50)
    comecarPasso(a, w, 0)
    rodar(a, w, 0.6, (w) => comGasSozinho({ ...SEM, volante: 0.5 }, w))
    expect(a.fase).toBe("fazendo")
    rodar(a, w, 0.6, (w) => comGasSozinho({ ...SEM, volante: -0.5 }, w))
    expect(a.fase).toBe("boa")
    rodar(a, w, AULA.boa + 0.1, (w) => comGasSozinho(SEM, w))
    expect(passoAtual(a)!.id).toBe("frear")
    expect(a.faixa).not.toBeNull()
  })

  it("frear: quem freia antes da faixa passa; quem não freia passa da faixa e faz de novo", () => {
    const a = novaAula("reta"), w = mundoEm(40, 60)
    a.passo = indiceDoPasso("frear"); comecarPasso(a, w, 0)
    rodarAte(a, w, 12, (w) => comGasSozinho(SEM, w))
    expect(a.fase).toBe("denovo")
    expect(a.motivo).toMatch(/faixa/)
    const b = novaAula("reta"), w2 = mundoEm(40, 60)
    b.passo = indiceDoPasso("frear"); comecarPasso(b, w2, 0)
    rodarAte(b, w2, 5, (w) => comGasSozinho({ ...SEM, freio: 1 }, w))
    expect(b.fase).toBe("boa")
  })

  it("acelerar: o gás é do jogador; sem pé no fundo não passa dos 90", () => {
    const a = novaAula("reta"), w = mundoEm(40, 20)
    a.passo = indiceDoPasso("acelerar"); comecarPasso(a, w, 0)
    rodar(a, w, 3, () => SEM)
    expect(a.fase).toBe("fazendo")
    rodarAte(a, w, 15, () => ({ ...SEM, gas: 1 }))
    expect(a.fase).toBe("boa")
  })

  it("subir e reduzir pedem a troca no sequencial; a embreagem só passa com ela apertada", () => {
    const a = novaAula("reta"), w = mundoEm(40, 90)
    a.passo = indiceDoPasso("subir"); w.carro.cambio.manual = true; comecarPasso(a, w, 0)
    rodar(a, w, 1, () => ({ ...SEM, gas: 1 }))
    expect(a.fase).toBe("fazendo") // no sequencial a marcha não sobe sozinha
    w.carro.cambio.pedido = 1
    rodar(a, w, 1, () => ({ ...SEM, gas: 1 }))
    expect(a.fase).toBe("boa")

    a.passo = indiceDoPasso("reduzir"); comecarPasso(a, w, w.t)
    w.carro.cambio.pedido = -1
    rodar(a, w, 1, () => SEM)
    expect(a.fase).toBe("boa")

    a.passo = indiceDoPasso("embreagem"); w.carro.cambio.comEmbreagem = true; comecarPasso(a, w, w.t)
    w.carro.cambio.pedido = 1 // sem a embreagem a marcha não entra
    rodar(a, w, 1, () => ({ ...SEM, gas: 0.5 }))
    expect(a.fase).toBe("fazendo")
    rodar(a, w, 0.2, () => ({ ...SEM, embreagem: true }))
    w.carro.cambio.pedido = 1
    rodar(a, w, 1, () => ({ ...SEM, embreagem: true }))
    expect(a.fase).toBe("boa")
  })

  it("freio de mão: conta um puxão andando", () => {
    const a = novaAula("reta"), w = mundoEm(40, 50)
    a.passo = indiceDoPasso("mao"); comecarPasso(a, w, 0)
    rodar(a, w, 0.5, () => ({ ...SEM, mao: true }))
    expect(a.fase).toBe("boa")
  })
})

describe("as curvas", () => {
  const v = perfilGuardado(linhaGuardada(p), taifu.def, 0.88), t = linhaGuardada(p)
  /** O carro `antes` m antes da curva, a aula no passo dela, e os pontos medidos dali. */
  function antesDa(id: "curva" | "grampo") {
    const a = novaAula("curvas"); a.passo = indiceDoPasso(id)
    const nome = curvaDoPasso(a)!, c = p.curvas.find((q) => q.nome === nome)!
    const cfg = id === "grampo" ? AULA.grampo : AULA.curva
    const i = c.ini - Math.round(cfg.antes / PASSO), w = novoMundo(p, taifu.def), k = w.carro
    k.x = p.x[i]; k.y = p.y[i]; k.psi = p.rumo[i]; k.vx = cfg.kmh / 3.6; k.cambio.marcha = 3
    w.proj = projetar(p, k.x, k.y, i)
    comecarPasso(a, w, 0)
    a.pontos = pontosDaCurva(p, nome, cfg.antes, v)
    return { a, w }
  }
  const robo = (ritmo = 0.85) => { const vv = perfilGuardado(t, taifu.def, ritmo); return { trajeto: t, alvo: (_: unknown, i: number) => vv[i] } }

  it("o robô no traçado passa a Curva do Ápice", () => {
    const { a, w } = antesDa("curva"), pil = robo()
    rodarAte(a, w, 20, (w) => comandar(w, pil))
    expect(a.motivo).toBeNull()
    expect(a.fase).toBe("boa")
  })

  it("sem frear não passa: chega rápido demais (ou sai da pista) e a lição pede para repor o carro", () => {
    const { a, w } = antesDa("curva"), pil = robo()
    rodarAte(a, w, 12, (w) => ({ ...comandar(w, pil), gas: 1, freio: 0 }))
    expect(a.fase).toBe("denovo")
    expect(a.motivo).toMatch(/rápido|asfalto|muro/)
    expect(rodar(a, w, AULA.denovo + 0.1, () => SEM)).toBe("repor")
    expect(a.tentativa).toBe(2)
  })

  it("o grampo sem o freio de mão não vale; com um puxão no meio, vale", () => {
    const pil = robo(0.8)
    const sem = antesDa("grampo")
    rodarAte(sem.a, sem.w, 20, (w) => comandar(w, pil))
    expect(sem.a.motivo).toMatch(/freio de mão/)
    const com = antesDa("grampo")
    rodarAte(com.a, com.w, 20, (w) => {
      const c = comandar(w, pil), pt = com.a.pontos!
      return com.a.andou > pt.vira + 4 && com.a.andou < pt.vira + 7 ? { ...c, mao: true } : c
    })
    expect(com.a.motivo).toBeNull()
    expect(com.a.fase).toBe("boa")
  })
})

describe("pular e o progresso", () => {
  it("Tab: da reta para as curvas, das curvas para a corrida", () => {
    const a = novaAula("reta"), w = mundoEm(40, 50)
    expect(pularParte(a, w)).toBe("repor")
    expect(parteAtual(a)).toBe("curvas")
    expect(passoAtual(a)!.id).toBe("curva")
    expect(pularParte(a, w)).toBe("corrida")
    expect(parteAtual(a)).toBe("corrida")
    expect(pularParte(a, w)).toBe("nada")
  })

  it("a última lição feita leva à corrida", () => {
    const a = novaAula("curvas"), w = mundoEm(40, 50)
    a.passo = PASSOS.length - 1; a.fase = "boa"; a.desde = 0
    w.t = AULA.boa + 0.01
    expect(passoAula(a, w, SEM, { fora: false, muro: false }, 1 / HZ)).toBe("corrida")
  })

  it("o progresso fica salvo: a parte em que parou e, no fim, feita", () => {
    const m = new Map<string, string>(), st = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) } }
    expect(lerAula(st)).toBeNull()
    gravarAula("curvas", st)
    expect(lerAula(st)).toBe("curvas")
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

describe("a aula no jogo", () => {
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

  async function abrir(parte: "reta" | "curvas" | "corrida", aoSeguir = () => {}) {
    const { JogoV4 } = await import("../jogo")
    const caixa = { getBoundingClientRect: () => ({ width: 1280, height: 720 }), addEventListener() {}, removeEventListener() {} }
    const hud = { getContext: () => ({ canvas: { width: 0, height: 0 } }) }
    return new JogoV4({} as HTMLCanvasElement, hud as unknown as HTMLCanvasElement, caixa as unknown as HTMLElement, { aula: parte, aoSeguir })
  }

  it("começa no TAIFU do filme, na Avenida da Aula, no automático e andando, sem rivais", async () => {
    const jg = await abrir("reta")
    expect(jg.carro.id).toBe("taifu")
    expect(jg.pista.def.id).toBe(PISTA_AULA.id)
    expect(jg.rivais).toHaveLength(0)
    expect(jg.corrida).toBeNull()
    expect(jg.mundo.carro.cambio.manual).toBe(false)
    expect(velocidade(jg.mundo.carro)).toBeGreaterThan(10)
    expect(lerAula()).toBe("reta")
    // o carro acelera sozinho: sem tecla nenhuma, segue andando
    jg.passos(3 * HZ)
    expect(velocidade(jg.mundo.carro) * 3.6).toBeGreaterThan(45)
  })

  it("as teclas fazem a primeira lição; a das marchas liga o sequencial sem gravar o câmbio do jogador", async () => {
    const jg = await abrir("reta")
    jg.teclas.esq = true; jg.passos(Math.round(0.6 * HZ)); jg.teclas.esq = false
    jg.teclas.dir = true; jg.passos(Math.round(0.6 * HZ)); jg.teclas.dir = false
    jg.passos(Math.round((AULA.boa + 0.2) * HZ))
    expect(passoAtual(jg.aulaJogo!.aula)!.id).toBe("frear")
    jg.aulaJogo!.aula.passo = indiceDoPasso("acelerar") - 1; jg.aulaJogo!.aula.fase = "boa"; jg.aulaJogo!.aula.desde = -10
    jg.passos(2)
    jg.aulaJogo!.aula.fase = "boa"; jg.aulaJogo!.aula.desde = -10
    jg.passos(2)
    expect(passoAtual(jg.aulaJogo!.aula)!.id).toBe("subir")
    expect(jg.mundo.carro.cambio.manual).toBe(true)
    expect(guardado.has("autodash_v4_cambio")).toBe(false)
  })

  it("a reta não acaba: perto do fim da avenida o carro volta para trás, com a mesma velocidade", async () => {
    const jg = await abrir("reta")
    const w = jg.mundo, fim = p.retas[0].fim * PASSO, i = Math.round(fim - AULA.reta.folga + 5), c = w.carro
    c.x = p.x[i]; c.y = p.y[i]; c.vx = 60 / 3.6
    w.proj = projetar(p, c.x, c.y, i)
    jg.passos(2)
    expect(w.proj.s).toBeLessThan(fim - AULA.reta.folga - 100)
    expect(velocidade(c) * 3.6).toBeGreaterThan(55)
  })

  it("Tab pula: as curvas (o carro antes da Curva do Ápice), depois a corrida em Shibuya na penúltima volta, e o fim vai ao lobby", async () => {
    let foi = 0
    const jg = await abrir("reta", () => { foi++ })
    jg.pularAula()
    expect(parteAtual(jg.aulaJogo!.aula)).toBe("curvas")
    const ap = p.curvas.find((q) => q.nome === "Curva do Ápice")!
    expect(((ap.ini - jg.mundo.proj.i) % p.n + p.n) % p.n).toBeGreaterThan(150)
    expect(jg.aulaJogo!.aula.pontos).not.toBeNull()
    expect(jg.cena.linhaVisivel).toBe(true) // o traçado na pista
    jg.pularAula()
    expect(jg.pista.def.id).toBe("shibuya")
    expect(lerAula()).toBe("corrida")
    const c = jg.corrida!
    expect(c.base).toBe(1)
    expect(c.voltas + c.base).toBe(3)
    expect(c.aula).toBe(true)
    expect(jg.rivais.map((r) => r.nome).sort()).toEqual(["KITSUNE", "ONI", "RAIJIN"])
    // vai para a grade no primeiro passo: o jogador em 3º, colado nos três
    jg.passos(1)
    expect(c.grade.map((x) => x.nome)).toEqual(["KITSUNE", "RAIJIN", "VOCÊ", "ONI"])
    expect(jg.largada).not.toBeNull()
    for (const r of jg.rivais) expect(Math.hypot(r.carro.x - jg.mundo.carro.x, r.carro.y - jg.mundo.carro.y)).toBeLessThan(30)
    // a bandeirada: Enter vai para o lobby e a aula fica feita
    c.fase = "fim"
    expect(jg.etapaValeu).toBe(true)
    jg.recomecarOuSeguir()
    expect(foi).toBe(1)
    expect(aulaFeita()).toBe(true)
  })

  it("Tab na corrida também leva ao lobby (a aula fica feita)", async () => {
    let foi = 0
    const jg = await abrir("corrida", () => { foi++ })
    expect(jg.pista.def.id).toBe("shibuya")
    jg.pularAula()
    expect(foi).toBe(1)
    expect(aulaFeita()).toBe(true)
  })
})
