// AutoDash — render/race-hud.ts. Extraído de engine.ts (refactor sem mudança de comportamento).
import { AutoDashEngine, W, H } from "../engine"
import { KMH2UPS } from "../data"
import { renderHudTempo } from "./contrarrelogio"
import { renderHudDrift } from "./drift"
import { renderHudRally } from "./rally"
import { renderHudRole } from "./role"
import { glass } from "../ui/widgets"

export function renderRaceHud(eng: AutoDashEngine) {
  const r = eng.race
  if (!r) return
  const ctx = eng.ctx
  if (r.regra === "tempo") { renderHudTempo(eng); return }
  if (r.regra === "drift") { renderHudDrift(eng); return }
  if (r.regra === "rally") { renderHudRally(eng); return }
  if (r.regra === "role") { renderHudRole(eng); return }
  const grid = r.grid()
  const bw = 208, bh = 56 + grid.length * 22
  const bx = 14, by = 88
  glass(eng, bx, by, bw, bh, 10)

  // VOLTA e POSIÇÃO em tamanho grande: são as duas informações que o piloto
  // consulta de relance, não dá pra deixar como linha miúda de cabeçalho
  const ultima = r.lap === r.cfg.voltas - 1
  ctx.fillStyle = "rgba(248,250,252,0.5)"
  ctx.font = "bold 10px 'Space Grotesk', 'Segoe UI', sans-serif"
  const sprint = r.regra === "sprint"
  ctx.fillText(sprint ? "FALTAM" : r.regra === "eliminacao" ? "RODADA" : "VOLTA", bx + 12, by + 18)
  ctx.fillStyle = ultima && !sprint ? "#ef4444" : "#f8fafc"
  ctx.font = "bold 26px 'Space Grotesk', 'Segoe UI', sans-serif"
  if (sprint) {
    const km = Math.max(0, eng.trackLen - r.dist) / (KMH2UPS * 3600)
    ctx.fillText(`${km.toFixed(2).replace(".", ",")} km`, bx + 12, by + 42)
  } else {
    ctx.fillText(`${Math.min(r.lap + 1, r.cfg.voltas)}`, bx + 12, by + 42)
    ctx.fillStyle = "rgba(248,250,252,0.55)"
    ctx.font = "bold 15px 'Space Grotesk', 'Segoe UI', sans-serif"
    ctx.fillText(`/${r.cfg.voltas}`, bx + 34, by + 42)
  }
  // eliminação: o aviso mais importante da prova
  if (r.regra === "eliminacao" && r.fora === undefined && !r.finished) {
    const vivos = grid.filter((g) => g.fora === undefined)
    if (vivos.length > 1 && vivos[vivos.length - 1].eu && Math.floor(performance.now() / 300) % 2 === 0) {
      ctx.textAlign = "center"; ctx.fillStyle = "#ef4444"; ctx.font = "900 22px 'Space Grotesk', 'Segoe UI', sans-serif"
      ctx.fillText("VOCÊ É O ÚLTIMO!", W / 2, H * 0.24); ctx.textAlign = "left"
    }
  }
  ctx.textAlign = "right"
  ctx.fillStyle = "rgba(248,250,252,0.5)"
  ctx.font = "bold 10px 'Space Grotesk', 'Segoe UI', sans-serif"
  ctx.fillText("POSIÇÃO", bx + bw - 12, by + 18)
  ctx.fillStyle = "#fde047"
  ctx.font = "bold 26px 'Space Grotesk', 'Segoe UI', sans-serif"
  ctx.fillText(`${r.minhaPosicao()}º`, bx + bw - 12, by + 42)
  ctx.textAlign = "left"
  let y = by + 68
  for (let i = 0; i < grid.length; i++) {
    const g = grid[i]
    // bolinha na cor do rival: mesma do mapa e da faixa no teto dele
    if (!g.eu && g.cor) {
      ctx.fillStyle = g.cor
      ctx.beginPath(); ctx.arc(bx + 17, y - 4, 3.2, 0, Math.PI * 2); ctx.fill()
    }
    ctx.fillStyle = g.eu ? "#fde047" : g.crashed ? "rgba(248,113,113,0.85)" : "rgba(248,250,252,0.75)"
    ctx.font = `${g.eu ? "bold " : ""}13px 'Space Grotesk', 'Segoe UI', sans-serif`
    ctx.fillText(`${i + 1}. ${g.nome}${g.finished ? " ✓" : ""}`, bx + (g.eu ? 12 : 25), y)
    ctx.textAlign = "right"
    ctx.fillText(g.fora !== undefined ? "fora" : sprint ? "" : `v${g.lap + 1}`, bx + bw - 12, y)
    ctx.textAlign = "left"
    y += 22
  }
}
