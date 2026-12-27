import { Banknote, GraduationCap, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { BOTAO_FORTE, BOTAO_LEVE } from "../estilo"

interface Props { aoEscola: () => void; aoCarreira: () => void; aoFechar: () => void }

/**
 * A faixa da primeira visita (estudo 20): por onde começar, em uma frase e dois botões. Quem já
 * jogou não vê (lobby.ts, `mostrarBoasVindas`); fechou, não volta (`autodash_v4_boas_vindas`).
 */
export function BoasVindas({ aoEscola, aoCarreira, aoFechar }: Props) {
  return (
    <section aria-label="Primeira vez" className="relative rounded-xl border border-amber-400/40 bg-[#17140c]/90 p-3 pr-11 shadow-lg shadow-black/40 backdrop-blur">
      <p className="font-display text-[15px] font-bold italic leading-tight text-white">Primeira vez? Comece pela Escola ou pela Carreira.</p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button type="button" onClick={aoEscola} className={cn(BOTAO_FORTE, "flex-col items-start gap-0 rounded-lg px-3 py-1.5 text-left")}>
          <span className="flex items-center gap-1.5 text-[13px] italic"><GraduationCap className="size-4" /> Escola</span>
          <span className="text-[11px] font-normal leading-tight tracking-normal text-white/80">frear, ápice e vácuo em 6 lições</span>
        </button>
        <button type="button" onClick={aoCarreira} className={cn(BOTAO_LEVE, "flex-col items-start gap-0 text-left")}>
          <span className="flex items-center gap-1.5 font-display text-[13px] font-bold italic"><Banknote className="size-4 text-amber-400" /> Carreira</span>
          <span className="text-[11px] leading-tight text-muted-foreground">o jogo completo: copas e carros</span>
        </button>
      </div>
      <button
        type="button" onClick={aoFechar} aria-label="Fechar o aviso de primeira vez"
        className="absolute right-1 top-1 flex size-10 items-center justify-center rounded-lg text-white/60 outline-none hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-[#22e2ff]"
      >
        <X className="size-4" />
      </button>
    </section>
  )
}
