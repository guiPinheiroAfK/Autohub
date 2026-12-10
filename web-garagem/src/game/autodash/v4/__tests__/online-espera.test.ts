// A espera da sala ao vivo (dono, 08/12): o dono escolhe o carro, os bots e a classificação;
// cada um escolhe acerto e estética e marca pronto; a grade sai pela classificação.
import { describe, expect, it } from "vitest"
import { CARROS, CARRO_PADRAO } from "../carros"
import { FISICA, defDe } from "../salvos"
import { CFG_PADRAO } from "../online/protocolo"
import { SALA, SalaConvidado, SalaHost, gradeDaClassif, ordemDaSala } from "../online/sala"
import { RelogioVirtual, parFalso } from "../online/transporte"
import { PISTA_TESTE, montarPista, projetar } from "../pista"
import { CorridaOnline } from "../online/corrida"
import { novoCarro } from "../carro"
import { novoMundo } from "../mundo"
import { VISUAL_PADRAO } from "../visual"

const CFG = { pista: PISTA_TESTE.id, voltas: 2, fisica: FISICA }
const C = CARRO_PADRAO, OUTRO = CARROS.find((c) => c.id !== C.id)!
const eu = (nome: string) => ({ nome, idFisica: defDe(C, C.acertos[0]).id, carro: C.id, pintura: 0, visual: VISUAL_PADRAO })

function montar(n: number) {
  const rel = new RelogioVirtual(), rede = { atrasoMs: 30, jitterMs: 0, perda: 0 }
  const host = new SalaHost(rel, eu("DONO"), CFG)
  const convidados = Array.from({ length: n }, (_, k) => { const [a, b] = parFalso(rel, rede); host.adicionar(a); return new SalaConvidado(rel, b, eu(`G${k}`), CFG) })
  const esperar = (ms: number) => rel.avancar(rel.t + ms)
  esperar(1000)
  return { rel, host, convidados, esperar }
}

describe("espera da sala", () => {
  it("quem entra chega sem pronto; acerto, pintura e pronto chegam ao dono e aos outros", () => {
    const { host, convidados: [a, b], esperar } = montar(2)
    expect(host.todosProntos).toBe(false)
    expect(a.cfg).toEqual({ ...CFG_PADRAO, carro: C.id })
    const acerto = C.acertos[C.acertos.length - 1], visual = { ...VISUAL_PADRAO, pintura: 5 }
    a.perfil({ idFisica: defDe(C, acerto).id, carro: C.id, visual, pronto: true })
    b.perfil({ idFisica: defDe(C, C.acertos[0]).id, carro: C.id, visual: VISUAL_PADRAO, pronto: true })
    esperar(500)
    expect(host.todosProntos).toBe(true)
    const visto = b.jogadores.find((j) => j.id === a.eu)!
    expect(visto.idFisica).toBe(defDe(C, acerto).id)
    expect(visto.visual.pintura).toBe(5)
    expect(visto.pronto).toBe(true)
  })

  it("o dono troca o carro: todos tiram o pronto e escolhem de novo; os bots mudam de carro", () => {
    const { host, convidados: [a], esperar } = montar(1)
    a.perfil({ idFisica: defDe(C, C.acertos[0]).id, carro: C.id, visual: VISUAL_PADRAO, pronto: true })
    esperar(300)
    host.ajustar({ bots: 2 })
    host.ajustar({ carro: OUTRO.id })
    esperar(300)
    expect(host.todosProntos).toBe(false)
    expect(a.cfg.carro).toBe(OUTRO.id)
    expect(a.jogadores.filter((j) => j.bot).map((j) => j.carro)).toEqual([OUTRO.id, OUTRO.id])
  })

  it("voltas livres (0) e o reviver chegam ao convidado (dono, 10/12)", () => {
    const { host, convidados: [a], esperar } = montar(1)
    host.ajustar({ reviver: false }, 0)
    esperar(300)
    expect(a.voltas).toBe(0)
    expect(a.cfg.reviver).toBe(false)
    host.ajustar({}, 12)
    esperar(300)
    expect(a.voltas).toBe(9)
  })

  it("bots ocupam as vagas de cima e dão lugar a quem chega; nunca passa de 12", () => {
    const { host, convidados, esperar, rel } = montar(1)
    host.ajustar({ bots: 11 })
    esperar(300)
    expect(host.jogadores.length).toBe(12)
    expect(host.jogadores.filter((j) => j.bot).map((j) => j.id)).toEqual([11, 10, 9, 8, 7, 6, 5, 4, 3, 2])
    expect(new Set(host.jogadores.filter((j) => j.bot).map((j) => j.nome)).size).toBe(10)
    expect(convidados[0].jogadores.length).toBe(12)
    // mais um amigo: entra, um bot sai
    const [x, y] = parFalso(rel, { atrasoMs: 30, jitterMs: 0, perda: 0 }); host.adicionar(x)
    const novo = new SalaConvidado(rel, y, eu("NOVO"), CFG)
    esperar(1000)
    expect(novo.aviso).toBeNull()
    expect(host.jogadores.length).toBe(12)
    expect(host.jogadores.filter((j) => j.bot).length).toBe(9)
    expect(new Set(host.jogadores.map((j) => j.id)).size).toBe(12)
  })

  it("sem classificação, a grade é a gente na ordem da sala e os bots atrás", () => {
    const { host, convidados: [a], esperar } = montar(1)
    host.ajustar({ bots: 2 })
    host.iniciar(0.4)
    esperar(300)
    expect(a.cfg.iniciou).toBe(true)
    expect(a.largada?.grade).toEqual([0, 1, 11, 10])
    expect(a.casa(1)).toBe(1)
  })

  it("com classificação: a melhor volta faz a grade; sem volta, atrás; os bots pelo nível", () => {
    const { host, convidados: [a, b], esperar } = montar(2)
    host.ajustar({ classif: 2, bots: 1 })
    host.iniciar(0.4)
    esperar(300)
    expect(a.classif).not.toBeNull()
    expect(a.largada).toBeNull()
    a.enviarVolta(61.2); b.enviarVolta(null); host.enviarVolta(62.5)
    esperar(a.classif!.ate - host.agoraSala() + SALA.fechaClassif + 500)
    const g = a.largada?.grade
    // o bot (páreo) pode ficar entre os dois; quem marcou mais rápido larga na frente do dono
    expect(g!.indexOf(a.eu)).toBeLessThan(g!.indexOf(0))
    expect(g?.[g.length - 1]).toBe(b.eu)
    expect(g).toHaveLength(4)
  })

  it("gradeDaClassif e ordemDaSala", () => {
    const j = (id: number, bot = false) => ({ ...eu(`J${id}`), id, pronto: true, bot })
    const js = [j(0), j(1), j(2), j(11, true)]
    expect(ordemDaSala([j(11, true), j(0), j(1)])).toEqual([0, 1, 11])
    const g = gradeDaClassif(js, new Map([[0, 70], [1, 65], [2, null]]), { ...CFG_PADRAO, bots: 1 })
    expect(g[0]).toBe(1)
    expect(g.indexOf(0)).toBeLessThan(g.indexOf(2))
    expect(g[3]).toBe(2) // sem volta, no fim
    // ninguém marcou volta: a ordem da sala
    expect(gradeDaClassif(js, new Map(), CFG_PADRAO)).toEqual([0, 1, 2, 11])
  })

  it("o dono conta as voltas dos bots (mesmo com quadros espaçados) e registra a chegada deles", () => {
    const { host, convidados: [a], esperar, rel } = montar(1)
    host.ajustar({ bots: 1 })
    host.iniciar(0.2)
    esperar(SALA.antecedencia + 6000) // semáforo apagado
    const pista = montarPista(PISTA_TESTE), L = pista.comprimento, w = novoMundo(pista, C.def)
    const on = new CorridaOnline(host, pista)
    const carro = novoCarro(C.def), em = (s: number) => projetar(pista, pista.x[Math.floor(s / L * pista.n) % pista.n], pista.y[Math.floor(s / L * pista.n) % pista.n])
    on.bots.set(11, { carro, proj: em(L - 20), gas: 1, linhas: 0, sAnt: L - 20, chegou: false })
    on.quadro(w, 1 / 60) // o semáforo da sala: apaga e a prova começa a contar
    const b = on.bots.get(11)!
    // um quadro de aba no fundo: de 100 m antes da linha a 30 m depois (pula a janela da linha)
    for (const s of [L - 100, 30, L / 2, L - 10, 15, L / 2, L - 5, 10]) { b.proj = em(s); rel.avancar(rel.t + 3000); on.quadro(w, 1 / 60) }
    expect(b.linhas).toBe(3) // abriu a volta 1, fechou a 1 e a 2
    expect(b.chegou).toBe(true)
    esperar(300)
    expect(a.resultado?.ordem.find((o) => o.id === 11)?.tempo).toBeGreaterThan(0)
    expect(a.resultado?.final).toBe(false) // falta a gente
  })
})
