// Pausa com menu (estudo 03-lobby.md, armadilhas): pausado, o jogo só escuta Esc e P, não
// consome setas, espaço, Tab nem Enter (são do menu), e solta as teclas que estavam presas.
// A cena 3D e o som são trocados por peças de mentira: aqui só vale o teclado.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("../render3d", () => ({
  Cena3D: class {
    modoCamera = 0; retrovisorLigado = true; olharTras = false; linhaVisivel = false; escala = 1
    tamanho() {} montarRivais() {} safetyCar() {} montarTrafego() {} limparMarcas() {} esconderPodio() {} mostrarPodio() {} destruir() {}
    encerrar = vi.fn()
  },
}))
vi.mock("../som", () => ({
  SomMotor: class { mudo = false; emPausa = false; alternar() { this.mudo = !this.mudo } pausar(sim: boolean) { this.emPausa = sim } volumes() {} fechar = vi.fn(); trocarMotor() {} motoresDaCorrida() {} },
  descreverMotor: () => ({ nome: "" }),
}))

const { JogoV4 } = await import("../jogo")

const janela = new EventTarget()
const g = globalThis as Record<string, unknown>
beforeEach(() => {
  g.addEventListener = janela.addEventListener.bind(janela)
  g.removeEventListener = janela.removeEventListener.bind(janela)
  g.requestAnimationFrame = () => 1
  g.cancelAnimationFrame = () => {}
  g.window = globalThis
  g.document = Object.assign(new EventTarget(), { hidden: false })
})
afterEach(() => { for (const k of ["addEventListener", "removeEventListener", "requestAnimationFrame", "cancelAnimationFrame", "window", "document"]) delete g[k] })

function tecla(tipo: "keydown" | "keyup", key: string) {
  const e = Object.assign(new Event(tipo, { cancelable: true }), { key, repeat: false })
  janela.dispatchEvent(e)
  return e.defaultPrevented
}

function novoJogo() {
  const caixa = { getBoundingClientRect: () => ({ width: 1280, height: 720 }), addEventListener() {}, removeEventListener() {} }
  const hud = { getContext: () => ({ canvas: { width: 0, height: 0 } }) }
  const aoPausar = vi.fn()
  const jogo = new JogoV4({} as HTMLCanvasElement, hud as unknown as HTMLCanvasElement, caixa as unknown as HTMLElement, { aoPausar })
  const priv = jogo as unknown as { teclas: Record<string, boolean>; pausado: boolean; cena: { olharTras: boolean; encerrar: () => void } }
  return { jogo, aoPausar, priv }
}

describe("pausa", () => {
  it("Esc pausa e avisa a página; pausado, setas, espaço, Tab e Enter passam direto", () => {
    const { jogo, aoPausar, priv } = novoJogo()
    expect(tecla("keydown", "Escape")).toBe(true)
    expect(aoPausar).toHaveBeenLastCalledWith(true)
    const largada = jogo.largada
    for (const k of ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " ", "Tab", "Enter", "w", "Shift"]) {
      expect(tecla("keydown", k), k).toBe(false)
      expect(tecla("keyup", k), k).toBe(false)
    }
    expect(Object.values(priv.teclas).some(Boolean)).toBe(false)
    expect(priv.cena.olharTras).toBe(false)
    expect(jogo.largada).toBe(largada) // Enter não recomeçou
    expect(tecla("keydown", "p")).toBe(true)
    expect(aoPausar).toHaveBeenLastCalledWith(false)
    expect(tecla("keydown", "ArrowUp")).toBe(true) // de volta à corrida, as setas são do carro
    jogo.destruir()
  })

  it("trocar de aba (ou de aplicativo, no celular) pausa sozinho e solta as teclas", () => {
    const { jogo, aoPausar, priv } = novoJogo()
    tecla("keydown", "w")
    Object.assign(g.document as object, { hidden: true })
    ;(g.document as EventTarget).dispatchEvent(new Event("visibilitychange"))
    expect(aoPausar).toHaveBeenLastCalledWith(true)
    expect(Object.values(priv.teclas).some(Boolean)).toBe(false)
    jogo.destruir()
  })

  it("pausar solta o gás e o volante que estavam apertados", () => {
    const { jogo, priv } = novoJogo()
    tecla("keydown", "w"); tecla("keydown", "a"); tecla("keydown", "Tab")
    expect(priv.teclas.gas && priv.teclas.esq && priv.cena.olharTras).toBe(true)
    tecla("keydown", "Escape")
    expect(priv.teclas.gas || priv.teclas.esq || priv.cena.olharTras).toBe(false)
    jogo.destruir()
  })

  it("o menu continua, recomeça e liga e desliga fantasma, linha e som", () => {
    const { jogo, aoPausar, priv } = novoJogo()
    jogo.pausar(true)
    const e0 = jogo.estadoPausa
    jogo.alternarFantasma(); jogo.alternarLinha(); jogo.alternarSom()
    expect(jogo.estadoPausa).toMatchObject({ fantasma: !e0.fantasma, linha: !e0.linha, som: !e0.som })
    const largada = jogo.largada
    jogo.recomecarDoGrid()
    expect(jogo.largada).not.toBe(largada)
    expect(priv.pausado).toBe(false)
    expect(aoPausar).toHaveBeenLastCalledWith(false)
    jogo.destruir()
  })

  it("pausado, o jogo fica quieto; continuando, o som volta (dono, 19/12)", () => {
    const { jogo, priv } = novoJogo()
    jogo.alternarSom(); jogo.alternarSom() // cria o som (primeiro gesto) e deixa como estava
    const som = (priv as unknown as { som: { emPausa: boolean } }).som
    jogo.pausar(true)
    expect(som.emPausa).toBe(true)
    jogo.pausar(false)
    expect(som.emPausa).toBe(false)
    jogo.destruir()
  })

  it("destruído, o jogo não escuta mais nada e devolve o contexto", () => {
    const { jogo, aoPausar, priv } = novoJogo()
    const cena = priv.cena
    jogo.destruir()
    expect(cena.encerrar).toHaveBeenCalledOnce()
    expect(tecla("keydown", "Escape")).toBe(false)
    expect(aoPausar).not.toHaveBeenCalled()
  })
})
