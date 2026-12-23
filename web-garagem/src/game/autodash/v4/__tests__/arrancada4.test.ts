// Arrancada 4 (dono, 22/12: "toda a parte de ajeitar o carro… como se fosse um carro de vdd"):
// passar do estágio com a árvore apagada não queima (dá ré e encosta de novo), o rival também
// encosta, e um salto da projeção ou a largada queimada não marcam tempos.
import { describe, expect, it } from "vitest"
import { HZ } from "../carro"
import { CARRO_PADRAO } from "../carros"
import { ARRANCADA, ESTAGIO, PISTA_ARRANCADA, RivalArrancada, medir, novaArrancada, passoArrancada, porNaFaixa, preparado, semReNaArrancada } from "../arrancada"
import { AJUDAS_PADRAO, lerTeclas, novoControle, type Teclas } from "../controle"
import { novoMundo, passoMundo } from "../mundo"
import { montarPista } from "../pista"

const reta = montarPista(PISTA_ARRANCADA), dt = 1 / HZ
const T = (o: Partial<Teclas>): Teclas => ({ esq: false, dir: false, gas: false, freio: false, mao: false, ...o })
const med = (s: number, v = 0) => ({ s, v, lado: ARRANCADA.faixa, deriva: 0, largura: 1.9 })

describe("arrancada 4: ajeitar o carro", () => {
  it("passou do estágio com a árvore apagada: luzes apagam, não queima, e a ré volta; parado no estágio, a árvore arma", () => {
    const a = novaArrancada(0.5, 0.5, 0.5, true); a.estagio!.rivalPronto = true
    for (let i = 0; i < HZ; i++) passoArrancada(a, dt, med(ESTAGIO.fundo + 1.5), med(0))
    expect(a.jog.queimou).toBe(false)
    expect(a.estagio!.passou).toBe(true)
    expect(a.estagio!.pre || a.estagio!.stage).toBe(false)
    expect(Number.isFinite(a.amarelaEm)).toBe(false)
    expect(semReNaArrancada(a)).toBe(false) // fora do estágio, a ré do automático engata
    for (let i = 0; i < HZ; i++) passoArrancada(a, dt, med(0), med(0))
    expect(a.estagio!.stage).toBe(true)
    expect(Number.isFinite(a.amarelaEm)).toBe(true)
    expect(a.jog.zero).toBeCloseTo(0, 5)
    expect(semReNaArrancada(a)).toBe(true) // armada, pé no freio não vira ré
  })

  it("quem vai embora (passa `desiste` m da linha) sem armar a árvore queima", () => {
    const a = novaArrancada(0.5, 0.5, 0.5, true); a.estagio!.rivalPronto = true
    passoArrancada(a, dt, med(ESTAGIO.desiste + 0.5, 5), med(0))
    expect(a.jog.queimou).toBe(true)
  })

  it("a árvore espera o rival encostar; ele para no estágio, sem queimar", () => {
    const def = preparado(CARRO_PADRAO.def), a = novaArrancada(0.5, 0.5, 0.5, true), r = new RivalArrancada(reta, def, true)
    expect(r.s).toBeLessThan(-ESTAGIO.recua + 0.5)
    let armouAntes = false
    for (let i = 0; i < 15 * HZ && !a.estagio!.rivalPronto; i++) {
      r.passo(a, dt)
      const pronto = a.estagio!.rivalPronto
      passoArrancada(a, dt, med(0), r.medida)
      if (!pronto && Number.isFinite(a.amarelaEm)) armouAntes = true
    }
    expect(armouAntes).toBe(false)
    expect(a.estagio!.rivalPronto).toBe(true)
    expect(r.s).toBeGreaterThan(ESTAGIO.stage - 0.2)
    expect(r.s).toBeLessThan(ESTAGIO.fundo)
    expect(a.rival.queimou).toBe(false)
    for (let i = 0; i < HZ; i++) { r.passo(a, dt); passoArrancada(a, dt, med(0), r.medida) }
    expect(Number.isFinite(a.amarelaEm)).toBe(true)
  })

  it("no sequencial, o jogador passa do estágio, engata a ré, volta com o W e a árvore arma", () => {
    const def = preparado(CARRO_PADRAO.def), w = novoMundo(reta, def), ct = novoControle(), a = novaArrancada(0.5, 0.5, 0.5, true)
    a.estagio!.rivalPronto = true
    w.proj = porNaFaixa(reta, w.carro, ARRANCADA.faixa, -(ESTAGIO.fundo + 1.2)) // parou 1,2 m depois do fundo
    w.carro.cambio.manual = true
    const passo = (t: Teclas) => { passoMundo(w, lerTeclas(ct, t, w.carro, AJUDAS_PADRAO, dt)); passoArrancada(a, dt, medir(w.proj, w.carro), med(0)) }
    for (let i = 0; i < HZ / 2; i++) passo(T({ freio: true }))
    expect(a.estagio!.passou).toBe(true)
    w.carro.cambio.pedido = -1
    for (let i = 0; i < HZ / 2; i++) passo(T({}))
    expect(w.carro.cambio.re).toBe(true)
    // ré com o W até as luzes acenderem, e o freio para no estágio
    for (let i = 0; i < 10 * HZ && !a.estagio!.stage; i++) passo(T({ gas: true }))
    for (let i = 0; i < 2 * HZ && !Number.isFinite(a.amarelaEm); i++) passo(T({ freio: true }))
    expect(a.jog.queimou).toBe(false)
    expect(Number.isFinite(a.amarelaEm)).toBe(true)
  })

  it("salto da projeção ou largada queimada não marcam as parciais", () => {
    const a = novaArrancada(0.5, 0.5, 0.5); a.estagio = null
    for (let i = 0; a.t < a.verdeEm + 0.3; i++) passoArrancada(a, dt, med(0), med(0))
    // saiu e andou normal até 100 m, aí a projeção pula 3 km de uma vez
    let s = 0
    for (let i = 0; i < 4 * HZ && s < 100; i++) { s += 30 * dt; passoArrancada(a, dt, med(s, 30), med(0)) }
    expect(a.jog.t60).not.toBeNull()
    passoArrancada(a, dt, med(3400, 30), med(0))
    expect(a.jog.t201).toBeNull()
    expect(a.jog.t402).toBeNull()
    // quem queimou não tem tempo nenhum
    const q = novaArrancada(0.5, 0.5, 0.5)
    let sq = 0
    for (let i = 0; i < 8 * HZ; i++) { sq += 30 * dt; passoArrancada(q, dt, med(sq, 30), med(0)) }
    expect(q.jog.queimou).toBe(true)
    expect(q.jog.t60 ?? q.jog.t201 ?? q.jog.t402).toBeNull()
  })
})
