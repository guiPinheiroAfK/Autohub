// Buzina, farol, alerta e setas (sinais.ts): quem segura, a seta que desliga sozinha, os bits do
// pacote da sala, as teclas novas em controles já salvos e o trânsito que responde ao farol.
import { describe, expect, it } from "vitest"
import { HZ, novoCarro } from "../carro"
import { CARROS } from "../carros"
import { CONTROLES_PADRAO, RESERVADAS, TECLAS_DO_JOGO, ACOES, lerControles } from "../controles"
import { montarPista, pontoLateral, projetar } from "../pista"
import { SEM_SINAIS, SINAL, SinaisJogador, bitsDosSinais, sinaisDosBits } from "../sinais"
import { CONVERSA, PISTA_RODOVIA, TRANSITO, novoTransito, passoTransito, sinaisDoTransito } from "../trafego"

const dt = 1 / 60

describe("sinais do jogador", () => {
  it("a buzina só para quando todas as fontes soltam", () => {
    const s = new SinaisJogador()
    s.segurar("buzina", "tecla", true); s.segurar("buzina", "toque", true)
    s.segurar("buzina", "tecla", false)
    expect(s.buzina).toBe(true)
    s.segurar("buzina", "toque", false)
    expect(s.buzina).toBe(false)
  })

  it("soltar (pausa, janela sem foco) larga buzina e farol e deixa o alerta e a seta", () => {
    const s = new SinaisJogador()
    s.segurar("farol", "pad", true); s.alternarAlerta(); s.alternarSeta(1)
    s.soltar()
    expect([s.farol, s.alerta, s.seta]).toEqual([false, true, 1])
  })

  it("a seta desliga depois da curva, não no meio dela nem para o outro lado", () => {
    const s = new SinaisJogador()
    s.alternarSeta(1)
    for (let t = 0; t < 3; t += dt) s.passo(0.08, dt)
    expect(s.seta).toBe(1)
    for (let t = 0; t < SINAL.volta + 0.1; t += dt) s.passo(0, dt)
    expect(s.seta).toBe(0)
  })

  it("na reta (troca de faixa) a seta desliga pelo tempo", () => {
    const s = new SinaisJogador()
    s.alternarSeta(-1)
    for (let t = 0; t < SINAL.maximo - 0.5; t += dt) s.passo(0.005, dt)
    expect(s.seta).toBe(-1)
    for (let t = 0; t < 1; t += dt) s.passo(0.005, dt)
    expect(s.seta).toBe(0)
  })

  it("os bits vão e voltam, e as duas setas juntas são o alerta", () => {
    for (const s of [SEM_SINAIS, { buzina: true, farol: false, alerta: false, seta: 1 as const }, { buzina: false, farol: true, alerta: false, seta: -1 as const }, { buzina: true, farol: true, alerta: true, seta: 0 as const }]) {
      expect(sinaisDosBits(bitsDosSinais(s))).toEqual(s)
      expect(bitsDosSinais(s) & 3).toBe(0) // os dois de baixo são de outros avisos
    }
  })
})

describe("teclas dos sinais", () => {
  it("no padrão não tomam tecla reservada nem de outra função, e nenhuma se repete", () => {
    const todas = ACOES.flatMap((a) => CONTROLES_PADRAO.teclas[a])
    expect(new Set(todas).size).toBe(todas.length)
    for (const k of todas) expect(k in RESERVADAS || k in TECLAS_DO_JOGO, k).toBe(false)
  })

  it("controles salvos antes dos sinais ganham as teclas novas só onde estão livres", () => {
    const velho = { teclas: { gas: ["h"], freio: ["s"] }, botoes: { gas: 10 } }
    const c = lerControles(JSON.stringify(velho))
    expect(c.teclas.gas).toEqual(["h"])
    expect(c.teclas.buzina).toEqual([])
    expect(c.teclas.farol).toEqual(["f"])
    expect(c.botoes.gas).toBe(10)
    expect(c.botoes.buzina).toBeNull()
    expect(c.botoes.farol).toBe(12)
  })
})

describe("o trânsito responde", () => {
  const rod = montarPista(PISTA_RODOVIA)
  /** Um carro só na rodovia, `adiante` m à frente do jogador, os dois a 90 km/h na faixa 1. */
  function cena(adiante: number) {
    const i = 200, q = pontoLateral(rod, i, TRANSITO.faixas[1]), carro = novoCarro(CARROS[0].def)
    carro.x = q.x; carro.y = q.y; carro.psi = rod.rumo[i]; carro.vx = 25
    const eu = { carro, proj: projetar(rod, q.x, q.y, i) }
    const tr = novoTransito(rod, 3, eu)
    for (const k of tr.carros) { k.ativo = false; k.carro.x = 1e6; k.carro.y = 1e6 }
    const k = tr.carros[0], j = Math.round((eu.proj.s + adiante) / rod.comprimento * rod.n), w = pontoLateral(rod, j, TRANSITO.faixas[1])
    Object.assign(k, { ativo: true, tipo: "carro", faixa: 1, lado: TRANSITO.faixas[1], troca: null, cruzeiro: 25, parado: 0, teto: Infinity, dsAntes: null })
    Object.assign(k.carro, { x: w.x, y: w.y, psi: rod.rumo[j], vx: 25, vy: 0, r: 0 })
    k.proj = projetar(rod, w.x, w.y, j)
    tr.semente = 1
    return { tr, k, eu }
  }

  it("farol atrás dele: liga a seta e vai para a direita", () => {
    const { tr, k, eu } = cena(30)
    const farol = { ...SEM_SINAIS, farol: true }, s = { ...SEM_SINAIS }
    let deuSeta = false
    for (let n = 0; n < 5 * HZ; n++) {
      eu.proj.s = (k.proj.s - 30 + rod.comprimento) % rod.comprimento // sempre 30 m atrás
      passoTransito(tr, rod, null, 1 / HZ, [eu], farol)
      sinaisDoTransito(k, s)
      if (s.seta === -1) deuSeta = true
      for (const o of tr.carros) if (o !== k) o.ativo = false
    }
    expect(k.faixa).toBe(0)
    expect(deuSeta).toBe(true)
  })

  it("sem sinal, ou com o farol longe demais, ninguém sai por isso", () => {
    for (const [m, sinal] of [[30, SEM_SINAIS], [CONVERSA.alcance + 20, { ...SEM_SINAIS, farol: true }]] as const) {
      const { tr, k, eu } = cena(m)
      for (let n = 0; n < HZ; n++) {
        eu.proj.s = (k.proj.s - m + rod.comprimento) % rod.comprimento
        passoTransito(tr, rod, null, 1 / HZ, [eu], sinal)
        for (const o of tr.carros) if (o !== k) o.ativo = false
      }
      expect(k.chamado).toBe(0)
      expect(k.faixa).toBe(1)
    }
  })

  it("fechado de perto, ele buzina uma vez e não fica repetindo", () => {
    const { tr, k, eu } = cena(-12)
    eu.carro.vx = 8
    let buzinas = 0
    for (let n = 0; n < 2 * HZ; n++) {
      passoTransito(tr, rod, null, 1 / HZ, [eu])
      if (k.buzinou) { buzinas++; k.buzinou = false }
      for (const o of tr.carros) if (o !== k) o.ativo = false
    }
    expect(buzinas).toBe(1)
  })
})
