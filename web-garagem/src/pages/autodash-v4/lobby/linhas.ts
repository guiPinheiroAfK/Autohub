import type { KeyboardEvent } from "react"

/**
 * ↑↓ no lobby: anda entre as linhas (tudo o que tem `data-linha`, na ordem da tela), do jeito
 * que elas estiverem agora: trocar de modo ou de aba muda a lista sozinho. Enter numa linha de
 * opções corre; num botão, é o próprio botão que responde.
 */
export function andarNasLinhas(aoEnter: () => void) {
  return (ev: KeyboardEvent<HTMLElement>) => {
    const atual = (ev.target as HTMLElement).closest<HTMLElement>("[data-linha]")
    if (!atual || ev.defaultPrevented) return
    if (ev.key === "ArrowUp" || ev.key === "ArrowDown") {
      ev.preventDefault()
      const linhas = [...ev.currentTarget.querySelectorAll<HTMLElement>("[data-linha]")].filter((l) => l.getClientRects().length > 0)
      const alvo = linhas.indexOf(atual) + (ev.key === "ArrowUp" ? -1 : 1)
      linhas[Math.max(0, Math.min(linhas.length - 1, alvo))]?.focus()
    } else if (ev.key === "Enter" && atual.tagName !== "BUTTON") { ev.preventDefault(); aoEnter() }
  }
}

/** ←→ dentro de uma linha: o vizinho de `atual` na lista, dando a volta (null para outra tecla). */
export function vizinho<T>(ev: KeyboardEvent, lista: readonly T[], atual: T): T | null {
  if (ev.key !== "ArrowLeft" && ev.key !== "ArrowRight") return null
  ev.preventDefault()
  return lista[(lista.indexOf(atual) + (ev.key === "ArrowRight" ? 1 : -1) + lista.length) % lista.length]
}
