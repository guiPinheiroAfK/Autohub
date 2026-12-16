import { type PointerEvent, useEffect, useRef } from "react"
import type { CarroDef } from "@/game/autodash/v4/carro"
import type { Margens, Vitrine } from "@/game/autodash/v4/vitrine"
import type { VisualPiloto } from "@/game/autodash/v4/traje"
import type { VisualCarro } from "@/game/autodash/v4/visual"
import { cn } from "@/lib/utils"

/**
 * O carro girando num palco 3D (vitrine.ts), para a garagem, a criação da sala e a espera
 * (dono, 10/12: "por dentro do Criar sala tinha que ter uma garagem 3D, como o cara vai saber
 * qual o estilo da equipe dele?"). Arrastar gira; solto, volta a girar sozinho. O Three só é
 * baixado quando a prévia aparece.
 */
/**
 * `margens`: o que cobre o canvas em volta (os painéis do lobby); o carro fica no meio do vão.
 * `piloto`: o traje do piloto, que aparece em pé ao lado do carro (a Garagem passa).
 */
export function PreviaCarro({ def, visual, rotulo, className, margens, piloto }: { def: CarroDef; visual: VisualCarro; rotulo: string; className?: string; margens?: Margens; piloto?: VisualPiloto }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const vitrine = useRef<Vitrine | null>(null)
  // o carro mais novo, para a vitrine que termina de carregar depois de uma troca
  const ultimo = useRef({ def, visual, margens, piloto })
  ultimo.current = { def, visual, margens, piloto }

  // um renderer só por prévia: trocar de carro troca o modelo, não o contexto WebGL
  useEffect(() => {
    let vivo = true
    import("@/game/autodash/v4/vitrine").then(({ Vitrine }) => {
      if (!vivo || !canvas.current) return
      vitrine.current = new Vitrine(canvas.current, ultimo.current.def, ultimo.current.visual, ultimo.current.margens)
      if (ultimo.current.piloto) vitrine.current.vestir(ultimo.current.piloto)
      if (import.meta.env.DEV) (globalThis as { __vitrine?: Vitrine }).__vitrine = vitrine.current
    }).catch(() => { /* sem WebGL: o lobby segue sem o carro em 3D */ })
    return () => { vivo = false; vitrine.current?.destruir(); vitrine.current = null }
  }, [])

  useEffect(() => { vitrine.current?.trocar(def, visual) }, [def, visual])

  useEffect(() => { if (margens) vitrine.current?.cobrir(margens) }, [margens])

  useEffect(() => { vitrine.current?.vestir(piloto ?? null) }, [piloto])

  const arrasto = useRef<{ x: number; a: number } | null>(null)
  const descer = (e: PointerEvent) => {
    const vt = vitrine.current
    if (!vt) return
    arrasto.current = { x: e.clientX, a: vt.angulo }; vt.arrastando = true
    ;(e.target as Element).setPointerCapture(e.pointerId)
  }
  const mover = (e: PointerEvent) => { const d = arrasto.current, vt = vitrine.current; if (d && vt) vt.angulo = d.a + (e.clientX - d.x) * 0.012 }
  const subir = () => { arrasto.current = null; if (vitrine.current) vitrine.current.arrastando = false }

  return (
    <canvas
      ref={canvas}
      onPointerDown={descer} onPointerMove={mover} onPointerUp={subir} onPointerCancel={subir}
      className={cn("aspect-[4/3] w-full cursor-grab touch-pan-y rounded-xl bg-[#15161a] active:cursor-grabbing", className)}
      aria-label={rotulo}
    />
  )
}
