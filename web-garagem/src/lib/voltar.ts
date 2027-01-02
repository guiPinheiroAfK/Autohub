// Para onde o login volta (01/01): o AutoDash 3D manda `/login?voltar=/autodash/v4`. Só vale um
// caminho deste site (começa com uma barra só), nunca outro endereço. Fica na sessão para
// atravessar a ida e a volta do Google.

const CHAVE = "autohub_voltar"

export function caminhoSeguro(v: string | null | undefined): string | null {
  if (!v || !v.startsWith("/") || v.startsWith("//") || v.startsWith("/\\")) return null
  return v
}

/** Guarda o `voltar` do endereço (ou esquece o de antes). */
export function guardarVoltar(v: string | null) {
  try { const c = caminhoSeguro(v); if (c) sessionStorage.setItem(CHAVE, c); else sessionStorage.removeItem(CHAVE) } catch { /* sem armazenamento */ }
}

/** Para onde ir depois de entrar (e esquece): o guardado ou o início. */
export function tirarVoltar(): string {
  try { const c = caminhoSeguro(sessionStorage.getItem(CHAVE)); sessionStorage.removeItem(CHAVE); return c ?? "/" } catch { return "/" }
}
