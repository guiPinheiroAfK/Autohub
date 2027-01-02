import { describe, expect, test } from "bun:test"
import { trocaSenhaSchema } from "./conta.ts"

describe("trocaSenhaSchema", () => {
  test("nova senha precisa de 8 caracteres", () => {
    expect(trocaSenhaSchema.safeParse({ senha_atual: "x", nova_senha: "curta" }).success).toBe(false)
    expect(trocaSenhaSchema.safeParse({ senha_atual: "x", nova_senha: "comprida1" }).success).toBe(true)
  })

  test("senha atual é opcional (conta só-Google)", () => {
    expect(trocaSenhaSchema.safeParse({ nova_senha: "comprida1" }).success).toBe(true)
  })
})
