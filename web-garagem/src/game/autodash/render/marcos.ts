// AutoDash — render/marcos.ts. Um marco de cada região no horizonte (Fase 12):
// dá para saber onde se está sem ler nada. Fica bem longe (anda devagar na curva)
// e aparece de tempos em tempos, porque o fundo dá a volta numa faixa larga.
import { type AutoDashEngine } from "../engine"
import { CANVAS_W as W, CANVAS_H as H } from "../data"
import { shade } from "../math"

const FAIXA = W * 2.4   // o marco só está na tela em parte da volta do fundo
const PARALLAX = 0.1

export function renderMarco(eng: AutoDashEngine, amb: number) {
  // anda com a curva e, devagar, com os km (numa reta longa ele também passa)
  const x = (((W * 0.7 - eng.bgShift * PARALLAX - eng.km * 55) % FAIXA) + FAIXA * 1.5) % FAIXA - (FAIXA - W) / 2
  if (x < -170 || x > W + 170) return
  const hz = H * 0.5, ctx = eng.ctx
  const noite = amb < 0.62, luz = Math.max(0.35, amb)
  const pisca = Math.floor(performance.now() / 900) % 2 === 0
  switch (eng.bioma.id) {
    case "cidade": { // torre de treliça vermelha e branca
      const topo = hz - 168
      for (let i = 0; i < 6; i++) { // andares, afinando
        const y0 = hz - i * 25, y1 = hz - (i + 1) * 25, l0 = 30 - i * 4.4, l1 = 30 - (i + 1) * 4.4
        ctx.fillStyle = noite ? (i % 2 ? "#ffb347" : "#ff6a3d") : shade(i % 2 ? "#e5e7eb" : "#d9432f", luz)
        ctx.beginPath(); ctx.moveTo(x - l0, y0); ctx.lineTo(x - l1, y1); ctx.lineTo(x - l1 + 3, y1); ctx.lineTo(x - l0 + 4, y0); ctx.closePath()
        ctx.moveTo(x + l0, y0); ctx.lineTo(x + l1, y1); ctx.lineTo(x + l1 - 3, y1); ctx.lineTo(x + l0 - 4, y0); ctx.closePath(); ctx.fill()
        ctx.fillRect(x - l1, y1, l1 * 2, 2)
      }
      ctx.fillRect(x - 1, topo - 22, 2, 28)
      ctx.fillStyle = noite ? "#fff1d6" : shade("#f8fafc", luz)
      ctx.fillRect(x - 17, hz - 78, 34, 7); ctx.fillRect(x - 8, hz - 131, 16, 5) // mirantes
      if (pisca) { ctx.fillStyle = "#ff3b30"; ctx.fillRect(x - 2, topo - 25, 4, 4) }
      break
    }
    case "costa": { // farol na ponta da ilha, com o facho girando à noite
      ctx.fillStyle = shade("#14532d", luz)
      ctx.beginPath(); ctx.ellipse(x, hz - 6, 66, 14, 0, Math.PI, 0); ctx.fill()
      ctx.fillStyle = shade("#f8fafc", luz)
      ctx.beginPath(); ctx.moveTo(x - 9, hz - 14); ctx.lineTo(x - 5, hz - 82); ctx.lineTo(x + 5, hz - 82); ctx.lineTo(x + 9, hz - 14); ctx.closePath(); ctx.fill()
      ctx.fillStyle = shade("#dc2626", luz)
      ctx.fillRect(x - 8, hz - 38, 16, 9); ctx.fillRect(x - 6.5, hz - 64, 13, 9)
      ctx.fillRect(x - 7, hz - 92, 14, 10)
      if (noite) {
        const a = Math.sin(performance.now() / 700)
        ctx.fillStyle = "rgba(255,247,200,0.22)"
        ctx.beginPath(); ctx.moveTo(x, hz - 87); ctx.lineTo(x + a * 150, hz - 99); ctx.lineTo(x + a * 150, hz - 73); ctx.closePath(); ctx.fill()
        ctx.fillStyle = "#fff7d6"; ctx.fillRect(x - 4, hz - 90, 8, 6)
      }
      break
    }
    case "serra": { // pico nevado com a antena e as luzes da vila no pé
      ctx.fillStyle = shade("#31465c", luz)
      ctx.beginPath(); ctx.moveTo(x - 150, hz + 3); ctx.lineTo(x - 28, hz - 128); ctx.lineTo(x + 14, hz - 96); ctx.lineTo(x + 40, hz - 112); ctx.lineTo(x + 160, hz + 3); ctx.closePath(); ctx.fill()
      ctx.fillStyle = shade("#e8eef5", luz)
      ctx.beginPath(); ctx.moveTo(x - 28, hz - 128); ctx.lineTo(x - 50, hz - 104); ctx.lineTo(x - 34, hz - 108); ctx.lineTo(x - 20, hz - 98); ctx.lineTo(x - 6, hz - 111); ctx.closePath(); ctx.fill()
      ctx.fillStyle = shade("#94a3b8", luz); ctx.fillRect(x + 39, hz - 140, 2, 30); ctx.fillRect(x + 34, hz - 130, 12, 1.5)
      if (pisca) { ctx.fillStyle = "#ff3b30"; ctx.fillRect(x + 38, hz - 143, 4, 4) }
      if (noite) { ctx.fillStyle = "#fde68a"; for (let i = 0; i < 14; i++) ctx.fillRect(x - 90 + i * 13 + (i * 7) % 9, hz - 8 - (i * 11) % 14, 2, 2) }
      break
    }
    default: { // rodovia: cata-ventos girando
      for (let k = -1; k <= 1; k++) {
        const px = x + k * 66, alto = 78 - Math.abs(k) * 18, giro = performance.now() / 700 + k
        ctx.strokeStyle = shade("#f1f5f9", luz); ctx.lineWidth = 2.5
        ctx.beginPath(); ctx.moveTo(px, hz); ctx.lineTo(px, hz - alto)
        for (let p = 0; p < 3; p++) {
          ctx.moveTo(px, hz - alto)
          ctx.lineTo(px + Math.cos(giro + p * 2.094) * alto * 0.36, hz - alto + Math.sin(giro + p * 2.094) * alto * 0.36)
        }
        ctx.stroke()
      }
    }
  }
}
