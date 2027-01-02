import { type ReactNode, useEffect, useRef } from "react"
import { ArrowLeft, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { PAINEL_NEON } from "./estilo"

interface Props {
  titulo: ReactNode
  aoFechar: () => void
  children: ReactNode
  className?: string
  /** Esc fecha (padrão). Na pausa quem escuta o Esc é o jogo, então ela desliga isto. */
  escFecha?: boolean
  fechar?: boolean
  /** O vidro grafite do lobby no lugar da superfície do tema (Configurações). */
  vidro?: boolean
  /** O botão do alto vira "Voltar" (uma tela dentro da pausa). */
  voltar?: boolean
}

/**
 * Janela modal com `<dialog>` nativo: o foco entra nela e não sai (XAG 113), e o resto da
 * página fica inerte enquanto ela está aberta.
 */
export function Janela({ titulo, aoFechar, children, className, escFecha = true, fechar = true, vidro, voltar }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (d && !d.open) d.showModal()
    return () => d?.close()
  }, [])
  // o <dialog> foca o primeiro botão (o Fechar); quem tem um principal marca com data-foco (e de
  // novo quando o conteúdo muda, junto com o título)
  useEffect(() => { ref.current?.querySelector<HTMLElement>("[data-foco]")?.focus() }, [titulo])
  return (
    <dialog
      ref={ref}
      onCancel={(e) => { e.preventDefault(); if (escFecha) aoFechar() }}
      className={cn(
        "m-auto max-h-[92dvh] overflow-auto rounded-2xl border p-5 text-foreground shadow-2xl backdrop:bg-black/60",
        vidro ? cn("sempre-escuro", PAINEL_NEON) : "border-border-strong bg-surface",
        className,
      )}
    >
      <div className="mb-3 flex items-center justify-between gap-4">
        <h2 className="font-display text-lg font-bold">{titulo}</h2>
        {fechar && (
          <button type="button" onClick={aoFechar} className="flex items-center gap-1.5 rounded-lg px-2 py-1 text-[12px] text-muted-foreground outline-none hover:bg-surface-2 hover:text-foreground focus-visible:ring-2 focus-visible:ring-red-500">
            {voltar ? <><ArrowLeft className="size-4" /> Voltar</> : <>Fechar <kbd className="font-mono">Esc</kbd> <X className="size-4" /></>}
          </button>
        )}
      </div>
      {children}
    </dialog>
  )
}
