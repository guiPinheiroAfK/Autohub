// A cena "Batida de rival" do F8 (estudo 21): o rival da prova pega o muro, e o mesmo detector que
// a cena 3D usa nos rivais (destrocos3d.ts batidaPeloTranco) vê uma batida só, no toque, forte o
// bastante para soltar peças. Sem rivais na prova, a cena avisa e não desenha nenhum.
import { describe, expect, it } from "vitest"
import { CARRO_TESTE, type Carro } from "../carro"
import { forcaDaBatida } from "../bordas"
import { DESTROCOS, batidaPeloTranco, novoRastro } from "../destrocos3d"
import { PISTA_TESTE, montarPista } from "../pista"
import type { Cena3D } from "../render3d"
import { CENAS_ANIMACAO, CENAS_NOVAS, VitrineAnimacoes } from "../vitrine-animacoes"
import { VISUAL_PADRAO } from "../visual"

const p = montarPista(PISTA_TESTE, { boxes: true })
const hud = { canvas: { width: 800, height: 600 }, clearRect() {}, fillRect() {}, fillText() {} } as unknown as CanvasRenderingContext2D

function cena(quantosRivais: number) {
  const vistos: Carro[][] = [], textos: string[] = []
  const c = {
    olharDe: null, desenharRivais(cs: Carro[]) { vistos.push(cs) }, desenhar() {}, desenharBox() {}, mostrarPodio() {}, esconderPodio() {},
    luzesLargada() {}, reiniciarGrade() {}, limparDestrocos() {}, sentir() {}, modoCamera: 0, volanteNaMao: null, quantosRivais,
  } as unknown as Cena3D
  const h = { ...hud, fillText(t: string) { textos.push(t) } } as unknown as CanvasRenderingContext2D
  const v = new VitrineAnimacoes(p, c, CARRO_TESTE, VISUAL_PADRAO, null)
  v.trocar(CENAS_ANIMACAO.findIndex((x) => x.id === "rival"))
  return { v, vistos, textos, h }
}

describe("F8: batida de rival", () => {
  it("o tranco do rival vira uma batida só, no toque, que solta peças", () => {
    const { v, vistos, h } = cena(1), dt = 1 / 60, r = novoRastro(), forcas: { t: number; f: number }[] = []
    for (let n = 0; n < CENAS_NOVAS.batida / dt - 2; n++) {
      v.quadro(dt, h)
      const c = vistos[vistos.length - 1][0]
      // como render3d: Three com z = −y, a velocidade do carro girada para o mundo
      const cp = Math.cos(c.psi), sp = Math.sin(c.psi)
      const f = forcaDaBatida(batidaPeloTranco(r, c.x, -c.y, c.vx * cp - c.vy * sp, -(c.vx * sp + c.vy * cp), dt))
      if (f >= DESTROCOS.minimo) forcas.push({ t: (n + 1) * dt, f })
    }
    expect(forcas.length).toBe(1)
    expect(Math.abs(forcas[0].t - CENAS_NOVAS.bateEm)).toBeLessThan(2 * dt)
  })

  it("sem rivais na prova, avisa e não desenha rival", () => {
    const { v, vistos, textos, h } = cena(0)
    for (let n = 0; n < 60; n++) v.quadro(1 / 60, h)
    expect(vistos.every((cs) => cs.length === 0)).toBe(true)
    expect(textos.some((t) => t.includes("não tem rivais"))).toBe(true)
  })

  it("trocando de cena, o rival sai do muro", () => {
    const { v, vistos, h } = cena(1)
    for (let n = 0; n < 30; n++) v.quadro(1 / 60, h)
    v.trocar(CENAS_ANIMACAO.findIndex((x) => x.id === "batida"))
    v.quadro(1 / 60, h)
    const ultimo = vistos[vistos.length - 1]
    expect(ultimo.length).toBe(1) // levado para longe uma vez
    v.quadro(1 / 60, h)
    expect(vistos[vistos.length - 1].length).toBe(0)
  })
})
