// A sala ao vivo igual para todos (dono, 22/12: "como podemos tratar as salas ao vivo para todo
// mundo poder ver as coisas iguais?"): a chuva do "Vai chover" e o safety car, que só o dono
// decide e manda; o convidado aplica o que chega e vê o mesmo, com o atraso da rede compensado.
import { describe, expect, it } from "vitest"
import { CARRO_TESTE } from "../carro"
import { CARRO_PADRAO } from "../carros"
import { novoTempo, passoDaChuva, porChuva } from "../clima"
import { linhaGuardada, perfilGuardado } from "../linha"
import { PISTAS, montarPista } from "../pista"
import { chamarSafetyCar, estadoDoSC, naPistaSC, novoSafetyCar, passoSafetyCar, seguirSafetyCar } from "../safetycar"
import { CorridaOnline } from "../online/corrida"
import { lerEvento } from "../online/protocolo"
import { SalaConvidado, SalaHost } from "../online/sala"
import { RelogioVirtual, comDesvio, parFalso } from "../online/transporte"
import { VISUAL_PADRAO } from "../visual"
import { FISICA } from "../salvos"

const p = PISTAS.map((d) => montarPista(d)).find((q) => q.pit)!

describe("a pista da sala (chuva e safety car)", () => {
  it("o evento vai e volta, e o que vem errado é jogado fora", () => {
    const bom = { t: "pista", em: 1234.5, chuva: { forca: 0.4, molhada: 0.7 }, sc: { fase: "entrando", s: 812.5, m: 4100, v: 31, naPit: true, vezes: 1 } }
    expect(lerEvento(JSON.stringify(bom))).toEqual(bom)
    expect(lerEvento(JSON.stringify({ ...bom, chuva: null, sc: null }))).toEqual({ ...bom, chuva: null, sc: null })
    expect(lerEvento(JSON.stringify({ ...bom, chuva: { forca: 2, molhada: 0.5 } }))).toBeNull()
    expect(lerEvento(JSON.stringify({ ...bom, sc: { ...bom.sc, fase: "voando" } }))).toBeNull()
    expect(lerEvento(JSON.stringify({ ...bom, sc: { ...bom.sc, v: Infinity } }))).toBeNull()
    expect(lerEvento(JSON.stringify({ ...bom, em: "agora" }))).toBeNull()
  })

  it("o convidado vê a mesma chuva e o safety car no mesmo lugar que o dono, com 80 ms de rede", () => {
    const rel = new RelogioVirtual(), rede = { atrasoMs: 80, jitterMs: 15, perda: 0 }
    const cfg = { pista: p.def.id, voltas: 5, fisica: FISICA }
    const eu = (nome: string) => ({ nome, idFisica: CARRO_PADRAO.def.id, carro: "padrao", pintura: 0, visual: VISUAL_PADRAO })
    const host = new SalaHost(comDesvio(rel, 0), eu("DONO"), cfg)
    const [a, b] = parFalso(rel, rede, 7)
    host.adicionar(a)
    const conv = new SalaConvidado(comDesvio(rel, 54_321), b, eu("ANA"), cfg)
    for (let k = 0; k < 400; k++) rel.avancar(rel.t + 10) // entra e acerta o relógio
    expect(conv.sincronizado).toBe(true)
    const doDono = new CorridaOnline(host, p), doConv = new CorridaOnline(conv, p)

    const t = linhaGuardada(p), perfil = perfilGuardado(t, CARRO_TESTE, 1)
    const chuvaDono = novoTempo(p, "nublado", true, 3), chuvaConv = novoTempo(p, "nublado", true, 99)
    const scDono = novoSafetyCar(CARRO_TESTE), scConv = novoSafetyCar(CARRO_TESTE)
    // o líder anda a 30 m/s; o roteiro chove no meio (a prova "dura" 120 s aqui)
    let lider = { s: 0, m: 0 }, pior = 0, piorChuva = 0, fasesIguais = 0, amostras = 0
    const dt = 1 / 60, chuvaComeca = chuvaDono.roteiro!.comeca
    for (let k = 0; k < 60 * 120; k++) {
      const prog = k / (60 * 120)
      passoDaChuva(chuvaDono, prog, k * dt, dt)
      if (k === 60 * 20) chamarSafetyCar(scDono, p, t, lider.s, lider.m, 30)
      if (k === 60 * 40) scDono.limpa = true
      passoSafetyCar(scDono, p, t, perfil, p.pit, lider, dt)
      lider = { s: (lider.s + 30 * dt) % p.comprimento, m: lider.m + 30 * dt }
      doDono.mandarPista({ forca: chuvaDono.forca, molhada: chuvaDono.molhada }, estadoDoSC(scDono))
      rel.avancar(rel.t + 1000 * dt)
      const novo = doConv.pistaNova()
      if (novo?.pista.chuva) porChuva(chuvaConv, novo.pista.chuva.forca, novo.pista.chuva.molhada)
      seguirSafetyCar(scConv, p, t, p.pit, novo?.pista.sc ?? null, novo?.atraso ?? 0, dt)
      if (k > 60 * 2) piorChuva = Math.max(piorChuva, Math.abs(chuvaConv.molhada - chuvaDono.molhada))
      if (naPistaSC(scDono) && naPistaSC(scConv) && !scDono.naPit) {
        amostras++
        const d = Math.hypot(scConv.carro.x - scDono.carro.x, scConv.carro.y - scDono.carro.y)
        pior = Math.max(pior, d)
        if (scConv.fase === scDono.fase) fasesIguais++
      }
    }
    console.info(`[sala igual] chuva: pior diferença ${piorChuva.toFixed(3)}; safety car: pior ${pior.toFixed(2)} m em ${amostras} amostras, fase igual em ${fasesIguais}`)
    expect(chuvaComeca).toBeLessThan(0.5) // a chuva veio no meio da prova
    expect(chuvaConv.molhada).toBeCloseTo(chuvaDono.molhada, 2)
    expect(piorChuva).toBeLessThan(0.02)
    expect(amostras).toBeGreaterThan(60 * 15)
    expect(pior).toBeLessThan(4) // o mesmo lugar: a rede (80 ± 15 ms a ~40 m/s) é compensada
    expect(fasesIguais / amostras).toBeGreaterThan(0.98)
    expect(scConv.vezes).toBe(1)
    expect(scConv.fase).toBe(scDono.fase)
  })
})
