/**
 * Migration v10 — sinalização das salas ao vivo da V4 (ADR 0017).
 * Só a troca de oferta e resposta WebRTC; a corrida vai direto entre os navegadores.
 * Oferta e resposta levam o IP: a rota apaga as duas depois de lidas, e a sala some ao
 * largar, ao fechar ou depois de 2 h.
 */

import { sql } from "../client.ts"

export async function aplicar() {
  // ── v10: salas e sinais da V4 ────────────────────────────────────────────────
  await sql`
    CREATE TABLE IF NOT EXISTS autodash_v4_salas (
      code      TEXT PRIMARY KEY,
      host_id   TEXT NOT NULL,
      fisica    INT NOT NULL,
      pista     TEXT NOT NULL,
      voltas    INT NOT NULL DEFAULT 3,
      criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `
  await sql`
    CREATE TABLE IF NOT EXISTS autodash_v4_sinais (
      code      TEXT NOT NULL REFERENCES autodash_v4_salas(code) ON DELETE CASCADE,
      peer_id   TEXT NOT NULL,
      nome      TEXT NOT NULL,
      oferta    TEXT,
      resposta  TEXT,
      criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (code, peer_id)
    )
  `
}
