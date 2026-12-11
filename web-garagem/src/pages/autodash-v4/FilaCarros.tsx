import { type KeyboardEvent, type Ref } from "react"
import { CARROS, CLASSES, type Classe } from "@/game/autodash/v4/carros"
import { hex } from "@/game/autodash/v4/lobby"
import { PINTURAS, lerVisual } from "@/game/autodash/v4/visual"
import { cn } from "@/lib/utils"

const ORDEM: Classe[] = ["rua", "gt", "prototipo"]
/** Os carros na ordem da fila: Rua, GT, Protótipo (← → anda por ela inteira). */
const FILA = ORDEM.flatMap((k) => CARROS.filter((c) => c.classe === k))

/**
 * A fila de carros do lobby (11/12, lobby novo): as três classes lado a lado, cada carro um
 * cartão com a cor que ele tem na garagem. Um grupo de rádio só: Tab entra, ← → troca o carro,
 * ↑ ↓ e Enter ficam com o lobby.
 */
export function FilaCarros({ valor, aoMudar, aoNavegar, ref }: {
  valor: string
  aoMudar: (id: string) => void
  aoNavegar?: (e: KeyboardEvent<HTMLDivElement>) => void
  ref?: Ref<HTMLDivElement>
}) {
  const tecla = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault()
      const i = FILA.findIndex((c) => c.id === valor), d = e.key === "ArrowRight" ? 1 : -1
      aoMudar(FILA[(i + d + FILA.length) % FILA.length].id)
    } else aoNavegar?.(e)
  }
  return (
    <div
      ref={ref}
      role="radiogroup"
      aria-label="Carro"
      tabIndex={0}
      onKeyDown={tecla}
      className="flex flex-wrap gap-x-4 gap-y-2 rounded-2xl p-1 outline-none ring-offset-2 ring-offset-background focus:ring-2 focus:ring-red-500"
    >
      {ORDEM.map((k) => (
        <div key={k} className="flex min-w-0 flex-col gap-1">
          <span className="px-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-faint-foreground">{CLASSES[k].nome}</span>
          <div className="flex flex-wrap gap-1">
            {CARROS.filter((c) => c.classe === k).map((c) => {
              const ativo = c.id === valor, cor = PINTURAS[lerVisual(c.id).pintura] ?? PINTURAS[0]
              return (
                <button
                  key={c.id}
                  type="button"
                  role="radio"
                  aria-checked={ativo}
                  tabIndex={-1}
                  onClick={() => aoMudar(c.id)}
                  className={cn(
                    "relative overflow-hidden rounded-lg border px-2.5 pb-1.5 pt-2 font-display text-[12px] font-bold italic tracking-wide transition",
                    ativo
                      ? "border-red-500/70 bg-red-500/15 text-foreground shadow-md shadow-red-950/40"
                      : "border-border bg-surface text-muted-foreground hover:border-border-strong hover:text-foreground",
                  )}
                >
                  <span className="absolute inset-x-0 top-0 h-1" style={{ background: hex(cor.corpo) }} aria-hidden />
                  {c.nome}
                </button>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
