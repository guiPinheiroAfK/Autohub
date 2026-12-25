// Estudo 20, frente C: as mãos no grampo (mão sobre mão, sem cruzar o eixo do volante) por fora
// e por dentro, o indicador da borboleta, e os rivais soltando destroços no pool único. Mede o
// ângulo das mãos, a distância delas ao aro, a rapidez (sem estalo), as chamadas e os triângulos.
import { beforeAll, describe, expect, it } from "vitest"
import { type Group, Mesh, type Object3D, Vector3 } from "three"
import { forcaDaBatida } from "../bordas"
import { type CabineViva, animarCabine, montarCabine, pontoDoAroCabine, posarCabine, posarDedo } from "../cabine3d"
import { novoCarro } from "../carro"
import { GARAGEM } from "../carros"
import { DESTROCOS, Destrocos, TRANCO_RIVAL, batidaPeloTranco, novoRastro } from "../destrocos3d"
import { montarCarro } from "../modelo"
import { PILOTO_VIVO, type PilotoVivo, animarPiloto, centroDoAro } from "../piloto3d"
import { PEGADA, type MaoNoAro, novaMaoNoAro, passoDasMaos, psiDaMao } from "../troca3d"
import { visualDeFabrica } from "../visual"
import { giroDoCarro } from "../volante"

beforeAll(() => {
  const base = { createImageData: (width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }), putImageData() {}, createLinearGradient: () => ({ addColorStop() {} }), measureText: () => ({ width: 10 }) }
  const ctx = new Proxy(base as Record<string, unknown>, { get: (o, k) => (k in o ? o[k as string] : () => {}), set: () => true })
  ;(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) }
})

const DT = 1 / 60, RAD = Math.PI / 180
/** O eixo do volante nunca é cruzado além disto pela mão que pega (graus). */
const CRUZA_MAX = 35
/** O ângulo "do lado da mão" (rad), de −90° a 270°: 0 é o meio-dia, 180° o seis. */
const doLado = (h: number, psi: number) => { const a = (h === 0 ? 1 : -1) * psi; return ((((a + Math.PI / 2) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI / 2 }
/** As malhas que desenham (visíveis, com os pais visíveis) e os triângulos delas. */
function desenhos(g: Object3D) {
  let n = 0, t = 0
  const ver = (o: Object3D, vis: boolean) => {
    const v = vis && o.visible
    if (o instanceof Mesh && v) { n++; t += (o.geometry.index?.count ?? o.geometry.getAttribute("position").count) / 3 }
    for (const f of o.children) ver(f, v)
  }
  ver(g, true)
  return { n, t }
}

/** Um grampo de verdade: entra até `pico` de volante, segura, desfaz, e o mesmo para o outro lado (rad do volante por s). */
function grampo(t: number, pico: number) {
  const s = (u: number) => u * u * (3 - 2 * u)
  if (t < 0.5) return 0
  if (t < 1.3) return pico * s((t - 0.5) / 0.8)
  if (t < 2.5) return pico
  if (t < 3.3) return pico * (1 - s((t - 2.5) / 0.8))
  if (t < 4.5) return 0
  if (t < 5.3) return -pico * s((t - 4.5) / 0.8)
  if (t < 6.5) return -pico
  if (t < 7.3) return -pico * (1 - s((t - 6.5) / 0.8))
  return 0
}

describe("o relógio das mãos no aro (mão sobre mão)", () => {
  it("girando 450° para cada lado, uma mão por vez, nenhuma cruza o eixo além do limite e as duas nunca se encontram", () => {
    const maos: [MaoNoAro, MaoNoAro] = [novaMaoNoAro(0, Math.PI / 2), novaMaoNoAro(1, Math.PI / 2)]
    let th = 0, pior = 0, perto = Infinity, soltas = 0, duas = 0
    for (let k = 0; k < 9 / DT; k++) {
      const antes = th
      th = grampo(k * DT, 450 * RAD)
      soltas += passoDasMaos(maos, Math.PI / 2, th, (th - antes) / DT, DT)
      if (maos[0].modo === "solta" && maos[1].modo === "solta") duas++
      for (const h of [0, 1]) if (maos[h].modo === "aro") pior = Math.max(pior, Math.abs(doLado(h, psiDaMao(maos[h], th)) - Math.PI / 2) - Math.PI / 2)
      // a distância no aro entre as duas (rad)
      let d = Math.abs(psiDaMao(maos[0], th) - psiDaMao(maos[1], th)) % (2 * Math.PI)
      d = Math.min(d, 2 * Math.PI - d)
      perto = Math.min(perto, d)
    }
    expect(duas).toBe(0)
    expect(soltas).toBeGreaterThan(6)
    expect(pior / RAD).toBeLessThanOrEqual(CRUZA_MAX)
    expect(perto / RAD).toBeGreaterThan(30)
    // no fim, devagar e reto: as duas voltam à pegada de 9 e 15
    for (let k = 0; k < 2 / DT; k++) passoDasMaos(maos, Math.PI / 2, 0, 0, DT)
    expect(psiDaMao(maos[0], 0)).toBeCloseTo(Math.PI / 2, 6); expect(psiDaMao(maos[1], 0)).toBeCloseTo(-Math.PI / 2, 6)
  })

  it("os tempos de mão de gente e nada novo por quadro", () => {
    const P = PEGADA
    const mais = P.repega + P.porRad * Math.abs(P.pegaEmbaixo - P.cima), menos = P.repega + P.porRad * Math.abs(P.baixo - P.pegaEmCima)
    for (const d of [mais, menos]) { expect(d).toBeGreaterThanOrEqual(0.2); expect(d).toBeLessThanOrEqual(0.45) }
    for (const f of [passoDasMaos, psiDaMao, posarCabine, posarDedo, animarCabine, batidaPeloTranco]) expect(f.toString(), f.name).not.toMatch(/\bnew\s|\.clone\(|\[\s*\]|=>\s*\(\{/)
  })
})

describe("o piloto de fora no grampo", () => {
  const montar = (id: string) => { const m = GARAGEM.find((x) => x.id === id)!; return { g: montarCarro(m.def, visualDeFabrica(id), "jogador"), c: novoCarro(m.def) } }

  for (const id of ["raijin", "carcara", "zenite"]) {
    it(`${id}: o volante passa de 180°, as mãos trocam de pegada, não cruzam o eixo e ficam no aro pegando`, () => {
      const { g, c } = montar(id), meio = giroDoCarro(c.def) / 2
      // a roda que leva o volante a ~220° (ou ao batente, no protótipo)
      const pico = Math.min(meio, 220 * RAD) * c.def.esterco / meio
      const A = PILOTO_VIVO.aro, up = new Vector3(Math.sin(A.deita), Math.cos(A.deita), 0), C = new Vector3(), d = new Vector3()
      let maior = 0, pior = 0, longe = 0, perto = Infinity, rapido = 0
      let antes: Vector3[] | null = null
      for (let k = 0; k < 9 / DT; k++) {
        const t = k * DT, roda = (grampo(t, 1) * pico)
        c.ay = 0; c.ax = 0; c.cambio.marcha = 2
        const v = animarPiloto(g, c, roda, 0, DT, true, false) as PilotoVivo
        maior = Math.max(maior, Math.abs(v.volante))
        centroDoAro(v.a, C)
        for (const h of [0, 1]) {
          const H = v.mao[h]
          if (antes) rapido = Math.max(rapido, H.distanceTo(antes[h]) / DT)
          if (v.maos[h].modo !== "aro") continue
          // o ângulo da mão no plano do aro, medido na pose (não no relógio)
          d.subVectors(H, C)
          const psi = Math.atan2(-d.z, d.dot(up))
          pior = Math.max(pior, Math.abs(doLado(h, psi) - Math.PI / 2) - Math.PI / 2)
          // no plano do aro, a mão fica no raio dele
          const r = Math.hypot(-d.z, d.dot(up))
          longe = Math.max(longe, Math.abs(r - A.raio))
        }
        perto = Math.min(perto, v.mao[0].distanceTo(v.mao[1]))
        antes = [v.mao[0].clone(), v.mao[1].clone()]
      }
      expect(maior / RAD).toBeGreaterThan(id === "zenite" ? 170 : 200)
      expect((g.userData.pilotoVivo as PilotoVivo).repegas).toBeGreaterThan(2)
      expect(pior / RAD).toBeLessThanOrEqual(CRUZA_MAX)
      expect(longe).toBeLessThan(0.005)
      expect(perto).toBeGreaterThan(0.07)
      expect(rapido).toBeLessThan(3.5) // m/s: sem estalo
    })
  }

  it("o carro do jogador fica em 15 chamadas e 5 mil triângulos; o rival em 7 chamadas", () => {
    for (const m of GARAGEM) {
      const j = desenhos(montarCarro(m.def, visualDeFabrica(m.id), "jogador")), r = desenhos(montarCarro(m.def, visualDeFabrica(m.id), "rival"))
      expect(j.n, m.id).toBeLessThanOrEqual(15); expect(j.t, m.id).toBeLessThanOrEqual(5000)
      expect(r.n, m.id).toBeLessThanOrEqual(7)
    }
  })
})

describe("as mãos na cabine no grampo", () => {
  const def = (id: string) => GARAGEM.find((x) => x.id === id)!.def

  for (const id of ["raijin", "carcara", "zenite"]) {
    it(`${id}: mão sobre mão até 220°, no aro pegando, sem cruzar o eixo e sem estalo; a cabine em 10 chamadas`, () => {
      const d = def(id), g = montarCabine(d), c = novoCarro(d), st = g.userData.viva as CabineViva, P = new Vector3()
      let pior = 0, longe = 0, perto = Infinity, rapido = 0, chamadas = 0, tris = 0
      const antes = [new Vector3(), new Vector3()]
      c.cambio.marcha = 2
      for (let k = 0; k < 9 / DT; k++) {
        st.volante.rotation.x = -grampo(k * DT, Math.min(220 * RAD, giroDoCarro(d) / 2))
        animarCabine(g, c, DT, true)
        for (const h of [0, 1]) {
          const H = st.mao[h]
          if (k > 0) rapido = Math.max(rapido, H.distanceTo(antes[h]) / DT)
          antes[h].copy(H)
          if (st.aro[h].modo !== "aro") continue
          const psi = Math.atan2(-H.z, H.y)
          pior = Math.max(pior, Math.abs(doLado(h, psi) - Math.PI / 2) - Math.PI / 2)
          longe = Math.max(longe, H.distanceTo(pontoDoAroCabine(st, psi, P)))
        }
        perto = Math.min(perto, st.mao[0].distanceTo(st.mao[1]))
        const dd = desenhos(g); chamadas = Math.max(chamadas, dd.n); tris = Math.max(tris, dd.t)
      }
      expect(st.repegas).toBeGreaterThan(2)
      expect(pior / RAD).toBeLessThanOrEqual(CRUZA_MAX)
      expect(longe).toBeLessThan(0.01) // no aro (o dedo da borboleta puxa < 1 cm)
      expect(perto).toBeGreaterThan(0.06)
      expect(rapido).toBeLessThan(3.5)
      expect(chamadas).toBeLessThanOrEqual(10)
      expect(tris).toBeLessThan(2000)
    })
  }

  it("o indicador estica até a borboleta e puxa no clique (zênite); no carro de alavanca fica recolhido", () => {
    const d = def("zenite"), g = montarCabine(d), c = novoCarro(d), st = g.userData.viva as CabineViva
    const ponta = (h: number) => {
      // o vértice do dedo mais longe da junta, na mão
      const a = st.maos[h].geometry.getAttribute("position"), D = st.dedo, v = new Vector3()
      let melhor = new Vector3(), m = -1
      for (let k = 0; k < D.pos.length / 3; k++) { v.fromBufferAttribute(a, D.ini + k); const l = v.distanceTo(D.junta); if (l > m) { m = l; melhor = v.clone() } }
      return melhor
    }
    c.cambio.marcha = 3
    for (let k = 0; k < 30; k++) animarCabine(g, c, DT, true)
    expect(st.dedo.estica[1]).toBeCloseTo(1, 6)
    const parado = ponta(1)
    expect(parado.distanceTo(st.dedo.ponta[1])).toBeLessThan(0.03)
    // sobe uma marcha: a direita puxa; a ponta do dedo vem para o piloto (−x)
    c.cambio.marcha = 4
    let menor = Infinity
    for (let k = 0; k < 8; k++) { animarCabine(g, c, DT, true); menor = Math.min(menor, ponta(1).x) }
    expect(st.troca.cliques).toBe(1)
    expect(menor).toBeLessThan(parado.x - 0.01)
    // mão no câmbio em H do carro de rua: o dedo não estica
    const r = montarCabine(def("raijin")), cr = novoCarro(def("raijin")), sr = r.userData.viva as CabineViva
    for (let k = 0; k < 30; k++) animarCabine(r, cr, DT, true)
    expect(sr.dedo.estica[0]).toBe(0); expect(sr.dedo.estica[1]).toBe(0)
  })
})

describe("os destroços dos rivais", () => {
  it("o tranco vê a batida: andar e frear não batem, a pancada no muro sim, o teleporte não", () => {
    const r = novoRastro()
    let x = 0, maior = 0
    // 40 m/s reto, depois freando a 1,4 g
    let v = 40
    for (let k = 0; k < 120; k++) { if (k > 60) v -= 14 * DT; x += v * DT; maior = Math.max(maior, batidaPeloTranco(r, x, 0, v, 0, DT)) }
    expect(forcaDaBatida(maior)).toBeLessThan(DESTROCOS.minimo)
    // bate no muro da direita (+z) a 30 m/s de lado: o carro volta com 6 m/s
    batidaPeloTranco(r, x, 0, v, 30, DT)
    const b = batidaPeloTranco(r, x + v * DT, 0.5, v, -6, DT)
    expect(forcaDaBatida(b)).toBeGreaterThan(0.5)
    expect(r.nz).toBeCloseTo(-1, 6) // a normal sai do muro
    expect(r.pz).toBeGreaterThan(0.5) // o contato do lado do muro
    // o guincho larga o carro 300 m adiante, parado: não é batida
    expect(batidaPeloTranco(r, x + 300, 0, 0, 0, DT)).toBe(0)
    expect(TRANCO_RIVAL.parte).toBeLessThan(1)
  })

  it("um pool só para a cena: duas chamadas e os mesmos objetos com muitos rivais batendo", () => {
    const d = new Destrocos(), chao = () => 0
    const filhos = [...d.grupo.children]
    const pos = d.pos
    for (let k = 0; k < 12; k++) d.batida(k * 10, 0.3, 0, 30, 0, 0, 1, 0.9, 0x113355 * (k + 1))
    for (let k = 0; k < 60; k++) d.quadro(DT, chao)
    expect(d.grupo.children).toEqual(filhos)
    expect(d.pos).toBe(pos)
    expect(d.quantas.pecas).toBeLessThanOrEqual(DESTROCOS.pecas)
    const dd = desenhos(d.grupo as unknown as Group)
    // as faíscas são Points (uma chamada) e as peças um InstancedMesh (uma chamada)
    expect(dd.n).toBe(1)
    expect(d.grupo.children.length).toBe(2)
  })
})
