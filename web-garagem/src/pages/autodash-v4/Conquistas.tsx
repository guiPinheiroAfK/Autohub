import { useState } from "react"
import { Medal } from "lucide-react"
import { CONQUISTAS, type Grupo, andou, lerProgresso } from "@/game/autodash/v4/conquistas"
import { cn } from "@/lib/utils"
import { Janela } from "./Janela"

const GRUPOS = [...new Set(CONQUISTAS.map((c) => c.grupo))] as Grupo[]
const numero = (n: number) => Math.floor(n).toLocaleString("pt-BR")

/** As conquistas deste navegador, por assunto, com o quanto falta das que andam aos poucos. */
export function Conquistas({ aoFechar }: { aoFechar: () => void }) {
  const [p] = useState(lerProgresso)
  const ganhas = CONQUISTAS.filter((c) => p.ganhas[c.id]).length
  return (
    <Janela titulo={`Conquistas · ${ganhas} de ${CONQUISTAS.length}`} aoFechar={aoFechar} className="w-[min(52rem,94vw)]">
      <div className="flex flex-col gap-4">
        {GRUPOS.map((g) => (
          <section key={g}>
            <h3 className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-faint-foreground">{g}</h3>
            <ul className="grid gap-2 sm:grid-cols-2">
              {CONQUISTAS.filter((c) => c.grupo === g).map((c) => {
                const quando = p.ganhas[c.id], n = andou(p, c)
                return (
                  <li key={c.id} className={cn("flex items-center gap-3 rounded-xl border px-3 py-2", quando ? "border-amber-500/50 bg-amber-400/10" : "border-border bg-surface")}>
                    <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-full", quando ? "bg-gradient-to-b from-amber-300 to-amber-600 text-black" : "bg-surface-2 text-faint-foreground")}><Medal className="size-4.5" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-display text-[14px] font-bold leading-tight">{c.nome}</span>
                      <span className="block text-[12px] leading-snug text-muted-foreground">{c.como}</span>
                      {!quando && c.alvo > 1 && (
                        <span className="mt-1 flex items-center gap-2 text-[11px] tabular-nums text-muted-foreground">
                          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2"><span className="block h-full rounded-full bg-amber-500" style={{ width: `${(100 * n) / c.alvo}%` }} /></span>
                          {numero(n)} / {numero(c.alvo)}
                        </span>
                      )}
                      {quando && <span className="block text-[11px] text-amber-600 dark:text-amber-400">{new Date(quando).toLocaleDateString("pt-BR")}</span>}
                    </span>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </div>
    </Janela>
  )
}
