import { useEffect, useState } from "react"

/** Tela de toque (celular, tablet): o dedo é o ponteiro principal. */
export function useToque(): boolean {
  const [toque, setToque] = useState(() => typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches)
  useEffect(() => {
    if (typeof matchMedia !== "function") return
    const m = matchMedia("(pointer: coarse)")
    const mudou = () => setToque(m.matches)
    m.addEventListener("change", mudou)
    return () => m.removeEventListener("change", mudou)
  }, [])
  return toque
}
