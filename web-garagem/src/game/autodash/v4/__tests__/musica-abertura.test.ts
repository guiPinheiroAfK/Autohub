// A trilha da abertura. Desde 26/12 (dono: "cadê o rock de vdd, guitarras com sons reais!!!", e
// depois "apenas [essa] música, só estender o meio dela") é uma gravação só, "Metal - Metal Music"
// (JonasBlakewood), remontada no tamanho do filme a partir dos compassos dela mesma
// (mapa-da-trilha.ts): os cortes caem nos tempos dela, o nome do jogo no acorde final; o arquivo
// existe e é leve; o tocador segue o filme, entra atrasado no ponto certo se a decodificação
// demorar e, sem a gravação, toca a partitura sintetizada. Essa (dono, antes: "um rockzao", "pique
// metal agressivo [...] mais triste [...] 0 0 0 6, bem essa quebrada") segue o ROTEIRO (a banda
// entra no primeiro corte com o riff "0 0 0 6", o bumbo dobrando os chugs, o solo só na grua, a
// pancada no título, acaba logo depois do filme e nunca volta ao começo), e o agendador toca cada
// nota uma vez só, acompanha o filme quando ele se desgarra, para ao calar e fecha o contexto que
// ele mesmo abriu.
import { statSync, readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { DURACAO, ROTEIRO, TITULO_EM } from "../abertura"
import { GRADE, MAPA, compasso, tempo } from "../mapa-da-trilha"
import {
  MUSICA, MusicaDaAbertura, type Nota, PartituraSintetizada, TRILHA, marcosDaMusica, marcosDaTrilha, partitura, trilhaDaAbertura,
} from "../musica-abertura"

// nada de 43 s no teste: o filme pode crescer, e a música segue o ROTEIRO
const K_GRUA = ROTEIRO.findIndex((t) => t.tipo === "grua")
const GRUA = ROTEIRO.slice(0, K_GRUA).reduce((s, t) => s + t.dura, 0)
const TITULO = GRUA + TITULO_EM * ROTEIRO[K_GRUA].dura
const INICIO = ROTEIRO.map((_, k) => ROTEIRO.slice(0, k).reduce((s, t) => s + t.dura, 0))

describe("musica da abertura: a gravação no filme", () => {
  const m = marcosDaTrilha(), tr = trilhaDaAbertura()

  it("uma faixa só, do 0 do filme ao fim do arquivo (o arquivo anda no tempo do filme)", () => {
    expect(tr).toHaveLength(1)
    expect(tr[0]).toMatchObject({ faixa: 0, de: 0, arquivo: 0, ate: TRILHA.duracao, solta: 0 })
    expect(TRILHA.duracao).toBeGreaterThanOrEqual(DURACAO - 1.5) // o acorde final soa até o fim do filme
    expect(TRILHA.duracao).toBeLessThanOrEqual(DURACAO + 3)
    // dono, 26/12: "falta volume"; depois: "levemente mais baixa para ouvir mais os motores e os pneus"
    expect(TRILHA.ganho).toBeGreaterThan(1.1)
    expect(TRILHA.ganho).toBeLessThan(1.5)
  })

  it("a grade é uma só, de 180 BPM: a quebra no compasso 0, a entrada no 8, a pancada do meio no 24 e o acorde final no 45", () => {
    expect(tempo(3) - tempo(0)).toBeCloseTo(1, 9)
    expect(MAPA.quebra).toBeCloseTo(GRADE.zero, 9)
    expect(MAPA.entrada - MAPA.quebra).toBeCloseTo(8 * 4 / 3, 9)
    expect(MAPA.pancada).toBeCloseTo(compasso(24), 9)
    expect(MAPA.acordeFinal).toBeCloseTo(compasso(45), 9)
    expect(MAPA.acordeFinal).toBeLessThan(TRILHA.duracao - 1)
  })

  it("o nome do jogo bate no acorde final (±0,1 s), na grua", () => {
    expect(m.titulo).toBeCloseTo(TITULO, 6)
    expect(Math.abs(m.titulo - MAPA.acordeFinal)).toBeLessThan(0.1)
    expect(m.acordeFinal).toBeGreaterThan(GRUA)
  })

  it("todo corte cai num tempo da música: a primeira tomada acaba num tempo e as outras duram terços de segundo", () => {
    const naGrade = (t: number) => { const x = (t - GRADE.zero) * 3; return Math.abs(x - Math.round(x)) / 3 }
    for (let k = 1; k < INICIO.length; k++) expect(naGrade(INICIO[k]), `${ROTEIRO[k].tipo} (${k})`).toBeLessThan(0.01)
    // os grandes: a entrada da banda é um corte (para o trem do Cruzamento); a perseguição atravessa a
    // pancada do meio; a grua começa antes do acorde final
    const em = (t: number) => ROTEIRO[INICIO.findLastIndex((x) => x <= t)]
    expect(INICIO).toContainEqual(expect.closeTo(MAPA.entrada, 6))
    expect(em(MAPA.entrada).tipo).toBe("tandem")
    expect(em(MAPA.pancada).tipo).toBe("perseguicao")
    expect(em(MAPA.acordeFinal).tipo).toBe("grua")
  })

  it("as voltas do arranjo (k19 → k12) caem em viradas de frase, a música sem parada (só repete o meio)", () => {
    // dono, na segunda gravação: "a música trava e volta [...] repetir mais a parte do meio, não recomeçar"
    expect(MAPA).not.toHaveProperty("parada")
    for (const v of MAPA.voltas) {
      expect(MAPA.frases).toContainEqual(expect.closeTo(v, 6))
      // em frase cheia de 8 compassos contada da entrada da banda (o ciclo k12–k19)
      expect(Math.round((v - MAPA.entrada) / (4 / 3)) % 4).toBe(0)
    }
    // as frases de 4 em 4 compassos, da entrada ao último compasso, sem buraco
    for (let k = 1; k < MAPA.frases.length; k++) expect(MAPA.frases[k] - MAPA.frases[k - 1]).toBeCloseTo(16 / 3, 6)
    expect(MAPA.frases.at(-1)).toBeCloseTo(MAPA.ultimo, 6)
    // e a música começa depois do filme: os primeiros segundos são só os motores
    expect(MAPA.subida).toBeGreaterThan(3)
  })

  it("o arquivo existe em public/autodash/musica, é MP3 e tem menos de 1,5 MB", () => {
    const u = fileURLToPath(new URL(`../../../../../public/autodash/musica/${TRILHA.arquivo}`, import.meta.url))
    const n = statSync(u).size
    expect(n).toBeGreaterThan(500_000)
    expect(n).toBeLessThan(1.5 * 1024 * 1024)
    const cab = readFileSync(u).subarray(0, 3)
    const id3 = cab.toString("latin1") === "ID3", quadro = cab[0] === 0xff && (cab[1] & 0xe0) === 0xe0
    expect(id3 || quadro).toBe(true)
  })
})

describe("musica da abertura: a partitura", () => {
  const ns = partitura()
  const fim = Math.max(...ns.map((n) => n.t + n.dur))

  it("acaba entre o fim do filme e 3 s depois, e não tem NaN", () => {
    expect(fim).toBeGreaterThanOrEqual(DURACAO)
    expect(fim).toBeLessThanOrEqual(DURACAO + 3)
    for (const n of ns) for (const v of [n.t, n.dur, n.vel, n.midi]) expect(Number.isFinite(v)).toBe(true)
    for (const n of ns) { expect(n.t).toBeGreaterThanOrEqual(0); expect(n.dur).toBeGreaterThan(0); expect(n.vel).toBeGreaterThan(0); expect(n.vel).toBeLessThanOrEqual(1) }
  })

  it("está em ordem de tempo e tem a banda inteira", () => {
    for (let i = 1; i < ns.length; i++) expect(ns[i].t).toBeGreaterThanOrEqual(ns[i - 1].t)
    for (const inst of ["bumbo", "caixa", "chimbal", "prato", "china", "guitarra", "baixo", "solo", "limpa", "drone", "reverso"]) expect(ns.some((n) => n.inst === inst)).toBe(true)
  })

  it("a banda entra no primeiro corte (antes dele, só a intro)", () => {
    const corte = ROTEIRO[0].dura
    const perto = (n: Nota) => Math.abs(n.t - corte) <= 0.05
    expect(ns.find((n) => n.inst === "prato")!.t).toBeCloseTo(corte, 1)
    for (const inst of ["bumbo", "guitarra", "baixo", "prato"]) expect(ns.some((n) => n.inst === inst && perto(n))).toBe(true)
    // a intro é só o arpejo limpo, o drone e o ruído ao contrário: nada da banda antes do corte
    const antes = ns.filter((n) => n.t < corte - 0.05)
    expect(antes.length).toBeGreaterThan(10)
    expect(antes.every((n) => n.inst === "limpa" || n.inst === "drone" || n.inst === "reverso")).toBe(true)
    // o ruído ao contrário termina exatamente no corte
    const rev = ns.find((n) => n.inst === "reverso")!
    expect(rev.t + rev.dur).toBeCloseTo(corte, 6)
  })

  it("o riff é o \"0 0 0 6\": três chugs na corda solta e a casa 6 (Si bemol), fora do tempo, com o bumbo em cada chug", () => {
    const m = marcosDaMusica()
    const dentro = (n: Nota) => n.t >= m.corte - 1e-6 && n.t < m.travelling - 1e-6
    const gtr = ns.filter((n) => n.inst === "guitarra" && dentro(n))
    let achados = 0
    const bt = (m.travelling - m.corte) / Math.round((m.travelling - m.corte) / (60 / MUSICA.bpm) / 2) / 2
    for (let i = 0; i + 3 < gtr.length; i++) {
      const [a, b, c, d] = gtr.slice(i, i + 4)
      if ([a, b, c].every((n) => n.abafada && n.midi === 40) && !d.abafada && d.midi === 46) {
        achados++
        // a casa 6 cai na semicolcheia depois do terceiro chug, fora da cabeça do tempo
        expect(d.t - c.t).toBeCloseTo(c.t - b.t, 6)
        const noTempo = ((d.t - m.corte) / (bt / 2)) % 1
        expect(Math.min(noTempo, 1 - noTempo)).toBeGreaterThan(0.1)
      }
    }
    expect(achados).toBeGreaterThanOrEqual(Math.max(2, Math.floor((m.travelling - m.corte) / 1.6)))
    // o bumbo dobra cada chug (e cada pancada) da guitarra, e o baixo vai junto uma oitava abaixo
    const bumbos = ns.filter((n) => n.inst === "bumbo" && dentro(n)).map((n) => n.t)
    const baixos = ns.filter((n) => n.inst === "baixo" && dentro(n))
    for (const g of gtr) {
      expect(bumbos.some((t) => Math.abs(t - g.t) < 1e-6)).toBe(true)
      expect(baixos.some((b) => Math.abs(b.t - g.t) < 1e-6 && b.midi === g.midi - 12)).toBe(true)
    }
    // a caixa forte no 2 e no 4 (e a china nas pancadas do 6)
    expect(ns.filter((n) => n.inst === "caixa" && dentro(n)).length).toBeGreaterThanOrEqual(8)
    expect(ns.some((n) => n.inst === "china" && dentro(n))).toBe(true)
  })

  it("triste: nada de terça maior no solo sobre o Mi, e a cadência final é Si bemol – Fá – Mi", () => {
    const m = marcosDaMusica()
    const solo = ns.filter((n) => n.inst === "solo")
    expect(solo.some((n) => n.midi % 12 === 8)).toBe(false) // sem Sol sustenido (a terça maior de Mi)
    const fim = ns.filter((n) => n.inst === "guitarra" && !n.abafada && n.t > m.fim - 1.5).map((n) => n.midi)
    expect(fim.slice(-3)).toEqual([46, 41, 40])
  })

  it("o solo só aparece a partir da grua", () => {
    const solo = ns.filter((n) => n.inst === "solo")
    expect(solo.length).toBeGreaterThan(8)
    expect(Math.min(...solo.map((n) => n.t))).toBeCloseTo(GRUA, 2)
  })

  it("a pancada no título: acorde aberto, forte e segurado, com prato e bumbo", () => {
    const m = marcosDaMusica()
    expect(m.titulo).toBeCloseTo(TITULO, 5)
    const ali = ns.filter((n) => Math.abs(n.t - TITULO) <= 0.05)
    expect(ali.some((n) => n.inst === "guitarra" && !n.abafada && n.vel >= 0.95 && n.dur >= 1)).toBe(true)
    expect(ali.some((n) => n.inst === "prato")).toBe(true)
    expect(ali.some((n) => n.inst === "bumbo")).toBe(true)
  })

  it("a parada do escape: depois da pancada, a banda some até a volta", () => {
    const m = marcosDaMusica()
    expect(m.volta - m.escape).toBeCloseTo(Math.min(MUSICA.volta, ROTEIRO.find((t) => t.tipo === "escape")!.dura * 0.8), 5)
    // (o escape curto, desde 26/12, encurta a parada: a virada de volta começa 1,25 s antes dela)
    const buraco = ns.filter((n) => n.t > m.escape + 0.05 && n.t < Math.min(m.escape + 0.9, m.volta - 1.25))
    expect(buraco.filter((n) => n.inst !== "caixa").length).toBe(0)
    expect(ns.some((n) => n.inst === "prato" && Math.abs(n.t - m.volta) < 0.05)).toBe(true)
  })

  it("é pura: duas vezes a mesma", () => {
    expect(partitura()).toEqual(ns)
  })
})

// ── um AudioContext de mentira: só guarda o que foi criado e o tempo anda na mão
class Param {
  value = 0
  eventos: [string, number, number][] = []
  setValueAtTime(v: number, t: number) { this.eventos.push(["set", v, t]); return this }
  linearRampToValueAtTime(v: number, t: number) { this.eventos.push(["lin", v, t]); return this }
  exponentialRampToValueAtTime(v: number, t: number) { expect(v).toBeGreaterThan(0); this.eventos.push(["exp", v, t]); return this }
  setTargetAtTime(v: number, t: number) { this.eventos.push(["alvo", v, t]); return this }
  cancelScheduledValues() { return this }
}
class No {
  ligado: unknown[] = []
  connect<T>(d: T): T { this.ligado.push(d); return d }
  disconnect() { this.ligado = [] }
}
class Fonte extends No {
  frequency = new Param(); detune = new Param(); type = ""; buffer: unknown = null; loop = false
  inicio: number | null = null; fim: number | null = null; onended: (() => void) | null = null; offset = 0
  constructor(private ctx: Falso) { super(); ctx.fontes.push(this) }
  start(t = 0, offset = 0) { expect(this.inicio).toBeNull(); expect(t).toBeGreaterThanOrEqual(this.ctx.currentTime - 1e-9); this.inicio = t; this.offset = offset }
  stop(t = 0) { this.fim = t }
}
class Falso {
  currentTime = 0
  sampleRate = 8000
  destination = new No()
  fontes: Fonte[] = []
  nos = 0
  fechado = false
  private no<T extends object>(extra: T) { this.nos++; return Object.assign(new No(), extra) }
  createOscillator() { this.nos++; return new Fonte(this) }
  createBufferSource() { this.nos++; return new Fonte(this) }
  createGain() { return this.no({ gain: new Param() }) }
  createBiquadFilter() { return this.no({ type: "", frequency: new Param(), Q: new Param(), gain: new Param() }) }
  createWaveShaper() { return this.no({ curve: null as unknown, oversample: "" }) }
  createConvolver() { return this.no({ buffer: null as unknown, normalize: true }) }
  createDelay() { return this.no({ delayTime: new Param() }) }
  createStereoPanner() { return this.no({ pan: new Param() }) }
  createDynamicsCompressor() { return this.no({ threshold: new Param(), knee: new Param(), ratio: new Param(), attack: new Param(), release: new Param() }) }
  createBuffer(_c: number, n: number) { return { getChannelData: () => new Float32Array(n) } }
  /** A faixa de mentira (o tamanho do arquivo de verdade). */
  decodificadas = 0
  falhaAoDecodificar = false
  decodeAudioData(b: ArrayBuffer) {
    if (this.falhaAoDecodificar) return Promise.reject(new Error("formato"))
    this.decodificadas++
    void b
    return Promise.resolve({ duration: TRILHA.duracao })
  }
  resume() { return Promise.resolve() }
  close() { this.fechado = true; return Promise.resolve() }
}

const nova = () => {
  const ctx = new Falso()
  const m = new PartituraSintetizada(ctx as unknown as AudioContext)
  const agendados: { i: number; n: Nota; quando: number }[] = []
  m.aoAgendar = (i, n, quando) => agendados.push({ i, n, quando })
  return { ctx, m, agendados }
}

describe("musica da abertura: o agendador da partitura sintetizada", () => {
  it("o filme inteiro a 60 quadros: cada nota uma vez só, na hora certa, e nada antes da hora", () => {
    const { ctx, m, agendados } = nova()
    m.tocar(0.75)
    const ns = partitura()
    let t = 0
    while (t < DURACAO + 2) {
      ctx.currentTime += 1 / 60; t += 1 / 60
      const k = agendados.length
      m.em(t)
      // só o que está a menos de `adiante` s
      for (let j = k; j < agendados.length; j++) expect(agendados[j].quando - ctx.currentTime).toBeLessThanOrEqual(MUSICA.adiante + 0.06)
    }
    const is = agendados.map((a) => a.i)
    expect(new Set(is).size).toBe(is.length)
    expect(is.length).toBe(ns.length)
    const origem = agendados[0].quando - agendados[0].n.t
    for (const a of agendados) expect(a.quando).toBeCloseTo(origem + a.n.t, 6)
    // e cada fonte começa uma vez só e para
    for (const f of ctx.fontes) { expect(f.inicio).not.toBeNull(); expect(f.fim).not.toBeNull() }
  })

  it("poucos nós por nota (o orçamento do celular)", () => {
    const { ctx, m } = nova()
    m.tocar(1)
    expect(ctx.nos).toBeLessThan(80) // as cadeias fixas e as notas do primeiro 0,3 s
    for (let t = 0; t < DURACAO + 2; t += 1 / 30) { ctx.currentTime = t; m.em(t) }
    expect(ctx.nos / partitura().length).toBeLessThan(9)
  })

  it("o filme passou à frente (> folga): a música pula junto e não toca o que ficou pra trás", () => {
    const { ctx, m, agendados } = nova()
    m.tocar(1)
    for (let t = 0; t < 2; t += 1 / 60) { ctx.currentTime = t; m.em(t) }
    const antes = agendados.length
    ctx.currentTime = 2.1
    m.em(8) // o filme está em 8 s, a música em ~2
    const novos = agendados.slice(antes)
    expect(novos.length).toBeGreaterThan(0)
    for (const a of novos) { expect(a.n.t).toBeGreaterThanOrEqual(8 - 1e-9); expect(a.quando).toBeCloseTo(2.1 + (a.n.t - 8), 6) }
    const is = agendados.map((a) => a.i)
    expect(new Set(is).size).toBe(is.length)
  })

  it("o filme ficou para trás (aparelho lento): a música espera por ele sem repetir nota", () => {
    const { ctx, m, agendados } = nova()
    m.tocar(1)
    for (let t = 0; t < 10; t += 1 / 60) { ctx.currentTime = t; m.em(t) }
    ctx.currentTime = 10
    m.em(9.5) // o filme 0,5 s atrás
    for (let k = 1; k < 120; k++) { ctx.currentTime = 10 + k / 60; m.em(9.5 + k / 60) }
    const is = agendados.map((a) => a.i)
    expect(new Set(is).size).toBe(is.length)
    // as notas novas caem no tempo do filme: quando = 0,5 + t
    const ultima = agendados[agendados.length - 1]
    expect(ultima.quando).toBeCloseTo(0.5 + ultima.n.t, 6)
    // dentro da folga, não pula
    const { ctx: c2, m: m2, agendados: a2 } = nova()
    m2.tocar(1)
    for (let t = 0; t < 5; t += 1 / 60) { c2.currentTime = t; m2.em(t - 0.2) }
    const o2 = a2[0].quando - a2[0].n.t
    for (const a of a2) expect(a.quando).toBeCloseTo(o2 + a.n.t, 6)
  })

  it("calar abaixa e para de agendar; fechar fecha o contexto dela (e não o de quem emprestou)", () => {
    const { ctx, m, agendados } = nova()
    m.tocar(1)
    for (let t = 0; t < 6; t += 1 / 60) { ctx.currentTime = t; m.em(t) }
    m.calar(0.6)
    const antes = agendados.length
    for (let t = 6; t < 12; t += 1 / 60) { ctx.currentTime = t; m.em(t) }
    expect(agendados.length).toBe(antes)
    m.fechar()
    expect(ctx.fechado).toBe(false) // o contexto veio de fora: quem deu fecha

    const original = (globalThis as { AudioContext?: unknown }).AudioContext
    let criado: Falso | null = null
    ;(globalThis as { AudioContext?: unknown }).AudioContext = class { constructor() { criado = new Falso(); return criado } }
    try {
      const p = new PartituraSintetizada()
      p.tocar(1); p.em(0.1); p.fechar()
      expect(criado!.fechado).toBe(true)
    } finally { (globalThis as { AudioContext?: unknown }).AudioContext = original }
  })
})

// ── o tocador da gravação
const FAIXAS: readonly ArrayBuffer[] = [new ArrayBuffer(1)]
/** As fontes que tocam a faixa (as da partitura tocam osciladores ou o ruído, sem `duration`). */
const gravadas = (ctx: Falso) => ctx.fontes.filter((f) => (f.buffer as { duration?: number } | null)?.duration !== undefined)
const tocador = (faixas: Promise<readonly ArrayBuffer[] | null> = Promise.resolve(FAIXAS)) => {
  const ctx = new Falso()
  const m = new MusicaDaAbertura(ctx as unknown as AudioContext, faixas)
  const tocadas: { faixa: number; quando: number; arquivo: number }[] = []
  m.aoTocarFaixa = (faixa, quando, arquivo) => tocadas.push({ faixa, quando, arquivo })
  return { ctx, m, tocadas }
}

describe("musica da abertura: o tocador da gravação", () => {
  const tr = trilhaDaAbertura()

  it("decodificada antes do gesto: a faixa agendada de uma vez, do 0 do filme", async () => {
    const { ctx, m, tocadas } = tocador()
    await m.pronta
    expect(ctx.decodificadas).toBe(1)
    m.tocar(0.75)
    expect(m.gravada).toBe(true)
    expect(tocadas.map((t) => t.faixa)).toEqual([0])
    const origem = tocadas[0].quando
    expect(tocadas[0].arquivo).toBeCloseTo(0, 6)
    const fs = gravadas(ctx)
    expect(fs.length).toBe(1)
    expect(fs[0].offset).toBeCloseTo(0, 6); expect(fs[0].fim!).toBeCloseTo(origem + tr[0].ate + 0.02, 6)
    // o filme inteiro a 60 quadros, sem desgarrar: nada é reagendado, e nada de partitura sintetizada
    for (let t = 0; t < DURACAO + 1; t += 1 / 60) { ctx.currentTime = origem + t; m.em(t) }
    expect(tocadas.length).toBe(1)
    expect(ctx.fontes.length).toBe(1)
  })

  it("o filme se desgarrou (> folga): a faixa recomeça no ponto em que o filme está", async () => {
    const { ctx, m, tocadas } = tocador()
    await m.pronta
    m.tocar(1)
    const origem = tocadas[0].quando
    for (let t = 0; t < 10; t += 1 / 60) { ctx.currentTime = origem + t; m.em(t) }
    expect(tocadas.length).toBe(1)
    // a aba ficou parada: o contexto andou 3 s, o filme não
    ctx.currentTime = origem + 13
    m.em(10)
    expect(tocadas.length).toBe(2)
    expect(tocadas[1].quando).toBeCloseTo(ctx.currentTime, 6)
    expect(tocadas[1].arquivo).toBeCloseTo(10, 6)
    // e a velha parou
    expect(gravadas(ctx)[0].fim!).toBeLessThanOrEqual(ctx.currentTime + 0.05)
    // dentro da folga, não mexe
    for (let k = 1; k < 30; k++) { ctx.currentTime = origem + 13 + k / 60; m.em(10 + k / 60 - 0.1) }
    expect(tocadas.length).toBe(2)
  })

  it("decodificou depois que o filme começou: a faixa entra atrasada, no ponto certo", async () => {
    let entregar: (b: readonly ArrayBuffer[]) => void = () => {}
    const { ctx, m, tocadas } = tocador(new Promise((ok) => { entregar = ok }))
    m.tocar(1)
    let ultimo = 0
    for (let t = 0; t < 3; t += 1 / 60) { ctx.currentTime = 0.05 + t; m.em(t); ultimo = t }
    expect(tocadas.length).toBe(0)
    expect(ctx.fontes.length).toBe(0) // esperando, sem partitura sintetizada
    entregar(FAIXAS)
    await m.pronta
    expect(tocadas[0].faixa).toBe(0)
    expect(tocadas[0].quando).toBeCloseTo(ctx.currentTime, 6)
    expect(tocadas[0].arquivo).toBeCloseTo(ultimo, 6)
  })

  it("sem a gravação (falhou o download ou a decodificação): a partitura sintetizada toca no lugar", async () => {
    for (const caso of ["rede", "decodificar"] as const) {
      const { ctx, m, tocadas } = tocador(caso === "rede" ? Promise.resolve(null) : Promise.resolve(FAIXAS))
      if (caso === "decodificar") ctx.falhaAoDecodificar = true
      m.tocar(1)
      await m.pronta
      for (let t = 0; t < 2; t += 1 / 60) { ctx.currentTime = 0.05 + t; m.em(t) }
      expect(m.gravada, caso).toBe(false)
      expect(tocadas.length, caso).toBe(0)
      expect(ctx.fontes.length, caso).toBeGreaterThan(10) // os osciladores e o ruído das notas
      m.fechar()
    }
  })

  it("calar abaixa e para a faixa; fechar fecha só o contexto que ela mesma abriu", async () => {
    const { ctx, m } = tocador()
    await m.pronta
    m.tocar(1)
    ctx.currentTime = 5
    m.calar(0.6)
    for (const f of gravadas(ctx)) expect(f.fim!).toBeLessThanOrEqual(5 + 0.6 + 0.05 + 1e-9)
    m.fechar()
    expect(ctx.fechado).toBe(false)

    const original = (globalThis as { AudioContext?: unknown }).AudioContext
    let criado: Falso | null = null
    ;(globalThis as { AudioContext?: unknown }).AudioContext = class { constructor() { criado = new Falso(); return criado } }
    try {
      const p = new MusicaDaAbertura(undefined, Promise.resolve(FAIXAS))
      await p.pronta
      p.tocar(1); p.em(0.1); p.fechar()
      expect(criado!.fechado).toBe(true)
    } finally { (globalThis as { AudioContext?: unknown }).AudioContext = original }
  })
})
