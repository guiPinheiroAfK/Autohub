// Tutorial do Drift (drift-tutorial.ts): o Pátio monta, cada lição dá para fazer com o
// acerto de drift (um piloto de teste que mira a linha e dosa o gás acerta) e errar põe o
// carro de volta no mesmo lugar.
import { describe, expect, it } from "vitest"
import { type CarroDef, HZ, deriva, velocidade } from "../carro"
import { CARROS, CARRO_PADRAO } from "../carros"
import { AJUDAS_PADRAO, lerTeclas, novoControle, type Teclas } from "../controle"
import { type Analogico } from "../gamepad"
import { DRIFT, type Traseira, defDrift, faltaDe } from "../drift"
import { LICOES, PISTA_PATIO, TUTORIAL, type Tutorial, licaoAtual, novoTutorial, passoTutorial, posicionar, progresso } from "../drift-tutorial"
import { type Mundo, novoMundo, passoMundo } from "../mundo"
import { PISTAS, montarPista } from "../pista"

const patio = montarPista(PISTA_PATIO)
const aj = { ...AJUDAS_PADRAO, tc: false, drift: true }
const SOLTO: Teclas = { esq: false, dir: false, gas: false, freio: false, mao: false }
const curva1 = patio.curvas.find((c) => c.nome === "Curva 1")!

function comecar(def: CarroDef = CARRO_PADRAO.def, traseira: Traseira = "media", licao = 0) {
  const w = novoMundo(patio, defDrift(def, traseira)); w.rodouEm = DRIFT.rodou
  const tu = novoTutorial(); tu.licao = licao; posicionar(w, tu)
  return { w, tu, ct: novoControle() }
}
type Piloto = (w: Mundo, t: number) => Analogico
/** Roda até `s` segundos ou até a lição mudar de fase. Devolve true se o carro voltou ao começo. */
function jogar(w: Mundo, tu: Tutorial, ct: ReturnType<typeof novoControle>, s: number, piloto: Piloto) {
  const t0 = w.t, fase0 = tu.fase
  for (let i = 0; i < s * HZ; i++) {
    const muros = w.toquesMuro
    passoMundo(w, lerTeclas(ct, SOLTO, w.carro, aj, 1 / HZ, piloto(w, w.t - t0)))
    if (passoTutorial(tu, w, faltaDe(w, muros), 1 / HZ)) { posicionar(w, tu); return true }
    if (tu.fase !== fase0) break
  }
  return false
}
const nada: Piloto = () => ({ volante: 0, gas: 0, freio: 0, mao: false })
const ang = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
/**
 * O piloto de teste: reto a `kmh` até a Curva 1; lá, um toque de 0,35 s no freio de mão com o
 * volante no fundo, e depois mira um ponto 12 amostras à frente (a direção de drift aponta as
 * rodas para onde o carro anda) e dosa o gás para segurar ~30° de lado. Com `basta`, tira o
 * pé quando a sequência já vale isso, para ela fechar.
 */
function deLado(kmh: number, tu: Tutorial, basta = Infinity): Piloto {
  let puxou = -1
  return (w, t) => {
    const c = w.carro
    if (puxou < 0 && w.proj.i < curva1.ini - 12) return { volante: 0, gas: velocidade(c) < kmh / 3.6 ? 1 : 0, freio: 0, mao: false }
    if (puxou < 0) puxou = t
    if (t - puxou < 0.35) return { volante: 1, gas: 0, freio: 0, mao: true }
    const j = (w.proj.i + 12) % patio.n, mira = Math.atan2(patio.y[j] - c.y, patio.x[j] - c.x)
    const volante = Math.max(-1, Math.min(1, 2.5 * ang(mira - (c.psi + deriva(c)))))
    // já vale o bastante: segue mirando e tira o pé, e o carro endireita
    if (tu.drift.atual * tu.drift.mult >= basta) return { volante, gas: 0, freio: 0, mao: false }
    return { volante, gas: velocidade(c) < 8 || Math.abs(deriva(c)) < 0.5 ? 1 : 0.25, freio: 0, mao: false }
  }
}
/** Zerinho: volante no fundo, um toque no freio de mão e o gás dosado abaixo de ~25 km/h. */
const zerinho: Piloto = (w, t) => ({ volante: 1, gas: velocidade(w.carro) < 7 ? 1 : 0, freio: 0, mao: t > 0.6 && t < 1 })

describe("tutorial do drift", () => {
  it("o Pátio monta largo (40 m), com a Reta do Zerinho e três curvas, e fica fora das pistas do lobby", () => {
    expect(patio.meia * 2).toBe(40)
    expect(patio.retas.map((r) => r.nome)).toContain("Reta do Zerinho")
    expect(patio.curvas.map((c) => c.nome)).toEqual(["Curva 1", "Curva 2", "Curva 3"])
    expect(PISTAS.map((p) => p.id)).not.toContain(PISTA_PATIO.id)
  })

  it("cada lição começa no lugar dela, e errar volta para o mesmo lugar (tentativa 2)", () => {
    const { w, tu, ct } = comecar()
    expect(velocidade(w.carro)).toBeLessThan(0.1)
    const x0 = w.carro.x, y0 = w.carro.y
    jogar(w, tu, ct, LICOES[0].tempo + 1, nada)
    expect(tu.fase).toBe("errou"); expect(tu.motivo).toBe("Acabou o tempo")
    expect(jogar(w, tu, ct, TUTORIAL.pausa + 0.1, nada)).toBe(true)
    expect(tu.tentativa).toBe(2); expect(tu.licao).toBe(0)
    expect(Math.hypot(w.carro.x - x0, w.carro.y - y0)).toBeLessThan(0.5)
  })

  it("as três lições dão para fazer com o CARCARÁ, e no fim o tutorial acaba", () => {
    const { w, tu, ct } = comecar()
    jogar(w, tu, ct, LICOES[0].tempo, zerinho)
    expect(tu.motivo).toBeNull(); expect(tu.fase).toBe("acertou")
    expect(progresso(tu)).toBe(1)
    jogar(w, tu, ct, TUTORIAL.pausa + 0.1, nada)
    expect(licaoAtual(tu).id).toBe("curva")
    jogar(w, tu, ct, LICOES[1].tempo, deLado(60, tu))
    expect(tu.motivo).toBeNull(); expect(tu.fase).toBe("acertou")
    jogar(w, tu, ct, TUTORIAL.pausa + 0.1, nada)
    expect(licaoAtual(tu).id).toBe("sequencia")
    jogar(w, tu, ct, LICOES[2].tempo, deLado(65, tu, TUTORIAL.pontosSequencia * 1.05))
    expect(tu.motivo).toBeNull(); expect(tu.fase).toBe("acertou")
    jogar(w, tu, ct, TUTORIAL.pausa + 0.1, nada)
    expect(tu.fase).toBe("fim")
  })

  it.each(CARROS.map((c) => [c.nome, c.def] as const))("%s, traseira média: faz o zerinho e entra de lado na Curva 1", (_n, def) => {
    const a = comecar(def)
    jogar(a.w, a.tu, a.ct, LICOES[0].tempo, zerinho)
    expect(a.tu.motivo).toBeNull(); expect(a.tu.fase).toBe("acertou")
    const b = comecar(def, "media", 1)
    jogar(b.w, b.tu, b.ct, LICOES[1].tempo, deLado(60, b.tu))
    expect(b.tu.motivo).toBeNull(); expect(b.tu.fase).toBe("acertou")
  })

  it("lição 2 sem drift (só vira na curva): erra e recomeça", () => {
    const { w, tu, ct } = comecar(CARRO_PADRAO.def, "media", 1)
    jogar(w, tu, ct, LICOES[1].tempo + 1, (w) => ({ volante: w.proj.i >= curva1.ini ? 0.5 : 0, gas: velocidade(w.carro) < 50 / 3.6 ? 1 : 0, freio: 0, mao: false }))
    expect(tu.fase).toBe("errou")
    expect(["Passou da curva sem ficar de lado", "Saiu do asfalto", "Acabou o tempo"]).toContain(tu.motivo)
  })
})
