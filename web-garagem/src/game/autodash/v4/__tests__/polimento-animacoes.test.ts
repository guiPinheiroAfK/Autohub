// Polimento das animações (dono, 24/12: "acho que também podemos polir todas as animações
// novamente"): sem pulo nem tremida (a pose contínua no tempo), nada atravessa nada (distâncias
// mínimas), tempo natural (acelera e freia) e a câmera da vitrine fora das garagens e da mureta.
import { beforeAll, describe, expect, it } from "vitest"
import { BufferAttribute, type Group, type InstancedMesh, Matrix4, type Points, Scene } from "three"
import { CARRO_TESTE, novoCarro } from "../carro"
import { ANDAR, BANDEIRA, BRACOS, Bandeirada, type CarroNoBox, EQUIPE, EquipeDoBox, NA_GARAGEM, RODA, mecanicoNaRoda, pneuNaMao } from "../equipe3d"
import { PIT, faixaTrabalho } from "../pit"
import { novoDano } from "../dano"
import { planoDaParada, servicoEm } from "../oficina"
import { PISTA_TESTE, montarPista, pontoLateral } from "../pista"
import { PODIO, animarPodio, montarPodio } from "../podio"
import { FUMACA_NASCE, Particulas } from "../particulas3d"
import { CENAS_ANIMACAO, CHEGADA, VitrineAnimacoes } from "../vitrine-animacoes"
import type { Cena3D } from "../render3d"
import { VISUAL_PADRAO } from "../visual"

beforeAll(() => {
  const base = { createImageData: (width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }), putImageData() {}, createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }) }
  const ctx = new Proxy(base as Record<string, unknown>, { get: (o, k) => (k in o ? o[k as string] : () => {}), set: () => true })
  ;(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) }
})

const p = montarPista(PISTA_TESTE, { boxes: true }), pit = p.pit!, vaga = pit.box - PIT.vaga
const i = Math.round(vaga / (p.comprimento / p.n)), q = pontoLateral(p, i, faixaTrabalho(p, pit)), h = p.rumo[i]
const DT = 1 / 60
const carro = (fase: CarroNoBox["fase"], extra: Partial<CarroNoBox> = {}): CarroNoBox => ({ quem: -1, x: q.x, y: q.y, psi: h, a: CARRO_TESTE.a, b: CARRO_TESTE.b, vaga, fase, largura: CARRO_TESTE.largura, ...extra })
/** No carro: m para a frente e m para a esquerda. */
const noCarro = (x: number, y: number) => ({ f: (x - q.x) * Math.cos(h) + (y - q.y) * Math.sin(h), l: -(x - q.x) * Math.sin(h) + (y - q.y) * Math.cos(h) })

/** Uma parada inteira (chega, troca, sai e a equipe volta), quadro a quadro; `olhar` vê cada quadro. */
function parada(servico: "tudo" | "pneus", olhar: (e: EquipeDoBox, c: CarroNoBox) => void) {
  const d = novoDano()
  if (servico === "tudo") { d.frente = 0.35; d.esquerda = 0.45; d.traseira = 0.15; d.rodas[0] = 0.6 }
  const plano = planoDaParada(true, d, servico, 14.8), e = new EquipeDoBox(p, pit, -1, new Scene())
  const vez = (c: CarroNoBox) => { e.passo([c], DT); olhar(e, c) }
  for (let k = 0; k < 180; k++) vez(carro("vem", { abastece: true }))
  for (let f = 0; f < plano.total; f += DT) vez(carro("troca", { plano, feito: f, abastece: true }))
  for (let k = 0; k < 480; k++) { const m = 3 * (k * DT) ** 2; vez(carro("sai", { x: q.x + Math.cos(h) * m, y: q.y + Math.sin(h) * m, abastece: true })) }
  return { e, plano }
}

describe("a equipe do box, sem pulo", () => {
  for (const servico of ["pneus", "tudo"] as const) it(`${servico}: ninguém sai nem para de um quadro para o outro, e quem anda livre acelera como gente`, () => {
    const rastro: { x: number; y: number }[][] = Array.from({ length: NA_GARAGEM }, () => [])
    let pior = 0, livre = 0
    parada(servico, (e) => { e.garagens[e.garagemDa(vaga)].pessoas.forEach((x, j) => rastro[j].push({ x: x.x, y: x.y })) })
    // o da mangueira dá o passo para trás num tranco (ver equipe3d.ts); os seis da troca, não
    for (let j = 0; j < EQUIPE.pessoas; j++) {
      const r = rastro[j]
      for (let k = 2; k < r.length; k++) {
        const v1x = (r[k - 1].x - r[k - 2].x) / DT, v1y = (r[k - 1].y - r[k - 2].y) / DT, v2x = (r[k].x - r[k - 1].x) / DT, v2y = (r[k].y - r[k - 1].y) / DT
        const a = Math.hypot(v2x - v1x, v2y - v1y) / DT
        // antes: 4,2 m/s num quadro (252 m/s²; até 447 com o pneu novo 1,6 m longe)
        pior = Math.max(pior, a)
        if (k < 180) livre = Math.max(livre, a) // saindo da garagem e esperando o carro: andar livre
        expect(Math.hypot(v2x, v2y)).toBeLessThanOrEqual(EQUIPE.corre * ANDAR.corrida + 1e-6)
      }
    }
    expect(livre).toBeLessThanOrEqual(ANDAR.acelera + 1e-6)
    // mais que isso só quem segue uma peça (o pneu e a asa, que têm começo e fim suaves, mas rápidos)
    expect(pior).toBeLessThan(100)
  })

  it("os braços vão para a pose nova por igual: nenhum ombro muda mais que BRACOS.teto por s", () => {
    let pior = 0
    const antes = new Float32Array(2 * pit.garagens.length * NA_GARAGEM).fill(NaN)
    parada("tudo", (e) => {
      const o = (e as unknown as { ombros: Float32Array }).ombros
      for (let n = 0; n < o.length; n++) { if (Number.isFinite(antes[n])) pior = Math.max(pior, Math.abs(o[n] - antes[n])); antes[n] = o[n] }
    })
    // antes: até 2,1 rad num quadro (a mão que sobe de pronto, a pistola, os braços erguidos)
    expect(pior).toBeLessThanOrEqual(BRACOS.teto * DT + 1e-6)
    expect(pior).toBeGreaterThan(0.05) // e eles se mexem
  })

  it("o macaco solta e o carro cai em ~0,12 s, não num quadro só", () => {
    let pior = 0, antes = 0, desceu = -1, k = 0, comecou = -1
    parada("pneus", (e, c) => {
      const er = e.ergueDe(-1)
      if (c.fase === "sai" && comecou < 0) comecou = k
      if (er < antes) pior = Math.max(pior, antes - er)
      if (comecou >= 0 && desceu < 0 && er === 0) desceu = (k - comecou) * DT
      antes = er; k++
    })
    expect(pior).toBeLessThan(EQUIPE.ergue / 3) // antes: os 0,07 m de uma vez
    expect(desceu).toBeGreaterThan(0.08)
    expect(desceu).toBeLessThan(0.2)
  })

  it("o pneu nunca anda sozinho: o mecânico está junto dele do cubo ao chão e do chão ao cubo", () => {
    let pior = 0
    parada("pneus", (e, c) => {
      if (c.fase !== "troca") return
      const pn = servicoEm(c.plano!, c.feito!)
      const m = pn && pn.passo.o === "pneus" ? pneuNaMao(pn.u) : null
      if (!m || m.pe < 0.02) return // deitado no chão, esperando
      const g = e.garagens[e.garagemDa(vaga)], n = noCarro(g.pessoas[0].x, g.pessoas[0].y)
      pior = Math.max(pior, Math.abs(n.f - (CARRO_TESTE.a + m.f)))
    })
    expect(pior).toBeLessThan(0.1) // antes: 1,36 m (a nova subia enquanto ele ainda corria até ela)
    // entre largar a velha e pegar a nova ele anda (de pé no meio) e a nova fica deitada
    const meio = (RODA.larga + RODA.anda) / 2
    expect(pneuNaMao(meio)!.pe).toBe(0)
    expect(mecanicoNaRoda(meio)!.carrega).toBe(false)
    expect(mecanicoNaRoda(meio)!.ag).toBeLessThan(0.05)
    expect(mecanicoNaRoda(RODA.anda - 1e-6)!.f).toBeCloseTo(mecanicoNaRoda(RODA.anda)!.f, 3)
  })

  it("os dois da asa ficam por fora da lataria com a asa no carro", () => {
    let pior = Infinity
    parada("tudo", (e, c) => {
      if (c.fase !== "troca") return
      const s = servicoEm(c.plano!, c.feito!)
      // a asa no carro: subindo da base e descendo nela (modelo.ts, TROCA_ASA: até 0,08 e de 0,86)
      if (s?.passo.o !== "traseira" || (s.u > 0.08 && s.u < 0.86)) return
      const g = e.garagens[e.garagemDa(vaga)]
      for (const j of [2, 3]) pior = Math.min(pior, Math.abs(noCarro(g.pessoas[j].x, g.pessoas[j].y).l) - CARRO_TESTE.largura / 2)
    })
    expect(pior).toBeGreaterThan(0.12) // antes: 0,9 m do meio, 5 cm para dentro da lateral
  })

  it("a martelada soa quando o martelo bate no painel", () => {
    const d = novoDano(); d.esquerda = 0.5
    const plano = planoDaParada(true, d, "tudo"), e = new EquipeDoBox(p, pit, -1, new Scene()), lat = plano.passos.find((x) => x.o === "esquerda")!
    for (let k = 0; k < 180; k++) e.passo([carro("vem")], DT)
    e.tirarSons()
    const braco = (e as unknown as { partes: InstancedMesh[] }).partes, k0 = e.garagemDa(vaga) * NA_GARAGEM + 2
    const mA = new Matrix4(), mT = new Matrix4(), ang: number[] = [], sons: number[] = []
    let t = 0
    for (let f = 0; f < lat.fim; f += DT) {
      e.passo([carro("troca", { plano, feito: f })], DT); t += DT
      braco[4].getMatrixAt(2 * k0 + 1, mA); braco[2].getMatrixAt(k0, mT)
      const L = mT.invert().multiply(mA).elements
      ang.push(f > lat.ini + 0.5 ? Math.atan2(L[1], L[0]) : NaN)
      if (e.tirarSons().some((x) => x.tipo === "martela") && f > lat.ini + 0.5) sons.push(ang.length - 1)
    }
    // a pancada: o braço chega de volta ao painel (desce de 1,15 rad)
    const bate: number[] = []
    for (let k = 1; k < ang.length; k++) if (ang[k - 1] > 1.15 && ang[k] <= 1.15) bate.push(k)
    // (a primeira, com o braço ainda chegando da pose de antes, não conta)
    const depois = sons.filter((s) => s >= bate[0] - 2)
    expect(depois.length).toBeGreaterThan(3)
    for (const s of depois) expect(Math.min(...bate.map((b) => Math.abs(b - s)))).toBeLessThanOrEqual(2) // antes: 7 quadros (0,12 s) antes
    void t
  })
})

describe("a bandeirada", () => {
  it("o fiscal começa parado e o braço leva a bandeira (ela abre o movimento aos poucos)", () => {
    const b = new Bandeirada(p, pit), haste = (b as unknown as { haste: Group }).haste, braco = (b as unknown as { braco: Group }).braco
    expect(braco).not.toBeNull()
    expect(haste.parent).toBe(braco)
    const ang = () => braco.rotation.z + haste.rotation.z // a haste no mundo do fiscal
    b.passo(true, DT)
    expect(Math.abs(ang() - 0.25)).toBeLessThan(0.01)
    let pior = 0, antes = ang(), maior = 0
    for (let k = 0; k < 120; k++) { b.passo(true, DT); pior = Math.max(pior, Math.abs(ang() - antes)); antes = ang(); maior = Math.max(maior, Math.abs(ang() - 0.25)) }
    expect(pior).toBeLessThan(BANDEIRA.lado * BANDEIRA.vel * DT * 1.6)
    expect(maior).toBeGreaterThan(BANDEIRA.lado * 0.9)
    // sumiu e voltou: começa de novo parada (antes voltava no meio do balanço)
    b.passo(false, DT); b.passo(true, DT)
    expect(Math.abs(ang() - 0.25)).toBeLessThan(0.01)
  })
})

describe("o pódio", () => {
  it("os braços começam parados, sem pulo no primeiro quadro, e o papel picado volta por cima do quadro", () => {
    const top = [0, 1, 2].map((k) => ({ nome: `P${k}`, def: CARRO_TESTE, visual: VISUAL_PADRAO }))
    const g = montarPodio(top), bracos = (g.userData.pilotos as Group[]).flatMap((x) => x.userData.bracos as Group[])
    const antes = bracos.map((b) => b.rotation.z)
    animarPodio(g, 0)
    bracos.forEach((b, k) => expect(b.rotation.z).toBeCloseTo(antes[k], 6)) // antes: até 0,16 rad
    animarPodio(g, PODIO.bracos.comeca * 2)
    expect(bracos.some((b, k) => Math.abs(b.rotation.z - antes[k]) > 0.05)).toBe(true)
    // a câmera (15 m, 5,2 m de altura) vê até ~10 m sobre o pódio: o papel nasce acima disso
    expect(PODIO.confete.alto).toBeGreaterThan(PODIO.cam.alto + PODIO.cam.dist * Math.tan((31 * Math.PI) / 180 - Math.atan((PODIO.cam.alto - PODIO.cam.mira) / PODIO.cam.dist)))
    const cf = g.userData.confete as Points
    expect(cf.geometry.getAttribute("position").count).toBe(PODIO.confete.n)
  })
})

describe("a fumaça", () => {
  it("nasce apagada e pequena e engrossa aos poucos (antes aparecia já opaca e com 2,4 m)", () => {
    const s = new Scene(), pt = new Particulas(s, p, null, 0x111111), c = novoCarro(CARRO_TESTE)
    c.girando = true; c.vRoda = 14; c.vx = 0
    const fumaca = (pt as unknown as { fumaca: Points }).fumaca, cor = fumaca.geometry.getAttribute("color") as BufferAttribute, tam = fumaca.geometry.getAttribute("tam") as BufferAttribute
    pt.soltarFumaca(c, DT, 0)
    const vivas = [...(pt as unknown as { fumacaVida: Float32Array }).fumacaVida].flatMap((v, k) => (v > 0 ? [k] : []))
    expect(vivas.length).toBeGreaterThan(0)
    for (const k of vivas) { expect(cor.getW(k)).toBeLessThan(0.01); expect(tam.getX(k)).toBeCloseTo(FUMACA_NASCE.tam, 2) }
    for (let n = 0; n < Math.ceil(FUMACA_NASCE.s / DT) + 1; n++) pt.soltarFumaca({ ...c, girando: false } as typeof c, DT, 0)
    for (const k of vivas) expect(cor.getW(k)).toBeGreaterThan(0.5) // a do burnout, bem grossa
  })
})

describe("a vitrine", () => {
  const cena = () => {
    const vistos: { de: number[] }[] = []
    const c = { set olharDe(o: { de: number[] } | null) { if (o) vistos.push(o) }, desenharRivais() {}, desenhar() {}, desenharBox() {}, mostrarPodio() {}, esconderPodio() {}, luzesLargada() {}, reiniciarGrade() {}, limparDestrocos() {}, sentir() {}, modoCamera: 0, volanteNaMao: null } as unknown as Cena3D
    return { c, vistos }
  }
  const hud = { canvas: { width: 800, height: 600 }, clearRect() {}, fillRect() {}, fillText() {} } as unknown as CanvasRenderingContext2D

  it("chegada: a câmera fica na pit lane, nunca dentro das garagens nem além da mureta", () => {
    const { c, vistos } = cena(), v = new VitrineAnimacoes(p, c, CARRO_TESTE, VISUAL_PADRAO, null)
    v.trocar(CENAS_ANIMACAO.findIndex((x) => x.id === "chegada"))
    for (let k = 0; k < 30 * 40; k++) v.quadro(1 / 30, hud)
    expect(vistos.length).toBeGreaterThan(100)
    const porta = Math.abs(faixaTrabalho(p, pit)) + 0.4 + PIT.trabalho
    for (const o of vistos) {
      // o lado (com sinal do pit) da câmera na pista
      const lat = pit.lado * (-(o.de[0] - p.x[i]) * Math.sin(h) + (o.de[1] - p.y[i]) * Math.cos(h))
      expect(lat).toBeLessThan(porta - 0.5) // antes: até 6,8 m dentro das garagens
      expect(lat).toBeGreaterThan(pit.mureta + PIT.meiaMureta + CHEGADA.folga - 0.3) // antes: na tela da mureta
    }
  })

  it("parada: o carro sai acelerando e segue no limitador até a cena recomeçar (antes parava a 44 m)", () => {
    const { c } = cena(), v = new VitrineAnimacoes(p, c, CARRO_TESTE, VISUAL_PADRAO, null)
    v.trocar(CENAS_ANIMACAO.findIndex((x) => x.id === "pneus"))
    const onde: { x: number; y: number }[] = []
    for (let k = 0; k < 30 * 25; k++) { v.quadro(1 / 30, hud); onde.push({ x: v.carro.x, y: v.carro.y }) }
    const passo = (k: number) => Math.hypot(onde[k].x - onde[k - 1].x, onde[k].y - onde[k - 1].y)
    // a cena recomeça quando o carro volta lá para trás; no último segundo antes disso ele anda no limitador
    const volta = onde.findIndex((_, k) => k > 0 && passo(k) > 30)
    expect(volta).toBeGreaterThan(30)
    for (let k = volta - 30; k < volta; k++) expect(passo(k) * 30).toBeCloseTo(PIT.limite / 3.6, 0)
  })
})
