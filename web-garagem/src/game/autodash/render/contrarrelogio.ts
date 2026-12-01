// AutoDash — render/contrarrelogio.ts. HUD e resultado do contrarrelógio
// (regras em modes/contrarrelogio.ts).
import { type AutoDashEngine, W, H } from "../engine"
import { glass, pill } from "../ui/widgets"
import { formatarVolta, medalhaDe, temposDeMedalha } from "../modes/contrarrelogio"
import { correrContrarrelogio } from "../modes/corridas"
import { abrirRaceLobby } from "../modes/race"
import { circuitById } from "../world/circuits"

const FONTE = "'Space Grotesk', 'Segoe UI', sans-serif"
const CORES: Record<string, string> = { OURO: "#fde047", PRATA: "#e2e8f0", BRONZE: "#d97706" }

function texto(eng: AutoDashEngine, s: string, x: number, y: number, cor: string, tam: number, peso = "bold", alinha: CanvasTextAlign = "left") {
  const ctx = eng.ctx
  ctx.fillStyle = cor
  ctx.font = `${peso} ${tam}px ${FONTE}`
  ctx.textAlign = alinha
  ctx.fillText(s, x, y)
  ctx.textAlign = "left"
}

/** Painel à esquerda (volta, cronômetro, fantasma) e o delta grande no alto. */
export function renderHudTempo(eng: AutoDashEngine) {
  const c = eng.contrarrelogio, r = eng.race
  if (!c || !r) return
  const x = 14, y = 88
  glass(eng, x, y, 208, 106, 10)
  const valendo = r.cfg.voltas - 1
  texto(eng, c.voltas === 0 ? "AQUECIMENTO" : `VOLTA ${Math.min(c.voltas, valendo)}/${valendo}`, x + 12, y + 20, "rgba(248,250,252,0.6)", 11)
  texto(eng, formatarVolta(c.voltaT), x + 12, y + 50, "#f8fafc", 28)
  texto(eng, `fantasma  ${formatarVolta(c.fantasma?.tempo)}`, x + 12, y + 74, "#7dd3fc", 13)
  texto(eng, `última  ${formatarVolta(c.tempos.at(-1))}`, x + 12, y + 94, "rgba(248,250,252,0.7)", 13)
  if (c.delta !== null && !r.finished) {
    const atras = c.delta > 0
    texto(eng, `${atras ? "+" : "−"}${Math.abs(c.delta).toFixed(2).replace(".", ",")}`, W / 2, 112, atras ? "#f87171" : "#4ade80", 34, "900", "center")
  }
}

export function renderResultadoTempo(eng: AutoDashEngine) {
  const c = eng.contrarrelogio
  const def = c && circuitById(c.pista)
  texto(eng, "CONTRARRELÓGIO", W / 2, 74, "#7dd3fc", 40, "900", "center")
  if (!c || !def) return
  texto(eng, def.nome, W / 2, 104, "rgba(248,250,252,0.65)", 15, "bold", "center")
  const melhor = c.tempos.length ? Math.min(...c.tempos) : null
  const medalha = melhor === null ? null : medalhaDe(def, eng.cfg.carIdx, melhor)
  texto(eng, formatarVolta(melhor), W / 2, 166, "#f8fafc", 54, "900", "center")
  texto(eng, medalha ? `MEDALHA DE ${medalha}` : "sem medalha desta vez", W / 2, 198, medalha ? CORES[medalha] : "rgba(248,250,252,0.55)", 20, "bold", "center")
  if (c.recorde) texto(eng, "NOVO RECORDE · o fantasma agora é esta volta", W / 2, 224, "#4ade80", 14, "bold", "center")
  c.tempos.slice(0, 6).forEach((t, i) => {
    texto(eng, `volta ${i + 1}`, W / 2 - 90, 262 + i * 24, "rgba(248,250,252,0.55)", 14, "")
    texto(eng, formatarVolta(t), W / 2 + 90, 262 + i * 24, t === melhor ? "#4ade80" : "#f8fafc", 15, "bold", "right")
  })
  const metas = temposDeMedalha(def, eng.cfg.carIdx).map((m) => `${m.nome.toLowerCase()} ${formatarVolta(m.tempo)}`).join("   ")
  texto(eng, metas, W / 2, H - 76, "rgba(248,250,252,0.55)", 13, "", "center")
  pill(eng, "DE NOVO  [ENTER]", W / 2 - 230, H - 56, 220, () => correrContrarrelogio(eng), { primary: true, h: 42, font: 16 })
  pill(eng, "LOBBY", W / 2 + 10, H - 56, 220, () => abrirRaceLobby(eng), { h: 42, font: 16 })
}
