import type { Medalha } from "@/game/autodash/v4/medalhas"

const COR_MEDALHA: Record<Medalha, string> = { ouro: "#e0b324", prata: "#b4b9c0", bronze: "#c07a3e" }

/** A medalha como uma bolinha de cor (vazia: sem medalha). */
export function Bolinha({ medalha, className }: { medalha: Medalha | null; className?: string }) {
  return (
    <span
      aria-hidden
      className={className ?? "inline-block size-2.5 shrink-0 rounded-full border"}
      style={medalha ? { background: COR_MEDALHA[medalha], borderColor: COR_MEDALHA[medalha] } : { borderColor: "var(--faint-foreground)" }}
    />
  )
}
