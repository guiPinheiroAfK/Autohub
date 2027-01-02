import { type KeyboardEvent, type ReactNode, type Ref, useContext } from "react"
import { cn } from "@/lib/utils"
import { ESCOLHIDA_NEON, SeletorNeon } from "./estilo"

export interface Opcao<T> { valor: T; rotulo: ReactNode; titulo?: string; desligada?: boolean }

interface Props<T> {
  nome: string
  opcoes: Opcao<T>[]
  valor: T
  aoMudar: (v: T) => void
  /** ↑ e ↓: a página move o foco entre as linhas. */
  /** Teclas que o seletor não usa (setas para cima/baixo, Enter): o lobby navega entre linhas. */
  aoNavegar?: (e: KeyboardEvent<HTMLDivElement>) => void
  dica?: ReactNode
  desligado?: ReactNode
  className?: string
  classeOpcao?: string
  ref?: Ref<HTMLDivElement>
  /** Sem o nome ao lado (quem chama já escreveu); o `nome` segue como rótulo acessível. */
  semRotulo?: boolean
}

/**
 * Uma linha do lobby: um grupo de rádio que ganha o foco inteiro (Tab entra e sai de uma
 * vez), ←→ troca a opção e o clique escolhe. O foco fica bem visível (XAG 113).
 */
/** Opção pequena (os seletores em fila do lobby e da sala). */
export const OPCAO_COMPACTA = "px-2.5 py-1 text-[12px]"

/** As opções numa trilha só, como um controle segmentado; a escolhida acende em vermelho (no lobby, a borda fina em ciano). */

export function Seletor<T>({ nome, opcoes, valor, aoMudar, aoNavegar, dica, desligado, className, classeOpcao, ref, semRotulo }: Props<T>) {
  const validas = opcoes.filter((o) => !o.desligada)
  const neon = useContext(SeletorNeon)
  const tecla = (e: KeyboardEvent<HTMLDivElement>) => {
    if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && !desligado && validas.length) {
      e.preventDefault()
      const i = validas.findIndex((o) => o.valor === valor)
      const d = e.key === "ArrowRight" ? 1 : -1
      aoMudar(validas[(i + d + validas.length) % validas.length].valor)
      return
    }
    aoNavegar?.(e)
  }
  return (
    <div className={cn("grid grid-cols-1 items-center gap-1", !semRotulo && "sm:grid-cols-[6.5rem_1fr] sm:gap-3", className)}>
      {!semRotulo && <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-faint-foreground">{nome}</span>}
      <div
        ref={ref}
        role="radiogroup"
        aria-label={nome}
        aria-disabled={desligado ? true : undefined}
        tabIndex={0}
        data-linha
        onKeyDown={tecla}
        className={cn("group min-w-0 rounded-xl p-1 outline-none ring-offset-2 ring-offset-background focus:ring-2", neon ? "focus:ring-[#22e2ff]" : "focus:ring-red-500")}
      >
        {desligado ? (
          <p className="px-2 py-1.5 text-[13px] text-muted-foreground">{desligado}</p>
        ) : (
          <div className={cn("inline-flex max-w-full flex-wrap gap-1 rounded-xl p-1 ring-1 ring-inset", neon ? "bg-[#0c0d10]/80 ring-white/10" : "bg-surface-2 ring-border")}>
            {opcoes.map((o, i) => {
              const ativa = o.valor === valor
              return (
                <button
                  key={i}
                  type="button"
                  role="radio"
                  aria-checked={ativa}
                  tabIndex={-1}
                  title={o.titulo}
                  disabled={o.desligada}
                  onClick={() => aoMudar(o.valor)}
                  className={cn(
                    // no dedo, ao menos 44 px (levantamento de 18/12: as compactas tinham 27 px no celular)
                    "rounded-lg px-3 py-1.5 text-[13px] font-medium transition disabled:opacity-40 pointer-coarse:min-h-11 pointer-coarse:min-w-11",
                    ativa
                      ? neon
                        ? ESCOLHIDA_NEON
                        : "bg-gradient-to-b from-red-500 to-red-700 text-white shadow-md shadow-red-950/40 ring-1 ring-inset ring-white/15"
                      : "text-muted-foreground hover:bg-surface hover:text-foreground",
                    classeOpcao,
                  )}
                >
                  {o.rotulo}
                </button>
              )
            })}
          </div>
        )}
        {dica && <p className="mt-1 px-1 text-[12px] leading-snug text-muted-foreground">{dica}</p>}
      </div>
    </div>
  )
}
