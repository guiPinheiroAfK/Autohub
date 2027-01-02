import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from "react"
import { api } from "@/lib/api/client"

interface AuthUser {
  id: string
  nome: string
  email: string
  avatarUrl?: string | null
  admin?: boolean
  emailVerificado?: boolean
  /** false em conta criada só pelo Google (ainda sem senha) */
  temSenha?: boolean
  garagem: {
    id: string
    slug: string
    nome: string
    bio?: string
    publica?: boolean
  }
}

interface AuthState {
  user: AuthUser | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  register: (nome: string, email: string, password: string) => Promise<void>
  logout: () => void
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)

  const fetchMe = useCallback(async () => {
    const data = await api.get<AuthUser>("/api/auth/me")
    setUser(data)
  }, [])

  // Restaura sessão ao montar
  useEffect(() => {
    const token = localStorage.getItem("autohub_token")
    if (!token) { setLoading(false); return }
    fetchMe()
      .catch(() => localStorage.removeItem("autohub_token"))
      .finally(() => setLoading(false))
  }, [fetchMe])

  const login = useCallback(async (email: string, password: string) => {
    const res = await api.post<{ token: string }>("/auth/login", { email, password })
    localStorage.setItem("autohub_token", res.token)
    // O login devolve só id/nome/email/garagemId; a forma completa (garagem, admin) vem do /me.
    await fetchMe()
  }, [fetchMe])

  const register = useCallback(async (nome: string, email: string, password: string) => {
    const res = await api.post<{ token: string }>("/auth/register", { nome, email, password })
    localStorage.setItem("autohub_token", res.token)
    await fetchMe()
  }, [fetchMe])

  const logout = useCallback(() => {
    localStorage.removeItem("autohub_token")
    setUser(null)
  }, [])

  // Chamado pelo AuthCallbackPage após Google OAuth
  const refreshUser = useCallback(async () => {
    await fetchMe()
  }, [fetchMe])

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error("useAuth must be inside AuthProvider")
  return ctx
}
