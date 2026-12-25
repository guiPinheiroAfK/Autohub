import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

/** Uma caixa do hub, com título pequeno em cima. */
export function Caixa({ titulo, extra, children, className }: { titulo?: ReactNode; extra?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("flex flex-col gap-2 rounded-xl border border-border bg-surface-2/60 p-3", className)}>
      {(titulo || extra) && (
        <div className="flex items-center justify-between gap-2">
          {titulo && <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-faint-foreground">{titulo}</h3>}
          {extra}
        </div>
      )}
      {children}
    </section>
  )
}

/** Barra de progresso (o XP, as metas do patrocinador). */
export function Barra({ fracao, className, rotulo }: { fracao: number; className?: string; rotulo: string }) {
  return (
    <div role="progressbar" aria-label={rotulo} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(fracao * 100)} className={cn("h-2 overflow-hidden rounded-full bg-surface ring-1 ring-inset ring-border", className)}>
      <div className="h-full rounded-full bg-gradient-to-r from-amber-500 to-red-500 transition-[width]" style={{ width: `${Math.max(0, Math.min(1, fracao)) * 100}%` }} />
    </div>
  )
}
