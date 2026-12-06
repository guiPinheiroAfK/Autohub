// AutoDash — render/rally.ts. HUD, painel do lobby e resultado do rally
// (regras em modes/rally.ts).
import { type AutoDashEngine, W, H } from "../engine"
import { glass, pill } from "../ui/widgets"
import { formatarRally, lerRally, PISTA_RALLY, RALLY, sinalDeTempo } from "../modes/rally"
import { medalhaDe, temposDeMedalha } from "../modes/contrarrelogio"
import { correrRally } from "../modes/corridas"
import { abrirRaceLobby } from "../modes/race"
import { circuitById } from "../world/circuits"

const FONTE = "'Space Grotesk', 'Segoe UI', sans-serif"
const CORES: Record<string, string> = { OURO: "#fde047", PRATA: "#e2e8f0", BRONZE: "#d97706" }
const AMBAR = "#fbbf24"

function texto(eng: AutoDashEngine, s: string, x: number, y: number, cor: string, tam: number, peso = "bold", alinha: CanvasTextAlign = "left") {
  const ctx = eng.ctx
  ctx.fillStyle = cor
  ctx.font = `${peso} ${tam}px ${FONTE}`
  ctx.textAlign = alinha
  ctx.fillText(s, x, y)
  ctx.textAlign = "left"
}

const seg = (n: number) => n.toFixed(1).replace(".", ",")

/** Relógio e penalidades à esquerda; a chamada do navegador no alto. */
export function renderHudRally(eng: AutoDashEngine) {
  const d = eng.rally, r = eng.race
  if (!d || !r) return
  const ctx = eng.ctx
  const x = 14, y = 88
  glass(eng, x, y, 208, 112, 10)
  const nome = d.trechos[d.parciais.length]?.nome ?? "Chegada"
  texto(eng, nome.toUpperCase(), x + 12, y + 20, "rgba(248,250,252,0.6)", 11)
  texto(eng, formatarRally(d.t + d.penal), x + 12, y + 54, "#f8fafc", 32, "900")
  texto(eng, d.penal > 0 ? `penalidade  +${seg(d.penal)} s` : "sem penalidade", x + 12, y + 76, d.penal > 0 ? "#f87171" : "#4ade80", 13)
  const ult = d.parciais.at(-1)
  texto(eng, ult ? `${ult.nome}  ${d.delta !== null ? sinalDeTempo(d.delta) : formatarRally(ult.tempo)}` : "parcial: —", x + 12, y + 98, d.delta !== null && d.delta > 0 ? "#fca5a5" : "rgba(248,250,252,0.7)", 12)

  // navegador: "DIREITA 4", mais forte quanto mais perto
  const c = d.chamada
  if (c && !r.finished && eng.state === "racing") {
    const perto = 1 - Math.min(1, Math.max(0, (c.dist - RALLY.chamadaMin) / (RALLY.chamadaMax - RALLY.chamadaMin)))
    ctx.globalAlpha = 0.55 + 0.45 * perto
    texto(eng, `${c.lado > 0 ? "DIREITA" : "ESQUERDA"} ${c.grau}${c.grau <= 2 ? "  CUIDADO" : ""}`, W / 2, 134, c.grau <= 2 ? "#f87171" : AMBAR, 26, "900", "center")
    ctx.globalAlpha = 1
  }
  if (d.naLama && !r.finished) texto(eng, "LAMA — POUCA ADERÊNCIA", W / 2, 166, "#c08457", 16, "900", "center")
}

/** Painel do lobby: a etapa, as regras e o melhor tempo. */
export function painelRally(eng: AutoDashEngine, px: number, py: number) {
  const ctx = eng.ctx, pw = 244, ph = 338, cx = px + pw / 2
  const def = circuitById(PISTA_RALLY)
  glass(eng, px, py, pw, ph, 14)
  ctx.textAlign = "center"
  ctx.fillStyle = "#f8fafc"
  ctx.font = `bold 15px ${FONTE}`
  ctx.fillText(def?.nome ?? "Rally", cx, py + 34)
  ctx.fillStyle = "rgba(248,250,252,0.6)"
  ctx.font = `12px ${FONTE}`
  ;["terra: o carro escorrega mais", "lama: ainda mais", "o navegador canta a curva", "(1 é grampo, 6 é quase reta)", "sair da pista: +1,5 s", "estourar o trecho: +s no final"]
    .forEach((l, i) => ctx.fillText(l, cx, py + 66 + i * 19))
  if (def) temposDeMedalha(def, eng.cfg.carIdx).forEach((m, k) => {
    ctx.fillStyle = CORES[m.nome]
    ctx.font = `bold 14px ${FONTE}`
    ctx.fillText(`${m.nome}  ${formatarRally(m.tempo)}`, cx, py + 206 + k * 24)
  })
  ctx.fillStyle = "rgba(248,250,252,0.75)"
  ctx.fillText(`SEU MELHOR: ${formatarRally(lerRally(PISTA_RALLY, eng.cfg.carIdx)?.tempo)}`, cx, py + 304)
  ctx.textAlign = "left"
}

export function renderResultadoRally(eng: AutoDashEngine) {
  const d = eng.rally
  texto(eng, "RALLY", W / 2, 70, AMBAR, 40, "900", "center")
  const def = d && circuitById(d.pista)
  if (!d || !def || d.final === null) return
  texto(eng, def.nome, W / 2, 98, "rgba(248,250,252,0.65)", 15, "bold", "center")
  const medalha = medalhaDe(def, eng.cfg.carIdx, d.final)
  texto(eng, formatarRally(d.final), W / 2, 158, "#f8fafc", 54, "900", "center")
  texto(eng, `${formatarRally(d.t)} de prova + ${seg(d.penal)} s de penalidade`, W / 2, 182, "rgba(248,250,252,0.65)", 14, "bold", "center")
  texto(eng, medalha ? `MEDALHA DE ${medalha}` : "sem medalha desta vez", W / 2, 208, medalha ? CORES[medalha] : "rgba(248,250,252,0.55)", 18, "bold", "center")
  if (d.recorde) texto(eng, "NOVO RECORDE", W / 2, 230, "#4ade80", 14, "bold", "center")
  // parciais: duas colunas
  d.parciais.forEach((p, i) => {
    const col = i < 6 ? 0 : 1, lin = i % 6
    const x0 = W / 2 - 330 + col * 340, yy = 262 + lin * 22
    texto(eng, p.nome, x0, yy, "rgba(248,250,252,0.6)", 12, "")
    texto(eng, formatarRally(p.tempo), x0 + 250, yy, p.estouro > 0 ? "#fb923c" : "#f8fafc", 13, "bold", "right")
    if (p.estouro > 0) texto(eng, `+${seg(p.estouro)}`, x0 + 300, yy, "#fb923c", 12, "bold", "right")
  })
  texto(eng, `saídas da pista: ${d.saidas}`, W / 2, H - 76, "rgba(248,250,252,0.55)", 13, "", "center")
  pill(eng, "DE NOVO  [ENTER]", W / 2 - 230, H - 56, 220, () => correrRally(eng), { primary: true, h: 42, font: 16 })
  pill(eng, "LOBBY", W / 2 + 10, H - 56, 220, () => abrirRaceLobby(eng), { h: 42, font: 16 })
}
