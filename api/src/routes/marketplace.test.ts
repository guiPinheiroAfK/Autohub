// Esquema da edição de anúncio (não toca no banco).
import { expect, test } from "bun:test"
import { edicaoSchema } from "./marketplace.ts"

test("edição aceita null para apagar descrição, preço e localização", () => {
  const r = edicaoSchema.safeParse({ descricao: null, preco: null, localizacao: null })
  expect(r.success).toBe(true)
  if (r.success) expect(r.data).toEqual({ descricao: null, preco: null, localizacao: null })
})

test("edição recusa título curto, preço negativo e categoria inventada", () => {
  expect(edicaoSchema.safeParse({ titulo: "  a " }).success).toBe(false)
  expect(edicaoSchema.safeParse({ preco: -5 }).success).toBe(false)
  expect(edicaoSchema.safeParse({ categoria: "foguete" }).success).toBe(false)
})
