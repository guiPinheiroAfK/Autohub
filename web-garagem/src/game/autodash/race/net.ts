// AutoDash — cliente de rede do MODO CORRIDA (salas de até 4, polling).
//
// Netlify Functions não segura WebSocket, então é polling. O problema disso é
// que a posição do rival chega defasada; a solução aqui tem duas partes:
//
//  1. DEAD RECKONING — entre um poll e outro o rival continua andando pela
//     última velocidade conhecida. Carro em pista anda quase sempre reto, então
//     a previsão erra pouco.
//  2. CONVERGÊNCIA SUAVE — quando o dado novo chega, não damos snap na posição
//     (que teleportaria o carro na tela); puxamos aos poucos até o alvo.
//
// É isso que torna viável desenhar os rivais SÓLIDOS e deixar que se empurrem.

import { KMH2UPS } from "../data"
import { corPorIndice, type Rival, type RaceTelemetry } from "./types"
import { postJson, req } from "../net-http"

const TICK = 0.3 // s entre envios de telemetria (o duelo usa 1s)
const SUMIR_APOS = 6 // s sem notícia = tira da pista

/**
 * Id estável do piloto — permite reentrar na sala se a conexão cair. Fica POR
 * ABA (sessionStorage): duas abas do mesmo navegador são dois pilotos, senão não
 * dá para testar uma sala sozinho (as duas viravam o mesmo jogador).
 */
export function meuPlayerId(): string {
  const K = "autodash.playerId"
  const guarda: Storage | undefined = typeof sessionStorage !== "undefined" ? sessionStorage : undefined
  const ler = () => { try { return (guarda ?? localStorage).getItem(K) } catch { return null } }
  let id = ler()
  if (!id) {
    id = `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`
    try { (guarda ?? localStorage).setItem(K, id) } catch { /* sem armazenamento: vale só para esta carga */ }
  }
  return id
}

interface PilotoApi {
  player_id: string; nome: string; car: number; paint: number
  estado: RaceTelemetry | null; ha_segundos: string | number
}

export interface LobbyInfo {
  seed: number; voltas: number; ownerId: string
  startInMs: number | null; pilotos: PilotoApi[]
}

export const criarSala = (nome: string, playerId: string, voltas: number, car: number, paint: number, seed?: number) =>
  postJson<{ code: string; seed: number; voltas: number; owner: boolean }>(
    "/api/autodash/race", { nome, playerId, voltas, car, paint, seed })

export const entrarSala = (code: string, nome: string, playerId: string, car: number, paint: number) =>
  postJson<{ seed: number; voltas: number; owner: boolean }>(
    `/api/autodash/race/${encodeURIComponent(code)}/join`, { nome, playerId, car, paint })

export const verLobby = (code: string) =>
  req<LobbyInfo>(`/api/autodash/race/${encodeURIComponent(code)}`)

export const darLargada = (code: string, playerId: string) =>
  postJson<{ startInMs: number }>(`/api/autodash/race/${encodeURIComponent(code)}/start`, { playerId })

/**
 * Mantém a lista de rivais viva: envia a sua telemetria no ritmo do TICK e
 * aplica dead reckoning nos outros a cada frame.
 */
export class RaceNet {
  readonly rivais = new Map<string, Rival>()
  startInMs: number | null = null
  private t = 0
  private enviando = false
  private erro: string | null = null
  private readonly code: string
  private readonly meuId: string

  // Campos explícitos: `erasableSyntaxOnly` proíbe parameter properties (`private x` no construtor).
  constructor(code: string, meuId: string) {
    this.code = code
    this.meuId = meuId
  }

  get ultimoErro() { return this.erro }

  /** Chamar todo frame. `telemetria()` só é consultada quando vai enviar. */
  update(dt: number, trackLen: number, telemetria: () => RaceTelemetry) {
    // 1) extrapola os rivais (dead reckoning) e conta o tempo sem notícia
    for (const r of this.rivais.values()) {
      r.staleFor += dt
      if (r.finished || r.crashed) { r.v = Math.max(0, r.v - 200 * dt); continue }
      const avanco = r.v * KMH2UPS * dt
      r.d += avanco
      r.z = (r.z + avanco) % trackLen
      r.lap = Math.max(r.lap, Math.floor(r.d / trackLen))
      // 2) converge suave pro último alvo da rede em vez de dar snap
      if (r.netD !== undefined) {
        const erroD = r.netD - r.d
        // se a defasagem for absurda (aba dormiu, lag alto), aí sim corrige seco
        if (Math.abs(erroD) > trackLen * 0.25) { r.d = r.netD; r.z = r.netZ ?? r.z }
        else {
          // A correção é LIMITADA a uma fração do avanço normal: sem esse teto,
          // recuperar uma defasagem grande dá um pulo de 3-4x num frame só, que
          // o olho lê como engasgo. Assim ela chega mais devagar, porém lisa.
          const k = Math.min(1, dt * 3)
          const teto = Math.abs(avanco) * 0.5 + 25
          r.d += Math.max(-teto, Math.min(teto, erroD * k))
          if (r.netZ !== undefined) {
            const erroZ = r.netZ - r.z
            r.z += Math.max(-teto, Math.min(teto, erroZ * k))
          }
        }
      }
      if (r.netX !== undefined) r.x += (r.netX - r.x) * Math.min(1, dt * 6)
    }
    // some quem sumiu
    for (const [id, r] of this.rivais) if (r.staleFor > SUMIR_APOS) this.rivais.delete(id)

    // 3) envia a própria telemetria no ritmo do TICK
    this.t -= dt
    if (this.t > 0 || this.enviando) return
    this.t = TICK
    this.enviando = true
    postJson<{ voltas: number; startInMs: number | null; rivais: PilotoApi[] }>(
      `/api/autodash/race/${encodeURIComponent(this.code)}/state`,
      { playerId: this.meuId, st: telemetria() },
    ).then(r => {
      this.erro = null
      this.startInMs = r.startInMs
      for (const p of r.rivais) this.aplicar(p)
    }).catch(e => { this.erro = e?.message ?? "sem conexão" })
      .finally(() => { this.enviando = false })
  }

  private aplicar(p: PilotoApi) {
    const st = p.estado
    let r = this.rivais.get(p.player_id)
    if (!r) {
      r = {
        id: p.player_id, nome: p.nome, car: p.car, paint: p.paint, bot: false,
        cor: corPorIndice(this.rivais.size), // ordem de chegada na sala = cor distinta
        z: st?.z ?? 0, lap: st?.lap ?? 0, d: st?.d ?? 0, v: st?.v ?? 0, x: st?.x ?? 0,
        crashed: !!st?.c, finished: !!st?.fin, staleFor: 0,
      }
      this.rivais.set(p.player_id, r)
    }
    if (!st) return
    // guarda como ALVO — quem move o carro é o dead reckoning acima
    r.netD = st.d; r.netZ = st.z; r.netX = st.x
    r.v = st.v; r.lap = st.lap; r.lt = st.lt
    r.crashed = !!st.c
    // carimba a chegada na primeira vez que a rede reporta — é o que ordena o pódio
    if (st.fin && !r.finished) r.finishT = performance.now()
    r.finished = !!st.fin
    r.staleFor = Math.max(0, Number(p.ha_segundos) || 0)
  }
}
