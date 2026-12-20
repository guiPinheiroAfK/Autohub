/**
 * Migration v11 — progresso da V4 na conta (pacote 3, 20/12).
 * Um pacote por usuário com as chaves de progresso do jogo (conquistas, troféus, recordes de
 * drift, trânsito e arrancada, campeonato, desafio do dia, escola e o histórico resumido), para
 * o mesmo jogador continuar em outro aparelho. Os fantasmas das voltas ficam só no navegador.
 */

import { sql } from "../client.ts"

export async function aplicar() {
  // ── v11: progresso da V4 por usuário ───────────────────────────────────────────
  await sql`
    CREATE TABLE IF NOT EXISTS autodash_v4_progresso (
      usuario_id    TEXT PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
      dados         JSONB NOT NULL,
      atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `
}
