// Arrancada 3 (dono, 09/12: "o bot tem uma certa vantagem… às vezes você queimou estando no
// lugar certo… sem controle de tração… se você não controlar o volante, ele sai de lado"): a
// saída conta de onde cada um parou, o estágio tem fundo, e sem ajuda quem não corrige escorrega.
import { describe, expect, it } from "vitest"
import { HZ, deriva } from "../carro"
import { CARRO_PADRAO } from "../carros"
import { ARRANCADA, ESTAGIO, PISTA_ARRANCADA, RivalArrancada, comandoDaArrancada, medir, novaArrancada, passoArrancada, porNaFaixa, preparado, rabisco } from "../arrancada"
import { AJUDAS_PADRAO, lerTeclas, novoControle, type Teclas } from "../controle"
import { novoMundo, passoMundo } from "../mundo"
import { montarPista } from "../pista"

const reta = montarPista(PISTA_ARRANCADA), dt = 1 / HZ
const NADA: Teclas = { esq: false, dir: false, gas: false, freio: false, mao: false }
type Jeito = "fundo" | "volante" | "dosa"

/**
 * Uma prova com estágio: o carro já parado `ondePara` m da linha (o centro), a árvore arma e ele
 * larga na verde. `jeito`: pé no fundo sem mexer no volante, corrigindo o volante, ou corrigindo
 * e dosando o pé quando a traseira patina (um robô no teclado).
 */
function prova(ondePara: number, jeito: Jeito, sorte = 0.47) {
  const def = preparado(CARRO_PADRAO.def), w = novoMundo(reta, def), a = novaArrancada(sorte, 0.5, 0.5, true), r = new RivalArrancada(reta, def), ct = novoControle()
  w.proj = porNaFaixa(reta, w.carro, ARRANCADA.faixa, -ondePara)
  let pe = 1, maxDeriva = 0
  for (let i = 0; i < 40 * HZ && a.fase !== "fim"; i++) {
    const c = w.carro, chegou = a.jog.t402 !== null
    let esq = false, dir = false
    if (jeito !== "fundo" && a.verde) {
      const h = reta.rumo[w.proj.i], rumo = Math.atan2(Math.sin(c.psi - h), Math.cos(c.psi - h))
      const quer = -0.08 * (w.proj.lado - ARRANCADA.faixa) - 2.5 * rumo - 0.3 * c.r
      esq = quer > 0.1; dir = quer < -0.1
    }
    if (jeito === "dosa") pe = c.patinouR ? Math.max(0.3, pe - 3 * dt) : Math.min(1, pe + 2 * dt)
    if (a.verde && !chegou) maxDeriva = Math.max(maxDeriva, Math.abs(deriva(c)))
    const cmd = lerTeclas(ct, { ...NADA, esq, dir, gas: a.verde && !chegou, freio: chegou, mao: chegou }, c, AJUDAS_PADRAO, dt)
    cmd.gas *= pe
    passoMundo(w, comandoDaArrancada(a, c, cmd))
    if (a.jog.saiuEm !== null && a.jog.t402 === null) rabisco(c, a.jog, a.jog.s, dt)
    r.passo(a, dt)
    passoArrancada(a, dt, medir(w.proj, c), r.medida)
  }
  if (process.env.MOSTRAR) console.log("prova", ondePara, jeito, JSON.stringify({ et: a.jog.t402, esc: a.jog.escorregadas, falta: a.jog.falta, der: maxDeriva, reac: a.jog.reacao, bot: a.rival.t402, botf: a.rival.falta, zero: a.jog.zero }))
  return { a, maxDeriva }
}

describe("arrancada 3", () => {
  it("parado em qualquer ponto do estágio, até o fundo, não queima; a saída conta de onde parou", () => {
    const raso = prova(ESTAGIO.stage + 0.05, "dosa"), fundo = prova(ESTAGIO.fundo - 0.05, "dosa")
    for (const p of [raso, fundo]) { expect(p.a.jog.queimou).toBe(false); expect(p.a.jog.t402).not.toBeNull() }
    expect(fundo.a.jog.zero - raso.a.jog.zero).toBeCloseTo(ESTAGIO.fundo - ESTAGIO.stage - 0.1, 1)
    // a mesma prova, de onde quer que tenha parado: a reação e o ET quase iguais
    expect(Math.abs(fundo.a.jog.reacao! - raso.a.jog.reacao!)).toBeLessThan(0.02)
    expect(Math.abs(fundo.a.jog.t402! - raso.a.jog.t402!)).toBeLessThan(0.05)
  })

  it("passar do fundo do estágio antes de a árvore armar é queimar", () => {
    expect(prova(ESTAGIO.fundo + 0.3, "dosa").a.jog.queimou).toBe(true)
  })

  it("sem controle de tração: dosar o pé chega mais rápido que o pé no fundo; e numa faixa ondulada, sem volante, ele sai dela", () => {
    const fundo = prova(0, "fundo"), dosa = prova(0, "dosa")
    expect(dosa.a.jog.escorregadas).toBe(0)
    expect(dosa.a.jog.falta).toBeNull()
    expect(dosa.a.jog.t402!).toBeLessThan(fundo.a.jog.t402!)
    // (a direção assistida fica como o jogador deixou: ela segura parte do rabisco)
    const ondulada = prova(0, "fundo", 0.13)
    expect(ondulada.a.jog.falta !== null || ondulada.a.jog.escorregadas > 0).toBe(true)
    expect(prova(0, "volante", 0.13).a.jog.falta).toBeNull()
  })

  it("o rival também anda sem controle de tração e chega limpo, perto de quem dosa bem", () => {
    const { a } = prova(0, "dosa")
    expect(a.rival.falta).toBeNull()
    expect(Math.abs(a.rival.t402! - a.jog.t402!)).toBeLessThan(0.3)
  })
})
