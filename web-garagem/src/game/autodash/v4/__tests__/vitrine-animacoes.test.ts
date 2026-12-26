// Dono, 15/12: "consegue criar um atalho para eu ver todas as animações novas?" (F8)
import { describe, expect, it } from "vitest"
import { CARRO_TESTE } from "../carro"
import type { CarroNoBox } from "../equipe3d"
import { PISTA_SERRA, PISTA_TESTE, montarPista } from "../pista"
import type { Cena3D } from "../render3d"
import { VISUAL_PADRAO } from "../visual"
import { CENAS_ANIMACAO, VitrineAnimacoes } from "../vitrine-animacoes"

function cenaDeMentira() {
  const visto = { fases: [] as string[], bandeira: [] as boolean[], podio: 0, olhar: 0 }
  const c = {
    set olharDe(o: unknown) { if (o) visto.olhar++ },
    desenharRivais() {}, desenhar() {},
    desenharBox(l: readonly CarroNoBox[], b: boolean) { visto.fases.push(l[0]?.fase ?? "-"); visto.bandeira.push(b) },
    mostrarPodio() { visto.podio++ }, esconderPodio() {}, luzesLargada() {}, reiniciarGrade() {}, limparDestrocos() {}, sentir() {},
    modoCamera: 0, volanteNaMao: null as number | null,
  }
  return { c: c as unknown as Cena3D, visto }
}
const hud = { canvas: { width: 800, height: 600 }, clearRect() {}, fillRect() {}, fillText() {} } as unknown as CanvasRenderingContext2D

describe("a vitrine das animações", () => {
  const p = montarPista(PISTA_TESTE, { boxes: true })
  it("a parada no box passa por chegar, trocar e sair, e repete", () => {
    const { c, visto } = cenaDeMentira(), v = new VitrineAnimacoes(p, c, CARRO_TESTE, VISUAL_PADRAO, null)
    for (let k = 0; k < 30 * 60; k++) v.quadro(1 / 30, hud)
    const ordem = visto.fases.filter((f, k) => f !== visto.fases[k - 1])
    expect(ordem.slice(0, 4)).toEqual(["vem", "troca", "sai", "vem"])
    expect(visto.olhar).toBeGreaterThan(0)
  })
  it("as setas dão a volta nas cenas; o pódio monta só na dele", () => {
    const { c, visto } = cenaDeMentira(), v = new VitrineAnimacoes(p, c, CARRO_TESTE, VISUAL_PADRAO, null)
    v.trocar(-1)
    expect(v.cena).toBe(CENAS_ANIMACAO.length - 1)
    v.trocar(v.cena + 1)
    expect(v.cena).toBe(0)
    v.trocar(CENAS_ANIMACAO.findIndex((c) => c.id === "podio"))
    expect(visto.podio).toBe(1)
    v.trocar(CENAS_ANIMACAO.findIndex((c) => c.id === "bandeira")); v.quadro(1 / 30, hud)
    expect(visto.bandeira.at(-1)).toBe(true)
  })
  it("a capotagem é física de verdade: o carro de lado na salsicha capota e para", () => {
    const pc = montarPista(PISTA_SERRA, { boxes: true }), { c } = cenaDeMentira(), v = new VitrineAnimacoes(pc, c, CARRO_TESTE, VISUAL_PADRAO, null)
    v.trocar(CENAS_ANIMACAO.findIndex((x) => x.id === "capotar"))
    let capotou = false
    for (let k = 0; k < 30 * 6; k++) { v.quadro(1 / 30, hud); capotou ||= !!(v as unknown as { mundo: { carro: { capota: unknown } } }).mundo.carro.capota }
    expect(capotou).toBe(true)
  })
  it("o volante no cockpit: câmera de dentro na cena e de volta ao sair", () => {
    const { c } = cenaDeMentira(), v = new VitrineAnimacoes(p, c, CARRO_TESTE, VISUAL_PADRAO, null)
    v.trocar(CENAS_ANIMACAO.findIndex((x) => x.id === "volante"))
    expect(c.modoCamera).toBe(3)
    let girou = 0
    for (let k = 0; k < 30 * 40; k++) { v.quadro(1 / 30, hud); girou = Math.max(girou, Math.abs(c.volanteNaMao ?? 0)) }
    expect(girou).toBeGreaterThan(0.3) // mais de 17° na curva mais fechada
    v.sair()
    expect(c.modoCamera).toBe(0)
    expect(c.volanteNaMao).toBeNull()
  })
})
