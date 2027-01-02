import { Link } from "react-router-dom"
import { Compass } from "lucide-react"
import { useAuth } from "@/context/AuthContext"

/** Rota que não existe: antes a tela ficava em branco. */
export default function NaoEncontradaPage() {
  const { user } = useAuth()
  return (
    <div className="flex flex-col items-center gap-4 py-24 text-center">
      <Compass className="size-10 text-faint-foreground" aria-hidden />
      <div>
        <h1 className="font-semibold text-foreground">Página não encontrada</h1>
        <p className="mt-1 text-sm text-muted-foreground">O endereço pode estar errado ou a página saiu do ar.</p>
      </div>
      <div className="flex flex-wrap justify-center gap-4 text-sm">
        <Link to={user ? "/" : "/login"} className="text-purple hover:underline">
          {user ? "Voltar para a garagem" : "Entrar no AutoHub"}
        </Link>
        <Link to="/feed" className="text-muted-foreground hover:text-foreground hover:underline">Ver o feed</Link>
      </div>
    </div>
  )
}
