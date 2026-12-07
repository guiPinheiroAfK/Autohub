// Modo Drift (drift.ts): o placar com o carro posto de lado à mão e, no fim, o CARCARÁ de
// verdade derrapando no freio de mão com o controle de tração desligado.
import { describe, expect, it } from "vitest"
import { ASFALTO, HZ, novoCarro, passoCarro } from "../carro"
import { CARRO_PADRAO } from "../carros"
import { AJUDAS_PADRAO, lerTeclas, novoControle, type Teclas } from "../controle"
import { DRIFT, fecharVoltaDrift, lerRecordeDrift, novoDrift, passoDrift, resumoDrift } from "../drift"

const ok = { fora: false, muro: false }
const dt = 1 / HZ
/** Um carro andando a `kmh` com `graus` de deriva (positivo = de lado para um lado). */
function deLado(kmh: number, graus: number) {
  const c = novoCarro(CARRO_PADRAO.def), v = kmh / 3.6, b = (graus * Math.PI) / 180
  c.vx = v * Math.cos(b); c.vy = v * Math.sin(b)
  return c
}
function por(d: ReturnType<typeof novoDrift>, c: ReturnType<typeof deLado>, s: number, falta = ok, t0 = 0) {
  for (let i = 0; i < s * HZ; i++) passoDrift(d, c, falta, dt, t0 + i * dt)
}

describe("drift: o placar", () => {
  it("reto não pontua; de lado acumula e só entra no placar quando o carro endireita", () => {
    const d = novoDrift()
    por(d, deLado(90, 2), 1)
    expect(d.atual).toBe(0)
    por(d, deLado(90, 30), 1)
    expect(d.atual).toBeGreaterThan(600) // 30° × 25 m/s ≈ 750 por segundo
    expect(d.atual).toBeLessThan(900)
    expect(d.pontos).toBe(0)
    por(d, deLado(90, 0), DRIFT.janela + 0.1)
    expect(d.pontos).toBeGreaterThan(600)
    expect(d.sequencias).toBe(1)
    expect(d.ultimo?.perdeu).toBe(false)
  })

  it("devagar não vale, mesmo de lado", () => {
    const d = novoDrift()
    por(d, deLado(20, 40), 1)
    expect(d.atual).toBe(0)
  })

  it("o multiplicador sobe com o tempo de lado e com a troca de lado, até o máximo", () => {
    const d = novoDrift()
    por(d, deLado(90, 25), DRIFT.multCada + 0.05)
    expect(d.mult).toBe(2)
    por(d, deLado(90, -25), 0.1)
    expect(d.mult).toBe(3)
    por(d, deLado(90, 25), 10)
    expect(d.mult).toBe(DRIFT.multMax)
  })

  it("muro, quatro rodas fora ou rodar perdem a sequência inteira", () => {
    for (const [falta, graus] of [[{ fora: true, muro: false }, 30], [{ fora: false, muro: true }, 30], [ok, 110]] as const) {
      const d = novoDrift()
      por(d, deLado(90, 30), 1)
      expect(d.atual).toBeGreaterThan(0)
      por(d, deLado(90, graus), dt, falta)
      expect(d.atual).toBe(0)
      expect(d.pontos).toBe(0)
      expect(d.perdidas).toBe(1)
      expect(d.ultimo?.perdeu).toBe(true)
    }
  })

  it("a prova acaba na 3ª volta com a sequência em andamento dentro, e o recorde sai do resumo", () => {
    const d = novoDrift()
    fecharVoltaDrift(d, 60, 60); fecharVoltaDrift(d, 59, 119)
    por(d, deLado(90, 30), 1)
    fecharVoltaDrift(d, 58, 177)
    expect(d.fim).toBe(true)
    expect(d.pontos).toBeGreaterThan(600)
    por(d, deLado(90, 30), 1) // depois do fim, nada muda
    expect(d.atual).toBe(0)
    const r = resumoDrift(d)
    expect(r.tempo).toBe(177)
    expect(lerRecordeDrift(JSON.stringify(r))).toEqual(r)
    expect(lerRecordeDrift("lixo")).toBeNull()
    expect(lerRecordeDrift(null)).toBeNull()
  })
})

describe("drift: dá para fazer com o carro de verdade", () => {
  it("CARCARÁ a 80 km/h, sem controle de tração: freio de mão, volante e gás põem o carro de lado e pontuam", () => {
    const T = (o: Partial<Teclas>): Teclas => ({ esq: false, dir: false, gas: false, freio: false, mao: false, ...o })
    const c = novoCarro(CARRO_PADRAO.def), ct = novoControle(), d = novoDrift(), aj = { ...AJUDAS_PADRAO, tc: false }
    c.vx = 80 / 3.6
    let maxAng = 0
    for (let i = 0; i < 4 * HZ; i++) {
      const s = i / HZ
      // puxa o freio de mão virando por 0,4 s e segura o carro de lado no gás
      const t = s < 0.4 ? T({ esq: true, mao: true }) : T({ esq: true, gas: true })
      passoCarro(c, lerTeclas(ct, t, c, aj, dt), ASFALTO)
      passoDrift(d, c, ok, dt, s)
      maxAng = Math.max(maxAng, d.angulo)
    }
    expect(maxAng).toBeGreaterThan(15)
    expect(d.pontos + d.atual + (d.ultimo?.perdeu ? d.ultimo.pontos : 0)).toBeGreaterThan(300)
  })
})
