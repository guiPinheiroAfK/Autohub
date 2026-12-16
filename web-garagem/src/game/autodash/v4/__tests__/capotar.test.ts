// Capotar (fila do dono, 15/12): só com tropeço, como na vida real. Escorregando de lado, as rodas
// batem na salsicha ou cavam na brita e o carro levanta; passou da quina, ele rola, perde energia
// a cada quina que bate e arrasta no chão a uns 0,45 g até parar.
import { describe, expect, it } from "vitest"
import { CAPOTAR, comecar, naSalsicha, passoCapotar, tropeco, vDeCapotar } from "../capotar"
import { CARRO_TESTE, type Comando, G, HZ, novoCarro } from "../carro"
import { GARAGEM } from "../carros"
import { novoDano, destruido } from "../dano"
import { trechosDaSalsicha } from "../detalhes3d"
import { PISTA_PARQUE } from "../drift"
import { novoMundo, passoMundo, resgatar } from "../mundo"
import { PISTA_SERRA, PISTA_TESTE, montarPista, pontoLateral, projetar } from "../pista"

const solto: Comando = { volante: 0, angulo: 0, gas: 0, freio: 0, mao: false }
const kmh = (v: number) => v * 3.6
const def = (id: string) => GARAGEM.find((c) => c.id === id)!.def

/** Roda a capotagem até parar (no máximo 20 s). */
function ate(c: ReturnType<typeof novoCarro>, w: number) {
  const k = comecar(c, w)
  let maior = 0
  for (let t = 0; t < 20 && !k.parado; t += 1 / HZ) { passoCapotar(c, k, 1 / HZ); maior = Math.max(maior, Math.abs(k.fi)) }
  return { k, maior }
}

/**
 * Um mundo com o carro na borda de fora do Gancho da Serra (lá fora é brita), andando de lado
 * para fora a `vFora` m/s.
 */
function deLado(vFora: number, frente = 0) {
  const p = montarPista(PISTA_SERRA), w = novoMundo(p, CARRO_TESTE)
  const g = p.curvas.find((q) => q.nome === "Gancho")!, i = (g.ini + g.fim) >> 1
  const lado = -g.lado, c = w.carro, q = pontoLateral(p, i, lado * (p.meia + c.def.largura / 2 - 0.05))
  c.x = q.x; c.y = q.y; c.psi = p.rumo[i]; c.vx = frente; c.vy = lado * vFora; c.r = 0
  w.proj = projetar(p, c.x, c.y, i)
  return w
}

describe("capotar", () => {
  it("o tropeço precisa de velocidade de lado de verdade: carro de rua ~30 km/h, GT ~45, protótipo mais", () => {
    const rua = novoCarro(def("tropeiro")), gt = novoCarro(def("carcara"))
    const terraRua = kmh(vDeCapotar(rua, 0, true)), terraGt = kmh(vDeCapotar(gt, 0, true))
    expect(terraRua).toBeGreaterThan(25); expect(terraRua).toBeLessThan(45)
    expect(terraGt).toBeGreaterThan(35); expect(terraGt).toBeLessThan(60)
    // o mais baixo e largo pede mais
    const baixo = GARAGEM.map((c) => c.def).reduce((a, b) => (b.altura / b.largura < a.altura / a.largura ? b : a))
    expect(kmh(vDeCapotar(novoCarro(baixo), 0, true))).toBeGreaterThan(terraGt)
    // cavar na terra perde energia: a guia dura no chão capota mais cedo
    expect(vDeCapotar(gt, 0, false)).toBeLessThan(vDeCapotar(gt, 0, true))
  })

  it("abaixo do limite o carro levanta as rodas e cai de volta nelas", () => {
    const c = novoCarro(CARRO_TESTE), v = vDeCapotar(c, 0, true) * 0.9
    const t = tropeco(c, v, 0, true)
    expect(t.passa).toBe(false)
    const { k, maior } = ate(c, t.w)
    expect(maior).toBeGreaterThan(0.05)
    expect(k.rodas).toBe(true)
  })

  it("acima do limite ele rola, cada quina que bate tira energia, e para numa face", () => {
    const c = novoCarro(CARRO_TESTE), t = tropeco(c, vDeCapotar(c, 0, true) * 1.8, 0, true)
    expect(t.passa).toBe(true)
    const { k, maior } = ate(c, t.w)
    expect(maior).toBeGreaterThan(Math.PI / 2)
    expect(k.batidas).toBeGreaterThanOrEqual(2)
    expect(k.parado).toBe(true)
    const quarto = k.fi / (Math.PI / 2)
    expect(Math.abs(quarto - Math.round(quarto))).toBeLessThan(1e-9)
  })

  it("rolando, o carro arrasta a uns 0,45 g: de 90 km/h para em ~70 m", () => {
    const c = novoCarro(CARRO_TESTE); c.vx = 25
    const k = comecar(c, 6)
    let t = 0
    while (Math.hypot(c.vx, c.vy) > 0 && t < 20) { passoCapotar(c, k, 1 / HZ); t += 1 / HZ }
    const esperado = 25 * 25 / (2 * CAPOTAR.arrasto * G)
    expect(Math.abs(c.x - esperado) / esperado).toBeLessThan(0.03)
  })

  it("no asfalto, escorregar de lado não capota (não há onde tropeçar)", () => {
    const p = montarPista(PISTA_TESTE), w = novoMundo(p, CARRO_TESTE)
    const i = 40, c = w.carro
    c.x = p.x[i]; c.y = p.y[i]; c.psi = p.rumo[i]; c.vx = 5; c.vy = 20
    w.proj = projetar(p, c.x, c.y, i)
    // 0,15 s: uns 3 m de lado, sem chegar à grama
    for (let k = 0; k < HZ * 0.15; k++) passoMundo(w, solto)
    expect(Math.abs(w.proj.lado)).toBeLessThan(p.meia)
    expect(w.carro.capota).toBeNull()
  })

  it("saindo de lado para a brita rápido, capota; devagar, não; na grama ele escorrega por cima", () => {
    const rapido = deLado(18)
    for (let k = 0; k < HZ * 2 && !rapido.eventos.some((e) => e.erro === "capotou"); k++) passoMundo(rapido, solto)
    expect(rapido.eventos.some((e) => e.erro === "capotou")).toBe(true)
    const devagar = deLado(5)
    for (let k = 0; k < HZ * 2; k++) passoMundo(devagar, solto)
    expect(devagar.eventos.some((e) => e.erro === "capotou")).toBe(false)
    // saindo de frente, mesmo rápido, não tropeça
    const reto = deLado(2, 40)
    for (let k = 0; k < HZ * 2; k++) passoMundo(reto, solto)
    expect(reto.eventos.some((e) => e.erro === "capotou")).toBe(false)
    // a grama cortada segura menos que o asfalto: a roda não cava (na reta do Autódromo de Teste,
    // sem salsicha nem brita)
    const pt = montarPista(PISTA_TESTE), grama = novoMundo(pt, CARRO_TESTE), cg = grama.carro
    const q = pontoLateral(pt, 40, pt.meia + cg.def.largura / 2 - 0.05)
    cg.x = q.x; cg.y = q.y; cg.psi = pt.rumo[40]; cg.vx = 0; cg.vy = 18
    grama.proj = projetar(pt, cg.x, cg.y, 40)
    for (let k = 0; k < HZ * 2; k++) passoMundo(grama, solto)
    expect(grama.eventos.some((e) => e.erro === "capotou")).toBe(false)
  })

  it("a salsicha é onde o desenho põe, e pisar nela de lado rápido capota", () => {
    const p = montarPista(PISTA_SERRA), t = trechosDaSalsicha(p)[0]
    expect(t).toBeDefined()
    const i = (t.ini + (t.fim - t.ini) / 2) | 0
    expect(naSalsicha(p, i, t.lado * (p.meia + 1.4), 0.5)).toBe(true)
    expect(naSalsicha(p, i, -t.lado * (p.meia + 1.4), 0.5)).toBe(false)
    expect(naSalsicha(p, i, t.lado * (p.meia - 1), 0.5)).toBe(false)
    // o carro por dentro da curva, no asfalto, escorregando para a salsicha
    const w = novoMundo(p, CARRO_TESTE), c = w.carro
    const q = pontoLateral(p, i, t.lado * (p.meia - 0.2))
    c.x = q.x; c.y = q.y; c.psi = p.rumo[i]; c.vx = 0; c.vy = t.lado * 20
    w.proj = projetar(p, c.x, c.y, i)
    for (let k = 0; k < HZ && !w.eventos.some((e) => e.erro === "capotou"); k++) passoMundo(w, solto)
    expect(w.eventos.some((e) => e.erro === "capotou")).toBe(true)
  })

  it("com dano ligado, o carro que para de lado ou de teto sai de guincho; o resgate desvira", () => {
    const w = deLado(22), c = w.carro
    c.dano = novoDano()
    for (let k = 0; k < HZ * 20 && !(c.capota?.parado ?? false) && !(w.eventos.some((e) => e.erro === "capotou") && c.capota === null); k++) passoMundo(w, solto)
    if (c.capota?.parado && !c.capota.rodas) expect(destruido(c.dano)).toBe(true)
    else expect(c.dano.capotado ?? false).toBe(false)
    // as quinas que bateram amassaram os lados
    expect(c.dano.esquerda + c.dano.direita).toBeGreaterThan(0)
    resgatar(w)
    expect(c.capota).toBeNull()
  })

  it("o Parque de Drift não tem salsicha (lá se anda de lado na tangência)", () => {
    expect(trechosDaSalsicha(montarPista(PISTA_PARQUE))).toEqual([])
  })
})
