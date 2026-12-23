// AutoDash V4 — TURN da sala ao vivo (dono, 23/12: "salas diferentes tb"). Só com STUN, os amigos
// em redes que não se falam direto (4G, NAT simétrico, alguns roteadores) não conectam. O TURN do
// Cloudflare (Realtime) repassa o tráfego nesses casos. As credenciais são curtas e saem daqui:
// a chave fica no servidor, nunca no navegador.
// Sem CLOUDFLARE_TURN_KEY_ID e CLOUDFLARE_TURN_KEY_TOKEN no ambiente, devolve lista vazia, e a
// sala segue só com o STUN, como antes.

/** Um servidor ICE como o RTCPeerConnection recebe. */
export interface ServidorIce { urls: string[]; username?: string; credential?: string }
export type GeradorTurn = () => Promise<ServidorIce[]>

/** Quanto vale cada credencial (s): a sala dura até 2 h na API. */
export const TURN_TTL = 2 * 60 * 60

/** Confere e limpa a resposta: só entradas com `urls` de stun/turn em texto. */
export function lerServidores(j: unknown): ServidorIce[] {
  const lista = (j as { iceServers?: unknown })?.iceServers
  if (!Array.isArray(lista)) return []
  const out: ServidorIce[] = []
  for (const s of lista) {
    const o = s as { urls?: unknown; username?: unknown; credential?: unknown }
    const urls = (Array.isArray(o?.urls) ? o.urls : [o?.urls]).filter((u): u is string => typeof u === "string" && /^(stun|turns?):/.test(u))
    if (!urls.length) continue
    out.push({ urls, ...(typeof o.username === "string" ? { username: o.username } : {}), ...(typeof o.credential === "string" ? { credential: o.credential } : {}) })
  }
  return out
}

/** O gerador pelo ambiente: pede ao Cloudflare um par curto a cada chamada. */
export function turnDoAmbiente(env: Record<string, string | undefined> = process.env, buscar: typeof fetch = fetch): GeradorTurn {
  const id = env.CLOUDFLARE_TURN_KEY_ID, token = env.CLOUDFLARE_TURN_KEY_TOKEN
  if (!id || !token) return async () => []
  return async () => {
    try {
      const r = await buscar(`https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(id)}/credentials/generate-ice-servers`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ ttl: TURN_TTL }),
      })
      return r.ok ? lerServidores(await r.json()) : []
    } catch {
      return []
    }
  }
}
