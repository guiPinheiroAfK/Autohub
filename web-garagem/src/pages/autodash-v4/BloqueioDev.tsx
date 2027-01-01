// O portão do modo desenvolvedor (Configurações → Desenvolvedor; dono, 01/01): as páginas de
// estudo só abrem com ele ligado, e as do online só com ele desligado.
import type { ReactNode } from "react"
import { Link } from "react-router-dom"
import { ArrowLeft } from "lucide-react"
import { modoDev } from "@/game/autodash/v4/opcoes"

/** `precisa`: "ligado" (ferramenta de teste) ou "desligado" (online). Fora disso, um aviso e a volta ao jogo. */
export function PortaoDev({ precisa, children }: { precisa: "ligado" | "desligado"; children: ReactNode }) {
  const dev = modoDev()
  if (precisa === "ligado" ? dev : !dev) return <>{children}</>
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-[#090a0d] px-6 text-center text-white">
      <p className="max-w-md text-[15px] text-white/80">
        {precisa === "ligado"
          ? "Esta página é uma ferramenta de teste: ligue o modo desenvolvedor em Configurações → Desenvolvedor."
          : "O online está bloqueado no modo desenvolvedor. Desligue em Configurações → Desenvolvedor para correr com os amigos."}
      </p>
      <Link to="/autodash/v4" className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-sm font-semibold hover:bg-white/10"><ArrowLeft className="size-4" /> Voltar ao jogo</Link>
    </div>
  )
}
