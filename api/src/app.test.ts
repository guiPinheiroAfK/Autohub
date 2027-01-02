// Respostas padrão da api (sem tocar no banco).
import { expect, test } from "bun:test"
import { app } from "./app.ts"

test("rota inexistente responde 404 em JSON", async () => {
  const r = await app.request("/nao-existe")
  expect(r.status).toBe(404)
  expect(await r.json()).toEqual({ error: "Rota não encontrada" })
})

test("rota protegida sem token responde 401", async () => {
  const r = await app.request("/api/veiculos")
  expect(r.status).toBe(401)
})
