// Arrancada 2 (lote 5, dono 09/12: "precisa de skill, não só W"): o jogador encosta no estágio
// sozinho, o carro é o preparado e soltar a embreagem com giro alto é um turbo que às vezes
// solta a traseira.
import { describe, expect, it } from "vitest"
import { HZ } from "../carro"
import { CARRO_PADRAO } from "../carros"
import { ARRANCADA, ESTAGIO, PISTA_ARRANCADA, PREPARADO, RivalArrancada, TURBO, comandoDaArrancada, medir, novaArrancada, passoArrancada, porNaFaixa, preparado, turboDaLargada } from "../arrancada"
import { AJUDAS_PADRAO, lerTeclas, novoControle, type Teclas } from "../controle"
import { novoMundo, passoMundo } from "../mundo"
import { montarPista } from "../pista"

const reta = montarPista(PISTA_ARRANCADA), dt = 1 / HZ
const NADA: Teclas = { esq: false, dir: false, gas: false, freio: false, mao: false }

/** Uma prova com estágio: encosta com toques de gás até o estágio (`passa`: segue no gás e queima), e larga na verde. */
function comEstagio(o: { passa?: boolean; embreagem?: boolean; sorteTurbo?: number } = {}) {
  const def = preparado(CARRO_PADRAO.def), w = novoMundo(reta, def), a = novaArrancada(0.5, 0.5, 0.5, true), r = new RivalArrancada(reta, def), ct = novoControle()
  w.proj = porNaFaixa(reta, w.carro, ARRANCADA.faixa, ESTAGIO.recua)
  let armouEm: number | null = null
  for (let i = 0; i < 40 * HZ && a.fase !== "fim"; i++) {
    const s = w.proj.s - ARRANCADA.largada, armou = Number.isFinite(a.amarelaEm)
    if (armou && armouEm === null) armouEm = a.t
    // encostando: anda de leve até o estágio e freia; na verde, tudo
    const encosta = !armou && (o.passa || s < ESTAGIO.stage + 0.05) && Math.floor(a.t * 4) % 2 === 0
    const vai = a.verde, chegou = a.jog.t402 !== null
    const k: Teclas = { ...NADA, gas: (encosta || (vai && !chegou) || (!!o.embreagem && armou)) && !chegou, freio: (!armou && !encosta && !o.passa) || chegou, mao: chegou, embreagem: !!o.embreagem && armou && !vai }
    passoMundo(w, comandoDaArrancada(a, w.carro, lerTeclas(ct, k, w.carro, AJUDAS_PADRAO, dt)))
    turboDaLargada(a, w.carro, dt, o.sorteTurbo ?? 0.99)
    r.passo(a, dt)
    passoArrancada(a, dt, medir(w.proj, w.carro), r.medida)
  }
  return { a, w, armouEm }
}

describe("arrancada 2", () => {
  it("o carro preparado é mais forte e agarra mais, sem mexer no carro de rua", () => {
    const d = CARRO_PADRAO.def, p = preparado(d)
    expect(p.mu).toBeCloseTo(d.mu * PREPARADO.aderencia)
    expect(p.motor.curva[2][1]).toBeCloseTo(d.motor.curva[2][1] * PREPARADO.torque)
    expect(d.motor.curva[2][1]).toBe(CARRO_PADRAO.def.motor.curva[2][1])
  })

  it("a árvore só arma com o carro parado no estágio, e aí a prova corre", () => {
    const { a, armouEm } = comEstagio()
    expect(armouEm).not.toBeNull()
    expect(a.estagio!.pre && a.estagio!.stage).toBe(true)
    expect(a.jog.queimou).toBe(false)
    expect(a.jog.t402).not.toBeNull()
  })

  it("passar da linha antes de a árvore armar é queimar", () => {
    const { a } = comEstagio({ passa: true })
    expect(a.jog.queimou).toBe(true)
  })

  it("o turbo: soltar com giro alto empurra; e às vezes a traseira sai de lado", () => {
    const limpo = comEstagio({ embreagem: true })
    expect(limpo.a.turbo!.forca).toBeGreaterThan(0.5)
    expect(limpo.a.turbo!.deLado).toBe(false)
    // sem o turbo (largada sem embreagem), o mesmo carro é mais lento nos 60 pés
    const semTurbo = comEstagio()
    expect(semTurbo.a.turbo).toBeNull()
    expect(limpo.a.jog.t60!).toBeLessThan(semTurbo.a.jog.t60!)
    // o sorteio baixo solta a traseira: o carro gira e precisa de correção
    const deLado = comEstagio({ embreagem: true, sorteTurbo: 0.01 })
    expect(deLado.a.turbo!.deLado).toBe(true)
    // sem corrigir no volante (este teste não mexe nele), a traseira leva o carro para fora da faixa
    expect(deLado.a.jog.falta).toBe("faixa")
    expect(TURBO.chance1).toBeGreaterThan(TURBO.chance0)
  })
})
