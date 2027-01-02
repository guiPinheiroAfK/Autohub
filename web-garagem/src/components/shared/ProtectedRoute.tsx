import { Navigate, Outlet, useLocation } from "react-router-dom"
import { useAuth } from "@/context/AuthContext"

export function ProtectedRoute() {
  const { user, loading } = useAuth()
  const { pathname, search } = useLocation()

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background" role="status">
        <span className="text-sm text-muted-foreground">Carregando...</span>
      </div>
    )
  }

  if (user) return <Outlet />
  // Sem sessão: vai para o login e, depois de entrar, volta para onde estava.
  const destino = pathname + search
  const login = destino === "/" ? "/login" : `/login?voltar=${encodeURIComponent(destino)}`
  return <Navigate to={login} replace />
}
