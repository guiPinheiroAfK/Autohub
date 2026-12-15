// Pneus (pneus.ts) e pit lane (pit.ts): o médio novo no seco é o carro de sempre; o pneu gasta
// numa volta o que se espera (o macio mais, o duro menos); o de chuva agarra na chuva; e na pit
// lane o limitador segura o carro, a mureta separa da pista, o box troca o pneu.
import { describe, expect, it } from "vitest"
import { ASFALTO, CARRO_TESTE, type Comando, GRAMA, HZ, velocidade } from "../carro"
import { novoTempo } from "../clima"
import { novoMundo, passoMundo, superficie } from "../mundo"
import { PIT, faixaTrabalho, naPitLane } from "../pit"
import { DANO, novoDano } from "../dano"
import { PISTAS, PISTA_TESTE, montarPista, pontoLateral, projetar } from "../pista"
import { COMPOSTOS, type Composto, PNEU_GASTO, aderenciaDoPneu, compostoDoTempo, fatorDoDesgaste, gastar, novoPneu, pneuGasto } from "../pneus"
import { RIVAIS, novosRivais, passoRivais } from "../rivais"

const GAS: Comando = { volante: 0, gas: 1, freio: 0, mao: false }
const serra = () => montarPista(PISTAS.find((d) => d.id === "serra-longa")!)

describe("pneus", () => {
  it("o médio novo no seco não muda nada; gasto perde até ~17% e cai depois do penhasco", () => {
    expect(aderenciaDoPneu(novoPneu("medio"), ASFALTO)).toBe(1)
    expect(fatorDoDesgaste(0)).toBe(1)
    expect(fatorDoDesgaste(PNEU_GASTO.penhasco)).toBeCloseTo(1 - PNEU_GASTO.perde * PNEU_GASTO.penhasco)
    expect(fatorDoDesgaste(1)).toBeGreaterThan(0.8)
    // depois do penhasco cai mais rápido do que antes
    expect(fatorDoDesgaste(0.8) - fatorDoDesgaste(0.9)).toBeGreaterThan(fatorDoDesgaste(0.3) - fatorDoDesgaste(0.4))
  })

  it("cada composto no seu tempo: chuva na chuva, cravos na neve, macio no seco", () => {
    const p = montarPista(PISTA_TESTE)
    const chuva = novoTempo(p, "chuva")!.asfalto, neve = novoTempo(p, "neve")!.asfalto
    const melhor = (sup: typeof ASFALTO) => (Object.keys(COMPOSTOS) as Composto[]).reduce((a, b) => (aderenciaDoPneu(novoPneu(b), sup) > aderenciaDoPneu(novoPneu(a), sup) ? b : a))
    expect(melhor(ASFALTO)).toBe("macio")
    expect(melhor(chuva)).toBe("chuva")
    expect(melhor(neve)).toBe("neve")
    expect(compostoDoTempo("chuva")).toBe("chuva")
    expect(compostoDoTempo("neve")).toBe("neve")
    expect(compostoDoTempo("seco", 3)).toBe("macio")
    expect(compostoDoTempo("seco", 15)).toBe("duro")
    expect(aderenciaDoPneu(novoPneu("medio"), GRAMA)).toBe(1) // seco é seco também na grama
  })

  it("numa volta da Serra o médio gasta uns 10–16% (o penhasco lá pela 6ª), o macio mais e o duro menos", () => {
    const gasto = (c: Composto) => {
      const p = serra()
      const [r] = novosRivais(p, CARRO_TESTE, RIVAIS.slice(0, 1))
      r.carro.pneu = novoPneu(c, p.comprimento)
      let andou = 0
      while (andou < p.comprimento) {
        const x = r.carro.x, y = r.carro.y
        passoRivais([r], p, null, 1 / HZ)
        andou += Math.hypot(r.carro.x - x, r.carro.y - y)
      }
      return r.carro.pneu.desgaste
    }
    const medio = gasto("medio"), macio = gasto("macio"), duro = gasto("duro")
    expect(medio).toBeGreaterThan(0.1); expect(medio).toBeLessThan(0.16)
    expect(macio).toBeGreaterThan(medio * 1.4)
    expect(duro).toBeLessThan(medio * 0.7)
  }, 30000)

  it("cada roda gasta o seu: a de fora da curva mais, e o eixo mais gasto agarra menos", () => {
    const p = novoPneu("medio")
    // virando para a esquerda (ay > 0): as rodas da direita levam o peso
    for (let k = 0; k < 1000; k++) gastar(p, ASFALTO, 1, 0.9, 0.6, 12)
    expect(p.rodas[1]).toBeGreaterThan(p.rodas[0] * 1.4)
    expect(p.rodas[0]).toBeGreaterThan(p.rodas[2]) // a frente trabalhou mais
    expect(p.desgaste).toBeCloseTo((p.rodas[0] + p.rodas[1] + p.rodas[2] + p.rodas[3]) / 4)
    expect(aderenciaDoPneu(p, ASFALTO, true)).toBeLessThan(aderenciaDoPneu(p, ASFALTO, false))
    // numa pista com a metade do tamanho, o mesmo trecho gasta o dobro (o gasto é por volta)
    const curta = novoPneu("medio", PNEU_GASTO.volta / 2)
    for (let k = 0; k < 1000; k++) gastar(curta, ASFALTO, 1, 0.9, 0.6, 12)
    expect(curta.desgaste).toBeCloseTo(p.desgaste * 2)
  })
})

describe("pit lane", () => {
  it("só nos autódromos com boxes e grama larga; a pit lane é asfalto, não grama", () => {
    for (const d of PISTAS) expect(!!montarPista(d).pit).toBe(d.pit === true)
    const p = serra(), pit = p.pit!
    const i = Math.round(pit.box / (p.comprimento / p.n)), q = pontoLateral(p, i, pit.eixo)
    const pr = projetar(p, q.x, q.y)
    expect(naPitLane(pit, pr.s, pr.lado)).toBe(true)
    const w = novoMundo(p, CARRO_TESTE)
    w.carro.x = q.x; w.carro.y = q.y; w.carro.psi = p.rumo[i]; w.proj = pr
    passoMundo(w, { ...GAS, gas: 0 })
    expect(w.box.naPit).toBe(true)
    expect(w.naGrama).toBe(false)
    expect(superficie(p, w.proj, false)).toBe(ASFALTO)
  })

  it("o limitador segura em 80 km/h e o box troca o pneu parado", () => {
    const p = serra(), pit = p.pit!, passo = p.comprimento / p.n
    const i = Math.round((pit.limita - 30) / passo), q = pontoLateral(p, i, pit.eixo)
    const w = novoMundo(p, CARRO_TESTE)
    w.carro.x = q.x; w.carro.y = q.y; w.carro.psi = p.rumo[i]; w.carro.vx = 150 / 3.6
    w.proj = projetar(p, q.x, q.y, i)
    w.carro.pneu = pneuGasto("macio", 0.7)
    w.box.trocar = "duro"
    // segue reto com gás até o meio do caminho para o box: o limitador pega
    let maxNoLimitador = 0
    while (w.proj.s < pit.box - 20) {
      passoMundo(w, GAS)
      if (w.box.limitador && w.proj.s > pit.limita + 50) maxNoLimitador = Math.max(maxNoLimitador, velocidade(w.carro) * 3.6)
    }
    expect(maxNoLimitador).toBeGreaterThan(60)
    expect(maxNoLimitador).toBeLessThan(PIT.limite + 2)
    // freia e para na faixa do box
    let t = 0
    while (w.carro.pneu.composto !== "duro" && t < 20) { passoMundo(w, { ...GAS, gas: 0, freio: 1 }); t += 1 / HZ }
    expect(w.carro.pneu).toMatchObject({ composto: "duro", desgaste: 0, rodas: [0, 0, 0, 0] })
    expect(w.box.trocas).toBe(1)
    // e não troca de novo parado ali
    for (let k = 0; k < 4 * HZ; k++) passoMundo(w, { ...GAS, gas: 0, freio: 1 })
    expect(w.box.trocas).toBe(1)
  })

  it("só pneus (6): o box troca as rodas e o pneu, a lataria fica e a parada é curta", () => {
    const p = serra(), pit = p.pit!, passo = p.comprimento / p.n
    const i = Math.round((pit.box - PIT.vaga) / passo), q = pontoLateral(p, i, faixaTrabalho(p, pit))
    const w = novoMundo(p, CARRO_TESTE)
    w.carro.x = q.x; w.carro.y = q.y; w.carro.psi = p.rumo[i]; w.proj = projetar(p, q.x, q.y, i)
    w.carro.pneu = pneuGasto("macio", 0.7)
    w.carro.dano = novoDano(); w.carro.dano.esquerda = 0.5; w.carro.dano.furos[0] = true
    w.box.servico = "pneus"
    let t = 0
    passoMundo(w, { ...GAS, gas: 0, freio: 1 })
    expect(w.box.troca).toBeCloseTo(PIT.troca + DANO.tempoRodas, 1)
    while (w.box.trocas === 0 && t < 20) { passoMundo(w, { ...GAS, gas: 0, freio: 1 }); t += 1 / HZ }
    expect(t).toBeLessThan(PIT.troca + DANO.tempoRodas + 0.1)
    expect(w.carro.dano.furos[0]).toBe(false)
    expect(w.carro.dano.esquerda).toBe(0.5)
    expect(w.carro.pneu.desgaste).toBe(0)
  })

  it("a mureta separa a pit lane da pista entre as linhas do limitador", () => {
    const p = serra(), pit = p.pit!, passo = p.comprimento / p.n
    const i = Math.round(pit.box / passo), q = pontoLateral(p, i, pit.eixo)
    const w = novoMundo(p, CARRO_TESTE)
    w.carro.x = q.x; w.carro.y = q.y; w.carro.psi = p.rumo[i] + 0.5 // virado para a pista
    w.carro.vx = 15
    w.proj = projetar(p, q.x, q.y, i)
    for (let k = 0; k < 2 * HZ; k++) passoMundo(w, { ...GAS, gas: 0.3 })
    expect(w.proj.lado * pit.lado).toBeGreaterThan(pit.mureta)
    expect(w.toquesMuro).toBeGreaterThan(0)
  })
})
