// O acento das Configurações: o ciano no lobby (dentro do `SeletorNeon`), o vermelho na pausa.
import { useContext } from "react"
import { FOCO_NEON, SeletorNeon } from "../estilo"

export function useAcento() {
  const neon = useContext(SeletorNeon)
  return {
    neon,
    cor: neon ? "#22e2ff" : "#ef4444",
    foco: neon ? FOCO_NEON : "outline-none focus-visible:ring-2 focus-visible:ring-red-500",
    escolhida: neon ? "bg-[#22e2ff]/10 text-white ring-1 ring-inset ring-[#22e2ff]/60" : "bg-red-500/15 text-white ring-1 ring-inset ring-red-500/70",
  }
}
