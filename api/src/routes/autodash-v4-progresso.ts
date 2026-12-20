import { Hono } from "hono"
import type { AppEnv } from "../types.ts"

/**
 * Progresso da V4 na conta (pacote 3; migração v11). Só para quem entrou: o jogo lê o pacote,
 * junta com o do navegador pelo melhor de cada coisa e grava o resultado. O servidor só guarda e
 * confere o formato e o tamanho; quem junta é o jogo (web-garagem, progresso-conta.ts).
 */
export interface RepoProgresso {
  ler(usuario: string): Promise<{ dados: Pacote; atualizadoEm: string } | null>
  gravar(usuario: string, dados: Pacote): Promise<string>
}

/** O pacote: versão e as chaves do armazenamento do jogo, com o texto de cada uma. */
export interface Pacote { v: 1; chaves: Record<string, string> }

export const PROGRESSO = { maxBytes: 200_000, maxChaves: 400, maxValor: 100_000 }
const CHAVE = /^autodash_v4_[A-Za-z0-9_:.-]{1,120}$/

/** Confere o pacote que chegou. */
export function lerPacote(v: unknown): { ok: true; pacote: Pacote } | { ok: false; erro: string } {
  const p = v as Partial<Pacote> | null
  if (!p || typeof p !== "object" || p.v !== 1 || !p.chaves || typeof p.chaves !== "object" || Array.isArray(p.chaves)) return { ok: false, erro: "Pacote inválido" }
  const ks = Object.keys(p.chaves)
  if (ks.length > PROGRESSO.maxChaves) return { ok: false, erro: "Chaves demais" }
  for (const k of ks) {
    const valor = (p.chaves as Record<string, unknown>)[k]
    if (!CHAVE.test(k)) return { ok: false, erro: `Chave inválida: ${k.slice(0, 40)}` }
    if (typeof valor !== "string" || valor.length > PROGRESSO.maxValor) return { ok: false, erro: `Valor inválido em ${k}` }
  }
  return { ok: true, pacote: { v: 1, chaves: p.chaves as Record<string, string> } }
}

export function rotasProgressoV4(repo: RepoProgresso) {
  const r = new Hono<AppEnv>()

  // GET /api/autodash/v4/progresso — o pacote da conta (null: ainda não gravou)
  r.get("/autodash/v4/progresso", async (c) => {
    const p = await repo.ler(c.get("userId") as string)
    return c.json(p ? { dados: p.dados, atualizadoEm: p.atualizadoEm } : { dados: null, atualizadoEm: null })
  })

  // PUT /api/autodash/v4/progresso — grava o pacote já juntado pelo jogo
  r.put("/autodash/v4/progresso", async (c) => {
    const tamanho = Number(c.req.header("content-length") ?? 0)
    if (tamanho > PROGRESSO.maxBytes) return c.json({ error: "Progresso grande demais" }, 413)
    const texto = await c.req.text()
    if (texto.length > PROGRESSO.maxBytes) return c.json({ error: "Progresso grande demais" }, 413)
    let body: { dados?: unknown } | null = null
    try { body = JSON.parse(texto) } catch { return c.json({ error: "JSON inválido" }, 400) }
    const lido = lerPacote(body?.dados)
    if (!lido.ok) return c.json({ error: lido.erro }, 400)
    const atualizadoEm = await repo.gravar(c.get("userId") as string, lido.pacote)
    return c.json({ ok: true, atualizadoEm })
  })

  return r
}
