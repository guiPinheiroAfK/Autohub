// AutoDash V4 — HUD do Trânsito na rodovia (trafego.ts), por cima do HUD de sempre e na mesma
// escala (960×540): pontos e km, o estágio do trânsito, o combo com a barra do tempo que sobra,
// o aviso de contramão (x2), o "QUASE! +400 x2" de cada passagem raspando, o aviso de trânsito
// mais bravo e, na batida, o placar final.
import { PLACAR, type Placar, type RecordeTransito, type Via } from "./trafego"

const pts = (n: number) => Math.round(n).toLocaleString("pt-BR")
const seg = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0").replace(".", ",")}`
const km = (m: number) => (m / 1000).toFixed(1).replace(".", ",")

export interface EstadoTransito {
  placar: Placar
  /** O recorde de antes desta corrida (null sem recorde). */
  recorde: RecordeTransito | null
  /** Esta corrida bateu o recorde. */
  novo: boolean
  /** Relógio do mundo (os avisos ficam um tempo na tela). */
  t: number
  /** O jogador está na contramão agora. */
  contramao: boolean
  /** Na expressa a batida zera a rodada: o HUD mostra a melhor e o "BATEU! -12.345". */
  via: Via
}

export function desenharTransito(x: CanvasRenderingContext2D, W: number, H: number, e: EstadoTransito) {
  const s = H / 540, L = W / s, pl = e.placar
  x.save(); x.scale(s, s)
  x.textAlign = "center"; x.textBaseline = "alphabetic"
  x.shadowColor = "rgba(0,0,0,.7)"; x.shadowBlur = 6
  // pontos, km e o estágio, logo abaixo do retrovisor (que ocupa o alto do meio até ~78)
  const y = 108, est = PLACAR.estagios[pl.estagio]
  x.font = "bold 30px ui-monospace, monospace"; x.fillStyle = "#fde047"
  x.fillText(`${pts(pl.pontos)}`, L / 2, y)
  x.font = "bold 11px system-ui"; x.fillStyle = "#e5e7eb"
  const melhor = e.via === "expressa" && pl.melhorRodada > pl.pontos ? ` · MELHOR ${pts(pl.melhorRodada)}` : ""
  x.fillText(`PONTOS · ${km(pl.m)} km${melhor}${e.recorde ? ` · RECORDE ${pts(e.recorde.pontos)}` : ""}`, L / 2, y + 16)
  x.fillStyle = est.cor
  x.fillText(`TRÂNSITO ${est.nome}`, L / 2, y + 30)
  // combo: o multiplicador e quanto tempo falta para o próximo QUASE
  let yc = y + 52
  if (pl.combo > 0 && !pl.fim) {
    x.font = "bold 16px system-ui"; x.fillStyle = "#fb923c"
    x.fillText(`COMBO x${pl.combo + 1}`, L / 2, yc)
    x.shadowBlur = 0
    x.fillStyle = "rgba(0,0,0,.45)"; x.fillRect(L / 2 - 60, yc + 6, 120, 5)
    x.fillStyle = "#fb923c"; x.fillRect(L / 2 - 60, yc + 6, 120 * Math.max(0, pl.comboT / PLACAR.janela), 5)
    x.shadowBlur = 6
    yc += 26
  }
  if (e.contramao && !pl.fim) {
    const pisca = Math.floor(e.t * 3) % 2 === 0
    x.font = "bold 16px system-ui"; x.fillStyle = pisca ? "#ef4444" : "#fca5a5"
    x.fillText(`CONTRAMÃO · PONTOS x${PLACAR.contramao}`, L / 2, yc)
  }
  // o último QUASE, subindo e sumindo
  const u = pl.ultimo, idade = u ? e.t - u.t : Infinity
  if (u && idade < 1.2 && !pl.fim) {
    x.globalAlpha = 1 - idade / 1.2
    x.font = "bold 26px system-ui"; x.fillStyle = u.contra ? "#f87171" : "#fde047"
    x.fillText(`${u.raspou ? "RASPOU! " : u.contra ? "NA CARA! " : "QUASE! "}+${pts(u.pontos)}  x${u.mult}`, L / 2, 236 - idade * 30)
    x.globalAlpha = 1
  }
  // expressa: bateu, a rodada zerou (a corrida segue)
  const z = pl.zerou, iz = z ? e.t - z.t : Infinity
  if (z && iz < 2) {
    x.globalAlpha = Math.min(1, (2 - iz) * 2)
    x.font = "bold 28px system-ui"; x.fillStyle = "#ef4444"
    x.fillText(z.pontos > 0 ? `BATEU!  -${pts(z.pontos)}` : "BATEU!", L / 2, 250)
    x.globalAlpha = 1
  }
  // o trânsito ficou mais bravo
  const a = pl.aviso, ia = a ? e.t - a.t : Infinity
  if (a && ia < 2.2 && !pl.fim) {
    x.globalAlpha = Math.min(1, (2.2 - ia) * 2)
    x.font = "bold 24px system-ui"; x.fillStyle = PLACAR.estagios[a.estagio].cor
    x.fillText(`TRÂNSITO ${PLACAR.estagios[a.estagio].nome}!`, L / 2, 290)
    x.globalAlpha = 1
  }
  if (pl.fim) placarFinal(x, L, e)
  x.restore()
}

function placarFinal(x: CanvasRenderingContext2D, L: number, e: EstadoTransito) {
  const pl = e.placar, w = 380, h = 210, px = L / 2 - w / 2, py = 180
  x.shadowBlur = 0
  x.fillStyle = "rgba(0,0,0,.74)"; x.fillRect(px, py, w, h)
  x.fillStyle = "#ef4444"; x.fillRect(px, py, w, 3)
  x.textAlign = "center"; x.fillStyle = e.novo ? "#4ade80" : "#f87171"; x.font = "bold 20px system-ui"
  x.fillText(e.novo ? "BATEU! · NOVO RECORDE" : "BATEU!", L / 2, py + 32)
  x.font = "bold 40px ui-monospace, monospace"; x.fillStyle = "#fde047"
  x.fillText(pts(pl.pontos), L / 2, py + 78)
  x.font = "13px system-ui"; x.fillStyle = "#e5e7eb"
  x.fillText(`${km(pl.m)} km em ${seg(pl.t)} · trânsito ${PLACAR.estagios[pl.estagio].nome.toLowerCase()}`, L / 2, py + 106)
  x.fillText(`${pl.quase} QUASE · maior combo x${pl.maiorCombo + 1} · ${Math.round(pl.contramao)} s na contramão`, L / 2, py + 126)
  if (e.recorde && !e.novo) x.fillText(`Recorde: ${pts(e.recorde.pontos)} pontos em ${km(e.recorde.km * 1000)} km`, L / 2, py + 148)
  x.fillStyle = "rgba(229,231,235,.75)"; x.font = "12px system-ui"
  x.fillText("Enter corre de novo · Esc lobby", L / 2, py + h - 14)
}
