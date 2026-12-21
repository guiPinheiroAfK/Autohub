import { type PointerEvent, type ReactNode, useRef } from "react"
import { cn } from "@/lib/utils"

/** Uma opção de um grupo de escolha (câmera, filtro, velocidade) em cima do jogo. */
export function Opcao({ ativo, aoEscolher, children }: { ativo: boolean; aoEscolher: () => void; children: ReactNode }) {
  return (
    <button type="button" role="radio" aria-checked={ativo} onClick={aoEscolher} className={cn("h-8 rounded-lg px-2.5 text-[12px] font-semibold outline-none transition focus-visible:ring-2 focus-visible:ring-red-500", ativo ? "bg-white text-black" : "bg-white/10 text-white/80 hover:bg-white/20")}>
      {children}
    </button>
  )
}

export function Regua({ nome, valor, limites: [min, max], aoMudar }: { nome: string; valor: number; limites: readonly [number, number]; aoMudar: (v: number) => void }) {
  return (
    <label className="flex min-w-40 flex-1 items-center gap-2 text-[12px] font-semibold text-white/80">
      {nome}
      <input type="range" min={min} max={max} step={(max - min) / 200} value={valor} onChange={(ev) => aoMudar(Number(ev.target.value))} className="h-6 min-w-0 flex-1 accent-red-500" />
    </label>
  )
}

/** Arrastar gira e a pinça aproxima: os gestos das câmeras do replay e de quem assiste à corrida. */
export function Arrasta({ girar, zoom, aoRodar }: { girar: (dx: number, dy: number) => void; zoom: (vezes: number) => void; aoRodar?: (vezes: number) => void }) {
  const dedos = useRef(new Map<number, { x: number; y: number }>())
  const mexer = (ev: PointerEvent<HTMLDivElement>) => {
    const antes = dedos.current.get(ev.pointerId)
    if (!antes) return
    const agora = { x: ev.clientX, y: ev.clientY }, outro = [...dedos.current].find(([id]) => id !== ev.pointerId)?.[1]
    dedos.current.set(ev.pointerId, agora)
    if (outro) {
      const d0 = Math.hypot(antes.x - outro.x, antes.y - outro.y), d1 = Math.hypot(agora.x - outro.x, agora.y - outro.y)
      if (d1 > 1) zoom(d0 / d1)
    } else if (agora.x !== antes.x || agora.y !== antes.y) girar(agora.x - antes.x, agora.y - antes.y)
  }
  const soltar = (ev: PointerEvent<HTMLDivElement>) => dedos.current.delete(ev.pointerId)
  return (
    <div
      className="pointer-events-auto absolute inset-0 cursor-grab touch-none active:cursor-grabbing"
      onPointerDown={(ev) => { ev.currentTarget.setPointerCapture(ev.pointerId); dedos.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY }) }}
      onPointerMove={mexer} onPointerUp={soltar} onPointerCancel={soltar}
      onWheel={aoRodar && ((ev) => aoRodar(ev.deltaY > 0 ? 1.1 : 1 / 1.1))}
    />
  )
}
