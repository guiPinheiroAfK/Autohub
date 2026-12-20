// Progresso da V4 na conta (pacote 3): rotas com o banco em memória (bun test).
import { describe, expect, test } from "bun:test"
import { Hono } from "hono"
import { repoProgressoMemoria } from "../lib/autodash-v4-memoria.ts"
import type { AppEnv } from "../types.ts"
import { PROGRESSO, lerPacote, rotasProgressoV4 } from "./autodash-v4-progresso.ts"

/** O app com um "login" de mentira: o cabeçalho X-Usuario vira o userId (no app é o authMiddleware). */
function app() {
  const a = new Hono<AppEnv>()
  a.use("*", async (c, next) => { const u = c.req.header("X-Usuario"); if (!u) return c.json({ error: "Não autorizado" }, 401); c.set("userId", u); await next() })
  a.route("/", rotasProgressoV4(repoProgressoMemoria()))
  return a
}
const put = (a: Hono<AppEnv>, u: string, dados: unknown) =>
  a.request("/autodash/v4/progresso", { method: "PUT", headers: { "Content-Type": "application/json", "X-Usuario": u }, body: JSON.stringify({ dados }) })
const get = (a: Hono<AppEnv>, u: string) => a.request("/autodash/v4/progresso", { headers: { "X-Usuario": u } })

describe("progresso na conta", () => {
  test("sem gravar, vem vazio; gravado, volta igual e só para o mesmo usuário", async () => {
    const a = app()
    expect(await (await get(a, "u1")).json()).toEqual({ dados: null, atualizadoEm: null })
    const dados = { v: 1, chaves: { autodash_v4_trofeus: '{"estreia:pareo":1}', "autodash_v4_drift_recorde:f7:serra:x": '{"pontos":10}' } }
    const r = await put(a, "u1", dados)
    expect(r.status).toBe(200)
    const g = (await (await get(a, "u1")).json()) as { dados: unknown; atualizadoEm: string }
    expect(g.dados).toEqual(dados)
    expect(typeof g.atualizadoEm).toBe("string")
    expect(((await (await get(a, "u2")).json()) as { dados: unknown }).dados).toBeNull()
  })

  test("sem login, 401", async () => {
    expect((await app().request("/autodash/v4/progresso")).status).toBe(401)
  })

  test("recusa pacote fora do formato, chave estranha e tamanho demais", async () => {
    const a = app()
    expect((await put(a, "u", { v: 2, chaves: {} })).status).toBe(400)
    expect((await put(a, "u", { v: 1, chaves: { autohub_token: "x" } })).status).toBe(400)
    expect((await put(a, "u", { v: 1, chaves: { autodash_v4_x: 3 } })).status).toBe(400)
    expect((await put(a, "u", { v: 1, chaves: { autodash_v4_x: "a".repeat(PROGRESSO.maxBytes) } })).status).toBe(413)
    expect(lerPacote({ v: 1, chaves: { autodash_v4_conquistas: "{}" } }).ok).toBe(true)
  })
})
