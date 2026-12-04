// AutoDash V4 — HUD num canvas 2D por cima do 3D: tempo, delta, pneus, ajudas e o motivo do erro.
import { type Carro, deriva, velocidade } from "./carro"
import { type Ajudas } from "./controle"
import { type Mundo, TEXTO_ERRO, deltaFantasma, tempoDaVolta } from "./mundo"
import { type Pista } from "./pista"

export const formatar = (s: number | null) =>
  s === null || !isFinite(s) ? "—:——,———" : `${Math.floor(s / 60)}:${(s % 60).toFixed(3).padStart(6, "0").replace(".", ",")}`

const sinal = (d: number) => `${d > 0 ? "+" : "−"}${Math.abs(d).toFixed(2).replace(".", ",")}`

export interface EstadoHud {
  ajudas: Ajudas
  fantasmaLigado: boolean
  pausado: boolean
  ajuda: boolean       // mostrar os comandos
  fps: number | null   // null = escondido
  msPorQuadro: number
}

/** Barra de uso do pneu: verde até 85%, amarelo no limite, vermelho saturado. */
function barraPneu(x: CanvasRenderingContext2D, px: number, py: number, rotulo: string, uso: number) {
  const w = 18, h = 70
  x.fillStyle = "rgba(0,0,0,.45)"; x.fillRect(px, py, w, h)
  const f = Math.min(1, uso)
  x.fillStyle = uso >= 1 ? "#ef4444" : uso > 0.85 ? "#facc15" : "#4ade80"
  x.fillRect(px + 2, py + 2 + (h - 4) * (1 - f), w - 4, (h - 4) * f)
  x.fillStyle = "#e5e7eb"; x.font = "bold 12px system-ui"; x.textAlign = "center"
  x.fillText(rotulo, px + w / 2, py + h + 14)
}

function minimapa(x: CanvasRenderingContext2D, p: Pista, c: Carro, fx: number | null, fy: number | null, cx: number, cy: number, tam: number) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
  for (let i = 0; i < p.n; i += 8) { minX = Math.min(minX, p.x[i]); maxX = Math.max(maxX, p.x[i]); minY = Math.min(minY, p.y[i]); maxY = Math.max(maxY, p.y[i]) }
  const k = tam / Math.max(maxX - minX, maxY - minY)
  const ox = cx - ((minX + maxX) / 2) * k, oy = cy + ((minY + maxY) / 2) * k
  x.strokeStyle = "rgba(255,255,255,.75)"; x.lineWidth = 3
  x.beginPath()
  for (let i = 0; i <= p.n; i += 4) { const j = i % p.n; const X = ox + p.x[j] * k, Y = oy - p.y[j] * k; if (i) x.lineTo(X, Y); else x.moveTo(X, Y) }
  x.stroke()
  if (fx !== null && fy !== null) { x.fillStyle = "#7dd3fc"; x.beginPath(); x.arc(ox + fx * k, oy - fy * k, 4, 0, 7); x.fill() }
  x.fillStyle = "#f43f5e"; x.beginPath(); x.arc(ox + c.x * k, oy - c.y * k, 5, 0, 7); x.fill()
}

export function desenharHud(x: CanvasRenderingContext2D, W: number, H: number, w: Mundo, e: EstadoHud, freando: boolean, fantasma: { x: number; y: number } | null) {
  const c = w.carro, s = H / 540 // tudo desenhado em 960×540 e escalado
  x.clearRect(0, 0, W, H)
  x.save()
  x.scale(s, s)
  const L = W / s
  x.textBaseline = "alphabetic"

  // velocidade
  x.textAlign = "right"; x.fillStyle = "#fff"; x.font = "bold 54px system-ui"
  x.shadowColor = "rgba(0,0,0,.6)"; x.shadowBlur = 6
  x.fillText(String(Math.round(velocidade(c) * 3.6)), L - 36, 510)
  x.font = "bold 14px system-ui"; x.fillText("km/h", L - 36, 526)
  // marcha e giro: barra vermelha perto do corte
  const cb = c.cambio, mt = c.def.motor
  x.font = "bold 26px system-ui"; x.fillText(`${cb.marcha}ª`, L - 36, 452)
  x.shadowBlur = 0
  const bw = 150, bx = L - 236, by = 438
  x.fillStyle = "rgba(0,0,0,.45)"; x.fillRect(bx, by, bw, 12)
  x.fillStyle = cb.rpm > mt.rpmSobe - 300 ? "#ef4444" : cb.rpm > mt.rpmSobe - 1500 ? "#facc15" : "#e5e7eb"
  x.fillRect(bx + 2, by + 2, (bw - 4) * Math.min(1, cb.rpm / mt.rpmCorte), 8)
  x.shadowBlur = 6

  // tempo da volta, última, melhor, delta
  x.textAlign = "left"
  const tv = tempoDaVolta(w)
  x.font = "bold 30px ui-monospace, monospace"
  x.fillStyle = w.invalida ? "#f87171" : "#fff"
  x.fillText(tv === null ? "ATÉ A LINHA" : formatar(tv), 24, 46)
  x.font = "bold 15px ui-monospace, monospace"
  x.fillStyle = "#e5e7eb"
  x.fillText(`MELHOR ${formatar(w.melhor)}`, 24, 70)
  x.fillStyle = w.ultima !== null && !w.ultimaValida ? "#f87171" : "#e5e7eb"
  x.fillText(`ÚLTIMA ${formatar(w.ultima)}${w.ultima !== null && !w.ultimaValida ? "  NÃO VALEU" : ""}`, 24, 90)
  if (w.invalida && tv !== null) { x.fillStyle = "#f87171"; x.fillText("VOLTA INVÁLIDA (4 rodas fora ou batida)", 24, 110) }
  const d = e.fantasmaLigado ? deltaFantasma(w) : null
  if (d !== null) {
    x.textAlign = "center"; x.font = "bold 26px ui-monospace, monospace"
    x.fillStyle = d <= 0 ? "#4ade80" : "#f87171"
    x.fillText(sinal(d), L / 2, 46)
  }

  // pneus (frente e trás): dá para ver quem saturou antes da saída
  x.shadowBlur = 0
  barraPneu(x, 24, 420, "F", c.usoF)
  barraPneu(x, 48, 420, "T", c.usoR)
  x.textAlign = "left"; x.font = "bold 13px system-ui"
  const b = deriva(c)
  x.fillStyle = Math.abs(b) > 0.12 ? "#fb923c" : "#cbd5e1"
  x.fillText(`DERIVA ${Math.round(Math.abs(b) * 180 / Math.PI)}°`, 76, 440)
  x.fillStyle = freando ? "#f87171" : "#cbd5e1"; x.fillText(freando ? "FREIO" : "", 76, 458)
  // ajudas: acesas quando cortaram neste quadro
  const luz = (nome: string, on: boolean, agindo: boolean, px: number) => {
    x.fillStyle = !on ? "rgba(100,100,100,.6)" : agindo ? "#facc15" : "rgba(34,197,94,.85)"
    x.fillRect(px, 492, 66, 22)
    x.fillStyle = "#111"; x.textAlign = "center"; x.font = "bold 12px system-ui"
    x.fillText(nome, px + 33, 507)
  }
  luz("TC", e.ajudas.tc, c.ajudou && !freando, 24)
  luz("ABS", e.ajudas.abs, c.ajudou && freando, 94)
  luz("DIREÇÃO", e.ajudas.contra, false, 164)

  // motivo do erro, grande, por 2,5 s
  const ultimo = w.eventos[w.eventos.length - 1]
  if (ultimo && w.t - ultimo.t < 2.5) {
    x.textAlign = "center"; x.font = "bold 24px system-ui"
    x.fillStyle = "rgba(0,0,0,.55)"; x.fillRect(L / 2 - 330, 150, 660, 40)
    x.fillStyle = "#fbbf24"; x.fillText(TEXTO_ERRO[ultimo.erro], L / 2, 178)
  }

  minimapa(x, w.pista, c, fantasma?.x ?? null, fantasma?.y ?? null, L - 90, 90, 140)

  x.textAlign = "left"; x.font = "12px system-ui"; x.fillStyle = "rgba(255,255,255,.8)"
  if (e.ajuda) {
    const linhas = ["W/↑ acelera · S/↓ freia · A D/← → volante · Shift freio de mão", "R volta para a pista · Enter recomeça · C câmera · G fantasma", "T tração · B ABS · K direção assistida · M som · F fps · H esconde isto · Esc pausa"]
    linhas.forEach((l, i) => x.fillText(l, 246, 470 + i * 16))
  }
  if (e.fps !== null) { x.fillStyle = "#a3e635"; x.fillText(`${e.fps.toFixed(0)} fps · ${e.msPorQuadro.toFixed(1)} ms`, 24, 140) }
  if (e.pausado) {
    x.fillStyle = "rgba(0,0,0,.5)"; x.fillRect(0, 0, L, 540)
    x.textAlign = "center"; x.fillStyle = "#fff"; x.font = "bold 40px system-ui"; x.fillText("PAUSA", L / 2, 270)
  }
  x.restore()
}
