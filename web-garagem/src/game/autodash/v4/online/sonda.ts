// AutoDash V4 — sonda de conexão (E1; 06-online-host.md, passo 2): os amigos conectam
// direto? Quem criou o convite manda pings a 30 Hz por 30 s pelo canal sem retransmissão; o
// outro devolve na hora. Saem: conectou ou não, tipo do par de candidatos, ping (mediana e
// p95) e perda. O resultado para copiar não tem IP. É isto que decide o TURN.
import { type ParEscolhido, parEscolhido } from "./rtc"

export const SONDA = { hz: 30, segundos: 30, limiteConexaoMs: 15_000 }

export interface ResultadoSonda {
  conectou: boolean
  segundosAteConectar: number | null
  par: ParEscolhido | null
  enviados: number
  recebidos: number
  pingMediana: number | null
  pingP95: number | null
  perda: number | null // 0..1
}

export function percentil(v: number[], p: number): number | null {
  if (!v.length) return null
  const o = [...v].sort((a, b) => a - b)
  return o[Math.min(o.length - 1, Math.max(0, Math.ceil(p * o.length) - 1))]
}

/** O lado que responde: devolve cada ping na hora. */
export function ecoar(canal: RTCDataChannel) {
  canal.addEventListener("message", (e) => { if (canal.readyState === "open") canal.send(e.data as ArrayBuffer) })
}

/** O lado que mede: pings numerados com a hora de envio; o eco volta igual. */
export function medir(pc: RTCPeerConnection, canal: RTCDataChannel, aoProgresso: (r: ResultadoSonda) => void, segundosAteConectar: number): () => void {
  const enviadoEm = new Map<number, number>()
  const rtts: number[] = []
  let seq = 0, recebidos = 0, par: ParEscolhido | null = null
  const total = SONDA.hz * SONDA.segundos
  const resultado = (): ResultadoSonda => ({
    conectou: true, segundosAteConectar, par, enviados: seq, recebidos,
    pingMediana: percentil(rtts, 0.5), pingP95: percentil(rtts, 0.95),
    perda: seq ? Math.max(0, 1 - recebidos / seq) : null,
  })
  canal.addEventListener("message", (e) => {
    const d = new DataView(e.data as ArrayBuffer)
    if (d.byteLength !== 12) return
    const n = d.getUint32(0), t0 = enviadoEm.get(n)
    if (t0 === undefined) return
    enviadoEm.delete(n)
    recebidos++
    rtts.push(performance.now() - t0)
  })
  const timer = setInterval(() => {
    if (seq >= total || canal.readyState !== "open") {
      clearInterval(timer)
      // espera 1 s pelos ecos atrasados antes do número final
      setTimeout(() => { void parEscolhido(pc).then((p) => { par = p ?? par; aoProgresso(resultado()) }) }, 1000)
      return
    }
    const b = new ArrayBuffer(12), d = new DataView(b)
    d.setUint32(0, seq); d.setFloat64(4, performance.now())
    enviadoEm.set(seq, performance.now())
    canal.send(b)
    seq++
    if (seq % SONDA.hz === 0) void parEscolhido(pc).then((p) => { par = p ?? par; aoProgresso(resultado()) })
  }, 1000 / SONDA.hz)
  return () => clearInterval(timer)
}

/** Texto para mandar ao dono do jogo: números e tipos, nenhum endereço. */
export function textoSemIp(r: ResultadoSonda, papel: string): string {
  const ms = (v: number | null) => (v === null ? "—" : `${Math.round(v)} ms`)
  const nav = typeof navigator !== "undefined" ? (/Firefox\//.test(navigator.userAgent) ? "Firefox" : /Edg\//.test(navigator.userAgent) ? "Edge" : /Chrome\//.test(navigator.userAgent) ? "Chrome" : /Safari\//.test(navigator.userAgent) ? "Safari" : "outro") : "?"
  return [
    `AutoDash V4 · sonda (${papel}) · ${new Date().toISOString().slice(0, 16).replace("T", " ")}`,
    `conectou: ${!r.conectou ? "não (15 s)" : r.segundosAteConectar === null ? "sim" : `sim, em ${r.segundosAteConectar.toFixed(1).replace(".", ",")} s`}`,
    `par: ${r.par ? `${r.par.local} → ${r.par.remoto} (${r.par.protocolo})` : "—"}`,
    `ping: mediana ${ms(r.pingMediana)} · p95 ${ms(r.pingP95)}`,
    `perda: ${r.perda === null ? "—" : `${(r.perda * 100).toFixed(1).replace(".", ",")}%`} (${r.recebidos}/${r.enviados})`,
    `navegador: ${nav}`,
  ].join("\n")
}

/** Garante que o texto não leva IPv4/IPv6 por engano (ex.: candidato colado). */
export const semEnderecos = (t: string) =>
  t.replace(/\b\d{1,3}(\.\d{1,3}){3}\b/g, "[ip]").replace(/\b[0-9a-f]{1,4}(:[0-9a-f]{0,4}){2,7}\b/gi, "[ip]")
