// O drift da abertura (dono, 26/12: "pode até ser mais longa e com mais drift pesado tlg?"; e "suspense
// na entrada dos carros mostrando só pneu lixando num drift, caindo numa reta bruta, aquela puxada
// passando no volante, na marcha"): o TAIFU e o KITSUNE de lado em tandem na Esquina da Ladeira e no
// Cruzamento, de verdade (a física do jogo, o piloto de drift só pede volante, gás, freio, freio de mão
// e embreagem), sem muro, sem rodar, colados, e depois voltando à corrida. E os cortes do filme caem
// nos eventos da física: o chute, a troca de marcha.
import { describe, expect, it } from "vitest"
import { DURACAO, HEROI, JANELAS, ROTEIRO, driftDoElenco, espalhamento, montarElenco, passoElenco, tomadaEm } from "../abertura"
import { deLado, defDoFilme, linhaDeDrift, passoComDrift, tempoDeLado } from "../abertura-drift"
import { HZ, deriva, velocidade } from "../carro"
import { CARROS } from "../carros"
import { PISTA_SHIBUYA, montarPista } from "../pista"
import { colisoes } from "../rivais"

const GRAU = Math.PI / 180

/** O filme inteiro, passo a passo, com o que cada teste mede. */
function rodarFilme() {
  const p = montarPista(PISTA_SHIBUYA), rs = montarElenco(p), cs = rs.map((r) => r.carro), longe: number[] = [], d = driftDoElenco(rs)
  const par = JANELAS[0].quem[1]
  const m = {
    maior: [0, 0], acima: [0, 0], gapLado: 0, toques: 0, espMax: 0, vDepois: 0,
    porTomada: ROTEIRO.map(() => ({ trocas: 0, chute: false, ladoHeroi: 0, ladoPar: 0 })),
  }
  let marcha = cs[HEROI].cambio.marcha
  for (let q = 0; q < DURACAO * HZ; q++) {
    // o mesmo de `passoElenco`, guardando os toques entre os carros
    passoComDrift(d, rs, p, 1 / HZ)
    for (const t of colisoes(cs, longe, 1 / HZ)) if (t.novo && t.vn > 1) m.toques++
    const t = (q + 1) / HZ, { k } = tomadaEm(t), pt = m.porTomada[k]
    ;[HEROI, par].forEach((c, j) => {
      const b = Math.abs(deriva(cs[c]))
      m.maior[j] = Math.max(m.maior[j], b)
      if (b > 25 * GRAU && velocidade(cs[c]) > 5) m.acima[j] += 1 / HZ
    })
    // o tandem: os dois de lado ao mesmo tempo
    if (Math.abs(deriva(cs[HEROI])) > 20 * GRAU && Math.abs(deriva(cs[par])) > 20 * GRAU) m.gapLado = Math.max(m.gapLado, Math.hypot(cs[HEROI].x - cs[par].x, cs[HEROI].y - cs[par].y))
    if (cs[HEROI].cambio.marcha !== marcha) { pt.trocas++; marcha = cs[HEROI].cambio.marcha }
    if (d.estados[HEROI].cmd.mao) pt.chute = true
    pt.ladoHeroi = Math.max(pt.ladoHeroi, Math.abs(deriva(cs[HEROI])))
    pt.ladoPar = Math.max(pt.ladoPar, Math.abs(deriva(cs[par])))
    if (q % 12 === 0) m.espMax = Math.max(m.espMax, espalhamento(p, rs))
    if (t > 25) m.vDepois = Math.max(m.vDepois, velocidade(cs[HEROI]))
  }
  return { p, rs, cs, d, m, par }
}

describe("abertura: o drift pesado", () => {
  const { rs, cs, d, m, par } = rodarFilme()

  it("o TAIFU e o KITSUNE vão de lado de verdade: mais de 25° por mais de 1 s cada, passando de 30°", () => {
    for (const j of [0, 1]) {
      expect(m.acima[j], `${rs[[HEROI, par][j]].nome} s acima de 25°`).toBeGreaterThan(1)
      expect(m.maior[j] / GRAU).toBeGreaterThan(30)
      // e de lado, não rodando: longe dos 69° em que o rival conta como rodado (rivais.ts)
      expect(m.maior[j] / GRAU).toBeLessThan(65)
    }
    expect(tempoDeLado(d, HEROI)).toBeGreaterThan(1)
    expect(tempoDeLado(d, par)).toBeGreaterThan(0.8)
  })

  it("sem muro, sem rodar, sem parar e sem trombar: o tandem fica colado (menos de 15 m com os dois de lado) e o pelotão junto", () => {
    for (const r of rs) {
      expect(r.muros, r.nome).toBe(0)
      expect(r.saidas, r.nome).toBe(0)
      expect(r.resgates, r.nome).toBe(0)
      expect(velocidade(r.carro) * 3.6, r.nome).toBeGreaterThan(40)
    }
    expect(m.toques).toBe(0)
    expect(m.gapLado).toBeGreaterThan(3) // colados, mas sem encostar
    // (medido: 13 m de centro a centro, uns 8 m de para-choque a para-choque)
    expect(m.gapLado).toBeLessThan(15)
    expect(m.espMax).toBeLessThan(95)
  })

  it("depois das curvas eles voltam à corrida: o piloto de corrida de volta, o acerto de cada um e a reta no pé", () => {
    for (let k = 0; k < rs.length; k++) {
      expect(deLado(d, k)).toBe(false)
      expect(cs[k].def).toBe(CARROS.find((c) => c.id === rs[k].idCarro)!.def)
    }
    expect(m.vDepois * 3.6).toBeGreaterThan(150)
  })

  it("o acerto do filme é uma cópia: o carro da garagem segue igual", () => {
    const taifu = CARROS.find((c) => c.id === "taifu")!.def, antes = JSON.stringify(taifu)
    const f = defDoFilme(taifu)
    expect(f).not.toBe(taifu)
    expect(f.tracaoFrente).toBe(0)
    expect(f.esterco).toBeGreaterThan(taifu.esterco)
    expect(f.motor).toBe(taifu.motor) // o motor inteiro: no filme quem dosa o gás é o piloto
    expect(JSON.stringify(taifu)).toBe(antes)
  })

  it("a linha de drift chega por fora, raspa por dentro no meio e sai por fora", () => {
    expect(linhaDeDrift(-10, 30, 1)).toBeLessThan(-2)
    expect(linhaDeDrift(15, 30, 1)).toBeGreaterThan(2)
    expect(linhaDeDrift(30, 30, 1)).toBeLessThan(-1)
    expect(linhaDeDrift(80, 30, 1)).toBe(-0)
    expect(linhaDeDrift(15, 30, -1)).toBeLessThan(-2)
  })

  it("os cortes caem nos eventos: o pneu vê o chute e a traseira sair, a alavanca vê a troca, as do tandem veem os dois de lado", () => {
    ROTEIRO.forEach((tm, k) => {
      const pt = m.porTomada[k], nome = `${tm.tipo} (${k})`
      if (tm.tipo === "pneu") { expect(pt.chute, nome).toBe(true); expect(pt.ladoHeroi / GRAU, nome).toBeGreaterThan(20) }
      if (tm.tipo === "volante") expect(pt.ladoHeroi / GRAU, nome).toBeGreaterThan(20)
      if (tm.tipo === "cambio") expect(pt.trocas, nome).toBeGreaterThan(0)
      if (tm.tipo === "porta" || tm.tipo === "tandem") { expect(pt.ladoHeroi / GRAU, nome).toBeGreaterThan(25); expect(pt.ladoPar / GRAU, nome).toBeGreaterThan(20) }
      if (tm.tipo === "escape") expect(pt.trocas, nome).toBeGreaterThan(0)
    })
  })

  it("a mesma semente dá o mesmo drift (o filme é sempre igual), e `passoElenco` é o mesmo passo", () => {
    const outro = rodarFilme()
    const p = montarPista(PISTA_SHIBUYA), rs2 = montarElenco(p), cs2 = rs2.map((r) => r.carro), longe: number[] = []
    for (let q = 0; q < DURACAO * HZ; q++) passoElenco(rs2, p, longe, cs2)
    expect(cs2.map((c) => [c.x.toFixed(6), c.y.toFixed(6)].join(","))).toEqual(cs.map((c) => [c.x.toFixed(6), c.y.toFixed(6)].join(",")))
    expect(outro.cs.map((c) => [c.x.toFixed(6), c.y.toFixed(6)].join(","))).toEqual(cs.map((c) => [c.x.toFixed(6), c.y.toFixed(6)].join(",")))
  })
})
