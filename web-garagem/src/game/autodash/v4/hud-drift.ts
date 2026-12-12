// AutoDash V4 — HUD do modo Drift (drift.ts), na mesma escala do HUD de sempre (960×540) e no
// mesmo lugar do placar do Trânsito: pontos, volta n/3, a sequência em andamento com o
// multiplicador e o ângulo, o "+1.240 x3" (ou "PERDEU") de cada sequência e o placar no fim.
import { DRIFT, type Drift, type RecordeDrift } from "./drift"

const pts = (n: number) => Math.round(n).toLocaleString("pt-BR")
const seg = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, "0").replace(".", ",")}`

export interface EstadoDrift {
  /** A última linha do placar final: o que Enter e Esc fazem (vazia no toque, que tem botão). */
  rodape: string
  drift: Drift
  /** O recorde de antes desta prova (null sem recorde). */
  recorde: RecordeDrift | null
  /** Esta prova bateu o recorde. */
  novo: boolean
  /** Relógio do mundo (o último resultado fica 1,2 s na tela). */
  t: number
  /** O piloto de drift está dirigindo (tecla 3); `bot` pegou o carro nesta prova (não vale recorde). */
  piloto?: boolean
  bot?: boolean
  /** Dano de 0 a 1 (1: quebrou), ou null com o dano desligado. */
  dano?: number | null
}

export function desenharDrift(x: CanvasRenderingContext2D, W: number, H: number, e: EstadoDrift) {
  const s = H / 540, L = W / s, d = e.drift
  x.save(); x.scale(s, s)
  x.textAlign = "center"; x.textBaseline = "alphabetic"
  x.shadowColor = "rgba(0,0,0,.7)"; x.shadowBlur = 6
  const y = 108
  x.font = "bold 30px ui-monospace, monospace"; x.fillStyle = "#c084fc"
  x.fillText(pts(d.pontos), L / 2, y)
  x.font = "bold 11px system-ui"; x.fillStyle = "#e5e7eb"
  const volta = Math.min(DRIFT.voltas, d.voltas.length + 1)
  x.fillText(`DRIFT · VOLTA ${volta}/${DRIFT.voltas}${e.recorde ? ` · RECORDE ${pts(e.recorde.pontos)}` : ""}`, L / 2, y + 16)
  // o piloto de drift (tecla 3): quem dirige agora, e se a prova ainda vale recorde
  if (!d.fim) {
    x.font = "bold 10px system-ui"; x.fillStyle = e.piloto ? "#facc15" : "rgba(229,231,235,.6)"
    x.fillText(e.piloto ? "PILOTO DE DRIFT DIRIGINDO · 3 DEVOLVE O CARRO" : e.bot ? "O PILOTO DIRIGIU: ESTA PROVA NÃO VALE RECORDE · ENTER RECOMEÇA" : "3 · VER O PILOTO DE DRIFT FAZER A VOLTA", L / 2, y + 86)
  }
  if (e.dano != null && !d.fim) {
    x.shadowBlur = 0; x.fillStyle = "rgba(0,0,0,.45)"; x.fillRect(L / 2 - 60, y + 92, 120, 5)
    x.fillStyle = e.dano < 0.4 ? "#4ade80" : e.dano < 0.75 ? "#facc15" : "#ef4444"; x.fillRect(L / 2 - 60, y + 92, 120 * (1 - e.dano), 5)
    x.shadowBlur = 6; x.font = "bold 10px system-ui"; x.fillStyle = "#e5e7eb"; x.fillText("CARRO", L / 2, y + 109)
  }
  // a sequência em andamento: pontos, multiplicador e o ângulo de agora
  if (d.atual > 0 && !d.fim) {
    x.font = "bold 20px ui-monospace, monospace"; x.fillStyle = "#f0abfc"
    x.fillText(`+${pts(d.atual)}  x${d.mult}`, L / 2, y + 42)
    x.font = "bold 11px system-ui"; x.fillStyle = "#e5e7eb"
    x.fillText(`${Math.round(d.angulo)}°`, L / 2, y + 58)
    // a barra do próximo degrau do multiplicador
    x.shadowBlur = 0
    x.fillStyle = "rgba(0,0,0,.45)"; x.fillRect(L / 2 - 60, y + 64, 120, 5)
    x.fillStyle = "#c084fc"; x.fillRect(L / 2 - 60, y + 64, d.mult >= DRIFT.multMax ? 120 : 120 * Math.min(1, d.deLado / DRIFT.multCada), 5)
    x.shadowBlur = 6
  }
  // 360: um instante no meio da tela
  if (d.ultimoGiro !== null && e.t - d.ultimoGiro < 1.2) {
    const ig = e.t - d.ultimoGiro
    x.globalAlpha = Math.max(0, 1 - ig / 1.2)
    x.font = "bold 34px system-ui"; x.fillStyle = "#facc15"; x.textAlign = "center"
    x.fillText(d.atual > 0 ? "360!  +1 no multiplicador" : "360!", L / 2, 190 - ig * 20)
    x.globalAlpha = 1
  }
  // a última sequência, subindo e sumindo
  const u = d.ultimo, idade = u ? e.t - u.t : Infinity
  if (u && idade < 1.2 && !d.fim) {
    x.globalAlpha = 1 - idade / 1.2
    x.font = "bold 26px system-ui"; x.fillStyle = u.perdeu ? "#f87171" : "#c084fc"
    x.fillText(u.perdeu ? `PERDEU ${pts(u.pontos)}` : `+${pts(u.pontos)}  x${u.mult}`, L / 2, 230 - idade * 30)
    x.globalAlpha = 1
  }
  if (d.fim) placarFinal(x, L, e)
  x.restore()
}

function placarFinal(x: CanvasRenderingContext2D, L: number, e: EstadoDrift) {
  const d = e.drift, w = 360, h = 190, px = L / 2 - w / 2, py = 190
  x.shadowBlur = 0
  x.fillStyle = "rgba(0,0,0,.72)"; x.fillRect(px, py, w, h)
  x.fillStyle = "#c084fc"; x.fillRect(px, py, w, 3)
  x.textAlign = "center"; x.fillStyle = e.novo ? "#4ade80" : "#fff"; x.font = "bold 18px system-ui"
  x.fillText(e.novo ? "NOVO RECORDE!" : d.quebrou ? "O CARRO QUEBROU" : "FIM DO DRIFT", L / 2, py + 30)
  x.font = "bold 40px ui-monospace, monospace"; x.fillStyle = "#c084fc"
  x.fillText(pts(d.pontos), L / 2, py + 76)
  x.font = "13px system-ui"; x.fillStyle = "#e5e7eb"
  x.fillText(`${d.sequencias} sequência${d.sequencias === 1 ? "" : "s"} · maior ${pts(d.maior)} · ${d.perdidas} perdida${d.perdidas === 1 ? "" : "s"}`, L / 2, py + 104)
  x.fillText(`${d.voltas.length} volta${d.voltas.length === 1 ? "" : "s"} em ${seg(d.voltas.reduce((a, b) => a + b, 0))}`, L / 2, py + 124)
  if (e.recorde && !e.novo) x.fillText(`Recorde: ${pts(e.recorde.pontos)} pontos`, L / 2, py + 144)
  x.fillStyle = "rgba(229,231,235,.75)"; x.font = "12px system-ui"
  x.fillText(e.rodape, L / 2, py + 174)
}
