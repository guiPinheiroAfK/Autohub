import { MODOS_LOBBY, type ModoLobby } from "@/game/autodash/v4/lobby"
import { cn } from "@/lib/utils"
import { vizinho } from "./linhas"
import { MODO } from "./modos"

/** Os modos no alto do lobby: primeiro o que vai fazer (dono, 08/12), depois só as opções dele. */
export function BarraModos({ valor, aoMudar }: { valor: ModoLobby; aoMudar: (m: ModoLobby) => void }) {
  return (
    <div
      role="radiogroup" aria-label="Modo" tabIndex={0} data-linha
      onKeyDown={(ev) => { const m = vizinho(ev, MODOS_LOBBY, valor); if (m) aoMudar(m) }}
      className="grid grid-cols-3 gap-px overflow-hidden rounded-xl bg-white/10 ring-1 ring-white/10 outline-none focus-visible:ring-2 focus-visible:ring-red-500 sm:grid-cols-6"
    >
      {MODOS_LOBBY.map((m) => {
        const M = MODO[m], ativo = m === valor
        return (
          <button
            key={m} type="button" role="radio" aria-checked={ativo} aria-label={M.nome} tabIndex={-1}
            onClick={() => aoMudar(m)}
            className={cn(
              "flex min-h-12 flex-col justify-center gap-0.5 px-2.5 py-2 text-left sm:px-4",
              ativo ? "bg-gradient-to-br from-red-600 to-red-800 text-white" : "bg-[#121317]/95 text-white/70 hover:bg-[#1d1f25] hover:text-white",
            )}
          >
            <span className="flex items-center gap-1.5 whitespace-nowrap font-display text-[12px] font-bold uppercase italic tracking-wide sm:gap-2 lg:text-[15px]">
              <M.Icone className={cn("size-4 shrink-0", !ativo && "text-red-400")} />{M.curto}
            </span>
            <span className={cn("hidden text-[11px] leading-tight xl:block", ativo ? "text-white/80" : "text-white/50")}>{M.resumo}</span>
          </button>
        )
      })}
    </div>
  )
}
