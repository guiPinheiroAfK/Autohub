// As pistas novas do estudo 19 (frente 1): Circuito do Centro, Autorama do Quarto e Garagem do
// Subsolo. A volta fecha, o piloto roda sem travar com um carro de cada classe, os rivais largam
// e andam sem se enroscar, nenhuma tem box, e o cenário cabe no orçamento do mais pesado de hoje.
import { Box3, InstancedMesh, Mesh, type Object3D, Points, Scene } from "three"
import { beforeAll, describe, expect, it } from "vitest"
import { jogadorQueOlha, montarCorrida, passoDoJogo } from "./apoio-corrida"
import { AMBIENTES, type Ambiente, ambienteDe } from "../ambiente"
import { ASFALTO, HZ } from "../carro"
import { CARROS } from "../carros"
import { montarCenario } from "../cenario"
import { DIA_DAS_PISTAS_NOVAS, desafioDe, diaDe, pistasDoDia, vespera } from "../desafio-do-dia"
import { DETALHES, Detalhes } from "../detalhes3d"
import { Entorno } from "../entorno3d"
import { superficie, temCalcada } from "../mundo"
import { HORA_FIXA, INTERIORES, type NomeAmbiente, PISTAS, type Pista, montarPista, pontoLateral, projetar } from "../pista"
import { FATORES, ritmoDe, tempoDoPiloto } from "../ritmo"
import { montarTerreno } from "../terreno"

const pontoXY = (p: Pista, i: number, lado: number): [number, number, number] => { const q = pontoLateral(p, i, lado); return [q.x, q.y, i] }

beforeAll(() => {
  const ctx = new Proxy({}, { get: (_t, k) => (k === "measureText" ? () => ({ width: 100 }) : k === "createRadialGradient" || k === "createLinearGradient" ? () => ({ addColorStop: () => {} }) : k === "createImageData" ? (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }) : () => {}), set: () => true })
  ;(globalThis as unknown as { document: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) }
})

/** Chamadas de desenho e triângulos da cena (a InstancedMesh vazia não desenha). */
function contar(s: Object3D) {
  let chamadas = 0, tri = 0
  s.traverse((o) => {
    if (!(o instanceof Mesh || o instanceof Points) || !o.visible) return
    const g = o.geometry, n = o instanceof InstancedMesh ? o.count : 1
    if (n === 0) return
    chamadas += Array.isArray(o.material) ? o.material.length : 1
    if (o instanceof Mesh) tri += ((g.index ? g.index.count : g.getAttribute("position").count) / 3) * n
  })
  return { chamadas, tri }
}

const NOVAS = [["centro", "cidade"], ["quarto", "quarto"], ["subsolo", "subsolo"]] as const
const ANTIGAS = ["proto-1", "serra-longa", "porto", "planalto", "litoral-longo", "internacional", "sertao"]

describe("pistas novas: o traçado", () => {
  for (const [id, amb] of NOVAS) it(`${id}: existe, fecha a volta, ambiente ${amb}, sem box`, () => {
    const d = PISTAS.find((q) => q.id === id)
    expect(d).toBeDefined()
    expect(d!.ambiente).toBe(amb)
    expect(AMBIENTES[amb]).toBeDefined()
    const p = montarPista(d!) // montarPista já recusa volta aberta e trecho cruzando trecho
    const n = p.n - 1
    expect(Math.hypot(p.x[n] - p.x[0], p.y[n] - p.y[0])).toBeLessThan(2)
    expect(p.comprimento).toBeGreaterThan(1200)
    expect(p.pit).toBeFalsy()
  })
})

describe("pistas novas: o piloto roda sem travar", () => {
  // um carro de cada classe, do piloto mais lento ao de 100% (tempoDoPiloto: NaN se travou ou cortou)
  // e o tempo é o da tabela (±0,05 s): os rivais e as medalhas saem dela
  for (const [id] of NOVAS) for (const carro of ["carcara", "zenite", "faisca"]) it(`${id}, ${carro}: volta válida a 60% e a 100%, igual à tabela`, () => {
    const p = montarPista(PISTAS.find((q) => q.id === id)!), def = CARROS.find((c) => c.id === carro)!.def
    const tab = ritmoDe(id, carro)!
    for (const k of [0, FATORES.length - 1]) {
      const t = tempoDoPiloto(p, def, FATORES[k])
      expect(Number.isFinite(t), `fator ${FATORES[k]}`).toBe(true)
      expect(Math.abs(t - tab[k]), `fator ${FATORES[k]}`).toBeLessThan(0.05)
    }
  })
})

describe("pistas novas: chão duro até o muro", () => {
  // a física só muda nelas: nas antigas, só o Porto tem calçada (a volta do piloto das antigas é a
  // de ritmo.test, que compara com a tabela de antes)
  it("cidade, quarto e subsolo têm calçada; das antigas só o Porto", () => {
    for (const d of PISTAS) expect(temCalcada(montarPista(d)), d.id).toBe(["porto", "centro", "quarto", "subsolo", "shibuya"].includes(d.id))
  })
  it("fora do asfalto, nas novas, a superfície é a do asfalto (não grama)", () => {
    for (const [id] of NOVAS) {
      const p = montarPista(PISTAS.find((q) => q.id === id)!), i = Math.round(p.n / 2)
      expect(superficie(p, projetar(p, ...pontoXY(p, i, p.meia + 0.8)), true)).toBe(ASFALTO)
    }
  })
})

describe("pistas novas: largada e rivais", () => {
  for (const [id] of NOVAS) it(`${id}: grade de 8 sem ninguém em cima de ninguém, e em 60 s todos andam sem travar`, () => {
    const p = montarPista(PISTAS.find((q) => q.id === id)!)
    const { rs, w } = montarCorrida(p, 7, "pareo", 3)
    const cs = [w.carro, ...rs.map((r) => r.carro)]
    for (let a = 0; a < cs.length; a++) for (let b = a + 1; b < cs.length; b++) expect(Math.hypot(cs[a].x - cs[b].x, cs[a].y - cs[b].y)).toBeGreaterThan(4)
    const cmd = jogadorQueOlha(p, 0.92, () => rs), longe: number[] = [], L = p.comprimento
    const ult = rs.map((r) => r.proj.s), anda = rs.map(() => 0)
    for (let q = 0; q < 60 * HZ; q++) {
      passoDoJogo(w, rs, p, cmd(w), longe)
      rs.forEach((r, k) => { let d = r.proj.s - ult[k]; if (d < -L / 2) d += L; if (d > L / 2) d -= L; anda[k] += d; ult[k] = r.proj.s })
    }
    for (const r of rs) expect(Number.isFinite(r.carro.x) && Number.isFinite(r.carro.y)).toBe(true)
    // pista travada de curva fechada: uns 1,4 km em 60 s saindo parado é uma volta e pouco
    for (const d of anda) expect(d).toBeGreaterThan(1000)
    expect(rs.filter((r) => r.guinchado)).toHaveLength(0)
  })
})

describe("pistas novas: o cenário cabe no orçamento", () => {
  it("chamadas e triângulos de cada uma ≤ os do cenário mais pesado de hoje", () => {
    const medir = (id: string) => {
      const p = montarPista(PISTAS.find((q) => q.id === id)!), s = new Scene()
      montarCenario(s, p, () => 0, ambienteDe(p), 0x4f7a38)
      return contar(s)
    }
    let maxC = 0, maxT = 0
    for (const id of ANTIGAS) { const c = medir(id); maxC = Math.max(maxC, c.chamadas); maxT = Math.max(maxT, c.tri) }
    for (const [id] of NOVAS) {
      const c = medir(id)
      expect(c.chamadas, `${id} chamadas`).toBeLessThanOrEqual(maxC)
      expect(c.tri, `${id} triângulos`).toBeLessThanOrEqual(maxT)
    }
  })
})

describe("pistas novas: interior sem céu", () => {
  it("INTERIORES e HORA_FIXA (pista.ts, para o lobby) batem com ambiente.ts", () => {
    for (const [nome, a] of Object.entries(AMBIENTES) as [NomeAmbiente, Ambiente][]) {
      expect(INTERIORES.has(nome), nome).toBe(!!a.interior)
      expect(HORA_FIXA.has(nome), nome).toBe(!!a.horaFixa)
      if (a.interior) expect(a.teto, nome).toBeGreaterThan(0)
    }
  })

  it("no interior não há torre de TV, telão nem helicóptero; no subsolo nada dos detalhes passa do teto", () => {
    for (const id of ["quarto", "subsolo"]) {
      const p = montarPista(PISTAS.find((q) => q.id === id)!), s = new Scene()
      new Entorno(s, p, AMBIENTES[p.def.ambiente], () => 0, () => false)
      expect(s.children, id).toHaveLength(0)
    }
    const p = montarPista(PISTAS.find((q) => q.id === "subsolo")!), s = new Scene()
    new Detalhes(s, p, () => 0, () => false, () => true, false)
    const caixa = new Box3()
    for (const o of s.children) caixa.expandByObject(o)
    expect(caixa.max.y).toBeLessThan(AMBIENTES.subsolo.teto!)
    // e no autódromo (serra sem passarela própria: o Planalto) a passarela e a coluna seguem lá
    const pl = montarPista(PISTAS.find((q) => q.id === "planalto")!), s2 = new Scene()
    new Detalhes(s2, pl, () => 0, () => false, () => true, false)
    const c2 = new Box3()
    for (const o of s2.children) c2.expandByObject(o)
    expect(c2.max.y).toBeGreaterThan(DETALHES.coluna.alto - 1)
  })

  it("terreno sem morros e com a malha escondida (para o render3d ligar no interior); o padrão é o de sempre", () => {
    const p = montarPista(PISTAS.find((q) => q.id === "subsolo")!)
    const comum = montarTerreno(p, null), dentro = montarTerreno(p, null, [], 30, { morros: false, malha: false })
    expect(comum.malha!.visible).toBe(true)
    expect(dentro.malha!.visible).toBe(false)
    expect(dentro.base).toBe(comum.base)
    let zMax = -Infinity, alto = -Infinity, altoComum = -Infinity
    for (let i = 0; i < p.n; i++) zMax = Math.max(zMax, p.z[i])
    for (let x = -200; x < 400; x += 10) for (let y = -150; y < 350; y += 10) { alto = Math.max(alto, dentro.altura(x, y)); altoComum = Math.max(altoComum, comum.altura(x, y)) }
    expect(alto).toBeLessThanOrEqual(zMax + 0.01)
    expect(altoComum).toBeGreaterThan(zMax + 2) // os morros de sempre
  })

  it("desafio do dia: até a data das pistas novas o sorteio é o das 7 de antes; depois entram, e em casa não chove", () => {
    const antes = new Set(["proto-1", "serra-longa", "porto", "planalto", "litoral-longo", "internacional", "sertao"])
    expect(pistasDoDia("2026-12-24").map((d) => d.id)).toEqual([...antes])
    let dia = vespera(DIA_DAS_PISTAS_NOVAS)
    for (let k = 0; k < 400; k++, dia = vespera(dia)) { const p = desafioDe(dia).prova.pista; if (p) expect(antes.has(p), dia).toBe(true) }
    const novas = new Set<string>()
    dia = DIA_DAS_PISTAS_NOVAS
    for (let k = 0; k < 400; k++) {
      const d = desafioDe(dia)
      if (d.prova.pista && !antes.has(d.prova.pista)) novas.add(d.prova.pista)
      if (d.prova.pista === "quarto" || d.prova.pista === "subsolo") expect(d.prova.clima?.tempo, dia).not.toBe("chuva")
      const [a, m, x] = dia.split("-").map(Number); dia = diaDe(new Date(a, m - 1, x + 1, 12))
    }
    expect(novas.size).toBe(4) // as três do estudo 19 e Shibuya (estudo 22)
  })
})
