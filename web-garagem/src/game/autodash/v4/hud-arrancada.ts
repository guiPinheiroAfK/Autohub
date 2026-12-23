// AutoDash V4 — HUD da Arrancada (arrancada.ts), na escala do HUD de sempre (960×540): a
// árvore no alto, a reação e o tempo correndo, as duas faixas até os 402 m e, no fim, o placar
// lado a lado (reação · 60 pés · 201 m · 402 m · km/h · punição · frenagem). Depois da chegada,
// o aviso do paraquedas e o que sobra da área de frenagem.
import { ARRANCADA, type Arrancada, type Corredor, type Falta, type RecordeArrancada, total } from "./arrancada"

export interface EstadoArrancada {
  /** A última linha do placar final: o que Enter e Esc fazem (vazia no toque, que tem botão). */
  rodape: string
  a: Arrancada
  recorde: RecordeArrancada | null
  novoRecorde: boolean
  /** Como o rival aparece (ele corre no mesmo carro do jogador; na sala, o apelido do outro). */
  rival: string
  /**
   * Sala ao vivo: quem ganhou vem da sala, e não há "correr de novo". `totalOutro` é o tempo
   * que o outro mandou à sala (null: ficou fora; undefined: ainda não chegou): as parciais dele
   * não vêm pela rede, e as medidas daqui com atraso não valem no placar.
   */
  online?: boolean
  totalOutro?: number | null
  /** Câmbio sequencial (ou manual): a dica de dar ré muda (arrancada 4). */
  sequencial?: boolean
  /** O carro do jogador está de ré (no sequencial, esquecer a R engatada na verde é sair para trás). */
  re?: boolean
  /** Calor do pneu de trás (0..1, arrancada.ts `esquentarPneu`): a barra do burnout. Sem ele, nada. */
  calor?: number
  /** O carro faz burnout (tração traseira). */
  burnout?: boolean
}

const seg = (t: number | null) => t === null ? "—" : t.toFixed(3).replace(".", ",")
/** A barra do calor do pneu de trás e, com `dica`, como fazer o burnout. */
function pneuQuente(x: CanvasRenderingContext2D, cx: number, y: number, calor: number, burnout: boolean, dica: boolean) {
  const w = 150
  x.textAlign = "right"; x.font = "bold 12px system-ui"; x.fillStyle = "#e5e7eb"
  x.fillText("PNEU", cx - w / 2 - 8, y + 10)
  x.fillStyle = "rgba(15,23,42,.75)"; x.fillRect(cx - w / 2, y, w, 12)
  x.fillStyle = calor > 0.8 ? "#f97316" : calor > 0.4 ? "#fbbf24" : "#60a5fa"; x.fillRect(cx - w / 2, y, w * calor, 12)
  x.textAlign = "left"; x.font = "12px system-ui"; x.fillStyle = "#e5e7eb"
  x.fillText(calor > 0.95 ? "QUENTE" : calor > 0.05 ? `${Math.round(calor * 100)}%` : "FRIO", cx + w / 2 + 8, y + 10)
  x.textAlign = "center"
  if (dica) x.fillText(burnout ? "Burnout: parado, segure o freio e o gás juntos. Pneu quente larga melhor." : "Este carro não faz burnout: só os de tração traseira.", cx, y + 30)
}

const pun = (c: Corredor) => c.escorregadas ? `+${seg(c.punicao)} (${c.escorregadas}×)` : "—"
const parou = (c: Corredor) => c.falta === "frenagem" ? "passou" : c.parou === null ? "—" : `${Math.round(c.parou)} m`
const FALTA: Record<Falta, string> = { faixa: "SAIU DA FAIXA", frenagem: "NÃO PAROU NA ÁREA DE FRENAGEM" }
const reac = (c: Corredor) => c.reacao === null ? "—" : c.queimou ? `${seg(c.reacao)} (queimou)` : seg(c.reacao)

export function desenharArrancada(x: CanvasRenderingContext2D, W: number, H: number, e: EstadoArrancada) {
  const s = H / 540, L = W / s, a = e.a, seq = !!e.sequencial, deRe = !!e.re, calor = e.calor, burnout = !!e.burnout
  x.save(); x.scale(s, s)
  x.textBaseline = "alphabetic"; x.textAlign = "center"
  x.shadowColor = "rgba(0,0,0,.7)"; x.shadowBlur = 6
  if (a.fase === "fim") { placar(x, L, e); x.restore(); return }
  arvore(x, L / 2 + 250, 70, a)
  x.textAlign = "center"
  if (a.fase === "preparar" || a.fase === "arvore") {
    const e = a.estagio, encostando = e && a.fase === "preparar" && !Number.isFinite(a.amarelaEm)
    x.font = "bold 22px system-ui"; x.fillStyle = a.jog.queimou ? "#f87171" : "#fde68a"
    const esperaRival = encostando && e.stage && !e.rivalPronto
    x.fillText(a.jog.queimou ? "QUEIMOU · LUZ VERMELHA" : encostando ? (e.passou ? "PASSOU DO ESTÁGIO · DÊ RÉ" : esperaRival ? "NO ESTÁGIO · ESPERANDO O RIVAL" : e.stage ? "NO ESTÁGIO · PARE" : e.pre ? "PRÉ-ESTÁGIO · MAIS UM POUCO" : "ENCOSTE NO ESTÁGIO") : a.fase === "preparar" ? "NA LINHA" : "ATENÇÃO…", L / 2, 120)
    x.font = "13px system-ui"; x.fillStyle = "#e5e7eb"
    // de ré no estágio (sequencial): na verde o W levaria o carro para trás
    if (deRe && seq && !a.jog.queimou && !(e?.passou)) {
      x.font = "bold 15px system-ui"; x.fillStyle = "#fb923c"
      x.fillText("DE RÉ · SUBA PARA A 1ª ANTES DA VERDE", L / 2, 182)
      x.font = "13px system-ui"; x.fillStyle = "#e5e7eb"
    }
    if (a.jog.queimou) x.fillText("Saiu antes da verde: a prova é do outro.", L / 2, 142)
    else if (encostando && e.passou) {
      x.fillText("As luzes apagaram: volte até elas acenderem de novo.", L / 2, 142)
      x.fillText(seq ? "Sequencial: parado, reduza da 1ª para a R e acelere; suba para a 1ª para encostar." : "Automático: parado, segure o freio até engatar a R (o freio vira o gás para trás).", L / 2, 160)
    } else if (encostando) {
      x.fillText("Ande devagar até as duas luzes brancas acenderem e pare: a árvore arma sozinha.", L / 2, 142)
      x.fillText("Passou do estágio? Dê ré. Com a árvore armada, sair antes da verde é queimar.", L / 2, 160)
    } else {
      x.fillText("Saia na verde. Andar antes é queimar (luz vermelha).", L / 2, 142)
      x.fillText("Dica: embreagem e gás para subir o giro, e solte na verde: giro alto é turbo, e às vezes a traseira sai.", L / 2, 160)
    }
    // o pneu (burnout, 23/12): a barra do calor e, antes do estágio, como fazer
    if (calor !== undefined && !a.jog.queimou) pneuQuente(x, L / 2, 200, calor, burnout, !!encostando && !e.stage && !e.passou)
  } else {
    const j = a.jog, t = j.saiuEm === null ? null : j.t402 ?? a.t - j.saiuEm
    const fora = j.queimou || j.falta !== null
    x.font = "bold 34px ui-monospace, monospace"; x.fillStyle = fora ? "#f87171" : "#fff"
    x.fillText(seg(t), L / 2, 120)
    x.font = "bold 13px system-ui"; x.fillStyle = fora ? "#f87171" : j.reacao !== null && j.reacao <= ARRANCADA.perfeita + 0.2 ? "#4ade80" : "#e5e7eb"
    x.fillText(j.queimou ? "QUEIMOU · LUZ VERMELHA" : j.falta ? `DESCLASSIFICADO · ${FALTA[j.falta]}` : j.reacao === null ? "VAI! VERDE" : `REAÇÃO ${seg(j.reacao)}`, L / 2, 140)
    // o turbo da largada (lote 5): o empurrão e a traseira que saiu (corrigir no volante)
    const tb = a.turbo
    if (tb && j.saiuEm !== null && a.t - j.saiuEm < 1.6 && (tb.forca > 0.15 || tb.deLado)) {
      x.font = "bold 18px system-ui"; x.fillStyle = tb.deLado ? "#fb923c" : "#38bdf8"
      x.fillText(tb.deLado ? "TURBO · A TRASEIRA SAIU, CORRIJA!" : `TURBO ${Math.round(tb.forca * 100)}%`, L / 2, 222)
    }
    if (j.escorregadas > 0) {
      x.font = "bold 13px system-ui"; x.fillStyle = "#fb923c"
      x.fillText(`ESCORREGOU ×${j.escorregadas} · +${seg(j.punicao)} s`, L / 2, 196)
    }
    if (j.t402 !== null && j.parou === null && j.falta === null) frenagem(x, L, a)
    // as duas faixas até a chegada
    x.shadowBlur = 0
    const bw = 300, bx = L / 2 - bw / 2
    const faixa = (rot: string, c: Corredor, y: number, cor: string) => {
      x.fillStyle = "rgba(0,0,0,.5)"; x.fillRect(bx, y, bw, 10)
      x.fillStyle = cor; x.fillRect(bx, y, bw * Math.max(0, Math.min(1, c.s / ARRANCADA.distancia)), 10)
      x.fillStyle = "#e5e7eb"; x.font = "bold 11px system-ui"; x.textAlign = "right"; x.fillText(rot, bx - 8, y + 9)
      x.textAlign = "left"; x.fillText(c.t402 !== null ? seg(c.t402) : `${Math.max(0, Math.round(ARRANCADA.distancia - c.s))} m`, bx + bw + 8, y + 9)
    }
    faixa("VOCÊ", a.jog, 152, "#facc15")
    faixa(e.rival, a.rival, 168, "#60a5fa")
    x.shadowBlur = 6
  }
  x.restore()
}

/** Depois da chegada: o paraquedas e o que sobra da área de frenagem. */
function frenagem(x: CanvasRenderingContext2D, L: number, a: Arrancada) {
  const j = a.jog, resta = ARRANCADA.distancia + ARRANCADA.frenagem - j.s
  x.textAlign = "center"
  if (j.paraquedas === null) {
    const pisca = Math.floor(a.t * 4) % 2 === 0
    x.font = "bold 26px system-ui"; x.fillStyle = pisca ? "#facc15" : "#fde68a"
    x.fillText("PARAQUEDAS!", L / 2, 240)
    x.font = "13px system-ui"; x.fillStyle = "#e5e7eb"
    x.fillText("Freio de mão abre o paraquedas · o freio de arrancada é leve", L / 2, 260)
  } else {
    x.font = "bold 18px system-ui"; x.fillStyle = "#4ade80"
    x.fillText("PARAQUEDAS ABERTO · freie até parar", L / 2, 240)
  }
  x.font = "bold 14px ui-monospace, monospace"; x.fillStyle = resta < 60 ? "#f87171" : "#e5e7eb"
  x.fillText(`fim da área de frenagem em ${Math.max(0, Math.round(resta))} m`, L / 2, 282)
}

/** A árvore: três amarelas, a verde e a vermelha (queimou), numa coluna. */
function arvore(x: CanvasRenderingContext2D, cx: number, y: number, a: Arrancada) {
  x.shadowBlur = 0
  x.fillStyle = "rgba(15,15,15,.85)"; x.fillRect(cx - 22, y - 14 - (a.estagio ? 30 : 0), 44, 148 + (a.estagio ? 30 : 0))
  const luz = (cy: number, acesa: boolean, cor: string, raio = 12) => {
    x.beginPath(); x.arc(cx, cy, raio, 0, 2 * Math.PI)
    x.fillStyle = acesa ? cor : "rgba(255,255,255,.08)"; x.fill()
    if (acesa) { x.shadowColor = cor; x.shadowBlur = 16; x.fill(); x.shadowBlur = 0; x.shadowColor = "rgba(0,0,0,.7)" }
  }
  // as duas lâmpadas do estágio em cima (pré-estágio e estágio), brancas, menores
  if (a.estagio) { x.shadowBlur = 0; for (const [k, acesa] of [[0, a.estagio.pre], [1, a.estagio.stage]] as const) { x.beginPath(); x.arc(cx + (k ? 9 : -9), y - 22, 7, 0, 2 * Math.PI); x.fillStyle = acesa ? "#f8fafc" : "rgba(255,255,255,.08)"; x.fill() } }
  for (let k = 0; k < ARRANCADA.amarelas; k++) luz(y + 6 + k * 28, a.fase === "arvore" && a.acesas > k, "#facc15")
  luz(y + 6 + 3 * 28, a.verde && !a.jog.queimou, "#22c55e")
  luz(y + 6 + 4 * 28, a.jog.queimou, "#ef4444")
  x.shadowBlur = 6
}

function placar(x: CanvasRenderingContext2D, L: number, e: EstadoArrancada) {
  const a = e.a, w = 460, h = 294, px = L / 2 - w / 2, py = 100
  x.shadowBlur = 0
  x.fillStyle = "rgba(0,0,0,.74)"; x.fillRect(px, py, w, h)
  x.fillStyle = "#facc15"; x.fillRect(px, py, w, 3)
  x.textAlign = "center"
  const titulo = a.jog.queimou ? "QUEIMOU · LUZ VERMELHA" : a.jog.falta ? "DESCLASSIFICADO" : a.vencedor === "jogador" ? "VOCÊ VENCEU!"
    : a.vencedor === "rival" ? (e.online ? `${e.rival} VENCEU` : "O RIVAL VENCEU") : a.vencedor === null ? "ESPERANDO O OUTRO…" : "EMPATE"
  x.font = "bold 24px system-ui"; x.fillStyle = a.vencedor === "jogador" ? "#4ade80" : "#f87171"
  x.fillText(titulo, L / 2, py + 36)
  const outro = e.online ? (e.totalOutro ?? Infinity) : total(a.rival)
  const dif = total(a.jog) - outro
  x.font = "13px system-ui"; x.fillStyle = "#e5e7eb"
  if (a.jog.falta) x.fillText(a.jog.falta === "faixa" ? "passou da linha da sua faixa" : "não parou antes do fim da área (use o paraquedas)", L / 2, py + 56)
  else if (e.online && e.totalOutro === null) x.fillText(`${e.rival} ficou fora (queimou ou foi desclassificado)`, L / 2, py + 56)
  else if (!e.online && a.rival.queimou && !a.jog.queimou) x.fillText("o rival queimou a largada (luz vermelha)", L / 2, py + 56)
  else if (Number.isFinite(dif)) x.fillText(`por ${seg(Math.abs(dif))} s (reação + tempo${a.jog.punicao || a.rival.punicao ? " + punição" : ""})`, L / 2, py + 56)
  // a tabela
  const c1 = px + 150, c2 = px + 290, c3 = px + 400
  x.font = "bold 11px system-ui"; x.fillStyle = "rgba(229,231,235,.7)"
  x.fillText("VOCÊ", c2, py + 82); x.fillText(e.rival, c3, py + 82)
  const linhas: [string, string, string][] = e.online ? [
    ["Reação", reac(a.jog), "—"],
    ["60 pés (18 m)", seg(a.jog.t60), "—"],
    ["201 m", seg(a.jog.t201), "—"],
    ["402 m", seg(a.jog.t402), "—"],
    ["Velocidade", a.jog.v402 === null ? "—" : `${Math.round(a.jog.v402)} km/h`, "—"],
    ["Punição", pun(a.jog), "—"],
    ["Total (reação + 402 m)", Number.isFinite(total(a.jog)) ? seg(total(a.jog)) : "fora", e.totalOutro === undefined ? "…" : e.totalOutro === null ? "fora" : seg(e.totalOutro)],
  ] : [
    ["Reação", reac(a.jog), reac(a.rival)],
    ["60 pés (18 m)", seg(a.jog.t60), seg(a.rival.t60)],
    ["201 m", seg(a.jog.t201), seg(a.rival.t201)],
    ["402 m", seg(a.jog.t402), seg(a.rival.t402)],
    ["Velocidade", a.jog.v402 === null ? "—" : `${Math.round(a.jog.v402)} km/h`, a.rival.v402 === null ? "—" : `${Math.round(a.rival.v402)} km/h`],
    ["Punição", pun(a.jog), pun(a.rival)],
    ["Parou após 402 m", parou(a.jog), parou(a.rival)],
  ]
  linhas.forEach(([r, v1, v2], k) => {
    const y = py + 104 + k * 22
    x.textAlign = "right"; x.font = "13px system-ui"; x.fillStyle = "#e5e7eb"; x.fillText(r, c1, y)
    x.textAlign = "center"; x.font = "bold 13px ui-monospace, monospace"; x.fillStyle = "#fff"; x.fillText(v1, c2, y)
    x.fillStyle = "#bfdbfe"; x.fillText(v2, c3, y)
  })
  x.textAlign = "center"; x.font = "12px system-ui"
  x.fillStyle = e.novoRecorde ? "#4ade80" : "rgba(229,231,235,.8)"
  x.fillText(e.novoRecorde ? "NOVO RECORDE neste carro!" : e.recorde ? `Recorde neste carro: ${seg(e.recorde.et)} s a ${Math.round(e.recorde.v402)} km/h` : "Sem recorde ainda (queimar ou ser desclassificado não vale)", L / 2, py + h - 30)
  x.fillStyle = "rgba(229,231,235,.75)"
  x.fillText(e.rodape, L / 2, py + h - 12)
  x.shadowBlur = 6
}
