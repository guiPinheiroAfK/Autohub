// Arrancada (arrancada.ts): a reta, a árvore, a queima, as parciais e o rival lado a lado,
// com o carro de verdade.
import { describe, expect, it } from "vitest"
import { HZ, novoCarro } from "../carro"
import { CARRO_PADRAO, GARAGEM } from "../carros"
import { ARRANCADA, type Medida, PISTA_ARRANCADA, RivalArrancada, comandoDaArrancada, lerRecordeArrancada, medir, novaArrancada, passoArrancada, porNaFaixa, recordeDe, total } from "../arrancada"
import { AJUDAS_PADRAO, lerTeclas, novoControle, type Teclas } from "../controle"
import { novoMundo, passoMundo } from "../mundo"
import { PISTAS, montarPista } from "../pista"

const reta = montarPista(PISTA_ARRANCADA)
const dt = 1 / HZ
const NADA: Teclas = { esq: false, dir: false, gas: false, freio: false, mao: false }

const PARADO: Medida = { s: 0, v: 0, lado: ARRANCADA.faixa, deriva: 0, largura: 2 }

interface Jeito {
  /** Puxa o paraquedas na chegada; freia (o pedal todo) depois dela. */
  paraquedas?: boolean
  freia?: boolean
  /** Vira o volante (fração do tempo, do começo) no meio da prova, para um lado. */
  volante?: { de: number; ate: number; lado: "esq" | "dir" }
}

/** Uma prova inteira: o jogador sai `atraso` s depois da verde (negativo: antes), no teclado. */
function correr(def = CARRO_PADRAO.def, atraso = 0.2, embreagem = false, sorteRival = 0.5, sorteLargada = 0.5, jeito: Jeito = { paraquedas: true, freia: true }) {
  const w = novoMundo(reta, def), a = novaArrancada(0, sorteRival, sorteLargada), r = new RivalArrancada(reta, def), ct = novoControle()
  w.proj = porNaFaixa(reta, w.carro, ARRANCADA.faixa)
  for (let i = 0; i < 60 * HZ && a.fase !== "fim"; i++) {
    const vai = a.t >= a.verdeEm + atraso, chegou = a.jog.t402 !== null
    const desde = a.jog.saiuEm === null ? -1 : a.t - a.jog.saiuEm, vira = jeito.volante && desde >= jeito.volante.de && desde < jeito.volante.ate
    // com a embreagem: gás no fundo parado e solta na hora
    const k: Teclas = {
      ...NADA, gas: (vai || embreagem) && !chegou, embreagem: embreagem && !vai, freio: chegou && !!jeito.freia, mao: chegou && !!jeito.paraquedas,
      esq: !!vira && jeito.volante!.lado === "esq", dir: !!vira && jeito.volante!.lado === "dir",
    }
    passoMundo(w, comandoDaArrancada(a, w.carro, lerTeclas(ct, k, w.carro, AJUDAS_PADRAO, dt)))
    r.passo(a, dt)
    passoArrancada(a, dt, medir(w.proj, w.carro), r.medida)
  }
  return { a, w, r }
}

describe("arrancada", () => {
  it("a reta tem 1 km reto e fica fora das pistas do lobby; 402 m e a frenagem cabem nela", () => {
    expect(reta.meia * 2).toBe(20)
    expect(reta.retas.find((x) => x.nome === "Reta da Arrancada")).toBeTruthy()
    expect(PISTAS.map((p) => p.id)).not.toContain(PISTA_ARRANCADA.id)
    expect(ARRANCADA.largada + ARRANCADA.distancia + ARRANCADA.frenagem).toBeLessThan(1000 - 100)
  })

  it("a árvore: três amarelas, meio segundo cada, e a verde", () => {
    const a = novaArrancada(0, 0), ev: string[] = []
    for (let i = 0; i < 5 * HZ; i++) for (const e of passoArrancada(a, dt, PARADO, { ...PARADO, lado: -ARRANCADA.faixa })) ev.push(e.tipo === "amarela" ? `amarela${e.n}` : e.tipo)
    expect(ev.slice(0, 4)).toEqual(["amarela1", "amarela2", "amarela3", "verde"])
    expect(a.verdeEm - a.amarelaEm).toBeCloseTo(ARRANCADA.amarelas * ARRANCADA.intervalo)
  })

  it("CARCARÁ: o rival e o jogador fazem os 402 m, com parciais em ordem e velocidade de passagem", () => {
    const { a } = correr()
    for (const c of [a.jog, a.rival]) {
      expect(c.queimou).toBe(false)
      expect(c.t60!).toBeLessThan(c.t201!); expect(c.t201!).toBeLessThan(c.t402!)
      expect(c.t402!).toBeGreaterThan(9); expect(c.t402!).toBeLessThan(16)
      expect(c.v402!).toBeGreaterThan(160)
    }
    // a reação medida é do gás até o carro andar 15 cm: um pouco depois do pé
    expect(a.rival.reacao!).toBeGreaterThan(a.reacaoRival); expect(a.rival.reacao!).toBeLessThan(a.reacaoRival + 0.3)
    expect(a.fase).toBe("fim")
    expect(a.vencedor).not.toBeNull()
  })

  it("sair antes da verde é queimar: perde, mesmo chegando antes", () => {
    const { a } = correr(CARRO_PADRAO.def, -0.4)
    expect(a.jog.queimou).toBe(true); expect(a.jog.reacao!).toBeLessThan(0)
    expect(total(a.jog)).toBe(Infinity)
    expect(a.vencedor).toBe("rival")
    expect(recordeDe(a.jog)).toBeNull()
  })

  it("reagir rápido ganha do mesmo carro; reagir devagar perde", () => {
    expect(correr(CARRO_PADRAO.def, 0.0).a.vencedor).toBe("jogador")
    expect(correr(CARRO_PADRAO.def, 0.8).a.vencedor).toBe("rival")
  })

  it("o rival é gente: a reação e o tempo mudam de prova para prova, e às vezes ele queima", () => {
    const provas = [0.1, 0.3, 0.5, 0.7, 0.95].map((q, k) => correr(CARRO_PADRAO.def, 0.3, false, q, [0.05, 0.2, 0.5, 0.8, 0.99][k]).a.rival)
    const reacoes = provas.map((c) => c.reacao!), ets = provas.map((c) => c.t402!)
    expect(Math.max(...reacoes) - Math.min(...reacoes)).toBeGreaterThan(0.15)
    expect(Math.min(...reacoes)).toBeGreaterThan(0.25) // ninguém no teclado reage abaixo disso
    expect(Math.max(...ets) - Math.min(...ets)).toBeGreaterThan(0.1) // o pé errado na largada custa
    const queima = correr(CARRO_PADRAO.def, 0.3, false, 0.01).a
    expect(queima.rival.queimou).toBe(true)
    expect(queima.vencedor).toBe("jogador")
  })

  it("com a embreagem dá para subir o giro parado sem queimar", () => {
    const { a, w } = correr(CARRO_PADRAO.def, 0.05, true)
    expect(a.jog.queimou).toBe(false)
    expect(a.jog.t402).not.toBeNull()
    expect(w.carro.cambio.embreagem).toBe(false)
  })

  it.each(GARAGEM.map((c) => [c.nome, c.def] as const))("%s: o rival anda reto na faixa e chega", (_n, def) => {
    const { a, r } = correr(def)
    expect(a.rival.t402).not.toBeNull()
    expect(Math.abs(r.proj.lado + ARRANCADA.faixa)).toBeLessThan(2)
  })

  it("o recorde sai da prova e volta do salvo", () => {
    const { a } = correr()
    const rec = recordeDe(a.jog)!
    expect(lerRecordeArrancada(JSON.stringify(rec))).toEqual(rec)
    expect(lerRecordeArrancada("lixo")).toBeNull()
    expect(novoCarro(CARRO_PADRAO.def).vx).toBe(0)
  })
})

describe("arrancada: faixas, punições e paraquedas", () => {
  it.each(GARAGEM.map((c) => [c.nome, c.def] as const))("%s: com paraquedas e freio, para dentro da área de frenagem", (_n, def) => {
    const { a, w } = correr(def)
    expect(a.jog.falta).toBeNull()
    expect(a.jog.parou!).toBeGreaterThan(100) // o freio é o leve: não para como na pista
    expect(a.jog.parou!).toBeLessThan(ARRANCADA.frenagem - 30)
    expect(a.jog.paraquedas).not.toBeNull()
    expect(w.carro.paraquedas).toBeCloseTo(ARRANCADA.paraquedas.cda)
    // o rival também puxa o dele
    expect(a.rival.paraquedas).not.toBeNull()
    expect(recordeDe(a.jog)).not.toBeNull()
  })

  it("nível profissional: só no freio, o carro rápido passa da área de frenagem e é desclassificado", () => {
    const { a } = correr(CARRO_PADRAO.def, 0.2, false, 0.5, 0.5, { freia: true })
    expect(a.jog.falta).toBe("frenagem")
    expect(total(a.jog)).toBe(Infinity)
    expect(a.vencedor).toBe("rival")
    expect(recordeDe(a.jog)).toBeNull()
  })

  it("o freio de mão antes de sair não abre o paraquedas; depois, o arrasto enche aos poucos", () => {
    const a = novaArrancada(0, 0.5, 0.5), c = novoCarro(CARRO_PADRAO.def)
    comandoDaArrancada(a, c, { volante: 0, gas: 0, freio: 1, mao: true })
    expect(a.jog.paraquedas).toBeNull()
    a.jog.saiuEm = 0; a.t = 5
    const cmd = comandoDaArrancada(a, c, { volante: 0, gas: 0, freio: 1, mao: true })
    expect(cmd.mao).toBe(false)
    expect(cmd.freio).toBeCloseTo(ARRANCADA.freio)
    expect(c.paraquedas).toBe(0) // ainda no atraso
    a.t += ARRANCADA.paraquedas.atraso + ARRANCADA.paraquedas.enche / 2
    comandoDaArrancada(a, c, { volante: 0, gas: 0, freio: 0, mao: false })
    expect(c.paraquedas).toBeCloseTo(ARRANCADA.paraquedas.cda / 2)
  })

  it("passar da linha do meio é desclassificar: perde mesmo chegando antes", () => {
    const { a } = correr(CARRO_PADRAO.def, 0.0, false, 0.5, 0.5, { paraquedas: true, freia: true, volante: { de: 2, ate: 3.5, lado: "dir" } })
    expect(a.jog.falta).toBe("faixa")
    expect(a.vencedor).toBe("rival")
    expect(recordeDe(a.jog)).toBeNull()
  })

  it("escorregar de lado custa uma punição por escorregada", () => {
    const a = novaArrancada(0, 0.5, 0.5), riv = { ...PARADO, lado: -ARRANCADA.faixa }
    while (!a.verde) passoArrancada(a, dt, PARADO, riv)
    const anda = (deriva: number) => passoArrancada(a, dt, { ...PARADO, s: a.jog.s + 0.2, v: 30, deriva }, riv)
    anda(0)
    const ev = [anda(0.1), anda(0.1), anda(0.1)].flat()
    expect(ev.filter((e) => e.tipo === "escorregou")).toHaveLength(1) // a mesma escorregada conta uma vez
    anda(0); anda(0.1)
    expect(a.jog.escorregadas).toBe(2)
    expect(a.jog.punicao).toBeCloseTo(2 * ARRANCADA.escorrega.s)
    expect(a.jog.falta).toBeNull()
  })
})
