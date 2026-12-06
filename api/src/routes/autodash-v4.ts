import { Hono } from "hono"
import { MAX_DADOS, type MetaFantasma, lerFantasmaCompacto } from "../lib/autodash-v4-fantasma.ts"

/**
 * Rotas da V4 do AutoDash: fantasma de amigo (E1). Públicas, como o resto do AutoDash.
 *
 * O banco entra por parâmetro (`RepoV4`): o app usa o Neon (autodash-v4-neon.ts) e os testes
 * e o servidor de teste local usam a memória (lib/autodash-v4-memoria.ts). Assim as rotas
 * rodam sem o segredo do banco.
 */

export interface FantasmaSalvo extends MetaFantasma {
  codigo: string
  dados: string
  criadoEm: string
}

export interface RepoV4 {
  /** Grava; false se o código já existe (o chamador sorteia outro). */
  salvarFantasma(f: Omit<FantasmaSalvo, "criadoEm">): Promise<boolean>
  lerFantasma(codigo: string): Promise<FantasmaSalvo | null>
}

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
export function novoCodigo(n: number) {
  let code = ""
  for (let i = 0; i < n; i++) code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]
  return code
}
const CODIGO = /^[A-HJ-NP-Z2-9]{6}$/

export function rotasV4(repo: RepoV4) {
  const r = new Hono()

  // POST /api/autodash/v4/fantasma — publica a melhor volta; devolve o código do desafio
  r.post("/autodash/v4/fantasma", async (c) => {
    const tamanho = Number(c.req.header("content-length") ?? 0)
    if (tamanho > MAX_DADOS + 2_000) return c.json({ error: "Fantasma grande demais" }, 413)
    const body = await c.req.json().catch(() => null)
    const lido = lerFantasmaCompacto(body?.dados)
    if (!lido.ok) return c.json({ error: lido.erro }, 400)
    for (let tentativa = 0; tentativa < 5; tentativa++) {
      const codigo = novoCodigo(6)
      if (await repo.salvarFantasma({ codigo, dados: body.dados, ...lido.meta })) return c.json({ codigo, ...lido.meta })
    }
    return c.json({ error: "Não consegui guardar o fantasma, tenta de novo" }, 500)
  })

  // GET /api/autodash/v4/fantasma/:codigo — abre um desafio
  r.get("/autodash/v4/fantasma/:codigo", async (c) => {
    const codigo = c.req.param("codigo").toUpperCase()
    if (!CODIGO.test(codigo)) return c.json({ error: "Código inválido" }, 400)
    const f = await repo.lerFantasma(codigo)
    if (!f) return c.json({ error: "Desafio não encontrado" }, 404)
    return c.json(f)
  })

  return r
}
