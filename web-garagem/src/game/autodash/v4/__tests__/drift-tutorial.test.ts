// Tutorial do Drift (drift-tutorial.ts): o Pátio monta, cada lição dá para fazer com o
// acerto de drift (um piloto de teste que mira a linha e dosa o gás acerta) e errar põe o
// carro de volta no mesmo lugar.
import { describe, expect, it } from "vitest"
import { type CarroDef, HZ, velocidade } from "../carro"
import { CARROS, CARRO_PADRAO } from "../carros"
import { AJUDAS_PADRAO, lerTeclas, novoControle, type Teclas } from "../controle"
import { type Analogico } from "../gamepad"
import { type Traseira, defDrift, faltaDe } from "../drift"
import { LICOES, PISTA_PATIO, TUTORIAL, type Tutorial, licaoAtual, mostrarComoFaz, novoTutorial, passoTutorial, pilotoDeTeste, posicionar, progresso } from "../drift-tutorial"
import { type Mundo, novoMundo, passoMundo } from "../mundo"
import { PISTAS, montarPista } from "../pista"

const patio = montarPista(PISTA_PATIO)
const aj = { ...AJUDAS_PADRAO, tc: false, drift: true }
const SOLTO: Teclas = { esq: false, dir: false, gas: false, freio: false, mao: false }
const curva1 = patio.curvas.find((c) => c.nome === "Curva 1")!
/** O índice da lição pelo id (a ordem muda quando entram níveis novos). */
const n = (id: string) => LICOES.findIndex((l) => l.id === id)

function comecar(def: CarroDef = CARRO_PADRAO.def, traseira: Traseira = "media", licao = 0) {
  const w = novoMundo(patio, defDrift(def, traseira)); w.rodouEm = Infinity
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
/** O piloto de teste do jogo (tecla 3), começando agora. */
const teste = (w: Mundo, tu: Tutorial): Piloto => { const p = pilotoDeTeste(tu, w.t); return (w) => p(w) }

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

  it("as seis lições, da mais fácil à mais difícil, dão para fazer com o CARCARÁ, e no fim o tutorial acaba", () => {
    expect(LICOES.map((l) => l.id)).toEqual(["meia-volta", "zerinho", "curva", "sequencia", "curva-longa", "sequencia-longa"])
    const { w, tu, ct } = comecar()
    for (const l of LICOES) {
      expect(licaoAtual(tu).id).toBe(l.id)
      jogar(w, tu, ct, l.tempo, teste(w, tu))
      expect([l.id, tu.motivo]).toEqual([l.id, null]); expect(tu.fase).toBe("acertou")
      expect(progresso(tu)).toBe(1)
      jogar(w, tu, ct, TUTORIAL.pausa + 0.1, nada)
    }
    expect(tu.fase).toBe("fim")
  })

  it("a meia-volta pede metade do zerinho: meia volta acerta, e o zerinho com meia volta ainda não", () => {
    const a = comecar(CARRO_PADRAO.def, "media", n("meia-volta"))
    jogar(a.w, a.tu, a.ct, LICOES[n("meia-volta")].tempo, teste(a.w, a.tu))
    expect(a.tu.fase).toBe("acertou")
    expect(Math.abs(a.tu.giro)).toBeLessThan(2 * Math.PI) // acabou antes de uma volta inteira
  })

  it("a curva longa erra quem endireita no fim da Curva 1 (o tempo de lado só da 1 não basta)", () => {
    const { w, tu, ct } = comecar(CARRO_PADRAO.def, "media", n("curva-longa"))
    const p = pilotoDeTeste(tu, w.t)
    jogar(w, tu, ct, LICOES[n("curva-longa")].tempo + 1, (w) => {
      // de lado na 1, como o piloto de teste; da 2 em diante, endireita e vai devagar pela linha
      if (w.proj.i <= curva1.fim) return p(w)
      const j = (w.proj.i + 12) % w.pista.n, mira = Math.atan2(w.pista.y[j] - w.carro.y, w.pista.x[j] - w.carro.x) - w.carro.psi
      return { volante: Math.max(-1, Math.min(1, 1.5 * Math.atan2(Math.sin(mira), Math.cos(mira)))), gas: 0, freio: velocidade(w.carro) > 8 ? 1 : 0, mao: false }
    })
    expect(tu.fase).toBe("errou")
  })

  it.each(CARROS.map((c) => [c.nome, c.def] as const))("%s, traseira média: faz o zerinho e entra de lado na Curva 1", (_n, def) => {
    const a = comecar(def, "media", n("zerinho"))
    jogar(a.w, a.tu, a.ct, LICOES[n("zerinho")].tempo, teste(a.w, a.tu))
    expect(a.tu.motivo).toBeNull(); expect(a.tu.fase).toBe("acertou")
    const b = comecar(def, "media", n("curva"))
    jogar(b.w, b.tu, b.ct, LICOES[n("curva")].tempo, teste(b.w, b.tu))
    expect(b.tu.motivo).toBeNull(); expect(b.tu.fase).toBe("acertou")
  })

  it.each(CARROS.map((c) => [c.nome, c.def] as const))("%s: zerinho no teclado, segurando gás + ← + freio de mão (o carro não fica parado)", (_n, def) => {
    const { w, tu, ct } = comecar(def, "media", n("zerinho"))
    const k: Teclas = { esq: true, dir: false, gas: true, freio: false, mao: true }
    for (let i = 0; i < LICOES[n("zerinho")].tempo * HZ && tu.fase === "tentando"; i++) {
      const muros = w.toquesMuro
      passoMundo(w, lerTeclas(ct, k, w.carro, aj, 1 / HZ))
      passoTutorial(tu, w, faltaDe(w, muros), 1 / HZ)
    }
    expect(tu.motivo).toBeNull(); expect(tu.fase).toBe("acertou")
  })

  it("a demonstração (tecla 3) mostra a lição e devolve ela igual: não passa de lição nem conta tentativa", () => {
    const { w, tu, ct } = comecar(CARRO_PADRAO.def, "media", n("curva"))
    mostrarComoFaz(w, tu)
    jogar(w, tu, ct, LICOES[n("curva")].tempo, teste(w, tu))
    expect(tu.fase).toBe("acertou")
    expect(jogar(w, tu, ct, TUTORIAL.pausa + 0.1, nada)).toBe(true)
    expect(tu.demo).toBe(false); expect(tu.licao).toBe(n("curva")); expect(tu.tentativa).toBe(1); expect(tu.fase).toBe("tentando")
  })

  it("lição 2 sem drift (só vira na curva): erra e recomeça", () => {
    const { w, tu, ct } = comecar(CARRO_PADRAO.def, "media", n("curva"))
    jogar(w, tu, ct, LICOES[n("curva")].tempo + 1, (w) => ({ volante: w.proj.i >= curva1.ini ? 0.5 : 0, gas: velocidade(w.carro) < 50 / 3.6 ? 1 : 0, freio: 0, mao: false }))
    expect(tu.fase).toBe("errou")
    expect(["Passou da curva sem ficar de lado", "Saiu do asfalto", "Acabou o tempo"]).toContain(tu.motivo)
  })
})
