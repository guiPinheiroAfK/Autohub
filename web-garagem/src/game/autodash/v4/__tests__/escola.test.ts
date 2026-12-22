// Pacote 3, frente 4: a escola de pilotagem. Um piloto-robô na linha guardada passa as lições;
// um que não freia nunca passa a da freada.
import { describe, expect, it } from "vitest"
import { HZ, velocidade } from "../carro"
import { CARROS } from "../carros"
import { faltaDe } from "../drift"
import { AULAS, ESCOLA, JEITO_TREINO, type Escola, aulaAtual, fimDaAula, notaDaAula, novaEscola, passoEscola, posicionarAula, segurarTreino } from "../escola"
import { difS, vacuoAtras } from "../disputa"
import { linhaGuardada, perfilGuardado } from "../linha"
import { novoMundo, passoMundo } from "../mundo"
import { comandar } from "../piloto"
import { PISTA_TESTE, montarPista } from "../pista"
import { RIVAIS, novosRivais, passoRivais } from "../rivais"

const carro = CARROS.find((c) => c.id === "carcara") ?? CARROS[0]
const p = montarPista(PISTA_TESTE)

/**
 * Roda a lição de agora até ela acabar; `semFreio` tira o freio do robô. Na do vácuo, põe o rival
 * de treino como o jogo (jogo.ts porNaAula) e o robô cola atrás dele na linha; perto, vai para
 * uma linha 3,5 m ao lado dele (para o lado com mais pista) e passa (`passar: false`: fica atrás).
 */
function tentar(e: Escola, ritmo = 0.97, semFreio = false, passar = true) {
  const w = novoMundo(p, carro.def)
  posicionarAula(w, e)
  const t = linhaGuardada(p), v = perfilGuardado(t, carro.def, ritmo), pil = { trajeto: t, alvo: (_: unknown, i: number) => v[i] }
  const a = aulaAtual(e), tr = a.treino
  const rs = tr ? novosRivais(p, carro.def, [{ ...RIVAIS[1], def: carro.def, idCarro: carro.id, adiante: w.proj.s + tr.adiante, fator: tr.fator, jeito: JEITO_TREINO }], 1) : []
  for (const r of rs) { r.carro.vx = velocidade(w.carro); segurarTreino(r, a) }
  let pilLado: typeof pil | null = null
  for (let q = 0; q < 200 * HZ && e.fase === "tentando"; q++) {
    const ds = rs.length ? difS(rs[0].proj.s - w.proj.s, p.comprimento) : Infinity
    if (passar && ds < 9 && !pilLado) {
      const l = rs[0].proj.lado, alvo = l > 0 ? l - 3.5 : l + 3.5
      pilLado = { trajeto: { ...t, n: t.n.map(() => alvo) }, alvo: pil.alvo }
    }
    const cmd = comandar(w, pilLado ?? pil)
    if (semFreio) { cmd.freio = 0; cmd.gas = 1 }
    // atrás e sem passar: não bate nele
    if (!passar && ds < 10) { cmd.gas = 0; cmd.freio = ds < 7 ? 1 : 0.3 }
    w.carro.vacuo = rs.length ? vacuoAtras(w, rs, p.comprimento) : 0
    const muros = w.toquesMuro, cortes = w.cortes
    passoMundo(w, cmd)
    if (rs.length) passoRivais(rs, p, w.ar, 1 / HZ, [w])
    e.treino = rs.length ? { ds: difS(rs[0].proj.s - w.proj.s, p.comprimento), bateu: Math.hypot(rs[0].carro.x - w.carro.x, rs[0].carro.y - w.carro.y) < 1.6 } : null
    passoEscola(e, w, cmd, faltaDe(w, muros), w.cortes > cortes, 1 / HZ)
  }
  return e
}

describe("escola de pilotagem", () => {
  it("as curvas das lições existem no Autódromo de Teste e cada lição tem um fim", () => {
    for (const a of AULAS) {
      if (a.curva) expect(p.curvas.some((c) => c.nome === a.curva)).toBe(true)
      // o vácuo acaba antes da freada; as outras depois da curva
      expect(fimDaAula(p, a)).toBeGreaterThan(a.id === "vacuo" ? 200 : a.antes)
    }
  })

  it.each(AULAS.map((a, k) => [a.titulo, k] as const))("%s: o robô na linha passa", (_, k) => {
    const e = novaEscola(carro.id, 0, {}); e.aula = k
    tentar(e)
    expect(e.motivo).toBeNull()
    expect(e.fase).toBe("acertou")
    expect(e.estrelas).toBeGreaterThanOrEqual(1)
  }, 120_000)

  it("o vácuo: atrás do rival sem passar não vale", () => {
    const e = novaEscola(carro.id, 0, {}); e.aula = AULAS.findIndex((a) => a.id === "vacuo")
    tentar(e, 0.97, false, false)
    expect(e.fase).toBe("errou")
    expect(e.motivo).toMatch(/Não passou/)
  }, 60_000)

  it("sem frear, a freada não passa: chega rápido demais", () => {
    const e = novaEscola(carro.id, 0, {})
    tentar(e, 0.97, true)
    expect(e.fase).toBe("errou")
    expect(e.motivo).toMatch(/rápido|Saiu|muro/)
  }, 60_000)

  it("a nota: estrelas pelas faixas, e virar freando forte tira uma", () => {
    const m = { entrada: 70, virouFreando: false, apice: 1, gasT: 0.9, saidaT: 1, minChicane: 120, cortes: 0, tempo: 50, linha: 0, vacuoT: 3.2, passou: true }
    expect(notaDaAula(AULAS[0], m)).toEqual({ estrelas: 3 })
    expect(notaDaAula(AULAS[0], { ...m, virouFreando: true })).toEqual({ estrelas: 2 })
    expect(notaDaAula(AULAS[0], { ...m, entrada: ESCOLA.entradaMax + 1 })).toHaveProperty("motivo")
    expect(notaDaAula(AULAS[1], { ...m, apice: ESCOLA.apiceMax + 1 })).toHaveProperty("motivo")
    expect(notaDaAula(AULAS[3], { ...m, cortes: 1 })).toEqual({ motivo: "Cortou a chicane" })
    const aula = (id: string) => AULAS.find((a) => a.id === id)!
    expect(notaDaAula(aula("vacuo"), m)).toEqual({ estrelas: 3 })
    expect(notaDaAula(aula("vacuo"), { ...m, vacuoT: 0.2 })).toHaveProperty("motivo")
    expect(notaDaAula(aula("vacuo"), { ...m, passou: false })).toHaveProperty("motivo")
    expect(notaDaAula(aula("volta"), m, { ouro: 55, prata: 60, bronze: 65 })).toEqual({ estrelas: 3 })
  })

  it("passou: segue para a próxima depois da pausa; no fim, acabou", () => {
    const e = novaEscola(carro.id, 0, {}); e.aula = AULAS.length - 1; e.fase = "acertou"; e.desde = 0
    const w = novoMundo(p, carro.def); w.t = ESCOLA.pausa + 0.1
    passoEscola(e, w, { volante: 0, gas: 0, freio: 0, mao: false }, { fora: false, muro: false }, false, 1 / HZ)
    expect(e.fase).toBe("fim")
    expect(aulaAtual(e).id).toBe("volta")
  })
})
