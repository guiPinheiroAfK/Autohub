import { BookOpen, Check, Flag, Lock, Star } from "lucide-react"
import { type Carreira, reais } from "@/game/autodash/v4/carreira"
import { CAPITULOS, FIM_DA_HISTORIA, capituloDe, cenaPorId, historiaDe, mapaDaHistoria, textoDoObjetivo } from "@/game/autodash/v4/carreira-historia"
import { type EventoCarreira, eventosDaTemporada, nivelDe } from "@/game/autodash/v4/carreira-temporada"
import { JEITOS_DOS_RIVAIS } from "@/game/autodash/v4/prova"
import { cn } from "@/lib/utils"
import { BOTAO_LEVE } from "../estilo"
import { CartaoEvento } from "./Calendario"
import { Caixa } from "./comum"
import { TOQUE } from "./hub"

/**
 * O mapa dos capítulos (estudo 22): uma linha com os sete, o feito marcado, o de agora aceso e a
 * estrela de quem cumpriu o objetivo. Compacto no Início; na aba História, com a sinopse de cada um.
 */
export function MapaDaHistoria({ c, completo = false }: { c: Carreira; completo?: boolean }) {
  const mapa = mapaDaHistoria(c)
  return (
    <ol aria-label="Capítulos da história" className={cn("flex gap-1.5", completo ? "flex-col" : "items-center overflow-x-auto pb-1 [scrollbar-width:thin]")}>
      {mapa.map(({ cap, estado, objetivo }, i) => (
        <li key={cap.n} aria-current={estado === "agora" ? "step" : undefined}
          className={cn("flex items-center gap-1.5", !completo && "shrink-0", completo && "rounded-lg border px-2.5 py-2",
            completo && (estado === "agora" ? "border-amber-500/60 bg-amber-500/10" : estado === "feito" ? "border-green/30 bg-green/5" : "border-border opacity-70"))}>
          <span className={cn("grid size-7 shrink-0 place-items-center rounded-full border text-[12px] font-bold",
            estado === "feito" ? "border-green/50 bg-green/15 text-green" : estado === "agora" ? "border-amber-400 bg-amber-500/20 text-amber-300 ring-2 ring-amber-500/30" : "border-border text-faint-foreground")}>
            {estado === "feito" ? <Check className="size-4" /> : estado === "depois" ? <Lock className="size-3" /> : cap.n}
          </span>
          <span className={cn("min-w-0", completo ? "flex flex-1 flex-col" : "text-[12px]", estado === "agora" ? "font-semibold text-foreground" : "text-muted-foreground")}>
            <span className="flex items-center gap-1">
              {completo && <span className="text-faint-foreground">Cap. {cap.n} ·</span>}{cap.titulo}
              {objetivo && <Star className="size-3.5 fill-amber-400 text-amber-400" role="img" aria-label="objetivo cumprido" />}
            </span>
            {completo && <span className="text-[12px] font-normal text-muted-foreground">{estado === "depois" ? `Abre no nível ${cap.nivelMin}` : cap.sinopse}</span>}
            {completo && estado !== "depois" && <span className="text-[11px] font-normal text-faint-foreground">Objetivo: {textoDoObjetivo(cap.objetivo)} · {reais(cap.recompensa)}{objetivo === false ? " · não cumprido" : ""}</span>}
          </span>
          {!completo && i < mapa.length - 1 && <span aria-hidden className={cn("h-px w-4 shrink-0", estado === "feito" ? "bg-green/50" : "bg-border")} />}
        </li>
      ))}
    </ol>
  )
}

interface Props {
  c: Carreira
  aoCorrer: (ev: EventoCarreira) => void
  copaEm: string | null
  ocupada: boolean
  /** Rever uma cena já vista (a aba História). */
  aoRever?: (id: string) => void
  completo?: boolean
}

/** O capítulo de agora: título, o que acontece, o objetivo, a prova-chave e o jeito dos rivais. */
export function CapituloAtual({ c, aoCorrer, copaEm, ocupada, aoRever, completo = false }: Props) {
  const h = historiaDe(c), cap = capituloDe(h.capitulo)
  const ev = eventosDaTemporada(c).find((e) => e.historia === h.capitulo) ?? null
  const jeito = cap ? JEITOS_DOS_RIVAIS.find((j) => j.id === cap.rivais) : null
  const vistas = h.vistas.map((id) => cenaPorId(id)).filter((x) => x !== null)
  return (
    <Caixa titulo={<span className="inline-flex items-center gap-1.5"><BookOpen className="size-3.5" />História</span>} className="border-amber-500/30">
      <MapaDaHistoria c={c} completo={completo} />
      {cap ? (
        <div className="flex flex-col gap-2">
          <div>
            <div className="text-[11px] uppercase tracking-[0.12em] text-amber-400">Capítulo {cap.n} de {CAPITULOS.length}</div>
            <div className="font-display text-xl font-black leading-tight">{cap.titulo}</div>
            <p className="text-[13px] text-muted-foreground">{cap.sinopse}</p>
          </div>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px]">
            <span className="inline-flex items-center gap-1 font-semibold text-amber-300"><Flag className="size-3.5" />Objetivo: {textoDoObjetivo(cap.objetivo)}</span>
            <span className="tabular-nums text-green">+ {reais(cap.recompensa)}</span>
            {jeito && <span className="text-muted-foreground">Rivais {jeito.rotulo.toLowerCase()}</span>}
            {cap.final && h.tentativa > 0 && <span className="text-red-400">Tentativa {h.tentativa + 1}</span>}
          </p>
          {ev ? <CartaoEvento c={c} ev={ev} aoCorrer={aoCorrer} copaEm={copaEm} ocupada={ocupada} />
            : <p className="text-[12px] text-muted-foreground">A prova deste capítulo abre no nível {cap.nivelMin} (você está no {nivelDe(c.xp)}).</p>}
        </div>
      ) : h.capitulo >= FIM_DA_HISTORIA && (
        <p className="text-[13px]"><b>Fim da história.</b> Campeão em Shibuya. A carreira continua: os rivais seguem sujos e o Rocha prometeu voltar.</p>
      )}
      {completo && aoRever && vistas.length > 0 && (
        <details className="text-[12px]">
          <summary className={cn("cursor-pointer text-muted-foreground", TOQUE)}>Rever cenas ({vistas.length})</summary>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {vistas.map((x) => <button key={x.id} type="button" onClick={() => aoRever(x.id)} className={cn(BOTAO_LEVE, TOQUE, "py-1 text-[12px]")}>{x.titulo}{x.id.endsWith("-largada") ? " (largada)" : x.id.endsWith("-abre") ? "" : x.id.startsWith("resumo") ? "" : " (depois)"}</button>)}
          </div>
        </details>
      )}
    </Caixa>
  )
}
