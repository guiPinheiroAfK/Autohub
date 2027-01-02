import { expect, test } from "bun:test"
import { urlHttp } from "./validacao.ts"

test("urlHttp aceita http(s) e recusa javascript:, data: e texto solto", () => {
  expect(urlHttp().safeParse("https://loja.com.br").success).toBe(true)
  expect(urlHttp().safeParse("http://loja.com.br/x?y=1").success).toBe(true)
  expect(urlHttp().safeParse("javascript:alert(1)").success).toBe(false)
  expect(urlHttp().safeParse("JAVASCRIPT:alert(1)").success).toBe(false)
  expect(urlHttp().safeParse("data:text/html,<script>1</script>").success).toBe(false)
  expect(urlHttp().safeParse("loja.com").success).toBe(false)
})
