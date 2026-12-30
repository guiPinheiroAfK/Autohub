// AutoDash V4 — o Alto (pacote E): a sombra de verdade do sol (sombras-reais.ts), o borrão de
// velocidade (acabamento.ts `borraoDe`) e o que fica desligado (o brilho, até o dono aprovar).
// Sem WebGL: o renderer é de mentira, só com o `shadowMap`.
import { describe, expect, it } from "vitest"
import "../ambiente" // primeiro: o ciclo ambiente ↔ cenario-quarto só fecha nessa ordem
import { AdditiveBlending, BoxGeometry, DirectionalLight, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, Scene, Vector3, type WebGLRenderer } from "three"
import type { Ambiente } from "../ambiente"
import { BORRAO, GRADES, borraoDe } from "../acabamento"
import { NIVEIS } from "../graficos"
import { AO_INTERIOR, AO_PADRAO, AO_TETO_PIXELS, tamanhoDoAO } from "../pos-alto"
import { SOMBRA_REAL, montarSombras } from "../sombras-reais"

const mapa = () => ({ enabled: false, autoUpdate: true, needsUpdate: false, type: 0 })
const renderer = () => ({ shadowMap: mapa() }) as unknown as WebGLRenderer
const amb = (escuro = false) => ({ sol: { pos: [-320, 300, 260], cor: 0xffffff, forca: 1 }, escuro }) as unknown as Ambiente

function carro(): Group {
  const g = new Group()
  g.add(new Mesh(new BoxGeometry(), new MeshLambertMaterial())) // lataria
  g.add(new Mesh(new BoxGeometry(), new MeshBasicMaterial({ transparent: true, opacity: 0.5 }))) // vidro
  g.add(new Mesh(new BoxGeometry(), new MeshBasicMaterial({ blending: AdditiveBlending }))) // brilho do farol
  const sb = new Mesh(new BoxGeometry(), new MeshBasicMaterial({ transparent: true, opacity: 0.8 }))
  g.add(sb); g.userData.sombra = sb
  return g
}

describe("a sombra de verdade (só no Alto)", () => {
  it("o Baixo e o Médio ficam sem shadow map; o Alto liga, com a caixa de ±18 m e o mapa de 2048", () => {
    for (const n of ["baixo", "medio"] as const) {
      const r = renderer(), sol = new DirectionalLight()
      montarSombras(r, sol, new Scene(), n, amb())
      expect(r.shadowMap.enabled, n).toBe(false)
      expect(sol.castShadow, n).toBe(false)
    }
    const r = renderer(), sol = new DirectionalLight(), s = new Scene()
    montarSombras(r, sol, s, "alto", amb())
    expect(r.shadowMap.enabled).toBe(true)
    expect(r.shadowMap.autoUpdate).toBe(false) // um mapa por quadro: o retrovisor reaproveita
    expect(sol.castShadow).toBe(true)
    expect(sol.shadow.mapSize.x).toBe(SOMBRA_REAL.mapa.mesa)
    expect(sol.shadow.camera.right).toBe(18)
    expect(sol.shadow.camera.far).toBe(220)
    expect(sol.target.parent).toBe(s)
  })

  it("de noite a sombra fica mais clara", () => {
    const sol = new DirectionalLight()
    montarSombras(renderer(), sol, new Scene(), "alto", amb(true))
    expect(sol.shadow.intensity).toBe(SOMBRA_REAL.noite)
  })

  it("renderer de mentira sem shadowMap: nada quebra", () => {
    const s = montarSombras({} as WebGLRenderer, new DirectionalLight(), new Scene(), "alto", amb())
    expect(() => { s.ligar("alto"); s.marcarCarro(carro(), true); s.quadro(new Vector3(), []); s.destruir() }).not.toThrow()
  })

  it("o carro: só a lataria opaca projeta; a sombra pintada do jogador cai para 45% e volta no Médio", () => {
    const r = renderer(), sol = new DirectionalLight()
    const s = montarSombras(r, sol, new Scene(), "alto", amb())
    const g = carro(), [lataria, vidro, brilho, sb] = g.children as Mesh[]
    s.marcarCarro(g, true)
    expect(lataria.castShadow).toBe(true)
    expect(vidro.castShadow).toBe(false)
    expect(brilho.castShadow).toBe(false)
    expect(sb.castShadow).toBe(false)
    expect((sb.material as MeshBasicMaterial).opacity).toBeCloseTo(0.8 * SOMBRA_REAL.pintada)
    s.ligar("medio")
    expect(r.shadowMap.enabled).toBe(false)
    expect(lataria.castShadow).toBe(false)
    expect((sb.material as MeshBasicMaterial).opacity).toBeCloseTo(0.8)
    s.ligar("alto")
    expect((sb.material as MeshBasicMaterial).opacity).toBeCloseTo(0.8 * SOMBRA_REAL.pintada)
  })

  it("o chão só recebe no Alto (o programa do Baixo e do Médio é o de antes)", () => {
    const s = montarSombras(renderer(), new DirectionalLight(), new Scene(), "medio", amb())
    const chao = new Mesh(new BoxGeometry(), new MeshLambertMaterial())
    s.marcarChao(chao)
    expect(chao.receiveShadow).toBe(false)
    s.ligar("alto")
    expect(chao.receiveShadow).toBe(true)
    s.ligar("baixo")
    expect(chao.receiveShadow).toBe(false)
  })

  it("a luz segue o jogador encaixada no texel (sem tremer) e mantém a direção do sol", () => {
    const sol = new DirectionalLight(), s = montarSombras(renderer(), sol, new Scene(), "alto", amb())
    const dir = new Vector3(-320, 300, 260).normalize()
    const texel = (2 * SOMBRA_REAL.meia) / SOMBRA_REAL.mapa.mesa
    const z = dir.clone(), x = new Vector3(0, 1, 0).cross(z).normalize(), y = new Vector3().crossVectors(z, x)
    const alvos = [new Vector3(10.0001, 2, -30), new Vector3(10.003, 2, -30.002), new Vector3(-512.37, 7.1, 230.9)]
    for (const a of alvos) {
      s.quadro(a, [])
      const t = sol.target.position
      expect(t.distanceTo(a)).toBeLessThan(texel) // perto do jogador
      for (const e of [x, y]) { const k = t.dot(e) / texel; expect(Math.abs(k - Math.round(k))).toBeLessThan(1e-3) }
      const d = sol.position.clone().sub(t).normalize()
      expect(d.distanceTo(dir)).toBeLessThan(1e-6)
    }
  })

  it("rivais: só os 3 mais perto, a menos de 30 m, projetam", () => {
    const s = montarSombras(renderer(), new DirectionalLight(), new Scene(), "alto", amb())
    const distancias = [25, 5, 40, 12, 18, 29]
    const rivais = distancias.map((d) => { const g = carro(); g.position.set(d, 0, 0); s.marcarCarro(g, false); return g })
    const projeta = (g: Group) => (g.children[0] as Mesh).castShadow
    expect(rivais.some(projeta)).toBe(false) // antes do quadro, ninguém
    s.quadro(new Vector3(0, 0, 0), rivais)
    expect(rivais.map(projeta)).toEqual([false, true, false, true, true, false])
    // o mais perto some (invisível): entra o quarto
    rivais[1].visible = false
    s.quadro(new Vector3(0, 0, 0), rivais)
    expect(rivais.map(projeta)).toEqual([true, false, false, true, true, false])
    // longe de todos: ninguém
    s.quadro(new Vector3(500, 0, 0), rivais)
    expect(rivais.some(projeta)).toBe(false)
  })
})

describe("o borrão de velocidade (Alto)", () => {
  const kmh = (v: number) => v / 3.6
  it("nada até 150 km/h, cheio em 290, +30% no nitro e metade de dentro do carro", () => {
    expect(borraoDe(kmh(100))).toBe(0)
    expect(borraoDe(kmh(150))).toBe(0)
    expect(borraoDe(kmh(180))).toBeGreaterThan(0)
    expect(borraoDe(kmh(180))).toBeLessThan(BORRAO.max / 2)
    expect(borraoDe(kmh(290))).toBeCloseTo(BORRAO.max)
    expect(borraoDe(kmh(400))).toBeCloseTo(BORRAO.max)
    expect(borraoDe(kmh(290), 1)).toBeCloseTo(BORRAO.max * 1.3)
    expect(borraoDe(kmh(290), 0, true)).toBeCloseTo(BORRAO.max * 0.5)
    expect(BORRAO.max).toBeGreaterThan(0)
  })
  it("nenhum nível liga (30/12, o dono não gostou); o centro fica um pouco abaixo do meio", () => {
    expect(NIVEIS.alto.borrao).toBe(false)
    expect(NIVEIS.medio.borrao).toBe(false)
    expect(NIVEIS.baixo.borrao).toBe(false)
    expect(BORRAO.centro).toEqual([0.5, 0.56])
  })
})

describe("a oclusão e o brilho", () => {
  it("nenhum nível liga a oclusão (30/12, pesada e picotada no PC do dono); o quarto usa o raio grande", () => {
    expect(NIVEIS.alto.ao).toBe(false)
    expect(NIVEIS.medio.ao).toBe(false)
    expect(GRADES.quarto.ao?.raio ?? AO_PADRAO.raio).toBeGreaterThan(AO_PADRAO.raio)
    expect(AO_INTERIOR.ate).toBeGreaterThan(AO_PADRAO.ate)
  })
  it("a oclusão: meia resolução, com teto de pixels nas telas grandes", () => {
    expect(tamanhoDoAO(960, 540)).toEqual([480, 270])
    expect(tamanhoDoAO(1280, 720)).toEqual([560, 315]) // já no teto (30/12: 560×315)
    const [w, h] = tamanhoDoAO(2400, 1350)
    expect(w * h).toBeLessThanOrEqual(AO_TETO_PIXELS * 1.01)
    expect(w / h).toBeCloseTo(2400 / 1350, 2)
    expect(tamanhoDoAO(0, 0)).toEqual([1, 1])
  })
  it("o brilho só no Alto (dono, 28/12), nas pistas de noite", () => {
    for (const n of ["baixo", "medio"] as const) expect(NIVEIS[n].bloom, n).toBe(false)
    expect(NIVEIS.alto.bloom).toBe(true)
    expect(GRADES.toquio.brilho).toBe(true)
    expect(GRADES.dia.brilho).toBeFalsy()
  })
})
