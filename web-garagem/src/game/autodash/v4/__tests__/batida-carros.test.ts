// Carro × carro (estudo 09, passo 3; linha C3 da consolidação): cada carro é a caixa do seu
// CarroDef, a separação pesa pela massa, o impulso tem atrito, o contato tem tipo e é um
// evento só, e encostar num rival não invalida a volta (só o muro invalida).
import { describe, expect, it } from "vitest"
import { ASFALTO, type Carro, type CarroDef, type Comando, HZ, deriva, novoCarro, passoCarro } from "../carro"
import { CARROS } from "../carros"
import { novoMundo, passoMundo } from "../mundo"
import { PISTA_TESTE, montarPista } from "../pista"
import { CONTATO, colisoes, contato, tipoDoContato } from "../rivais"

const def = CARROS[0].def
const KMH = 1 / 3.6

// anda sem pneu (só a velocidade que tem): para ver a colisão sozinha
function mover(c: Carro, dt = 1 / HZ) {
  const cp = Math.cos(c.psi), sp = Math.sin(c.psi)
  c.x += (c.vx * cp - c.vy * sp) * dt; c.y += (c.vx * sp + c.vy * cp) * dt; c.psi += c.r * dt
}
const mundoV = (c: Carro) => {
  const cp = Math.cos(c.psi), sp = Math.sin(c.psi)
  return { x: c.vx * cp - c.vy * sp, y: c.vx * sp + c.vy * cp }
}
const reto = (gas: number, volante = 0): Comando => ({ volante, gas, freio: 0, mao: false })

describe("carro × carro", () => {
  it("a forma vem do CarroDef: lado a lado encosta pela largura, em fila pelo comprimento, de bico pela cintura", () => {
    const L = def.comprimento, W = def.largura
    expect(contato(novoCarro(def, 0, 0, 0), novoCarro(def, 0, W - 0.05, 0))).not.toBeNull()
    expect(contato(novoCarro(def, 0, 0, 0), novoCarro(def, 0, W + 0.05, 0))).toBeNull()
    expect(contato(novoCarro(def, 0, 0, 0), novoCarro(def, L - 0.05, 0, 0))).not.toBeNull()
    expect(contato(novoCarro(def, 0, 0, 0), novoCarro(def, L + 0.05, 0, 0))).toBeNull()
    // em T, o bico de b 5 cm dentro da porta de a: os dois círculos antigos deixavam 0,4 m de buraco ali
    const t = contato(novoCarro(def, 0, 0, 0), novoCarro(def, 0, -(W / 2 + L / 2 - 0.05), Math.PI / 2))
    expect(t).not.toBeNull()
    expect(t!.fundo).toBeCloseTo(0.05, 3)
    // um carro mais largo encosta antes
    const largo: CarroDef = { ...def, largura: W + 0.4 }
    expect(contato(novoCarro(def, 0, 0, 0), novoCarro(largo, 0, W + 0.1, 0))).not.toBeNull()
  })

  it("separa pela massa: o mais leve anda mais", () => {
    const pesado: CarroDef = { ...def, massa: def.massa * 2, inercia: def.inercia * 2 }
    const a = novoCarro(def, 0, 0, 0), b = novoCarro(pesado, 0, def.largura - 0.3, 0)
    contato(a, b)
    expect(-a.y).toBeCloseTo(0.2, 3) // 0,3 × 2/3
    expect(b.y - (def.largura - 0.3)).toBeCloseTo(0.1, 3)
  })

  it("o impulso conserva o momento linear, com atrito e fora do centro", () => {
    const casos: [number, number, number, number, number, number][] = [
      // b: x, y, psi; velocidades de a (vx) e de b (vx, vy)
      [4.3, 0.4, 0, 47, 41, 0],
      [0.5, 1.85, 0.14, 30, 30, -2],
      [-1, -2.9, Math.PI / 2, 20, 12, 0],
      [3.9, 1.2, -0.4, 35, 25, 3],
    ]
    for (const [x, y, psi, va, vbx, vby] of casos) {
      const a = novoCarro(def, 0, 0, 0), b = novoCarro(def, x, y, psi)
      a.vx = va; a.r = 0.2; b.vx = vbx; b.vy = vby
      const antes = { x: mundoV(a).x + mundoV(b).x, y: mundoV(a).y + mundoV(b).y }
      expect(contato(a, b)).not.toBeNull()
      expect(mundoV(a).x + mundoV(b).x).toBeCloseTo(antes.x, 9)
      expect(mundoV(a).y + mundoV(b).y).toBeCloseTo(antes.y, 9)
    }
  })

  it("tipo do contato: raspão < 2 m/s, toque 2–6, batida > 6", () => {
    expect([1.9, 2, 6, 6.1].map(tipoDoContato)).toEqual(["raspao", "toque", "toque", "batida"])
    const a = novoCarro(def, 0, 0, 0), b = novoCarro(def, def.comprimento - 0.02, 0, 0)
    a.vx = 170 * KMH; b.vx = 150 * KMH
    expect(contato(a, b)!.tipo).toBe("toque") // 20 km/h de diferença = 5,6 m/s
  })

  it("nenhum ponto entra mais de 0,1 m: batida em T e fechada de lado", () => {
    // em T a 60 km/h
    const a = novoCarro(def, 0, 0, 0), b = novoCarro(def, 0, -6, Math.PI / 2)
    b.vx = 60 * KMH
    let fundo = 0
    for (let k = 0; k < HZ; k++) { mover(a); mover(b); fundo = Math.max(fundo, contato(a, b)?.fundo ?? 0) }
    expect(fundo).toBeGreaterThan(0)
    expect(fundo).toBeLessThanOrEqual(0.1)
    // lado a lado a 150 km/h, b fechando a 3 m/s por 1 s inteiro (empurra o tempo todo)
    const c = novoCarro(def, 0, 0, 0), d = novoCarro(def, 1, 2.5, 0)
    c.vx = d.vx = 150 * KMH
    fundo = 0
    for (let k = 0; k < HZ; k++) { d.vy = -3; mover(c); mover(d); fundo = Math.max(fundo, contato(c, d)?.fundo ?? 0) }
    expect(fundo).toBeGreaterThan(0)
    expect(fundo).toBeLessThanOrEqual(0.1)
  })

  it("toque traseiro a 170 contra 150 km/h não roda ninguém (deriva < 10°)", () => {
    for (const lado of [0, 0.5, -0.9]) {
      const a = novoCarro(def, 0, lado, 0), b = novoCarro(def, def.comprimento + 1, 0, 0)
      a.vx = 170 * KMH; b.vx = 150 * KMH
      let maior = 0, toques = 0
      const longe: number[] = []
      for (let k = 0; k < 3 * HZ; k++) {
        passoCarro(a, reto(1), ASFALTO); passoCarro(b, reto(0.6), ASFALTO)
        toques += colisoes([a, b], longe, 1 / HZ).filter((t) => t.novo).length
        maior = Math.max(maior, Math.abs(deriva(a)), Math.abs(deriva(b)))
      }
      expect(toques).toBeGreaterThan(0)
      expect(maior * 180 / Math.PI).toBeLessThan(10)
    }
  })

  it("raspão lado a lado a 8° tira um pouco de velocidade dos dois, e não lança ninguém", () => {
    const ang = 8 * Math.PI / 180
    const a = novoCarro(def, 0, 0, 0), b = novoCarro(def, 0.5, 1.88, -ang) // b vem fechando a porta
    a.vx = b.vx = 30
    const c = contato(a, b)
    expect(c).not.toBeNull()
    expect(c!.vn).toBeGreaterThan(0)
    expect(a.vx).toBeLessThan(30) // a frente de cada um perde velocidade
    expect(b.vx).toBeLessThan(30)
    expect(a.vx).toBeGreaterThan(29) // um pouco, não um muro
    expect(b.vx).toBeGreaterThan(29)
    expect(Math.hypot(a.vx, a.vy)).toBeLessThan(30.05) // ninguém sai mais rápido do que chegou
    expect(Math.hypot(b.vx, b.vy)).toBeLessThan(30.05)
  })

  it("encostado por 2 s é um evento só; separar e voltar é outro", () => {
    const a = novoCarro(def, 0, 0, 0), b = novoCarro(def, 0.8, def.largura + 0.15, 0) // 15 cm de vão
    a.vx = b.vx = 30
    const longe: number[] = []
    let novos = 0, passos = 0
    for (let k = 0; k < 2 * HZ; k++) {
      b.vy = -1; mover(a); mover(b)
      const ts = colisoes([a, b], longe, 1 / HZ)
      passos += ts.length; novos += ts.filter((t) => t.novo).length
    }
    expect(passos).toBeGreaterThan(HZ)
    expect(novos).toBe(1)
    // separa por mais de `solta` e encosta de novo
    b.y += 1; b.vy = 0
    for (let k = 0; k < (CONTATO.solta + 0.05) * HZ; k++) colisoes([a, b], longe, 1 / HZ)
    b.y -= 1.1
    expect(colisoes([a, b], longe, 1 / HZ)[0].novo).toBe(true)
  })

  it("encostar num rival não invalida a volta nem conta toque no muro", () => {
    const p = montarPista(PISTA_TESTE), w = novoMundo(p, def)
    w.voltaIni = 0
    w.carro.vx = 25
    const c = w.carro, h = c.psi, r = novoCarro(def, c.x - Math.sin(h) * 2.1, c.y + Math.cos(h) * 2.1, h)
    r.vx = 25
    const longe: number[] = []
    let toques = 0
    for (let k = 0; k < 1.5 * HZ; k++) {
      passoMundo(w, reto(0.5))
      passoCarro(r, reto(0.5, -0.15), ASFALTO) // o rival vem para cima do jogador
      const ts = colisoes([w.carro, r], longe, 1 / HZ)
      toques += ts.filter((t) => t.novo).length
      for (const t of ts) w.impacto = Math.max(w.impacto, t.vn)
    }
    expect(toques).toBeGreaterThan(0)
    expect(w.invalida).toBe(false)
    expect(w.toquesMuro).toBe(0)
  })
})
