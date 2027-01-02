import { z } from "zod"

/**
 * URL que vai virar link ou imagem na página: só http(s).
 * `z.string().url()` sozinho aceita "javascript:alert(1)" — salvo como site da loja ou link
 * de compra, virava um link que executa script no navegador de quem clicasse.
 */
export const urlHttp = () =>
  z.string().url().max(2000).refine((u) => /^https?:\/\//i.test(u), { message: "Use um endereço http(s)" })
