import { useEffect, useState, useSyncExternalStore } from "react"
import { createPortal } from "react-dom"
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, RotateCcw, X } from "lucide-react"
import { ITENS_TOUR, TOTAL_TOUR, anterior, assinarTour, lerTour, proximo, repetir, sairDoTour } from "@/game/autodash/v4/tour"
import { cn } from "@/lib/utils"

/**
 * A janela modal aberta (Janela.tsx usa `showModal`, que deixa o resto da página inerte e atrás):
 * a barra precisa morar dentro dela para continuar clicável na garagem e na carreira.
 */
function useCamada(ligado: boolean) {
  const [camada, setCamada] = useState<Element | null>(null)
  useEffect(() => {
    if (!ligado) return
    const ver = () => {
      const janelas = document.querySelectorAll("dialog[open]")
      setCamada(janelas[janelas.length - 1] ?? document.body)
    }
    ver()
    const olho = new MutationObserver(ver)
    olho.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["open"] })
    return () => olho.disconnect()
  }, [ligado])
  return camada
}

const BOTAO = "flex min-h-8 shrink-0 items-center justify-center gap-1 rounded-lg border border-white/15 px-2.5 text-[12px] font-semibold text-white outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-red-500 disabled:opacity-35 [@media(pointer:coarse)]:min-h-12 [@media(pointer:coarse)]:px-4 [@media(pointer:coarse)]:text-[14px]"

/**
 * A barra do "Tour das novidades" (estudo 22, frente 9; dono, 26/12: "passar ou voltar pro próximo
 * item, pique do F8"): pequena, por cima de tudo, com PageUp/PageDown ou [ e ].
 */
export function BarraDoTour() {
  const t = useSyncExternalStore(assinarTour, lerTour, lerTour)
  const ligada = t.ativo && t.visivel
  const camada = useCamada(ligada)
  const [recolhida, setRecolhida] = useState(false)

  // na captura e sem deixar passar: a abertura pula com qualquer tecla e o jogo escuta as dele
  useEffect(() => {
    if (!ligada) return
    const tecla = (e: KeyboardEvent) => {
      const volta = e.key === "PageUp" || e.key === "[", vai = e.key === "PageDown" || e.key === "]"
      if ((!volta && !vai) || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      e.preventDefault(); e.stopImmediatePropagation()
      if (!e.repeat) (volta ? anterior : proximo)()
    }
    addEventListener("keydown", tecla, true)
    return () => removeEventListener("keydown", tecla, true)
  }, [ligada])

  if (!ligada || !camada) return null
  const item = ITENS_TOUR[t.i]
  return createPortal(
    <div
      role="region" aria-label="Tour das novidades"
      // o toque na barra não pula a abertura nem vira comando do jogo; e o botão não rouba o foco
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.preventDefault()}
      className={cn(
        "sempre-escuro pointer-events-auto fixed left-1/2 z-[120] flex -translate-x-1/2 items-center gap-1.5 rounded-xl border border-red-500/50 bg-[#0b0c0f]/90 p-1.5 font-sans text-white shadow-2xl",
        item.embaixo ? "bottom-[max(0.5rem,env(safe-area-inset-bottom))]" : "top-[max(0.25rem,env(safe-area-inset-top))]",
        recolhida ? "w-auto" : "w-[min(52rem,96vw)] flex-wrap justify-center sm:flex-nowrap",
      )}
    >
      <button type="button" onClick={anterior} disabled={t.i === 0} className={BOTAO} title="PageUp ou [" aria-label="Anterior">
        <ChevronLeft className="size-4" />{!recolhida && "Anterior"}
      </button>
      {recolhida ? <span className="px-1 font-display text-[12px] font-bold">{item.numero}/{TOTAL_TOUR}</span> : (
        <p className="order-first w-full min-w-0 px-1 text-[11px] leading-snug text-white/75 sm:order-none sm:w-auto sm:flex-1" aria-live="polite">
          <strong className="font-display text-[13px] text-white">{item.numero}/{TOTAL_TOUR} · {item.titulo}</strong>
          <span className="line-clamp-2">o que olhar: {item.olhar}</span>
        </p>
      )}
      <button type="button" onClick={proximo} disabled={t.i === ITENS_TOUR.length - 1} className={cn(BOTAO, "border-red-500 bg-red-600 hover:bg-red-500")} title="PageDown ou ]" aria-label="Próximo">
        {!recolhida && "Próximo"}<ChevronRight className="size-4" />
      </button>
      {!recolhida && <button type="button" onClick={repetir} className={BOTAO} title="Abrir este item de novo" aria-label="Abrir este item de novo"><RotateCcw className="size-4" /></button>}
      <button type="button" onClick={() => setRecolhida((r) => !r)} className={BOTAO} title={recolhida ? "Mostrar o texto" : "Recolher (F6 esconde no jogo)"} aria-label={recolhida ? "Mostrar o texto" : "Recolher"}>
        {recolhida !== !!item.embaixo ? <ChevronDown className="size-4" /> : <ChevronUp className="size-4" />}
      </button>
      <button type="button" onClick={sairDoTour} className={BOTAO} title="Sair do tour (suas opções voltam)"><X className="size-4" />Sair</button>
    </div>,
    camada,
  )
}
