// AutoDash — render/drift.ts. HUD, painel do lobby e resultado do modo drift
// (regras em modes/drift.ts).
import { type AutoDashEngine, W, H } from "../engine"
import { glass, pill } from "../ui/widgets"
import { DRIFTMODO, lerRecordeDrift, medalhaDrift, metasDrift, multDaCorrente, PISTA_DRIFT } from "../modes/drift"
import { correrDrift } from "../modes/corridas"
import { abrirRaceLobby } from "../modes/race"
import { circuitById } from "../world/circuits"

const FONTE = "'Space Grotesk', 'Segoe UI', sans-serif"
const ROSA = "#ff2e88"
const CORES: Record<string, string> = { OURO: "#fde047", PRATA: "#e2e8f0", BRONZE: "#d97706" }

function texto(eng: AutoDashEngine, s: string, x: number, y: number, cor: string, tam: number, peso = "bold", alinha: CanvasTextAlign = "left") {
  const ctx = eng.ctx
  ctx.fillStyle = cor
  ctx.font = `${peso} ${tam}px ${FONTE}`
  ctx.textAlign = alinha
  ctx.fillText(s, x, y)
  ctx.textAlign = "left"
}

const milhar = (n: number) => Math.round(n).toLocaleString("pt-BR")

/** Placar à esquerda; corrente (multiplicador e janela) e aviso de zona no alto. */
export function renderHudDrift(eng: AutoDashEngine) {
  const d = eng.driftModo, r = eng.race
  if (!d || !r) return
  const ctx = eng.ctx
  const x = 14, y = 88
  glass(eng, x, y, 208, 112, 10)
  texto(eng, `VOLTA ${Math.min(r.lap + 1, r.cfg.voltas)}/${r.cfg.voltas}`, x + 12, y + 20, "rgba(248,250,252,0.6)", 11)
  texto(eng, milhar(d.total), x + 12, y + 54, "#f8fafc", 32, "900")
  texto(eng, `melhor drift  ${milhar(d.melhor)}`, x + 12, y + 76, ROSA, 13)
  const proxima = [...metasDrift(r.cfg.voltas)].reverse().find((m) => d.total < m.pontos)
  texto(eng, proxima ? `${proxima.nome.toLowerCase()}  ${milhar(proxima.pontos)}` : "ouro conquistado", x + 12, y + 98, proxima ? CORES[proxima.nome] : CORES.OURO, 13)

  // corrente: multiplicador grande e um anel com o que resta da janela
  const ativo = d.cadeia > 0 || eng.driftPts > 0
  if (ativo && !r.finished) {
    // ao lado do "DRIFT N" que o hud.ts escreve no meio da tela
    const mult = multDaCorrente(d), cx = W / 2 + 128, cy = 112
    const frac = eng.driftPts > 0 ? 1 : Math.max(0, d.janela / DRIFTMODO.janela)
    ctx.lineWidth = 4
    ctx.strokeStyle = "rgba(248,250,252,0.18)"
    ctx.beginPath(); ctx.arc(cx, cy, 26, 0, Math.PI * 2); ctx.stroke()
    ctx.strokeStyle = frac > 0.3 ? ROSA : "#f87171"
    ctx.beginPath(); ctx.arc(cx, cy, 26, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac); ctx.stroke()
    texto(eng, `×${mult}`, cx, cy + 9, mult >= DRIFTMODO.multMax ? "#fde047" : "#f8fafc", 26, "900", "center")
    texto(eng, "CORRENTE", cx, cy + 46, "rgba(248,250,252,0.55)", 10, "bold", "center")
  }
  if (d.naZona && !r.finished) {
    const pulso = 0.75 + 0.25 * Math.sin(performance.now() / 160)
    ctx.globalAlpha = pulso
    texto(eng, `ZONA DE DRIFT  ×${DRIFTMODO.zonaK}`, W / 2, 190, ROSA, 18, "900", "center")
    ctx.globalAlpha = 1
  }
}

/** Painel do lobby: o circuito e as metas de medalha. */
export function painelDrift(eng: AutoDashEngine, px: number, py: number) {
  const ctx = eng.ctx, pw = 244, ph = 338, cx = px + pw / 2
  const def = circuitById(PISTA_DRIFT)
  glass(eng, px, py, pw, ph, 14)
  ctx.textAlign = "center"
  ctx.fillStyle = "#f8fafc"
  ctx.font = `bold 15px ${FONTE}`
  ctx.fillText(def?.nome ?? "Drift", cx, py + 34)
  ctx.fillStyle = "rgba(248,250,252,0.6)"
  ctx.font = `12px ${FONTE}`
  ;["[Shift] com o volante virado", "encadeie: cada drift seguido", "sobe o ×  (até ×5)", "grama ou batida zera a corrente", "zona rosa vale em dobro"]
    .forEach((l, i) => ctx.fillText(l, cx, py + 68 + i * 20))
  metasDrift(eng.raceVoltas).forEach((m, k) => {
    ctx.fillStyle = CORES[m.nome]
    ctx.font = `bold 14px ${FONTE}`
    ctx.fillText(`${m.nome}  ${milhar(m.pontos)}`, cx, py + 190 + k * 24)
  })
  ctx.fillStyle = "rgba(248,250,252,0.75)"
  ctx.fillText(`SEU MELHOR: ${milhar(lerRecordeDrift(PISTA_DRIFT, eng.cfg.carIdx, eng.raceVoltas)) || "—"}`, cx, py + 298)
  ctx.textAlign = "left"
}

export function renderResultadoDrift(eng: AutoDashEngine) {
  const d = eng.driftModo, r = eng.race
  texto(eng, "DRIFT", W / 2, 74, ROSA, 40, "900", "center")
  if (!d || !r) return
  texto(eng, circuitById(d.pista)?.nome ?? "", W / 2, 104, "rgba(248,250,252,0.65)", 15, "bold", "center")
  const medalha = medalhaDrift(d.total, r.cfg.voltas)
  texto(eng, milhar(d.total), W / 2, 176, "#f8fafc", 60, "900", "center")
  texto(eng, medalha ? `MEDALHA DE ${medalha}` : "sem medalha desta vez", W / 2, 210, medalha ? CORES[medalha] : "rgba(248,250,252,0.55)", 20, "bold", "center")
  if (d.recorde) texto(eng, "NOVO RECORDE", W / 2, 236, "#4ade80", 14, "bold", "center")
  else if (d.anterior > 0) texto(eng, `seu recorde: ${milhar(d.anterior)}`, W / 2, 236, "rgba(248,250,252,0.55)", 14, "bold", "center")
  const linhas: [string, string][] = [
    ["melhor drift", milhar(d.melhor)],
    ["corrente máxima", `×${d.multMaximo}`],
    ["correntes perdidas", `${d.quebras}`],
  ]
  linhas.forEach(([rot, v], i) => {
    texto(eng, rot, W / 2 - 110, 290 + i * 26, "rgba(248,250,252,0.55)", 14, "")
    texto(eng, v, W / 2 + 110, 290 + i * 26, "#f8fafc", 15, "bold", "right")
  })
  const metas = metasDrift(r.cfg.voltas).map((m) => `${m.nome.toLowerCase()} ${milhar(m.pontos)}`).join("   ")
  texto(eng, metas, W / 2, H - 76, "rgba(248,250,252,0.55)", 13, "", "center")
  pill(eng, "DE NOVO  [ENTER]", W / 2 - 230, H - 56, 220, () => correrDrift(eng), { primary: true, h: 42, font: 16 })
  pill(eng, "LOBBY", W / 2 + 10, H - 56, 220, () => abrirRaceLobby(eng), { h: 42, font: 16 })
}
