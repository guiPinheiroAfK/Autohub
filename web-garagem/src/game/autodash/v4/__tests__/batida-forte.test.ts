// A pancada (dono, 27/12: "falta de batidas mais agressivas"; no vídeo o ZÊNITE abre a 200 km/h,
// encosta na barreira e só raspa, alinhado com ela). bordas.ts: acima de MURO.forte.de m/s contra
// o muro o carro é jogado de volta, gira e perde velocidade; o toque leve fica como era; a barreira
// de pneus agarra e amortece mais que o concreto.
import { describe, expect, it } from "vitest"
import { MURO, PNEUS, forcaDaBatida, impactoDoToque, segurarNoMuro, severidade, temPneus } from "../bordas"
import { CARRO_TESTE as D, HZ, novoCarro, velocidade } from "../carro"
import { AJUDAS_PADRAO, lerTeclas, novoControle, type Teclas } from "../controle"
import { type Mundo, novoMundo, passoMundo } from "../mundo"
import { PISTA_TESTE, montarPista, projetar } from "../pista"

const p = montarPista(PISTA_TESTE)
const GRAU = Math.PI / 180
const T = (o: Partial<Teclas> = {}): Teclas => ({ esq: false, dir: false, gas: true, freio: false, mao: false, ...o })

/** Na reta do Autódromo de Teste, a `ang` graus contra o muro da esquerda, o bico a 0,5 m dele (como muro.test). */
function montar(ang: number, kmh: number): Mundo {
  const w = novoMundo(p, D), c = w.carro, i = 10, h = p.rumo[i]
  const lado = p.muro - D.largura / 2 * Math.cos(ang * GRAU) - D.comprimento / 2 * Math.sin(ang * GRAU) - 0.5
  c.x = p.x[i] - Math.sin(h) * lado; c.y = p.y[i] + Math.cos(h) * lado; c.psi = h + ang * GRAU
  c.vx = kmh / 3.6; if (kmh > 100) c.cambio.marcha = 4
  w.proj = projetar(p, c.x, c.y, i)
  return w
}

/** Do 1º toque a 1 s depois: velocidade aos 0,5 e 1 s, giro máximo, quanto se afastou do muro e para onde o bico aponta. */
function bater(ang: number, kmh: number) {
  const w = montar(ang, kmh), ct = novoControle()
  let toque = -1, giro = 0, impacto = 0, v05 = 0, v1 = 0, longe = 0, bico = 0
  for (let q = 0; q < 2 * HZ; q++) {
    passoMundo(w, lerTeclas(ct, T(), w.carro, AJUDAS_PADRAO, 1 / HZ))
    impacto = Math.max(impacto, w.impacto); w.impacto = 0
    if (toque < 0 && w.toquesMuro > 0) toque = q
    if (toque < 0) continue
    const k = q - toque
    giro = Math.max(giro, Math.abs(w.carro.r))
    if (k === Math.round(0.5 * HZ)) v05 = velocidade(w.carro) * 3.6
    if (k === HZ) { v1 = velocidade(w.carro) * 3.6; longe = p.muro - w.proj.lado; bico = (w.carro.psi - p.rumo[w.proj.i]) / GRAU; break }
  }
  return { toque, giro, impacto, v05, v1, longe, bico }
}

describe("a pancada no muro", () => {
  it("a 200 km/h e 20° o carro é jogado de volta, gira e perde velocidade", () => {
    const r = bater(20, 200)
    expect(r.toque).toBeGreaterThanOrEqual(0)
    expect(r.giro).toBeGreaterThan(4)        // rad/s: o tranco gira o carro (antes o teto era 2,5)
    expect(r.longe).toBeGreaterThan(4)       // m do muro 1 s depois: cruzou boa parte da pista (antes ~2)
    expect(r.bico).toBeLessThan(-3)          // o bico aponta para longe do muro, não paralelo a ele
    expect(r.v1).toBeLessThan(170)           // perdeu mais de 30 km/h
    expect(forcaDaBatida(r.impacto)).toBeGreaterThan(0.6) // e a sensação é de pancada (som, câmera, peças)
  })

  it("a 200 km/h e 10°, a raspada rápida também é batida para a sensação", () => {
    const r = bater(10, 200)
    expect(r.longe).toBeGreaterThan(1)
    expect(forcaDaBatida(r.impacto)).toBeGreaterThan(DESTROCOS_MINIMO)
  })

  it("a 30 km/h o toque é o de sempre: quase não perde, não gira, não quica", () => {
    const r = bater(10, 30)
    expect(r.v05).toBeGreaterThan(26)
    expect(r.giro).toBeLessThan(0.5)
    expect(r.longe).toBeLessThan(D.largura / 2 + 0.3) // o meio do carro: encostado, meia largura do muro
    expect(forcaDaBatida(r.impacto)).toBeLessThan(0.01)
    // abaixo de MURO.forte.de a severidade é zero: os números do estudo 09, sem mudança
    expect(severidade(MURO.forte.de)).toBe(0)
    expect(severidade(MURO.forte.ate)).toBe(1)
  })

  it("de frente e muito rápido o carro não volta quicando (a lataria esmaga)", () => {
    const r = bater(90, 200)
    expect(r.v05).toBeLessThan(25)
  })

  it("é sempre o mesmo: a mesma batida dá o mesmo resultado, bit a bit", () => {
    expect(bater(20, 200)).toEqual(bater(20, 200))
  })
})

const DESTROCOS_MINIMO = 0.12

describe("a barreira de pneus", () => {
  // o Grampo (raio 20) do Autódromo de Teste tem pneus por fora; por dentro, concreto
  const cv = p.curvas.find((c) => c.raio <= PNEUS.raio)!
  const i = cv.ini - 15, fora = -cv.lado

  /** Um passo de muro com o carro a 200 km/h e 15°, encostado no muro do lado `sg`. */
  function umToque(sg: number) {
    const c = novoCarro(D), h = p.rumo[i], ang = 15 * GRAU
    const lado = sg * (p.muro - D.largura / 2 * Math.cos(ang) - D.comprimento / 2 * Math.sin(ang) + 0.01)
    c.x = p.x[i] - Math.sin(h) * lado; c.y = p.y[i] + Math.cos(h) * lado; c.psi = h + sg * ang; c.vx = 200 / 3.6
    const t = segurarNoMuro(p, c, projetar(p, c.x, c.y, i))
    // o quique: o canto que bateu, saindo do muro (m/s, > 0 se afastando)
    const cp = Math.cos(c.psi), sp = Math.sin(c.psi), gx = c.vx * cp - c.vy * sp, gy = c.vx * sp + c.vy * cp
    const rx = t.x - c.x, ry = t.y - c.y, volta = -((gx - c.r * ry) * t.nx + (gy + c.r * rx) * t.ny)
    return { barreira: t.barreira, vn: t.vn, imp: impactoDoToque(t), v: velocidade(c) * 3.6, volta, r: Math.abs(c.r) }
  }

  it("fica onde cenario.ts empilha os pneus: por fora das curvas fechadas", () => {
    expect(temPneus(p, i, fora)).toBe(true)
    expect(temPneus(p, i, -fora)).toBe(false)
    expect(temPneus(p, 10, 1) || temPneus(p, 10, -1)).toBe(false) // a reta da largada
  })

  it("a mesma pancada nos pneus tira mais velocidade, quica menos e gira menos que no concreto", () => {
    const pneus = umToque(fora), concreto = umToque(-fora)
    expect(pneus.barreira).toBe("pneus"); expect(concreto.barreira).toBe("concreto")
    expect(pneus.vn).toBeCloseTo(concreto.vn, 6)
    expect(severidade(pneus.vn)).toBeGreaterThan(0.9)
    expect(pneus.v).toBeLessThan(concreto.v - 15)  // km/h: a pilha cede e agarra
    expect(pneus.volta).toBeLessThan(concreto.volta)
    expect(pneus.r).toBeLessThan(concreto.r)
  })
})
