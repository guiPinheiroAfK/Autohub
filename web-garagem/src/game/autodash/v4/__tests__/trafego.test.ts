// Trânsito na rodovia (trafego.ts): a lógica do AutoDash 1 com a física da V4. A rodovia é de
// mão dupla e fica fora das pistas; o trânsito anda nas duas mãos sem ninguém preso nem
// atravessado, as duas faixas da sua mão nunca fecham juntas, ninguém nasce numa batida certa,
// os pontos sobem com a velocidade e com o QUASE (x2 na contramão), o trânsito fica mais bravo
// com os pontos e a batida forte acaba a corrida.
import { describe, expect, it } from "vitest"
import { type Carro, type Comando, HZ, deriva, novoCarro, passoCarro, velocidade } from "../carro"
import { CARROS } from "../carros"
import { difS, vacuoAtras } from "../disputa"
import { superficie } from "../mundo"
import { PISTAS, type Pista, montarPista, pontoLateral, projetar } from "../pista"
import { colisoes } from "../rivais"
import {
  CAMINHAO, CARRO_RUA, type CarroTransito, DEFS, PISTA_RODOVIA, PLACAR, TRANSITO, type TipoVeiculo, type Transito, abreOAr, bater, cabe, faixaDe, naContramao, novoPlacar, novoTransito, passoPlacar, passoTransito,
  perderCombo, pesado, quantos, sentidoDa,
} from "../trafego"

const rod = montarPista(PISTA_RODOVIA)
const dt = 1 / HZ
const def = CARROS[0].def

interface Eu { carro: Carro; proj: ReturnType<typeof projetar>; faixa: number }

/** O jogador de mentira, na sua mão, na faixa `faixa`, a `kmh`. */
function eu(p: Pista, faixa = 0, kmh = 0, s = 30): Eu {
  const i = Math.round(s), q = pontoLateral(p, i, TRANSITO.faixas[faixa]), c = novoCarro(def)
  c.x = q.x; c.y = q.y; c.psi = p.rumo[i]; c.vx = kmh / 3.6
  return { carro: c, proj: projetar(p, c.x, c.y, i), faixa }
}

/** Segue a faixa dele no alvo de velocidade (o mesmo volante simples do trânsito). */
function guiar(p: Pista, e: Eu, alvo: number): Comando {
  const c = e.carro, i = e.proj.i, v = velocidade(c)
  const dr = c.psi + deriva(c) - p.rumo[i], eRumo = Math.atan2(Math.sin(dr), Math.cos(dr)), olhar = 8 + 0.6 * v
  const kappa = p.k[i] - 2 * Math.sin(eRumo) / olhar - (e.proj.lado - TRANSITO.faixas[e.faixa]) / (olhar * olhar)
  return { volante: 0, angulo: Math.atan((c.def.a + c.def.b) * kappa), gas: v < alvo ? 1 : 0, freio: v > alvo + 1 ? 0.5 : 0, mao: false }
}

/**
 * Costura: mira `kmh`, troca para a outra faixa da mão (ou para a contramão, se `contra`)
 * quando chega em alguém mais lento, e volta quando dá. Devolve o que mediu.
 */
function rodar(semente: number, segundos: number, kmh: number, contra = false, intensidade?: (t: number) => number) {
  const e = eu(rod, 0, kmh * 0.8)
  const tr = novoTransito(rod, semente, e)
  const pl = novoPlacar(), longe: number[] = [], L = rod.comprimento
  let batidasEntreEles = 0, presoMax = 0, rodados = 0, foraDaFaixa = 0, paredes = 0, contraLado = 0, batidas = 0
  for (let k = 0; k < segundos * HZ; k++) {
    const t = k * dt
    // quem está logo à frente na minha faixa
    const frente = (f: number) => {
      let d = Infinity
      for (const c of tr.carros) {
        if (!c.ativo) continue
        const ds = difS(c.proj.s - e.proj.s, L)
        if (Math.abs(c.proj.lado - TRANSITO.faixas[f]) < 2 && ds > 0) d = Math.min(d, ds)
      }
      return d
    }
    if (frente(e.faixa) < 60) {
      const outra = e.faixa === 0 ? 1 : 0, outras = contra ? [outra, 2] : [outra]
      const melhor = outras.reduce((a, b) => (frente(b) > frente(a) ? b : a))
      if (frente(melhor) > frente(e.faixa)) e.faixa = melhor
    } else if (e.faixa !== 0 && frente(0) > 120) e.faixa = 0
    if (intensidade) tr.intensidade = intensidade(t)
    // segura atrás de quem está na faixa dele (e na que está entrando)
    let alvo = kmh / 3.6
    for (const c of tr.carros) {
      if (!c.ativo) continue
      const ds = difS(c.proj.s - e.proj.s, L), gap = ds - 10
      if (ds <= 0 || ds > 150 || (Math.abs(c.proj.lado - e.proj.lado) > 2.6 && Math.abs(c.proj.lado - TRANSITO.faixas[e.faixa]) > 2.6)) continue
      const vF = Math.max(0, sentidoDa(c.faixa) * velocidade(c.carro) * (sentidoDa(c.faixa) > 0 ? 1 : 0))
      alvo = Math.min(alvo, gap > 0 ? Math.sqrt(vF * vF + 2 * 6 * gap) : 0)
    }
    passoCarro(e.carro, guiar(rod, e, alvo), superficie(rod, e.proj, false), dt)
    e.proj = projetar(rod, e.carro.x, e.carro.y, e.proj.i)
    passoTransito(tr, rod, null, dt, [e])
    for (const c of colisoes([e.carro, ...tr.carros.map((x) => x.carro)], longe, dt)) {
      if (!c.novo) continue
      if (c.a === 0) { if (c.vn > PLACAR.batida) batidas++; else perderCombo(pl) } else batidasEntreEles++
    }
    const antes = tr.intensidade
    passoPlacar(pl, tr, e, rod, dt, t)
    if (intensidade) tr.intensidade = antes
    for (const c of tr.carros) {
      if (!c.ativo) continue
      presoMax = Math.max(presoMax, c.parado)
      if (Math.abs(deriva(c.carro)) > 0.6) rodados++
      if (!c.troca && Math.abs(c.proj.lado - TRANSITO.faixas[c.faixa]) > 1) foraDaFaixa++
      if (sentidoDa(c.faixa) !== (faixaDe(c.proj.lado) < 2 ? 1 : -1)) contraLado++
    }
    if (k % 24 === 0 && duasFechadas(tr, e)) paredes++
  }
  return { e, tr, pl, batidasEntreEles, presoMax, rodados, foraDaFaixa, paredes, contraLado, batidas }
}

/**
 * As duas faixas da sua mão ocupadas num trecho de 30 m adiante (parede: sem passagem). Quem
 * está trocando de faixa não conta: passa por cima das duas por uns segundos e sai.
 */
function duasFechadas(tr: Transito, e: Eu) {
  const L = rod.comprimento
  const mao = tr.carros.filter((c) => { const d = difS(c.proj.s - e.proj.s, L); return c.ativo && !c.troca && sentidoDa(c.faixa) > 0 && d > 40 && d < 250 })
  const par = mao.flatMap((a) => mao.filter((b) => b !== a && faixaDe(b.proj.lado) !== faixaDe(a.proj.lado) && Math.abs(difS(b.proj.s - a.proj.s, L)) < 30).map((b) => [a, b]))
  return par.length > 0
}

describe("rodovia", () => {
  it("é de mão dupla, ~10 km, larga e fora das pistas do lobby", () => {
    expect(PISTAS.map((p) => p.id)).not.toContain(PISTA_RODOVIA.id)
    expect(rod.comprimento).toBeGreaterThan(9000)
    expect(rod.meia).toBeGreaterThanOrEqual(Math.abs(TRANSITO.faixas[0]) + 1.75)
    expect(TRANSITO.faixas.map((_, f) => sentidoDa(f))).toEqual([1, 1, -1, -1])
    // curvas de estrada: nenhuma fechada
    expect(Math.min(...rod.curvas.map((c) => c.raio))).toBeGreaterThanOrEqual(500)
  })

  it("o trânsito sozinho anda 3 minutos nas duas mãos: ninguém roda, bate, fica preso ou sai da faixa", () => {
    const r = rodar(1, 180, 100)
    expect(r.batidasEntreEles).toBe(0)
    expect(r.rodados).toBe(0)
    expect(r.presoMax).toBe(0)
    expect(r.foraDaFaixa).toBe(0)
    expect(r.contraLado).toBe(0)
    const n = quantos(r.tr.intensidade)
    expect(r.tr.carros.filter((c) => c.ativo && sentidoDa(c.faixa) > 0).length).toBe(n.mao)
    expect(r.tr.carros.filter((c) => c.ativo && sentidoDa(c.faixa) < 0).length).toBe(n.contra)
  }, 60_000)

  it("costurando a 160 km/h: QUASE em combo, pontos pela velocidade, as duas faixas nunca fecham", () => {
    const r = rodar(2, 120, 160)
    expect(r.batidas).toBe(0)
    expect(r.pl.quase).toBeGreaterThan(10)
    expect(r.pl.maiorCombo).toBeGreaterThan(1)
    expect(r.pl.m).toBeGreaterThan(4500)
    // só a velocidade: 160 km/h × 0,35 × 120 s ≈ 6700 pontos; o QUASE soma em cima
    expect(r.pl.pontos).toBeGreaterThan(160 * PLACAR.porKmh * 100)
    expect(r.paredes).toBe(0)
  }, 60_000)

  it("a mesma semente dá o mesmo trânsito", () => {
    const a = rodar(7, 20, 140), b = rodar(7, 20, 140)
    expect(a.tr.carros.map((c) => [c.tipo, c.carro.x.toFixed(3)])).toEqual(b.tr.carros.map((c) => [c.tipo, c.carro.x.toFixed(3)]))
    expect(a.pl.pontos).toBe(b.pl.pontos)
  }, 60_000)

  it("o trânsito fica mais bravo com os pontos: mais gente e mais caminhão e ônibus", () => {
    const calmo = rodar(3, 90, 130, false, () => 0), caotico = rodar(3, 90, 130, false, () => 1)
    const ativos = (t: Transito) => t.carros.filter((c) => c.ativo)
    expect(ativos(caotico.tr).length).toBe(quantos(1).mao + quantos(1).contra)
    expect(ativos(caotico.tr).length).toBeGreaterThan(ativos(calmo.tr).length + 10)
    const pesados = (t: Transito) => t.carros.reduce((n, c) => n + c.repostos * (pesado(c.tipo) ? 1 : 0), 0) / Math.max(1, t.carros.reduce((n, c) => n + c.repostos, 0))
    expect(pesados(caotico.tr)).toBeGreaterThan(pesados(calmo.tr))
    expect(caotico.batidasEntreEles).toBe(0)
    expect(caotico.rodados).toBe(0)
    expect(caotico.paredes).toBe(0)
  }, 60_000)

  it("não nasce em cima de ninguém nem numa batida certa; a contramão não vem lado a lado", () => {
    const e = eu(rod, 0, 30)
    const tr = novoTransito(rod, 5, e)
    const k = tr.carros.find((c) => c.ativo && sentidoDa(c.faixa) > 0)!
    expect(cabe(rod, tr, k.proj.s, k.faixa, 30, CAMINHAO.comprimento, [e], undefined)).toBe(false)
    // logo atrás dele, bem mais rápido: batida certa
    expect(cabe(rod, tr, k.proj.s - 25, k.faixa, k.cruzeiro + 20, 4.4, [e])).toBe(false)
    const c = tr.carros.find((x) => x.ativo && sentidoDa(x.faixa) < 0)!
    expect(cabe(rod, tr, c.proj.s + 20, c.faixa === 2 ? 3 : 2, 25, 4.4, [e])).toBe(false)
  })
})

describe("placar do trânsito", () => {
  it("na contramão os pontos valem o dobro, e o QUASE de quem vem paga mais", () => {
    // (o total de uma rodada não serve de medida: em 40 s são 2 a 6 QUASE, e um a mais vira a
    // conta; aqui vale a regra, com o mesmo segundo rodado nas duas mãos)
    expect(rodar(5, 40, 140, true).pl.contramao).toBeGreaterThan(1)
    expect(PLACAR.baseContra).toBeGreaterThan(PLACAR.base)
    const naMao = novoPlacar(), direito = eu(rod, 1, 100)
    passoPlacar(naMao, novoTransito(rod, 4, direito), direito, rod, 1, 0)
    expect(naMao.pontos).toBeCloseTo(100 * PLACAR.porKmh, 0)
    const p = novoPlacar(), e = eu(rod, 2, 100)
    expect(naContramao(e)).toBe(true)
    const tr = novoTransito(rod, 4, e)
    const t0 = p.pontos
    passoPlacar(p, tr, e, rod, 1, 0)
    expect(p.pontos - t0).toBeCloseTo(100 * PLACAR.porKmh * PLACAR.contramao, 0)
  }, 60_000)

  it("o combo vence, o toque o zera e a batida acaba a corrida (o placar congela)", () => {
    const p = novoPlacar(), e = eu(rod, 0, 100), tr = novoTransito(rod, 9, e)
    p.combo = 3; p.comboT = 0.1
    passoPlacar(p, tr, e, rod, 0.2, 0)
    expect(p.combo).toBe(0)
    p.combo = 2; perderCombo(p); expect(p.combo).toBe(0)
    bater(p)
    expect(p.fim).toBe("batida")
    const pts = p.pontos
    passoPlacar(p, tr, e, rod, 1, 1)
    expect(p.pontos).toBe(pts)
  })
})

describe("vácuo atrás dos grandes", () => {
  const L = 1000, eu = { carro: { ...novoCarro(CARRO_RUA), vx: 40 }, proj: { i: 0, s: 100, lado: 0, rumo: 0 } }
  const k = (tipo: TipoVeiculo, psi = 0): CarroTransito => ({ ...novoTransito(montarPista(PISTA_RODOVIA), 1, { carro: novoCarro(CARRO_RUA), proj: { i: 0, s: 0, lado: 0, rumo: 0 } }).carros[0], ativo: true, tipo, carro: { ...novoCarro(DEFS[tipo]), vx: 25, psi }, proj: { i: 0, s: 108, lado: 0, rumo: 0 } })
  it("caminhão e ônibus abrem o ar; carro, e caminhão que vem de frente, não", () => {
    expect(vacuoAtras(eu, [k("caminhao")], L, abreOAr)).toBe(1)
    expect(vacuoAtras(eu, [k("onibus")], L, abreOAr)).toBe(1)
    expect(vacuoAtras(eu, [k("carro")], L, abreOAr)).toBe(0)
    expect(vacuoAtras(eu, [k("caminhao", Math.PI)], L, abreOAr)).toBe(0)
  })
})
