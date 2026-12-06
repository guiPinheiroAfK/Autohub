/**
 * Migration v9 — fantasma de amigo da V4 do AutoDash (desafio por código).
 * O texto `dados` é o fantasma compacto (deflate-raw + base64url, até 40 KB), validado na rota.
 */

import { sql } from "../client.ts"

export async function aplicar() {
  // ── v9: fantasmas publicados da V4 ───────────────────────────────────────────
  await sql`
    CREATE TABLE IF NOT EXISTS autodash_v4_fantasmas (
      codigo    TEXT PRIMARY KEY,
      nome      TEXT NOT NULL,
      fisica    INT NOT NULL,
      pista     TEXT NOT NULL,
      carro     TEXT NOT NULL,
      tempo_ms  INT NOT NULL CHECK (tempo_ms > 0),
      dados     TEXT NOT NULL CHECK (length(dados) <= 40000),
      criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `
}
