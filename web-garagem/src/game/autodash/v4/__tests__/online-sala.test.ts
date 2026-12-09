// Sala ao vivo (E2) sem rede de verdade: quatro jogadores com pilotos automáticos, cada um no
// seu mundo, ligados por canais falsos com atraso, jitter e perda num relógio virtual.
// Critérios do prompt B (06-online-host.md, seção 8): 1 erro do remoto, 2 mesma ordem com 150 ms,
// 3 largada junta, 6 host que sai, 8 upload do host. Os números saem no console.
import { describe, expect, it } from "vitest"
import { CARRO_PADRAO } from "../carros"
import { HZ } from "../carro"
import { type Largada, novaLargada, passoLargada, presa } from "../largada"
import { linhaDeCorrida, perfil } from "../linha"
import { type Mundo, novoMundo, passoMundo } from "../mundo"
import { type Piloto, comandar } from "../piloto"
import { PISTA_TESTE, montarPista } from "../pista"
import { FISICA } from "../salvos"
import { CorridaOnline, irParaGrid } from "../online/corrida"
import { VISUAL_PADRAO } from "../visual"
import { SalaConvidado, SalaHost, type Sessao } from "../online/sala"
import { type CanalFalso, RelogioVirtual, type Rede, comDesvio, parFalso } from "../online/transporte"

const pista = montarPista(PISTA_TESTE)
const def = CARRO_PADRAO.def
const linha = linhaDeCorrida(pista)
const piloto = (fator: number): Piloto => { const v = perfil(linha, def, { fator }); return { trajeto: linha, alvo: (_w, i) => v[i] } }
const CFG = { pista: PISTA_TESTE.id, voltas: 1, fisica: FISICA }
/** Cabeçalho estimado por mensagem no canal de dados: IP 20 + UDP 8 + DTLS ~29 + SCTP 28. */
const CABECALHO = 85

interface Cliente {
  nome: string
  sessao: Sessao
  corrida: CorridaOnline
  w: Mundo
  pil: Piloto
  largada: Largada | null
  /** Instante virtual (ms) em que as luzes apagaram aqui. */
  apagouEm: number | null
  /** Instante virtual (ms) em que cruzou a chegada. */
  chegouEm: number | null
}

interface Montagem { rel: RelogioVirtual; host: SalaHost; clientes: Cliente[]; ladoHost: CanalFalso[] }

function montar(rede: Rede, n = 4): Montagem {
  const rel = new RelogioVirtual()
  const nomes = ["HOST", "ANA", "BETO", "CAIO"]
  const eu = (k: number) => ({ nome: nomes[k], idFisica: def.id, carro: "padrao", pintura: k, visual: { ...VISUAL_PADRAO, pintura: k } })
  const host = new SalaHost(comDesvio(rel, 0), eu(0), CFG)
  const sessoes: Sessao[] = [host], ladoHost: CanalFalso[] = []
  // relógios das máquinas bem diferentes: quem acerta é o ping
  const desvios = [0, 123_456, -9_870, 4_321]
  for (let k = 1; k < n; k++) {
    const [a, b] = parFalso(rel, rede, 100 + k)
    host.adicionar(a)
    ladoHost.push(a)
    sessoes.push(new SalaConvidado(comDesvio(rel, desvios[k]), b, eu(k), CFG))
  }
  const fatores = [0.86, 0.84, 0.82, 0.8]
  const clientes = sessoes.map((s, k): Cliente => ({
    nome: nomes[k], sessao: s, corrida: new CorridaOnline(s, pista), w: novoMundo(pista, def), pil: piloto(fatores[k]),
    largada: null, apagouEm: null, chegouEm: null,
  }))
  return { rel, host, clientes, ladoHost }
}

/** Um quadro de 60 Hz em cada cliente: os passos de física e a corrida, como no jogo. */
function quadro(m: Montagem, dtMs: number) {
  m.rel.avancar(m.rel.t + dtMs)
  const dt = dtMs / 1000, passos = Math.round(dt * HZ)
  for (const c of m.clientes) {
    for (let i = 0; i < passos; i++) {
      let cmd = comandar(c.w, c.pil)
      let segura = c.corrida.preso
      if (c.largada) {
        const antes = c.largada.apagou
        passoLargada(c.largada, 1 / HZ, cmd.gas)
        if (!antes && c.largada.apagou) c.apagouEm = m.rel.t
        segura = presa(c.largada)
      }
      if (segura) cmd = { ...cmd, gas: 0, freio: 1 }
      passoMundo(c.w, cmd)
      const antes = c.corrida.meuTempo
      c.corrida.passo(c.w, cmd)
      if (antes === null && c.chegouEm === null && c.corrida.voltasFeitas >= c.sessao.voltas && c.apagouEm !== null) c.chegouEm = m.rel.t
    }
    const sorte = c.corrida.quadro(c.w, dt)
    if (sorte !== null) c.largada = novaLargada(sorte)
  }
}

/** Mede o erro de cada carro remoto contra o carro verdadeiro no mesmo instante virtual. */
function medir(m: Montagem, erros: number[], saltos: number[], antes: Map<string, { x: number; y: number; vx: number; vy: number }>) {
  for (const ver of m.clientes) {
    for (const [id, r] of ver.sessao.remotos) {
      if (!r.ultimo) continue
      const dono = m.clientes.find((c) => c.sessao.eu === id)!
      const v = dono.w.carro
      erros.push(Math.hypot(r.carro.x - v.x, r.carro.y - v.y))
      const k = `${ver.nome}>${id}`, a = antes.get(k)
      // salto: quanto o carro mostrado andou além do que o verdadeiro andou no quadro
      if (a) saltos.push(Math.hypot((r.carro.x - a.x) - (v.x - a.vx), (r.carro.y - a.y) - (v.y - a.vy)))
      antes.set(k, { x: r.carro.x, y: r.carro.y, vx: v.x, vy: v.y })
    }
  }
}

const p95 = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(s.length * 0.95))] }

/** Do convite à chegada de todos; devolve os números. */
function correr(rede: Rede) {
  const m = montar(rede)
  const Q = 1000 / 60
  for (let t = 0; t < 2500; t += Q) quadro(m, Q) // entram e acertam o relógio
  // cada um na sua vaga da grade (o jogo faz o mesmo quando a vaga chega)
  for (const c of m.clientes) irParaGrid(c.w, c.sessao.eu)
  const sincronizados = m.clientes.slice(1).every((c) => (c.sessao as SalaConvidado).sincronizado)
  const desvioRelogio = m.clientes.slice(1).map((c) => Math.abs(c.sessao.agoraSala() - m.host.agoraSala()))
  m.host.largar(0.5)
  const bytes0 = m.host.bytesEnviados, pacotes0 = m.host.pacotesEnviados, t0 = m.rel.t
  const erros: number[] = [], saltos: number[] = [], antes = new Map()
  let tUpload = 0
  for (let t = 0; t < 240_000; t += Q) {
    quadro(m, Q)
    if (m.clientes.every((c) => c.corrida.apagaEm !== null)) medir(m, erros, saltos, antes)
    // upload medido com todos correndo (antes da primeira chegada)
    if (!tUpload && m.clientes.some((c) => c.corrida.meuTempo !== null)) tUpload = m.rel.t
    if (m.clientes.every((c) => c.sessao.resultado?.final)) break
  }
  const segundos = (tUpload - t0) / 1000
  const kBs = ((m.host.bytesEnviados - bytes0) + (m.host.pacotesEnviados - pacotes0) * CABECALHO) / 1000 / segundos
  return { m, erros, saltos, sincronizados, desvioRelogio, kBs, segundos }
}

describe("sala ao vivo com rede falsa", () => {
  it("critérios 1, 3 e 8: 4 jogadores, 60 ms de ida, ±20 ms, 5% de perda", () => {
    const { m, erros, saltos, sincronizados, desvioRelogio, kBs, segundos } = correr({ atrasoMs: 60, jitterMs: 20, perda: 0.05 })
    const apagou = m.clientes.map((c) => c.apagouEm!)
    const espalhoLargada = Math.max(...apagou) - Math.min(...apagou)
    const errP95 = p95(erros), saltoMax = Math.max(...saltos)
    console.info(`[E2] 60 ms ±20, 5% perda: erro do remoto p95 ${errP95.toFixed(2)} m (máx ${Math.max(...erros).toFixed(2)} m, ${erros.length} amostras); maior salto ${saltoMax.toFixed(2)} m; largadas espalhadas em ${espalhoLargada.toFixed(1)} ms; relógios a ${desvioRelogio.map((d) => d.toFixed(1)).join("/")} ms do host; upload do host ${kBs.toFixed(1)} kB/s em ${segundos.toFixed(0)} s (dados + ${CABECALHO} B por mensagem)`)
    expect(sincronizados).toBe(true)
    // o visual de cada um chegou a todos (neste teste a pintura é a ordem do nome)
    for (const c of m.clientes) for (const j of c.sessao.jogadores) expect(j.visual.pintura).toBe(m.clientes.findIndex((o) => o.nome === j.nome))
    expect(errP95).toBeLessThanOrEqual(1.5)
    expect(saltoMax).toBeLessThanOrEqual(3)
    expect(espalhoLargada).toBeLessThanOrEqual(30)
    expect(kBs).toBeLessThanOrEqual(25)
    expect(m.clientes.every((c) => c.sessao.resultado?.final)).toBe(true)
  }, 120_000)

  it("critério 2: com 150 ms a prova termina e os quatro veem a mesma ordem e os mesmos tempos", () => {
    const { m } = correr({ atrasoMs: 150, jitterMs: 20, perda: 0.05 })
    const res = m.clientes.map((c) => JSON.stringify(c.sessao.resultado))
    const ordem = m.clientes[0].sessao.resultado!.ordem
    const nome = (id: number) => m.clientes.find((c) => c.sessao.eu === id)!.nome
    console.info(`[E2] 150 ms: ${ordem.map((o, k) => `${k + 1}º ${nome(o.id)} ${o.tempo!.toFixed(3)} s`).join(", ")}`)
    expect(new Set(res).size).toBe(1)
    expect(ordem.every((o) => o.tempo !== null)).toBe(true)
    // o tempo de cada um é o do relógio da sala: bate com o tempo virtual de verdade
    for (const c of m.clientes) {
      const real = (c.chegouEm! - c.apagouEm!) / 1000
      const dito = ordem.find((o) => o.id === c.sessao.eu)!.tempo!
      console.info(`[E2] 150 ms: ${c.nome} anunciou ${dito.toFixed(3)} s; tempo real ${real.toFixed(3)} s`)
      expect(Math.abs(dito - real)).toBeLessThanOrEqual(0.05)
    }
  }, 120_000)

  it("critério 6: dono fecha a sala ou cai em silêncio; os convidados sabem em até 8 s", () => {
    for (const modo of ["fecha", "cai"] as const) {
      const m = montar({ atrasoMs: 60, jitterMs: 20, perda: 0.05 })
      const Q = 1000 / 60
      for (let t = 0; t < 2500; t += Q) quadro(m, Q)
      m.host.largar(0.5)
      for (let t = 0; t < 10_000; t += Q) quadro(m, Q)
      const t0 = m.rel.t
      if (modo === "fecha") m.host.fechar()
      else { for (const c of m.ladoHost) c.cortar(); m.host.aoMudar = null }
      const quando = new Map<string, number>()
      for (let t = 0; t < 12_000 && quando.size < 3; t += Q) {
        m.rel.avancar(m.rel.t + Q)
        for (const c of m.clientes.slice(1)) if (c.sessao.hostSaiu && !quando.has(c.nome)) quando.set(c.nome, m.rel.t - t0)
      }
      const pior = Math.max(...quando.values())
      console.info(`[E2] dono ${modo === "fecha" ? "fechou a sala" : "caiu em silêncio"}: convidados avisados em ${[...quando.values()].map((v) => (v / 1000).toFixed(2)).join("/")} s`)
      expect(quando.size).toBe(3)
      expect(pior).toBeLessThanOrEqual(8000)
      for (const c of m.clientes.slice(1)) expect(c.sessao.aviso).toBeTruthy()
    }
  })

  it("quem largou fica no resultado: com o tempo se chegou antes de cair, sem tempo se caiu antes", () => {
    const m = montar({ atrasoMs: 60, jitterMs: 20, perda: 0.05 })
    const Q = 1000 / 60
    for (let t = 0; t < 2500; t += Q) quadro(m, Q)
    m.host.largar(0.5)
    const [, ana, beto] = m.clientes
    let cortouAna = false, cortouBeto = false
    for (let t = 0; t < 200_000 && !m.host.resultado?.final; t += Q) {
      quadro(m, Q)
      // BETO cai no meio da volta; ANA cai logo depois de chegar (aba fechada)
      if (!cortouBeto && t > 20_000) { cortouBeto = true; m.ladoHost[1].cortar() }
      if (!cortouAna && ana.corrida.meuTempo !== null) { cortouAna = true; m.rel.avancar(m.rel.t + 500); m.ladoHost[0].cortar() }
    }
    const ordem = m.host.resultado!.ordem
    const de = (c: Cliente) => ordem.find((o) => o.id === c.sessao.eu)
    console.info(`[E2] saídas: ${ordem.map((o) => `${m.clientes.find((c) => c.sessao.eu === o.id)!.nome} ${o.tempo === null ? "—" : o.tempo.toFixed(3)}`).join(", ")}`)
    expect(m.host.resultado!.final).toBe(true)
    expect(ordem.length).toBe(4)
    expect(de(ana)!.tempo).toBeCloseTo(ana.corrida.meuTempo!, 6)
    expect(de(beto)!.tempo).toBeNull()
    expect(m.host.jogadores.some((j) => j.id === beto.sessao.eu)).toBe(false)
  }, 120_000)

  it("recusa quem chega com outra física, outra pista ou depois da largada, e a 13ª pessoa", () => {
    const rel = new RelogioVirtual(), rede = { atrasoMs: 30, jitterMs: 0, perda: 0 }
    const eu = { nome: "X", idFisica: def.id, carro: "padrao", pintura: 0, visual: VISUAL_PADRAO }
    const host = new SalaHost(rel, eu, CFG)
    const esperar = (ms: number) => rel.avancar(rel.t + ms)
    const entrar = (cfg = CFG) => { const [a, b] = parFalso(rel, rede); host.adicionar(a); return new SalaConvidado(rel, b, eu, cfg) }
    const fisica = entrar({ ...CFG, fisica: FISICA + 1 })
    const outraPista = entrar({ ...CFG, pista: "serra-longa" })
    const bons = Array.from({ length: 11 }, () => entrar())
    esperar(1000)
    const sobra = entrar()
    esperar(2000)
    expect(fisica.aviso).toMatch(/versões diferentes/)
    expect(outraPista.aviso).toMatch(/outra pista/)
    expect(sobra.aviso).toMatch(/cheia/)
    expect(bons.every((b) => b.aviso === null && b.jogadores.length === 12)).toBe(true)
    host.largar(0.3)
    bons[10].fechar()
    esperar(3000)
    const atrasado = entrar()
    esperar(2000)
    expect(atrasado.aviso).toMatch(/já começou/)
    expect(host.jogadores.length).toBe(11)
  })

})
