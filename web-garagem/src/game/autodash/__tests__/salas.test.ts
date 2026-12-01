// Salas online (Fase 17): voltas, eliminação e sprint. Servidor falso em memória
// com o contrato de api/src/routes/autodash.ts: nada aqui toca o banco de verdade.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { codificarSeed, regraDaSeed, REGRAS_NA_SEED, circuitoDaSeed } from "../world/circuits"
import { ordenarGrid } from "../race/types"
import { RaceSession } from "../race/session"
import { CAM_DEPTH, CAM_HEIGHT } from "../data"

const PLAYER_Z = CAM_HEIGHT * CAM_DEPTH
const TRACK = 640_000 // ~3200 segmentos

// ── servidor falso ───────────────────────────────────────────────────────────
interface Sala { seed: number; voltas: number; dono: string; startAt: number | null; pilotos: Map<string, { nome: string; car: number; paint: number; estado: unknown; visto: number }> }
function servidor(relogio: { agora: number }) {
  const salas = new Map<string, Sala>()
  let n = 0
  const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } })
  const startIn = (s: Sala) => (s.startAt === null ? null : Math.round(s.startAt - relogio.agora))
  const lista = (s: Sala) => [...s.pilotos.entries()].map(([id, p]) => ({
    player_id: id, nome: p.nome, car: p.car, paint: p.paint, estado: p.estado, ha_segundos: (relogio.agora - p.visto) / 1000,
  }))
  return async (url: string, init?: RequestInit) => {
    const m = new URL(url, "http://x").pathname.match(/^\/api\/autodash\/race(?:\/([A-Z0-9]+)(?:\/(\w+))?)?$/)
    if (!m) return json({ error: "rota" }, 404)
    const corpo = init?.body ? JSON.parse(String(init.body)) : {}
    const [, code, acao] = m
    if (!code) { // criar
      const id = `S${++n}`.padEnd(4, "X")
      salas.set(id, { seed: corpo.seed, voltas: corpo.voltas, dono: corpo.playerId, startAt: null, pilotos: new Map([[corpo.playerId, { nome: corpo.nome, car: corpo.car, paint: corpo.paint, estado: null, visto: relogio.agora }]]) })
      return json({ code: id, seed: corpo.seed, voltas: corpo.voltas, owner: true })
    }
    const s = salas.get(code)
    if (!s) return json({ error: "Sala não encontrada" }, 404)
    if (acao === "join") {
      if (s.startAt !== null) return json({ error: "Essa corrida já começou" }, 409)
      if (!s.pilotos.has(corpo.playerId) && s.pilotos.size >= 4) return json({ error: "Sala cheia (4 pilotos)" }, 409)
      s.pilotos.set(corpo.playerId, { nome: corpo.nome, car: corpo.car, paint: corpo.paint, estado: null, visto: relogio.agora })
      return json({ seed: s.seed, voltas: s.voltas, owner: s.dono === corpo.playerId })
    }
    if (acao === "start") {
      if (s.dono !== corpo.playerId) return json({ error: "Só o dono da sala dá a largada" }, 403)
      s.startAt = relogio.agora + 5000
      return json({ startInMs: startIn(s) })
    }
    if (acao === "state") {
      const eu = s.pilotos.get(corpo.playerId)!
      eu.estado = { d: Number(corpo.st.d) || 0, lap: corpo.st.lap | 0, z: Number(corpo.st.z) || 0, v: Number(corpo.st.v) || 0, x: Number(corpo.st.x) || 0, c: !!corpo.st.c, fin: !!corpo.st.fin, lt: Math.max(0, Number(corpo.st.lt) || 0) }
      eu.visto = relogio.agora
      return json({ voltas: s.voltas, startInMs: startIn(s), rivais: lista(s).filter((p) => p.player_id !== corpo.playerId) })
    }
    return json({ seed: s.seed, voltas: s.voltas, ownerId: s.dono, startInMs: startIn(s), pilotos: lista(s) })
  }
}

// ── pilotos de mentira: cada um anda na sua velocidade, na própria sessão ────
interface Piloto { id: string; s: RaceSession; v: number; d: number }

const cada = async (ps: Piloto[], dt: number, voltas?: (p: Piloto) => void) => {
  for (const p of ps) {
    const noVerde = p.s.phase === "racing" || p.s.phase === "finished"
    if (noVerde && !p.s.finished) p.d += p.v * 132 * dt
    p.s.update(dt, (PLAYER_Z + p.d) % TRACK, p.v, 0, false, TRACK)
    voltas?.(p)
  }
  for (let i = 0; i < 12; i++) await Promise.resolve() // deixa as respostas de rede chegarem
}

/** Faz as próximas chamadas serem de uma aba específica (id por aba, como no navegador). */
function comoAba(id: string) {
  ;(globalThis as any).sessionStorage = { getItem: () => id, setItem: () => {} }
}

async function montar(regra: "voltas" | "eliminacao" | "sprint", velocidades: number[]) {
  const nomes = ["ANA", "BIA", "CAIO", "DUDU"]
  const sessoes: Piloto[] = []
  for (let i = 0; i < velocidades.length; i++) {
    comoAba(`piloto-${i}`)
    const s = i === 0 ? await RaceSession.hospedar(nomes[0], 3, 0, 0, 1, regra) : await RaceSession.entrar("S1XX", nomes[i], 0, i)
    sessoes.push({ id: `piloto-${i}`, s, v: velocidades[i], d: 0 })
  }
  return sessoes
}

beforeEach(() => { vi.useRealTimers() })
afterEach(() => { vi.unstubAllGlobals(); delete (globalThis as any).sessionStorage })

describe("o modo da sala viaja na seed", () => {
  it("cada modo volta igual e a pista não muda", () => {
    for (const regra of REGRAS_NA_SEED) for (let pista = 0; pista <= 4; pista++) {
      const seed = codificarSeed(1_234_567_891, pista, regra)
      expect(regraDaSeed(seed), `${regra} ${pista}`).toBe(regra)
      expect(circuitoDaSeed(seed)?.id ?? null).toBe(circuitoDaSeed(codificarSeed(1_234_567_891, pista))?.id ?? null)
      expect(seed).toBeLessThan(2 ** 31)
    }
  })
})

describe("grid da eliminação", () => {
  it("quem saiu na rodada mais tarde fica à frente dos que saíram antes", () => {
    const l = (id: string, fora?: number) => ({ id, nome: id, lap: 0, d: 0, eu: false, bot: false, crashed: false, finished: true, fora })
    expect(ordenarGrid([l("a", 1), l("b"), l("c", 2)]).map((x) => x.id)).toEqual(["b", "c", "a"])
  })
})

describe("sala online com três pilotos", () => {
  it("eliminação: o mais lento sai primeiro, depois o do meio, e todos concordam", async () => {
    const relogio = { agora: 0 }
    vi.stubGlobal("fetch", servidor(relogio))
    const ps = await montar("eliminacao", [250, 200, 150]) // ANA, BIA e CAIO
    expect(ps.every((p) => p.s.regra === "eliminacao")).toBe(true)
    expect(ps.map((p) => p.s.cfg.souDono)).toEqual([true, false, false])
    await ps[0].s.largar()
    expect(ps[0].s.phase).toBe("countdown")
    expect(ps[0].s.cfg.voltas).toBe(2) // três pilotos: duas rodadas
    for (let q = 0; q < 60 * 400 && !ps.every((p) => p.s.finished); q++) {
      relogio.agora += 1000 / 60
      // o engine chama verde() no semáforo; aqui o verde sai quando o relógio do servidor chega
      for (const p of ps) if (p.s.phase === "countdown" && (p.s.startInMs ?? 1) <= 0) p.s.verde(PLAYER_Z)
      await cada(ps, 1 / 60)
      for (const p of ps) if (p.s.phase === "countdown" && p.s.startInMs !== null) p.s.startInMs -= 1000 / 60
    }
    // mais um instante: a última telemetria precisa chegar em todo mundo (a rede é por polling)
    for (let q = 0; q < 120; q++) { relogio.agora += 1000 / 60; await cada(ps, 1 / 60) }
    const [ana, bia, caio] = ps.map((p) => p.s)
    expect(caio.fora).toBe(1)
    expect(bia.fora).toBe(2)
    expect(ana.fora).toBeUndefined()
    expect(ana.finished).toBe(true)
    // todos veem o mesmo placar final
    for (const p of ps) expect(p.s.grid().map((g) => g.nome)).toEqual(["ANA", "BIA", "CAIO"])
    // dois saíram, e cada um enxerga isso no próprio placar
    for (const p of ps) expect(p.s.grid().filter((g) => g.fora !== undefined).map((g) => g.fora).sort()).toEqual([1, 2])
  }, 60_000)

  it("sprint: uma volta só, vence quem chega primeiro, e o verde vem do servidor", async () => {
    const relogio = { agora: 0 }
    vi.stubGlobal("fetch", servidor(relogio))
    const ps = await montar("sprint", [230, 180, 200])
    expect(ps.every((p) => p.s.regra === "sprint" && p.s.cfg.voltas === 1)).toBe(true)
    await ps[0].s.largar()
    const chegada: string[] = []
    for (let q = 0; q < 60 * 200 && chegada.length < 3; q++) {
      relogio.agora += 1000 / 60
      for (const p of ps) if (p.s.phase === "countdown" && (p.s.startInMs ?? 1) <= 0) p.s.verde(PLAYER_Z)
      await cada(ps, 1 / 60, (p) => { if (p.s.finished && !chegada.includes(p.s.cfg.meuId)) chegada.push(p.s.cfg.meuId) })
      for (const p of ps) if (p.s.phase === "countdown" && p.s.startInMs !== null) p.s.startInMs -= 1000 / 60
    }
    expect(chegada).toEqual(["piloto-0", "piloto-2", "piloto-1"])
    for (const p of ps) expect(p.s.minhaPosicao()).toBe(["piloto-0", "piloto-2", "piloto-1"].indexOf(p.id) + 1)
  }, 60_000)

  it("sala cheia e corrida já iniciada recusam quem chega depois", async () => {
    const relogio = { agora: 0 }
    vi.stubGlobal("fetch", servidor(relogio))
    const ps = await montar("voltas", [200, 190, 180, 170])
    comoAba("quinto")
    await expect(RaceSession.entrar("S1XX", "EXTRA", 0, 0)).rejects.toThrow(/cheia/)
    comoAba("piloto-0")
    await ps[0].s.largar()
    comoAba("sexto")
    await expect(RaceSession.entrar("S1XX", "TARDE", 0, 0)).rejects.toThrow(/começou|cheia/)
  })
})
