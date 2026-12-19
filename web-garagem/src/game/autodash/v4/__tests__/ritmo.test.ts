// Ritmo (ritmo.ts): a tabela fator → tempo confere com o piloto, cai sempre de 60% a 100%,
// e o rival pedido a um tempo faz esse tempo sozinho, com vento.
import { describe, expect, it } from "vitest"
import { CARROS } from "../carros"
import { linhaGuardada, perfil } from "../linha"
import { MEDALHAS } from "../medalhas"
import { novoMundo } from "../mundo"
import { PISTA_INTERNACIONAL, PISTA_LITORAL, PISTA_PLANALTO, PISTA_PORTO, PISTA_SERRA, PISTA_SERTAO, PISTA_TESTE, montarPista } from "../pista"
import { FATORES, RITMO, fatorPara, tempoDoPiloto, temposDosRivais } from "../ritmo"
import { novosRivais } from "../rivais"

const PISTAS_ = [PISTA_SERRA, PISTA_TESTE, PISTA_PORTO, PISTA_PLANALTO, PISTA_LITORAL, PISTA_INTERNACIONAL, PISTA_SERTAO]
const casos = PISTAS_.flatMap((pd) => CARROS.map((c) => [pd.id, c.id, pd, c.def] as const))

describe.each(casos)("ritmo %s · %s", (pid, cid, pd, def) => {
  const p = montarPista(pd)
  const medidos = FATORES.map((f) => tempoDoPiloto(p, def, f))
  if (process.env.TABELA_RITMO) console.log(`RITMO ${pid} ${cid}: [${medidos.map((t) => t.toFixed(2)).join(", ")}],`)

  it("toda volta vale e o tempo cai sempre de 60% a 100%", () => {
    for (const t of medidos) expect(Number.isFinite(t)).toBe(true)
    for (let k = 1; k < medidos.length; k++) expect(medidos[k]).toBeLessThan(medidos[k - 1])
  })

  it("a tabela guardada é a do piloto (±0,05 s)", () => {
    const r = RITMO[pid]?.[cid]
    expect(r).toBeDefined()
    medidos.forEach((t, k) => expect(Math.abs(r![k] - t)).toBeLessThan(0.05))
  })
})

describe("rival pedido em tempo", () => {
  // de bronze ao tempo a 100%, nas duas pistas, com o CARCARÁ e o ZÊNITE
  const pedidos = PISTAS_.flatMap((pd) => ["carcara", "zenite"].flatMap((cid) => {
    const m = MEDALHAS[pd.id][cid], r = RITMO[pd.id][cid], topo = r[r.length - 1]
    return [m.bronze, (m.bronze + topo) / 2, topo + 0.1].map((T) => [pd.id, cid, T, pd] as const)
  }))
  it.each(pedidos)("%s · %s a %s s faz o tempo ±0,3 s", (pid, cid, T, pd) => {
    const def = CARROS.find((c) => c.id === cid)!.def, p = montarPista(pd)
    const f = fatorPara(pid, cid, T)!
    expect(Math.abs(tempoDoPiloto(p, def, f) - T)).toBeLessThan(0.3)
  })

  it("páreo contra o dono na Serra: o grupo fica a ±1 s do melhor dele (64,79 s, CARCARÁ, 05/12)", () => {
    const dono = 64.79, def = CARROS[0].def, p = montarPista(PISTA_SERRA)
    for (const T of temposDosRivais("pareo", dono)) {
      const t = tempoDoPiloto(p, def, fatorPara(PISTA_SERRA.id, "carcara", T)!)
      expect(Math.abs(t - dono)).toBeLessThan(1)
    }
  })

  it("sem rubber band: o alvo do rival não muda quando o jogador anda", () => {
    const p = montarPista(PISTA_SERRA), def = CARROS[0].def
    const [r] = novosRivais(p, def)
    const perto = novoMundo(p, def), longe = novoMundo(p, def)
    longe.carro.x += 300; longe.proj = { ...longe.proj, i: (longe.proj.i + 300) % p.n }
    for (const i of [0, 500, 1500]) expect(r.piloto.alvo(perto, i)).toBe(r.piloto.alvo(longe, i))
    expect(r.piloto.alvo(perto, 500)).toBe(perfil(linhaGuardada(p), def, { fator: r.fator })[500])
  })
})
