import { useEffect } from "react"
import { Banknote, CalendarCheck, Medal } from "lucide-react"
import type { Aviso } from "./useFeitos"

const SEGUNDOS = 4.5

/** Os cartões de conquista, um de cada vez: entra da esquerda, fica e sai sozinho. Não trava nada. */
export function Avisos({ avisos, aoSair }: { avisos: Aviso[]; aoSair: (id: number) => void }) {
  const a = avisos[0]
  const id = a?.id
  useEffect(() => {
    if (id === undefined) return
    const t = setTimeout(() => aoSair(id), SEGUNDOS * 1000)
    return () => clearTimeout(t)
  }, [id, aoSair])
  if (!a) return null
  const Icone = a.tipo === "desafio" ? CalendarCheck : a.tipo === "carreira" ? Banknote : Medal
  return (
    <div
      key={a.id} role="status"
      className="animate-aviso pointer-events-none absolute left-3 top-[46%] flex w-[min(19rem,60%)] items-center gap-3 rounded-2xl border border-amber-400/50 bg-black/80 px-3.5 py-2.5 text-white shadow-xl"
      style={{ animationDuration: `${SEGUNDOS}s` }}
    >
      <span className="animate-medalha flex size-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-b from-amber-300 to-amber-600 text-black"><Icone className="size-5" /></span>
      <span className="min-w-0">
        <span className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-amber-300">{a.tipo === "desafio" ? "Desafio" : a.tipo === "carreira" ? "Carreira" : "Conquista"}</span>
        <span className="block font-display text-[15px] font-bold leading-tight">{a.titulo}</span>
        <span className="block text-[12px] leading-snug text-white/75">{a.linha}</span>
      </span>
    </div>
  )
}
