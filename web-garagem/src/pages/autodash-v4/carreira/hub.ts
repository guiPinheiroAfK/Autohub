import type { KeyboardEvent } from "react"
import type { Carreira } from "@/game/autodash/v4/carreira"

/** O que cada aba do hub recebe: a carreira e quem grava a troca. */
export interface DaAba { c: Carreira; aoTrocar: (c: Carreira) => void }

// os botões de dentro do Seletor (tabindex −1) não entram: o grupo inteiro é uma parada só
const FOCAVEIS = 'button:not([disabled]):not([tabindex="-1"]), [tabindex="0"], a[href], summary'

/**
 * As setas no hub (teclado e controle, que o usePadMenu transforma em setas): ↑↓ e ←→ andam pelo
 * que dá para focar, na ordem da tela. Quem já usou a seta (o Seletor troca a opção) não anda.
 */
export function andarNoHub(ev: KeyboardEvent<HTMLElement>) {
  if (ev.defaultPrevented || !["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(ev.key)) return
  const l = [...ev.currentTarget.querySelectorAll<HTMLElement>(FOCAVEIS)].filter((e) => e.getClientRects().length > 0)
  const i = l.indexOf(document.activeElement as HTMLElement)
  if (i < 0) return
  ev.preventDefault()
  const alvo = l[Math.max(0, Math.min(l.length - 1, i + (ev.key === "ArrowUp" || ev.key === "ArrowLeft" ? -1 : 1)))]
  alvo?.focus()
  alvo?.scrollIntoView({ block: "nearest" })
}

/** A cor (0xRRGGBB) como CSS. */
export const css = (cor: number) => `#${cor.toString(16).padStart(6, "0")}`

/** Botão de toque grande o bastante para o dedo (44 px) e com o foco à vista. */
export const TOQUE = "pointer-coarse:min-h-11"
