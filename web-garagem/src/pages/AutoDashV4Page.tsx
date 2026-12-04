import { useEffect, useRef } from "react"
import { Link } from "react-router-dom"
import { JogoV4 } from "@/game/autodash/v4"

/** Protótipo da V4 do AutoDash: física nova e desenho em 3D (ADR 0016). */
export default function AutoDashV4Page() {
  const caixaRef = useRef<HTMLDivElement>(null)
  const glRef = useRef<HTMLCanvasElement>(null)
  const hudRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (!caixaRef.current || !glRef.current || !hudRef.current) return
    const jogo = new JogoV4(glRef.current, hudRef.current, caixaRef.current)
    if (import.meta.env.DEV) (globalThis as { __v4?: JogoV4 }).__v4 = jogo
    return () => jogo.destruir()
  }, [])

  return (
    <div className="fixed inset-0 flex items-center justify-center bg-black">
      <div ref={caixaRef} className="relative" style={{ aspectRatio: "16 / 9", width: "min(100vw, 177.8vh)" }}>
        <canvas ref={glRef} className="absolute inset-0 h-full w-full" />
        <canvas ref={hudRef} className="pointer-events-none absolute inset-0 h-full w-full" />
      </div>
      <Link
        to="/autodash"
        className="absolute right-3 top-3 rounded-lg bg-white/10 px-3 py-1.5 text-sm text-white/70 backdrop-blur transition hover:bg-white/20 hover:text-white"
      >
        ← AutoDash
      </Link>
    </div>
  )
}
