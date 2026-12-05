// Relevo (05/12, "faltou subida e descida"): a Serra sobe e desce de verdade, a física
// sente a rampa e o peso na crista e no vale, e o Autódromo de Teste segue plano.
import { describe, expect, it } from "vitest"
import { ACERTO_PADRAO } from "../acertos"
import { ASFALTO, type Chao, G, HZ, chaoEm, novoCarro, passoCarro, velocidade } from "../carro"
import { chaoDaPista, novoMundo } from "../mundo"
import { PISTA_SERRA, PISTA_TESTE, montarPista, pontoLateral } from "../pista"
import { montarTerreno } from "../terreno"

const serra = montarPista(PISTA_SERRA), teste = montarPista(PISTA_TESTE)
const def = ACERTO_PADRAO.def

/** Velocidade depois de `dur` s solto (sem gás nem freio), num chão fixo. */
function solto(kmh: number, chao: Chao | null, dur = 4) {
  const c = novoCarro(def); c.vx = kmh / 3.6
  for (let i = 0; i < dur * HZ; i++) passoCarro(c, { volante: 0, gas: 0, freio: 0, mao: false }, ASFALTO, 1 / HZ, null, chao)
  return velocidade(c) * 3.6
}

/** Aceleração lateral (g) com o volante no fundo por 1,5 s a `kmh`, mantendo a velocidade. */
function lateral(kmh: number, carga: number) {
  const c = novoCarro(def); c.vx = kmh / 3.6
  const chao: Chao = { rampaX: 0, rampaY: 0, carga }
  let max = 0
  for (let i = 0; i < 1.5 * HZ; i++) {
    passoCarro(c, { volante: 1, gas: velocidade(c) < kmh / 3.6 ? 0.6 : 0, freio: 0, mao: false }, ASFALTO, 1 / HZ, null, chao)
    max = Math.max(max, Math.abs(c.ay))
  }
  return max / G
}

describe("relevo", () => {
  it("o Autódromo de Teste segue plano: a física não muda nele", () => {
    expect(teste.plana).toBe(true)
    expect(chaoDaPista(teste, novoMundo(teste, def).proj, novoCarro(def))).toBeNull()
  })

  it("a Serra sobe e desce mais de 30 m, sem rampa de parede e sem quina", () => {
    expect(serra.plana).toBe(false)
    expect(Math.max(...serra.z) - Math.min(...serra.z)).toBeGreaterThan(30)
    expect(Math.max(...serra.inclina.map(Math.abs))).toBeLessThan(0.13)
    // crista e vale com raio vertical de pelo menos ~450 m (a 200 km/h, < 0,7 g a mais ou a menos)
    expect(Math.max(...serra.kv.map(Math.abs))).toBeLessThan(1 / 450)
    // a volta fecha na mesma altura
    expect(Math.abs(serra.z[0] - serra.z[serra.n - 1])).toBeLessThan(0.2)
  })

  it("onde o dono pediu: a Reta Principal despenca para o Gancho e a chicane fica no alto", () => {
    const g = serra.curvas.find((c) => c.nome === "Gancho")!, ch = serra.curvas.find((c) => c.nome === "Chicane do Mirante")!
    expect(serra.z[0] - serra.z[g.ini]).toBeGreaterThan(18)
    expect(serra.z[ch.fim] - serra.z[g.fim]).toBeGreaterThan(10)
  })

  it("rampa: solto, o carro perde velocidade subindo e ganha descendo", () => {
    const plano = solto(150, null)
    const sobe = solto(150, chaoEm(0.07, 0, 0, 150 / 3.6)), desce = solto(150, chaoEm(-0.07, 0, 0, 150 / 3.6))
    expect(plano - sobe).toBeGreaterThan(5)
    expect(desce - plano).toBeGreaterThan(5)
  })

  it("parado no freio, o carro não desce o morro", () => {
    const c = novoCarro(def)
    for (let i = 0; i < 3 * HZ; i++) passoCarro(c, { volante: 0, gas: 0, freio: 1, mao: false }, ASFALTO, 1 / HZ, null, chaoEm(0.1, 0, 0, 0))
    expect(Math.hypot(c.x, c.y)).toBeLessThan(0.01)
  })

  it("peso: no vale o carro vira mais, na crista menos", () => {
    const plano = lateral(160, 1), vale = lateral(160, 1.3), crista = lateral(160, 0.7)
    expect(vale).toBeGreaterThan(plano * 1.05)
    expect(crista).toBeLessThan(plano * 0.95)
    // a carga sai da curva vertical: v²·kv/g
    expect(chaoEm(0, 1 / 800, 0, 46).carga).toBeCloseTo(1 + 46 * 46 / 800 / G, 3)
  })

  it("o terreno não fura a grama nem o asfalto entre os muros", () => {
    const t = montarTerreno(serra, null)
    let acima = -Infinity
    for (let i = 0; i < serra.n; i += 2) for (let l = -serra.muro; l <= serra.muro; l += 1.5) {
      const q = pontoLateral(serra, i, l)
      acima = Math.max(acima, t.altura(q.x, q.y) - serra.z[i])
    }
    expect(acima).toBeLessThan(-0.02)
  })
})
