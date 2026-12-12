import { type KeyboardEvent, type Ref } from "react"
import { CARROS, CLASSES, type Classe, PICAPE, nomeDaClasse } from "@/game/autodash/v4/carros"
import { hex } from "@/game/autodash/v4/lobby"
import { PINTURAS, lerVisual } from "@/game/autodash/v4/visual"
import { cn } from "@/lib/utils"

const ORDEM: Classe[] = ["rua", "gt", "prototipo"]
/** Os carros na ordem da fila: Rua, GT, Protótipo (← → anda por ela inteira); na Arrancada, a picape no fim. */
const GRUPOS = ORDEM.map((k) => ({ nome: CLASSES[k].nome, carros: CARROS.filter((c) => c.classe === k) }))
const COM_PICAPE = [...GRUPOS, { nome: nomeDaClasse(PICAPE), carros: [PICAPE] }]

/**
 * A fila de carros do lobby (11/12, lobby novo): as três classes lado a lado, cada carro um
 * cartão com a cor que ele tem na garagem. Um grupo de rádio só: Tab entra, ← → troca o carro,
 * ↑ ↓ e Enter ficam com o lobby.
 */
export function FilaCarros({ valor, comPicape, aoMudar, aoNavegar, ref }: {
  comPicape?: boolean
  valor: string
  aoMudar: (id: string) => void
  aoNavegar?: (e: KeyboardEvent<HTMLDivElement>) => void
  ref?: Ref<HTMLDivElement>
}) {
  const grupos = comPicape ? COM_PICAPE : GRUPOS, fila = grupos.flatMap((g) => g.carros)
  const tecla = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault()
      const i = fila.findIndex((c) => c.id === valor), d = e.key === "ArrowRight" ? 1 : -1
      aoMudar(fila[(i + d + fila.length) % fila.length].id)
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
      {grupos.map((g) => (
        <div key={g.nome} className="flex min-w-0 flex-col gap-1">
          <span className="px-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-faint-foreground">{g.nome}</span>
          <div className="flex flex-wrap gap-1">
            {g.carros.map((c) => {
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
