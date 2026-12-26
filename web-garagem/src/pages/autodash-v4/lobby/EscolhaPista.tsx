import { useMemo, useRef } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import type { CarroV4 } from "@/game/autodash/v4/carros"
import { PISTA_PARQUE } from "@/game/autodash/v4/drift"
import { ambienteDe, cartao, colunasPistas, km, miniatura } from "@/game/autodash/v4/lobby"
import type { Medalha } from "@/game/autodash/v4/medalhas"
import type { PistaDef } from "@/game/autodash/v4/pista"
import { cn } from "@/lib/utils"
import { Bolinha } from "../Bolinha"
import { vizinho } from "./linhas"

interface Props { lista: readonly PistaDef[]; pista: PistaDef; carro: CarroV4; aoPista: (id: string) => void }

const NOME_MEDALHA: Record<Medalha, string> = { ouro: "ouro", prata: "prata", bronze: "bronze" }

/**
 * A escolha da pista (estudo 20): a escolhida num cartão grande (traçado, nome, ambiente, km) com
 * ← → nas pontas, e todas embaixo em miniatura com a medalha do carro. Cabe com 10+ pistas sem
 * empurrar o recorde e as opções para baixo da dobra (a grade de 3 colunas comia o painel).
 * Teclado e controle: ← → na linha; toque: a miniatura, as setas ou arrastar o cartão de lado.
 */
export function EscolhaPista({ lista, pista, carro, aoPista }: Props) {
  const itens = useMemo(() => lista.map((def) => ({
    def, mini: miniatura(def),
    medalha: def.id === PISTA_PARQUE.id ? null : cartao(def.id, carro.id).tem,
  })), [lista, carro.id])
  const i = Math.max(0, lista.findIndex((p) => p.id === pista.id)), n = lista.length
  const atual = itens[i]
  const passar = (d: number) => aoPista(lista[(i + d + n) % n].id)
  const arrasto = useRef<number | null>(null)

  return (
    <div
      role="radiogroup" aria-label="Pista" tabIndex={0} data-linha
      onKeyDown={(ev) => { const p = vizinho(ev, lista, lista[i]); if (p) aoPista(p.id) }}
      className="flex shrink-0 flex-col gap-1.5 rounded-xl outline-none ring-offset-2 ring-offset-background focus-visible:ring-2 focus-visible:ring-[#22e2ff]"
    >
      <div
        className="flex touch-pan-y select-none items-stretch overflow-hidden rounded-xl border border-[#ff3fbf]/45! bg-[#ff3fbf]/[0.07] shadow-[0_0_16px_rgba(255,63,191,0.15)]"
        onPointerDown={(ev) => { if (ev.pointerType !== "mouse") arrasto.current = ev.clientX }}
        onPointerUp={(ev) => {
          const x0 = arrasto.current
          arrasto.current = null
          if (x0 !== null && Math.abs(ev.clientX - x0) > 40) passar(ev.clientX < x0 ? 1 : -1)
        }}
        onPointerCancel={() => { arrasto.current = null }}
      >
        <Seta d={-1} aoClicar={() => passar(-1)} />
        <svg viewBox={`-60 -60 ${atual.mini.largura + 120} ${atual.mini.altura + 120}`} className="my-2 h-14 w-20 shrink-0 sm:w-24" aria-hidden>
          <path d={atual.mini.caminho} fill="none" stroke="#ef4444" strokeWidth={Math.max(atual.mini.largura, atual.mini.altura) / 30} strokeLinejoin="round" />
        </svg>
        <div className="flex min-w-0 flex-1 flex-col justify-center py-2 pl-2">
          <span className="flex items-baseline gap-2">
            <span className="truncate font-display text-[15px] font-bold italic leading-tight text-white">{atual.def.nome}</span>
            <span className="ml-auto shrink-0 text-[10px] tabular-nums text-muted-foreground">{i + 1}/{n}</span>
          </span>
          <span className="truncate text-[12px] text-muted-foreground">{ambienteDe(atual.def)}</span>
          <span className="text-[12px] tabular-nums text-muted-foreground">
            {km(atual.mini.comprimento)}{atual.mini.desnivel > 1 ? ` · ${Math.round(atual.mini.desnivel)} m de desnível` : " · plana"}
          </span>
        </div>
        <Seta d={1} aoClicar={() => passar(1)} />
      </div>

      <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${colunasPistas(n)}, minmax(0, 1fr))` }}>
        {itens.map(({ def, mini, medalha }) => {
          const ativa = def.id === pista.id
          return (
            <button
              key={def.id} type="button" role="radio" aria-checked={ativa} tabIndex={-1}
              aria-label={`${def.nome}, ${ambienteDe(def)}, ${km(mini.comprimento)}${medalha ? `, medalha de ${NOME_MEDALHA[medalha]}` : ""}`}
              onClick={() => aoPista(def.id)}
              className={cn(
                "relative flex h-9 items-center justify-center rounded-md border px-1 pointer-coarse:h-11",
                ativa ? "border-[#ff3fbf]/80! bg-[#ff3fbf]/15 shadow-[0_0_10px_rgba(255,63,191,0.35)]" : "border-border bg-surface hover:border-border-strong",
              )}
            >
              <svg viewBox={`-60 -60 ${mini.largura + 120} ${mini.altura + 120}`} className="h-6 w-full" aria-hidden>
                <path d={mini.caminho} fill="none" stroke={ativa ? "#ef4444" : "var(--muted-foreground)"} strokeWidth={Math.max(mini.largura, mini.altura) / 22} strokeLinejoin="round" />
              </svg>
              {medalha && <Bolinha medalha={medalha} className="absolute right-0.5 top-0.5 size-2 rounded-full border" />}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function Seta({ d, aoClicar }: { d: 1 | -1; aoClicar: () => void }) {
  const Icone = d > 0 ? ChevronRight : ChevronLeft
  return (
    <button
      type="button" tabIndex={-1} aria-label={d > 0 ? "Próxima pista" : "Pista anterior"} onClick={aoClicar}
      className="flex w-9 shrink-0 items-center justify-center text-white/70 hover:bg-[#ff3fbf]/25 hover:text-white pointer-coarse:w-11"
    >
      <Icone className="size-5" />
    </button>
  )
}
