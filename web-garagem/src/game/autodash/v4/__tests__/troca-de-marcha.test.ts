// A troca de marcha de piloto de verdade (dono, 24/12: "se for no sequencial, dependendo do carro
// ele pode trocar no câmbio pique sequencial ou no volante tb"): cada carro com o seu jeito, a
// mão que chega à alavanca antes do engate e volta sem atravessar o volante, a borboleta certa
// para subir e reduzir, o tranco do corpo, o orçamento da cabine e nada novo por quadro.
import { beforeAll, describe, expect, it } from "vitest"
import { type Group, Mesh, type Object3D, Vector3 } from "three"
import { type CabineViva, animarCabine, montarCabine, posarCabine } from "../cabine3d"
import { novoCarro } from "../carro"
import { GARAGEM } from "../carros"
import { montarCarro } from "../modelo"
import { type PilotoVivo, animarPiloto } from "../piloto3d"
import { PISTA_TESTE, montarPista } from "../pista"
import type { Cena3D } from "../render3d"
import { JEITO_DE_TROCAR, TROCA, type Jeito, jeitoDe, jeitoDoCarro, passoDaTroca } from "../troca3d"
import { visualDeFabrica } from "../visual"
import { CENAS_ANIMACAO, VitrineAnimacoes } from "../vitrine-animacoes"

beforeAll(() => {
  const base = { createImageData: (width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }), putImageData() {}, createLinearGradient: () => ({ addColorStop() {} }), measureText: () => ({ width: 10 }) }
  const ctx = new Proxy(base as Record<string, unknown>, { get: (o, k) => (k in o ? o[k as string] : () => {}), set: () => true })
  ;(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) }
})

const DT = 1 / 60
const def = (id: string) => GARAGEM.find((x) => x.id === id)!.def
/** As malhas que desenham (visíveis, com os pais visíveis) e os triângulos delas. */
function desenhos(g: Object3D) {
  let n = 0, t = 0, todas = 0
  const ver = (o: Object3D, vis: boolean) => {
    const v = vis && o.visible
    if (o instanceof Mesh) { todas++; if (v) { n++; t += (o.geometry.index?.count ?? o.geometry.getAttribute("position").count) / 3 } }
    for (const f of o.children) ver(f, v)
  }
  ver(g, true)
  return { n, t, todas }
}

/**
 * A cabine do carro `id` trocando nas marchas `plano` ([s, marcha], em ordem), com `ax` e o volante
 * girando devagar; `ver` olha cada quadro.
 */
function trocarNaCabine(id: string, plano: [number, number][], ate: number, ver: (st: CabineViva, t: number) => void, jeito: Jeito | null = null, ax = 4) {
  const d = def(id), g = montarCabine(d), c = novoCarro(d), st = g.userData.viva as CabineViva
  c.cambio.marcha = plano[0][1]
  for (let k = 0; k * DT < ate; k++) {
    const t = k * DT
    for (const [quando, m] of plano) if (t >= quando) c.cambio.marcha = m
    c.ax = ax
    st.volante.rotation.x = -0.6 * Math.sin(t * 0.8)
    animarCabine(g, c, DT, true, jeito)
    ver(st, t)
  }
  return { g, st }
}

describe("o jeito de trocar de cada carro", () => {
  it("todo carro da garagem tem o seu; protótipo na borboleta; o H só no Manual com embreagem dos carros de rua", () => {
    for (const c of GARAGEM) {
      expect(JEITO_DE_TROCAR[c.id], c.id).toBeDefined()
      expect(jeitoDoCarro(c.def)).toBe(JEITO_DE_TROCAR[c.id])
      for (const a of c.acertos) expect(jeitoDoCarro(a.def), `${c.id} ${a.id}`).toBe(JEITO_DE_TROCAR[c.id])
      if (c.classe === "prototipo") expect(jeitoDoCarro(c.def)).toBe("borboleta")
      expect(jeitoDe(c.def, true)).toBe(c.classe === "rua" ? "h" : JEITO_DE_TROCAR[c.id])
      expect(jeitoDe(c.def, false)).not.toBe("h")
    }
    // dos dois jeitos, para todo lado
    expect(new Set(Object.values(JEITO_DE_TROCAR)).size).toBe(2)
  })

  it("os tempos da vida real: o tranco da alavanca ~0,08–0,12 s, a borboleta em menos de 0,2 s", () => {
    expect(TROCA.alavanca.tranco).toBeGreaterThanOrEqual(0.08); expect(TROCA.alavanca.tranco).toBeLessThanOrEqual(0.12)
    const B = TROCA.borboleta
    expect(B.puxa + B.segura + B.solta).toBeLessThan(0.2)
    const ida = TROCA.alavanca.ida + TROCA.alavanca.tranco + TROCA.alavanca.centro + TROCA.alavanca.espera + TROCA.alavanca.volta
    expect(ida).toBeGreaterThanOrEqual(0.3); expect(ida).toBeLessThanOrEqual(1)
  })
})

describe("a alavanca sequencial por dentro", () => {
  it("a mão chega à manopla antes do engate, puxa para trás subindo e volta ao aro sem atravessar o volante", () => {
    let antesDaBola = 0, atravessa = -Infinity, pior = 0, puxou = 0, voltou = Infinity
    let antes: Vector3 | null = null
    const bola = new Vector3(), ref = new Vector3()
    trocarNaCabine("raijin", [[0, 2], [0.5, 3]], 2, (st, t) => {
      bola.copy(st.bolaAgora).add(st.sobreBola)
      // a alavanca só sai do meio com a mão nela
      if (Math.abs(st.troca.alavanca) > 0.02) antesDaBola = Math.max(antesDaBola, st.mao[1].distanceTo(bola))
      puxou = Math.max(puxou, st.troca.alavanca)
      // o aro fica no plano x = 0 da coluna: a mão nunca passa para trás dele
      atravessa = Math.max(atravessa, st.mao[1].x, st.mao[0].x)
      if (antes) pior = Math.max(pior, st.mao[1].distanceTo(antes) / DT)
      antes = st.mao[1].clone()
      if (t > 1.6) { ref.copy(st.pega[1]).applyAxisAngle(new Vector3(1, 0, 0), st.volante.rotation.x); voltou = Math.min(voltou, st.mao[1].distanceTo(ref)) }
    })
    expect(antesDaBola).toBeLessThan(0.01)
    expect(puxou).toBeGreaterThan(0.95) // subindo: para trás (+)
    expect(atravessa).toBeLessThanOrEqual(1e-6)
    expect(pior).toBeLessThan(3.5) // m/s: mão de gente, sem pulo
    expect(voltou).toBeLessThan(1e-6)
  })

  it("nas reduções seguidas da freada a mão fica na alavanca e dá os toques (para a frente)", () => {
    let toques = 0, antes = 0, saiu = false, chegou = false, empurrou = 0
    trocarNaCabine("raijin", [[0, 5], [0.3, 4], [0.75, 3], [1.2, 2]], 2.4, (st, t) => {
      const a = st.troca.alavanca
      if (a < -0.95 && antes >= -0.95) toques++
      antes = a; empurrou = Math.min(empurrou, a)
      if (st.troca.rumo >= 1) chegou = true
      // entre a primeira chegada e o último toque a mão não volta ao aro
      if (chegou && t < 1.35 && st.troca.rumo < 0.99) saiu = true
    }, null, -9)
    expect(toques).toBe(3)
    expect(empurrou).toBeLessThan(-0.95)
    expect(saiu).toBe(false)
  })

  it("o H (Manual com embreagem) passa pelo neutro e a alavanca fica na marcha", () => {
    const d = def("raijin"), g = montarCabine(d), c = novoCarro(d), st = g.userData.viva as CabineViva
    c.cambio.comEmbreagem = true; c.cambio.marcha = 1
    let passouNoMeio = false
    for (let k = 0; k < 90; k++) {
      if (k === 10) c.cambio.marcha = 2
      animarCabine(g, c, DT, true)
      if (k > 10 && Math.abs(st.troca.alavanca) < 0.05) passouNoMeio = true
    }
    expect(st.troca.jeito).toBe("h")
    expect(passouNoMeio).toBe(true)
    expect(st.troca.alavanca).toBe(1) // a 2ª: para trás
    expect(st.troca.lado).toBe(-1) // à esquerda
  })
})

describe("a borboleta no volante", () => {
  it("a direita sobe, a esquerda reduz; as mãos não saem do aro e as borboletas giram com o volante", () => {
    let dir = 0, esq = 0, rumo = 0, esqNaSubida = 0, dirNaReducao = 0
    const { st } = trocarNaCabine("carcara", [[0, 3], [0.3, 4], [0.8, 3]], 1.3, (s, t) => {
      rumo = Math.max(rumo, s.troca.rumo)
      if (t < 0.8) { dir = Math.max(dir, s.troca.borboleta[1]); esqNaSubida = Math.max(esqNaSubida, s.troca.borboleta[0]) }
      else { esq = Math.max(esq, s.troca.borboleta[0]); dirNaReducao = Math.max(dirNaReducao, s.troca.borboleta[1]) }
    })
    expect(dir).toBeGreaterThan(0.95); expect(esqNaSubida).toBe(0)
    expect(esq).toBeGreaterThan(0.95); expect(dirNaReducao).toBe(0)
    expect(rumo).toBe(0)
    expect(st.troca.cliques).toBe(2)
    expect(st.borboletas[0].visible && st.borboletas[1].visible).toBe(true)
    // presas no volante: o giro dele as leva junto
    expect(st.borboletas[1].parent).toBe(st.volante)
  })

  it("o clique é visível: a ponta da borboleta vem para o piloto e volta", () => {
    let maior = 0
    const { st } = trocarNaCabine("zenite", [[0, 2], [0.2, 3]], 0.8, (s) => { maior = Math.max(maior, Math.abs(s.borboletas[1].rotation.y)) })
    expect(maior).toBeGreaterThan(0.25)
    expect(st.borboletas[1].rotation.y).toBeCloseTo(0, 9)
  })
})

describe("o corpo sente a troca", () => {
  it("para trás subindo com aceleração, para a frente reduzindo na freada, sem pulo", () => {
    const tranco = (subida: boolean, ax: number) => {
      let pico = 0, pior = 0, antes = 0
      trocarNaCabine("carcara", subida ? [[0, 3], [0.2, 4]] : [[0, 4], [0.2, 3]], 1.2, (st) => {
        const x = st.troca.tranco
        if (Math.abs(x) > Math.abs(pico)) pico = x
        pior = Math.max(pior, Math.abs(x - antes) / DT); antes = x
      }, null, ax)
      return { pico, pior }
    }
    const sobe = tranco(true, 6), reduz = tranco(false, -12)
    expect(sobe.pico).toBeLessThan(-0.3); expect(sobe.pico).toBeGreaterThan(-1.1)
    expect(reduz.pico).toBeGreaterThan(0.5); expect(reduz.pico).toBeLessThan(1.2)
    // uma mola: a posição não pula; a velocidade sai do impulso (pico × 2π × 2,5 Hz / ~0,52, ≤ ~30 por unidade)
    expect(Math.max(sobe.pior, reduz.pior)).toBeLessThan(32)
  })
})

describe("o orçamento e o quadro", () => {
  it("cada cabine desenha em 10 chamadas no máximo (12 com o que fica escondido) e menos de 2 mil triângulos", () => {
    const medidas: string[] = []
    for (const c of GARAGEM) {
      const g = montarCabine(c.def), car = novoCarro(c.def)
      animarCabine(g, car, DT, true)
      const m = desenhos(g)
      medidas.push(`${c.id} ${m.n}/${m.todas} ${m.t}`)
      expect(m.n, c.id).toBeLessThanOrEqual(10)
      expect(m.todas, c.id).toBeLessThanOrEqual(12)
      expect(m.t, c.id).toBeLessThan(2000)
      // forçando o outro jeito (a vitrine), continua no orçamento
      for (const j of ["alavanca", "borboleta"] as const) { animarCabine(g, car, DT, true, j); expect(desenhos(g).n, `${c.id} ${j}`).toBeLessThanOrEqual(10) }
    }
    if (process.env.MOSTRAR) console.info(`cabines (chamadas/malhas triângulos): ${medidas.join(" · ")}`)
  })

  it("o carro do jogador e o rival seguem no orçamento (o piloto de fora não ganhou peça)", () => {
    for (const id of ["raijin", "carcara", "zenite"]) {
      const d = def(id), g = montarCarro(d, visualDeFabrica(id), "rival"), c = novoCarro(d), antes = desenhos(g)
      for (let k = 0; k < 40; k++) { c.cambio.marcha = 2 + (k > 20 ? 1 : 0); animarPiloto(g, c, 0.1, 0.02, DT, true, true) }
      expect(desenhos(g)).toEqual(antes)
    }
  })

  it("nada novo por quadro: o relógio da troca, a cabine e o piloto não criam objetos", () => {
    for (const f of [passoDaTroca, animarCabine, posarCabine]) expect(f.toString(), f.name).not.toMatch(/\bnew\s|\.clone\(|\[\s*\]|=>\s*\(\{/)
    // e os objetos que o quadro mexe são sempre os mesmos
    const { st } = trocarNaCabine("raijin", [[0, 2], [0.2, 3]], 0.3, () => {})
    const m = st.mao[1], p = st.maos[1].position
    for (let k = 0; k < 30; k++) animarCabine(st.coluna.parent as Group, { def: st.def, cambio: { ...novoCarro(st.def).cambio, marcha: 3 + (k % 2) }, ax: 0 }, DT, true)
    expect(st.mao[1]).toBe(m); expect(st.maos[1].position).toBe(p)
  })
})

describe("o piloto de fora e os rivais", () => {
  const montar = (id: string) => { const d = def(id); return { g: montarCarro(d, visualDeFabrica(id), "jogador"), c: novoCarro(d) } }
  it("no automático o GT moderno troca na borboleta (sem sair do aro) e o de rua vai à alavanca", () => {
    const rodar = (id: string) => {
      const { g, c } = montar(id)
      let v: PilotoVivo | null = null
      for (let k = 0; k < 4 / DT; k++) { c.cambio.marcha = 1 + (Math.floor((k * DT) / 0.9) % 4); v = animarPiloto(g, c, 0, 0, DT, true, true) }
      return v!
    }
    const gt = rodar("carcara"), rua = rodar("raijin")
    expect(gt.cliques).toBeGreaterThan(3); expect(gt.trocas).toBe(0)
    expect(rua.trocas).toBeGreaterThan(2); expect(rua.cliques).toBe(0)
  })
})

describe("as cenas da vitrine", () => {
  it("'Sequencial na alavanca' e 'Borboleta no volante': de dentro, com o jeito forçado, trocando para cima e para baixo", () => {
    const p = montarPista(PISTA_TESTE, { boxes: true })
    const c = {
      olharDe: null, desenharRivais() {}, desenhar() {}, desenharBox() {}, mostrarPodio() {}, esconderPodio() {}, luzesLargada() {}, reiniciarGrade() {}, limparDestrocos() {}, sentir() {},
      modoCamera: 0, volanteNaMao: null as number | null, trocaForcada: null as Jeito | null,
    }
    const hud = { canvas: { width: 800, height: 600 }, clearRect() {}, fillRect() {}, fillText() {} } as unknown as CanvasRenderingContext2D
    const v = new VitrineAnimacoes(p, c as unknown as Cena3D, def("raijin"), visualDeFabrica("raijin"), null)
    for (const [id, jeito] of [["alavanca", "alavanca"], ["borboleta", "borboleta"]] as const) {
      v.trocar(CENAS_ANIMACAO.findIndex((x) => x.id === id))
      expect(c.modoCamera).toBe(3)
      expect(c.trocaForcada).toBe(jeito)
      let sobe = 0, reduz = 0, antes = v.carro.cambio.marcha
      for (let k = 0; k < 30 * 10; k++) {
        v.quadro(1 / 30, hud)
        const m = v.carro.cambio.marcha
        if (m > antes) sobe++
        if (m < antes) reduz++
        antes = m
      }
      expect(sobe, id).toBeGreaterThan(1); expect(reduz, id).toBeGreaterThan(1)
    }
    v.sair()
    expect(c.trocaForcada).toBeNull()
  })
})
