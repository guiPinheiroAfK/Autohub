// A sala de sorteio (estudo 22, frente 5): votação, sorteio igual no dono e no convidado,
// orçamento da oficina, bots aos 30 s e o protocolo 12.
import { describe, expect, it } from "vitest"
import { CARROS, CARRO_PADRAO, GARAGEM } from "../carros"
import { precoDaPeca } from "../carreira"
import { FISICA, defDe } from "../salvos"
import { PREPARACAO_ORIGINAL, preparar } from "../preparacao"
import { VISUAL_PADRAO } from "../visual"
import { CFG_PADRAO, VERSAO_PROTOCOLO, lerEvento } from "../online/protocolo"
import { PISTA_SORTEIO, SalaConvidado, SalaHost, defDeJogador } from "../online/sala"
import { ConduzSorteio, PISTAS_DO_SORTEIO, SORTEIO, carrosDaClasse, maisVotada, sortear } from "../online/sorteio"
import { GRUPOS_PAGOS, cabe, custoDaPrep, limparPrep, orcamentoDo } from "../online/oficina"
import { RelogioVirtual, parFalso, sorteio as aleatorio } from "../online/transporte"

const CFG = { pista: PISTA_SORTEIO, voltas: SORTEIO.voltas, fisica: FISICA }
const C = CARRO_PADRAO
const eu = (nome: string) => ({ nome, idFisica: defDe(C, C.acertos[0]).id, carro: C.id, pintura: 0, visual: VISUAL_PADRAO })
const rede = { atrasoMs: 30, jitterMs: 0, perda: 0 }

function montar(n: number) {
  const rel = new RelogioVirtual()
  const host = new SalaHost(rel, eu("DONO"), CFG)
  const conduz = new ConduzSorteio(host, () => {}, () => 0.5)
  const convidados = Array.from({ length: n }, (_, k) => { const [a, b] = parFalso(rel, rede, k + 1); host.adicionar(a); return new SalaConvidado(rel, b, eu(`G${k}`), CFG) })
  const esperar = (ms: number) => rel.avancar(rel.t + ms)
  esperar(1000)
  return { rel, host, conduz, convidados, esperar }
}

describe("votação", () => {
  const r = () => 0.99
  it("a maioria ganha", () => {
    expect(maisVotada(["gt", "rua", "gt"], ["rua", "gt", "prototipo", "qualquer"], r)).toBe("gt")
    expect(maisVotada([true, true, false], [false, true], r)).toBe(true)
  })
  it("empate: sai no sorteio, só entre as empatadas", () => {
    const vistas = new Set<string>()
    for (let k = 0; k < 40; k++) vistas.add(maisVotada(["gt", "rua"], ["rua", "gt", "prototipo", "qualquer"], aleatorio(k)))
    expect([...vistas].sort()).toEqual(["gt", "rua"])
  })
  it("ninguém votou: qualquer uma das opções", () => {
    const vistas = new Set<string>()
    for (let k = 0; k < 60; k++) vistas.add(maisVotada<string>([], ["rua", "gt", "prototipo", "qualquer"], aleatorio(k)))
    expect(vistas.size).toBe(4)
  })
})

describe("sorteio", () => {
  it("a mesma semente, os mesmos votos e ids: o mesmo resultado; o carro é da classe e a pista é de voltas", () => {
    const votos = [{ id: 0, classe: "rua" as const, classif: true }, { id: 3, classe: "rua" as const, classif: false }]
    const a = sortear(1234, votos, [3, 0]), b = sortear(1234, votos, [0, 3])
    expect(a).toEqual(b)
    expect(a.classe).toBe("rua")
    expect(PISTAS_DO_SORTEIO).toContain(a.pista)
    expect(PISTAS_DO_SORTEIO).not.toContain("reta-arrancada")
    const daClasse = carrosDaClasse("rua").map((c) => c.id)
    for (const id of [...a.carros.values(), ...a.carrosBots]) expect(daClasse).toContain(id)
    // um carro diferente para cada um enquanto houver, os bots depois da gente
    expect(new Set(a.carros.values()).size).toBe(2)
    const todos = [...a.carros.values(), ...a.carrosBots]
    expect(new Set(todos.slice(0, daClasse.length)).size).toBe(Math.min(todos.length, daClasse.length))
  })
  it("'qualquer' sorteia uma classe só para todos", () => {
    for (let s = 1; s < 20; s++) {
      const r = sortear(s, [{ id: 0, classe: "qualquer", classif: false }], [0, 1, 2])
      const classes = new Set([...r.carros.values(), ...r.carrosBots].map((id) => CARROS.find((c) => c.id === id)!.classe))
      expect(classes).toEqual(new Set([r.classe]))
    }
  })
})

describe("oficina", () => {
  const gt = CARROS.find((c) => c.classe === "gt")!
  it("o orçamento escala pela classe e a peça que não cabe fica de fora", () => {
    const rua = CARROS.find((c) => c.classe === "rua")!
    expect(orcamentoDo(gt)).toBe(2 * orcamentoDo(rua))
    const o = orcamentoDo(gt)
    const p = { ...PREPARACAO_ORIGINAL, motor: 1 }
    expect(custoDaPrep(gt, p)).toBe(precoDaPeca(gt, "motor", 1))
    // o motor mais caro sozinho passa do orçamento
    expect(cabe(gt, PREPARACAO_ORIGINAL, "motor", 3, o)).toBe(precoDaPeca(gt, "motor", 3) <= o)
    // suspensão e aero não custam
    expect(cabe(gt, { ...PREPARACAO_ORIGINAL, motor: 1 }, "aero", 3, 0)).toBe(true)
  })
  it("passou do orçamento: a mecânica paga volta ao original, o que é de graça fica; híbrido e nitro saem", () => {
    const o = orcamentoDo(gt)
    const cara = { ...PREPARACAO_ORIGINAL, motor: 3, turbo: 3, freio: 3, suspensao: 2, aero: 3, nitro: 2, hibrido: 1, balanco: 2 }
    expect(custoDaPrep(gt, cara)).toBeGreaterThan(o)
    const l = limparPrep(gt, cara, o)
    for (const g of GRUPOS_PAGOS) expect(l[g] ?? 0).toBe(0)
    expect([l.suspensao, l.aero, l.balanco, l.nitro ?? 0, l.hibrido ?? 0]).toEqual([2, 3, 2, 0, 0])
    const barata = { ...PREPARACAO_ORIGINAL, pneu: 1 }
    expect(limparPrep(gt, barata, o).pneu).toBe(1)
  })
})

describe("sala de sorteio", () => {
  it("sozinho: aos 30 s entram bots, vota, a oficina sai e larga quando fica pronto", () => {
    const { host, conduz, esperar } = montar(0)
    expect(host.cfg.sorteio?.fase).toBe("espera")
    expect(host.jogadores.filter((j) => j.bot)).toHaveLength(0)
    esperar(SORTEIO.espera - 1500)
    expect(host.cfg.sorteio?.fase).toBe("espera")
    esperar(1000)
    expect(host.cfg.sorteio?.fase).toBe("votacao")
    expect(host.jogadores).toHaveLength(SORTEIO.carrosComBots)
    host.votar("prototipo", false)
    esperar(SORTEIO.confere + 10)
    // todos (a gente) votaram: não espera os 15 s
    expect(host.cfg.sorteio?.fase).toBe("oficina")
    expect(host.cfg.sorteio?.classe).toBe("prototipo")
    expect(host.pista).toBe(conduz.resultado!.pista)
    const meu = GARAGEM.find((c) => c.id === host.jogadores[0].carro)!
    expect(meu.classe).toBe("prototipo")
    // cada bot no carro dele (dono, 26/12: apareciam todos de TORMENTA), pela semente
    const bots = host.jogadores.filter((j) => j.bot)
    expect(bots.map((j) => j.carro)).toEqual(conduz.resultado!.carrosBots.slice(0, bots.length))
    const st = host.cfg.sorteio!
    expect(sortear(st.semente, st.votos, [0]).carrosBots).toEqual(conduz.resultado!.carrosBots)
    // no Proto só há dois carros: os bots repetem, mas o primeiro não é o do jogador
    expect(bots[0].carro).not.toBe(host.jogadores[0].carro)
    expect(new Set([host.jogadores[0].carro, ...bots.map((j) => j.carro)]).size).toBe(Math.min(SORTEIO.carrosComBots, carrosDaClasse("prototipo").length))
    expect(host.cfg.iniciou).toBe(false)
    host.perfil({ idFisica: defDe(meu, meu.acertos[0]).id, carro: meu.id, visual: VISUAL_PADRAO, pronto: true, prep: { ...PREPARACAO_ORIGINAL, aero: 1 } })
    esperar(SORTEIO.confere + 10)
    expect(host.cfg.iniciou).toBe(true)
    expect(host.jogadores[0].prep?.aero).toBe(1)
  })

  it("ninguém fica pronto: a oficina acaba no tempo e larga assim mesmo", () => {
    const { host, esperar } = montar(0)
    esperar(SORTEIO.espera + SORTEIO.votacao + 1000)
    expect(host.cfg.sorteio?.fase).toBe("oficina")
    esperar(SORTEIO.oficina + 1000)
    expect(host.cfg.iniciou).toBe(true)
  })

  it("com gente: o convidado refaz o sorteio pela semente e chega ao mesmo; a preparação dele chega limitada", () => {
    const { host, convidados: [g], esperar } = montar(1)
    expect(host.humanos).toHaveLength(2)
    esperar(SORTEIO.espera)
    expect(g.cfg.sorteio?.fase).toBe("votacao")
    expect(host.jogadores.some((j) => j.bot)).toBe(false) // tem gente: sem bots
    host.votar("gt", true)
    g.votar("gt", false)
    esperar(SORTEIO.confere + 200)
    const st = g.cfg.sorteio!
    expect(st.fase).toBe("oficina")
    const refeito = sortear(st.semente, st.votos, g.humanos.map((j) => j.id))
    expect(g.pista).toBe(refeito.pista)
    expect(host.pista).toBe(refeito.pista)
    for (const j of g.humanos) expect(j.carro).toBe(refeito.carros.get(j.id))
    expect(g.cfg.classif).toBe(refeito.classif ? SORTEIO.classif : 0)

    // o convidado tenta gastar além do orçamento: o dono zera a mecânica paga, mantém o resto
    const meu = GARAGEM.find((c) => c.id === g.euJogador!.carro)!
    const cara = { ...PREPARACAO_ORIGINAL, motor: 3, turbo: 3, freio: 3, peso: 2, aero: 2 }
    expect(custoDaPrep(meu, cara)).toBeGreaterThan(orcamentoDo(meu))
    g.perfil({ idFisica: defDe(meu, meu.acertos[0]).id, carro: meu.id, visual: VISUAL_PADRAO, pronto: true, prep: cara })
    esperar(300)
    const noDono = host.jogadores.find((j) => j.id === g.eu)!
    expect(noDono.prep?.motor).toBe(0)
    expect(noDono.prep?.aero).toBe(2)
    // a física que os outros simulam é a do carro preparado (id com -prep)
    const def = defDeJogador(g.jogadores.find((j) => j.id === g.eu)!)!
    expect(def.id).toBe(preparar(defDe(meu, meu.acertos[0]), { ...PREPARACAO_ORIGINAL, aero: 2 }).id)
    expect(def.id).toContain("-prep")
    // carro que não é o sorteado: não vale
    const outro = carrosDaClasse(meu.classe).find((c) => c.id !== meu.id)!
    g.perfil({ idFisica: defDe(outro, outro.acertos[0]).id, carro: outro.id, visual: VISUAL_PADRAO, pronto: true })
    esperar(300)
    expect(host.jogadores.find((j) => j.id === g.eu)!.carro).toBe(meu.id)
  })

  it("quem chega depois da espera é recusado com aviso", () => {
    const { rel, host, esperar } = montar(0)
    esperar(SORTEIO.espera + 100)
    const [a, b] = parFalso(rel, rede, 9)
    host.adicionar(a)
    const tarde = new SalaConvidado(rel, b, eu("TARDE"), CFG)
    esperar(1500)
    expect(tarde.aviso).toMatch(/sorteio desta sala já começou/)
  })

  it("o 'Votar já' do dono só vale com gente", () => {
    const { host, conduz, esperar } = montar(0)
    conduz.comecarJa()
    expect(host.cfg.sorteio?.fase).toBe("espera")
    const m = montar(1)
    m.conduz.comecarJa()
    m.esperar(100)
    expect(m.host.cfg.sorteio?.fase).toBe("votacao")
    esperar(1)
  })
})

describe("protocolo 12", () => {
  it("lê o voto, o perfil com a preparação e a sala com o sorteio e o jeito dos bots", () => {
    expect(VERSAO_PROTOCOLO).toBe(12)
    expect(lerEvento(JSON.stringify({ t: "voto", classe: "gt", classif: true }))).toEqual({ t: "voto", classe: "gt", classif: true })
    expect(lerEvento(JSON.stringify({ t: "voto", classe: "f1", classif: true }))).toBeNull()
    const p = lerEvento(JSON.stringify({ t: "perfil", idFisica: "x", carro: "carcara", visual: VISUAL_PADRAO, pronto: true, prep: { motor: 2, aero: 99, balanco: -2 } }))
    const prep = p && p.t === "perfil" ? p.prep : null
    expect(prep).toMatchObject({ motor: 2, balanco: -2 })
    expect(prep?.aero ?? 0).toBe(0) // fora da lista: o original
    const cfg = { ...CFG_PADRAO, rivais: "sujos", sorteio: { fase: "oficina", ate: 5000, semente: 42, votos: [{ id: 0, classe: "rua", classif: false }], classe: "rua", classif: false, orcamento: 15000 } }
    const s = lerEvento(JSON.stringify({ t: "sala", voce: 1, voltas: 3, pista: "porto", jogadores: [], cfg }))
    expect(s && s.t === "sala" && s.cfg).toEqual(cfg)
    // sala de antes (sem os campos novos): o jeito padrão e sem sorteio
    const { rivais: _r, sorteio: _s, ...velho } = CFG_PADRAO
    const v = lerEvento(JSON.stringify({ t: "sala", voce: 1, voltas: 3, pista: "porto", jogadores: [], cfg: velho }))
    expect(v && v.t === "sala" && [v.cfg.rivais, v.cfg.sorteio]).toEqual(["duros", null])
    // sorteio estragado: a sala inteira não vale
    expect(lerEvento(JSON.stringify({ t: "sala", voce: 1, voltas: 3, pista: "porto", jogadores: [], cfg: { ...cfg, sorteio: { fase: "x" } } }))).toBeNull()
  })

  it("convidado de versão antiga (11) é recusado com mensagem clara", () => {
    const rel = new RelogioVirtual()
    const host = new SalaHost(rel, eu("DONO"), CFG)
    const [a, b] = parFalso(rel, rede)
    host.adicionar(a)
    let recusa: string | null = null
    b.aoEvento = (e) => { if (e.t === "recusa") recusa = e.motivo }
    b.enviarEvento({ t: "ola", v: 11, fisica: FISICA, pista: PISTA_SORTEIO, ...eu("VELHO") })
    rel.avancar(500)
    expect(recusa).toMatch(/versões diferentes do jogo/)
    expect(host.humanos).toHaveLength(1)
  })

  it("sala comum continua igual: o dono sai pronto, sem preparação, o jeito vem do lobby", () => {
    const rel = new RelogioVirtual()
    const host = new SalaHost(rel, eu("DONO"), { pista: "porto", voltas: 2, fisica: FISICA, rivais: "educados" })
    expect(host.cfg.sorteio).toBeNull()
    expect(host.cfg.rivais).toBe("educados")
    expect(host.jogadores[0].pronto).toBe(true)
    host.perfil({ idFisica: defDe(C, C.acertos[0]).id, carro: C.id, visual: VISUAL_PADRAO, pronto: false, prep: { ...PREPARACAO_ORIGINAL, motor: 3 } })
    expect(host.jogadores[0].prep).toBeUndefined()
    expect(host.jogadores[0].pronto).toBe(true)
  })
})
