// As peças da tela de Configurações (dono, 28/12: a área de opções "meio feinha"): a linha com
// nome e uma frase, a faixa e a chave. Um acento só: o ciano no lobby, o vermelho na pausa.
import { type CSSProperties, type ReactNode } from "react"
import { cn } from "@/lib/utils"
import { useAcento } from "./acento"

const NOME = "block text-[13px] font-semibold text-foreground"
const DICA = "block text-[12px] leading-snug text-muted-foreground"

/** Uma linha: nome e frase à esquerda, o controle à direita (no celular em pé, embaixo). */
export function Linha({ nome, dica, children }: { nome: string; dica?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4 [@media(max-height:430px)]:py-1.5">
      <div className="min-w-0 sm:flex-1">
        <span className={NOME}>{nome}</span>
        {dica && <span className={DICA}>{dica}</span>}
      </div>
      <div className="min-w-0 sm:flex sm:max-w-[65%] sm:shrink-0 sm:justify-end">{children}</div>
    </div>
  )
}

/** Liga e desliga (`role="switch"`): a linha inteira é o botão; Enter e Espaço trocam. */
export function Chave({ nome, dica, ligado, aoMudar }: { nome: string; dica?: ReactNode; ligado: boolean; aoMudar: (v: boolean) => void }) {
  const a = useAcento()
  return (
    <button
      type="button" role="switch" aria-checked={ligado} data-item data-linha onClick={() => aoMudar(!ligado)}
      className={cn("flex min-h-11 w-full items-center gap-4 rounded-lg py-2.5 text-left [@media(max-height:430px)]:py-1.5", a.foco)}
    >
      <span className="min-w-0 flex-1">
        <span className={NOME}>{nome}</span>
        {dica && <span className={DICA}>{dica}</span>}
      </span>
      <span className="w-16 text-right text-[11px] text-muted-foreground" aria-hidden>{ligado ? "Ligado" : "Desligado"}</span>
      <span aria-hidden className={cn("relative h-6 w-11 shrink-0 rounded-full transition-colors", ligado ? (a.neon ? "bg-[#22e2ff]/80" : "bg-red-600") : "bg-white/15")}>
        <span className={cn("absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform", ligado && "translate-x-5")} />
      </span>
    </button>
  )
}

// o trilho com a parte cheia na cor do acento (--cheio e --cor), bolinha de 18 px; no dedo, 44 px de alvo
const FAIXA =
  "h-7 w-full min-w-0 cursor-pointer appearance-none rounded-lg bg-transparent pointer-coarse:h-11 " +
  "[&::-webkit-slider-runnable-track]:h-1.5 [&::-webkit-slider-runnable-track]:rounded-full [&::-webkit-slider-runnable-track]:[background:linear-gradient(to_right,var(--cor)_var(--cheio),rgb(255_255_255/0.12)_var(--cheio))] " +
  "[&::-webkit-slider-thumb]:-mt-1.5 [&::-webkit-slider-thumb]:size-[18px] [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:shadow-[0_0_0_3px_rgba(0,0,0,0.35)] " +
  "[&::-moz-range-track]:h-1.5 [&::-moz-range-track]:rounded-full [&::-moz-range-track]:bg-white/10 [&::-moz-range-progress]:h-1.5 [&::-moz-range-progress]:rounded-full [&::-moz-range-progress]:bg-[var(--cor)] " +
  "[&::-moz-range-thumb]:size-[18px] [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-white"

/** Um ajuste contínuo, com o valor ao lado. */
export function Faixa({ nome, dica, v, faixa: [min, max], passo, mostra, aoMudar }: {
  nome: string; dica?: string; v: number; faixa: readonly [number, number]; passo: number; mostra: (v: number) => string; aoMudar: (v: number) => void
}) {
  const a = useAcento()
  return (
    <Linha nome={nome} dica={dica}>
      <label className="flex w-full items-center gap-3 sm:w-64">
        <input
          type="range" min={min} max={max} step={passo} value={v} data-item data-linha aria-label={dica ? `${nome} (${dica})` : nome}
          onChange={(e) => aoMudar(Number(e.target.value))}
          style={{ "--cor": a.cor, "--cheio": `${((v - min) / (max - min)) * 100}%` } as CSSProperties}
          className={cn(FAIXA, a.foco)}
        />
        <span className="w-12 shrink-0 rounded-md bg-white/10 py-0.5 text-center text-[12px] tabular-nums text-foreground">{mostra(v)}</span>
      </label>
    </Linha>
  )
}
