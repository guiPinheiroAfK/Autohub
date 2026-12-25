// Animações mais fiéis à vida real (estudo 19, frente 5): o macaco com o peso, o semáforo do box,
// o fiscal agitando a quadriculada a ~1 Hz, o champanhe no pódio, as peças que quicam na batida,
// o pessoal saindo do grid, a suspensão da peça e a chama do nitro. Tempos dentro da faixa real e
// sem pulo de um quadro para o outro.
import { beforeAll, describe, expect, it } from "vitest"
import { type Group, type Mesh, type Points, Scene } from "three"
import { CARRO_TESTE, novoCarro } from "../carro"
import { BANDEIRA, Bandeirada, CABO, type CarroNoBox, EQUIPE, EquipeDoBox, MACACO, alturaDaSapata } from "../equipe3d"
import { PIT, faixaTrabalho } from "../pit"
import { novoDano } from "../dano"
import { planoDaParada } from "../oficina"
import { PISTA_TESTE, montarPista, pontoLateral } from "../pista"
import { PODIO, animarPodio, montarPodio } from "../podio"
import { DESTROCOS, Destrocos } from "../destrocos3d"
import { GRADE, PessoalDoGrid } from "../grade3d"
import { LARGADA } from "../largada"
import { SUSPENSAO, puloDe, rolagemDe, suspender } from "../suspensao3d"
import { CHAMA_NITRO, chamaDoNitro } from "../efeitos-carro"
import { DISCO, aquecerDiscos } from "../freio3d"
import { CENAS_ANIMACAO, CENAS_NOVAS, VitrineAnimacoes } from "../vitrine-animacoes"
import type { Cena3D } from "../render3d"
import { VISUAL_PADRAO } from "../visual"

beforeAll(() => {
  const base = { createImageData: (width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }), putImageData() {}, createLinearGradient: () => ({ addColorStop() {} }), measureText: () => ({ width: 10 }) }
  const ctx = new Proxy(base as Record<string, unknown>, { get: (o, k) => (k in o ? o[k as string] : () => {}), set: () => true })
  ;(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) }
})

const DT = 1 / 60
const p = montarPista(PISTA_TESTE, { boxes: true }), pit = p.pit!, vaga = pit.box - PIT.vaga
const i = Math.round(vaga / (p.comprimento / p.n)), q = pontoLateral(p, i, faixaTrabalho(p, pit)), h = p.rumo[i]
const carro = (fase: CarroNoBox["fase"], extra: Partial<CarroNoBox> = {}): CarroNoBox => ({ quem: -1, x: q.x, y: q.y, psi: h, a: CARRO_TESTE.a, b: CARRO_TESTE.b, vaga, fase, largura: CARRO_TESTE.largura, ...extra })

describe("o box como na vida real", () => {
  it("o macaco: o cabo desce solto até a sapata encostar e levanta o carro com o peso, em 0,2–0,5 s", () => {
    // a geometria: com o cabo em pé a sapata fica no chão; no fim, o carro está EQUIPE.ergue acima
    expect(alturaDaSapata(MACACO.solto)).toBeLessThan(MACACO.folga)
    expect(alturaDaSapata(CABO.ergueu) - MACACO.folga).toBeCloseTo(EQUIPE.ergue, 4)
    const e = new EquipeDoBox(p, pit, -1, new Scene()), g = () => e.garagens[e.garagemDa(vaga)]
    for (let k = 0; k < 180; k++) e.passo([carro("vem")], DT)
    const plano = planoDaParada(true, novoDano(), "pneus")
    let comecou = -1, encostou = -1, subiu = -1, pior = 0, antes = 0
    for (let k = 0; k * DT < plano.total; k++) {
      e.passo([carro("troca", { plano, feito: k * DT })], DT)
      const gg = g()
      if (comecou < 0 && gg.cabo < MACACO.solto) comecou = k
      if (encostou < 0 && gg.ergue > 0) encostou = k
      if (subiu < 0 && gg.ergue >= EQUIPE.ergue - 1e-6) subiu = k
      pior = Math.max(pior, gg.ergue - antes); antes = gg.ergue
    }
    expect(comecou).toBeGreaterThanOrEqual(0)
    const t = (subiu - comecou) * DT
    expect(t).toBeGreaterThanOrEqual(0.2); expect(t).toBeLessThanOrEqual(0.5)
    // a folga primeiro (sem levantar), depois o peso; nada de subir de um quadro para o outro
    expect(encostou).toBeGreaterThan(comecou)
    expect(pior).toBeLessThan(EQUIPE.ergue / 8)
  })

  it("o semáforo: vermelho com o carro no serviço, verde para ir, apagado depois", () => {
    const e = new EquipeDoBox(p, pit, -1, new Scene()), g = () => e.garagens[e.garagemDa(vaga)]
    e.passo([carro("vem")], DT)
    expect(g().luz).toBe("apagado")
    const plano = planoDaParada(true, novoDano(), "pneus")
    e.passo([carro("troca", { plano, feito: 0.5 })], DT)
    expect(g().luz).toBe("vermelho")
    e.passo([carro("sai", { x: q.x + Math.cos(h) * 0.5, y: q.y + Math.sin(h) * 0.5 })], DT)
    expect(g().luz).toBe("verde")
    e.passo([carro("sai", { x: q.x + Math.cos(h) * 20, y: q.y + Math.sin(h) * 20 })], DT)
    expect(g().luz).toBe("apagado")
  })

  it("os tempos de parada ficam na faixa real: troca de pneus 2–3 s (F1), tudo com o carro muito batido ~30 s (GT)", () => {
    expect(PIT.troca).toBeGreaterThanOrEqual(1.8); expect(PIT.troca).toBeLessThanOrEqual(3.5)
    const d = novoDano(); d.frente = d.esquerda = d.direita = d.traseira = 1; d.rodas[0] = 1
    const tudo = planoDaParada(true, d, "tudo").total
    expect(tudo).toBeGreaterThan(15); expect(tudo).toBeLessThan(45)
  })
})

describe("o fiscal da quadriculada", () => {
  it("agita a ~1 balanço por segundo (0,8–1,5 Hz), o corpo torce junto e o pano vem atrás da haste", () => {
    const hz = BANDEIRA.vel / (2 * Math.PI)
    expect(hz).toBeGreaterThanOrEqual(0.8); expect(hz).toBeLessThanOrEqual(1.5)
    const b = new Bandeirada(p, pit), f = (b as unknown as { fiscal: Group }).fiscal, pano = (b as unknown as { pano: Mesh }).pano
    let torce = 0, curva = 0
    for (let k = 0; k < 120; k++) {
      b.passo(true, DT)
      torce = Math.max(torce, Math.abs(f.rotation.y))
      const a = pano.geometry.getAttribute("position")
      curva = Math.max(curva, Math.abs(a.getZ(10)))
    }
    expect(torce).toBeGreaterThan(0.08)
    expect(curva).toBeGreaterThan(0.1)
  })
})

describe("o pódio", () => {
  const top = [0, 1, 2].map((k) => ({ nome: `P${k}`, def: CARRO_TESTE, visual: VISUAL_PADRAO }))
  it("o troféu na mão erguida do vencedor, a garrafa na de cada um, e o champanhe só depois de chacoalhar", () => {
    const g = montarPodio(top), jato = g.userData.jato as Points, C = PODIO.champanhe
    expect((g.userData.garrafas as Group[]).length).toBe(3)
    const vivas = () => (jato.userData.vida as Float32Array).reduce((n, v) => n + (v > 0 ? 1 : 0), 0)
    let pior = 0, antes: number[] | null = null
    for (let t = 0; t < C.estoura; t += DT) {
      animarPodio(g, t)
      const ang = (g.userData.pilotos as Group[]).map((x) => (x.userData.braco as Group[])[0].rotation.z)
      if (antes) ang.forEach((a, k) => { pior = Math.max(pior, Math.abs(a - antes![k]) / DT) })
      antes = ang
    }
    expect(vivas()).toBe(0)
    // os braços sobem por igual e chacoalham (uns 7 Hz, ±0,22 rad): nada de pulo
    expect(pior).toBeLessThan(12)
    for (let t = C.estoura; t < C.estoura + 1; t += DT) animarPodio(g, t)
    expect(vivas()).toBeGreaterThan(50)
    // o jato sai rápido e cai: uma gota não sobe mais que ~v²/2g acima do pódio
    const P = jato.geometry.getAttribute("position")
    for (let k = 0; k < P.count; k++) expect(P.getY(k)).toBeLessThan(2 + 1.2 + (C.jato * C.jato) / (2 * 9.81))
    // a pressão acaba: 6 meias-vidas depois quase nada sai
    for (let t = C.estoura + 1; t < C.estoura + 8 * C.acaba; t += DT) animarPodio(g, t)
    expect(vivas()).toBeLessThan(5)
  })
})

describe("os destroços", () => {
  const chao = () => 0
  it("a batida forte solta lascas e cacos que quicam, deitam no chão e somem; a fraca não solta nada", () => {
    const d = new Destrocos()
    d.batida(0, 0.3, 0, 20, 0, 0, 1, 0.05, 0xff0000)
    expect(d.quantas.pecas).toBe(0)
    d.batida(0, 0.3, 0, 20, 0, 0, 1, 0.8, 0xff0000)
    const n = d.quantas.pecas
    expect(n).toBeGreaterThan(5); expect(n).toBeLessThanOrEqual(DESTROCOS.pecas)
    expect(d.quantas.faiscas).toBeGreaterThan(20)
    let menor = Infinity, quicou = 0
    const vy = new Float32Array(DESTROCOS.pecas)
    for (let k = 0; k < 4 / DT; k++) {
      d.quadro(DT, chao)
      for (let j = 0; j < DESTROCOS.pecas; j++) {
        if (Number.isNaN(d.noChao[j])) continue
        menor = Math.min(menor, d.pos[3 * j + 1])
        if (vy[j] < -0.5 && d.vel[3 * j + 1] > 0) quicou++
        vy[j] = d.vel[3 * j + 1]
      }
    }
    expect(menor).toBeGreaterThanOrEqual(0) // nada atravessa o chão
    expect(quicou).toBeGreaterThan(3)
    // em 4 s todas pararam deitadas, e as faíscas (0,3–0,5 s) apagaram
    for (let j = 0; j < DESTROCOS.pecas; j++) if (!Number.isNaN(d.noChao[j])) expect(d.noChao[j]).toBeGreaterThanOrEqual(0)
    expect(d.quantas.faiscas).toBe(0)
    for (let k = 0; k < (DESTROCOS.fica + 1) / DT; k++) d.quadro(DT, chao)
    expect(d.quantas.pecas).toBe(0)
  })
})

describe("o pessoal do grid", () => {
  it("sai na primeira luz, cada um pelo seu lado sem cruzar o carro, e todos estão fora da pista antes de as luzes apagarem", () => {
    const gr = new PessoalDoGrid(0xff0000), m = pontoLateral(p, 0, 0), x = m.x, y = m.y, psi = p.rumo[0]
    gr.montar(x, y, psi)
    gr.sair(x, y, psi, pit.lado, p.muro, p.meia, m)
    const cs = Math.cos(psi), sn = Math.sin(psi), meia = CARRO_TESTE.largura / 2 + 0.2, comp = CARRO_TESTE.comprimento / 2 + 0.2
    let t = 0
    for (; t < 10 && !gr.fora; t += DT) {
      gr.quadro(DT, () => 0, { x, y }, true)
      for (const g of gr.gente) {
        const f = (g.x - x) * cs + (g.y - y) * sn, l = -(g.x - x) * sn + (g.y - y) * cs
        if (Math.abs(f) < comp && Math.abs(l) < meia) throw new Error(`dentro ${gr.gente.indexOf(g)} t=${t.toFixed(2)} f=${f.toFixed(2)} l=${l.toFixed(2)} lado=${pit.lado}`)
      }
    }
    // as cinco luzes levam LARGADA.luzes × intervalo e apagam no mínimo `esperaMin` depois
    expect(t).toBeLessThan(LARGADA.luzes * LARGADA.intervalo + LARGADA.esperaMin + 1.5)
    for (const g of gr.gente) expect(Math.abs(-(g.x - x) * sn + (g.y - y) * cs)).toBeGreaterThan(p.meia)
    expect(GRADE.anda).toBeLessThanOrEqual(3.5) // um trote, não uma corrida
  })
})

describe("a suspensão e o nitro (sinais da frente 4)", () => {
  it("sem a peça a rolagem é a de fábrica; com ela, a fração; e a mola não pula", () => {
    expect(rolagemDe(CARRO_TESTE)).toBe(SUSPENSAO.rolagemPorG)
    expect(puloDe(CARRO_TESTE)).toBe(1)
    const duro = { ...CARRO_TESTE, suspensao: { rolagem: 0.5, pulo: 0.6 } }
    expect(rolagemDe(duro)).toBeCloseTo(SUSPENSAO.rolagemPorG * 0.5)
    expect(puloDe(duro)).toBe(0.6)
    const g = { userData: { chassi: { rotation: { x: 0, z: 0 } } } as Record<string, unknown> }, c = { ax: 0, ay: 0, def: CARRO_TESTE }
    suspender(g, c, DT)
    c.ay = 15; c.ax = -12 // uma batida: a aceleração pula de 0 para 1,5 g
    let pior = 0, antes = 0
    const ch = g.userData.chassi as { rotation: { x: number; z: number } }
    for (let k = 0; k < 120; k++) { suspender(g, c, DT); pior = Math.max(pior, Math.abs(ch.rotation.x - antes)); antes = ch.rotation.x }
    expect(pior).toBeLessThan(0.01)
    expect(ch.rotation.x).toBeGreaterThan(0.03)
  })

  it("a chama do nitro: só com ele aceso, azul", () => {
    const c = novoCarro(CARRO_TESTE)
    expect(chamaDoNitro(c, 1)).toBeNull()
    expect(chamaDoNitro({ nitroAceso: true }, 1)).toBeGreaterThan(0.5)
    expect(CHAMA_NITRO.cor & 0xff).toBeGreaterThan((CHAMA_NITRO.cor >> 16) & 0xff)
  })
})

describe("o freio quente", () => {
  it("as freadas da vitrine (250 → 70 km/h) levam o disco da frente além do brilho", () => {
    const F = CENAS_NOVAS.freio, t = [DISCO.ar, DISCO.ar], c = { ax: 0, vx: 0, def: CARRO_TESTE }
    let maior = 0
    for (let k = 0; k < 40 / DT; k++) {
      const u = (k * DT) % (F.acelera + F.freia), freando = u >= F.acelera, f = freando ? (u - F.acelera) / F.freia : 0
      c.vx = freando ? F.de + (F.ate - F.de) * f : F.ate + (F.de - F.ate) * (u / F.acelera)
      c.ax = freando ? -(F.de - F.ate) / F.freia : 3
      aquecerDiscos(t, c, DT)
      maior = Math.max(maior, t[0])
    }
    expect(maior).toBeGreaterThan(DISCO.brilha)
  })
})

describe("as cenas novas da vitrine (F8)", () => {
  it("cada uma roda, mira a câmera e não quebra", () => {
    let olhou = 0
    const c = {
      set olharDe(o: unknown) { if (o) olhou++ }, desenharRivais() {}, desenhar() {}, desenharBox() {}, mostrarPodio() {}, esconderPodio() {},
      luzesLargada() {}, reiniciarGrade() {}, limparDestrocos() {}, sentir() {}, modoCamera: 0, volanteNaMao: null,
    } as unknown as Cena3D
    const hud = { canvas: { width: 800, height: 600 }, clearRect() {}, fillRect() {}, fillText() {} } as unknown as CanvasRenderingContext2D
    const v = new VitrineAnimacoes(p, c, CARRO_TESTE, VISUAL_PADRAO, null)
    for (const id of ["piloto", "largada", "batida", "freio"]) {
      const k = CENAS_ANIMACAO.findIndex((x) => x.id === id)
      expect(k, id).toBeGreaterThanOrEqual(0)
      v.trocar(k); olhou = 0
      for (let n = 0; n < 30 * 10; n++) v.quadro(1 / 30, hud)
      expect(olhou, id).toBeGreaterThan(200)
      expect(Number.isFinite(v.carro.x), id).toBe(true)
    }
  })
})
