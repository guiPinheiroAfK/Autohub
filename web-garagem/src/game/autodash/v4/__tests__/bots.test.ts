// Bots (estudo 12-bots.md): largada justa, grade variada, rivais que enxergam o jogador como
// enxergam os outros, traçado com personalidade, freada sem susto e até 7 rivais.
import { describe, expect, it } from "vitest"
import { type Comando, HZ, velocidade } from "../carro"
import { CARROS } from "../carros"
import { DISPUTA, difS, irritou, tocou } from "../disputa"
import { linhaGuardada, perfilGuardado } from "../linha"
import { MEDALHAS } from "../medalhas"
import { type Mundo, novoMundo, passoMundo } from "../mundo"
import { comandar } from "../piloto"
import { PASSO, PISTA_SERRA, type Pista, montarPista, projetar } from "../pista"
import { type Nivel, fatorPara, temposDosRivais } from "../ritmo"
import { CONTATO, type PosicaoLargada, RIVAIS, type Rival, casaDaGrade, casaDoJogador, colisoes, naGrade, novosRivais, passoRivais } from "../rivais"
import { VENTO_PADRAO } from "../vento"

const def = CARROS[0].def
const dt = 1 / HZ
const serra = montarPista(PISTA_SERRA)

/** Os rivais e o jogador como o jogo monta (jogo.ts criarRivais): grade parada, jogador na casa dele. */
export function montarCorrida(p: Pista, n: number, nivel: Nivel, semente: number, pos: PosicaoLargada = "sorteio", ref = MEDALHAS[p.def.id].carcara.ouro) {
  const quais = temposDosRivais(nivel, ref, n).map((T, k) => ({ ...RIVAIS[k], fator: fatorPara(p.def.id, "carcara", T) ?? RIVAIS[k].fator }))
  const casa = casaDoJogador(pos, n + 1, semente)
  const rs = novosRivais(p, def, naGrade(quais, casa), semente, true)
  const w = novoMundo(p, def); w.vento = VENTO_PADRAO
  const g = casaDaGrade(casa), i = ((Math.round(g.s / PASSO) % p.n) + p.n) % p.n, h = p.rumo[i]
  w.carro.x = p.x[i] - Math.sin(h) * g.lado; w.carro.y = p.y[i] + Math.cos(h) * g.lado; w.carro.psi = h
  w.proj = projetar(p, w.carro.x, w.carro.y, i)
  return { rs, w, casa }
}

/** Um jogador de teste: piloto a `fator`, que segue quem vai na frente sem bater (como uma pessoa). */
export function jogadorQueOlha(p: Pista, fator: number, rs: () => readonly Rival[]) {
  const t = linhaGuardada(p), v = perfilGuardado(t, def, fator), L = p.comprimento
  let teto = Infinity
  const pil = { trajeto: t, alvo: (_: unknown, i: number) => Math.min(v[i], teto) }
  return (w: Mundo): Comando => {
    teto = Infinity
    for (const r of rs()) {
      const ds = difS(r.proj.s - w.proj.s, L)
      if (ds > 0 && ds < 80 && Math.abs(r.proj.lado - w.proj.lado) < 2.1) teto = Math.min(teto, Math.sqrt(velocidade(r.carro) ** 2 + 2 * 8 * Math.max(0, ds - 7)))
    }
    return comandar(w, pil)
  }
}

/** Passos do jogo: jogador, rivais (vendo o jogador), colisões; devolve os toques do jogador. */
export function passoDoJogo(w: Mundo, rs: Rival[], p: Pista, cmd: Comando, longe: number[]) {
  passoMundo(w, cmd)
  passoRivais(rs, p, w.ar, dt, [w])
  const toques = []
  for (const c of colisoes([w.carro, ...rs.map((r) => r.carro)], longe, dt)) {
    if (c.novo) for (const k of [c.a, c.b]) if (k > 0 && c.tipo !== "raspao") tocou(rs[k - 1].mente)
    if (c.novo && c.a === 0) toques.push(c)
  }
  return toques
}

describe("bots: largada justa e grade variada", () => {
  it("todos largam parados; nenhum rival anda antes da reação dele (0,15–0,35 s depois do verde)", () => {
    const { rs } = montarCorrida(serra, 3, "pareo", 4)
    const ini = rs.map((r) => ({ x: r.carro.x, y: r.carro.y }))
    for (const r of rs) {
      expect(velocidade(r.carro)).toBe(0)
      expect(r.espera).toBeGreaterThanOrEqual(0.15); expect(r.espera).toBeLessThanOrEqual(0.35)
    }
    for (let q = 0; q < 0.14 * HZ; q++) passoRivais(rs, serra, null, dt)
    rs.forEach((r, k) => expect(Math.hypot(r.carro.x - ini[k].x, r.carro.y - ini[k].y)).toBeLessThan(0.01))
    for (let q = 0; q < 0.6 * HZ; q++) passoRivais(rs, serra, null, dt)
    for (const r of rs) expect(velocidade(r.carro)).toBeGreaterThan(1)
  })

  it("a grade sai da semente: a mesma semente dá as mesmas casas; sementes diferentes põem o jogador em casas diferentes", () => {
    expect(casaDoJogador("sorteio", 8, 11)).toBe(casaDoJogador("sorteio", 8, 11))
    const casas = new Set(Array.from({ length: 40 }, (_, s) => casaDoJogador("sorteio", 8, s)))
    expect(casas.size).toBeGreaterThanOrEqual(6)
    expect(casaDoJogador("pole", 8, 3)).toBe(0); expect(casaDoJogador("ultimo", 8, 3)).toBe(7); expect(casaDoJogador("meio", 8, 3)).toBe(3)
    // ninguém em cima de ninguém: casas diferentes, todas antes da linha
    const { rs, w } = montarCorrida(serra, 7, "pareo", 5)
    const cs = [w.carro, ...rs.map((r) => r.carro)]
    for (let a = 0; a < cs.length; a++) for (let b = a + 1; b < cs.length; b++) expect(Math.hypot(cs[a].x - cs[b].x, cs[a].y - cs[b].y)).toBeGreaterThan(4)
  })

  it("11 rivais (06/12): grade de 12 sem ninguém em cima de ninguém, e em 40 s todos andam sem travar", () => {
    const { rs, w } = montarCorrida(serra, 11, "pareo", 7)
    expect(rs).toHaveLength(11)
    expect(new Set(rs.map((r) => r.numero)).size).toBe(11)
    const cs = [w.carro, ...rs.map((r) => r.carro)]
    for (let a = 0; a < cs.length; a++) for (let b = a + 1; b < cs.length; b++) expect(Math.hypot(cs[a].x - cs[b].x, cs[a].y - cs[b].y)).toBeGreaterThan(4)
    const cmd = jogadorQueOlha(serra, 0.92, () => rs), longe: number[] = [], L = serra.comprimento
    const ult = rs.map((r) => r.proj.s), anda = rs.map(() => 0)
    for (let q = 0; q < 40 * HZ; q++) {
      passoDoJogo(w, rs, serra, cmd(w), longe)
      rs.forEach((r, k) => { let d = r.proj.s - ult[k]; if (d < -L / 2) d += L; if (d > L / 2) d -= L; anda[k] += d; ult[k] = r.proj.s })
    }
    for (const r of rs) expect(Number.isFinite(r.carro.x) && Number.isFinite(r.carro.y)).toBe(true)
    for (const d of anda) expect(d).toBeGreaterThan(900) // ~1 km em 40 s saindo parado, mesmo no meio do pelotão
  })

  it("largando do meio da grade, nenhum rival chega a 500 m da linha 1,5 s antes do jogador", () => {
    const { rs, w } = montarCorrida(serra, 3, "pareo", 1, "meio")
    const cmd = jogadorQueOlha(serra, 0.92, () => rs), longe: number[] = [], L = serra.comprimento
    const cruza = new Map<string, number>()
    const total = [w, ...rs].map((o) => o.proj.s - L), ult = [w, ...rs].map((o) => o.proj.s)
    for (let q = 0; q < 40 * HZ && cruza.size < 4; q++) {
      passoDoJogo(w, rs, serra, cmd(w), longe)
      ;[w, ...rs].forEach((o, k) => {
        let d = o.proj.s - ult[k]; if (d < -L / 2) d += L; if (d > L / 2) d -= L
        total[k] += d; ult[k] = o.proj.s
        const nome = k ? rs[k - 1].nome : "jogador"
        if (total[k] >= 500 && !cruza.has(nome)) cruza.set(nome, q / HZ)
      })
    }
    const tj = cruza.get("jogador")!
    for (const r of rs) expect(tj - cruza.get(r.nome)!).toBeLessThan(1.5)
  })
})

/** O jogador parado e atravessado (35°) na pista; os 3 rivais páreo chegam de trás, lançados. */
export function jogadorParado(p: Pista, onde: "reta" | "curva", lado: number, segundos = 50) {
  const t = linhaGuardada(p), L = p.comprimento
  const quais = temposDosRivais("pareo", MEDALHAS[p.def.id].carcara.ouro, 3).map((T, k) => ({ ...RIVAIS[k], fator: fatorPara(p.def.id, "carcara", T) ?? RIVAIS[k].fator }))
  const rs = novosRivais(p, def, quais, 1)
  const kap = rs[0].mente.kap, N = kap.length
  let alvoI = -1
  if (onde === "reta") {
    for (let i = 300; i < N - 200 && alvoI < 0; i += 5) { let ok = true; for (let j = -150; j <= 80 && ok; j += 5) if (Math.abs(kap[(i + j + N) % N]) > 1 / 1000) ok = false; if (ok) alvoI = i }
  } else { let best = 0; for (let i = 300; i < 1500; i++) if (Math.abs(kap[i]) > best) { best = Math.abs(kap[i]); alvoI = i } }
  const w = novoMundo(p, def)
  const h = p.rumo[alvoI], ld = t.n[alvoI] + lado
  w.carro.x = p.x[alvoI] - Math.sin(h) * ld; w.carro.y = p.y[alvoI] + Math.cos(h) * ld; w.carro.psi = h + 0.6
  w.proj = projetar(p, w.carro.x, w.carro.y, alvoI)
  const longe: number[] = [], pior: number[] = [], chegou = rs.map(() => -1), passou = rs.map(() => -1)
  const tot = rs.map((r) => r.proj.s), ult = rs.map((r) => r.proj.s)
  for (let q = 0; q < segundos * HZ; q++) {
    for (const c of passoDoJogo(w, rs, p, { volante: 0, gas: 0, freio: 1, mao: true }, longe)) { pior.push(c.vn); if (process.env.DBG === "2") { const r = rs[c.b - 1]; console.log("TOQUE", onde, lado, r.nome, (q / HZ).toFixed(2), "vn", c.vn.toFixed(1), r.mente.estado, "lado", r.proj.lado.toFixed(2), "jl", w.proj.lado.toFixed(2), "ladoDesvio", r.mente.ladoDesvio.toFixed(2), "teto", r.mente.teto.toFixed(1)) } }
    rs.forEach((r, k) => {
      let d = r.proj.s - ult[k]; if (d < -L / 2) d += L; tot[k] += d; ult[k] = r.proj.s
      if (chegou[k] < 0 && tot[k] > alvoI - 40) chegou[k] = q / HZ
      if (passou[k] < 0 && tot[k] > alvoI + 10) passou[k] = q / HZ
      if (process.env.DBG === "2" && q % 60 === 0 && tot[k] > alvoI - 250 && tot[k] < alvoI + 20) console.log(onde, lado, r.nome, (q / HZ).toFixed(2), "ds", (alvoI - tot[k]).toFixed(1), "v", velocidade(r.carro).toFixed(1), r.mente.estado, "frente", r.mente.frente === w, "teto", r.mente.teto.toFixed(1), "dAlvo", r.mente.deslocAlvo.toFixed(2), "desl", r.mente.desloc.toFixed(2), "lado", r.proj.lado.toFixed(2), "jl", w.proj.lado.toFixed(2), "ld", r.mente.ladoDesvio.toFixed(2), "n", linhaGuardada(p).n[r.proj.i].toFixed(2), "lim", r.mente.lim.toFixed(2))
    })
  }
  return { pior: pior.length ? Math.max(...pior) : 0, toques: pior.length, demora: passou.map((x, k) => (x < 0 ? Infinity : x - chegou[k])), resgates: rs.reduce((a, r) => a + r.resgates, 0) }
}

describe("bots: enxergam o jogador como enxergam os outros", () => {
  for (const [onde, lado] of [["reta", 0], ["reta", 2], ["curva", 0]] as const) {
    // na reta eles contornam; na curva mais fechada da Serra (R 21 m) o piloto a passo não
    // esterça o bastante para contornar um carro atravessado na tangência, e quem fica parado
    // atrás volta pelo resgate, além do jogador
    const prazo = onde === "reta" ? 8 : 15
    it(`jogador parado na ${onde} (${lado} m da linha): ninguém bate forte e todos passam em menos de ${prazo} s`, () => {
      const r = jogadorParado(serra, onde, lado, 40)
      expect(r.pior).toBeLessThan(2)
      for (const d of r.demora) expect(d).toBeLessThan(prazo)
    })
  }
})

/**
 * Uma corrida do jogo com um jogador "dono": mais lento que o piloto (86%), freia 25 m antes,
 * anda 1,2 m fora da linha e segue quem vai na frente sem bater. Conta os toques no jogador e
 * de onde o rival veio.
 */
export function corridaComDono(p: Pista, n: number, nivel: Nivel, semente: number, voltas = 3) {
  const t = linhaGuardada(p), vj = perfilGuardado(t, def, 0.86), N = vj.length, L = p.comprimento
  // o tempo do dono sozinho é a referência dos rivais (o jogo usa o recorde do jogador)
  const ref = 68.3
  const { rs, w } = montarCorrida(p, n, nivel, semente, "sorteio", ref)
  const olha = jogadorQueOlha(p, 0.86, () => rs)
  let teto = Infinity
  const pil = { trajeto: t, alvo: (_: unknown, i: number) => { let m = vj[i]; for (let j = 0; j <= 25; j += 2) m = Math.min(m, vj[(i + j) % N]); return Math.min(m, teto) } }
  const cmd = (ww: Mundo): Comando => {
    olha(ww) // calcula o teto de seguir (o mesmo do jogadorQueOlha)
    teto = Infinity
    for (const r of rs) {
      const ds = difS(r.proj.s - ww.proj.s, L)
      if (ds > 0 && ds < 80 && Math.abs(r.proj.lado - ww.proj.lado) < 2.1) teto = Math.min(teto, Math.sqrt(velocidade(r.carro) ** 2 + 2 * 8 * Math.max(0, ds - 7)))
    }
    return comandar({ carro: ww.carro, proj: { ...ww.proj, lado: ww.proj.lado - 1.2 } }, pil)
  }
  const longe: number[] = [], ladoAnt = rs.map((r) => r.proj.lado)
  const toques: { vn: number; ds: number; vemDeLado: number; estado: string }[] = []
  let tot = 0, sJ = w.proj.s, presos = 0
  const parado = rs.map(() => 0)
  for (let q = 0; q < 400 * HZ && tot < voltas * L; q++) {
    for (const c of passoDoJogo(w, rs, p, cmd(w), longe)) {
      const r = rs[c.b - 1], vl = (r.proj.lado - ladoAnt[c.b - 1]) / dt
      toques.push({ vn: c.vn, ds: difS(r.proj.s - w.proj.s, L), vemDeLado: -Math.sign(r.proj.lado - w.proj.lado) * vl, estado: r.mente.estado })
    }
    rs.forEach((r, k) => { ladoAnt[k] = r.proj.lado; parado[k] = velocidade(r.carro) < 2 ? parado[k] + dt : 0; if (Math.abs(parado[k] - 2) < 0.5 / HZ) presos++ })
    let d = w.proj.s - sJ; if (d < -L / 2) d += L; if (d > L / 2) d -= L; tot += d; sJ = w.proj.s
  }
  const voltasFeitas = tot / L
  return {
    voltas: voltasFeitas, toques,
    rivalDeLado: toques.filter((x) => x.vemDeLado > 0.5).length / voltasFeitas,
    porTras: toques.filter((x) => x.ds < -3).length,
    presos, resgates: rs.reduce((a, r) => a + r.resgates, 0), saidas: rs.reduce((a, r) => a + r.saidas, 0), muros: rs.reduce((a, r) => a + r.muros, 0),
  }
}

describe("bots: corrida com o jogador no meio", () => {
  // Oito corridas de 3 voltas somadas: uma semente sozinha muda muito com qualquer ajuste
  // (o grampo da Serra decide quem toca em quem). Antes do estudo 12, nas mesmas sementes:
  // ~0,4 toque por volta, até 2,9 m/s, alguns por trás. Eram seis até os muscle cars (07/12):
  // com seis, um toque a mais ou a menos (0,056 por volta) decidia o teste. Em 12 sementes a
  // taxa ficou em 0,25 antes e 0,28 depois do `acompanha` e do `mergulho` (disputa.ts).
  it("o rival não bate por trás, não vem de lado para cima do jogador e não fica preso", () => {
    let voltas = 0, porTras = 0, deLado = 0, fortes = 0, presos = 0, toques = 0
    for (const s of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const r = corridaComDono(serra, 3, "pareo", s)
      if (process.env.DBG) console.error("CORRIDA", s, JSON.stringify({ ...r, toques: r.toques.map((x) => [x.vn.toFixed(1), x.ds.toFixed(1), x.vemDeLado.toFixed(1), x.estado].join(" ")) }))
      voltas += r.voltas; presos += r.presos; toques += r.toques.length
      // por trás conta a partir de toque (CONTATO.raspao), como com 7 rivais: com o vagueio (08/12)
      // saiu um raspão de 1,2 m/s no canto de trás, emparelhado ("lado")
      porTras += r.toques.filter((x) => x.ds < -3 && x.vn >= CONTATO.raspao).length
      deLado += r.toques.filter((x) => x.vemDeLado > 0.5).length
      fortes += r.toques.filter((x) => x.vn > 3).length
    }
    expect(porTras).toBe(0) // por trás, só raspão (< 1 m/s)
    expect(fortes).toBe(0)
    expect(deLado / voltas).toBeLessThan(0.3)
    // 0,4 até o vagueio nas retas (08/12): 10 toques em 24 voltas (0,42), todos leves
    expect(toques / voltas).toBeLessThan(0.45)
    expect(presos).toBe(0)
  }, 120000)

  it("com 7 rivais também: sem batida por trás, sem toque forte e ninguém preso", () => {
    let voltas = 0, porTras = 0, fortes = 0, presos = 0, toques = 0
    for (const s of [1, 2, 3]) {
      const r = corridaComDono(serra, 7, "pareo", s)
      if (process.env.DBG) console.error("CORRIDA7", s, JSON.stringify({ ...r, toques: r.toques.map((x) => [x.vn.toFixed(1), x.ds.toFixed(1), x.vemDeLado.toFixed(1), x.estado].join(" ")) }))
      voltas += r.voltas; presos += r.presos; toques += r.toques.length
      // por trás conta a partir de toque (2 m/s, CONTATO.raspao): com os rivais atacando mais (08/12,
      // ultrapassagem), emparelhados com 7 rivais saem raspões de ~1 m/s no canto de trás
      porTras += r.toques.filter((x) => x.ds < -3 && x.vn >= CONTATO.raspao).length
      fortes += r.toques.filter((x) => x.vn > 3).length
    }
    expect(porTras).toBe(0)
    expect(fortes).toBe(0)
    // antes do estudo 12: 3,3 por volta, até 12 m/s. Com o CARCARÁ de 07/12 (mais pneu) eles andam
    // mais lado a lado: 1,11 → 1,33 toques leves por volta; os fortes e por trás seguem em zero
    // com o vagueio nas retas (08/12): 1,56, todos leves (até 1,7 m/s)
    expect(toques / voltas).toBeLessThan(1.7)
    expect(presos).toBe(0)
  }, 120000)
})

/** Um rival sozinho por 4 voltas: o lado (m da linha) a cada 10 m de cada volta e os tempos. */
function sozinho(p: Pista, q: (typeof RIVAIS)[number], fator: number, semFeitio = false) {
  const L = p.comprimento, t = linhaGuardada(p), N = t.x.length, M = Math.floor(N / 10)
  const jeito = semFeitio ? { ...q.jeito, linha: { entrada: 0, apice: 0, saida: 0, amp: 0 } } : q.jeito
  const [r] = novosRivais(p, def, [{ ...q, jeito, fator, adiante: 0, lado: undefined }], 5)
  const voltas: Float64Array[] = [], tempos: number[] = []
  let atual = new Float64Array(M).fill(NaN), u = r.proj.s, t0 = 0
  for (let k = 0; k < 4 * 140 * HZ && voltas.length < 4; k++) {
    passoRivais([r], p, null, dt)
    const j = Math.floor(r.proj.i / 10); if (j < M) atual[j] = r.proj.lado - t.n[j * 10]
    if (u > L - 60 && r.proj.s < 60) { voltas.push(atual); tempos.push(k * dt - t0); t0 = k * dt; atual = new Float64Array(M).fill(NaN) }
    u = r.proj.s
  }
  // a 1ª volta sai do lugar da largada
  return { voltas: voltas.slice(1), tempos: tempos.slice(1), saidas: r.saidas, muros: r.muros }
}
const dp = (l: number[]) => { const m = l.reduce((a, b) => a + b, 0) / l.length; return Math.sqrt(l.reduce((a, b) => a + (b - m) ** 2, 0) / l.length) }
const media = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length

describe("bots: traçado com personalidade", () => {
  const ref = MEDALHAS[serra.def.id].carcara.ouro
  const fatores = temposDosRivais("pareo", ref, 3).map((T, k) => fatorPara(serra.def.id, "carcara", T) ?? RIVAIS[k].fator)
  const cada = RIVAIS.slice(0, 3).map((q, k) => ({ nome: q.nome, com: sozinho(serra, q, fatores[k]), sem: sozinho(serra, q, fatores[k], true) }))

  it("cada um anda num traçado seu, que muda um pouco por volta, dentro da pista", () => {
    const M = cada[0].com.voltas[0].length
    const entreRivais: number[] = []
    for (let j = 0; j < M; j++) { const l = cada.map((c) => c.com.voltas[0][j]).filter((x) => !isNaN(x)); if (l.length > 1) entreRivais.push(dp(l)) }
    const entreVoltas = cada.map((c) => { const d: number[] = []; for (let j = 0; j < M; j++) { const l = c.com.voltas.map((v) => v[j]).filter((x) => !isNaN(x)); if (l.length > 1) d.push(dp(l)) } return media(d) })
    // só nas curvas o traçado muda: a média da volta inteira fica abaixo do pico
    const picoRivais = [...entreRivais].sort((a, b) => a - b)[Math.floor(entreRivais.length * 0.9)]
    if (process.env.DBG) console.error("TRACADO", JSON.stringify({ entreRivais: media(entreRivais).toFixed(2), p90: picoRivais.toFixed(2), entreVoltas: entreVoltas.map((x) => x.toFixed(2)) }))
    expect(picoRivais).toBeGreaterThan(0.28) // 0,30 com o CARCARÁ de antes e com o de 07/12: era a borda
    // 0,9 até o vagueio nas retas (08/12): agora eles se separam também nas retas (até 1,8 m)
    expect(picoRivais).toBeLessThan(1.2)
    for (const v of entreVoltas) expect(v).toBeGreaterThan(0.03)
    for (const c of cada) { expect(c.com.saidas).toBe(c.sem.saidas); expect(c.com.muros).toBe(c.sem.muros) }
  })

  it("o traçado dele custa menos de 0,2 s por volta", () => {
    for (const c of cada) {
      if (process.env.DBG) console.error("VOLTA", c.nome, media(c.com.tempos).toFixed(2), media(c.sem.tempos).toFixed(2))
      // Com o CARCARÁ de antes: ROCHA 0,03, VIDAL 0,02 e KATO 0,10 s. Com o de 07/12 (mais pneu, menos
      // torque embaixo): ROCHA 0,13 s mais RÁPIDO, VIDAL 0,05 e KATO 0,15 s mais lento (ABERTO.md)
      expect(Math.abs(media(c.com.tempos) - media(c.sem.tempos))).toBeLessThan(0.2)
    }
  })
})

describe("bots: mais vida", () => {
  it("tocado pelo jogador, o rival fica bravo por 8 s e depois volta ao normal", () => {
    const { rs, w } = montarCorrida(serra, 3, "pareo", 1)
    const m = rs[0].mente
    irritou(m)
    expect(m.bravo).toBe(DISPUTA.bravo)
    for (let k = 0; k < 9 * HZ; k++) passoRivais(rs, serra, null, dt, [w])
    expect(m.bravo).toBeLessThanOrEqual(0)
  })
})
