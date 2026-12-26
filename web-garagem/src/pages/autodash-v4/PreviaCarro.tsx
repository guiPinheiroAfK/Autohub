import { Lightbulb, LightbulbOff, Minus, Plus } from "lucide-react"
import { type PointerEvent, useEffect, useRef, useState } from "react"
import type { CarroDef } from "@/game/autodash/v4/carro"
import type { Margens, Vitrine } from "@/game/autodash/v4/vitrine"
import { aparelhoDeToque, graficosLeves, lerOpcoes } from "@/game/autodash/v4/opcoes"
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
 * `controles` (estudo 19, a Garagem): zoom (pinça com dois dedos, roda do mouse e os botões) e
 * a luz da oficina apagada, para ver o neon e os faróis acesos.
 * `rua` (o lobby, desde 26/12): no lugar da oficina, a esquina de Shibuya da abertura
 * (rua-do-lobby.ts), com o fundo vivo; a Garagem segue na oficina (o estúdio neutro, para julgar a
 * tinta e as rodas sem o neon por cima). `pausado`: uma janela cobre a prévia (não desenha).
 */
export function PreviaCarro({ def, visual, rotulo, className, margens, piloto, controles, rua, pausado }: { def: CarroDef; visual: VisualCarro; rotulo: string; className?: string; margens?: Margens; piloto?: VisualPiloto; controles?: boolean; rua?: boolean; pausado?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const vitrine = useRef<Vitrine | null>(null)
  // o carro mais novo, para a vitrine que termina de carregar depois de uma troca
  const ultimo = useRef({ def, visual, margens, piloto, noite: false, zoom: 1, pausado: !!pausado })
  const [noite, setNoite] = useState(false)
  ultimo.current = { ...ultimo.current, def, visual, margens, piloto, noite, pausado: !!pausado }
  // a rua é escolhida uma vez, ao montar (trocar de palco é outra prévia)
  const naRua = useRef(!!rua)

  // um renderer só por prévia: trocar de carro troca o modelo, não o contexto WebGL
  useEffect(() => {
    let vivo = true
    const o = lerOpcoes(), leve = graficosLeves(o, aparelhoDeToque())
    // a rua vem num pedaço à parte (as peças de Shibuya): a Garagem não baixa nada disso
    const daRua = naRua.current ? import("@/game/autodash/v4/rua-do-lobby") : Promise.resolve(null)
    Promise.all([import("@/game/autodash/v4/vitrine"), daRua]).then(([{ Vitrine }, r]) => {
      if (!vivo || !canvas.current) return
      const opcoes = { leve, calma: o.calma }
      const rua = r ? new r.RuaDoLobby({ leve, parado: o.calma || (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches) }) : null
      vitrine.current = new Vitrine(canvas.current, ultimo.current.def, ultimo.current.visual, ultimo.current.margens, opcoes, rua)
      if (ultimo.current.pausado) vitrine.current.pausar(true)
      if (ultimo.current.piloto) vitrine.current.vestir(ultimo.current.piloto)
      if (ultimo.current.noite) vitrine.current.noite(true)
      if (ultimo.current.zoom !== 1) vitrine.current.aproximar(ultimo.current.zoom)
      if (import.meta.env.DEV) (globalThis as { __vitrine?: Vitrine }).__vitrine = vitrine.current
    }).catch(() => { /* sem WebGL: o lobby segue sem o carro em 3D */ })
    return () => { vivo = false; vitrine.current?.destruir(); vitrine.current = null }
  }, [])

  useEffect(() => { vitrine.current?.trocar(def, visual) }, [def, visual])

  useEffect(() => { if (margens) vitrine.current?.cobrir(margens) }, [margens])

  useEffect(() => { vitrine.current?.vestir(piloto ?? null) }, [piloto])

  useEffect(() => { vitrine.current?.noite(noite) }, [noite])

  useEffect(() => { vitrine.current?.pausar(!!pausado) }, [pausado])

  /** Muda o zoom (fração da distância de sempre) e guarda o que a vitrine aceitou. */
  const aproximar = (z: number) => { ultimo.current.zoom = vitrine.current?.aproximar(z) ?? Math.min(1.6, Math.max(0.55, z)) }

  // a roda do mouse aproxima (só com os controles: no lobby a roda rola a página). Escutada à mão
  // porque o React liga o onWheel como passivo e aí não dá para segurar a rolagem
  useEffect(() => {
    const c = canvas.current
    if (!controles || !c) return
    const roda = (e: WheelEvent) => { e.preventDefault(); aproximar(ultimo.current.zoom * Math.exp(e.deltaY * 0.0012)) }
    c.addEventListener("wheel", roda, { passive: false })
    return () => c.removeEventListener("wheel", roda)
  }, [controles])

  const arrasto = useRef<{ x: number; a: number } | null>(null)
  // os dedos na tela: com dois, a pinça (a distância entre eles no começo e o zoom de então)
  const dedos = useRef(new Map<number, { x: number; y: number }>())
  const pinca = useRef<{ d: number; z: number } | null>(null)
  const distancia = () => { const [a, b] = [...dedos.current.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1 }
  const descer = (e: PointerEvent) => {
    const vt = vitrine.current
    if (!vt) return
    dedos.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    ;(e.target as Element).setPointerCapture(e.pointerId)
    if (controles && dedos.current.size === 2) { arrasto.current = null; pinca.current = { d: distancia(), z: ultimo.current.zoom }; return }
    arrasto.current = { x: e.clientX, a: vt.angulo }; vt.arrastando = true
  }
  const mover = (e: PointerEvent) => {
    if (dedos.current.has(e.pointerId)) dedos.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const p = pinca.current
    if (p && dedos.current.size === 2) { aproximar(p.z * (p.d / distancia())); return }
    const d = arrasto.current, vt = vitrine.current; if (d && vt) vt.angulo = d.a + (e.clientX - d.x) * 0.012
  }
  const subir = (e: PointerEvent) => {
    dedos.current.delete(e.pointerId)
    if (dedos.current.size < 2) pinca.current = null
    arrasto.current = null; if (vitrine.current) vitrine.current.arrastando = false
  }

  const tela = (
    <canvas
      ref={canvas}
      onPointerDown={descer} onPointerMove={mover} onPointerUp={subir} onPointerCancel={subir}
      className={cn("aspect-[4/3] w-full cursor-grab touch-pan-y rounded-xl bg-[#15161a] active:cursor-grabbing", className)}
      aria-label={rotulo}
    />
  )
  if (!controles) return tela
  // os botões: 44 px no toque, no canto de baixo, por cima do chão da oficina
  const botao = "flex size-9 items-center justify-center rounded-lg bg-black/55 text-white backdrop-blur-sm transition hover:bg-black/75 focus-visible:outline-2 focus-visible:outline-red-500 pointer-coarse:size-11"
  return (
    <div className="relative">
      {tela}
      <div className="absolute right-2 bottom-2 flex gap-1.5">
        <button type="button" className={cn(botao, noite && "bg-red-600/80 hover:bg-red-600")} aria-pressed={noite} onClick={() => setNoite((n) => !n)} title={noite ? "Acender a luz da oficina" : "Apagar a luz da oficina (ver o neon)"} aria-label="Luz da oficina apagada (ver o neon)">
          {noite ? <LightbulbOff className="size-4" /> : <Lightbulb className="size-4" />}
        </button>
        <button type="button" className={botao} onClick={() => aproximar(ultimo.current.zoom * 1.2)} aria-label="Afastar a câmera" title="Afastar">
          <Minus className="size-4" />
        </button>
        <button type="button" className={botao} onClick={() => aproximar(ultimo.current.zoom / 1.2)} aria-label="Aproximar a câmera" title="Aproximar">
          <Plus className="size-4" />
        </button>
      </div>
    </div>
  )
}
