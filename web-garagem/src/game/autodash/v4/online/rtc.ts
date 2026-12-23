// AutoDash V4 — WebRTC nativo (estudo 06-online-host.md, seções 1 a 3; ADR 0017).
// Sem dependência: RTCPeerConnection do navegador, STUN público da Cloudflare e, na sala com a
// API, o TURN do Cloudflare para quem não conecta direto (`configDaSala`, 23/12).
// Sem trickle ICE: espera juntar os candidatos (até ~3 s) e manda a descrição inteira de uma
// vez, o que serve tanto para copiar e colar (sonda) quanto para a sinalização pela API (sala).

export const STUN = "stun:stun.cloudflare.com:3478"
export const CONFIG_RTC: RTCConfiguration = { iceServers: [{ urls: STUN }] }

/** Até a API responder com o TURN (ms): passou, a sala segue só com o STUN. */
export const ESPERA_TURN_MS = 4000

/**
 * A configuração da sala com o TURN (dono, 23/12: "salas diferentes tb"): a API pede ao
 * Cloudflare uma credencial curta para esta sala (api/src/lib/autodash-v4-turn.ts). Com ela, quem
 * está em redes que não se falam direto (4G, NAT simétrico) conecta pelo repasse. Sem a chave no
 * servidor, API fora do ar ou resposta estranha: o STUN de sempre.
 */
export async function configDaSala(code: string, buscar: typeof fetch = (u, i) => fetch(u, i), base = "/api/autodash/v4"): Promise<RTCConfiguration> {
  const corta = new AbortController(), t = setTimeout(() => corta.abort(), ESPERA_TURN_MS)
  try {
    const r = await buscar(`${base}/sala/${encodeURIComponent(code)}/turn`, { signal: corta.signal })
    if (!r.ok) return CONFIG_RTC
    const j = (await r.json()) as { iceServers?: unknown }
    const lista = Array.isArray(j.iceServers) ? (j.iceServers as RTCIceServer[]).filter((x) => x && (typeof x.urls === "string" || Array.isArray(x.urls))) : []
    return lista.length ? { iceServers: [{ urls: STUN }, ...lista] } : CONFIG_RTC
  } catch {
    return CONFIG_RTC
  } finally {
    clearTimeout(t)
  }
}
/** Limite para juntar candidatos (s): passou, manda o que tiver. */
export const ESPERA_ICE_MS = 3000

/** Canal `estado`: posições, pacote velho não interessa. `evento`: confiável e em ordem. */
export const OPCOES_ESTADO: RTCDataChannelInit = { ordered: false, maxRetransmits: 0 }

/** Espera o ICE terminar de juntar candidatos, ou o limite. */
export function esperarIce(pc: RTCPeerConnection, limiteMs = ESPERA_ICE_MS): Promise<void> {
  if (pc.iceGatheringState === "complete") return Promise.resolve()
  return new Promise((ok) => {
    const fim = () => { clearTimeout(t); pc.removeEventListener("icegatheringstatechange", ver); ok() }
    const ver = () => { if (pc.iceGatheringState === "complete") fim() }
    const t = setTimeout(fim, limiteMs)
    pc.addEventListener("icegatheringstatechange", ver)
  })
}

/** Cria os dois canais (quem oferece) e confere se o `estado` ficou mesmo sem retransmissão. */
export function criarCanais(pc: RTCPeerConnection) {
  const estado = pc.createDataChannel("estado", OPCOES_ESTADO)
  const evento = pc.createDataChannel("evento")
  estado.binaryType = "arraybuffer"
  // bug antigo do Firefox (1464917): maxRetransmits 0 podia virar canal confiável
  if (estado.maxRetransmits !== 0) console.warn(`[V4 rede] canal estado com maxRetransmits=${estado.maxRetransmits}`)
  return { estado, evento }
}

/** Quem responde recebe os canais pelo evento `datachannel`. */
export function receberCanais(pc: RTCPeerConnection): Promise<{ estado: RTCDataChannel; evento: RTCDataChannel }> {
  return new Promise((ok) => {
    let estado: RTCDataChannel | null = null, evento: RTCDataChannel | null = null
    pc.addEventListener("datachannel", (e) => {
      if (e.channel.label === "estado") { estado = e.channel; estado.binaryType = "arraybuffer" }
      else if (e.channel.label === "evento") evento = e.channel
      if (estado && evento) ok({ estado, evento })
    })
  })
}

/** Espera um canal abrir (ou o limite). */
export function aberto(c: RTCDataChannel, limiteMs: number): Promise<boolean> {
  if (c.readyState === "open") return Promise.resolve(true)
  return new Promise((ok) => {
    const t = setTimeout(() => ok(false), limiteMs)
    c.addEventListener("open", () => { clearTimeout(t); ok(true) }, { once: true })
  })
}

/** Oferta pronta (candidatos juntos), como texto. */
export async function oferta(pc: RTCPeerConnection): Promise<string> {
  await pc.setLocalDescription(await pc.createOffer())
  await esperarIce(pc)
  return JSON.stringify(pc.localDescription)
}

/** Recebe a oferta e devolve a resposta pronta, como texto. */
export async function responder(pc: RTCPeerConnection, ofertaTexto: string): Promise<string> {
  await pc.setRemoteDescription(lerDescricao(ofertaTexto, "offer"))
  await pc.setLocalDescription(await pc.createAnswer())
  await esperarIce(pc)
  return JSON.stringify(pc.localDescription)
}

export async function aceitarResposta(pc: RTCPeerConnection, respostaTexto: string) {
  await pc.setRemoteDescription(lerDescricao(respostaTexto, "answer"))
}

/** Texto de fora (colado ou da API): só aceita {type, sdp} do tipo esperado e de tamanho sensato. */
export function lerDescricao(texto: string, tipo: "offer" | "answer"): RTCSessionDescriptionInit {
  if (texto.length > 20_000) throw new Error("descrição grande demais")
  const d = JSON.parse(texto) as { type?: unknown; sdp?: unknown }
  if (d?.type !== tipo || typeof d.sdp !== "string" || !d.sdp.startsWith("v=0")) throw new Error(`não é uma ${tipo === "offer" ? "oferta" : "resposta"}`)
  return { type: tipo, sdp: d.sdp }
}

export interface ParEscolhido { local: string; remoto: string; protocolo: string; rttMs: number | null }

/** Tipo do par de candidatos em uso (host, srflx, relay...) sem nenhum endereço. */
export async function parEscolhido(pc: RTCPeerConnection): Promise<ParEscolhido | null> {
  const st = await pc.getStats()
  let par: Record<string, unknown> | null = null
  st.forEach((r: Record<string, unknown>) => {
    if (r.type === "transport" && typeof r.selectedCandidatePairId === "string") par = st.get(r.selectedCandidatePairId) ?? par
  })
  if (!par) st.forEach((r: Record<string, unknown>) => { if (r.type === "candidate-pair" && (r.selected || (r.nominated && r.state === "succeeded"))) par = r })
  if (!par) return null
  const p = par as Record<string, unknown>
  const l = st.get(p.localCandidateId as string) as Record<string, unknown> | undefined
  const r = st.get(p.remoteCandidateId as string) as Record<string, unknown> | undefined
  return {
    local: String(l?.candidateType ?? "?"), remoto: String(r?.candidateType ?? "?"), protocolo: String(l?.protocol ?? "?"),
    rttMs: typeof p.currentRoundTripTime === "number" ? p.currentRoundTripTime * 1000 : null,
  }
}

/** Bytes enviados por todos os canais (para medir o upload do host). */
export async function bytesEnviados(pc: RTCPeerConnection): Promise<number> {
  let n = 0
  ;(await pc.getStats()).forEach((r: Record<string, unknown>) => { if (r.type === "data-channel" && typeof r.bytesSent === "number") n += r.bytesSent })
  return n
}

// ── texto para copiar e colar (sonda) ──────────────────────────────────────────

/** Descrição → texto curto para copiar (deflate + base64url). */
export async function empacotar(desc: string): Promise<string> {
  const b = new Uint8Array(await new Response(new Blob([desc]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer())
  let s = ""
  for (const x of b) s += String.fromCharCode(x)
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/={1,2}$/, "")
}
export async function desempacotar(texto: string): Promise<string> {
  const t = texto.trim()
  if (t.length > 20_000 || !/^[A-Za-z0-9_-]+$/.test(t)) throw new Error("código estragado")
  const s = atob(t.replace(/-/g, "+").replace(/_/g, "/"))
  const b = new Uint8Array(s.length)
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i)
  return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text()
}
