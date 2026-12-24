// AutoDash V4 — o guincho no HUD (saiu do hud-pneus.ts, 24/12). Dono: "GUINCHO A CAMINHO · 0:12"
// → "NO GUINCHO" → "NO POSTO". Com o carro destruído o HUD diz quanto falta para o caminhão
// chegar e, depois, o que ele está fazendo (resgate3d.ts `naTela`).
import { COR as CORES } from "./acessivel"
import type { GuinchoNaTela } from "./resgate3d"

/** O vermelho e o verde vêm do modo de cores (acessivel.ts). */
const COR = { get ruim() { return CORES.ruim }, ambar: "#fbbf24", claro: "#e5e7eb", get posto() { return CORES.bom } }

/** "0:12": os segundos que faltam, como no relógio da TV. */
export function relogio(s: number): string {
  const t = Math.max(0, Math.ceil(s))
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`
}

/**
 * O que o HUD escreve: `faltam` são os s até o guincho chegar pelo relógio do jogo (jogo.ts
 * GUINCHO; 0 já chegou) e `fase` o que o caminhão está fazendo na cena, se quem chama souber.
 * Sem a fase, depois que ele chega a tela é do resultado (null).
 */
export function textoDoGuincho(faltam: number, fase?: GuinchoNaTela | null): { titulo: string; linha: string; cor: string } | null {
  if (fase) {
    if (fase.fase === "caminho") return { titulo: `GUINCHO A CAMINHO · ${relogio(Math.max(faltam, fase.faltam))}`, linha: "carro destruído: espere o resgate", cor: COR.ambar }
    if (fase.fase === "carregando") return { titulo: "GUINCHO NO LOCAL", linha: "carregando o carro na plataforma", cor: COR.ambar }
    if (fase.fase === "levando") return { titulo: "NO GUINCHO", linha: "a caminho do posto", cor: COR.claro }
    return { titulo: "NO POSTO", linha: "o carro chegou ao posto do guincho", cor: COR.posto }
  }
  if (faltam > 0) return { titulo: `GUINCHO A CAMINHO · ${relogio(faltam)}`, linha: "carro destruído: espere o resgate", cor: COR.ambar }
  return null
}

/** Desenha o aviso do guincho centrado em `cx`, com o "CARRO DESTRUÍDO" em cima (vindo). */
export function desenharGuincho(x: CanvasRenderingContext2D, cx: number, y: number, faltam: number, fase?: GuinchoNaTela | null) {
  const t = textoDoGuincho(faltam, fase)
  if (!t) return
  x.textAlign = "center"
  const vindo = !fase || fase.fase === "caminho"
  if (vindo) { x.font = "bold 22px system-ui"; x.fillStyle = COR.ruim; x.fillText("CARRO DESTRUÍDO", cx, y) }
  x.font = vindo ? "bold 14px system-ui" : "bold 18px system-ui"; x.fillStyle = t.cor
  x.fillText(t.titulo, cx, vindo ? y + 19 : y)
  x.font = "12px system-ui"; x.fillStyle = COR.claro
  x.fillText(t.linha, cx, vindo ? y + 35 : y + 18)
}
