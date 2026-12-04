// Caixa de brita: só onde a pista pede, do lado de fora da curva, e segura o carro
// muito mais que a grama (quem erra a freada do Gancho para antes do muro).
import { describe, expect, it } from "vitest"
import { BRITA, CARRO_TESTE, type Comando, GRAMA, HZ, novoCarro, passoCarro } from "../carro"
import { novoMundo, piso, superficie } from "../mundo"
import { PISTA_SERRA, PISTA_TESTE, montarPista, pontoLateral, projetar } from "../pista"

const solto: Comando = { volante: 0, angulo: 0, gas: 0, freio: 0, mao: false }

function parar(sup: typeof GRAMA, kmh: number) {
  const c = novoCarro(CARRO_TESTE); c.vx = kmh / 3.6
  let t = 0
  while (c.vx > 0.5 && t < 30) { passoCarro(c, solto, sup, 1 / HZ); t += 1 / HZ }
  return c.x
}

describe("brita", () => {
  it("o Autódromo de Teste não tem brita (a física dele não muda)", () => {
    expect(montarPista(PISTA_TESTE).brita.every((b) => b === 0)).toBe(true)
  })

  it("na Serra, a brita fica por fora do Gancho, da Chicane do Mirante e da Curva da Ponte", () => {
    const p = montarPista(PISTA_SERRA)
    for (const nome of PISTA_SERRA.britas!) {
      const c = p.curvas.find((q) => q.nome === nome)!
      const meio = (c.ini + c.fim) >> 1
      expect(p.brita[meio]).toBe(-c.lado)
      expect(p.brita[c.ini - 20]).toBe(-c.lado) // começa antes: quem passa reto na freada
    }
    expect(p.brita.some((b) => b === 0)).toBe(true)
  })

  it("segura muito mais que a grama: de 120 km/h para em menos da metade", () => {
    const grama = parar(GRAMA, 120), brita = parar(BRITA, 120)
    expect(brita).toBeLessThan(grama / 2)
    expect(brita).toBeLessThan(70)
  })

  it("só vale do lado da caixa; do outro lado é grama, e o piso conta brita para som e poeira", () => {
    const p = montarPista(PISTA_SERRA), g = p.curvas.find((q) => q.nome === "Gancho")!
    const i = (g.ini + g.fim) >> 1
    const fora = pontoLateral(p, i, -g.lado * (p.meia + 4)), dentro = pontoLateral(p, i, g.lado * (p.meia + 4))
    expect(superficie(p, projetar(p, fora.x, fora.y, i), true)).toBe(BRITA)
    expect(superficie(p, projetar(p, dentro.x, dentro.y, i), true)).toBe(GRAMA)
    expect(superficie(p, projetar(p, fora.x, fora.y, i), false).mu).toBe(1)
    const w = novoMundo(p, CARRO_TESTE)
    w.carro.x = fora.x; w.carro.y = fora.y; w.proj = projetar(p, fora.x, fora.y, i)
    expect(piso(w)).toMatchObject({ brita: 1, grama: 0 })
  })
})
