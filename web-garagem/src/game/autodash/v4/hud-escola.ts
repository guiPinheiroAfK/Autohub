// AutoDash V4 — HUD da escola de pilotagem (escola.ts), no jeito do tutorial de drift: a lição
// com o que fazer, a tentativa e o que está medindo agora; entre tentativas o "Boa! ★★☆" ou
// "De novo: <motivo>". No fim, as estrelas de cada lição.
import { COR } from "./acessivel"
import type { Comando } from "./carro"
import { AULAS, type Escola, aulaAtual, dicaAoVivo } from "./escola"

const estrelas = (n: number) => "★".repeat(n) + "☆".repeat(3 - n)

export function desenharEscola(x: CanvasRenderingContext2D, W: number, H: number, e: Escola, t: number, cmd: Comando | null, rodape: string) {
  const s = H / 540, L = W / s
  x.save(); x.scale(s, s)
  x.textAlign = "center"; x.textBaseline = "alphabetic"
  x.shadowColor = "rgba(0,0,0,.7)"; x.shadowBlur = 6
  if (e.fase === "fim") { fim(x, L, e, rodape); x.restore(); return }
  const a = aulaAtual(e), w = 460, px = L / 2 - w / 2, py = 92
  x.shadowBlur = 0
  x.fillStyle = "rgba(0,0,0,.62)"; x.fillRect(px, py, w, 92)
  x.fillStyle = "#38bdf8"; x.fillRect(px, py, w * (e.aula / AULAS.length), 3)
  x.shadowBlur = 6
  x.font = "bold 11px system-ui"; x.fillStyle = "#bae6fd"
  const nota = e.notas[a.id]
  x.fillText(`ESCOLA DE PILOTAGEM · LIÇÃO ${e.aula + 1} DE ${AULAS.length} · TENTATIVA ${e.tentativa}${nota ? ` · SUA MELHOR ${estrelas(nota)}` : ""}`, L / 2, py + 20)
  x.font = "bold 20px system-ui"; x.fillStyle = "#fff"
  x.fillText(a.titulo, L / 2, py + 44)
  x.font = "13px system-ui"; x.fillStyle = "#e5e7eb"
  x.fillText(a.como[0], L / 2, py + 64)
  x.fillText(a.como[1], L / 2, py + 82)
  x.font = "bold 12px ui-monospace, monospace"; x.fillStyle = "#38bdf8"
  x.fillText(dicaAoVivo(e, cmd), L / 2, py + 106)
  if (e.fase === "acertou" || e.fase === "errou") {
    x.globalAlpha = Math.min(1, (t - e.desde) * 4)
    x.font = "bold 40px system-ui"; x.fillStyle = e.fase === "acertou" ? COR.bom : COR.ruim
    x.fillText(e.fase === "acertou" ? `BOA! ${estrelas(e.estrelas)}` : "DE NOVO", L / 2, 280)
    x.font = "15px system-ui"; x.fillStyle = "#fff"
    x.fillText(e.fase === "acertou" ? (e.aula + 1 < AULAS.length ? "Próxima lição…" : "Última lição feita!") : `${e.motivo ?? ""} · o carro volta para o começo`, L / 2, 306)
    x.globalAlpha = 1
  }
  x.restore()
}

function fim(x: CanvasRenderingContext2D, L: number, e: Escola, rodape: string) {
  const w = 400, h = 96 + AULAS.length * 20, px = L / 2 - w / 2, py = 150
  x.shadowBlur = 0
  x.fillStyle = "rgba(0,0,0,.72)"; x.fillRect(px, py, w, h)
  x.fillStyle = "#38bdf8"; x.fillRect(px, py, w, 3)
  x.fillStyle = COR.bom; x.font = "bold 22px system-ui"
  x.fillText("ESCOLA COMPLETA!", L / 2, py + 36)
  x.font = "14px system-ui"
  AULAS.forEach((a, k) => {
    const y = py + 64 + k * 20
    x.textAlign = "left"; x.fillStyle = "#e5e7eb"; x.fillText(a.titulo, px + 28, y)
    x.textAlign = "right"; x.fillStyle = "#facc15"; x.fillText(estrelas(e.notas[a.id] ?? 0), px + w - 28, y)
  })
  x.textAlign = "center"; x.fillStyle = "rgba(229,231,235,.75)"; x.font = "12px system-ui"
  x.fillText(rodape, L / 2, py + h - 14)
}
