import { describe, expect, it } from "vitest"
import { DICA_MAX, DICA_MIN, type Trecho, dica, trechosDe } from "../engenheiro"
import { PASSO, PISTAS, montarPista } from "../pista"
import { PASSO_TELEMETRIA, type Volta } from "../telemetria"

/**
 * Volta sintética: `kmh(m)` dá a velocidade em cada metro; o tempo sai da velocidade,
 * como na volta gravada. `extra` mexe nas outras colunas (freio, pneu, chão).
 */
function volta(metros: number, kmh: (m: number) => number, extra: (v: Volta, k: number, m: number) => void = () => {}): Volta {
  const n = Math.floor(metros / PASSO_TELEMETRIA)
  const v: Volta = { tempo: 0, valida: true, v: [], gas: [], freio: [], marcha: [], deriva: [], volante: [], roda: [], usoF: [], usoR: [], t: [], lado: [], chao: [] }
  let t = 0
  for (let k = 0; k < n; k++) {
    const m = k * PASSO_TELEMETRIA, x = kmh(m)
    v.v[k] = x; v.gas[k] = 1; v.freio[k] = 0; v.marcha[k] = 3; v.deriva[k] = 0
    v.volante![k] = 0; v.roda![k] = 0.5; v.usoF![k] = 0.5; v.usoR![k] = 0.5; v.t![k] = t; v.lado![k] = 0; v.chao![k] = 0
    extra(v, k, m)
    t += PASSO_TELEMETRIA / (Math.max(v.v[k], 5) / 3.6)
  }
  v.tempo = t
  return v
}

// duas curvas: a 400–460 m e a 900–960 m; reta a 150 km/h, curva a 80
const TR: Trecho[] = [{ nome: "Gancho", ini: 400, fim: 460, lado: 1 }, { nome: "Esses", ini: 900, fim: 960, lado: -1 }]
const naCurva = (m: number, tr: Trecho) => m >= tr.ini && m <= tr.fim
const base = (m: number) => (TR.some((tr) => naCurva(m, tr)) ? 80 : 150)
const freiaAntes = (v: Volta, _k: number, m: number) => { for (const tr of TR) if (m >= tr.ini - 40 && m < tr.ini) v.freio[_k] = 1 }

describe("engenheiro: a dica depois da volta", () => {
  const ref = volta(1200, base, freiaAntes)

  it("aponta a curva que mais perdeu e a causa, em até 90 caracteres", () => {
    // contornou o Gancho 20 km/h mais devagar (e o Esses um pouco mais lento, 5 km/h)
    const atual = volta(1200, (m) => (naCurva(m, TR[0]) ? 60 : naCurva(m, TR[1]) ? 75 : 150), freiaAntes)
    const d = dica(atual, ref, TR)!
    expect(d).not.toBeNull()
    expect(atual.tempo - ref.tempo).toBeGreaterThan(DICA_MIN)
    expect(d.curva).toBe("Gancho")
    expect(d.ganhou).toBe(false)
    expect(d.perda).toBeGreaterThan(0.3)
    expect(d.frase).toMatch(/^Gancho: \+\d,\d\d s\. Mínima 20 km\/h abaixo do seu melhor\.$/)
    expect(d.frase.length).toBeLessThanOrEqual(DICA_MAX)
  })

  it("diz a freada cedo antes da mínima, e a grama antes de tudo", () => {
    const cedo = volta(1200, (m) => (m >= 330 && m < 400 ? 90 : base(m)), (v, k, m) => { freiaAntes(v, k, m); if (m >= 330 && m < 400) v.freio[k] = 1 })
    expect(dica(cedo, ref, TR)!.frase).toContain("Freou 30 m antes do seu melhor")
    const grama = volta(1200, (m) => (naCurva(m, TR[0]) ? 60 : base(m)), (v, k, m) => { freiaAntes(v, k, m); if (naCurva(m, TR[0])) v.chao![k] = 2 })
    expect(dica(grama, ref, TR)!.frase).toContain("Roda fora da pista por")
  })

  it("fica quieto quando a volta perdeu menos de 0,15 s", () => {
    const quase = volta(1200, (m) => (naCurva(m, TR[0]) ? 78 : base(m)), freiaAntes)
    expect(quase.tempo - ref.tempo).toBeGreaterThan(0)
    expect(quase.tempo - ref.tempo).toBeLessThan(DICA_MIN)
    expect(dica(quase, ref, TR)).toBeNull()
    expect(dica(ref, ref, TR)).toBeNull()
  })

  it("'frente no limite' só aparece se for a única causa", () => {
    const saturou = (v: Volta, k: number, m: number) => { freiaAntes(v, k, m); if (naCurva(m, TR[0])) { v.usoF![k] = 1.1; v.usoR![k] = 0.6 } }
    const comMinima = volta(1200, (m) => (naCurva(m, TR[0]) ? 60 : base(m)), saturou)
    expect(dica(comMinima, ref, TR)!.frase).toContain("Mínima")
    // só a frente: a mínima caiu pouco (dentro da tolerância), mas o trecho todo foi mais lento
    const soFrente = volta(1200, (m) => (m >= 340 && m <= 480 ? Math.min(base(m), 74) : base(m)), saturou)
    const d = dica(soFrente, ref, TR)!
    expect(d.frase).toContain("Saiu de frente")
  })

  it("na volta melhor, elogia a curva onde mais ganhou", () => {
    const rapida = volta(1200, (m) => (naCurva(m, TR[1]) ? 95 : base(m)), freiaAntes)
    const d = dica(rapida, ref, TR)!
    expect(d.ganhou).toBe(true)
    expect(d.curva).toBe("Esses")
    expect(d.frase).toMatch(/^Esses: −\d,\d\d s\./)
  })

  it("não repete a mesma dica três voltas seguidas", () => {
    const atual = volta(1200, (m) => (naCurva(m, TR[0]) ? 60 : naCurva(m, TR[1]) ? 66 : 150), freiaAntes)
    const d1 = dica(atual, ref, TR)!, d2 = dica(atual, ref, TR, [d1.chave])!
    expect(d2.chave).toBe(d1.chave)
    const d3 = dica(atual, ref, TR, [d1.chave, d2.chave])
    expect(d3?.chave).not.toBe(d1.chave) // passa para a próxima curva (ou fica quieto)
    expect(d3?.curva).toBe("Esses")
  })

  it("custa menos de 2 ms numa volta da Serra", () => {
    const p = montarPista(PISTAS.find((q) => q.id === "serra-longa")!)
    const tr = trechosDe(p.curvas, PASSO)
    const lenta = (m: number) => (tr.some((t) => m >= t.ini && m <= t.fim) ? 90 : 180)
    const r = volta(p.comprimento, lenta), a = volta(p.comprimento, (m) => lenta(m) - 6)
    dica(a, r, tr) // aquece o JIT
    const n = 50, t0 = performance.now()
    for (let i = 0; i < n; i++) dica(a, r, tr)
    expect((performance.now() - t0) / n).toBeLessThan(2)
  })
})
