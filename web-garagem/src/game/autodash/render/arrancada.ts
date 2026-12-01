// AutoDash — render/arrancada.ts. HUD, luz de troca, resultado e cartão do lobby
// da arrancada (regras em modes/arrancada.ts).
import { type AutoDashEngine, W, H } from "../engine"
import { glass, pill } from "../ui/widgets"
import { rr } from "./primitives"
import { ARRANCADA, NIVEIS, giroIdeal, recordes, chaveRecorde, UNIDADES_POR_KM } from "../modes/arrancada"
import { startRace, abrirRaceLobby } from "../modes/race"
import { motorDe, faixa, fracGiro } from "../physics/motores"
import { nMarchas } from "../physics/cambio"
import { CARS } from "../data"
import { clamp } from "../math"

const FONTE = "'Space Grotesk', 'Segoe UI', sans-serif"
const seg = (s: number | null) => (s === null ? "—" : `${s.toFixed(3).replace(".", ",")} s`)
const CORES_NOTA = { PERFEITA: "#4ade80", BOA: "#a3e635", CEDO: "#38bdf8", TARDE: "#fb923c" }

function texto(eng: AutoDashEngine, s: string, x: number, y: number, cor: string, tam: number, peso = "bold") {
  const ctx = eng.ctx
  ctx.fillStyle = cor
  ctx.font = `${peso} ${tam}px ${FONTE}`
  ctx.textAlign = "center"
  ctx.fillText(s, x, y)
  ctx.textAlign = "left"
}

/** Fileira de luzes: `acesas` de 0 a 1; `cor` fixa quando é hora de agir. */
function luzes(eng: AutoDashEngine, y: number, acesas: number, cor: string | null) {
  const ctx = eng.ctx, n = 11, passo = 24
  for (let i = 0; i < n; i++) {
    const on = i < Math.round(acesas * n)
    ctx.fillStyle = cor ?? (on ? (i < 6 ? "#4ade80" : "#facc15") : "rgba(148,163,184,0.25)")
    ctx.beginPath(); ctx.arc(W / 2 + (i - (n - 1) / 2) * passo, y, 8, 0, Math.PI * 2); ctx.fill()
  }
}

export function renderArrancada(eng: AutoDashEngine) {
  const a = eng.arrancada!
  const ctx = eng.ctx
  if (eng.state === "countdown") { // o topo é do semáforo
    if (eng.partidaT <= 0) barraDaLargada(eng, false)
    return
  }
  // pista: você (azul) e o rival (laranja) até a linha
  const bx = W / 2 - 190, by = 10, bw = 380
  glass(eng, bx, by, bw, 70, 12)
  texto(eng, `ARRANCADA ${a.metros} m  ·  ${NIVEIS[a.nivel].nome}`, W / 2, by + 20, "rgba(248,250,252,0.65)", 11)
  texto(eng, seg(a.tempo ?? (a.queimou ? 0 : a.t)), W / 2, by + 40, "#f8fafc", 18)
  const x0 = bx + 20, larg = bw - 40, total = (a.metros / 1000) * UNIDADES_POR_KM
  ctx.fillStyle = "rgba(255,255,255,0.15)"; rr(ctx, x0, by + 52, larg, 6, 3)
  ctx.fillStyle = "#f8fafc"; ctx.fillRect(x0 + larg - 2, by + 47, 3, 16)
  const meu = (eng.km - a.km0) * UNIDADES_POR_KM
  for (const [d, cor, dy] of [[a.rival.d, "#fb923c", 52], [meu, "#38bdf8", 58]] as const) {
    ctx.fillStyle = cor
    ctx.beginPath(); ctx.arc(x0 + larg * clamp(d / total, 0, 1), by + dy, 5, 0, Math.PI * 2); ctx.fill()
  }

  if (a.fim && (a.queimou || a.tempo !== null || eng.speed < 1 || a.t > a.passada.tempo + ARRANCADA.espera)) { resultado(eng); return }

  if (!a.largou) { barraDaLargada(eng, true); return }
  const m = motorDe(eng)
  // luz de troca: enche chegando no ponto, azul na janela perfeita, vermelha passou
  if (eng.gear >= 1 && eng.gear < nMarchas(eng) && eng.shiftT <= 0 && a.tempo === null) {
    const f = faixa(m), d = (eng.rpm - giroIdeal(eng, eng.gear)) / f
    const agora = Math.abs(d) <= ARRANCADA.perfeita
    const passou = d > ARRANCADA.perfeita
    const pisca = Math.floor(performance.now() / 70) % 2 === 0
    luzes(eng, 108, clamp(1 + d / 0.4, 0, 1), agora ? (pisca ? "#38bdf8" : "#e0f2fe") : passou ? "#ef4444" : null)
    if (agora) texto(eng, "TROQUE!", W / 2, 142, "#38bdf8", 24)
  }
  if (a.nota && a.notaT > 0) texto(eng, a.nota, W / 2, H * 0.36, CORES_NOTA[a.nota], 30)
}

/** No grid: o giro da largada (a faixa verde é a "largada perfeita") e o aviso do [E]. */
function barraDaLargada(eng: AutoDashEngine, verde: boolean) {
  const ctx = eng.ctx
  texto(eng, verde ? "SOLTE! [E]" : "dê TOQUES no [W] até o ponteiro ficar no verde · [E] só na luz verde", W / 2, 162, verde ? "#4ade80" : "#fde047", verde ? 34 : 16)
  const gx = W / 2 - 130, gy = 178, gw = 260
  ctx.fillStyle = "rgba(148,163,184,0.28)"; rr(ctx, gx, gy, gw, 12, 6)
  ctx.fillStyle = "rgba(74,222,128,0.65)"; ctx.fillRect(gx + gw * 0.386, gy, gw * (0.771 - 0.386), 12)
  ctx.fillStyle = "#f8fafc"; ctx.fillRect(gx + gw * clamp(fracGiro(motorDe(eng), eng.rpm), 0, 1) - 2, gy - 4, 4, 20)
}

function resultado(eng: AutoDashEngine) {
  const a = eng.arrancada!
  const x = W / 2 - 200, y = 96, w = 400, h = 320
  glass(eng, x, y, w, h, 16)
  glass(eng, x, y, w, h, 16) // duas camadas: o resultado precisa ler por cima da pista
  const titulo = a.fim === "venceu" ? "VOCÊ VENCEU!" : a.fim === "queimou" ? "QUEIMOU A LARGADA" : "PERDEU"
  texto(eng, titulo, W / 2, y + 42, a.fim === "venceu" ? "#fde047" : "#f87171", 28, "900")
  const linhas: [string, string][] = [
    ["Seu tempo", seg(a.tempo)],
    [`Rival (${NIVEIS[a.nivel].nome})`, seg(a.passada.tempo)],
    ["Reação", seg(a.reacao)],
    ["0–100 km/h", seg(a.t100)],
    ["Velocidade na linha", a.tempo === null ? "—" : `${Math.round(a.vFinal)} km/h`],
    ["Trocas perfeitas", `${a.perfeitas} de ${a.trocas}`],
    ["Recorde", a.novoRecorde ? "NOVO!" : seg(a.recorde)],
  ]
  linhas.forEach(([rot, val], i) => {
    const ly = y + 82 + i * 26
    eng.ctx.fillStyle = "rgba(248,250,252,0.6)"; eng.ctx.font = `14px ${FONTE}`
    eng.ctx.fillText(rot, x + 34, ly)
    eng.ctx.fillStyle = val === "NOVO!" ? "#4ade80" : "#f8fafc"; eng.ctx.font = `bold 15px ${FONTE}`
    eng.ctx.textAlign = "right"; eng.ctx.fillText(val, x + w - 34, ly); eng.ctx.textAlign = "left"
  })
  pill(eng, "DE NOVO  [ENTER]", x + 24, y + h - 52, 170, () => { eng.audio.ui(); startRace(eng) }, { primary: true, h: 36 })
  pill(eng, "LOBBY  [ESC]", x + w - 194, y + h - 52, 170, () => abrirRaceLobby(eng), { h: 36 })
}

/** Painel da direita do lobby no modo arrancada: como jogar e os seus recordes. */
export function painelArrancada(eng: AutoDashEngine, px: number, py: number, pw: number, ph: number) {
  glass(eng, px, py, pw, ph, 14)
  const cx = px + pw / 2
  texto(eng, "COMO JOGAR", cx, py + 26, "rgba(248,250,252,0.5)", 10)
  const passos = ["1. Toques no [W]: ponteiro", "na faixa verde da barra.", "2. Aperte [E] no VERDE.", "Antes disso, queimou.", "3. Troque com [E] quando", "as luzes ficarem azuis.", "4. Um tiro de nitro [ESPAÇO]."]
  passos.forEach((p, i) => texto(eng, p, cx, py + 54 + i * 20, "rgba(248,250,252,0.8)", 13, ""))
  texto(eng, `SEUS RECORDES · ${CARS[eng.cfg.carIdx].name}`, cx, py + 232, "rgba(248,250,252,0.5)", 10)
  const r = recordes()
  ARRANCADA.distancias.forEach((m, i) => {
    texto(eng, `${m} m:  ${seg(r[chaveRecorde(eng.cfg.carIdx, m)] ?? null)}`, cx, py + 258 + i * 24, "#f8fafc", 15)
  })
  texto(eng, "O rival usa o mesmo carro.", cx, py + ph - 22, "rgba(248,250,252,0.5)", 12, "italic")
}
