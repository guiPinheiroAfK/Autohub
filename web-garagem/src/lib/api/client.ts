// Sempre usa caminhos relativos — o proxy do Vite (vite.config.ts) encaminha
// /api e /auth para o servidor correto (localhost:8000 local, api:8000 no Docker).
const BASE = ""

function getToken(): string | null {
  return localStorage.getItem("autohub_token")
}

async function request<T>(
    path: string,
    options: RequestInit = {}
): Promise<T> {
  const token = getToken()
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  }
  if (token) headers["Authorization"] = `Bearer ${token}`

  const res = await fetch(`${BASE}${path}`, { ...options, headers })

  const data = await res.json().catch(() => ({}))

  // 401 com token = sessão expirada: limpa e manda para o login (voltando para cá depois).
  // Sem token (ex.: o próprio /auth/login com senha errada) é só um erro comum: antes a
  // página recarregava e a mensagem "Credenciais inválidas" nunca aparecia.
  if (res.status === 401 && token) {
    localStorage.removeItem("autohub_token")
    const aqui = window.location.pathname + window.location.search
    if (window.location.pathname !== "/login") {
      window.location.href = aqui === "/" ? "/login" : `/login?voltar=${encodeURIComponent(aqui)}`
    }
    throw new Error(data?.error ?? "Sessão expirada. Entre de novo.")
  }

  if (!res.ok) {
    throw new Error(data?.error ?? `Erro ${res.status}`)
  }

  return data as T
}

export const api = {
  get: <T>(path: string) => request<T>(path, { method: "GET" }),
  post: <T>(path: string, body: unknown) =>
      request<T>(path, { method: "POST", body: JSON.stringify(body) }),
  patch: <T>(path: string, body: unknown) =>
      request<T>(path, { method: "PATCH", body: JSON.stringify(body) }),
  delete: <T>(path: string) => request<T>(path, { method: "DELETE" }),
}
