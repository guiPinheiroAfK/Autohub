import { sql } from "../db/client.ts"
import { type RepoV4, rotasV4 } from "./autodash-v4.ts"

/** As rotas da V4 com o banco de verdade (Neon). Tabelas da migração v9. */
export function repoNeon(): RepoV4 {
  return {
    async salvarFantasma(f) {
      const linhas = await sql`
        INSERT INTO autodash_v4_fantasmas (codigo, nome, fisica, pista, carro, tempo_ms, dados)
        VALUES (${f.codigo}, ${f.nome}, ${f.fisica}, ${f.pista}, ${f.carro}, ${f.tempoMs}, ${f.dados})
        ON CONFLICT (codigo) DO NOTHING
        RETURNING codigo
      `
      return linhas.length > 0
    },
    async lerFantasma(codigo) {
      const [f] = await sql`
        SELECT codigo, nome, fisica, pista, carro, tempo_ms, dados, criado_em
        FROM autodash_v4_fantasmas WHERE codigo = ${codigo}
      `
      if (!f) return null
      return {
        codigo: f.codigo, nome: f.nome, fisica: f.fisica, pista: f.pista, carro: f.carro,
        tempoMs: f.tempo_ms, dados: f.dados, criadoEm: new Date(f.criado_em).toISOString(),
      }
    },
  }
}

export const autodashV4Routes = rotasV4(repoNeon())
