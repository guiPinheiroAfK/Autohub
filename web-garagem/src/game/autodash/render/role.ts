// AutoDash — render/role.ts. HUD do rolê e do modo foto (modes/role.ts).
import { type AutoDashEngine, W, H } from "../engine"

const FONTE = "'Space Grotesk', 'Segoe UI', sans-serif"

/** Rolê andando: só uma dica discreta, sem placar nem relógio. */
export function renderHudRole(eng: AutoDashEngine) {
  const ctx = eng.ctx
  ctx.textAlign = "left"
  ctx.font = `bold 12px ${FONTE}`
  ctx.fillStyle = "rgba(248,250,252,0.55)"
  ctx.fillText("ROLÊ  ·  [V] FOTO  ·  [ESC] PAUSA", 14, H - 14)
}

/** Modo foto: nada de HUD, só as dicas das teclas (somem se a câmera já mexeu) e o aviso de foto salva. */
export function renderFotoHud(eng: AutoDashEngine) {
  const f = eng.foto
  if (!f) return
  const ctx = eng.ctx
  ctx.textAlign = "center"
  if (f.x === 0 && f.h === 0) {
    ctx.font = `bold 15px ${FONTE}`
    ctx.fillStyle = "rgba(0,0,0,0.5)"
    ctx.fillRect(W / 2 - 250, 14, 500, 30)
    ctx.fillStyle = "#f8fafc"
    ctx.fillText("A D  lado   ·   W S  altura   ·   ENTER  salvar PNG   ·   V  voltar", W / 2, 35)
  }
  if (f.avisoT > 0) {
    ctx.font = `900 26px ${FONTE}`
    ctx.fillStyle = `rgba(74,222,128,${Math.min(1, f.avisoT)})`
    ctx.fillText(f.aviso, W / 2, 60)
  }
  ctx.textAlign = "left"
}
