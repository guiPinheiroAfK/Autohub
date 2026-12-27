// Estudo 22: a direção de prova ligada no jogo. O contato novo do laço de 240 Hz (jogo-corrida.ts)
// vai para corrida.ts, a punição entra na corrida e o aviso aparece no alto da tela. A cena 3D e o
// som são peças de mentira, como em pausa.test.ts.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { HZ } from "../carro"
import { DIRECAO, EU, largar, novaCorrida } from "../corrida"
import { projetar } from "../pista"
import { RIVAIS, novosRivais } from "../rivais"

vi.mock("../render3d", () => ({
  Cena3D: class {
    modoCamera = 0; retrovisorLigado = true; olharTras = false; linhaVisivel = false; escala = 1
    tamanho() {} montarRivais() {} safetyCar() {} montarTrafego() {} limparMarcas() {} esconderPodio() {} mostrarPodio() {} destruir() {}
    encerrar() {}
  },
}))
vi.mock("../som", () => ({
  SomMotor: class { mudo = false; emPausa = false; alternar() {} pausar() {} volumes() {} fechar() {} trocarMotor() {} motoresDaCorrida() {} },
  descreverMotor: () => ({ nome: "" }),
}))

const { JogoV4 } = await import("../jogo")
const { passoRivaisDoJogo } = await import("../jogo-corrida")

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

type Jogo = InstanceType<typeof JogoV4>

/** Um jogo com a corrida valendo e um rival: o jogador em `sEu` m e o rival em `sEle`, cada um na sua velocidade. */
function montar(sEu: number, vEu: number, sEle: number, vEle: number) {
  const caixa = { getBoundingClientRect: () => ({ width: 1280, height: 720 }), addEventListener() {}, removeEventListener() {} }
  const hud = { getContext: () => ({ canvas: { width: 0, height: 0 } }) }
  const jg: Jogo = new JogoV4({} as HTMLCanvasElement, hud as unknown as HTMLCanvasElement, caixa as unknown as HTMLElement)
  const p = jg.pista
  jg.corrida = novaCorrida(3); largar(jg.corrida, 0, 0)
  jg.sc = null
  jg.rivais = novosRivais(p, jg.carro.def, [RIVAIS[0]], 1)
  jg.longe = []
  const por = (o: Jogo["mundo"] | Jogo["rivais"][number], s: number, v: number) => {
    const i = Math.round(s / (p.comprimento / p.n)) % p.n, c = o.carro
    c.x = p.x[i]; c.y = p.y[i]; c.psi = p.rumo[i]; c.vx = v; c.vy = 0; c.r = 0
    o.proj = projetar(p, c.x, c.y, i)
  }
  por(jg.mundo, sEu, vEu); por(jg.rivais[0], sEle, vEle)
  return jg
}
const rodar = (jg: Jogo, seg = 0.2) => { for (let k = 0; k < seg * HZ; k++) passoRivaisDoJogo(jg, 1 / HZ) }

describe("a direção de prova no jogo", () => {
  it("batida forte do rival por trás: ele leva a penalidade e o aviso diz o nome", () => {
    const jg = montar(105, 0, 100, 20), nome = jg.rivais[0].nome
    rodar(jg)
    expect(jg.corrida!.punicoes!.get(nome)).toBe(DIRECAO.segundos)
    expect(jg.corrida!.punicoes!.has(EU)).toBe(false)
    expect(jg.aviso?.titulo).toBe(`${nome} +3 s`)
  })

  it("batida do jogador por trás: a punição e o aviso são dele", () => {
    // o passo só anda os rivais: o jogador já chega encostado (menos de um carro atrás), mais rápido
    const jg = montar(101, 25, 105, 0)
    rodar(jg)
    expect(jg.corrida!.punicoes!.get(EU)).toBe(DIRECAO.segundos)
    expect(jg.aviso?.titulo).toBe("+3 s · batida por trás")
  })

  it("jogou para fora: o jogo olha a grama a cada passo, mesmo sem contato novo", () => {
    const jg = montar(100, 0, 160, 0), nome = jg.rivais[0].nome
    jg.corrida!.suspeitas!.push({ autor: nome, vitima: EU, ate: jg.mundo.t + 1 })
    rodar(jg, 0.05)
    expect(jg.corrida!.punicoes!.has(nome)).toBe(false) // no asfalto: nada
    jg.mundo.proj = { ...jg.mundo.proj, lado: -(jg.pista.pit?.lado ?? 1) * (jg.pista.meia + 3) } // do lado sem pit lane (que é asfalto)
    rodar(jg, 0.05)
    expect(jg.corrida!.punicoes!.get(nome)).toBe(DIRECAO.segundos)
    expect(jg.corrida!.infracoesDirecao!.at(-1)).toMatchObject({ motivo: "jogou para fora", vitima: EU })
  })

  it("fora da corrida valendo (treino) o contato não pune ninguém", () => {
    const jg = montar(105, 0, 100, 20)
    jg.corrida = null
    rodar(jg)
    expect(jg.aviso?.titulo ?? "").not.toContain("+3 s")
  })
})
