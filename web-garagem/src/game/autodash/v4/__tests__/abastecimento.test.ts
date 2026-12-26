// O abastecimento animado (dono, 24/12: "só falta animação abastecendo, o número subindo"): os
// litros sobem durante a parada, o da mangueira encaixa na boca do tanque e a equipe dos pneus
// não espera por ele.
import { beforeAll, describe, expect, it } from "vitest"
import { CARRO_TESTE, COMBUSTIVEL, type Comando, HZ } from "../carro"
import { novoMundo, passoMundo } from "../mundo"
import { PIT, faixaTrabalho } from "../pit"
import { PISTAS, PISTA_TESTE, montarPista, pontoLateral, projetar } from "../pista"
import { pneuGasto } from "../pneus"
import { litrosPostos, planoDaParada, tempoDoAbastecimento } from "../oficina"
import { ABASTECE, BOCA_PADRAO, type CarroNoBox, EquipeDoBox, NA_GARAGEM, PONTA_DO_BICO, bocaDoTanque, ladoDoAbastecedor } from "../equipe3d"
import { litrosNaTela, textoDoAbastecimento } from "../hud-pneus"
import { CENAS_ANIMACAO, VitrineAnimacoes } from "../vitrine-animacoes"
import type { Cena3D } from "../render3d"
import { VISUAL_PADRAO } from "../visual"

beforeAll(() => {
  const ctx = new Proxy({} as Record<string, unknown>, { get: () => () => {}, set: () => true })
  ;(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) }
})

const PARADO: Comando = { volante: 0, gas: 0, freio: 1, mao: false }
const serra = () => montarPista(PISTAS.find((d) => d.id === "serra-longa")!)

/** O carro parado na vaga, com `litros` no tanque e a equipe enchendo até `tanque` (sem tanque: sem combustível na regra). */
function naVaga(litros?: number, tanque?: number) {
  const p = serra(), pit = p.pit!, i = Math.round((pit.box - PIT.vaga) / (p.comprimento / p.n)), q = pontoLateral(p, i, faixaTrabalho(p, pit))
  const w = novoMundo(p, CARRO_TESTE)
  w.carro.x = q.x; w.carro.y = q.y; w.carro.psi = p.rumo[i]; w.proj = projetar(p, q.x, q.y, i)
  w.carro.pneu = pneuGasto("macio", 0.7)
  if (litros !== undefined) w.carro.combustivel = litros
  if (tanque !== undefined) w.box.tanque = tanque
  return w
}

/** Para na vaga e roda a parada inteira; devolve os litros a cada passo e quanto ela durou. */
function parar(w: ReturnType<typeof naVaga>) {
  passoMundo(w, PARADO)
  const total = w.box.troca, litros: number[] = []
  let t = 0
  while (w.box.trocas === 0 && t < 30) { passoMundo(w, PARADO); t += 1 / HZ; litros.push(w.carro.combustivel ?? NaN) }
  return { total, litros, t }
}

describe("abastecimento", () => {
  it("os litros sobem durante a parada, sempre para cima, e terminam no tanque pedido", () => {
    for (const [de, ate] of [[11.4, 26.2], [5, 50]]) {
      const w = naVaga(de, ate), { litros } = parar(w)
      // no meio da parada já entrou uma parte, não tudo nem nada
      const meio = litros[Math.floor(litros.length / 3)]
      expect(meio).toBeGreaterThan(de + 0.5)
      expect(meio).toBeLessThan(ate - 0.5)
      // monotônico: a marcha lenta gasta um nada, a bomba põe muito mais (com o tanque cheio, parado)
      const cheio = litros.findIndex((l) => l >= ate - 0.05)
      for (let k = 1; k <= cheio; k++) expect(litros[k]).toBeGreaterThanOrEqual(litros[k - 1] - 1e-9)
      expect(w.carro.combustivel!).toBeCloseTo(ate, 1)
      expect(w.box.abastece!.posto).toBeCloseTo(ate - de, 6)
    }
  })
  it("o tempo da parada é o mesmo de antes (o plano da oficina não muda)", () => {
    const pouco = naVaga(11.4, 26.2), r = parar(pouco)
    expect(r.total).toBeCloseTo(planoDaParada(true, undefined, "tudo", 26.2 - 11.4).total, 6)
    expect(r.total).toBeCloseTo(PIT.troca, 6) // os pneus demoram mais: a bomba corre junto
    const muito = naVaga(5, 50), m = parar(muito)
    expect(m.total).toBeCloseTo(45 / COMBUSTIVEL.vazao, 6) // a bomba demora mais: o carro espera só ela
    expect(m.t).toBeCloseTo(m.total, 1)
  })
  it("sem combustível na regra, nada muda na parada", () => {
    const w = naVaga(), r = parar(w)
    expect(w.carro.combustivel).toBeUndefined()
    expect(w.box.abastece).toBeNull()
    expect(r.total).toBeCloseTo(PIT.troca, 6)
    expect(w.box.plano!.litros).toBeUndefined()
  })
  it("a vazão da bomba: os litros postos sobem até o pedido e param", () => {
    const plano = planoDaParada(true, undefined, "pneus", 12)
    expect(tempoDoAbastecimento(plano)).toBeCloseTo(12 / COMBUSTIVEL.vazao)
    expect(litrosPostos(plano, 0)).toBe(0)
    expect(litrosPostos(plano, 1)).toBeCloseTo(COMBUSTIVEL.vazao)
    expect(litrosPostos(plano, 99)).toBe(12)
    expect(tempoDoAbastecimento(planoDaParada(true, undefined, "pneus"))).toBe(0)
  })
  it("o HUD: vírgula decimal, de quanto tem até onde enche, e TANQUE quando acaba", () => {
    expect(litrosNaTela(26.2)).toBe("26,2")
    expect(textoDoAbastecimento(11.4, 0, 14.8)).toBe("ABASTECENDO 11,4 → 26,2 L")
    expect(textoDoAbastecimento(11.4, 6, 14.8)).toBe("ABASTECENDO 17,4 → 26,2 L")
    expect(textoDoAbastecimento(11.4, 14.8, 14.8)).toBe("TANQUE 26,2 L")
  })
})

describe("o mecânico da mangueira", () => {
  const p = montarPista(PISTA_TESTE, { boxes: true }), pit = p.pit!, vaga = pit.box - PIT.vaga
  const i = Math.round(vaga / (p.comprimento / p.n)), q = pontoLateral(p, i, faixaTrabalho(p, pit)), h = p.rumo[i]
  const carro = (fase: CarroNoBox["fase"], extra: Partial<CarroNoBox> = {}): CarroNoBox => ({ quem: -1, x: q.x, y: q.y, psi: h, a: CARRO_TESTE.a, b: CARRO_TESTE.b, vaga, fase, largura: CARRO_TESTE.largura, ...extra })
  const rodar = (e: EquipeDoBox, c: CarroNoBox[], s: number) => { for (let k = 0; k < s * 60; k++) e.passo(c, 1 / 60) }
  /** No carro: m para a frente e m para a esquerda. */
  const noCarro = (x: number, y: number) => ({ f: (x - q.x) * Math.cos(h) + (y - q.y) * Math.sin(h), l: -(x - q.x) * Math.sin(h) + (y - q.y) * Math.cos(h) })

  it("a boca de cada carro numa tabela; quem não está nela usa atrás à esquerda", () => {
    expect(bocaDoTanque()).toBe(BOCA_PADRAO)
    expect(bocaDoTanque("nao-existe")).toBe(BOCA_PADRAO)
    expect(BOCA_PADRAO.lado).toBe(1)
    expect(bocaDoTanque("zenite-1-asa-baixa")).toBe(bocaDoTanque("zenite-1"))
    // o bico encaixado: a ponta entra um tico no carro, na altura da lateral
    expect(ladoDoAbastecedor(2) - PONTA_DO_BICO.frente).toBeCloseTo(1 - ABASTECE.entra)
    expect(PONTA_DO_BICO.alto).toBeGreaterThan(0.6)
    expect(PONTA_DO_BICO.alto).toBeLessThan(1.05)
  })

  it("sem combustível ele fica na garagem; com, sai, encaixa na boca do lado certo, borbulha, estala e volta", () => {
    const e = new EquipeDoBox(p, pit, -1), g = e.garagens[e.garagemDa(vaga)]
    expect(g.pessoas).toHaveLength(NA_GARAGEM)
    const ele = g.pessoas[NA_GARAGEM - 1], naPorta = { x: ele.x, y: ele.y }
    // a parada de sempre, sem litros: ele não sai
    const seco = planoDaParada(true, undefined, "pneus")
    rodar(e, [carro("vem")], 3)
    for (let f = 0; f < seco.total; f += 1 / 60) e.passo([carro("troca", { plano: seco, feito: f })], 1 / 60)
    expect(Math.hypot(ele.x - naPorta.x, ele.y - naPorta.y)).toBeLessThan(0.1)
    expect(e.tirarSons().some((s) => s.tipo === "abastece")).toBe(false)
    rodar(e, [carro("sai", { x: q.x + 30 * Math.cos(h), y: q.y + 30 * Math.sin(h) })], 6)

    // com combustível: sai com a equipe e espera fora do caminho
    const plano = planoDaParada(true, undefined, "pneus", 14.8), T = tempoDoAbastecimento(plano)
    rodar(e, [carro("vem", { abastece: true })], 4)
    const v = noCarro(ele.x, ele.y)
    expect(Math.abs(v.l)).toBeGreaterThan(CARRO_TESTE.largura / 2 + 0.4)
    e.tirarSons()
    // a parada: o macaco sobe sem esperar por ele, e a equipe dos pneus trabalha junto
    let ergueu = -1
    for (let f = 0; f < plano.total; f += 1 / 60) {
      e.passo([carro("troca", { plano, feito: f, abastece: true })], 1 / 60)
      if (ergueu < 0 && e.ergueDe(-1) > 0) ergueu = f
      if (Math.abs(f - T / 2) < 1 / 120) {
        // encaixado: do lado da boca (esquerda, a padrão), atrás da cabine e à frente da roda de trás
        const n = noCarro(ele.x, ele.y)
        expect(n.l).toBeCloseTo(ladoDoAbastecedor(CARRO_TESTE.largura), 1)
        expect(n.f).toBeGreaterThan(-CARRO_TESTE.b + 0.5)
        expect(n.f).toBeLessThan(0.5)
        expect(ele.acao).toBe("mangueira")
        expect(e.rodasDe(-1)!.fora.some((x) => x > 0) || g.agora?.o === "pneus").toBe(true)
      }
    }
    expect(ergueu).toBeGreaterThanOrEqual(0)
    expect(ergueu).toBeLessThan(0.6)
    const sons = e.tirarSons(), bomba = sons.find((s) => s.tipo === "abastece")
    expect(bomba).toBeDefined()
    expect(bomba!.dur!).toBeLessThan(T)
    expect(bomba!.dur!).toBeGreaterThan(T - 1)
    expect(sons.filter((s) => s.tipo === "solta")).toHaveLength(1)
    // soltou: um passo para trás, e o tanque cheio antes de os pneus acabarem
    expect(T).toBeLessThan(plano.total)
    expect(Math.abs(noCarro(ele.x, ele.y).l)).toBeGreaterThan(ladoDoAbastecedor(CARRO_TESTE.largura) + ABASTECE.recua - 0.1)
    // o carro vai embora: ele volta para a bomba
    rodar(e, [carro("sai", { x: q.x + 30 * Math.cos(h), y: q.y + 30 * Math.sin(h), abastece: true })], 10)
    expect(Math.hypot(ele.x - naPorta.x, ele.y - naPorta.y)).toBeLessThan(0.1)
  })

  it("a boca do lado de lá da garagem: a mangueira dá a volta por trás do carro", () => {
    const e = new EquipeDoBox(p, pit, -1), g = e.garagens[e.garagemDa(vaga)]
    const outro = Object.entries({ esq: 1, dir: -1 }).find(([, l]) => l !== pit.lado)![1]
    const id = outro === 1 ? "carcara-v8" : "tormenta-v8"
    expect(bocaDoTanque(id).lado).toBe(outro)
    rodar(e, [carro("vem", { abastece: true, carro: id })], 4)
    expect(g.desvio).not.toBeNull()
    expect(noCarro(g.desvio!.x, g.desvio!.y).f).toBeLessThan(-CARRO_TESTE.b - 1)
    const ele = g.pessoas[NA_GARAGEM - 1]
    expect(Math.sign(noCarro(ele.x, ele.y).l)).toBe(outro)
  })
})

describe("a cena do abastecimento na vitrine (F8)", () => {
  it("entra na lista ao alcance das teclas 1 a 9 e o letreiro mostra os litros subindo", () => {
    const k = CENAS_ANIMACAO.findIndex((c) => c.id === "abastece")
    expect(k).toBeGreaterThanOrEqual(0)
    expect(k).toBeLessThan(9)
    const p = montarPista(PISTA_TESTE, { boxes: true }), textos: string[] = [], vistos: CarroNoBox[] = []
    const c = { set olharDe(_: unknown) {}, desenharRivais() {}, desenhar() {}, desenharBox(l: readonly CarroNoBox[]) { if (l[0]) vistos.push(l[0]) }, mostrarPodio() {}, esconderPodio() {}, luzesLargada() {}, reiniciarGrade() {}, limparDestrocos() {}, sentir() {}, modoCamera: 0, volanteNaMao: null } as unknown as Cena3D
    const hud = { canvas: { width: 800, height: 600 }, clearRect() {}, fillRect() {}, fillText(t: string) { textos.push(t) } } as unknown as CanvasRenderingContext2D
    const v = new VitrineAnimacoes(p, c, CARRO_TESTE, VISUAL_PADRAO, null)
    v.trocar(k)
    for (let n = 0; n < 30 * 14; n++) v.quadro(1 / 30, hud)
    // a primeira volta da cena (depois ela recomeça do tanque de antes)
    const ate = textos.indexOf("TANQUE 26,2 L")
    expect(ate).toBeGreaterThan(0)
    const litros = textos.slice(0, ate).filter((t) => t.startsWith("ABASTECENDO")).map((t) => +t.split(" ")[1].replace(",", "."))
    expect(litros[0]).toBeCloseTo(11.4)
    expect(Math.max(...litros)).toBeGreaterThan(20)
    for (let n = 1; n < litros.length; n++) expect(litros[n]).toBeGreaterThanOrEqual(litros[n - 1])
    expect(textos).toContain("TANQUE 26,2 L")
    expect(vistos.every((x) => x.abastece)).toBe(true)
  })
})
