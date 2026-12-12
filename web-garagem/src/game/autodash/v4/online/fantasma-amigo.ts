// AutoDash V4 — fantasma de amigo (E1; estudos 06-online-host.md, prompt A, e 03-lobby.md,
// "Convidar amigos"; decisão C5: esta sessão é dona do formato e do link).
//
// Um formato só, dois caminhos:
// - link curto `/autodash/v4?desafio=CODIGO`: o texto compacto vai para a API e volta pelo código;
// - link longo `/autodash/v4#d=<texto>`: o texto vai dentro do link (sem servidor; o fragmento
//   não sai do navegador). É o plano B quando a API não responde.
//
// Texto compacto: JSON de inteiros em diferenças (x, y e s em cm, rumo em milirradianos) →
// deflate-raw (CompressionStream, nativo) → base64url. Sem Three e sem som: entra no lobby.
import { type Acerto } from "../acertos"
import { type CarroV4, GARAGEM } from "../carros"
import { FANTASMA_HZ, type Fantasma } from "../mundo"
import { PISTAS, type PistaDef } from "../pista"
import { FISICA, gravar, ler } from "../salvos"
import { postJson, req } from "../../net-http"

/** Apelido de quem publica (até 12 caracteres), guardado no navegador. */
export const CHAVE_NOME = "autodash_v4_nome"
export const lerNome = () => (ler(CHAVE_NOME) ?? "").trim().slice(0, 12)
export const gravarNome = (n: string) => gravar(CHAVE_NOME, n.trim().slice(0, 12))

/** Versão do formato (sobe se o JSON mudar). */
export const FORMATO = 1
/** Limites: texto compacto (o servidor aceita até 40 KB) e descomprimido. */
export const MAX_TEXTO = 40_000
const MAX_JSON = 1_500_000

/** Um desafio pronto para correr: de quem, onde, com que carro e o fantasma. */
export interface Desafio {
  nome: string
  fisica: number
  pista: PistaDef
  carro: CarroV4
  acerto: Acerto
  /** `CarroDef.id` da física usada (chave do fantasma e do recorde). */
  idFisica: string
  tempo: number // s
  fantasma: Fantasma
  /** Código da API, quando veio por ela. */
  codigo: string | null
}

/**
 * O carro e a asa a partir do id da física (`CarroDef.id`). Os acertos do laboratório do
 * CARCARÁ (antes de 06/12, menos o de fábrica) saíram do jogo: desafio com eles não abre.
 */
export function carroDaFisica(id: string): { carro: CarroV4; acerto: Acerto } | null {
  for (const carro of GARAGEM) {
    const acerto = carro.acertos.find((a) => a.def.id === id)
    if (acerto) return { carro, acerto }
  }
  return null
}

function diferencas(v: number[], escala: number): number[] {
  const out = new Array<number>(v.length)
  let antes = 0
  for (let i = 0; i < v.length; i++) { const q = Math.round(v[i] * escala); out[i] = q - antes; antes = q }
  return out
}
function somar(d: number[], escala: number): number[] {
  const out = new Array<number>(d.length)
  let acc = 0
  for (let i = 0; i < d.length; i++) { acc += d[i]; out[i] = acc / escala }
  return out
}

async function porStream(bytes: Uint8Array, stream: CompressionStream | DecompressionStream, max: number): Promise<Uint8Array> {
  const leitor = new Blob([bytes as BlobPart]).stream().pipeThrough(stream).getReader()
  const partes: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await leitor.read()
    if (done) break
    total += value.length
    if (total > max) { await leitor.cancel(); throw new Error("grande demais") }
    partes.push(value)
  }
  const out = new Uint8Array(total)
  let o = 0
  for (const p of partes) { out.set(p, o); o += p.length }
  return out
}

function paraBase64url(b: Uint8Array): string {
  let s = ""
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000))
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/={1,2}$/, "")
}
function deBase64url(t: string): Uint8Array {
  const s = atob(t.replace(/-/g, "+").replace(/_/g, "/"))
  const b = new Uint8Array(s.length)
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i)
  return b
}

/** Fantasma → texto compacto (base64url). */
export async function codificar(f: Fantasma, meta: { nome: string; pista: string; idFisica: string }): Promise<string> {
  const obj = {
    v: FORMATO, f: FISICA, pista: meta.pista, carro: meta.idFisica, nome: meta.nome.trim().slice(0, 12),
    tempo: Math.round(f.tempo * 1000),
    x: diferencas(f.x, 100), y: diferencas(f.y, 100), p: diferencas(f.psi, 1000), s: diferencas(f.s, 100),
  }
  const json = new TextEncoder().encode(JSON.stringify(obj))
  return paraBase64url(await porStream(json, new CompressionStream("deflate-raw"), MAX_TEXTO * 2))
}

export type Lido = { ok: true; desafio: Desafio } | { ok: false; erro: string }

const inteiros = (v: unknown, n: number) =>
  Array.isArray(v) && v.length === n && v.every((x) => Number.isInteger(x) && Math.abs(x) <= 1e8)

/** Texto compacto → desafio. Dado de fora: nunca lança; diz o que está errado. */
export async function decodificar(texto: string, codigo: string | null = null): Promise<Lido> {
  if (typeof texto !== "string" || !texto) return { ok: false, erro: "Desafio vazio." }
  if (texto.length > MAX_TEXTO) return { ok: false, erro: "Desafio grande demais." }
  if (!/^[A-Za-z0-9_-]+$/.test(texto)) return { ok: false, erro: "Link de desafio estragado." }
  let o: Record<string, unknown>
  try {
    const bytes = await porStream(deBase64url(texto), new DecompressionStream("deflate-raw"), MAX_JSON)
    o = JSON.parse(new TextDecoder().decode(bytes))
  } catch {
    return { ok: false, erro: "Link de desafio estragado ou cortado." }
  }
  if (!o || typeof o !== "object" || o.v !== FORMATO) return { ok: false, erro: "Desafio de outra versão do jogo." }
  if (o.f !== FISICA) return { ok: false, erro: `Desafio de outra versão da física (${String(o.f)}; a sua é ${FISICA}). Peça um novo ao amigo.` }
  const pista = PISTAS.find((p) => p.id === o.pista)
  if (!pista) return { ok: false, erro: "Desafio numa pista que este jogo não tem. Recarregue a página." }
  const qual = typeof o.carro === "string" ? carroDaFisica(o.carro) : null
  if (!qual || qual.carro.so) return { ok: false, erro: "Desafio com um carro que este jogo não tem. Recarregue a página." }
  const n = Array.isArray(o.x) ? o.x.length : -1
  const tempo = o.tempo
  if (!Number.isInteger(tempo) || (tempo as number) < 5_000 || (tempo as number) > 600_000) return { ok: false, erro: "Tempo do desafio inválido." }
  if (n < 10 || Math.abs(n - ((tempo as number) / 1000) * FANTASMA_HZ) > 4) return { ok: false, erro: "Fantasma do desafio não bate com o tempo." }
  for (const k of ["x", "y", "p", "s"]) if (!inteiros(o[k], n)) return { ok: false, erro: "Fantasma do desafio estragado." }
  const nome = String(o.nome ?? "").trim().slice(0, 12) || "Amigo"
  const fantasma: Fantasma = {
    tempo: (tempo as number) / 1000,
    x: somar(o.x as number[], 100), y: somar(o.y as number[], 100), psi: somar(o.p as number[], 1000), s: somar(o.s as number[], 100),
  }
  return { ok: true, desafio: { nome, fisica: FISICA, pista, carro: qual.carro, acerto: qual.acerto, idFisica: o.carro as string, tempo: fantasma.tempo, fantasma, codigo } }
}

// ── caminhos: API e link ─────────────────────────────────────────────────────

export interface Publicado { codigo: string | null; link: string; texto: string }

/** Publica: tenta a API (link curto); sem ela, devolve o link longo com o fantasma dentro. */
export async function publicar(f: Fantasma, meta: { nome: string; pista: string; idFisica: string }, origem = location.origin): Promise<Publicado> {
  const texto = await codificar(f, meta)
  try {
    const { codigo } = await postJson<{ codigo: string }>("/api/autodash/v4/fantasma", { dados: texto })
    if (typeof codigo === "string" && /^[A-Z2-9]{6}$/.test(codigo)) return { codigo, link: `${origem}/autodash/v4?desafio=${codigo}`, texto }
  } catch { /* sem API (local, fora do ar ou migração não aplicada): link longo */ }
  return { codigo: null, link: `${origem}/autodash/v4#d=${texto}`, texto }
}

/** Abre pelo código (API). */
export async function abrirCodigo(codigo: string): Promise<Lido> {
  const c = codigo.trim().toUpperCase()
  if (!/^[A-Z2-9]{6}$/.test(c)) return { ok: false, erro: "Código de desafio inválido (6 letras e números)." }
  try {
    const r = await req<{ dados: string }>(`/api/autodash/v4/fantasma/${c}`)
    return decodificar(r.dados, c)
  } catch (e) {
    return { ok: false, erro: e instanceof Error && e.message ? `Não abriu o desafio: ${e.message}` : "Não abriu o desafio." }
  }
}

/** O que há para abrir no endereço: `?desafio=CODIGO` ou `#d=texto` (ou nada). */
export function desafioNoEndereco(search: string, hash: string): { codigo: string } | { texto: string } | null {
  const h = new URLSearchParams(hash.replace(/^#/, "")).get("d")
  if (h) return { texto: h }
  const c = new URLSearchParams(search).get("desafio")
  return c ? { codigo: c } : null
}

/** Abre o que veio no endereço ou o que a pessoa colou (código, link curto ou longo). */
export async function abrir(entrada: string | { codigo: string } | { texto: string }): Promise<Lido> {
  if (typeof entrada !== "string") return "codigo" in entrada ? abrirCodigo(entrada.codigo) : decodificar(entrada.texto)
  const t = entrada.trim()
  try {
    const u = new URL(t)
    const no = desafioNoEndereco(u.search, u.hash)
    if (no) return abrir(no)
  } catch { /* não é link */ }
  return t.length <= 8 ? abrirCodigo(t) : decodificar(t)
}
