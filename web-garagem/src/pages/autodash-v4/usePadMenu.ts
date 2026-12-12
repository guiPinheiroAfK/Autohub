import { useEffect } from "react"

/** Botão do controle → tecla nos menus: a cruz (ou o analógico) anda, A confirma, B volta, LB e RB pulam de campo. */
const BOTAO_TECLA: Record<number, string> = { 12: "ArrowUp", 13: "ArrowDown", 14: "ArrowLeft", 15: "ArrowRight", 0: "Enter", 1: "Escape", 4: "antes", 5: "depois" }
const FOCAVEIS = 'a[href], button:not([disabled]):not([tabindex="-1"]), input:not([disabled]), select, [tabindex="0"]'
const REPETE = { primeira: 380, depois: 130 } // ms segurando a direção

function agir(t: string) {
  const janelas = document.querySelectorAll<HTMLDialogElement>("dialog[open]"), janela = janelas[janelas.length - 1]
  const raiz: ParentNode = janela ?? document
  if (t === "Escape") {
    // o <dialog> fecha pelo evento dele; a pausa, pelo Esc que o jogo escuta
    if (janela) janela.dispatchEvent(new Event("cancel", { cancelable: true }))
    dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))
    return
  }
  let alvo = document.activeElement as HTMLElement | null
  if (!alvo || alvo === document.body || (janela && !janela.contains(alvo))) {
    alvo = raiz.querySelector<HTMLElement>(FOCAVEIS)
    alvo?.focus()
    return
  }
  if (t === "antes" || t === "depois") {
    const l = [...raiz.querySelectorAll<HTMLElement>(FOCAVEIS)].filter((e) => e.getClientRects().length > 0), i = l.indexOf(alvo)
    l[(i + (t === "depois" ? 1 : -1) + l.length) % l.length]?.focus()
    return
  }
  if (t === "Enter" && /^(A|BUTTON)$/.test(alvo.tagName)) { alvo.click(); return }
  if (alvo instanceof HTMLInputElement && alvo.type === "range" && (t === "ArrowLeft" || t === "ArrowRight")) {
    // o React só ouve a mudança feita pelo valor nativo
    const passo = Number(alvo.step) || 1, v = Math.max(Number(alvo.min), Math.min(Number(alvo.max), Number(alvo.value) + (t === "ArrowLeft" ? -passo : passo)))
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(alvo, String(v))
    alvo.dispatchEvent(new Event("input", { bubbles: true }))
    return
  }
  alvo.dispatchEvent(new KeyboardEvent("keydown", { key: t, bubbles: true, cancelable: true }))
}

/**
 * Lobby e pausa pelo controle: cada botão vira a tecla que o menu já entende, no elemento com o
 * foco. Com uma janela aberta, só ela recebe. `ativo` falso enquanto se dirige.
 */
export function usePadMenu(ativo: boolean) {
  useEffect(() => {
    if (!ativo) return
    let id = 0, antes: Record<string, boolean> | null = null
    const proxima: Record<string, number> = {}
    const ler = (agora: number) => {
      id = requestAnimationFrame(ler)
      const p = Array.from(navigator.getGamepads?.() ?? []).find((g) => g && g.connected)
      if (!p) return
      const x = p.axes[0] ?? 0, y = p.axes[1] ?? 0, estado: Record<string, boolean> = {}
      for (const [b, t] of Object.entries(BOTAO_TECLA)) estado[t] = !!p.buttons[Number(b)]?.pressed
      if (y < -0.6) estado.ArrowUp = true
      if (y > 0.6) estado.ArrowDown = true
      if (x < -0.6) estado.ArrowLeft = true
      if (x > 0.6) estado.ArrowRight = true
      if (antes) for (const t of Object.keys(estado)) {
        if (!estado[t]) continue
        if (!antes[t]) { proxima[t] = agora + REPETE.primeira; agir(t) }
        else if (t.startsWith("Arrow") && agora >= (proxima[t] ?? Infinity)) { proxima[t] = agora + REPETE.depois; agir(t) }
      }
      antes = estado // o primeiro quadro só aprende o que já estava apertado (o Start que abriu a pausa)
    }
    id = requestAnimationFrame(ler)
    return () => cancelAnimationFrame(id)
  }, [ativo])
}
