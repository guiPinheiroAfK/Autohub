import { type KeyboardEvent, useEffect, useMemo, useRef, useState } from "react"
import { ChevronRight, FastForward } from "lucide-react"
import { type Cena as CenaDef, PERSONAGENS, type Personagem, type Quem } from "@/game/autodash/v4/carreira-historia"
import { PELES, lerPiloto } from "@/game/autodash/v4/traje"
import { PINTURAS } from "@/game/autodash/v4/visual"
import { cn } from "@/lib/utils"
import { BOTAO_LEVE } from "../estilo"
import { TOQUE } from "./hub"
import { Retrato } from "./Retrato"

/** O "Você" com as cores do traje do jogador (traje.ts; o macacão de fábrica, sem carro aqui, é o vermelho). */
function personagem(quem: Quem): Personagem {
  const p = PERSONAGENS[quem]
  if (quem !== "voce") return p
  const t = lerPiloto(), pintura = PINTURAS[t.macacao] ?? PINTURAS[0]
  return { ...p, roupa: pintura.corpo, faixa: pintura.detalhe, pele: PELES[t.pele]?.cor ?? p.pele }
}

/**
 * Uma cena da história entre as corridas (estudo 22): os retratos de quem está na conversa, o
 * balão de quem fala (o outro apaga) e uma fala por vez. Enter, espaço, clique ou A seguem; Esc ou
 * "Pular" fecham a cena inteira. Shibuya tem fundo de neon.
 */
export function Cena({ cena, aoFim }: { cena: CenaDef; aoFim: () => void }) {
  const [k, setK] = useState(0)
  const ref = useRef<HTMLDivElement>(null)
  const elenco = useMemo(() => [...new Set(cena.falas.map((f) => f.quem))].map(personagem), [cena])
  useEffect(() => { setK(0); ref.current?.focus() }, [cena])
  const fala = cena.falas[Math.min(k, cena.falas.length - 1)]
  const quem = personagem(fala.quem)
  const ultima = k >= cena.falas.length - 1
  const seguir = () => (ultima ? aoFim() : setK(k + 1))
  const tecla = (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); seguir() }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); aoFim() }
  }
  // quem fala fica à esquerda quando é o jogador ou um aliado; o Rocha fala da direita
  const daDireita = fala.quem === "rocha" || (fala.quem === "dani" && cena.id.startsWith("c5"))
  return (
    <div ref={ref} tabIndex={-1} role="dialog" aria-modal="false" aria-label={`Cena: ${cena.titulo}`} onKeyDown={tecla}
      className={cn(
        "relative flex min-h-[22rem] flex-col justify-between gap-4 overflow-hidden rounded-2xl border p-4 outline-none sm:p-5",
        cena.neon ? "border-fuchsia-500/40 bg-[radial-gradient(ellipse_at_top,_rgba(217,70,239,0.28),_transparent_60%),radial-gradient(ellipse_at_bottom_right,_rgba(34,211,238,0.22),_transparent_55%),linear-gradient(180deg,#0b0820,#05060c)]"
          : "border-border-strong bg-[radial-gradient(ellipse_at_top,_rgba(245,158,11,0.16),_transparent_60%),linear-gradient(180deg,#141821,#090b10)]",
      )}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-[11px] uppercase tracking-[0.14em] text-white/55">{cena.lugar}</div>
          <div className="font-display text-xl font-black tracking-wide text-white">{cena.titulo}</div>
        </div>
        <button type="button" onClick={aoFim} className={cn(BOTAO_LEVE, TOQUE, "shrink-0")}><FastForward className="size-4" />Pular</button>
      </div>

      {/* o elenco: quem fala acende, quem escuta apaga */}
      <div className="flex flex-wrap items-end justify-center gap-3">
        {elenco.map((p) => <Retrato key={p.id} p={p} tamanho={p.id === fala.quem ? 116 : 76} apagado={p.id !== fala.quem} />)}
      </div>

      <button type="button" data-foco onClick={seguir} aria-live="polite"
        className={cn("group relative flex w-full flex-col gap-1 rounded-2xl border border-white/15 bg-black/55 px-4 py-3 text-left text-white shadow-xl outline-none backdrop-blur focus-visible:ring-2 focus-visible:ring-amber-400", TOQUE)}>
        {/* a ponta do balão apontando para quem fala */}
        <span aria-hidden className={cn("absolute -top-2 size-4 rotate-45 border-l border-t border-white/15 bg-black/55", daDireita ? "right-10" : "left-10")} />
        <span className="flex items-baseline justify-between gap-2">
          <b className="font-display text-[15px]" style={{ color: fala.quem === "voce" ? "#fbbf24" : undefined }}>{quem.nome}</b>
          <span className="text-[11px] text-white/45">{quem.papel}</span>
        </span>
        <span key={k} className="text-[16px] leading-snug">{fala.texto}</span>
        <span className="mt-1 flex items-center justify-between text-[11px] text-white/45">
          <span className="tabular-nums">{k + 1} / {cena.falas.length}</span>
          <span className={cn("inline-flex items-center gap-1", ultima && "text-amber-300")}>{ultima ? "Continuar" : "Enter"}<ChevronRight className="size-3.5" /></span>
        </span>
      </button>
    </div>
  )
}
