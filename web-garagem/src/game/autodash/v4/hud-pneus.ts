// AutoDash V4 — HUD dos pneus (pneus.ts) e da pit lane (pit.ts), na mesma escala do HUD de
// sempre (960×540): o composto e quanto resta dele, à direita; e no meio, dentro da pit lane,
// o limitador, a troca e o pneu que vai entrar.
import type { Box } from "./mundo"
import { type Dano, totalDano } from "./dano"
import { PIT } from "./pit"
import { COMPOSTOS, type Pneu, fatorDoDesgaste, PNEU_GASTO } from "./pneus"

export interface EstadoPneus {
  /** Sem pneu (sala com pneus desligados e dano ligado): só o dano e a pit lane. */
  pneu?: Pneu
  box: Box
  /** A pista tem pit lane. */
  temPit: boolean
  /** Tecla que troca o pneu da parada. */
  tecla: string
  /** Depois da bandeirada: a volta de desaceleração termina no box. */
  voltaDeVolta: boolean
  /** Dano das batidas (dano.ts): o carrinho das quatro zonas ao lado do pneu. */
  dano?: Dano
}

/** Cor de uma zona: verde inteira, amarela amassada, vermelha destruída. */
const corDaZona = (v: number) => (v < 0.05 ? "#4ade80" : v < 0.5 ? "#facc15" : "#f87171")

export function desenharPneus(x: CanvasRenderingContext2D, W: number, H: number, e: EstadoPneus) {
  const s = H / 540, L = W / s
  x.save(); x.scale(s, s)
  x.shadowColor = "rgba(0,0,0,.7)"; x.shadowBlur = 6
  // o pneu: um anel na cor do composto, a letra e a barra do que resta
  const cx = L - 54, cy = 262
  x.textAlign = "center"
  if (e.pneu) {
    const c = COMPOSTOS[e.pneu.composto], resta = 1 - e.pneu.desgaste
    x.lineWidth = 6; x.strokeStyle = "#111827"; x.beginPath(); x.arc(cx, cy, 17, 0, 7); x.stroke()
    x.lineWidth = 3; x.strokeStyle = c.cor; x.beginPath(); x.arc(cx, cy, 17, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * resta); x.stroke()
    x.font = "bold 15px system-ui"; x.fillStyle = c.cor; x.textAlign = "center"; x.textBaseline = "middle"
    x.fillText(c.letra, cx, cy + 1)
    x.textBaseline = "alphabetic"
    x.font = "bold 10px system-ui"; x.fillStyle = "#e5e7eb"
    x.fillText(`${c.nome.toUpperCase()} ${Math.round(resta * 100)}%`, cx, cy + 32)
    // passou do penhasco: o aviso de que o pneu acabou
    if (e.pneu.desgaste > PNEU_GASTO.penhasco) {
      x.fillStyle = "#f87171"
      x.fillText(`ADERÊNCIA ${Math.round(fatorDoDesgaste(e.pneu.desgaste) * 100)}%`, cx, cy + 44)
    }
  }
  // o dano: um carrinho visto de cima à esquerda do pneu, cada lado na cor da sua zona
  if (e.dano) {
    const d = e.dano, dx = cx - 64, w = 14, h = 26
    x.shadowBlur = 0
    x.fillStyle = "#1f2937"; x.fillRect(dx - w / 2, cy - h / 2, w, h)
    x.fillStyle = corDaZona(d.frente); x.fillRect(dx - w / 2, cy - h / 2 - 3, w, 4)
    x.fillStyle = corDaZona(d.traseira); x.fillRect(dx - w / 2, cy + h / 2 - 1, w, 4)
    x.fillStyle = corDaZona(d.esquerda); x.fillRect(dx - w / 2 - 3, cy - h / 2, 4, h)
    x.fillStyle = corDaZona(d.direita); x.fillRect(dx + w / 2 - 1, cy - h / 2, 4, h)
    x.shadowBlur = 6
    const t = totalDano(d)
    if (t >= 0.01) { x.font = "bold 10px system-ui"; x.fillStyle = corDaZona(t); x.fillText(`DANO ${Math.round(t * 100)}%`, dx, cy + 32) }
  }

  // a pit lane, no meio
  const b = e.box, my = 168
  x.textAlign = "center"
  if (b.troca > 0) {
    x.font = "bold 22px system-ui"; x.fillStyle = "#fde047"
    const conserto = !!e.dano && totalDano(e.dano) >= 0.01
    x.fillText(`${!e.pneu ? "CONSERTANDO" : conserto ? "PNEU E CONSERTO" : "TROCANDO PNEU"} · ${b.troca.toFixed(1)} s`, L / 2, my)
    x.font = "12px system-ui"; x.fillStyle = "#e5e7eb"
    if (e.pneu) x.fillText(`entra o ${COMPOSTOS[b.trocar].nome.toLowerCase()}`, L / 2, my + 18)
  } else if (b.naPit) {
    x.font = "bold 18px system-ui"; x.fillStyle = b.limitador ? "#fb923c" : "#e5e7eb"
    x.fillText(b.limitador ? `LIMITADOR ${PIT.limite} km/h` : "PIT LANE", L / 2, my)
    x.font = "12px system-ui"; x.fillStyle = "#e5e7eb"
    x.fillText(b.trocou ? (e.pneu ? "pneu novo: siga para a saída" : "pronto: siga para a saída") : e.voltaDeVolta || !e.pneu ? "pare no box (faixa amarela)" : `pare na faixa amarela · ${e.tecla} escolhe: ${COMPOSTOS[b.trocar].nome.toUpperCase()}`, L / 2, my + 18)
  } else if (e.voltaDeVolta && e.temPit) {
    x.font = "bold 14px system-ui"; x.fillStyle = "#e5e7eb"
    x.fillText("FIM · entre na pit lane (à direita) e pare no box", L / 2, my)
  }
  x.restore()
}
