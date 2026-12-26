// A música do lobby (estudo 22; dono, 26/12: "o lobby tem que ficar mais a cara da abertura"): o
// pedaço calmo da trilha da abertura em laço, baixinho. Só toca depois de um gesto, respeita o botão
// (gravado), o som do jogo desligado e o volume geral no zero, e para quando o lobby sai (corrida ou
// abertura). O arquivo existe, é leve, e o laço tem compassos inteiros da grade de 180 BPM.
import { statSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { CHAVE_MUSICA_LOBBY, MUSICA_LOBBY, MusicaDoLobby, gravarMusicaDoLobby, musicaDoLobbyLigada, podeTocarNoLobby } from "../musica-lobby"

// ── um AudioContext de mentira: guarda o que foi criado; o tempo anda na mão
class Param {
  value = 0
  eventos: [string, number, number][] = []
  setValueAtTime(v: number, t: number) { this.eventos.push(["set", v, t]); this.value = v; return this }
  linearRampToValueAtTime(v: number, t: number) { this.eventos.push(["lin", v, t]); return this }
  cancelScheduledValues() { return this }
}
class No {
  ligado: unknown[] = []
  connect<T>(d: T): T { this.ligado.push(d); return d }
  disconnect() { this.ligado = [] }
}
class Fonte extends No {
  buffer: unknown = null; loop = false; loopStart = 0; loopEnd = 0
  inicio: number | null = null; fim: number | null = null; onended: (() => void) | null = null
  start(t = 0) { this.inicio = t }
  stop(t = 0) { this.fim = t }
}
class Falso {
  currentTime = 0
  destination = new No()
  fontes: Fonte[] = []
  ganhos: { gain: Param }[] = []
  fechado = false
  createBufferSource() { const f = new Fonte(); this.fontes.push(f); return f }
  createGain() { const g = Object.assign(new No(), { gain: new Param() }); this.ganhos.push(g); return g }
  decodeAudioData() { return Promise.resolve({ duration: 11.7 }) }
  resume() { return Promise.resolve() }
  close() { this.fechado = true; return Promise.resolve() }
}

const esperar = () => new Promise((r) => setTimeout(r, 0))

describe("musica do lobby: o arquivo e o laço", () => {
  it("o arquivo existe e é leve (laço curto em MP3)", () => {
    const arq = fileURLToPath(new URL(`../../../../../public/autodash/musica/${MUSICA_LOBBY.arquivo}`, import.meta.url))
    const kb = statSync(arq).size / 1024
    expect(kb).toBeGreaterThan(60)
    expect(kb).toBeLessThan(400)
  })

  it("o laço é a intro: seis compassos inteiros de 180 BPM (8 s), depois da subida e da quebra", () => {
    const [a, b] = MUSICA_LOBBY.laco, compasso = 4 / 3
    expect(b - a).toBeCloseTo(6 * compasso, 3)
    expect(a).toBeGreaterThan(3) // a subida (1,78 s) e a quebra (um compasso) tocam uma vez só
    expect(MUSICA_LOBBY.volume).toBeLessThan(0.5) // baixinho: por baixo do lobby
  })
})

describe("musica do lobby: quando toca", () => {
  let ctx: Falso, criados = 0, pode = true, volume = 1
  const nova = () => new MusicaDoLobby({
    criar: () => { criados++; ctx = new Falso(); return ctx as unknown as AudioContext },
    baixar: () => Promise.resolve(new ArrayBuffer(8)),
    pode: () => pode,
    volume: () => volume,
  })
  beforeEach(() => { criados = 0; pode = true; volume = 1; vi.useRealTimers() })
  afterEach(() => vi.useRealTimers())

  it("antes do gesto não cria o AudioContext nem toca; no gesto, toca em laço a intro, subindo devagar", async () => {
    const m = nova()
    m.atualizar()
    await esperar()
    expect(criados).toBe(0)
    expect(m.tocando).toBe(false)
    m.gesto()
    await esperar(); await esperar()
    expect(criados).toBe(1)
    expect(m.tocando).toBe(true)
    const f = ctx.fontes[0]
    expect(f.loop).toBe(true)
    expect([f.loopStart, f.loopEnd]).toEqual([...MUSICA_LOBBY.laco])
    expect(f.inicio).toBe(0)
    // sobe do zero até o volume do lobby, em `entra` s
    const g = ctx.ganhos[0].gain.eventos
    expect(g[0]).toEqual(["set", 0, 0])
    expect(g[1][0]).toBe("lin"); expect(g[1][1]).toBeCloseTo(MUSICA_LOBBY.volume, 6); expect(g[1][2]).toBeCloseTo(MUSICA_LOBBY.entra, 6)
    // outro gesto não começa outra fonte
    m.gesto()
    await esperar(); await esperar()
    expect(ctx.fontes).toHaveLength(1)
    m.fechar()
  })

  it("sem gesto novo (veio da abertura ou de uma corrida), espera o fim da abertura soar", async () => {
    const m = nova()
    m.gesto(MUSICA_LOBBY.espera)
    await esperar(); await esperar()
    expect(ctx.fontes[0].inicio).toBeCloseTo(MUSICA_LOBBY.espera, 6)
    m.fechar()
  })

  it("respeita o botão, o som do jogo desligado e o volume geral; desligar cala e religar volta", async () => {
    pode = false
    const m = nova()
    m.gesto()
    await esperar(); await esperar()
    expect(m.tocando).toBe(false)
    pode = true
    m.atualizar()
    await esperar(); await esperar()
    expect(m.tocando).toBe(true)
    const primeira = ctx.fontes[0]
    pode = false
    m.atualizar()
    expect(m.tocando).toBe(false)
    expect(primeira.fim).not.toBeNull() // parou, descendo
    pode = true
    m.atualizar()
    await esperar(); await esperar()
    expect(m.tocando).toBe(true)
    expect(ctx.fontes).toHaveLength(2)
    // o volume geral pela metade: o alvo cai junto
    volume = 0.5
    m.atualizar()
    const ev = ctx.ganhos[1].gain.eventos.at(-1)!
    expect(ev[0]).toBe("lin"); expect(ev[1]).toBeCloseTo(MUSICA_LOBBY.volume * 0.5, 6)
    m.fechar()
  })

  it("para quando o lobby sai (corrida ou abertura): desce, para a fonte e fecha o contexto; depois disso nada toca", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout"] })
    const m = nova()
    m.gesto()
    await vi.waitFor(() => expect(m.tocando).toBe(true))
    const f = ctx.fontes[0]
    m.fechar()
    expect(m.tocando).toBe(false)
    expect(f.fim).not.toBeNull()
    vi.advanceTimersByTime(1000)
    expect(ctx.fechado).toBe(true)
    m.gesto()
    m.atualizar()
    expect(criados).toBe(1)
  })

  it("o lobby sai antes de o arquivo chegar: não toca depois", async () => {
    let solta: (b: ArrayBuffer) => void = () => {}
    const m = new MusicaDoLobby({ criar: () => { ctx = new Falso(); return ctx as unknown as AudioContext }, baixar: () => new Promise((r) => { solta = r }), pode: () => true, volume: () => 1 })
    m.gesto()
    await esperar()
    m.fechar()
    solta(new ArrayBuffer(8))
    await esperar(); await esperar()
    expect(ctx.fontes).toHaveLength(0)
  })

  it("sem Web Audio, segue sem música e sem erro", async () => {
    const m = new MusicaDoLobby({ criar: () => { throw new Error("sem") }, baixar: () => Promise.resolve(new ArrayBuffer(8)), pode: () => true, volume: () => 1 })
    expect(() => m.gesto()).not.toThrow()
    await esperar()
    expect(m.tocando).toBe(false)
  })
})

describe("musica do lobby: as regras", () => {
  it("toca só com a música ligada, o som do jogo ligado e o volume geral acima de zero", () => {
    expect(podeTocarNoLobby({ geral: 1 }, false, true)).toBe(true)
    expect(podeTocarNoLobby({ geral: 1 }, false, false)).toBe(false) // o botão do lobby
    expect(podeTocarNoLobby({ geral: 1 }, true, true)).toBe(false) // a tecla M (CHAVE_MUDO)
    expect(podeTocarNoLobby({ geral: 0 }, false, true)).toBe(false) // o volume geral no zero
  })

  it("o botão fica gravado com o prefixo do jogo (ligada por padrão)", () => {
    const g = globalThis as Record<string, unknown>, antes = g.localStorage
    const m = new Map<string, string>()
    g.localStorage = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) }, removeItem: (k: string) => { m.delete(k) } }
    try {
      expect(CHAVE_MUSICA_LOBBY.startsWith("autodash_v4_")).toBe(true)
      expect(musicaDoLobbyLigada()).toBe(true)
      gravarMusicaDoLobby(false)
      expect(m.get(CHAVE_MUSICA_LOBBY)).toBe("0")
      expect(musicaDoLobbyLigada()).toBe(false)
      gravarMusicaDoLobby(true)
      expect(musicaDoLobbyLigada()).toBe(true)
    } finally { g.localStorage = antes }
  })
})
