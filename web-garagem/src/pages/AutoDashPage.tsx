import { useEffect, useRef, useState } from "react"
import { Link } from "react-router-dom"
import { AutoDashEngine } from "@/game/autodash"

/** AutoDash — minigame de corrida (tela cheia imersiva, fora do Layout). */
export default function AutoDashPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  /** O convite para o 3D só aparece no menu: correndo, o canto é do HUD. */
  const [noMenu, setNoMenu] = useState(true)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const engine = new AutoDashEngine(canvas)
    const id = setInterval(() => setNoMenu(engine.state === "menu"), 250)
    return () => { clearInterval(id); engine.destroy() }
  }, [])

  return (
    <div className="fixed inset-0 flex items-center justify-center bg-black">
      <canvas
        ref={canvasRef}
        className="max-h-full max-w-full"
        style={{ aspectRatio: "16 / 9", width: "min(100vw, 177.8vh)" }}
      />
      <Link
        to="/"
        className="absolute left-3 top-3 rounded-lg bg-white/10 px-3 py-1.5 text-sm text-white/70 backdrop-blur transition hover:bg-white/20 hover:text-white"
      >
        ← sair
      </Link>
      {noMenu && (
        <Link
          to="/autodash/v4"
          className="absolute right-3 top-3 flex items-center gap-2 rounded-xl bg-gradient-to-b from-red-500 to-red-700 px-4 py-2.5 font-display text-[15px] font-bold italic text-white shadow-lg shadow-red-950/50 outline-none ring-1 ring-inset ring-white/20 transition hover:from-red-400 hover:to-red-600 focus-visible:ring-4 focus-visible:ring-red-300"
        >
          AUTODASH 3D
          <span className="rounded bg-black/35 px-1.5 py-0.5 text-[10px] font-bold not-italic tracking-widest">BETA</span>
        </Link>
      )}
    </div>
  )
}
