// AutoDash V4 — transporte das salas ao vivo: a mesma interface por cima do WebRTC (jogo) e
// de um canal falso com atraso, jitter e perda num relógio virtual (testes). A sala (sala.ts)
// não sabe qual dos dois está usando.
import { type Evento, lerEvento } from "./protocolo"

/** Uma ligação com um outro jogador (na estrela: convidado ↔ host). */
export interface Canal {
  enviarEstado(b: ArrayBuffer): void
  enviarEvento(e: Evento): void
  aoEstado: ((b: ArrayBuffer) => void) | null
  aoEvento: ((e: Evento) => void) | null
  aoFechar: (() => void) | null
  fechar(): void
  /** Bytes de dados enviados por este lado (sem cabeçalhos de rede). */
  readonly bytes: number
  /** Pacotes enviados (para estimar o cabeçalho de rede). */
  readonly pacotes: number
}

/** O relógio e o despertador: performance.now/setTimeout no jogo, virtuais no teste. */
export interface Agenda {
  agora(): number
  depois(ms: number, f: () => void): () => void
}

export const agendaReal: Agenda = {
  agora: () => performance.now(),
  depois: (ms, f) => { const t = setTimeout(f, ms); return () => clearTimeout(t) },
}

// ── WebRTC ────────────────────────────────────────────────────────────────────

export function canalRtc(pc: RTCPeerConnection, estado: RTCDataChannel, evento: RTCDataChannel): Canal {
  let fechado = false
  const c: Canal & { bytes: number; pacotes: number } = {
    bytes: 0, pacotes: 0, aoEstado: null, aoEvento: null, aoFechar: null,
    enviarEstado(b) { if (estado.readyState === "open") { try { estado.send(b); c.bytes += b.byteLength; c.pacotes++ } catch { /* fila cheia: pacote velho não interessa */ } } },
    enviarEvento(e) { if (evento.readyState === "open") { const s = JSON.stringify(e); evento.send(s); c.bytes += s.length; c.pacotes++ } },
    fechar() { if (fechado) return; fechado = true; try { pc.close() } catch { /* já fechado */ } c.aoFechar?.() },
  }
  estado.onmessage = (m) => { if (m.data instanceof ArrayBuffer) c.aoEstado?.(m.data) }
  evento.onmessage = (m) => { const e = lerEvento(m.data); if (e) c.aoEvento?.(e) }
  const caiu = () => c.fechar()
  evento.onclose = caiu
  pc.addEventListener("connectionstatechange", () => { if (pc.connectionState === "failed" || pc.connectionState === "closed") caiu() })
  return c
}

// ── falso (testes) ────────────────────────────────────────────────────────────

/** Relógio virtual: tarefas rodam em ordem de horário quando o teste avança o tempo. */
export class RelogioVirtual implements Agenda {
  t = 0
  private fila: { em: number; n: number; f: () => void; vivo: boolean }[] = []
  private n = 0
  agora() { return this.t }
  depois(ms: number, f: () => void) {
    const item = { em: this.t + Math.max(0, ms), n: this.n++, f, vivo: true }
    this.fila.push(item)
    return () => { item.vivo = false }
  }
  /** Avança até `ate`, rodando o que vencer no caminho. */
  avancar(ate: number) {
    for (;;) {
      let k = -1
      for (let i = 0; i < this.fila.length; i++) {
        const q = this.fila[i]
        if (q.em <= ate && (k < 0 || q.em < this.fila[k].em || (q.em === this.fila[k].em && q.n < this.fila[k].n))) k = i
      }
      if (k < 0) break
      const [q] = this.fila.splice(k, 1)
      this.t = Math.max(this.t, q.em)
      if (q.vivo) q.f()
    }
    this.t = ate
  }
}

/** Agenda com o relógio deslocado (cada máquina tem o seu "agora"). */
export const comDesvio = (base: Agenda, desvioMs: number): Agenda => ({ agora: () => base.agora() + desvioMs, depois: (ms, f) => base.depois(ms, f) })

export interface Rede { atrasoMs: number; jitterMs: number; perda: number }

/** Sorteio com semente (mulberry32): o mesmo teste dá o mesmo resultado. */
export function sorteio(semente: number) {
  let a = semente >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Canal falso: `cortar` derruba este lado em silêncio (aba fechada à força, rede caiu). */
export interface CanalFalso extends Canal { cortar(): void }

/** Dois canais ligados por uma rede falsa (ida = `rede.atrasoMs`). `estado` pode perder e trocar a ordem; `evento` não. */
export function parFalso(rel: RelogioVirtual, rede: Rede, semente = 1): [CanalFalso, CanalFalso] {
  const r = sorteio(semente)
  const lados: (CanalFalso & { bytes: number; pacotes: number; ultimoEvento: number; vivo: boolean })[] = []
  const atraso = () => rede.atrasoMs + (r() * 2 - 1) * rede.jitterMs
  for (let k = 0; k < 2; k++) {
    const lado: (typeof lados)[number] = {
      bytes: 0, pacotes: 0, ultimoEvento: 0, vivo: true, aoEstado: null, aoEvento: null, aoFechar: null,
      enviarEstado(b: ArrayBuffer) {
        if (!lado.vivo) return
        lado.bytes += b.byteLength; lado.pacotes++
        if (r() < rede.perda) return
        const outro = lados[1 - k], copia = b.slice(0)
        rel.depois(atraso(), () => { if (outro.vivo) outro.aoEstado?.(copia) })
      },
      enviarEvento(e: Evento) {
        if (!lado.vivo) return
        const s = JSON.stringify(e)
        lado.bytes += s.length; lado.pacotes++
        // confiável e em ordem: nunca chega antes do anterior
        const em = Math.max(lado.ultimoEvento, rel.agora() + atraso())
        lado.ultimoEvento = em
        const outro = lados[1 - k]
        rel.depois(em - rel.agora(), () => { if (outro.vivo) { const ev = lerEvento(s); if (ev) outro.aoEvento?.(ev) } })
      },
      // nada sai nem chega mais deste lado, e o outro não é avisado
      cortar() { lado.vivo = false },
      fechar() {
        if (!lado.vivo) return
        lado.vivo = false
        lado.aoFechar?.()
        const outro = lados[1 - k]
        // o outro lado percebe o fechamento depois do atraso da rede
        rel.depois(rede.atrasoMs, () => { if (outro.vivo) { outro.vivo = false; outro.aoFechar?.() } })
      },
    }
    lados.push(lado)
  }
  return [lados[0], lados[1]]
}
