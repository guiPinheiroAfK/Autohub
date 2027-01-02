import { describe, expect, test } from "bun:test"
import { lojaSchema } from "./lojas.ts"

describe("lojaSchema", () => {
  test("aceita campos opcionais vazios como null (o front manda assim)", () => {
    const r = lojaSchema.safeParse({
      nome: "Loja Teste", descricao: null, instagram: null, whatsapp: null,
      website: null, logoUrl: null, bannerUrl: null,
    })
    expect(r.success).toBe(true)
  })

  test("recusa site sem protocolo e nome curto", () => {
    expect(lojaSchema.safeParse({ nome: "Loja", website: "loja.com" }).success).toBe(false)
    expect(lojaSchema.safeParse({ nome: "L" }).success).toBe(false)
  })
})
