import { useCallback, useSyncExternalStore } from "react"

/** A partir daqui o lobby é uma tela só, com o carro no fundo; abaixo ele empilha e rola. */
export const TELA_LARGA = "(min-width: 1024px)"
/** Celular deitado: o palco encolhe para sobrar o resto. */
export const TELA_BAIXA = "(max-height: 480px)"

export function useMedia(consulta: string): boolean {
  const ouvir = useCallback((f: () => void) => {
    const m = matchMedia(consulta)
    m.addEventListener("change", f)
    return () => m.removeEventListener("change", f)
  }, [consulta])
  return useSyncExternalStore(ouvir, () => matchMedia(consulta).matches)
}
