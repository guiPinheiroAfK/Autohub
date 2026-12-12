// Trânsito na via expressa (trafego.ts, VIAS.expressa; dono, 11/12: "fazer o transito ficar
// igual o No Hesi"): a mesma rodovia em mão única nas quatro faixas. Todo mundo anda para a
// frente, os da esquerda mais rápido, caminhão e ônibus só nas duas da direita, ninguém bate em
// ninguém nem fica preso, as quatro faixas nunca fecham juntas na frente do jogador, e a batida
// zera a rodada sem acabar a corrida (a melhor rodada é o recorde).
import { describe, expect, it } from "vitest"
import { type Carro, type Comando, HZ, deriva, novoCarro, passoCarro, velocidade } from "../carro"
import { CARROS } from "../carros"
import { difS } from "../disputa"
import { superficie } from "../mundo"
import { type Pista, montarPista, pontoLateral, projetar } from "../pista"
import { colisoes } from "../rivais"
import {
  PISTA_RODOVIA, TRANSITO, VIAS, faixaDe, naContramao, novoPlacar, novoTransito, pesado, passoPlacar, passoTransito, quantos, resumo, vAoLongo, zerarRodada,
} from "../trafego"

const rod = montarPista(PISTA_RODOVIA)
const dt = 1 / HZ
const def = CARROS[0].def

interface Eu { carro: Carro; proj: ReturnType<typeof projetar>; faixa: number }

function eu(p: Pista, faixa = 0, kmh = 0, s = 30): Eu {
  const i = Math.round(s), q = pontoLateral(p, i, TRANSITO.faixas[faixa]), c = novoCarro(def)
  c.x = q.x; c.y = q.y; c.psi = p.rumo[i]; c.vx = kmh / 3.6
  return { carro: c, proj: projetar(p, c.x, c.y, i), faixa }
}

function guiar(p: Pista, e: Eu, alvo: number): Comando {
  const c = e.carro, i = e.proj.i, v = velocidade(c)
  const dr = c.psi + deriva(c) - p.rumo[i], eRumo = Math.atan2(Math.sin(dr), Math.cos(dr)), olhar = 8 + 0.6 * v
  const kappa = p.k[i] - 2 * Math.sin(eRumo) / olhar - (e.proj.lado - TRANSITO.faixas[e.faixa]) / (olhar * olhar)
  return { volante: 0, angulo: Math.atan((c.def.a + c.def.b) * kappa), gas: v < alvo ? 1 : 0, freio: v > alvo + 1 ? 0.5 : 0, mao: false }
}

/** Costura nas quatro faixas a `kmh`: troca para a faixa vizinha mais livre quando chega em alguém. */
function rodar(semente: number, segundos: number, kmh: number, intensidade = 0) {
  const e = eu(rod, 1, kmh * 0.8)
  const tr = novoTransito(rod, semente, e, intensidade, "expressa")
  const pl = novoPlacar(), longe: number[] = [], L = rod.comprimento
  let entreEles = 0, presoMax = 0, rodados = 0, paraTras = 0, paredes = 0, pesadaNaEsquerda = 0
  const vPorFaixa = [0, 0, 0, 0], nPorFaixa = [0, 0, 0, 0], tocadoEm = new Map<number, number>()
  const frente = (f: number) => {
    let d = Infinity
    for (const c of tr.carros) {
      if (!c.ativo) continue
      const ds = difS(c.proj.s - e.proj.s, L)
      if (Math.abs(c.proj.lado - TRANSITO.faixas[f]) < 2 && ds > 0) d = Math.min(d, ds)
    }
    return d
  }
  for (let k = 0; k < segundos * HZ; k++) {
    const t = k * dt
    if (k % 24 === 0 && frente(e.faixa) < 70) {
      const viz = [e.faixa - 1, e.faixa + 1].filter((f) => f >= 0 && f < 4)
      const melhor = viz.reduce((a, b) => (frente(b) > frente(a) ? b : a))
      if (frente(melhor) > frente(e.faixa)) e.faixa = melhor
    }
    let alvo = kmh / 3.6
    for (const c of tr.carros) {
      if (!c.ativo) continue
      const ds = difS(c.proj.s - e.proj.s, L), gap = ds - 10
      if (ds <= 0 || ds > 150 || (Math.abs(c.proj.lado - e.proj.lado) > 2.6 && Math.abs(c.proj.lado - TRANSITO.faixas[e.faixa]) > 2.6)) continue
      const vF = Math.max(0, vAoLongo(c.carro, c.proj.rumo))
      alvo = Math.min(alvo, gap > 0 ? Math.sqrt(vF * vF + 2 * 6 * gap) : 0)
    }
    passoCarro(e.carro, guiar(rod, e, alvo), superficie(rod, e.proj, false), dt)
    e.proj = projetar(rod, e.carro.x, e.carro.y, e.proj.i)
    passoTransito(tr, rod, null, dt, [e])
    for (const c of colisoes([e.carro, ...tr.carros.map((x) => x.carro)], longe, dt)) {
      if (!c.novo) continue
      // o jogador empurra quem ele toca, e esse pode encostar no vizinho: aí a culpa é do jogador
      if (c.a === 0) { tocadoEm.set(c.b, t); continue }
      if (t - (tocadoEm.get(c.a) ?? -9) > 5 && t - (tocadoEm.get(c.b) ?? -9) > 5) entreEles++
    }
    passoPlacar(pl, tr, e, rod, dt, t)
    for (const c of tr.carros) {
      if (!c.ativo) continue
      presoMax = Math.max(presoMax, c.parado)
      if (Math.abs(deriva(c.carro)) > 0.6) rodados++
      if (vAoLongo(c.carro, c.proj.rumo) < -1) paraTras++
      if (pesado(c.tipo) && faixaDe(c.proj.lado) > 1 && !c.troca) pesadaNaEsquerda++
      if (!c.troca && !pesado(c.tipo)) { vPorFaixa[c.faixa] += vAoLongo(c.carro, c.proj.rumo); nPorFaixa[c.faixa]++ }
    }
    if (k % 24 === 0 && quatroFechadas(tr, e)) paredes++
  }
  const media = vPorFaixa.map((v, f) => (nPorFaixa[f] ? v / nPorFaixa[f] * 3.6 : NaN))
  return { e, tr, pl, entreEles, presoMax, rodados, paraTras, paredes, pesadaNaEsquerda, media }
}

/** As quatro faixas ocupadas num trecho de 30 m adiante do jogador (sem passagem). */
function quatroFechadas(tr: ReturnType<typeof novoTransito>, e: Eu) {
  const L = rod.comprimento
  const perto = tr.carros.filter((c) => { const d = difS(c.proj.s - e.proj.s, L); return c.ativo && !c.troca && d > 40 && d < 250 })
  return perto.some((a) => new Set(perto.filter((b) => Math.abs(difS(b.proj.s - a.proj.s, L)) < 30).map((b) => faixaDe(b.proj.lado))).size === 4)
}

describe("trânsito na via expressa", () => {
  it("nasce todo no mesmo sentido, nas quatro faixas, com os pesados à direita", () => {
    const e = eu(rod)
    const tr = novoTransito(rod, 7, e, 0, "expressa")
    const ativos = tr.carros.filter((c) => c.ativo)
    expect(ativos.length).toBe(quantos(0, "expressa").mao)
    expect(quantos(0, "expressa").contra).toBe(0)
    for (const c of ativos) {
      expect(vAoLongo(c.carro, c.proj.rumo)).toBeGreaterThan(0)
      if (pesado(c.tipo)) expect(VIAS.expressa.pesadas).toContain(c.faixa)
    }
    expect(new Set(ativos.map((c) => c.faixa)).size).toBe(4)
  })

  it.each([[3, 0.6], [11, 0.6], [5, 1]])("costurando a 180 km/h por 2 min (semente %i, intensidade %f): ninguém bate, fica preso, roda ou anda para trás", (semente, intensidade) => {
    const r = rodar(semente, 120, 180, intensidade)
    expect(r.entreEles).toBe(0)
    expect(r.presoMax).toBeLessThan(1)
    expect(r.rodados).toBe(0)
    expect(r.paraTras).toBe(0)
    expect(r.pesadaNaEsquerda).toBe(0)
    // as quatro fechadas, no máximo por um instante: em 32 rodadas (12/12) a média foi 1,4 amostra de
    // 1200, mas uma semente sozinha chega a 15 (a amostra é a cada 0,1 s)
    expect(r.paredes).toBeLessThan(20)
    expect(r.pl.quase).toBeGreaterThan(5)
    // a faixa da esquerda anda mais que a da direita
    expect(r.media[3]).toBeGreaterThan(r.media[0] + 10)
  }, 60_000)

  it("a batida zera a rodada, guarda a melhor e o trânsito não acalma", () => {
    const e = eu(rod, 1, 150), tr = novoTransito(rod, 5, e, 0, "expressa"), pl = novoPlacar()
    for (let k = 0; k < 20 * HZ; k++) {
      passoCarro(e.carro, guiar(rod, e, 150 / 3.6), superficie(rod, e.proj, false), dt)
      e.proj = projetar(rod, e.carro.x, e.carro.y, e.proj.i)
      passoPlacar(pl, tr, e, rod, dt, k * dt)
    }
    const feitos = pl.pontos, intensidade = tr.intensidade
    expect(feitos).toBeGreaterThan(0)
    zerarRodada(pl, 20)
    expect(pl.pontos).toBe(0)
    expect(pl.fim).toBeNull()
    expect(pl.batidas).toBe(1)
    expect(pl.zerou?.pontos).toBe(feitos)
    expect(resumo(pl).pontos).toBe(feitos)
    passoPlacar(pl, tr, e, rod, dt, 20)
    expect(tr.intensidade).toBeGreaterThanOrEqual(intensidade)
  })

  it("não tem contramão", () => {
    const e = eu(rod, 3)
    expect(e.proj.lado).toBeGreaterThan(0)
    expect(naContramao(e, "expressa")).toBe(false)
    expect(naContramao(e, "dupla")).toBe(true)
  })
})

describe("corredor", () => {
  it("passar entre dois, um de cada lado, vale o dobro no segundo", () => {
    const monta = (lados: [number, number]) => {
      const e = eu(rod, 1, 150), tr = novoTransito(rod, 5, e, 0, "expressa"), pl = novoPlacar()
      tr.carros.forEach((k) => { k.ativo = false })
      const [a, b] = tr.carros, s = e.proj.s
      ;[a, b].forEach((k, n) => { k.ativo = true; k.carro.vx = 10; k.proj = { ...e.proj, s: s + 1 + n * 4, lado: e.proj.lado + lados[n] * 3 }; k.carro.psi = e.proj.rumo })
      let t = 0
      for (let q = 0; q < HZ; q++) {
        t += 1 / HZ
        for (const k of [a, b]) k.proj = { ...k.proj, s: k.proj.s - 20 / HZ }
        passoPlacar(pl, tr, e, rod, 1 / HZ, t)
      }
      return pl
    }
    const entre = monta([1, -1]), mesmo = monta([1, 1])
    expect(entre.quase).toBe(2); expect(mesmo.quase).toBe(2)
    expect(entre.corredores).toBe(1); expect(mesmo.corredores).toBe(0)
    expect(entre.ultimo!.pontos).toBe(2 * mesmo.ultimo!.pontos)
  })
})
