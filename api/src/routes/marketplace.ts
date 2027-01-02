import { Hono } from "hono"
import { z } from "zod"
import { sql } from "../db/client.ts"
import type { AppEnv } from "../types.ts"

export const marketplacePublicoRoutes = new Hono<AppEnv>()
export const marketplaceRoutes = new Hono<AppEnv>()

const CATEGORIAS = ["motor","suspensao","freios","eletrica","carroceria","rodas","interior","acessorios","veiculo_completo","outro"] as const
const CONDICOES  = ["novo","usado","recondicionado"] as const
const MOEDAS     = ["BRL","USD","PYG"] as const

const anuncioSchema = z.object({
  titulo:      z.string().min(3).max(120),
  descricao:   z.string().max(1000).optional(),
  preco:       z.number().positive().optional(),
  moeda:       z.enum(MOEDAS).default("BRL"),
  categoria:   z.enum(CATEGORIAS),
  condicao:    z.enum(CONDICOES),
  localizacao: z.string().max(100).optional(),
})

/** Edição: tudo opcional; descrição, preço e localização aceitam null para apagar. */
export const edicaoSchema = z.object({
  titulo:      z.string().trim().min(3).max(120).optional(),
  descricao:   z.string().max(1000).nullable().optional(),
  preco:       z.number().positive().nullable().optional(),
  moeda:       z.enum(MOEDAS).optional(),
  categoria:   z.enum(CATEGORIAS).optional(),
  condicao:    z.enum(CONDICOES).optional(),
  localizacao: z.string().max(100).nullable().optional(),
})

// GET /marketplace — listagem pública com filtros
marketplacePublicoRoutes.get("/marketplace", async (c) => {
  const { categoria, condicao, q, limit = "20", offset = "0" } = c.req.query()
  const lim = Math.min(Number(limit), 50)
  const off = Number(offset)

  const anuncios = await sql`
    SELECT a.id, a.titulo, a.descricao, a.preco, a.moeda, a.categoria, a.condicao,
           a.localizacao, a.status, a.criado_em, a.patrocinado, a.patrocinado_ate,
           g.id as garagem_id, g.nome as garagem_nome, g.slug as garagem_slug,
           u.nome as vendedor_nome,
           (SELECT COUNT(*)::int FROM marketplace_interesses WHERE anuncio_id = a.id) as total_interesses,
           -- "Ver loja" só faz sentido se o vendedor criou a loja (senão o link dá 404)
           EXISTS (SELECT 1 FROM marketplace_lojas l WHERE l.garagem_id = g.id) as tem_loja
    FROM marketplace_anuncios a
    JOIN garagens g ON g.id = a.garagem_id
    JOIN usuarios u ON u.id = g.usuario_id
    WHERE a.status = 'ativo'
      AND (NOT a.patrocinado OR a.patrocinado_ate IS NULL OR a.patrocinado_ate > now())
      ${categoria ? sql`AND a.categoria = ${categoria}` : sql``}
      ${condicao  ? sql`AND a.condicao  = ${condicao}`  : sql``}
      ${q ? sql`AND (a.titulo ILIKE ${'%' + q + '%'} OR a.descricao ILIKE ${'%' + q + '%'})` : sql``}
    ORDER BY a.patrocinado DESC, a.criado_em DESC
    LIMIT ${lim} OFFSET ${off}
  `

  const [{ total }] = await sql`
    SELECT COUNT(*)::int as total FROM marketplace_anuncios
    WHERE status = 'ativo'
      AND (NOT patrocinado OR patrocinado_ate IS NULL OR patrocinado_ate > now())
      ${categoria ? sql`AND categoria = ${categoria}` : sql``}
      ${condicao  ? sql`AND condicao  = ${condicao}`  : sql``}
      ${q ? sql`AND (titulo ILIKE ${'%' + q + '%'} OR descricao ILIKE ${'%' + q + '%'})` : sql``}
  `

  return c.json({ anuncios, total, limit: lim, offset: off })
})

// GET /marketplace/:id — detalhes públicos
marketplacePublicoRoutes.get("/marketplace/:id", async (c, next) => {
  const { id } = c.req.param()
  // "meus" e "meus-interesses" são rotas protegidas — deixa passar para o próximo handler
  if (id === "meus" || id === "meus-interesses") return next()

  const [anuncio] = await sql`
    SELECT a.id, a.titulo, a.descricao, a.preco, a.moeda, a.categoria, a.condicao,
           a.localizacao, a.status, a.criado_em,
           g.id as garagem_id, g.nome as garagem_nome, g.slug as garagem_slug,
           u.nome as vendedor_nome
    FROM marketplace_anuncios a
    JOIN garagens g ON g.id = a.garagem_id
    JOIN usuarios u ON u.id = g.usuario_id
    WHERE a.id = ${id}
  `

  if (!anuncio) return c.json({ error: "Não encontrado" }, 404)
  return c.json(anuncio)
})

// GET /api/marketplace/meus — meus anúncios
marketplaceRoutes.get("/meus", async (c) => {
  const userId = c.get("userId") as string

  const [garagem] = await sql`SELECT id FROM garagens WHERE usuario_id = ${userId}`
  if (!garagem) return c.json({ anuncios: [] })

  // Mesmas colunas da listagem pública: sem garagem_id o card não reconhecia o dono
  // (sumia o menu de status e aparecia "Tenho interesse" no próprio anúncio), e sem
  // patrocinado o botão "Patrocinar" voltava depois de patrocinar.
  const anuncios = await sql`
    SELECT a.id, a.titulo, a.descricao, a.preco, a.moeda, a.categoria, a.condicao,
           a.localizacao, a.status, a.criado_em, a.patrocinado, a.patrocinado_ate,
           g.id as garagem_id, g.nome as garagem_nome, g.slug as garagem_slug,
           u.nome as vendedor_nome,
           (SELECT COUNT(*)::int FROM marketplace_interesses WHERE anuncio_id = a.id) as total_interesses,
           EXISTS (SELECT 1 FROM marketplace_lojas l WHERE l.garagem_id = g.id) as tem_loja
    FROM marketplace_anuncios a
    JOIN garagens g ON g.id = a.garagem_id
    JOIN usuarios u ON u.id = g.usuario_id
    WHERE a.garagem_id = ${garagem.id}
    ORDER BY a.criado_em DESC
  `
  return c.json({ anuncios })
})

// GET /api/marketplace/meus-interesses — ids dos anúncios em que o usuário demonstrou
// interesse. Uma requisição para a página toda (antes cada card pedia o seu).
marketplaceRoutes.get("/meus-interesses", async (c) => {
  const userId = c.get("userId") as string
  const rows = await sql`SELECT anuncio_id FROM marketplace_interesses WHERE usuario_id = ${userId}`
  return c.json({ anuncios: rows.map((r) => r.anuncio_id as string) })
})

// POST /api/marketplace — criar anúncio
marketplaceRoutes.post("/", async (c) => {
  const userId = c.get("userId") as string

  const [garagem] = await sql`SELECT id FROM garagens WHERE usuario_id = ${userId}`
  if (!garagem) return c.json({ error: "Garagem não encontrada" }, 400)

  const body = await c.req.json().catch(() => null)
  const parsed = anuncioSchema.safeParse(body)
  if (!parsed.success) return c.json({ error: "Dados inválidos", detalhes: parsed.error.flatten() }, 400)

  const { titulo, descricao, preco, moeda, categoria, condicao, localizacao } = parsed.data

  const [anuncio] = await sql`
    INSERT INTO marketplace_anuncios (garagem_id, titulo, descricao, preco, moeda, categoria, condicao, localizacao)
    VALUES (${garagem.id}, ${titulo}, ${descricao ?? null}, ${preco ?? null}, ${moeda}, ${categoria}, ${condicao}, ${localizacao ?? null})
    RETURNING *
  `
  return c.json(anuncio, 201)
})

// PATCH /api/marketplace/:id — atualizar anúncio
marketplaceRoutes.patch("/:id", async (c) => {
  const userId = c.get("userId") as string
  const { id } = c.req.param()

  const [garagem] = await sql`SELECT id FROM garagens WHERE usuario_id = ${userId}`
  if (!garagem) return c.json({ error: "Garagem não encontrada" }, 400)

  const [anuncio] = await sql`SELECT id FROM marketplace_anuncios WHERE id = ${id} AND garagem_id = ${garagem.id}`
  if (!anuncio) return c.json({ error: "Não encontrado ou sem permissão" }, 404)

  const body = await c.req.json().catch(() => null)
  const parsed = edicaoSchema.safeParse(body)
  if (!parsed.success) return c.json({ error: "Dados inválidos" }, 400)

  // undefined = não mexe; null = apaga (antes o COALESCE impedia apagar descrição,
  // preço ou localização ao editar).
  const d = parsed.data
  const campo = <T,>(v: T | undefined, atual: unknown) => (v === undefined ? atual : v)
  const [atual] = await sql`SELECT * FROM marketplace_anuncios WHERE id = ${id}`
  const [updated] = await sql`
    UPDATE marketplace_anuncios SET
      titulo        = ${campo(d.titulo, atual.titulo)},
      descricao     = ${campo(d.descricao, atual.descricao)},
      preco         = ${campo(d.preco, atual.preco)},
      moeda         = ${campo(d.moeda, atual.moeda)},
      categoria     = ${campo(d.categoria, atual.categoria)},
      condicao      = ${campo(d.condicao, atual.condicao)},
      localizacao   = ${campo(d.localizacao, atual.localizacao)},
      atualizado_em = now()
    WHERE id = ${id}
    RETURNING *
  `
  return c.json(updated)
})

// PATCH /api/marketplace/:id/status — ativo/pausado/vendido
marketplaceRoutes.patch("/:id/status", async (c) => {
  const userId = c.get("userId") as string
  const { id } = c.req.param()

  const [garagem] = await sql`SELECT id FROM garagens WHERE usuario_id = ${userId}`
  if (!garagem) return c.json({ error: "Garagem não encontrada" }, 400)

  const body = await c.req.json().catch(() => ({}))
  const status = body?.status
  if (!["ativo","pausado","vendido"].includes(status)) return c.json({ error: "Status inválido" }, 400)

  const [updated] = await sql`
    UPDATE marketplace_anuncios SET status = ${status}, atualizado_em = now()
    WHERE id = ${id} AND garagem_id = ${garagem.id}
    RETURNING id, status
  `
  if (!updated) return c.json({ error: "Não encontrado" }, 404)
  return c.json(updated)
})

// POST /api/marketplace/:id/interesse — demonstrar interesse
marketplaceRoutes.post("/:id/interesse", async (c) => {
  const userId = c.get("userId") as string
  const { id } = c.req.param()

  const [anuncio] = await sql`
    SELECT a.id, a.titulo, g.usuario_id as dono_id, u.nome as dono_nome,
           ud.nome as interessado_nome
    FROM marketplace_anuncios a
    JOIN garagens g ON g.id = a.garagem_id
    JOIN usuarios u ON u.id = g.usuario_id
    JOIN usuarios ud ON ud.id = ${userId}
    WHERE a.id = ${id} AND a.status = 'ativo'
  `
  if (!anuncio) return c.json({ error: "Anúncio não encontrado ou inativo" }, 404)
  if (anuncio.dono_id === userId) return c.json({ error: "Você é o vendedor deste anúncio" }, 400)

  const body = await c.req.json().catch(() => ({}))
  const mensagem = typeof body?.mensagem === "string" ? body.mensagem.trim().slice(0, 500) : null

  const [existente] = await sql`SELECT id FROM marketplace_interesses WHERE anuncio_id = ${id} AND usuario_id = ${userId}`
  if (existente) return c.json({ error: "Você já demonstrou interesse neste anúncio" }, 409)

  await sql`
    INSERT INTO marketplace_interesses (anuncio_id, usuario_id, mensagem)
    VALUES (${id}, ${userId}, ${mensagem})
  `

  // Notifica o dono do anúncio
  const texto = mensagem
    ? `${anuncio.interessado_nome} demonstrou interesse em "${anuncio.titulo}": "${mensagem.slice(0, 80)}${mensagem.length > 80 ? "…" : ""}"`
    : `${anuncio.interessado_nome} demonstrou interesse em "${anuncio.titulo}"`

  await sql`
    INSERT INTO notificacoes (usuario_id, tipo, titulo, corpo, link)
    VALUES (${anuncio.dono_id}, 'update_build',
            'Novo interesse no marketplace',
            ${texto},
            ${`/marketplace`})
  `

  return c.json({ ok: true }, 201)
})

// DELETE /api/marketplace/:id/interesse — cancelar interesse
marketplaceRoutes.delete("/:id/interesse", async (c) => {
  const userId = c.get("userId") as string
  const { id } = c.req.param()

  await sql`DELETE FROM marketplace_interesses WHERE anuncio_id = ${id} AND usuario_id = ${userId}`
  return c.json({ ok: true })
})

// GET /api/marketplace/:id/interesses — lista de interessados (somente dono)
marketplaceRoutes.get("/:id/interesses", async (c) => {
  const userId = c.get("userId") as string
  const { id } = c.req.param()

  const [garagem] = await sql`SELECT id FROM garagens WHERE usuario_id = ${userId}`
  const [anuncio] = await sql`SELECT id FROM marketplace_anuncios WHERE id = ${id} AND garagem_id = ${garagem?.id}`
  if (!anuncio) return c.json({ error: "Sem acesso" }, 403)

  const interesses = await sql`
    SELECT i.id, i.mensagem, i.criado_em,
           u.nome, u.email, g.slug as garagem_slug, g.nome as garagem_nome
    FROM marketplace_interesses i
    JOIN usuarios u ON u.id = i.usuario_id
    LEFT JOIN garagens g ON g.usuario_id = i.usuario_id
    WHERE i.anuncio_id = ${id}
    ORDER BY i.criado_em DESC
  `
  return c.json({ interesses })
})

// GET /api/marketplace/:id/meu-interesse — verifica se o usuário já demonstrou interesse
marketplaceRoutes.get("/:id/meu-interesse", async (c) => {
  const userId = c.get("userId") as string
  const { id } = c.req.param()
  const [i] = await sql`SELECT id FROM marketplace_interesses WHERE anuncio_id = ${id} AND usuario_id = ${userId}`
  return c.json({ interesse: !!i })
})

// POST /api/marketplace/:id/patrocinar — patrocinar anúncio por 30 dias
marketplaceRoutes.post("/:id/patrocinar", async (c) => {
  const userId = c.get("userId") as string
  const { id } = c.req.param()

  const [garagem] = await sql`SELECT id FROM garagens WHERE usuario_id = ${userId}`
  if (!garagem) return c.json({ error: "Garagem não encontrada" }, 404)

  const [anuncio] = await sql`SELECT id FROM marketplace_anuncios WHERE id = ${id} AND garagem_id = ${garagem.id}`
  if (!anuncio) return c.json({ error: "Anúncio não encontrado" }, 404)

  const [updated] = await sql`
    UPDATE marketplace_anuncios
    SET patrocinado = true, patrocinado_ate = now() + interval '30 days'
    WHERE id = ${id} RETURNING id, patrocinado, patrocinado_ate
  `
  return c.json(updated)
})

// DELETE /api/marketplace/:id — remover anúncio
marketplaceRoutes.delete("/:id", async (c) => {
  const userId = c.get("userId") as string
  const { id } = c.req.param()

  const [garagem] = await sql`SELECT id FROM garagens WHERE usuario_id = ${userId}`
  if (!garagem) return c.json({ error: "Garagem não encontrada" }, 400)

  const [deleted] = await sql`
    DELETE FROM marketplace_anuncios WHERE id = ${id} AND garagem_id = ${garagem.id} RETURNING id
  `
  if (!deleted) return c.json({ error: "Não encontrado" }, 404)
  return c.json({ ok: true })
})
