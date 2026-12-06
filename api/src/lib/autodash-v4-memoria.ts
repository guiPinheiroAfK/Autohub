/**
 * Banco em memória para as rotas da V4 (routes/autodash-v4.ts): usado pelos testes e por um
 * servidor de teste local, que não têm o segredo do Neon. Não é usado pelo app.
 */
import type { FantasmaSalvo, RepoV4 } from "../routes/autodash-v4.ts"

export function repoMemoria(): RepoV4 {
  const fantasmas = new Map<string, FantasmaSalvo>()
  return {
    async salvarFantasma(f) {
      if (fantasmas.has(f.codigo)) return false
      fantasmas.set(f.codigo, { ...f, criadoEm: new Date().toISOString() })
      return true
    },
    async lerFantasma(codigo) {
      return fantasmas.get(codigo) ?? null
    },
  }
}
