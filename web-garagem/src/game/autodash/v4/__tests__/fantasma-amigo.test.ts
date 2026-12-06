// E1 (06-online-host.md, prompt A): o fantasma de amigo vai e volta pelo texto compacto sem
// perder precisão, cabe no limite e recusa link estragado sem lançar exceção.
import { describe, expect, it } from "vitest"
import { CARRO_PADRAO } from "../carros"
import { FANTASMA_HZ, type Fantasma } from "../mundo"
import { carroDaFisica, codificar, decodificar, desafioNoEndereco } from "../online/fantasma-amigo"
import { deltaContra } from "../online/desafio"
import { FISICA } from "../salvos"
import { ACERTO_PADRAO } from "../acertos"

/** Volta sintética parecida com uma de verdade: oval de ~4,4 km, 100 s, com ruído de pilotagem. */
function voltaDe(segundos: number): Fantasma {
  const n = Math.round(segundos * FANTASMA_HZ) + 1
  const f: Fantasma = { tempo: segundos, x: [], y: [], psi: [], s: [] }
  let s = 0
  for (let i = 0; i < n; i++) {
    const t = i / FANTASMA_HZ, a = (t / segundos) * 2 * Math.PI
    const r = 700 + 3 * Math.sin(t * 1.7) + 0.4 * Math.sin(t * 13)
    f.x.push(r * Math.cos(a) + 0.013 * i); f.y.push(r * Math.sin(a) * 0.6)
    f.psi.push(a + Math.PI / 2 + 0.05 * Math.sin(t * 2.3))
    s += 44 + 8 * Math.sin(t / 3); f.s.push(s / FANTASMA_HZ)
  }
  return f
}

const META = { nome: "GUI", pista: "serra-longa", idFisica: ACERTO_PADRAO.def.id }

describe("fantasma de amigo: formato compacto", () => {
  it("volta de 100 s: até 5 cm em posição, 0,5° em rumo e até 40 KB", async () => {
    const f = voltaDe(100)
    const texto = await codificar(f, META)
    const corpo = JSON.stringify({ dados: texto })
    console.info(`[E1] fantasma de 100 s (${f.x.length} amostras): ${texto.length} caracteres; corpo ${corpo.length} bytes`)
    expect(corpo.length).toBeLessThanOrEqual(40_000)
    const lido = await decodificar(texto)
    expect(lido.ok).toBe(true)
    if (!lido.ok) return
    const g = lido.desafio.fantasma
    let ep = 0, er = 0
    for (let i = 0; i < f.x.length; i++) {
      ep = Math.max(ep, Math.hypot(g.x[i] - f.x[i], g.y[i] - f.y[i]), Math.abs(g.s[i] - f.s[i]))
      er = Math.max(er, Math.abs(g.psi[i] - f.psi[i]))
    }
    console.info(`[E1] erro máximo: posição ${(ep * 100).toFixed(2)} cm, rumo ${(er * 180 / Math.PI).toFixed(3)}°`)
    expect(ep).toBeLessThanOrEqual(0.05)
    expect(er * 180 / Math.PI).toBeLessThanOrEqual(0.5)
    expect(lido.desafio.nome).toBe("GUI")
    expect(lido.desafio.pista.id).toBe("serra-longa")
    expect(lido.desafio.carro).toBe(CARRO_PADRAO)
    expect(lido.desafio.acerto).toBe(CARRO_PADRAO.acertos[0])
    expect(lido.desafio.tempo).toBe(100)
  })

  it("link truncado, enorme, adulterado ou de outra física: recusa com mensagem, sem lançar", async () => {
    const texto = await codificar(voltaDe(60), META)
    const ruins = [
      "", texto.slice(0, texto.length / 2), "x".repeat(50_000), texto.replace(/[a-m]/g, "Z"), "!!!",
      await codificar(voltaDe(60), { ...META, pista: "nao-existe" }),
      await codificar(voltaDe(60), { ...META, idFisica: "carro-que-nao-existe" }),
    ]
    for (const r of ruins) {
      const lido = await decodificar(r)
      expect(lido.ok).toBe(false)
      if (!lido.ok) expect(lido.erro.length).toBeGreaterThan(5)
    }
    // outra FISICA: monta o texto à mão com f diferente
    const json = new TextEncoder().encode(JSON.stringify({ v: 1, f: FISICA + 1, pista: "serra-longa", carro: META.idFisica, nome: "A", tempo: 10_000, x: [], y: [], p: [], s: [] }))
    const buf = await new Response(new Blob([json]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer()
    const b64 = btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
    const lido = await decodificar(b64)
    expect(lido.ok).toBe(false)
    if (!lido.ok) expect(lido.erro).toMatch(/física/)
  })

  it("carro pelo id da física e endereço", () => {
    expect(carroDaFisica(ACERTO_PADRAO.def.id)?.carro).toBe(CARRO_PADRAO)
    expect(carroDaFisica("nada")).toBeNull()
    expect(desafioNoEndereco("?desafio=ABC234", "")).toEqual({ codigo: "ABC234" })
    expect(desafioNoEndereco("", "#d=abc")).toEqual({ texto: "abc" })
    expect(desafioNoEndereco("?x=1", "")).toBeNull()
  })

  it("delta contra o fantasma do amigo", () => {
    const f = voltaDe(30)
    // eu passo no ponto do amigo da amostra 200 (10 s dele) com 10,5 s: 0,5 s atrás
    const w = { voltaIni: 0, t: 10.5, proj: { s: f.s[200] } } as unknown as Parameters<typeof deltaContra>[1]
    expect(deltaContra(f, w)).toBeCloseTo(0.5, 5)
  })
})
