import { Link } from "react-router-dom"
import { KeyRound, Radio, Swords } from "lucide-react"

const ITEM = "flex min-h-9 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-white/5 px-2 text-[12px] font-semibold text-white/85 outline-none ring-1 ring-inset ring-white/10 hover:bg-red-600 hover:text-white focus-visible:ring-2 focus-visible:ring-red-500"

/** Correr com os amigos: a sala ao vivo (criar ou entrar com a chave) e o desafio de fantasma. */
export function Amigos({ conta }: { conta?: string | null }) {
  return (
    <section aria-label="Com amigos" className="rounded-xl border border-white/10 bg-[#121317]/80 p-2.5 backdrop-blur">
      <h2 className="mb-2 px-0.5 font-display text-[14px] font-bold leading-tight">Com amigos</h2>
      <div className="flex flex-wrap gap-1.5">
        <Link to="/autodash/v4/sala" className={ITEM}><Radio className="size-3.5" /> Criar sala</Link>
        <Link to="/autodash/v4/sala?entrar" className={ITEM}><KeyRound className="size-3.5" /> Entrar</Link>
        <Link to="/autodash/v4/amigos" className={ITEM}><Swords className="size-3.5" /> Desafiar</Link>
      </div>
      {conta && <p className="mt-1.5 px-0.5 text-[11px] text-white/55">{conta}</p>}
    </section>
  )
}
