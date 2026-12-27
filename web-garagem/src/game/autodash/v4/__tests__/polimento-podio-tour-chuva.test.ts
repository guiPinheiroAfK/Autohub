// Polimento do estudo 22 (o coordenador olhou na tela, 26/12): a equipe não tapa o pódio em
// nenhuma tomada; o jato do champanhe aparece (gotas grandes o bastante e o arco no quadro); o
// passeio do fundo vivo passa pelos lugares onde a vida está; e a chuva começa com o vidro molhado.
import { type Group, PerspectiveCamera, type ShaderMaterial, Scene, Vector3 } from "three"
import { afterEach, beforeAll, describe, expect, it } from "vitest"
import { ambienteDe } from "../ambiente"
import { CARRO_TESTE } from "../carro"
import { montarCenario } from "../cenario"
import { CHAMPANHE, ondeEsta } from "../champanhe3d"
import { Cerimonia, FIM, layoutDoFim, lugaresDaTurmaNoPodio } from "../fim-de-corrida"
import { FUNDO_VIVO } from "../fundo-vivo"
import { GOTAS, LIMPADOR, ParaBrisaMolhado, type Vidro, anguloDoLimpador, desdeQuePassou } from "../parabrisa3d"
import { PISTAS, type Pista, montarPista, projetar } from "../pista"
import { ITENS_TOUR, PASSEIO, type OlharDoPasseio, olharDoPasseio, pontosDoPasseio } from "../tour"
import { VISUAL_PADRAO } from "../visual"

beforeAll(() => {
  const base = { createImageData: (width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }), putImageData() {}, createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }), measureText: () => ({ width: 100 }) }
  const ctx = new Proxy(base as Record<string, unknown>, { get: (o, k) => (k in o ? o[k as string] : () => {}), set: () => true })
  ;(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) }
})
afterEach(() => { FUNDO_VIVO.leve = undefined })

const pistas = new Map<string, Pista>()
const pistaDe = (id: string) => { let p = pistas.get(id); if (!p) { p = montarPista(PISTAS.find((q) => q.id === id)!); pistas.set(id, p) } return p }
const top = [
  { nome: "ROCHA", def: CARRO_TESTE, visual: { ...VISUAL_PADRAO, equipe: 0 } },
  { nome: "VOCÊ", def: CARRO_TESTE, visual: { ...VISUAL_PADRAO, pintura: 1 } },
  { nome: "VIDAL", def: CARRO_TESTE, visual: { ...VISUAL_PADRAO, equipe: 2 } },
]

/** As tomadas do pódio: chegando de frente, o close do vencedor, o jato de três quartos, o aberto e o fim. */
const TOMADAS = [FIM.etapas.podio + 0.5, FIM.etapas.podio + 2.5, FIM.etapas.podio + 4.8, FIM.etapas.podio + 6, FIM.chacoalha[0][1] - 0.5, FIM.chacoalha[0][1] + 0.6, FIM.chacoalha[0][1] + 3, FIM.chacoalha[0][1] + 5, FIM.etapas.fim + 1, FIM.etapas.fim + 6, FIM.etapas.fim + 12]

describe("a equipe no pódio não fica entre a câmera e os três", () => {
  for (const id of PISTAS.map((q) => q.id)) {
    it(`${id}: em nenhuma tomada alguém da equipe tapa um piloto ou um troféu, e todos ficam entre os muros`, () => {
      const p = pistaDe(id), c = new Cerimonia(top, { pista: p })
      const por = c as unknown as { pilotos: { g: Group }[]; turma: { g: Group }[]; trofeus: { matrix: { elements: number[] } }[] }
      expect(por.turma.length).toBe(FIM.turma.n)
      const tapa: string[] = [], cam = new Vector3(), m = new Vector3(), alvo = new Vector3(), dm = new Vector3(), da = new Vector3()
      for (const t of TOMADAS) {
        c.quadro(t - FIM.etapas.chegada)
        c.raiz.updateMatrixWorld(true)
        cam.copy(c.de)
        // o que não pode ser tapado: o corpo e a cabeça de cada piloto e cada troféu
        const alvos: Vector3[] = []
        for (const f of por.pilotos) for (const y of [0.9, 1.7]) alvos.push(f.g.position.clone().setY(f.g.position.y + y))
        for (const tr of por.trofeus) alvos.push(new Vector3(tr.matrix.elements[12], tr.matrix.elements[13], tr.matrix.elements[14]))
        for (const [j, f] of por.turma.entries()) {
          // a pessoa da equipe: do quadril à mão erguida, uns 0,45 m de raio
          for (const y of [0.9, 1.7, 2.3]) {
            m.copy(f.g.position).setY(f.g.position.y + y)
            dm.subVectors(m, cam)
            for (const a of alvos) {
              alvo.copy(a); da.subVectors(alvo, cam)
              if (dm.length() >= da.length()) continue // atrás do alvo não tapa
              const ang = dm.angleTo(da), raio = Math.atan(0.45 / dm.length()) + Math.atan(0.3 / da.length())
              if (ang < raio) tapa.push(`${t.toFixed(1)} s: equipe ${j} (y ${y}) tapa ${a.toArray().map((v) => v.toFixed(1)).join(",")}`)
            }
          }
          const pr = projetar(p, f.g.position.x, -f.g.position.z)
          expect(Math.abs(pr.lado), `${id} equipe ${j} fora do muro`).toBeLessThanOrEqual(p.muro)
        }
      }
      expect(tapa).toEqual([])
      c.destruir()
    })
  }

  it("um de cada lado, alternando; quem não cabe vai para o outro lado ou para trás (nunca para a frente)", () => {
    for (const id of PISTAS.map((q) => q.id)) {
      const L = layoutDoFim(pistaDe(id)), l = lugaresDaTurmaNoPodio(L, 4)
      expect(l).toHaveLength(4)
      for (const [x, z] of l) {
        // nunca na frente dos degraus: ou além da largura deles (±3,4 m), ou atrás
        expect(Math.abs(x) > 3.5 || z < -1.2, `${id} (${x}, ${z})`).toBe(true)
        expect(z).toBeLessThan(1.5)
      }
    }
  })
})

describe("o champanhe aparece", () => {
  it("a gota tem ≥3 px a 10 m numa tela de 819 px, e o Completo tem ~500 gotas", () => {
    expect(CHAMPANHE.tamanho * (819 / 2) / 10).toBeGreaterThanOrEqual(3)
    expect(CHAMPANHE.piso).toBeGreaterThanOrEqual(3)
    expect(CHAMPANHE.gotas).toBeGreaterThanOrEqual(450); expect(CHAMPANHE.gotas).toBeLessThanOrEqual(520)
    expect(CHAMPANHE.alfa.sai).toBeGreaterThan(CHAMPANHE.alfa.chega)
  })

  for (const id of ["proto-1", "centro", "shibuya"]) {
    it(`${id}: na tomada do jato quase todas as gotas vivas estão no quadro (o arco inteiro)`, () => {
      const p = pistaDe(id), c = new Cerimonia(top, { pista: p }), cam = new PerspectiveCamera(50, 1456 / 819, 0.3, 2500), v = new Vector3()
      const g = c.champanhe.gotas.geometry, P = g.getAttribute("position").array, V = g.getAttribute("aV0").array, TV = g.getAttribute("aTV").array
      let dentro = 0, todas = 0
      for (let t = 0; t <= FIM.chacoalha[0][1] + 3.9 - FIM.etapas.chegada; t += 1 / 60) {
        c.quadro(t)
        if (c.t < FIM.chacoalha[0][1] + 0.4 || Math.round(c.t * 60) % 10) continue
        cam.position.copy(c.de); cam.up.set(0, 1, 0); cam.lookAt(c.para); cam.fov = c.fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld()
        c.podio.updateMatrixWorld(true)
        for (let i = 0; i < c.champanhe.tamanhoDoPool; i++) {
          const tau = c.t - TV[2 * i]
          if (tau < 0 || tau > TV[2 * i + 1]) continue
          ondeEsta(P[3 * i], P[3 * i + 1], P[3 * i + 2], V[3 * i], V[3 * i + 1], V[3 * i + 2], tau, CHAMPANHE.ar, CHAMPANHE.g, v)
          v.applyMatrix4(c.podio.matrixWorld).project(cam)
          todas++
          if (Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1 && v.z < 1) dentro++
        }
      }
      expect(todas).toBeGreaterThan(500)
      expect(dentro / todas, `${id}: ${dentro}/${todas}`).toBeGreaterThan(0.85)
      c.destruir()
    })
  }
})

describe("o passeio do fundo vivo (tour 9a–9c)", () => {
  it("os três itens do fundo vivo abrem o passeio, não a grade", () => {
    for (const n of ["9a", "9b", "9c"]) {
      const i = ITENS_TOUR.find((x) => x.numero === n)!
      expect(i.abre).toEqual({ tipo: "jogo", passeio: true })
    }
  })

  for (const id of ["sertao", "porto", "litoral-longo"]) {
    it(`${id}: 3–4 pontos onde a vida está, a câmera do lado da pista, alta, e passa por todos`, () => {
      FUNDO_VIVO.leve = false
      const p = pistaDe(id), s = new Scene()
      montarCenario(s, p, () => 0, ambienteDe(p, "pista"), 0x4f7a38)
      const f = FUNDO_VIVO.ultimo!
      expect(f.p).toBe(p)
      const pts = pontosDoPasseio(f.postas, p)
      expect(pts.length).toBeGreaterThanOrEqual(3)
      expect(pts.length).toBeLessThanOrEqual(PASSEIO.pontos)
      const chao = f.postas.filter((q) => !q.ceu)
      for (const q of pts) {
        // muita coisa em volta de cada ponto (o que o passeio mostra)
        expect(chao.filter((r) => Math.hypot(r.x - q.x, r.y - q.y) < 80).length, `${id} ponto em ${q.x.toFixed(0)},${q.y.toFixed(0)}`).toBeGreaterThanOrEqual(6)
        for (const r of pts) if (r !== q) expect(Math.hypot(r.x - q.x, r.y - q.y)).toBeGreaterThanOrEqual(PASSEIO.separa)
      }
      // passa por todos: a mira de cada tomada é um ponto, a câmera fica alta e a uma distância de grua
      const o: OlharDoPasseio = { de: [0, 0, 0], para: [0, 0, 0], fov: 0 }, vistos = new Set<number>()
      for (let t = 0; t < pts.length * PASSEIO.tomada; t += 0.25) {
        olharDoPasseio(pts, t, o)
        const k = pts.findIndex((q) => q.x === o.para[0] && q.y === o.para[1])
        expect(k).toBeGreaterThanOrEqual(0)
        vistos.add(k)
        const d = Math.hypot(o.de[0] - o.para[0], o.de[1] - o.para[1])
        expect(d).toBeGreaterThanOrEqual(PASSEIO.dist[0] * 0.85); expect(d).toBeLessThanOrEqual(PASSEIO.dist[1] + 1)
        expect(o.de[2] - pts[k].z).toBeGreaterThan(20)
        expect(Number.isFinite(o.de[0] + o.de[1] + o.de[2] + o.fov)).toBe(true)
      }
      expect(vistos.size).toBe(pts.length)
      // e repete depois do último
      olharDoPasseio(pts, pts.length * PASSEIO.tomada + 1, o)
      expect([o.para[0], o.para[1]]).toEqual([pts[0].x, pts[0].y])
    })
  }

  it("sem fundo vivo, ainda passeia (quatro pontos em volta da pista)", () => {
    const pts = pontosDoPasseio([], pistaDe("proto-1"))
    expect(pts).toHaveLength(PASSEIO.pontos)
  })
})

describe("a chuva começa com o vidro molhado", () => {
  const vidro: Vidro = { base: new Vector3(0.6, 0.8, 0), topo: new Vector3(0.1, 1.27, 0), largura: 1.3 }
  it("no primeiro segundo: a força já cheia, o limpador descansando e o vidro todo com gota", () => {
    const pb = new ParaBrisaMolhado(vidro, false), u = (pb as unknown as { mat: ShaderMaterial }).mat.uniforms
    pb.atualizar(1 / 60, 0.9)
    // a força certa no primeiro quadro (subia de zero em ~2 s)
    expect(u.uForca.value).toBeCloseTo(0.35 + 0.65 * 0.9, 5)
    const vida1 = u.uVida1.value as number
    for (let k = 1; k < 60; k++) pb.atualizar(1 / 60, 0.9)
    // 1 s depois: a palheta ainda não passou; em todo ângulo do vidro, a gota que caiu ainda vale
    expect(u.uAng.value).toBeCloseTo(LIMPADOR.de)
    for (let a = LIMPADOR.de; a <= LIMPADOR.ate; a += 0.1) {
      const s = desdeQuePassou(a, u.uTau.value, u.uIda.value, u.uCiclo.value, u.uIdaAntes.value, u.uCicloAntes.value)
      expect(s).toBeGreaterThan(vida1)
    }
    // depois de LIMPADOR.espera a palheta passa e limpa o que varreu
    for (let k = 0; k < 60 * (LIMPADOR.espera + 0.2); k++) pb.atualizar(1 / 60, 0.9)
    const tau = u.uTau.value as number
    expect(tau).toBeGreaterThan(0)
    const varrido = anguloDoLimpador(tau, u.uIda.value) - 0.05
    expect(desdeQuePassou(varrido, tau, u.uIda.value, u.uCiclo.value, u.uIdaAntes.value, u.uCicloAntes.value)).toBeLessThan(1)
    pb.destruir()
  })

  it("no ciclo seguinte o \"antes\" é o ciclo de verdade (o vidro não pula de cheio para vazio)", () => {
    const pb = new ParaBrisaMolhado(vidro, false), u = (pb as unknown as { mat: ShaderMaterial }).mat.uniforms
    for (let k = 0; k < 60 * 8; k++) pb.atualizar(1 / 60, 0.9)
    expect(u.uCicloAntes.value).toBeLessThan(5)
    expect(GOTAS.enche).toBeGreaterThan(0)
    pb.destruir()
  })
})
