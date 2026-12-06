// Testes das rotas da V4 com o banco em memória (bun test; sem o segredo do Neon).
import { describe, expect, test } from "bun:test"
import { deflateRawSync } from "node:zlib"
import { repoMemoria } from "../lib/autodash-v4-memoria.ts"
import { rotasV4 } from "./autodash-v4.ts"

function compacto(extra: Record<string, unknown> = {}, n = 200) {
  const zeros = Array.from({ length: n }, () => 1)
  const obj = { v: 1, f: 7, pista: "serra-longa", carro: "carcara", nome: "GUI", tempo: Math.round((n / 20) * 1000), x: zeros, y: zeros, p: zeros, s: zeros, ...extra }
  return deflateRawSync(Buffer.from(JSON.stringify(obj))).toString("base64url")
}

const post = (app: ReturnType<typeof rotasV4>, dados: unknown) =>
  app.request("/autodash/v4/fantasma", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ dados }) })

describe("fantasma de amigo", () => {
  test("publica e abre pelo código", async () => {
    const app = rotasV4(repoMemoria())
    const dados = compacto()
    const r = await post(app, dados)
    expect(r.status).toBe(200)
    const { codigo, nome, tempoMs } = (await r.json()) as { codigo: string; nome: string; tempoMs: number }
    expect(codigo).toMatch(/^[A-Z2-9]{6}$/)
    expect(nome).toBe("GUI")
    expect(tempoMs).toBe(10_000)
    const g = await app.request(`/autodash/v4/fantasma/${codigo.toLowerCase()}`)
    expect(g.status).toBe(200)
    const f = (await g.json()) as { dados: string; pista: string; fisica: number }
    expect(f.dados).toBe(dados)
    expect(f.pista).toBe("serra-longa")
    expect(f.fisica).toBe(7)
  })

  test("código desconhecido ou malformado", async () => {
    const app = rotasV4(repoMemoria())
    expect((await app.request("/autodash/v4/fantasma/ABCDEF")).status).toBe(404)
    expect((await app.request("/autodash/v4/fantasma/a'b")).status).toBe(400)
  })

  test("recusa lixo", async () => {
    const app = rotasV4(repoMemoria())
    const casos: unknown[] = [
      null, 42, "", "não é base64!", "AAAA",
      Buffer.from("{}").toString("base64url"), // não comprimido
      compacto({ v: 2 }),
      compacto({ f: "7" }),
      compacto({ pista: "../etc" }),
      compacto({ tempo: 99_000 }), // não bate com as amostras
      compacto({ x: [1, 2, 3] }),
      compacto({ y: Array.from({ length: 200 }, () => 0.5) }), // não inteiro
      compacto({ nome: "   " }),
      "A".repeat(40_001),
    ]
    for (const c of casos) {
      const r = await post(app, c)
      expect(r.status === 400 || r.status === 413).toBe(true)
    }
  })

  test("corta o nome em 12 caracteres", async () => {
    const app = rotasV4(repoMemoria())
    const r = await post(app, compacto({ nome: "UM NOME MUITO GRANDE MESMO" }))
    expect(((await r.json()) as { nome: string }).nome).toBe("UM NOME MUIT")
  })
})
