/**
 * Fantasma de amigo da V4 do AutoDash: lê e confere o texto compacto que o jogo publica.
 *
 * O formato é do jogo (web-garagem/src/game/autodash/v4/online/fantasma-amigo.ts, decisão C5
 * da consolidação dos estudos V5): JSON de inteiros em diferenças, comprimido com deflate-raw
 * e escrito em base64url. Aqui fica uma cópia pequena só da leitura, para o servidor recusar
 * lixo antes de gravar. O servidor não conhece pistas nem carros: isso o jogo confere.
 */
import { inflateRawSync } from "node:zlib"

/** Texto compacto no máximo (o prompt A pede corpo até 40 KB). */
export const MAX_DADOS = 40_000
/** Descomprimido no máximo: um fantasma de 10 min cabe com folga. */
const MAX_JSON = 1_500_000
const HZ = 20

export interface MetaFantasma {
  nome: string
  fisica: number
  pista: string
  carro: string
  tempoMs: number
}

const ID = /^[a-z0-9-]{1,40}$/

function inteiros(v: unknown, n: number): boolean {
  if (!Array.isArray(v) || v.length !== n) return false
  for (const x of v) if (!Number.isInteger(x) || Math.abs(x) > 1e8) return false
  return true
}

/** Confere o texto e devolve os dados de cabeçalho, ou o motivo da recusa. */
export function lerFantasmaCompacto(dados: unknown): { ok: true; meta: MetaFantasma } | { ok: false; erro: string } {
  if (typeof dados !== "string" || !dados.length) return { ok: false, erro: "Fantasma vazio" }
  if (dados.length > MAX_DADOS) return { ok: false, erro: "Fantasma grande demais" }
  if (!/^[A-Za-z0-9_-]+$/.test(dados)) return { ok: false, erro: "Fantasma com caractere inválido" }
  let obj: Record<string, unknown>
  try {
    const bruto = inflateRawSync(Buffer.from(dados, "base64url"), { maxOutputLength: MAX_JSON })
    obj = JSON.parse(bruto.toString("utf8"))
  } catch {
    return { ok: false, erro: "Fantasma ilegível" }
  }
  if (!obj || typeof obj !== "object" || obj.v !== 1) return { ok: false, erro: "Formato de fantasma desconhecido" }
  const fisica = obj.f, pista = obj.pista, carro = obj.carro, tempo = obj.tempo
  const n = Array.isArray(obj.x) ? obj.x.length : -1
  if (!Number.isInteger(fisica) || (fisica as number) < 1 || (fisica as number) > 999) return { ok: false, erro: "Versão da física inválida" }
  if (typeof pista !== "string" || !ID.test(pista)) return { ok: false, erro: "Pista inválida" }
  if (typeof carro !== "string" || !ID.test(carro)) return { ok: false, erro: "Carro inválido" }
  if (!Number.isInteger(tempo) || (tempo as number) < 5_000 || (tempo as number) > 600_000) return { ok: false, erro: "Tempo inválido" }
  if (!Number.isInteger(n) || (n as number) < 10 || (n as number) > 600 * HZ + 2) return { ok: false, erro: "Fantasma curto ou longo demais" }
  if (Math.abs((n as number) - ((tempo as number) / 1000) * HZ) > 4) return { ok: false, erro: "Fantasma não bate com o tempo" }
  for (const k of ["x", "y", "p", "s"]) if (!inteiros(obj[k], n as number)) return { ok: false, erro: "Amostras inválidas" }
  const nome = String(obj.nome ?? "").trim().slice(0, 12)
  if (!nome) return { ok: false, erro: "Nome obrigatório" }
  return { ok: true, meta: { nome, fisica: fisica as number, pista: pista as string, carro: carro as string, tempoMs: tempo as number } }
}
