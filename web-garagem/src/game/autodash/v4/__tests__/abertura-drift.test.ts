// O drift da abertura (dono, 26/12: "pode até ser mais longa e com mais drift pesado tlg?"; "suspense
// na entrada dos carros mostrando só pneu lixando num drift, caindo numa reta bruta, aquela puxada
// passando no volante, na marcha"; e depois "mais drift, mais pneu queimando, mais entradas brutas
// [...] pilotos impecáveis"): os quatro de lado de verdade (a física do jogo; o piloto de drift só
// pede volante, gás, freio, freio de mão, embreagem e a marcha), em trem, curva a curva, sem muro,
// sem rodar, colados, e depois voltando à corrida. E o filme na música (mapa-da-trilha.ts): cada
// carro atravessa num tempo dela, a troca na entrada da banda, o pé tirado na pancada do meio.
import { describe, expect, it } from "vitest"
import { COREOGRAFIA, DURACAO, HEROI, JANELAS, ROTEIRO, brilhoDoTitulo, driftDoElenco, espalhamento, montarElenco, passoElenco, tomadaEm } from "../abertura"
import { deLado, defDoFilme, linhaDeDrift, passoComDrift, tempoDeLado } from "../abertura-drift"
import { HZ, deriva, velocidade } from "../carro"
import { CARROS } from "../carros"
import { ATRAVESSA, MAPA } from "../mapa-da-trilha"
import { PISTA_SHIBUYA, PASSO, montarPista } from "../pista"
import { difS } from "../disputa"
import { colisoes } from "../rivais"

const GRAU = Math.PI / 180

/** O filme inteiro, passo a passo, com o que cada teste mede. */
function rodarFilme() {
  const p = montarPista(PISTA_SHIBUYA), rs = montarElenco(p), cs = rs.map((r) => r.carro), longe: number[] = [], d = driftDoElenco(rs)
  const n = rs.length
  const m = {
    toques: 0, espMax: 0, vDepois: 0,
    /** Por janela e carro: o maior ângulo, o tempo acima de 35° e o vão (m) com outro da janela, os dois de lado. */
    janelas: JANELAS.map(() => cs.map(() => ({ maior: 0, acima35: 0, vaoMin: Infinity, vaoMax: 0 }))),
    porTomada: ROTEIRO.map(() => ({ trocas: 0, chute: false, lado: cs.map(() => 0) })),
    /** Quando cada carro passou de 25° (subindo). */
    cruza: cs.map(() => [] as number[]),
    /** As trocas de marcha do herói: [s, de, para]. */
    marchas: [] as [number, number, number][],
  }
  const curva = (nome: string) => p.curvas.find((c) => c.nome === nome)!
  let marcha = cs[HEROI].cambio.marcha
  const acima = cs.map(() => false)
  for (let q = 0; q < DURACAO * HZ; q++) {
    // o mesmo de `passoElenco`, guardando os toques entre os carros
    passoComDrift(d, rs, p, 1 / HZ)
    for (const t of colisoes(cs, longe, 1 / HZ)) if (t.novo && t.vn > 1) m.toques++
    const t = (q + 1) / HZ, { k } = tomadaEm(t), pt = m.porTomada[k]
    for (let c = 0; c < n; c++) {
      const b = Math.abs(deriva(cs[c]))
      pt.lado[c] = Math.max(pt.lado[c], b)
      if (b > 25 * GRAU && !acima[c]) m.cruza[c].push(t)
      acima[c] = b > 25 * GRAU
    }
    JANELAS.forEach((j, w) => {
      const cv = curva(j.curva), arco = ((cv.fim - cv.ini + p.n) % p.n) * PASSO
      for (const c of j.quem) {
        const rel = difS(rs[c].proj.s - cv.ini * PASSO, p.comprimento)
        if (rel < -15 || rel > arco + 35) continue
        const e = m.janelas[w][c], b = Math.abs(deriva(cs[c]))
        e.maior = Math.max(e.maior, b)
        if (b > 35 * GRAU && velocidade(cs[c]) > 5) e.acima35 += 1 / HZ
        for (const o of j.quem) if (o !== c && b > 20 * GRAU && Math.abs(deriva(cs[o])) > 20 * GRAU) {
          const g = Math.hypot(cs[c].x - cs[o].x, cs[c].y - cs[o].y)
          e.vaoMin = Math.min(e.vaoMin, g); e.vaoMax = Math.max(e.vaoMax, g)
        }
      }
    })
    if (cs[HEROI].cambio.marcha !== marcha) { pt.trocas++; m.marchas.push([t, marcha, cs[HEROI].cambio.marcha]); marcha = cs[HEROI].cambio.marcha }
    if (d.estados[HEROI].cmd.mao) pt.chute = true
    if (q % 12 === 0) m.espMax = Math.max(m.espMax, espalhamento(p, rs))
    if (t > 25) m.vDepois = Math.max(m.vDepois, velocidade(cs[HEROI]))
  }
  return { p, rs, cs, d, m }
}

describe("abertura: o drift pesado", () => {
  const { rs, cs, d, m } = rodarFilme()

  it("os quatro vão de lado de verdade, em várias curvas: 40 a 68°, o herói mais de 1,5 s acima de 35° nas curvas grandes", () => {
    for (let c = 0; c < rs.length; c++) {
      // em quantas curvas ele passou de 40° (e nenhuma rodando: longe dos 69° em que o rival conta como rodado)
      const curvas = m.janelas.filter((js) => js[c].maior > 40 * GRAU).length
      expect(curvas, rs[c].nome).toBeGreaterThanOrEqual(3)
      for (const js of m.janelas) expect(js[c].maior / GRAU, rs[c].nome).toBeLessThan(68)
      expect(tempoDeLado(d, c), rs[c].nome).toBeGreaterThan(4)
    }
    // o herói: a Ladeira, o Cruzamento e a Estação, cada uma com o pico de 45 a 60° e mais de 1,5 s acima de 35°
    for (const nome of ["Esquina da Ladeira", "Cruzamento", "Esquina da Estação"]) {
      const w = JANELAS.findIndex((j) => j.curva === nome && j.quem.includes(HEROI)), e = m.janelas[w][HEROI]
      expect(e.maior / GRAU, nome).toBeGreaterThan(45); expect(e.maior / GRAU, nome).toBeLessThan(62)
      expect(e.acima35, nome).toBeGreaterThan(1.5)
    }
  })

  it("sem muro, sem rodar, sem parar e sem trombar: no trem, colados (4 a 13 m com os dois de lado) e o pelotão junto", () => {
    for (const r of rs) {
      expect(r.muros, r.nome).toBe(0)
      expect(r.saidas, r.nome).toBe(0)
      expect(r.resgates, r.nome).toBe(0)
      expect(velocidade(r.carro) * 3.6, r.nome).toBeGreaterThan(40)
    }
    expect(m.toques).toBe(0)
    // o tandem do herói na Ladeira e no Cruzamento (medido: 6,7 a 11,2 m e 7,4 a 8,2 m de centro a centro)
    for (const w of [0, 3]) {
      const e = m.janelas[w][HEROI]
      expect(e.vaoMin, JANELAS[w].curva).toBeGreaterThan(4)
      expect(e.vaoMax, JANELAS[w].curva).toBeLessThan(13)
    }
    // (o pelotão abre mais que antes: o RAIJIN e o ONI esperam no Cruzamento para chutar no tempo da
    // música; medido ~145 m logo antes, eles juntam de novo nas Lanternas)
    expect(m.espMax).toBeLessThan(180)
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

  it("os cortes caem nos eventos: o pneu vê o chute, as de dentro veem o contraesterço e a troca, as do trem veem os dois de lado", () => {
    ROTEIRO.forEach((tm, k) => {
      const pt = m.porTomada[k], nome = `${tm.tipo} (${k})`, alvo = pt.lado[tm.alvo] / GRAU, par = pt.lado[tm.par ?? tm.alvo] / GRAU
      if (tm.tipo === "pneu") expect(pt.chute, nome).toBe(true)
      if (tm.tipo === "volante") expect(alvo, nome).toBeGreaterThan(20)
      if (tm.tipo === "cambio") expect(pt.trocas, nome).toBeGreaterThan(0)
      if (["porta", "tandem", "apice"].includes(tm.tipo)) { expect(alvo, nome).toBeGreaterThan(25); expect(par, nome).toBeGreaterThan(25) }
      if (tm.tipo === "escape") expect(pt.trocas, nome).toBeGreaterThan(0)
    })
  })

  it("na música (mapa-da-trilha.ts): cada carro atravessa (passa de 25°) a ±0,1 s do tempo dele, o chute ATRAVESSA s antes", () => {
    expect(COREOGRAFIA.atravessa.length).toBeGreaterThanOrEqual(12)
    for (const a of COREOGRAFIA.atravessa) {
      const nome = `${rs[a.quem].nome} na ${a.curva} (${a.em.toFixed(2)} s)`
      const chute = d.estados[a.quem].chutes.find((t) => Math.abs(t - (a.em - ATRAVESSA)) < 0.3)
      expect(chute, nome).toBeDefined()
      expect(Math.abs(chute! - (a.em - ATRAVESSA)), nome).toBeLessThan(0.1)
      const cruza = m.cruza[a.quem].find((t) => t > chute!)
      expect(cruza, nome).toBeDefined()
      expect(Math.abs(cruza! - a.em), nome).toBeLessThan(0.1)
    }
    // a banda entra inteira com o RAIJIN atravessando, o primeiro do trem do Cruzamento (dono: "quando
    // ela entra com tudo [...] na hora que eles estão começando o drift")
    expect(COREOGRAFIA.atravessa[0]).toMatchObject({ quem: 1, curva: "Cruzamento" })
    expect(COREOGRAFIA.atravessa[0].em).toBeCloseTo(MAPA.entrada, 6)
  })

  it("na música: o herói sobe a marcha num compasso da intro, o RAIJIN tira o pé de turbo cheio na pancada do meio, o nome no acorde final", () => {
    const sobe = m.marchas.find(([t, de, para]) => para > de && Math.abs(t - COREOGRAFIA.troca.em) < 0.1)
    expect(sobe, JSON.stringify(m.marchas.slice(0, 12))).toBeDefined()
    // o flutter do som (som.ts) sai quando o pé cai com pressão acima de 0,4
    const tirou = d.estados[COREOGRAFIA.tira.quem].tiradas.find((x) => Math.abs(x.t - COREOGRAFIA.tira.em) < 0.1)
    expect(tirou).toBeDefined()
    expect(tirou!.pressao).toBeGreaterThan(0.4)
    // e a tomada da pancada ouve o motor dele
    expect(tomadaEm(MAPA.pancada).tomada).toMatchObject({ alvo: COREOGRAFIA.tira.quem, som: COREOGRAFIA.tira.quem })
    // o nome do jogo começa a aparecer no acorde final
    expect(brilhoDoTitulo(COREOGRAFIA.titulo - 0.1)).toBe(0)
    expect(brilhoDoTitulo(COREOGRAFIA.titulo + 0.1)).toBeGreaterThan(0)
  })

  it("a mesma semente dá o mesmo drift (o filme é sempre igual), e `passoElenco` é o mesmo passo", () => {
    const outro = rodarFilme()
    const p = montarPista(PISTA_SHIBUYA), rs2 = montarElenco(p), cs2 = rs2.map((r) => r.carro), longe: number[] = []
    for (let q = 0; q < DURACAO * HZ; q++) passoElenco(rs2, p, longe, cs2)
    expect(cs2.map((c) => [c.x.toFixed(6), c.y.toFixed(6)].join(","))).toEqual(cs.map((c) => [c.x.toFixed(6), c.y.toFixed(6)].join(",")))
    expect(outro.cs.map((c) => [c.x.toFixed(6), c.y.toFixed(6)].join(","))).toEqual(cs.map((c) => [c.x.toFixed(6), c.y.toFixed(6)].join(",")))
  })
})
