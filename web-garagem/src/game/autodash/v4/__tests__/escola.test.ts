// Pacote 3, frente 4: a escola de pilotagem. Um piloto-robô na linha guardada passa as lições;
// um que não freia nunca passa a da freada.
import { describe, expect, it } from "vitest"
import { HZ } from "../carro"
import { CARROS } from "../carros"
import { faltaDe } from "../drift"
import { AULAS, ESCOLA, type Escola, aulaAtual, fimDaAula, notaDaAula, novaEscola, passoEscola, posicionarAula } from "../escola"
import { linhaGuardada, perfilGuardado } from "../linha"
import { novoMundo, passoMundo } from "../mundo"
import { comandar } from "../piloto"
import { PISTA_TESTE, montarPista } from "../pista"

const carro = CARROS.find((c) => c.id === "carcara") ?? CARROS[0]
const p = montarPista(PISTA_TESTE)

/** Roda a lição de agora até ela acabar; `semFreio` tira o freio do robô. */
function tentar(e: Escola, ritmo = 0.97, semFreio = false) {
  const w = novoMundo(p, carro.def)
  posicionarAula(w, e)
  const t = linhaGuardada(p), v = perfilGuardado(t, carro.def, ritmo), pil = { trajeto: t, alvo: (_: unknown, i: number) => v[i] }
  for (let q = 0; q < 200 * HZ && e.fase === "tentando"; q++) {
    const cmd = comandar(w, pil)
    if (semFreio) { cmd.freio = 0; cmd.gas = 1 }
    const muros = w.toquesMuro, cortes = w.cortes
    passoMundo(w, cmd)
    passoEscola(e, w, cmd, faltaDe(w, muros), w.cortes > cortes, 1 / HZ)
  }
  return e
}

describe("escola de pilotagem", () => {
  it("as curvas das lições existem no Autódromo de Teste e cada lição tem um fim", () => {
    for (const a of AULAS) {
      if (a.curva) expect(p.curvas.some((c) => c.nome === a.curva)).toBe(true)
      expect(fimDaAula(p, a)).toBeGreaterThan(a.antes)
    }
  })

  it.each(AULAS.map((a, k) => [a.titulo, k] as const))("%s: o robô na linha passa", (_, k) => {
    const e = novaEscola(carro.id, 0, {}); e.aula = k
    tentar(e)
    expect(e.motivo).toBeNull()
    expect(e.fase).toBe("acertou")
    expect(e.estrelas).toBeGreaterThanOrEqual(1)
  }, 120_000)

  it("sem frear, a freada não passa: chega rápido demais", () => {
    const e = novaEscola(carro.id, 0, {})
    tentar(e, 0.97, true)
    expect(e.fase).toBe("errou")
    expect(e.motivo).toMatch(/rápido|Saiu|muro/)
  }, 60_000)

  it("a nota: estrelas pelas faixas, e virar freando forte tira uma", () => {
    const m = { entrada: 70, virouFreando: false, apice: 1, gasT: 0.9, saidaT: 1, minChicane: 120, cortes: 0, tempo: 50, linha: 0 }
    expect(notaDaAula(AULAS[0], m)).toEqual({ estrelas: 3 })
    expect(notaDaAula(AULAS[0], { ...m, virouFreando: true })).toEqual({ estrelas: 2 })
    expect(notaDaAula(AULAS[0], { ...m, entrada: ESCOLA.entradaMax + 1 })).toHaveProperty("motivo")
    expect(notaDaAula(AULAS[1], { ...m, apice: ESCOLA.apiceMax + 1 })).toHaveProperty("motivo")
    expect(notaDaAula(AULAS[3], { ...m, cortes: 1 })).toEqual({ motivo: "Cortou a chicane" })
    expect(notaDaAula(AULAS[4], m, { ouro: 55, prata: 60, bronze: 65 })).toEqual({ estrelas: 3 })
  })

  it("passou: segue para a próxima depois da pausa; no fim, acabou", () => {
    const e = novaEscola(carro.id, 0, {}); e.aula = AULAS.length - 1; e.fase = "acertou"; e.desde = 0
    const w = novoMundo(p, carro.def); w.t = ESCOLA.pausa + 0.1
    passoEscola(e, w, { volante: 0, gas: 0, freio: 0, mao: false }, { fora: false, muro: false }, false, 1 / HZ)
    expect(e.fase).toBe("fim")
    expect(aulaAtual(e).id).toBe("volta")
  })
})
