// O HUD enxuto do celular (dono, 28/12: "o HUD no celular tá EXTREMAMENTE poluído"): uma faixa só
// no alto à esquerda, uma mensagem por vez no meio, o carrinho do estado só com problema e, no
// computador, nada muda.
import { describe, expect, it } from "vitest"
import { CARRO_TESTE, novoCarro } from "../carro"
import { CARROS } from "../carros"
import { AJUDAS_PADRAO } from "../controle"
import { NOME_ACAO } from "../controles"
import { novoDano } from "../dano"
import { type EstadoHud, desenharHud, linhasDaFaixa } from "../hud"
import { carroComProblema, desenharEstado, vistaDoCarro } from "../hud-estado"
import { ORDEM_DO_CENTRO, hudCompacto, mensagemDoCentro } from "../hud-zoom"
import { novoMundo } from "../mundo"
import { PISTA_TESTE, montarPista } from "../pista"
import { PNEU_GASTO, novoPneu } from "../pneus"
import { novosSetores } from "../setores"

/** Um contexto de mentira que guarda os textos escritos. */
function contexto() {
  const textos: string[] = [], chamadas: string[] = []
  const x = new Proxy({ canvas: { clientWidth: 640 } } as Record<string, unknown>, {
    get: (alvo, k: string) => k in alvo ? alvo[k]
      : k === "measureText" ? (t: string) => ({ width: t.length * 7 })
      : k === "createRadialGradient" || k === "createLinearGradient" ? () => ({ addColorStop: () => {} })
      : (...a: unknown[]) => { chamadas.push(k); if (k === "fillText") textos.push(String(a[0])); return a },
    set: () => true,
  }) as unknown as CanvasRenderingContext2D
  return { x, textos, chamadas }
}

const pista = montarPista(PISTA_TESTE)
function estado(mais: Partial<EstadoHud> = {}): EstadoHud {
  return {
    ajudas: AJUDAS_PADRAO, fantasmaLigado: false, pausado: false, ajuda: false, fps: null, msPorQuadro: 0, teclas: null,
    rotulos: NOME_ACAO, aviso: null, telemetria: null, setores: novosSetores(pista.comprimento), fimVolta: null, controle: false,
    rivais: [], largada: null, carro: "teste", vizinhos: null,
    posicoes: [{ texto: "11 KATO", m: 21, eu: false }, { texto: "VOCÊ", m: 0, eu: true }, { texto: "7 ROCHA", m: -7, eu: false }, { texto: "22 VIDAL", m: -14, eu: false }],
    ...mais,
  }
}

describe("o HUD enxuto do celular", () => {
  it("vale no toque e só nele", () => {
    expect(hudCompacto(206)).toBe(true)
    expect(hudCompacto(0)).toBe(false)
    expect(hudCompacto(undefined)).toBe(false)
  })

  it("o meio mostra uma mensagem por vez: o semáforo ganha do DRS, que ganha do engenheiro", () => {
    expect(mensagemDoCentro({})).toBeNull()
    expect(mensagemDoCentro({ largada: true, drs: true, engenheiro: true })).toBe("largada")
    expect(mensagemDoCentro({ drs: true, engenheiro: true })).toBe("drs")
    expect(mensagemDoCentro({ erro: true, volta: true, drs: true })).toBe("erro")
    expect(ORDEM_DO_CENTRO[0]).toBe("largada")
  })

  it("a faixa do alto: posição, volta e tempo numa linha; na outra só a melhor e os vizinhos", () => {
    const [l1, l2] = linhasDaFaixa({ invalida: false, melhor: 62.5 }, 12.345, {
      placar: { posicao: 2, total: 4, volta: "1/3", ultima: false, penal: 0 },
      vizinhos: { frente: { nome: "KATO", m: 21 }, tras: { nome: "ROCHA", m: 7 } },
    }, null)
    expect(l1.map((p) => p.texto)).toEqual(["P2/4", "V1/3", "0:12,345"])
    expect(l2.map((p) => p.texto)).toEqual(["MELHOR 1:02,500", "▲ KATO 21 m", "▼ ROCHA 7 m"])
    // sem a corrida, a posição sai da ordem dos rivais; longe, os vizinhos somem
    const [m1, m2] = linhasDaFaixa({ invalida: true, melhor: null }, 5, {
      posicoes: [{ texto: "A", m: 3, eu: false }, { texto: "VOCÊ", m: 0, eu: true }],
      vizinhos: { frente: { nome: "A", m: 900 }, tras: null },
    }, -0.4)
    expect(m1.map((p) => p.texto)).toEqual(["P2/2", "0:05,000", "−0,40"])
    expect(m2.map((p) => p.texto)).toEqual(["VOLTA INVÁLIDA"])
  })

  it("no toque não desenha o bloco grande do alto (setores, meta, última, a classificação inteira) nem o vento grande", () => {
    const w = novoMundo(pista, CARRO_TESTE)
    w.vento = true
    const toque = contexto(), pc = contexto()
    desenharHud(toque.x, 640, 360, w, estado({ toque: 206, zoom: 1.35 }), false, null)
    desenharHud(pc.x, 1920, 1080, w, estado(), false, null)
    expect(pc.textos).toContain("ATÉ A LINHA")
    expect(pc.textos.some((t) => t.startsWith("ÚLTIMA"))).toBe(true)
    expect(pc.textos.some((t) => t.startsWith("VENTO"))).toBe(true)
    expect(toque.textos).toContain("P2/4")
    for (const fora of ["ATÉ A LINHA", "S1", "P1", "VOCÊ"]) expect(toque.textos).not.toContain(fora)
    expect(toque.textos.some((t) => t.startsWith("ÚLTIMA") || t.startsWith("META") || t.startsWith("VENTO"))).toBe(false)
  })

  it("no toque, com o semáforo aceso, a placa do DRS e o rival à frente não vão para o meio", () => {
    const w = novoMundo(pista, CARRO_TESTE)
    const e = estado({
      toque: 206, zoom: 1.35,
      largada: { t: 1, apaga: 4, apagouEm: null, acesas: 2, apagou: false, reacao: null },
      drs: { tom: "perto", texto: "DRS EM 90 m", dica: "abre depois da linha branca" },
      vizinhos: { frente: { nome: "ROCHA", m: 16 }, tras: null },
    })
    const toque = contexto()
    desenharHud(toque.x, 640, 360, w, e, false, null)
    expect(toque.textos).not.toContain("DRS EM 90 m")
    expect(toque.textos).not.toContain("abre depois da linha branca")
    // o rival à frente aparece uma vez só: na faixa do alto, não mais junto da velocidade
    expect(toque.textos.filter((t) => t === "▲ ROCHA 16 m").length).toBe(1)
    // apagado o semáforo, a placa ganha o meio, sem a dica comprida
    const depois = contexto()
    desenharHud(depois.x, 640, 360, w, { ...e, largada: null }, false, null)
    expect(depois.textos).toContain("DRS EM 90 m")
    expect(depois.textos).not.toContain("abre depois da linha branca")
  })
})

const carro = (id: string) => novoCarro(CARROS.find((c) => c.id === id)!.def)

describe("o carrinho do estado no HUD enxuto", () => {
  it("só com problema: carro novo e pneu frio da saída não contam; dano e roda torta contam", () => {
    const c = carro("kitsune"); c.dano = novoDano(); c.pneu = novoPneu("medio", PNEU_GASTO.volta, 1)
    expect(carroComProblema(vistaDoCarro(c)!)).toBe(false)
    const frio = carro("kitsune"); frio.pneu = novoPneu("medio")
    const vf = vistaDoCarro(frio)!
    expect(vf.avisos.every((a) => a.nivel === "frio")).toBe(true)
    expect(carroComProblema(vf)).toBe(false)
    c.dano.frente = 0.3
    expect(carroComProblema(vistaDoCarro(c)!)).toBe(true)
    const torta = carro("kitsune"); torta.dano = novoDano(); torta.dano.rodas = [0.3, 0, 0, 0]
    expect(carroComProblema(vistaDoCarro(torta)!)).toBe(true)
  })

  it("no toque não desenha o carro inteiro; no computador desenha sempre", () => {
    const c = carro("kitsune"); c.dano = novoDano(); c.pneu = novoPneu("medio", PNEU_GASTO.volta, 1)
    const toque = contexto(), pc = contexto()
    desenharEstado(toque.x, 640, 360, c, 1.35, true)
    desenharEstado(pc.x, 960, 540, c, 1)
    expect(toque.chamadas).not.toContain("roundRect")
    expect(pc.chamadas).toContain("roundRect")
    c.dano.esquerda = 0.6
    const batido = contexto()
    desenharEstado(batido.x, 640, 360, c, 1.35, true)
    expect(batido.chamadas).toContain("roundRect")
  })
})
