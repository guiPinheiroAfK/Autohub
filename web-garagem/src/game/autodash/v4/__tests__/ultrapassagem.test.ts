// Rivais que ultrapassam (dono, 08/12): "depois que eu passo os NPCs uma vez, eles não têm mais
// chance… se eu estiver lento mas não bater neles nem parar, não fazem nada". Um jogador-robô
// lento (que nunca abre espaço: o pior caso) larga 35 m à frente de um rival páreo, os dois já
// andando. Antes do vácuo e do ataque que continua na saída, a 80% o rival passou em 2 de 4.
import { describe, expect, it } from "vitest"
import { HZ, VACUO, novoCarro, passoCarro, velocidade } from "../carro"
import { CARROS } from "../carros"
import { VACUO_ZONA, tocou, vacuoAtras } from "../disputa"
import { linhaGuardada, perfilGuardado } from "../linha"
import { MEDALHAS } from "../medalhas"
import { novoMundo, passoMundo } from "../mundo"
import { comandar } from "../piloto"
import { PISTA_PLANALTO, PISTA_SERRA, type Pista, montarPista } from "../pista"
import { fatorPara, temposDosRivais } from "../ritmo"
import { RIVAIS, colisoes, novosRivais, passoRivais } from "../rivais"
import { VENTO_PADRAO } from "../vento"

const def = CARROS[0].def

function perseguicao(p: Pista, ritmoJog: number, semente: number, segundos = 200, amarela = false) {
  const pid = p.def.id, ref = MEDALHAS[pid].carcara.ouro
  const quais = temposDosRivais("pareo", ref, 1).map((T, k) => ({ ...RIVAIS[k], fator: fatorPara(pid, "carcara", T)!, adiante: -75, lado: 2 }))
  const rs = novosRivais(p, def, quais, semente)
  const w = novoMundo(p, def); w.vento = VENTO_PADRAO
  w.carro.vx = rs[0].carro.vx // os dois já andando
  const t = linhaGuardada(p), vj = perfilGuardado(t, def, ritmoJog)
  const pj = { trajeto: t, alvo: (_: unknown, i: number) => vj[i] }
  const L = p.comprimento, longe: number[] = [], tipos = { raspao: 0, toque: 0, batida: 0 }
  let jt = 0, ultJ = w.proj.s, rt = -35, ultR = rs[0].proj.s, passou = -1, vacuoJog = 0
  for (let q = 0; q < segundos * HZ && passou < 0; q++) {
    w.carro.vacuo = vacuoAtras(w, rs, L)
    vacuoJog = Math.max(vacuoJog, w.carro.vacuo)
    passoMundo(w, comandar(w, pj))
    rs[0].mente.amarela = amarela
    passoRivais(rs, p, w.ar, 1 / HZ, [w])
    for (const c of colisoes([w.carro, ...rs.map((r) => r.carro)], longe, 1 / HZ)) {
      if (!c.novo) continue
      if (c.tipo !== "raspao") tocou(rs[0].mente)
      tipos[c.tipo]++
    }
    let d = w.proj.s - ultJ; if (d < -L / 2) d += L; if (d > L / 2) d -= L; jt += d; ultJ = w.proj.s
    let e = rs[0].proj.s - ultR; if (e < -L / 2) e += L; if (e > L / 2) e -= L; rt += e; ultR = rs[0].proj.s
    if (rt > jt + 6) passou = q / HZ
  }
  return { passou, tipos, vacuoJog }
}

describe("ultrapassagem: o rival passa quem anda devagar", () => {
  it.each([
    ["Planalto", PISTA_PLANALTO, 1], ["Planalto", PISTA_PLANALTO, 2], ["Serra", PISTA_SERRA, 1], ["Serra", PISTA_SERRA, 2],
  ] as const)("%s (semente %i): com o jogador a 80%%, o rival passa em até 200 s, sem batida", (_, pista, semente) => {
    const r = perseguicao(montarPista(pista), 0.8, semente)
    expect(r.passou).toBeGreaterThan(0)
    expect(r.tipos.batida).toBe(0)
  }, 60_000)
})

describe("bandeira amarela (pacote 3, 20/12)", () => {
  it("na zona da amarela o rival não ataca: o mesmo jogador lento, que ele passava, segue na frente", () => {
    const p = montarPista(PISTA_PLANALTO)
    expect(perseguicao(p, 0.8, 1, 120, false).passou).toBeGreaterThan(0) // sem a amarela, passa antes disso
    expect(perseguicao(p, 0.8, 1, 120, true).passou).toBe(-1)
  }, 60_000)
})

describe("vácuo", () => {
  const p = montarPista(PISTA_PLANALTO)
  const em = (s: number, lado: number, v = 40) => {
    const c = novoCarro(def); c.vx = v
    return { carro: c, proj: { i: Math.round(s), s, lado, rumo: 0 } }
  }

  it("cheio colado atrás na mesma faixa; some longe, de lado, devagar ou com o outro atrás", () => {
    const L = p.comprimento, eu = em(100, 0)
    expect(vacuoAtras(eu, [em(100 + VACUO_ZONA.cheio, 0.5)], L)).toBe(1)
    expect(vacuoAtras(eu, [em(100 + 30, 0)], L)).toBeGreaterThan(0)
    expect(vacuoAtras(eu, [em(100 + 30, 0)], L)).toBeLessThan(1)
    expect(vacuoAtras(eu, [em(100 + VACUO_ZONA.alcance + 1, 0)], L)).toBe(0)
    expect(vacuoAtras(eu, [em(110, VACUO_ZONA.ladoMax)], L)).toBe(0)
    expect(vacuoAtras(eu, [em(90, 0)], L)).toBe(0)
    expect(vacuoAtras(eu, [em(110, 0, 5)], L)).toBe(0)
    expect(vacuoAtras(em(100, 0, 5), [em(110, 0)], L)).toBe(0)
  })

  it("no vácuo o carro chega mais rápido no fim da reta; sem ele, a física é a de sempre", () => {
    const reta = (vac: number) => {
      const c = novoCarro(def); c.vx = 40; c.vacuo = vac
      const sup = { mu: 1, rolamento: 0.015 } as Parameters<typeof passoCarro>[2]
      for (let k = 0; k < 8 * HZ; k++) passoCarro(c, { volante: 0, gas: 1, freio: 0, mao: false }, sup)
      return velocidade(c)
    }
    const sem = reta(0), com = reta(1)
    expect(com).toBeGreaterThan(sem + 1)
    expect(com).toBeLessThan(sem * 1.15)
    expect(VACUO.arrasto).toBeLessThan(0.5)
  })

  it("a física de quem não tem vácuo (campo ausente) é igual à de vácuo zero", () => {
    const a = novoCarro(def), b = novoCarro(def); a.vx = b.vx = 30; b.vacuo = 0
    const sup = { mu: 1, rolamento: 0.015 } as Parameters<typeof passoCarro>[2]
    for (let k = 0; k < HZ; k++) { passoCarro(a, { volante: 0.2, gas: 1, freio: 0, mao: false }, sup); passoCarro(b, { volante: 0.2, gas: 1, freio: 0, mao: false }, sup) }
    expect(b.vx).toBe(a.vx); expect(b.vy).toBe(a.vy)
  })
})
