import { Hono } from "hono"
import { type GeradorTurn, turnDoAmbiente } from "../lib/autodash-v4-turn.ts"
import { MAX_DADOS, type MetaFantasma, lerFantasmaCompacto } from "../lib/autodash-v4-fantasma.ts"

/**
 * Rotas da V4 do AutoDash: fantasma de amigo (E1) e sinalização das salas ao vivo (E2,
 * ADR 0017). Públicas, como o resto do AutoDash.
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
  /** Apaga os desafios publicados há mais de `FANTASMA.dias` dias. */
  limparFantasmas(): Promise<void>

  // ── salas ao vivo (sinalização WebRTC; migração v10) ──
  /** Apaga salas com mais de 2 h (e as ofertas delas). */
  limparSalas(): Promise<void>
  criarSala(s: Sala): Promise<boolean>
  lerSala(code: string): Promise<Sala | null>
  /** Convidados entrando agora (oferta de menos de `SALA.ofertaVale` s, ainda sem a resposta entregue), menos `exceto`. */
  contarConvidados(code: string, exceto: string): Promise<number>
  /** Grava ou troca a oferta de um convidado (zera a resposta). */
  gravarOferta(code: string, peerId: string, nome: string, oferta: string): Promise<void>
  /** Ofertas ainda sem resposta e que ainda valem (`SALA.ofertaVale`). */
  ofertasPendentes(code: string): Promise<{ peerId: string; nome: string; oferta: string }[]>
  /** false se o convidado não tem oferta nesta sala. */
  gravarResposta(code: string, peerId: string, resposta: string): Promise<boolean>
  /** Lê a resposta; lida, apaga oferta e resposta (levam o IP). null = ainda não há. */
  tirarResposta(code: string, peerId: string): Promise<string | null>
  fecharSala(code: string): Promise<void>
  /**
   * A sala de sorteio aberta mais antiga desta física (pista `SORTEIO.pista`, criada há menos de
   * `SORTEIO.vale` s), ou null. Usa a tabela das salas: sem migração nova.
   */
  salaDeSorteio(fisica: number): Promise<string | null>
}

export interface Sala { code: string; hostId: string; fisica: number; pista: string; voltas: number }

/**
 * Limites da sala. Quem sabe se ela está cheia é o dono (até 12 na corrida, 8 no trânsito, 2 na
 * arrancada): a conexão vai direto a ele, que recusa. Aqui `maxConvidados` só limita quantos
 * estão entrando ao mesmo tempo. Até 21/12 eram 3 pela vida toda da sala, e cada tentativa ou
 * página recarregada gastava uma vaga. `ofertaVale`: s (o convidado desiste em 40).
 */
export const SALA = { maxConvidados: 11, maxSdp: 12_000, ofertaVale: 60 }

/**
 * O sorteio (estudo 22): a sala nasce com a pista "sorteio" e espera gente por 30 s; na votação o
 * dono a fecha. Só aparece na busca por `vale` s, para quem entra não cair numa sala que já
 * votou ou cujo dono fechou a aba sem fechar a sala.
 */
export const SORTEIO = { pista: "sorteio", vale: 45 }

/** Um desafio publicado vale por seis meses (até 40 KB cada; antes ficava para sempre). */
export const FANTASMA = { dias: 180 }

const ID = /^[A-Za-z0-9_-]{8,40}$/
const PISTA = /^[a-z0-9-]{1,40}$/

/** Descrição WebRTC vinda de fora: só {type, sdp} do tipo certo e de tamanho sensato. */
export function sdpValido(texto: unknown, tipo: "offer" | "answer"): texto is string {
  if (typeof texto !== "string" || texto.length > SALA.maxSdp) return false
  try {
    const d = JSON.parse(texto)
    return d?.type === tipo && typeof d.sdp === "string" && d.sdp.startsWith("v=0")
  } catch { return false }
}

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
export function novoCodigo(n: number) {
  let code = ""
  for (let i = 0; i < n; i++) code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]
  return code
}
const CODIGO = /^[A-HJ-NP-Z2-9]{6}$/
const CODIGO_SALA = /^[A-HJ-NP-Z2-9]{4}$/

export function rotasV4(repo: RepoV4, turn: GeradorTurn = turnDoAmbiente()) {
  const r = new Hono()

  // POST /api/autodash/v4/fantasma — publica a melhor volta; devolve o código do desafio
  r.post("/autodash/v4/fantasma", async (c) => {
    const tamanho = Number(c.req.header("content-length") ?? 0)
    if (tamanho > MAX_DADOS + 2_000) return c.json({ error: "Fantasma grande demais" }, 413)
    const body = await c.req.json().catch(() => null)
    const lido = lerFantasmaCompacto(body?.dados)
    if (!lido.ok) return c.json({ error: lido.erro }, 400)
    await repo.limparFantasmas()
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

  // ── salas ao vivo: só a troca de oferta e resposta; depois tudo vai direto entre os jogadores ──

  // POST /api/autodash/v4/sala — cria a sala; quem cria é o host (centro da estrela)
  r.post("/autodash/v4/sala", async (c) => {
    const body = await c.req.json().catch(() => null)
    const hostId = String(body?.hostId ?? "")
    const fisica = Number(body?.fisica), voltas = Number(body?.voltas), pista = String(body?.pista ?? "")
    if (!ID.test(hostId)) return c.json({ error: "hostId inválido" }, 400)
    if (!Number.isInteger(fisica) || fisica < 1 || fisica > 999) return c.json({ error: "Versão da física inválida" }, 400)
    if (!PISTA.test(pista)) return c.json({ error: "Pista inválida" }, 400)
    if (!Number.isInteger(voltas) || voltas < 1 || voltas > 9) return c.json({ error: "Voltas inválidas" }, 400)
    await repo.limparSalas()
    for (let tentativa = 0; tentativa < 5; tentativa++) {
      const code = novoCodigo(4)
      if (await repo.criarSala({ code, hostId, fisica, pista, voltas })) return c.json({ code, fisica, pista, voltas })
    }
    return c.json({ error: "Não consegui criar a sala, tenta de novo" }, 500)
  })

  const sala = async (code: string) => (CODIGO_SALA.test(code) ? repo.lerSala(code) : null)

  // GET /api/autodash/v4/sorteio?fisica= — a sala de sorteio aberta mais antiga (ou null): quem
  // acha entra pelo código, como numa sala qualquer; quem não acha cria uma com a pista "sorteio"
  r.get("/autodash/v4/sorteio", async (c) => {
    const fisica = Number(c.req.query("fisica"))
    if (!Number.isInteger(fisica) || fisica < 1 || fisica > 999) return c.json({ error: "Versão da física inválida" }, 400)
    await repo.limparSalas()
    return c.json({ code: await repo.salaDeSorteio(fisica) })
  })

  // GET /api/autodash/v4/sala/:code — o que o convidado precisa saber antes de entrar
  r.get("/autodash/v4/sala/:code", async (c) => {
    const s = await sala(c.req.param("code").toUpperCase())
    if (!s) return c.json({ error: "Sala não encontrada (ou já largou)" }, 404)
    return c.json({ fisica: s.fisica, pista: s.pista, voltas: s.voltas, convidados: await repo.contarConvidados(s.code, "") })
  })

  // GET /api/autodash/v4/sala/:code/turn — os servidores ICE com o TURN (credencial curta), para
  // conectar entre redes que não se falam direto. Só para uma sala que existe; sem a chave no
  // ambiente, lista vazia (fica o STUN do navegador)
  r.get("/autodash/v4/sala/:code/turn", async (c) => {
    const s = await sala(c.req.param("code").toUpperCase())
    if (!s) return c.json({ error: "Sala não encontrada (ou já largou)" }, 404)
    return c.json({ iceServers: await turn() })
  })

  // POST /api/autodash/v4/sala/:code/oferta — o convidado manda a oferta (com os candidatos)
  r.post("/autodash/v4/sala/:code/oferta", async (c) => {
    const s = await sala(c.req.param("code").toUpperCase())
    if (!s) return c.json({ error: "Sala não encontrada (ou já largou)" }, 404)
    const body = await c.req.json().catch(() => null)
    const peerId = String(body?.peerId ?? ""), nome = String(body?.nome ?? "").trim().slice(0, 12)
    if (!ID.test(peerId) || peerId === s.hostId) return c.json({ error: "peerId inválido" }, 400)
    if (!nome) return c.json({ error: "Nome obrigatório" }, 400)
    if (!sdpValido(body?.oferta, "offer")) return c.json({ error: "Oferta inválida" }, 400)
    if ((await repo.contarConvidados(s.code, peerId)) >= SALA.maxConvidados) return c.json({ error: "Muita gente entrando ao mesmo tempo: tente de novo em um minuto" }, 409)
    await repo.gravarOferta(s.code, peerId, nome, body.oferta)
    return c.json({ ok: true })
  })

  // GET /api/autodash/v4/sala/:code/ofertas?hostId= — só o host vê as ofertas pendentes
  r.get("/autodash/v4/sala/:code/ofertas", async (c) => {
    const s = await sala(c.req.param("code").toUpperCase())
    if (!s) return c.json({ error: "Sala não encontrada" }, 404)
    if (c.req.query("hostId") !== s.hostId) return c.json({ error: "Só o dono da sala" }, 403)
    return c.json({ ofertas: await repo.ofertasPendentes(s.code) })
  })

  // POST /api/autodash/v4/sala/:code/resposta — o host responde a um convidado
  r.post("/autodash/v4/sala/:code/resposta", async (c) => {
    const s = await sala(c.req.param("code").toUpperCase())
    if (!s) return c.json({ error: "Sala não encontrada" }, 404)
    const body = await c.req.json().catch(() => null)
    if (body?.hostId !== s.hostId) return c.json({ error: "Só o dono da sala" }, 403)
    if (!sdpValido(body?.resposta, "answer")) return c.json({ error: "Resposta inválida" }, 400)
    if (!(await repo.gravarResposta(s.code, String(body?.peerId ?? ""), body.resposta))) return c.json({ error: "Convidado não encontrado" }, 404)
    return c.json({ ok: true })
  })

  // GET /api/autodash/v4/sala/:code/resposta/:peerId — o convidado busca a resposta (uma vez)
  r.get("/autodash/v4/sala/:code/resposta/:peerId", async (c) => {
    const s = await sala(c.req.param("code").toUpperCase())
    if (!s) return c.json({ error: "Sala não encontrada (o dono saiu ou já largou)" }, 404)
    return c.json({ resposta: await repo.tirarResposta(s.code, c.req.param("peerId")) })
  })

  // POST /api/autodash/v4/sala/:code/fechar — o host fecha (na largada ou ao sair): some tudo
  r.post("/autodash/v4/sala/:code/fechar", async (c) => {
    const s = await sala(c.req.param("code").toUpperCase())
    if (!s) return c.json({ ok: true })
    const body = await c.req.json().catch(() => null)
    if (body?.hostId !== s.hostId) return c.json({ error: "Só o dono da sala" }, 403)
    await repo.fecharSala(s.code)
    return c.json({ ok: true })
  })

  return r
}
