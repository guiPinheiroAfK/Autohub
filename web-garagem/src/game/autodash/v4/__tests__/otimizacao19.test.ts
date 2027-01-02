// Otimização do estudo 19 (frente 7; dono, 24/12: "polir TUDO"): o que entrou com as pistas novas,
// a estética e as animações, medido antes e depois. Nada muda na tela nem na física: as mesmas
// instâncias, as mesmas matrizes e as mesmas contas, só sem trabalho e sem lixo à toa.
//
// Números medidos (Node 24, vitest, 24/12), antes → depois:
// - Garagem do Subsolo: triângulos desenhados por quadro na volta (frustum da câmera de trás,
//   62°, a cada 10 amostras) 137 230 → 100 925; chamadas por quadro 11 → 13,4 (as do cenário
//   todo: 12 → 17). Os 645 carros parados (132 triângulos cada) eram uma InstancedMesh só, com a
//   esfera envolvente do tamanho da garagem: iam todos para a placa em todo quadro. Em até 6
//   blocos pelo chão (cenario-cidade.ts emBlocos), os de fora da câmera saem pelo frustum;
//   montagem ~159 → ~130–142 ms (a vizinhança da pista para no anel certo; o "tem pilar aqui" olha
//   a casa da grade em vez dos 557 pilares). Os mesmos carros e pilares, instância a instância.
// - Circuito do Centro: 41 412 → 29 277 triângulos por quadro e 17 → 16,1 chamadas por quadro.
//   Os carros parados em blocos como no Subsolo, e as vitrines, as hastes e as lâmpadas dos postes
//   (três InstancedMesh do tamanho da pista, que nunca saíam pelo frustum) foram para as malhas
//   juntadas de cor por vértice: os mesmos 41 412 triângulos nas mesmas cores (conferido triângulo
//   a triângulo no mundo contra o de antes). Do cenário todo: 35 → 37 chamadas (o teto é 37).
// - Autorama do Quarto: 9 chamadas e 9 276 triângulos, já enxuto; não mexi. 28/12 (o Quarto subiu
//   o nível: luz assada do abajur, papel de parede, brinquedos): 11 chamadas e 26 354 triângulos no
//   cenário todo, 8,8 chamadas e ~26 300 triângulos por quadro (a mesma conta de `porQuadro`).
// - vizinhanca().perto(raio 160): 4,2 → 1,3 µs no Centro e 6,2 → 1,8 µs no Subsolo, o mesmo ponto.
// - A equipe do box (equipe3d.ts): 99 KB → 32 KB alocados por quadro com a equipe se mexendo, e
//   ~15–23 KB → 5,5 KB parada (o lugar na porta era um ponto e uma lista novos por pessoa por
//   quadro, e a desestruturação deles criava o iterador; os laços eram closures por pessoa).
// - Por quadro: a cabine (troca no H) 1 438 → 752 B, o pessoal do grid 2 378 → 1 306 B, o
//   pódio 324 → 132 B, o piloto vivo 4 095 → 3 934 B (o resto é número em caixa do V8 e o
//   `addUpdateRange` do three).
// - Física a 240 Hz: o nitro, o diferencial travado, a eliminação e a equipe do engenheiro não
//   criam objeto por passo (o que sobra, ~1,6 KB por passo já no carro de fábrica, são números
//   em caixa do V8 em código de antes: não é desta frente).
// - A tinta de outro nível (envelope.ts): um programa de shader para todas as lataria pintadas,
//   qualquer combinação (a chave é a mesma; os uniformes é que mudam).
// - O que não mudou, medido: os carros (7 geometrias por carro; amassado, luz, piloto e disco
//   mexem nos vértices de cada um, então não dá para dividir); a carreira (eventosDaTemporada e
//   proximoEvento ~0,02 ms: sem re-render caro); medir-pecas (rápida ~42 ms por peça, no clique;
//   a volta ~55 ms por peça, já fora do clique e guardada).
import v8 from "node:v8"
import vm from "node:vm"
import { BoxGeometry, Frustum, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, type MeshPhongMaterial, type Object3D, PerspectiveCamera, Points, Scene } from "three"
import { beforeAll, describe, expect, it } from "vitest"
import { CARRO_TESTE, novoCarro } from "../carro"
import { CARROS } from "../carros"
import { cidade, emBlocos, vizinhanca } from "../cenario-cidade"
import { subsolo } from "../cenario-subsolo"
import { animarCabine, montarCabine } from "../cabine3d"
import { type CarroNoBox, type FaseNoBox, EquipeDoBox, pernaNaPose } from "../equipe3d"
import { PessoalDoGrid } from "../grade3d"
import { montarCarro } from "../modelo"
import { PIT, faixaTrabalho } from "../pit"
import { PISTAS, PISTA_TESTE, montarPista, pontoLateral } from "../pista"
import { animarPodio, montarPodio } from "../podio"
import { VISUAL_PADRAO, esteticaSorteada, normalizarVisual } from "../visual"

beforeAll(() => {
  const base = { createImageData: (width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }), putImageData() {}, createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }), measureText: () => ({ width: 100 }) }
  const ctx = new Proxy(base as Record<string, unknown>, { get: (o, k) => (k in o ? o[k as string] : () => {}), set: () => true })
  ;(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) }
})

const pistaDe = (id: string) => montarPista(PISTAS.find((q) => q.id === id)!)

/** Média por quadro do que passa no frustum da câmera de trás (62°, 6 m atrás, 2,2 m de altura), a cada 10 amostras da volta. */
function porQuadro(s: Scene, id: string) {
  const p = pistaDe(id), cam = new PerspectiveCamera(62, 16 / 9, 0.3, 2500), f = new Frustum(), pm = new Matrix4()
  s.updateMatrixWorld(true)
  let tri = 0, ch = 0, n = 0
  for (let i = 0; i < p.n; i += 10) {
    const a = pontoLateral(p, i, 0), h = p.rumo[i]
    cam.position.set(a.x - Math.cos(h) * 6, p.z[i] + 2.2, -(a.y - Math.sin(h) * 6))
    cam.lookAt(a.x + Math.cos(h) * 20, p.z[i] + 1, -(a.y + Math.sin(h) * 20)); cam.updateMatrixWorld()
    f.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse))
    s.traverse((o) => {
      if (!(o instanceof Mesh || o instanceof Points) || !o.visible) return
      const c = o instanceof InstancedMesh ? o.count : 1
      if (!c || (o.frustumCulled && !f.intersectsObject(o))) return
      ch++
      if (o instanceof Mesh) tri += ((o.geometry.index ? o.geometry.index.count : o.geometry.getAttribute("position").count) / 3) * c
    })
    n++
  }
  return { chamadas: ch / n, tri: tri / n }
}

/** Chamadas e triângulos do cenário todo (como pistas-novas.test.ts). */
function contar(s: Object3D) {
  let chamadas = 0, tri = 0
  s.traverse((o) => {
    if (!(o instanceof Mesh || o instanceof Points) || !o.visible) return
    const n = o instanceof InstancedMesh ? o.count : 1
    if (n === 0) return
    chamadas++
    if (o instanceof Mesh) tri += ((o.geometry.index ? o.geometry.index.count : o.geometry.getAttribute("position").count) / 3) * n
  })
  return { chamadas, tri }
}

/** Bytes alocados por chamada de `f` (o menor de 7 rodadas, com o coletor rodado antes de cada uma). */
function bytesPor(f: (k: number) => void, n = 120) {
  v8.setFlagsFromString("--expose_gc")
  const gc = vm.runInNewContext("gc") as () => void
  for (let k = 0; k < 600; k++) f(k)
  let melhor = Infinity
  for (let r = 0; r < 7; r++) {
    gc()
    const h0 = process.memoryUsage().heapUsed
    for (let k = 0; k < n; k++) f(600 + r * n + k)
    melhor = Math.min(melhor, (process.memoryUsage().heapUsed - h0) / n)
  }
  return melhor
}

describe("as pistas novas: os carros parados em blocos", () => {
  it("Subsolo e Centro: menos triângulos por quadro, o mesmo cenário (instâncias e triângulos no total)", () => {
    const medidas: Record<string, { tri: number; chamadas: number; todo: { chamadas: number; tri: number } }> = {}
    // só o que o cenário da pista monta (cenario-subsolo.ts, cenario-cidade.ts), sem o céu e os morros
    for (const [id, monta] of [["subsolo", subsolo], ["centro", cidade]] as const) {
      const s = new Scene()
      monta(s, pistaDe(id), () => 0)
      medidas[id] = { ...porQuadro(s, id), todo: contar(s) }
    }
    // o total na cena é o de antes (o mesmo desenho), só repartido; com o resto de montarCenario,
    // 138 190 e 84 274 triângulos, e 17 e 37 chamadas (antes 12 e 35; o teto de pistas-novas é 37)
    // 27/12 (dono: "a garagem tem colunas demais"): a grade de pilares mais aberta, as vagas no meio
    // do andar, a rua pelas aberturas, e a calçada atrás da barreira no Centro sem a tela; 137 230 e
    // 41 412 antes. Os tetos por quadro abaixo continuam os mesmos
    // 28/12 (dono: subir o nível da garagem): vigas, batentes, portas, manchas, reflexos dos tubos; o
    // teto passou à metade da resolução e a zebra dos pilares virou pintura. Subsolo: 140 106 →
    // 131 150 no total, 107 447 → 102 333 por quadro e 13,4 → 12,4 chamadas por quadro
    // 28/12 (dono: "esses prédios que parecem um png 2d"): a rua de fora em 3D (prédios, calçada,
    // postes) no lugar do quadro pintado em cada vão: 131 150 → 134 500 e uma chamada a mais
    expect(medidas.subsolo.todo.tri).toBe(134500)
    expect(medidas.subsolo.todo.chamadas).toBeLessThanOrEqual(11 + 5)
    expect(medidas.centro.todo.tri).toBe(45096)
    expect(medidas.centro.todo.chamadas).toBeLessThanOrEqual(17 + 2)
    // por quadro: antes 137 230 e 41 412 triângulos
    expect(medidas.subsolo.tri).toBeLessThan(110000)
    expect(medidas.centro.tri).toBeLessThan(33000)
    expect(medidas.subsolo.chamadas).toBeLessThan(15)
    expect(medidas.centro.chamadas).toBeLessThan(17)
  })

  it("emBlocos: as mesmas matrizes e cores, com a mesma geometria e o mesmo material em cada bloco", () => {
    const itens = Array.from({ length: 300 }, (_, k) => ({ m: new Matrix4().makeRotationY(k).setPosition((k * 37) % 400, 0, (k * 53) % 250), cor: (k * 2654435761) & 0xffffff }))
    const s = new Group() as unknown as Scene, geo = new Mesh(new BoxGeometry(), new MeshBasicMaterial())
    const ms = emBlocos(s, geo.geometry, geo.material, itens)
    expect(ms.length).toBeGreaterThan(1)
    expect(ms.length).toBeLessThanOrEqual(6)
    expect(ms.reduce((a, m) => a + m.count, 0)).toBe(300)
    for (const m of ms) { expect(m.geometry).toBe(geo.geometry); expect(m.material).toBe(geo.material) }
    const vistas = new Set<string>(), mm = new Matrix4()
    for (const m of ms) for (let k = 0; k < m.count; k++) { m.getMatrixAt(k, mm); vistas.add(mm.elements.map((v) => v.toFixed(5)).join(",")) }
    for (const it of itens) expect(vistas.has(Array.from(it.m.elements).map((v) => Math.fround(v).toFixed(5)).join(","))).toBe(true)
    expect(emBlocos(s, geo.geometry, geo.material, [])).toEqual([])
  })
})

describe("a vizinhança da pista", () => {
  it("perto() de dentro para fora acha o mesmo ponto da varredura da grade inteira (com o empate de antes)", () => {
    for (const id of ["centro", "quarto", "subsolo"]) {
      const p = pistaDe(id), v = vizinhanca(p)
      // a varredura de antes, de -n a n nos dois eixos, a lista em ordem
      const CEL = 20, celulas = new Map<number, number[]>(), chave = (a: number, b: number) => (a + 4096) * 8192 + (b + 4096)
      for (let i = 0; i < p.n; i++) { const k = chave(Math.floor(p.x[i] / CEL), Math.floor(p.y[i] / CEL)); const l = celulas.get(k) ?? []; l.push(i); celulas.set(k, l) }
      const antes = (x: number, y: number, raio: number) => {
        const n = Math.ceil(raio / CEL), ix = Math.floor(x / CEL), iy = Math.floor(y / CEL)
        let melhor = -1, d2 = raio * raio
        for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) for (const i of celulas.get(chave(ix + a, iy + b)) ?? []) { const d = (p.x[i] - x) ** 2 + (p.y[i] - y) ** 2; if (d < d2) { d2 = d; melhor = i } }
        return melhor
      }
      for (let k = 0; k < 3000; k++) {
        const raio = [8, 30, 80, 160][k % 4], x = p.x[(k * 7) % p.n] + 90 * Math.sin(k * 1.3), y = p.y[(k * 7) % p.n] + 90 * Math.cos(k * 0.7)
        expect(v.perto(x, y, raio)?.i ?? -1).toBe(antes(x, y, raio))
      }
      // num ponto da própria pista (empates de distância zero não existem: cada amostra é um ponto)
      expect(v.perto(p.x[10], p.y[10], 30)!.i).toBe(10)
    }
  })
})

describe("a tinta de outro nível: um programa de shader para todas", () => {
  it("lataria com envelope, duas cores, perolizado ou flocos têm a mesma chave de programa", () => {
    const chaves = new Set<string>()
    let pintadas = 0
    for (let k = 0; k < 24; k++) {
      // os rivais sorteados (envelope, teto, perolizado, flocos) e o jogador com o envelope
      const v = k ? normalizarVisual({ ...esteticaSorteada(k), pintura: k % 8 }) : normalizarVisual({ ...VISUAL_PADRAO, envelope: 1 })
      const g = montarCarro(CARROS[k % CARROS.length].def, v, k ? "rival" : "jogador")
      const tinta = (g.userData.pintura as { tinta: MeshPhongMaterial }).tinta
      if (tinta.userData.pinta) { pintadas++; chaves.add(tinta.customProgramCacheKey()) }
    }
    expect(pintadas).toBeGreaterThan(3)
    expect(chaves.size).toBe(1)
  })
})

describe("a equipe do box: sem lixo por quadro", () => {
  const p = montarPista(PISTA_TESTE, { boxes: true }), pit = p.pit!, vaga = pit.box - PIT.vaga
  const noBox = (fase: FaseNoBox, venceu = false): CarroNoBox => {
    const i = Math.round(vaga / (p.comprimento / p.n)), q = pontoLateral(p, i, faixaTrabalho(p, pit)), h = p.rumo[i]
    return { quem: -1, x: q.x, y: q.y, psi: h, a: CARRO_TESTE.a, b: CARRO_TESTE.b, vaga, fase, venceu }
  }
  it("parada e na festa (antes ~15–23 KB e ~99 KB por quadro)", () => {
    const parada = new EquipeDoBox(p, pit, -1, new Scene()), vazio: CarroNoBox[] = []
    expect(bytesPor(() => parada.passo(vazio, 1 / 60))).toBeLessThan(10000)
    const festa = new EquipeDoBox(p, pit, -1, new Scene()), c = [noBox("fica", true)]
    expect(bytesPor(() => festa.passo(c, 1 / 60))).toBeLessThan(60000)
  })
  it("pernaNaPose no rascunho dá o mesmo da perna nova", () => {
    const r = { a1: 0, joelho: 0, a2: 0, pe: 0, chao: 0 }
    for (const [q, ag, anda, lado] of [[0.8, 0, 0.3, 0], [0.5, 0.9, -0.2, 1], [0.38, 1, 0, 1]] as const) {
      expect(pernaNaPose(q, ag, anda, lado, r)).toBe(r)
      expect(r).toEqual(pernaNaPose(q, ag, anda, lado))
    }
  })
})

describe("as animações: sem desestruturar por quadro", () => {
  it("a cabine trocando no H, o pessoal do grid e o pódio (antes 1 438, 2 378 e 324 B por quadro)", () => {
    const def = CARROS[0].def, cab = montarCabine(def), c = novoCarro(def)
    const cabine = bytesPor((k) => { c.ax = 3 * Math.sin(k / 40); c.cambio.marcha = 1 + (Math.floor(k / 90) % 5); animarCabine(cab, c, 1 / 60, true, "h") })
    const gr = new PessoalDoGrid(0xff0000)
    gr.montar(0, 0, 0); gr.sair(0, 0, 0, 1, 7, 6, { x: 0, y: 0 })
    const grade = bytesPor(() => gr.quadro(1 / 60, () => 0, { x: 0, y: 0 }, true))
    const pd = montarPodio([0, 1, 2].map((k) => ({ nome: `P${k}`, def: CARRO_TESTE, visual: VISUAL_PADRAO })))
    const podio = bytesPor((k) => animarPodio(pd, k / 60))
    expect(cabine).toBeLessThan(1150)
    expect(grade).toBeLessThan(1900)
    expect(podio).toBeLessThan(260)
  })
})
