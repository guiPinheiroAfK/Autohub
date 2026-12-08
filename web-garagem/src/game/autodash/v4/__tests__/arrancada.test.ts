// Arrancada (arrancada.ts): a reta, a árvore, a queima, as parciais e o rival lado a lado,
// com o carro de verdade.
import { describe, expect, it } from "vitest"
import { HZ, novoCarro, velocidade } from "../carro"
import { CARROS, CARRO_PADRAO } from "../carros"
import { ARRANCADA, PISTA_ARRANCADA, RivalArrancada, andado, lerRecordeArrancada, novaArrancada, passoArrancada, porNaFaixa, recordeDe, total } from "../arrancada"
import { AJUDAS_PADRAO, lerTeclas, novoControle, type Teclas } from "../controle"
import { novoMundo, passoMundo } from "../mundo"
import { PISTAS, montarPista } from "../pista"

const reta = montarPista(PISTA_ARRANCADA)
const dt = 1 / HZ
const NADA: Teclas = { esq: false, dir: false, gas: false, freio: false, mao: false }

/** Uma prova inteira: o jogador sai `atraso` s depois da verde (negativo: antes), no teclado. */
function correr(def = CARRO_PADRAO.def, atraso = 0.2, embreagem = false, sorteRival = 0.5, sorteLargada = 0.5) {
  const w = novoMundo(reta, def), a = novaArrancada(0, sorteRival, sorteLargada), r = new RivalArrancada(reta, def), ct = novoControle()
  w.proj = porNaFaixa(reta, w.carro, ARRANCADA.faixa)
  for (let i = 0; i < 40 * HZ && a.fase !== "fim"; i++) {
    const vai = a.t >= a.verdeEm + atraso
    // com a embreagem: gás no fundo parado e solta na hora
    const k: Teclas = { ...NADA, gas: vai || embreagem, embreagem: embreagem && !vai }
    passoMundo(w, lerTeclas(ct, k, w.carro, AJUDAS_PADRAO, dt))
    r.passo(a, dt)
    passoArrancada(a, dt, andado(w.proj), velocidade(w.carro), r.s, r.v)
  }
  return { a, w, r }
}

describe("arrancada", () => {
  it("a reta tem 1 km reto e fica fora das pistas do lobby; 402 m e a frenagem cabem nela", () => {
    expect(reta.meia * 2).toBe(24)
    expect(reta.retas.find((x) => x.nome === "Reta da Arrancada")).toBeTruthy()
    expect(PISTAS.map((p) => p.id)).not.toContain(PISTA_ARRANCADA.id)
    expect(ARRANCADA.largada + ARRANCADA.distancia).toBeLessThan(1000 - 400)
  })

  it("a árvore: três amarelas, meio segundo cada, e a verde", () => {
    const a = novaArrancada(0, 0), ev: string[] = []
    for (let i = 0; i < 5 * HZ; i++) for (const e of passoArrancada(a, dt, 0, 0, 0, 0)) ev.push(e.tipo === "amarela" ? `amarela${e.n}` : e.tipo)
    expect(ev.slice(0, 4)).toEqual(["amarela1", "amarela2", "amarela3", "verde"])
    expect(a.verdeEm - a.amarelaEm).toBeCloseTo(ARRANCADA.amarelas * ARRANCADA.intervalo)
  })

  it("CARCARÁ: o rival e o jogador fazem os 402 m, com parciais em ordem e velocidade de passagem", () => {
    const { a } = correr()
    for (const c of [a.jog, a.rival]) {
      expect(c.queimou).toBe(false)
      expect(c.t60!).toBeLessThan(c.t201!); expect(c.t201!).toBeLessThan(c.t402!)
      expect(c.t402!).toBeGreaterThan(9); expect(c.t402!).toBeLessThan(16)
      expect(c.v402!).toBeGreaterThan(160)
    }
    // a reação medida é do gás até o carro andar 15 cm: um pouco depois do pé
    expect(a.rival.reacao!).toBeGreaterThan(a.reacaoRival); expect(a.rival.reacao!).toBeLessThan(a.reacaoRival + 0.3)
    expect(a.fase).toBe("fim")
    expect(a.vencedor).not.toBeNull()
  })

  it("sair antes da verde é queimar: perde, mesmo chegando antes", () => {
    const { a } = correr(CARRO_PADRAO.def, -0.4)
    expect(a.jog.queimou).toBe(true); expect(a.jog.reacao!).toBeLessThan(0)
    expect(total(a.jog)).toBe(Infinity)
    expect(a.vencedor).toBe("rival")
    expect(recordeDe(a.jog)).toBeNull()
  })

  it("reagir rápido ganha do mesmo carro; reagir devagar perde", () => {
    expect(correr(CARRO_PADRAO.def, 0.0).a.vencedor).toBe("jogador")
    expect(correr(CARRO_PADRAO.def, 0.8).a.vencedor).toBe("rival")
  })

  it("o rival é gente: a reação e o tempo mudam de prova para prova, e às vezes ele queima", () => {
    const provas = [0.1, 0.3, 0.5, 0.7, 0.95].map((q, k) => correr(CARRO_PADRAO.def, 0.3, false, q, [0.05, 0.2, 0.5, 0.8, 0.99][k]).a.rival)
    const reacoes = provas.map((c) => c.reacao!), ets = provas.map((c) => c.t402!)
    expect(Math.max(...reacoes) - Math.min(...reacoes)).toBeGreaterThan(0.15)
    expect(Math.min(...reacoes)).toBeGreaterThan(0.25) // ninguém no teclado reage abaixo disso
    expect(Math.max(...ets) - Math.min(...ets)).toBeGreaterThan(0.1) // o pé errado na largada custa
    const queima = correr(CARRO_PADRAO.def, 0.3, false, 0.01).a
    expect(queima.rival.queimou).toBe(true)
    expect(queima.vencedor).toBe("jogador")
  })

  it("com a embreagem dá para subir o giro parado sem queimar", () => {
    const { a, w } = correr(CARRO_PADRAO.def, 0.05, true)
    expect(a.jog.queimou).toBe(false)
    expect(a.jog.t402).not.toBeNull()
    expect(w.carro.cambio.embreagem).toBe(false)
  })

  it.each(CARROS.map((c) => [c.nome, c.def] as const))("%s: o rival anda reto na faixa e chega", (_n, def) => {
    const { a, r } = correr(def)
    expect(a.rival.t402).not.toBeNull()
    expect(Math.abs(r.proj.lado + ARRANCADA.faixa)).toBeLessThan(2)
  })

  it("o recorde sai da prova e volta do salvo", () => {
    const { a } = correr()
    const rec = recordeDe(a.jog)!
    expect(lerRecordeArrancada(JSON.stringify(rec))).toEqual(rec)
    expect(lerRecordeArrancada("lixo")).toBeNull()
    expect(novoCarro(CARRO_PADRAO.def).vx).toBe(0)
  })
})
