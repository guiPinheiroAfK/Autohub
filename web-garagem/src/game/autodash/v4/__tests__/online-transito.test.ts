// Trânsito com amigos (40): o dono simula os veículos em volta de todos e o convidado recebe os
// mesmos. Sem rede de verdade: canais falsos com atraso, jitter e perda num relógio virtual.
import { describe, expect, it } from "vitest"
import { CARRO_PADRAO } from "../carros"
import { HZ, novoCarro } from "../carro"
import { difS } from "../disputa"
import { novoMundo } from "../mundo"
import { montarPista, pontoLateral, projetar } from "../pista"
import { FISICA } from "../salvos"
import { PISTA_RODOVIA, TRANSITO, type Transito, VIAS, novoTransito, passoTransito, quantos } from "../trafego"
import { VISUAL_PADRAO } from "../visual"
import { CorridaOnline, irParaGrid } from "../online/corrida"
import { lerEvento } from "../online/protocolo"
import { SalaConvidado, SalaHost, maxJogadores } from "../online/sala"
import { TRANSITO_SALA, TransitoRecebido, ehTransito, escreverTransito, lerPacoteTransito } from "../online/transito-sala"
import { type Canal, RelogioVirtual, comDesvio, parFalso } from "../online/transporte"

const rod = montarPista(PISTA_RODOVIA), def = CARRO_PADRAO.def, L = rod.comprimento
const CFG = { pista: PISTA_RODOVIA.id, voltas: 0, fisica: FISICA }
const eu = (nome: string) => ({ nome, idFisica: def.id, carro: CARRO_PADRAO.id, pintura: 0, visual: VISUAL_PADRAO })

/** Um jogador que anda na faixa `f` a `v` m/s, sem física (só para o trânsito ver). */
function boneco(s: number, f: number, v: number) {
  const c = novoCarro(def), o = { carro: c, proj: { i: 0, s, lado: TRANSITO.faixas[f], rumo: 0 }, s }
  const por = () => { const i = Math.round(o.s) % rod.n, q = pontoLateral(rod, i, TRANSITO.faixas[f]); c.x = q.x; c.y = q.y; c.psi = rod.rumo[i]; c.vx = v; o.proj = projetar(rod, q.x, q.y, i) }
  por()
  return { ...o, get carro() { return c }, get proj() { return o.proj }, andar(dt: number) { o.s = (o.s + v * dt) % L; por() } }
}
const emVolta = (tr: Transito, s: number) => tr.carros.filter((k, n) => n < tr.vagasMao && k.ativo && difS(k.proj.s - s, L) > -TRANSITO.atras && difS(k.proj.s - s, L) < TRANSITO.longe).length

describe("trânsito para vários jogadores", () => {
  it("quem se separa continua com trânsito em volta, e ninguém vê veículo aparecer do nada na frente", () => {
    const a = boneco(130, 0, 60), b = boneco(116, 1, 34)
    const tr = novoTransito(rod, 3, a, 0, "expressa", false, TRANSITO_SALA.grupos)
    const antes = tr.carros.map((k) => k.repostos)
    let perto = 0
    for (let k = 0; k < HZ * 70; k++) {
      a.andar(1 / HZ); b.andar(1 / HZ)
      passoTransito(tr, rod, null, 1 / HZ, [a, b], null, 2)
      tr.carros.forEach((c, n) => {
        if (!c.ativo || c.repostos === antes[n]) { antes[n] = c.repostos; return }
        antes[n] = c.repostos
        for (const o of [a, b]) { const ds = difS(c.proj.s - o.proj.s, L); if (ds > -100 && ds < 400) perto++ }
      })
    }
    const n = quantos(tr.intensidade, "expressa").mao
    expect(Math.abs(difS(a.proj.s - b.proj.s, L))).toBeGreaterThan(1500)
    expect(perto).toBe(0)
    expect(emVolta(tr, a.proj.s)).toBeGreaterThan(n * 0.7)
    expect(emVolta(tr, b.proj.s)).toBeGreaterThan(n * 0.7)
  }, 60_000)

  it("o farol do amigo também pede passagem (cada veículo ouve quem está perto dele)", () => {
    const a = boneco(3000, 3, 30), b = boneco(130, 2, 30)
    const tr = novoTransito(rod, 5, b, 0, "expressa", false, 2)
    const k = tr.carros.find((c) => c.ativo && c.tipo !== "caminhao" && c.tipo !== "onibus" && c.faixa === 2)!
    // sozinho na faixa do b, 40 m à frente
    tr.carros.forEach((c) => { if (c !== k) c.ativo = false })
    const i = 170, q = pontoLateral(rod, i, TRANSITO.faixas[2])
    k.carro.x = q.x; k.carro.y = q.y; k.carro.psi = rod.rumo[i]; k.carro.vx = 30; k.proj = projetar(rod, q.x, q.y, i)
    const farol = { buzina: false, farol: true, alerta: false, seta: 0 as const }
    for (let n = 0; n < HZ * 2 && !k.troca; n++) { a.andar(1 / HZ); b.andar(1 / HZ); passoTransito(tr, rod, null, 1 / HZ, [a, { carro: b.carro, proj: b.proj, sinais: farol }], null, 2) }
    expect(k.troca).not.toBeNull()
  })
})

describe("pacote do trânsito", () => {
  const a = boneco(130, 0, 40), tr = novoTransito(rod, 7, a, 1, "dupla", false, TRANSITO_SALA.grupos)
  const b = escreverTransito(tr, 4, 1234.5, true, new Set([0]))

  it("vai e volta, cabe numa mensagem de rede e traz a contramão", () => {
    const p = lerPacoteTransito(b, tr.carros.length, L)!
    const vivos = tr.carros.filter((k) => k.ativo)
    expect(p.veiculos).toHaveLength(vivos.length)
    expect(p).toMatchObject({ seq: 4, tempo: 1234.5, intensidade: 1 })
    expect(p.veiculos[0].buzinou).toBe(true)
    for (const q of p.veiculos) {
      const k = tr.carros[q.n]
      expect(q.s).toBeCloseTo(k.proj.s, 2)
      expect(q.lado).toBeCloseTo(k.proj.lado, 2)
      expect(q.faixa).toBe(k.faixa)
    }
    expect(p.veiculos.some((q) => q.v < -5 && Math.abs(Math.abs(q.drumo) - Math.PI) < 0.1)).toBe(true)
    for (const via of ["dupla", "expressa"] as const) {
      const vagas = (VIAS[via].quantosMao[1] + VIAS[via].quantosContra[1]) * TRANSITO_SALA.grupos
      expect(14 + 15 * vagas).toBeLessThan(1150)
    }
  })

  it("lixo, pacote cortado e índice fora das vagas são jogados fora", () => {
    expect(ehTransito(new ArrayBuffer(52))).toBe(false)
    expect(lerPacoteTransito(b.slice(0, b.byteLength - 1), tr.carros.length, L)).toBeNull()
    expect(lerPacoteTransito(b, 3, L)).toBeNull()
    expect(lerPacoteTransito("x", 99, L)).toBeNull()
    const ruim = b.slice(0); new DataView(ruim).setUint8(15, 7) // tipo que não existe
    expect(lerPacoteTransito(ruim, tr.carros.length, L)).toBeNull()
    expect(lerEvento(JSON.stringify({ t: "placar", pontos: -1, melhor: 0, combo: 0 }))).toBeNull()
    expect(lerEvento(JSON.stringify({ t: "placares", lista: [{ id: 99, pontos: 1, melhor: 1, combo: 0 }] }))).toBeNull()
  })
})

describe("sala de trânsito ao vivo", () => {
  function montar(atrasoMs: number, perda: number) {
    const rel = new RelogioVirtual()
    const host = new SalaHost(comDesvio(rel, 0), eu("DONO"), CFG)
    const [x, y] = parFalso(rel, { atrasoMs, jitterMs: 10, perda }, 3)
    host.adicionar(x)
    const conv = new SalaConvidado(comDesvio(rel, 54_321), y, eu("ANA"), CFG)
    const ladoHost: Canal = x
    const cs = [host, conv].map((s) => {
      const on = new CorridaOnline(s, rod), w = novoMundo(rod, def)
      const base = boneco(130, 0, 0), tr = novoTransito(rod, 9, base, 0, "expressa", false, TRANSITO_SALA.grupos)
      if (!s.host) on.receberTransito(tr)
      return { s, on, w, tr }
    })
    return { rel, host, conv, cs, ladoHost }
  }

  it("até 8, sem bots nem classificação, e a fila sai na mão certa", () => {
    const { host, rel } = montar(40, 0)
    rel.avancar(1000)
    host.ajustar({ bots: 5, classif: 2, via: "dupla" })
    expect(maxJogadores(PISTA_RODOVIA.id)).toBe(8)
    expect(host.jogadores.some((j) => j.bot)).toBe(false)
    host.iniciar(0.5)
    expect(host.classif).toBeNull()
    expect(host.largada).not.toBeNull()
    for (let k = 0; k < 8; k++) { const w = novoMundo(rod, def); irParaGrid(w, k); expect(w.proj.lado).toBeLessThan(0); expect(w.proj.s).toBeGreaterThan(20) }
  })

  it("com 60 ms e 5% de perda o convidado vê os mesmos veículos, a menos de 1 m; o placar chega aos dois", () => {
    const { rel, host, conv, cs } = montar(60, 0.05)
    rel.avancar(2000)
    host.iniciar(0.5)
    const [h, g] = cs
    h.on.placar = { pontos: 10, melhor: 500, combo: 2 }; g.on.placar = { pontos: 20, melhor: 900, combo: 0 }
    const erros: number[] = []
    let trocou = 0
    for (let q = 0; q < 60 * 25; q++) {
      rel.avancar(rel.t + 1000 / 60)
      for (const c of cs) c.on.quadro(c.w, 1 / 60)
      const anda = q > 60 * 5
      if (anda) for (let k = 0; k < 4; k++) {
        passoTransito(h.tr, rod, null, 1 / HZ, [h.w, ...h.on.remotosComoCorredores()], null, 2)
        g.on.recebido!.passo(1 / HZ, g.s.agoraSala())
      }
      for (const c of cs) c.on.quadroTransito(c.tr, anda)
      if (q > 60 * 8) h.tr.carros.forEach((k, n) => {
        const o = g.tr.carros[n]
        if (!k.ativo || !o.ativo || k.tipo !== o.tipo || Math.abs(difS(k.proj.s - o.proj.s, L)) > 100) return
        erros.push(Math.hypot(k.carro.x - o.carro.x, k.carro.y - o.carro.y))
        if (o.troca) trocou++
      })
    }
    erros.sort((a, b) => a - b)
    const p95 = erros[Math.floor(erros.length * 0.95)], media = erros.reduce((a, b) => a + b, 0) / erros.length
    console.info(`[trânsito na sala] erro médio ${media.toFixed(2)} m, p95 ${p95.toFixed(2)} m, ${erros.length} medidas`)
    expect(media).toBeLessThan(0.5)
    expect(p95).toBeLessThan(1)
    expect(trocou).toBeGreaterThan(0)
    expect(conv.placares.get(0)).toEqual({ pontos: 10, melhor: 500, combo: 2 })
    expect(host.placares.get(1)).toEqual({ pontos: 20, melhor: 900, combo: 0 })
    // o dono sai: o convidado segue com os veículos que tinha, agora simulados por ele
    const n = g.tr.carros.filter((k) => k.ativo).length
    host.fechar(); rel.avancar(rel.t + 500)
    expect(g.on.recebeTransito).toBe(false)
    for (let k = 0; k < HZ * 3; k++) passoTransito(g.tr, rod, null, 1 / HZ, [g.w])
    expect(g.tr.carros.filter((k) => k.ativo).length).toBeGreaterThan(n * 0.6)
  }, 60_000)

  it("o upload do dono com a sala cheia fica abaixo de 1 Mbit/s", () => {
    const vagas = VIAS.expressa.quantosMao[1] * TRANSITO_SALA.grupos, convidados = maxJogadores(PISTA_RODOVIA.id) - 1
    const bits = convidados * TRANSITO_SALA.hz * (14 + 15 * vagas + 85) * 8
    console.info(`[trânsito na sala] ${(bits / 1000).toFixed(0)} kbit/s de veículos com ${convidados} convidados`)
    expect(bits).toBeLessThan(1_000_000)
  })

  it("batido aqui, o veículo fica solto um instante e depois volta ao lugar do dono sem pular", () => {
    const base = boneco(130, 0, 0), tr = novoTransito(rod, 9, base, 0, "expressa", false, 2), meu = novoTransito(rod, 9, base, 0, "expressa", false, 2)
    const r = new TransitoRecebido(meu, rod)
    r.receber(escreverTransito(tr, 1, 0, false)); r.quadro(0); r.passo(1 / HZ, 0)
    const n = meu.carros.findIndex((k) => k.ativo), k = meu.carros[n], x0 = k.carro.x, y0 = k.carro.y
    k.carro.vy = 4; r.soltar(n)
    let maior = 0, longe = 0
    for (let q = 0; q < HZ * 2; q++) {
      const x = k.carro.x, y = k.carro.y
      r.passo(1 / HZ, 0)
      maior = Math.max(maior, Math.hypot(k.carro.x - x, k.carro.y - y)); longe = Math.max(longe, Math.hypot(k.carro.x - x0, k.carro.y - y0))
    }
    expect(longe).toBeGreaterThan(0.2)
    expect(maior).toBeLessThan(0.15)
    expect(Math.hypot(k.carro.x - x0, k.carro.y - y0)).toBeLessThan(0.1)
  })
})
