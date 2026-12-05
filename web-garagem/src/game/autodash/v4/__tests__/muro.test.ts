// Muro (estudo 09-batida, passo 1): raspar de leve custa pouco, bater forte custa muito,
// e nenhum toque prende o carro. Antes desta correção, raspar a 5° e 150 km/h parava o
// carro em 0,5 s e o deixava preso por segundos (cada passo de contato tirava 25%).
// Cenário do estudo: reta do Autódromo de Teste, 150 km/h, gás no fundo, ajudas padrão.
import { describe, expect, it } from "vitest"
import { forcaDaBatida, forcaDaRaspa } from "../bordas"
import { CARRO_TESTE as D, HZ, velocidade } from "../carro"
import { AJUDAS_PADRAO, lerTeclas, novoControle, type Teclas } from "../controle"
import { vibracao } from "../gamepad"
import { type Mundo, novoMundo, passoMundo } from "../mundo"
import { PISTA_TESTE, montarPista, projetar } from "../pista"

const p = montarPista(PISTA_TESTE)
const GRAU = Math.PI / 180
const T = (o: Partial<Teclas> = {}): Teclas => ({ esq: false, dir: false, gas: true, freio: false, mao: false, ...o })

/** Carro a `ang` graus apontando para o muro da esquerda, o bico a 0,5 m dele. */
function montar(ang: number, kmh = 150): Mundo {
  const w = novoMundo(p, D), c = w.carro, i = 10, h = p.rumo[i]
  const lado = p.muro - D.largura / 2 * Math.cos(ang * GRAU) - D.comprimento / 2 * Math.sin(ang * GRAU) - 0.5
  c.x = p.x[i] - Math.sin(h) * lado; c.y = p.y[i] + Math.cos(h) * lado; c.psi = h + ang * GRAU
  c.vx = kmh / 3.6; if (kmh > 100) c.cambio.marcha = 4
  w.proj = projetar(p, c.x, c.y, i)
  w.voltaIni = 0 // volta em andamento: o toque tem de invalidar
  return w
}

/** Quanto o canto mais de fora passa do muro (m, > 0 = atravessou). */
function alemDoMuro(w: Mundo): number {
  const c = w.carro, h = w.proj.rumo, sg = Math.sign(w.proj.lado), nx = -Math.sin(h) * sg, ny = Math.cos(h) * sg
  const cp = Math.cos(c.psi), sp = Math.sin(c.psi), hl = D.comprimento / 2, hw = D.largura / 2
  let m = -Infinity
  for (const [lx, ly] of [[hl, hw], [hl, -hw], [-hl, hw], [-hl, -hw]]) m = Math.max(m, Math.abs(w.proj.lado) + (lx * cp - ly * sp) * nx + (lx * sp + ly * cp) * ny - p.muro)
  return m
}

/** Roda o cenário e devolve a velocidade (km/h) nos instantes pedidos depois do 1º toque. */
function bater(ang: number, teclas = T(), dur = 3) {
  const w = montar(ang), ct = novoControle(), marcas = [0.1, 0.5, 1, 2]
  let toque = -1, minimo = Infinity, alem = 0
  const em: Record<number, number> = {}
  for (let q = 0; q < dur * HZ; q++) {
    passoMundo(w, lerTeclas(ct, teclas, w.carro, AJUDAS_PADRAO, 1 / HZ))
    if (toque < 0 && w.toquesMuro > 0) toque = q
    if (toque < 0) continue
    const kmh = velocidade(w.carro) * 3.6
    minimo = Math.min(minimo, kmh)
    alem = Math.max(alem, alemDoMuro(w))
    for (const s of marcas) if (q - toque === Math.round(s * HZ)) em[s] = kmh
  }
  return { w, toque, em, minimo, alem }
}

describe("muro: raspar × bater", () => {
  it("raspar a 5° a 150 km/h não prende: nunca abaixo de 120, entre 130 e 150 aos 1 s", () => {
    const r = bater(5)
    expect(r.toque).toBeGreaterThanOrEqual(0)
    expect(r.minimo).toBeGreaterThan(120)
    expect(r.em[1]).toBeGreaterThan(130)
    expect(r.em[1]).toBeLessThan(150)
  })

  it("a 30° sai entre 90 e 125 km/h aos 0,5 s", () => {
    const r = bater(30)
    expect(r.em[0.5]).toBeGreaterThan(90)
    expect(r.em[0.5]).toBeLessThan(125)
  })

  it("de frente (90°) para: no máximo 25 km/h aos 0,5 s, sem atravessar o muro", () => {
    const r = bater(90)
    expect(r.em[0.5]).toBeLessThanOrEqual(25)
    expect(r.alem).toBeLessThan(0.05)
  })

  it("a perda cresce com o ângulo (5° < 20° < 45° < 90°, aos 0,5 s)", () => {
    const v = [5, 20, 45, 90].map((a) => bater(a).em[0.5])
    for (let k = 1; k < v.length; k++) expect(v[k]).toBeLessThan(v[k - 1])
  })

  it("de 2° a 45° ninguém termina abaixo de 60 km/h aos 2 s", () => {
    for (const a of [2, 5, 10, 20, 30, 45]) expect(bater(a).em[2], `${a}°`).toBeGreaterThan(60)
  })

  it("nenhum canto passa mais de 0,05 m do muro na reta", () => {
    for (const a of [2, 5, 10, 20, 30, 45, 60, 90]) expect(bater(a).alem, `${a}°`).toBeLessThan(0.05)
  })

  it("raspando 2 s: um único toque, e a volta fica inválida", () => {
    const r = bater(5, T({ esq: true }), 2.5) // vira para o muro: fica encostado raspando
    expect(r.w.raspa).toBeGreaterThan(0)       // ainda raspando no fim
    expect(r.w.toquesMuro).toBe(1)
    expect(r.w.invalida).toBe(true)
  })

  it("aviso: 'BATEU' acima de 2 m/s, 'RASPOU' abaixo", () => {
    const erros = (w: Mundo) => w.eventos.map((e) => e.erro).filter((e) => e === "muro" || e === "raspou")
    expect(erros(bater(30, T(), 0.5).w)).toEqual(["muro"])
    // quase paralelo: encosta a menos de 2 m/s
    const w = montar(0.6), ct = novoControle()
    for (let q = 0; q < 2 * HZ; q++) passoMundo(w, lerTeclas(ct, T(), w.carro, AJUDAS_PADRAO, 1 / HZ))
    expect(w.toquesMuro).toBe(1)
    expect(erros(w)).toEqual(["raspou"])
  })

  // O estudo pedia "virando para fora com gás"; com o volante todo esterçado o carro não
  // passa de ~15 km/h em 2,5 s nem no meio do asfalto (anda em círculo), e o mesmo carro
  // longe do muro faz ~29 km/h na manobra abaixo (vira 0,6 s e segue reto, na grama). O que
  // importa: o muro não pode custar mais que 3 km/h. Antes da correção ficava a 0,2 km/h.
  it("parado encostado a 5°, vira para fora e acelera quase como sem muro", () => {
    const sair = (lado: number) => {
      const w = montar(5, 0), c = w.carro, ct = novoControle(), h = p.rumo[10]
      c.x = p.x[10] - Math.sin(h) * lado; c.y = p.y[10] + Math.cos(h) * lado
      w.proj = projetar(p, c.x, c.y, 10)
      for (let q = 0; q < 2.5 * HZ; q++) passoMundo(w, lerTeclas(ct, T({ dir: q < 0.6 * HZ }), c, AJUDAS_PADRAO, 1 / HZ))
      return { kmh: velocidade(c) * 3.6, toques: w.toquesMuro }
    }
    const encostado = sair(p.muro - D.largura / 2 * Math.cos(5 * GRAU) - D.comprimento / 2 * Math.sin(5 * GRAU))
    const livre = sair(p.muro - 4)
    expect(encostado.toques).toBeGreaterThan(0)
    expect(livre.toques).toBe(0)
    expect(encostado.kmh).toBeGreaterThan(25)
    expect(encostado.kmh).toBeGreaterThan(livre.kmh - 3)
  })

  it("de bico no muro, parado a 90°: a ré tira o carro em 3 s", () => {
    const w = montar(90, 0), c = w.carro, ct = novoControle()
    const lado = p.muro - D.comprimento / 2
    const h = p.rumo[10]; c.x = p.x[10] - Math.sin(h) * lado; c.y = p.y[10] + Math.cos(h) * lado
    w.proj = projetar(p, c.x, c.y, 10)
    for (let q = 0; q < 3 * HZ; q++) passoMundo(w, lerTeclas(ct, T({ gas: false, freio: true }), c, AJUDAS_PADRAO, 1 / HZ))
    expect(alemDoMuro(w)).toBeLessThan(-1) // o bico já saiu mais de 1 m do muro
  })
})

describe("muro: sensação (passo 2)", () => {
  it("o tranco separa toque de pancada: quadrado até 25 m/s", () => {
    expect(forcaDaBatida(1)).toBeLessThan(0.01)
    expect(forcaDaBatida(14)).toBeGreaterThan(0.25)  // 20° a 150 km/h
    expect(forcaDaBatida(14)).toBeLessThan(0.4)
    expect(forcaDaBatida(42)).toBe(1)                 // de frente
    expect(forcaDaBatida(-3)).toBe(0)
  })

  it("vibração: tranco na batida, zumbido fraco raspando, nada longe do muro", () => {
    expect(vibracao(0, 0)).toBeNull()
    const leve = vibracao(forcaDaBatida(3), 0)!, forte = vibracao(forcaDaBatida(30), 0)!
    expect(forte.forte).toBeGreaterThan(leve.forte)
    expect(forte.ms).toBeGreaterThan(leve.ms)
    const zumbido = vibracao(0, forcaDaRaspa(40))!
    expect(zumbido.forte).toBe(0)
    expect(zumbido.fraco).toBeLessThanOrEqual(0.6)
  })

  it("raspando, o mundo diz onde e quão rápido (som e faíscas)", () => {
    const r = bater(5, T({ esq: true }), 1)
    expect(r.w.raspa).toBeGreaterThan(20)
    expect(r.w.contatoMuro).not.toBeNull()
    const longe = montar(0); passoMundo(longe, lerTeclas(novoControle(), T(), longe.carro, AJUDAS_PADRAO, 1 / HZ))
    expect(longe.raspa).toBe(0)
    expect(longe.contatoMuro).toBeNull()
  })
})
