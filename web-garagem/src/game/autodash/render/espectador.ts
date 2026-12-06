// AutoDash — render/espectador.ts. Faixa de quem está sendo assistido
// (regras em modes/espectador.ts). O placar da corrida continua em race-hud.ts.
import { type AutoDashEngine, W, H } from "../engine"
import { glass, pill, arrowBtn } from "../ui/widgets"
import { alvoDoEspectador, trocarAlvo, verResultado } from "../modes/espectador"

export function renderEspectador(eng: AutoDashEngine) {
  const r = alvoDoEspectador(eng)
  if (!r || !eng.race) return
  const ctx = eng.ctx
  const FONTE = "'Space Grotesk', 'Segoe UI', sans-serif"
  glass(eng, W / 2 - 170, 14, 340, 62, 12)
  ctx.textAlign = "center"
  ctx.fillStyle = "rgba(248,250,252,0.6)"
  ctx.font = `bold 11px ${FONTE}`
  ctx.fillText("VOCÊ CHEGOU · ASSISTINDO", W / 2, 34)
  ctx.fillStyle = r.cor
  ctx.font = `900 24px ${FONTE}`
  const posicao = eng.race.grid().findIndex((g) => g.id === r.id) + 1
  ctx.fillText(`${posicao}º  ${r.nome}`, W / 2, 62)
  ctx.textAlign = "left"
  arrowBtn(eng, W / 2 - 228, 22, -1, () => trocarAlvo(eng, -1))
  arrowBtn(eng, W / 2 + 182, 22, 1, () => trocarAlvo(eng, 1))
  // velocidade, volta e o botão ficam no canto do conta-giros (que some): no meio tapavam o carro
  glass(eng, W - 250, H - 104, 232, 90, 12)
  ctx.textAlign = "center"
  ctx.fillStyle = "#f8fafc"
  ctx.font = `bold 15px ${FONTE}`
  ctx.fillText(`${Math.round(r.v)} km/h · volta ${Math.min(r.lap + 1, eng.race.cfg.voltas)}/${eng.race.cfg.voltas}`, W - 134, H - 76)
  ctx.textAlign = "left"
  pill(eng, "VER RESULTADO  [ENTER]", W - 238, H - 58, 208, () => verResultado(eng), { h: 34, font: 13 })
}
