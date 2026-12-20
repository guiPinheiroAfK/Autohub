// Dono, 15/12: "a gnt podia deixar as pessoas na arquibancada mais reais né?" A torcida é gente
// sentada nos degraus, uma malha só, e a pose sai do shader.
import { describe, expect, it } from "vitest"
import { Group, Object3D, Scene, Vector3 } from "three"
import { PISTA_TESTE, montarPista } from "../pista"
import { TORCIDA, Torcida, assentosDaCena, assentosDe, lugaresNoDegrau, torcidaNoClima } from "../torcida3d"

const sorte = () => { let k = 3; return () => ((k = (k * 16807) % 2147483647) / 2147483647) }

describe("a torcida", () => {
  it("ocupa uns 60% dos lugares do degrau, no topo dele e de frente para a pista", () => {
    const l = lugaresNoDegrau(50, 2.7, 4.2, sorte())
    const cabem = 50 / TORCIDA.passo
    expect(l.length).toBeGreaterThan(cabem * 0.45)
    expect(l.length).toBeLessThan(cabem * 0.8)
    for (const v of l) { expect(v.y).toBe(2.7); expect(Math.abs(v.x)).toBeLessThan(25) }
  })
  it("o assento vai para a cena com o giro do objeto (o -z local olha para a pista)", () => {
    const g = new Group(); g.position.set(10, 1, -5); g.rotation.y = Math.PI / 2
    g.updateMatrixWorld(true)
    const [a] = assentosDe(g, [new Vector3(1, 2, 0)])
    expect(a.x).toBeCloseTo(10); expect(a.h).toBeCloseTo(3); expect(a.z).toBeCloseTo(-6)
    expect(a.giro).toBeCloseTo(Math.PI / 2)
  })
  it("junta os lugares de toda a cena numa malha só, com os giros de quem não olha junto", () => {
    const s = new Scene(), g = new Group(), o = new Object3D()
    g.userData.lugares = lugaresNoDegrau(30, 1, 0, sorte()); s.add(g)
    o.userData = { lugares: [new Vector3(0, 0, 0), new Vector3(1, 0, 0)], giros: [0.1, 0.2], emPe: true }; s.add(o)
    const as = assentosDaCena(s)
    expect(as.length).toBe(g.userData.lugares.length + 2)
    expect(as.at(-1)).toMatchObject({ giro: 0.2, pe: true })
    const t = new Torcida(as, montarPista(PISTA_TESTE))
    expect(t.total).toBe(as.length)
    // o s de cada um na pista e quem fica em pé, por instância
    expect(t.malha.geometry.attributes.aS.count).toBe(as.length)
    expect(t.malha.geometry.attributes.aPe.array.at(-1)).toBe(1)
  })
  it("a festa entra aos poucos e os carros a mais ficam de fora", () => {
    const t = new Torcida([{ x: 0, h: 0, z: 0, giro: 0 }], montarPista(PISTA_TESTE))
    t.animar(new Array(12).fill(5), 0.1, 1)
    const u = (t as unknown as { u: { uN: { value: number }; uFesta: { value: number } } }).u
    expect(u.uN.value).toBe(TORCIDA.carros)
    expect(u.uFesta.value).toBeGreaterThan(0)
    expect(u.uFesta.value).toBeLessThan(1)
  })
  it("veste o clima: casaco no frio, capa e guarda-chuva na chuva, e menos gente molhada", () => {
    expect(torcidaNoClima({ estacao: "verao", tempo: "seco" }).cores).toBe(TORCIDA.cores)
    expect(torcidaNoClima({ estacao: "inverno", tempo: "seco" }).cores).toBe(TORCIDA.coresFrio)
    expect(torcidaNoClima({ estacao: "inverno", tempo: "neve" }).guarda).toBe(0)
    const sentados = Array.from({ length: 400 }, (_, k) => ({ x: k, h: 0, z: 0, giro: 0 }))
    const pista = montarPista(PISTA_TESTE)
    const seca = new Torcida(sentados, pista), molhada = new Torcida(sentados, pista, 31, { estacao: "verao", tempo: "chuva" })
    expect(seca.total).toBe(400)
    expect(molhada.total).toBeGreaterThan(400 * 0.6)
    expect(molhada.total).toBeLessThan(400 * 0.8)
    const g = Array.from(molhada.malha.geometry.attributes.aGuarda.array as Float32Array)
    const abertos = g.filter((v) => v === 1).length / g.length
    expect(abertos).toBeGreaterThan(0.3); expect(abertos).toBeLessThan(0.55)
    // a lona só existe na malha da chuva (no seco, nada de vértice a mais)
    expect(molhada.malha.geometry.attributes.position.count).toBeGreaterThan(seca.malha.geometry.attributes.position.count)
  })
})
