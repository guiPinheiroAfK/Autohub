// AutoDash V4 — os sinais no painel (sinais.ts): setas verdes, farol azul e a buzina, embaixo no
// meio e só enquanto ligados, na mesma escala 960×540 do HUD.
import { type Sinais, pisca } from "./sinais"

export function desenharSinais(x: CanvasRenderingContext2D, W: number, H: number, s: Sinais, t: number) {
  if (!s.buzina && !s.farol && !s.alerta && !s.seta) return
  const e = H / 540, meio = W / e / 2, y = 516, aceso = pisca(t)
  x.save(); x.scale(e, e)
  const seta = (lado: -1 | 1) => {
    if (!s.alerta && s.seta !== lado) return
    const px = meio - lado * 46
    x.fillStyle = aceso ? "#22c55e" : "rgba(34,197,94,.25)"
    x.beginPath(); x.moveTo(px - lado * 15, y); x.lineTo(px, y - 12); x.lineTo(px, y - 5); x.lineTo(px + lado * 13, y - 5); x.lineTo(px + lado * 13, y + 5); x.lineTo(px, y + 5); x.lineTo(px, y + 12)
    x.closePath(); x.fill()
  }
  seta(1); seta(-1)
  x.textAlign = "center"; x.textBaseline = "middle"; x.font = "bold 11px system-ui"
  if (s.farol) { x.fillStyle = "#60a5fa"; x.fillText("FAROL", meio, y - (s.buzina ? 7 : 0)) }
  if (s.buzina) { x.fillStyle = "#facc15"; x.fillText("BUZINA", meio, y + (s.farol ? 7 : 0)) }
  x.restore()
}
