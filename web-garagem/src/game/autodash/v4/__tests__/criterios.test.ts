// Critérios do PROMPT-V4 ("como dizer que melhorou"), medidos na física nova.
// Cada teste é um dos pontos da lista; os números do protótipo estão no fim de
// docs/specs/autodash/PROTOTIPO-V4.md.
import { describe, expect, it } from "vitest"
import { ASFALTO, CARRO_TESTE, HZ, deriva, novoCarro, passoCarro, velocidade } from "../carro"
import { AJUDAS_PADRAO, lerTeclas, novoControle } from "../controle"
import { deltaFantasma, motivo, novoMundo, passoMundo, poseDoFantasma, TEXTO_ERRO } from "../mundo"
import { montarPista, PISTA_TESTE, projetar } from "../pista"
import { centro, comandar, correr, linhaDeCorrida, perfil, type Piloto } from "./pilotos"

const pista = montarPista(PISTA_TESTE)
const carro = CARRO_TESTE
const linha = linhaDeCorrida(pista)
const meio = centro(pista)
const comPerfil = (t: typeof linha, opt: Parameters<typeof perfil>[2] = {}): Piloto => {
  const v = perfil(t, carro, opt)
  return { trajeto: t, alvo: (_w, i) => v[i] }
}
const bom = correr(pista, carro, comPerfil(linha))

describe("pista do protótipo", () => {
  it("fecha a volta, tem ~1,8 km e seis curvas de raios diferentes", () => {
    expect(pista.comprimento).toBeGreaterThan(1600)
    expect(pista.comprimento).toBeLessThan(2200)
    const n = pista.n - 1
    expect(Math.hypot(pista.x[n] - pista.x[0], pista.y[n] - pista.y[0])).toBeLessThan(1.5)
    const nomes = new Set(pista.curvas.map((c) => c.nome.replace(" (saída)", "")))
    expect(nomes.size).toBe(6)
    expect(new Set(pista.curvas.map((c) => c.raio)).size).toBeGreaterThanOrEqual(5)
  })

  it("projeta um ponto de volta na distância e no lado certos", () => {
    const i = pista.curvas[0].ini + 10
    const p = projetar(pista, pista.x[i] - Math.sin(pista.rumo[i]) * 3, pista.y[i] + Math.cos(pista.rumo[i]) * 3)
    expect(p.i).toBe(i)
    expect(p.lado).toBeCloseTo(3, 1)
  })
})

describe("critérios do PROMPT-V4", () => {
  it("o piloto bom fecha voltas limpas e iguais", () => {
    expect(bom.tempos).toHaveLength(2)
    expect(bom.invalidas).toBe(0)
    expect(bom.erros).toEqual([])
    expect(Math.abs(bom.tempos[0] - bom.tempos[1])).toBeLessThan(0.05)
  })

  it("existe linha de corrida: na mesma velocidade, a linha ganha do meio da pista", () => {
    // os dois no mesmo ritmo de pneu (88% do limite): só o traçado muda
    const l = correr(pista, carro, comPerfil(linha, { fator: 0.88 }))
    const m = correr(pista, carro, comPerfil(meio, { fator: 0.88 }))
    expect(l.invalidas).toBe(0)
    // 2,4% com o pneu antigo; com mais aderência o meio perde menos (1,4%, ~0,7 s por
    // volta). O PROMPT-V4 pede só que as duas trajetórias deem tempos diferentes.
    expect(m.melhor / l.melhor).toBeGreaterThan(1.01)
  })

  it("o ponto de freada vale tempo: cedo perde, tarde sai da pista, o melhor fica no meio", () => {
    // com a asa (rodada 5) o carro freia mais: a faixa varrida subiu junto. Com a linha de
    // menor curvatura (05/12) a curva aguenta mais: 22 m/s² ainda fica na pista, 24 sai
    const freadas = [8, 11, 14, 16, 18, 20, 22, 24]
    const tempos = freadas.map((f) => correr(pista, carro, comPerfil(linha, { freada: f })))
    const t = tempos.map((r) => r.melhor + r.invalidas * 100) // volta que não vale não conta
    const melhor = t.indexOf(Math.min(...t))
    expect(melhor).toBeGreaterThan(0)
    expect(melhor).toBeLessThan(freadas.length - 1)
    expect(tempos[0].melhor - tempos[melhor].melhor).toBeGreaterThan(1)        // cedo demais: mais de 1 s
    expect(tempos[freadas.length - 1].invalidas).toBeGreaterThan(0)           // tarde demais: sai
  })

  it("nunca frear perde feio (é o que o jogo antigo premiava com ouro)", () => {
    const r = correr(pista, carro, { trajeto: meio, alvo: () => 999 })
    // contra o piloto mais rápido: até 05/12 era o de 92% (`bom`); com o piloto da C1 o teto
    // é o de 100%, que fecha limpo (sem freio, 14,7% contra o de 92% e 16,7% contra este)
    const teto = correr(pista, carro, comPerfil(linha, { fator: 1 }))
    expect(teto.invalidas).toBe(0)
    // com a área de escape asfaltada (17/12) quem não freia abre no asfalto em vez de ir para a
    // grama: perde ~4% (era 15%), como na F1 de hoje; quem segura é a regra do limite da pista,
    // que invalida todas as voltas dele
    expect(r.melhor / teto.melhor).toBeGreaterThan(1.03)
    expect(r.invalidas).toBe(r.tempos.length)
    expect(r.erros).toContain("limite")
  })

  it("o autopiloto simples (meio da pista, freia a 90 antes das fechadas) fica claramente atrás", () => {
    const simples: Piloto = {
      trajeto: meio,
      alvo: (_w, i) => {
        for (const c of pista.curvas) {
          const ate = (c.ini - i + pista.n) % pista.n
          if (c.raio < 100 && (ate < 200 || (i >= c.ini && i <= c.fim))) return 90 / 3.6
        }
        return 999
      },
    }
    const r = correr(pista, carro, simples)
    expect(r.melhor / bom.melhor).toBeGreaterThan(1.1)
  })
})

describe("deriva é estado físico", () => {
  // em curva a 90 km/h, um puxão de 0,13 s no freio de mão solta a traseira (ele trava a roda e
  // raspa, RODA em carro.ts: o puxão de 0,2 s de antes já deixava o carro rodado)
  function derrapar(depois: (b: number) => { volante: number; gas: number; tc?: boolean }, vx = 25) {
    const c = novoCarro(carro); c.vx = vx
    for (let i = 0; i < 2 * HZ; i++) passoCarro(c, { volante: 0.5, gas: 0.3, freio: 0, mao: false }, ASFALTO)
    for (let i = 0; i < 0.13 * HZ; i++) passoCarro(c, { volante: 0.8, gas: 0, freio: 0, mao: true }, ASFALTO)
    const inicio = deriva(c)
    let max = 0
    for (let i = 0; i < 4 * HZ; i++) {
      const cmd = depois(deriva(c))
      passoCarro(c, { ...cmd, freio: 0, mao: false }, ASFALTO)
      max = Math.max(max, Math.abs(deriva(c)))
    }
    return { inicio, max, fim: deriva(c), v: velocidade(c) * 3.6 }
  }

  it("sem controle de tração, numa curva lenta, pé no fundo roda o carro e gás dosado segura", () => {
    // a 50 km/h (2ª marcha, torque alto); com a asa, a 90 km/h o motor já não solta a traseira
    const fundo = derrapar(() => ({ volante: 0.8, gas: 1, tc: false }), 50 / 3.6)
    expect(Math.abs(fundo.inicio)).toBeGreaterThan(0.05)
    expect(fundo.max).toBeGreaterThan(1.2) // o mesmo limite de "rodou" do motivo() em mundo.ts
    const dosado = derrapar(() => ({ volante: 0.8, gas: 0.6, tc: false }), 50 / 3.6)
    expect(dosado.max).toBeLessThan(0.6)
  })

  it("contraesterçar e dosar o gás salva, sem perder o embalo", () => {
    const r = derrapar((b) => ({ volante: Math.max(-1, Math.min(1, b * 3)), gas: 0.3 }))
    expect(r.max).toBeLessThan(0.6)
    expect(Math.abs(r.fim)).toBeLessThan(0.05)
    expect(r.v).toBeGreaterThan(90)
  })

  it("com todas as ajudas, segurar o freio de mão demais roda; um toque só solta a traseira", () => {
    const puxar = (dur: number) => {
      const c = novoCarro(carro); c.vx = 80 / 3.6
      const ct = novoControle()
      let max = 0
      for (let i = 0; i < 3.5 * HZ; i++) {
        const t = i / HZ
        const teclas = { esq: t < 0.2 + dur, dir: false, gas: t > 0.2 + dur, freio: false, mao: t > 0.2 && t < 0.2 + dur }
        passoCarro(c, lerTeclas(ct, teclas, c, AJUDAS_PADRAO, 1 / HZ), ASFALTO)
        max = Math.max(max, Math.abs(deriva(c)))
      }
      return { max, fim: Math.abs(deriva(c)) }
    }
    const toque = puxar(0.2), longo = puxar(0.7)
    expect(toque.max).toBeGreaterThan(0.15)       // a traseira sai
    expect(toque.max).toBeLessThan(0.6)           // e a ajuda segura
    expect(toque.fim).toBeLessThan(0.05)
    expect(longo.max).toBeGreaterThan(Math.PI / 2) // segurou demais: rodou
  })

  it("no teclado, soltar a direção deixa a ajuda de contraesterço segurar", () => {
    const c = novoCarro(carro); c.vx = 25
    for (let i = 0; i < 2 * HZ; i++) passoCarro(c, { volante: 0.5, gas: 0.3, freio: 0, mao: false }, ASFALTO)
    for (let i = 0; i < 0.13 * HZ; i++) passoCarro(c, { volante: 0.8, gas: 0, freio: 0, mao: true }, ASFALTO)
    const ct = novoControle()
    ct.volante = 0.8
    let max = 0
    for (let i = 0; i < 4 * HZ; i++) {
      passoCarro(c, lerTeclas(ct, { esq: false, dir: false, gas: false, freio: false, mao: false }, c, AJUDAS_PADRAO, 1 / HZ), ASFALTO)
      max = Math.max(max, Math.abs(deriva(c)))
    }
    expect(max).toBeLessThan(Math.PI / 2)
    expect(Math.abs(deriva(c))).toBeLessThan(0.05)
  })
})

describe("erro legível e fantasma", () => {
  it("cada saída tem um motivo, e entrar rápido demais no grampo é a frente que não vira", () => {
    const r = correr(pista, carro, { trajeto: meio, alvo: () => 999 })
    expect(r.erros[0]).toBe("frente")
    for (const e of r.erros) expect(TEXTO_ERRO[e as keyof typeof TEXTO_ERRO]).toBeTruthy()
    const c = novoCarro(carro); c.travouF = true
    expect(motivo(c)).toBe("travou")
  })

  it("o fantasma refaz a melhor volta e o delta contra ele fica perto de zero", () => {
    const w = novoMundo(pista, carro, bom.mundo.fantasma)
    const pil = comPerfil(linha)
    let maxDelta = 0, maxDist = 0
    for (let q = 0; q < 90 * HZ && w.voltas.length < 2; q++) {
      passoMundo(w, comandar(w, pil))
      const d = deltaFantasma(w)
      if (w.voltas.length === 1 && d !== null) {
        maxDelta = Math.max(maxDelta, Math.abs(d))
        const p = poseDoFantasma(w.fantasma!, w.t - w.voltaIni!)
        if (p) maxDist = Math.max(maxDist, Math.hypot(p.x - w.carro.x, p.y - w.carro.y))
      }
    }
    expect(bom.mundo.fantasma!.tempo).toBeCloseTo(bom.melhor, 5)
    expect(maxDelta).toBeLessThan(0.1)
    expect(maxDist).toBeLessThan(3)
  })
})
