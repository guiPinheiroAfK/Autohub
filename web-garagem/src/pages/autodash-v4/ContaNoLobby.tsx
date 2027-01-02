// A conta do AutoHub no jogo (01/01): o lobby mostra quem entrou (foto e nome) e se o progresso
// está salvo na conta; sem conta, o botão Entrar leva ao login e volta para cá. O jogo funciona
// igual sem conta: tudo fica no aparelho e sobe quando entrar (progresso-conta.ts).

import { useEffect } from "react"
import { Link } from "react-router-dom"
import { LogIn } from "lucide-react"
import { useAuth } from "@/context/AuthContext"
import { gravarNome, lerNome } from "@/game/autodash/v4/online/fantasma-amigo"
import { cn } from "@/lib/utils"

/** O nome de piloto que vem da conta: o primeiro nome, até 12 letras (o limite do online). */
export const nomeDaConta = (nome: string | undefined) => (nome ?? "").trim().split(/\s+/)[0].slice(0, 12)

/** Para o login voltar para onde estava (LoginPage lê `voltar`). */
export const entrarDe = (caminho: string) => `/login?voltar=${encodeURIComponent(caminho)}`

/**
 * A conta de quem joga. Sem nome de piloto ainda, o da conta vira o nome (o jogador troca quando
 * quiser, no online e no desafio).
 */
export function useContaDoJogo() {
  const { user, loading } = useAuth()
  useEffect(() => {
    if (user && !lerNome()) { const n = nomeDaConta(user.nome); if (n) gravarNome(n) }
  }, [user])
  return { user, loading }
}

export type EstadoSalvo = "conta" | "aparelho" | "erro" | null

/** No cabeçalho do lobby: a foto e o nome da conta, ou o Entrar. */
export function ContaNoLobby({ salvo, className }: { salvo: EstadoSalvo; className?: string }) {
  const { user, loading } = useContaDoJogo()
  if (loading) return <span className={cn("min-h-10 min-w-10", className)} aria-hidden />
  const base = "flex min-h-10 min-w-10 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-2 text-[13px] font-medium text-white/80 outline-none hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-[#22e2ff]"
  if (!user) {
    return (
      <Link to={entrarDe("/autodash/v4")} title="Entrar com a conta do AutoHub para salvar o progresso nela" className={cn(base, "flex-col gap-0.5 px-1.5 lg:flex-row lg:gap-1.5 lg:px-2.5", className)}>
        <LogIn className="size-4" />
        <span aria-hidden className="text-[9px] leading-none text-white/60 lg:hidden">Entrar</span>
        <span className="sr-only lg:not-sr-only">Entrar</span>
      </Link>
    )
  }
  const primeiro = nomeDaConta(user.nome) || "Você"
  const texto = salvo === "conta" ? "Salvo na conta" : salvo === "erro" ? "Só neste aparelho" : "Salvando…"
  const dica = salvo === "conta" ? "O progresso está salvo na sua conta do AutoHub." : salvo === "erro" ? "Não deu para falar com a conta agora; o progresso fica neste aparelho e sobe na próxima vez." : "Juntando o progresso deste aparelho com o da conta."
  return (
    <div title={`${user.nome}. ${dica}`} className={cn(base, "cursor-default hover:bg-transparent", className)}>
      {user.avatarUrl
        ? <img src={user.avatarUrl} alt="" className="size-7 shrink-0 rounded-full object-cover ring-1 ring-white/25" referrerPolicy="no-referrer" />
        : <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-[#ff5cc8]/25 text-[12px] font-bold uppercase text-white ring-1 ring-white/25">{primeiro[0]}</span>}
      <span className="hidden flex-col items-start leading-tight sm:flex">
        <span className="max-w-[8rem] truncate text-white">{primeiro}</span>
        <span className={cn("text-[10px]", salvo === "erro" ? "text-amber-300/80" : "text-white/50")}>{texto}</span>
      </span>
      <span className="sr-only">{`Conta: ${user.nome}. ${texto}.`}</span>
    </div>
  )
}
