import { GRUPOS_MODOS, MODOS_LOBBY, type ModoLobby } from "@/game/autodash/v4/lobby"
import { cn } from "@/lib/utils"
import { vizinho } from "./linhas"
import { MODO, ROTULO_BLOCO } from "./modos"

/**
 * Os modos: primeiro o que vai fazer (dono, 08/12), depois só as opções dele. Em dois grupos
 * (estudo 20): "Corrida rápida" com os cinco que correm e "Aprender" com as duas aulas; sete numa
 * grade de seis deixava a Escola sozinha numa linha. No celular a corrida rápida é 3 + 2, cada
 * linha cheia; no PC os sete cabem numa fileira. Uma linha só para o teclado: ← → anda nos sete.
 */
export function BarraModos({ valor, aoMudar }: { valor: ModoLobby; aoMudar: (m: ModoLobby) => void }) {
  return (
    <div
      role="radiogroup" aria-label="Modo" tabIndex={0} data-linha
      onKeyDown={(ev) => { const m = vizinho(ev, MODOS_LOBBY, valor); if (m) aoMudar(m) }}
      className="flex flex-col gap-2 rounded-xl outline-none ring-offset-4 ring-offset-[#0b0718] focus-visible:ring-2 focus-visible:ring-[#22e2ff] lg:flex-row lg:gap-3"
    >
      {GRUPOS_MODOS.map((g, k) => (
        <div key={g.nome} role="group" aria-label={g.nome} className={cn("min-w-0", k === 0 ? "lg:flex-[5]" : "lg:flex-[2]")}>
          <span aria-hidden className={cn(ROTULO_BLOCO, "mb-1 block")}>{g.nome}</span>
          <div className={cn("grid gap-px overflow-hidden rounded-xl bg-[#22e2ff]/15 ring-1 ring-[#22e2ff]/20 backdrop-blur-md", k === 0 ? "grid-cols-6 sm:grid-cols-5" : "grid-cols-2")}>
            {g.modos.map((m, i) => {
              const M = MODO[m], ativo = m === valor
              return (
                <button
                  key={m} type="button" role="radio" aria-checked={ativo} aria-label={`${M.nome}: ${M.resumo}`} tabIndex={-1}
                  onClick={() => aoMudar(m)}
                  className={cn(
                    "flex min-h-14 min-w-0 flex-col justify-center gap-0.5 px-2.5 py-2 text-left lg:px-2 xl:px-3",
                    // celular: 3 na primeira linha e 2 na segunda, as duas cheias
                    k === 0 && (i < 3 ? "col-span-2 sm:col-span-1" : "col-span-3 sm:col-span-1"),
                    ativo ? "bg-gradient-to-br from-[#a3156a] to-[#4a1590] text-white shadow-[inset_0_-2px_0_#ff3fbf,0_0_18px_rgba(255,63,191,0.35)]" : "bg-[#0d0a18]/90 text-white/70 hover:bg-[#1a1228] hover:text-white",
                  )}
                >
                  <span className="flex items-center gap-1.5 whitespace-nowrap font-display text-[12px] font-bold uppercase italic tracking-wide sm:text-[13px] lg:text-[12px] xl:text-[14px] 2xl:text-[15px]">
                    {/* no PC estreito (sete numa fileira) o ícone sai para o nome caber */}
                    <M.Icone className={cn("size-4 shrink-0 lg:max-[1180px]:hidden", !ativo && "text-[#ff7ad6]")} />{M.curto}
                  </span>
                  <span className={cn("text-[10.5px] leading-tight sm:text-[11px]", ativo ? "text-white/85" : "text-white/50")}>{M.resumo}</span>
                </button>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
