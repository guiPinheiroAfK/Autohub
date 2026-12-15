// Dono, 15/12: "animações da pitlane + animações de fim da corrida". A equipe sai da garagem
// quando o carro vem, levanta o carro no macaco na troca, espera ele sair e volta para dentro.
import { beforeAll, describe, expect, it } from "vitest"
import { Scene } from "three"
import { CARRO_TESTE } from "../carro"
import { Bandeirada, type CarroNoBox, EQUIPE, EquipeDoBox, type FaseNoBox } from "../equipe3d"
import { PIT, faixaTrabalho } from "../pit"
import { PISTA_TESTE, montarPista, pontoLateral } from "../pista"

beforeAll(() => {
  const ctx = new Proxy({} as Record<string, unknown>, { get: () => () => {}, set: () => true })
  ;(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) }
})

const p = montarPista(PISTA_TESTE, { boxes: true })
const pit = p.pit!
const vaga = pit.box - PIT.vaga

/** O carro do jogador na vaga, andando `m` m a partir dela. */
function noBox(fase: FaseNoBox, m = 0, venceu = false): CarroNoBox {
  const i = Math.round(vaga / (p.comprimento / p.n)), q = pontoLateral(p, i, faixaTrabalho(p, pit)), h = p.rumo[i]
  return { quem: -1, x: q.x + Math.cos(h) * m, y: q.y + Math.sin(h) * m, psi: h, a: CARRO_TESTE.a, b: CARRO_TESTE.b, vaga, fase, venceu }
}
const rodar = (e: EquipeDoBox, c: CarroNoBox[], s: number) => { for (let k = 0; k < s * 60; k++) e.passo(c, 1 / 60) }
const minha = (e: EquipeDoBox) => e.garagens[e.garagemDa(vaga)]
const longeDoCarro = (e: EquipeDoBox, c: CarroNoBox) => Math.min(...minha(e).pessoas.map((x) => Math.hypot(x.x - c.x, x.y - c.y)))

describe("a equipe do box", () => {
  it("parada: sai quando o carro vem, levanta na troca, espera ele ir e volta para dentro", () => {
    const e = new EquipeDoBox(p, pit, -1)
    const naPorta = minha(e).pessoas.map((x) => ({ ...x }))
    rodar(e, [], 1)
    expect(minha(e).pessoas[0].x).toBeCloseTo(naPorta[0].x) // sem carro, ninguém sai
    rodar(e, [noBox("vem")], 3)
    expect(longeDoCarro(e, noBox("vem"))).toBeLessThan(2) // esperando na vaga
    expect(e.ergueDe(-1)).toBe(0)
    rodar(e, [noBox("troca")], 1)
    expect(e.ergueDe(-1)).toBeCloseTo(EQUIPE.ergue)
    expect(minha(e).pessoas.slice(0, 4).every((x) => x.agacha > 0.9)).toBe(true) // de joelhos nas rodas
    rodar(e, [noBox("sai", 1)], 1)
    expect(e.ergueDe(-1)).toBe(0) // o macaco solta de uma vez
    expect(longeDoCarro(e, noBox("sai"))).toBeLessThan(2) // de pé, esperando ele ir
    rodar(e, [noBox("sai", 20)], 8)
    minha(e).pessoas.forEach((x, j) => expect(Math.hypot(x.x - naPorta[j].x, x.y - naPorta[j].y)).toBeLessThan(0.1))
  })
  it("no fim da prova a equipe recebe o carro em volta dele; os outros boxes não se mexem", () => {
    const e = new EquipeDoBox(p, pit, -1)
    const outra = e.garagens.find((g) => g !== minha(e))!, antes = outra.pessoas.map((x) => x.x)
    rodar(e, [noBox("fica", 0, true)], 4)
    expect(longeDoCarro(e, noBox("fica"))).toBeLessThan(2)
    expect(e.ergueDe(-1)).toBe(0)
    expect(outra.pessoas.map((x) => x.x)).toEqual(antes)
  })
  it("com cena: 4 chamadas para as 42 pessoas", () => {
    const s = new Scene()
    new EquipeDoBox(p, pit, -1, s)
    expect(s.children).toHaveLength(4)
  })
  it("a bandeira só aparece depois da bandeirada", () => {
    const b = new Bandeirada(p, pit)
    b.passo(false, 1 / 60)
    expect(b.grupo.visible).toBe(false)
    b.passo(true, 1 / 60)
    expect(b.grupo.visible).toBe(true)
  })
})
