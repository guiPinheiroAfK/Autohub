// AutoDash V4 — HUD da aula da abertura (aula-abertura.ts), na escala do HUD de sempre (960×540,
// maior no celular): em cima, a barra das lições (a reta, as curvas, a corrida), o que fazer em
// letra grande, o porquê e os comandos do aparelho de agora (tecla, botão do controle ou o botão da
// tela, que pisca); embaixo do quadro, o que está medindo (a faixa, o giro, o freio de mão) ou o
// treinador falando na curva; no meio, o "BOA!" e o "DE NOVO".
import { COR } from "./acessivel"
import { AULA, type Aula, NOME_PARTE, PARTES, PASSOS, TEXTO_DICA, dicaDaCurva, feitos, passoAtual } from "./aula-abertura"
import type { AcaoControle } from "./controles"

export interface DadosDaAula {
  aula: Aula
  t: number
  kmh: number
  marcha: number
  /** A embreagem apertada agora e se o câmbio recusou uma troca sem ela (motor.ts `semEmbreagem`). */
  embreagem: boolean; semEmbreagem: boolean
  /** m até a faixa da freada (null sem faixa). */
  ateFaixa: number | null
  /** O nome de cada comando no aparelho de agora (jogo-aula.ts nomeDoComando). */
  nome: (a: AcaoControle) => string
  /** Teclado: a dica do Tab embaixo (no toque e no controle há o botão Pular). */
  teclado: boolean
  /** Quanto o HUD cresce (hud-zoom.ts: o celular deitado). */
  zoom: number
}

const ROTULO: Record<AcaoControle, string> = {
  gas: "acelerar", freio: "frear", esq: "esquerda", dir: "direita", mao: "freio de mão", embreagem: "embreagem", sobe: "subir", reduz: "reduzir",
  hibrido: "híbrido", drs: "DRS", nitro: "nitro", buzina: "buzina", farol: "farol", alerta: "alerta", setaEsq: "seta", setaDir: "seta",
}
const ROSA = "#ff3fbf", CIANO = "#22e2ff"
/** Altura da caixa da lição (unidades do HUD de 540). */
const CAIXA = 148

export function desenharAula(x: CanvasRenderingContext2D, W: number, H: number, d: DadosDaAula) {
  const a = d.aula, ps = passoAtual(a)
  if (!ps) return
  const s = (H / 540) * Math.min(1.35, d.zoom), L = W / s
  x.save(); x.scale(s, s)
  x.textAlign = "center"; x.textBaseline = "alphabetic"
  const w = Math.min(560, L - 24), px = L / 2 - w / 2, py = 74
  // a caixa
  x.shadowBlur = 0
  x.fillStyle = "rgba(6,4,18,.72)"; x.fillRect(px, py, w, CAIXA)
  // a barra das lições, por parte (a corrida é o último pedaço): 3 px entre lições, 10 entre partes
  const n0 = PASSOS.length + 1, entre = 3, entreParte = 10
  const larg = (w - 24 - entre * (n0 - PARTES.length) - entreParte * (PARTES.length - 1)) / n0
  let bx = px + 12
  const feitas = feitos(a)
  for (let k = 0; k < n0; k++) {
    const parte = k < PASSOS.length ? PASSOS[k].parte : "corrida"
    if (k > 0) bx += (k === PASSOS.length || PASSOS[k - 1].parte !== parte) ? entreParte : entre
    x.fillStyle = k < feitas ? CIANO : k === a.passo ? ROSA : "rgba(255,255,255,.18)"
    x.fillRect(bx, py + 10, larg, 4)
    bx += larg
  }
  x.shadowColor = "rgba(0,0,0,.75)"; x.shadowBlur = 6
  x.font = "bold 11px system-ui"; x.fillStyle = "#9ff5ff"
  const doPasso = PASSOS.filter((q) => q.parte === ps.parte), n = doPasso.indexOf(ps) + 1
  x.fillText(`PRIMEIRA AULA · ${NOME_PARTE[ps.parte].toUpperCase()} · ${n} DE ${doPasso.length}${ps.parte === "curvas" && a.tentativa > 1 ? ` · TENTATIVA ${a.tentativa}` : ""}`, L / 2, py + 32)
  x.font = "bold 24px system-ui"; x.fillStyle = "#fff"
  x.fillText(ps.titulo, L / 2, py + 60, w - 20)
  x.font = "13px system-ui"; x.fillStyle = "#e5e7eb"
  linhas(x, ps.linha, L / 2, py + 80, w - 30, 16)
  // os comandos: uma tecla por ação, piscando
  const pisca = 0.65 + 0.35 * Math.sin(d.t * 6)
  const chips = ps.acoes.map((ac) => ({ tecla: d.nome(ac), rotulo: ROTULO[ac] }))
  x.font = "bold 15px system-ui"
  const larguras = chips.map((c) => Math.max(46, x.measureText(c.tecla).width + 22))
  x.font = "11px system-ui"
  const total = chips.reduce((t, c, k) => t + Math.max(larguras[k], x.measureText(c.rotulo).width + 8) + 14, -14)
  let cx = L / 2 - total / 2
  const cy = py + 104
  chips.forEach((c, k) => {
    x.font = "11px system-ui"
    const cw = Math.max(larguras[k], x.measureText(c.rotulo).width + 8), kw = larguras[k]
    x.shadowBlur = 0
    x.globalAlpha = pisca
    x.strokeStyle = ROSA; x.lineWidth = 2
    x.fillStyle = "rgba(255,63,191,.18)"
    caixa(x, cx + (cw - kw) / 2, cy - 4, kw, 26)
    x.globalAlpha = 1
    x.shadowBlur = 6
    x.font = "bold 15px system-ui"; x.fillStyle = "#fff"
    x.fillText(c.tecla, cx + cw / 2, cy + 14, kw - 6)
    x.font = "11px system-ui"; x.fillStyle = "rgba(229,231,235,.85)"
    x.fillText(c.rotulo, cx + cw / 2, cy + 36)
    cx += cw + 14
  })
  // o que está medindo agora, embaixo da caixa
  const med = medida(d)
  if (med && a.fase === "fazendo") {
    x.font = `bold ${med.grande ? 20 : 14}px system-ui`; x.fillStyle = med.cor
    x.fillText(med.texto, L / 2, py + CAIXA + (med.grande ? 30 : 24), L - 30)
    if (med.barra !== null) {
      const bw = Math.min(260, w - 60), bxx = L / 2 - bw / 2, byy = py + CAIXA + 34
      x.shadowBlur = 0
      x.fillStyle = "rgba(0,0,0,.55)"; x.fillRect(bxx, byy, bw, 6)
      x.fillStyle = med.cor; x.fillRect(bxx, byy, bw * Math.max(0, Math.min(1, med.barra)), 6)
      x.shadowBlur = 6
    }
  }
  // o BOA! e o DE NOVO
  if (a.fase !== "fazendo") {
    const u = Math.min(1, (d.t - a.desde) * 5)
    x.globalAlpha = u
    x.font = `bold ${Math.round(46 + 8 * (1 - u))}px system-ui`
    x.fillStyle = a.fase === "boa" ? COR.bom : COR.ruim
    x.fillText(a.fase === "boa" ? "BOA!" : "DE NOVO", L / 2, 300)
    x.font = "bold 15px system-ui"; x.fillStyle = "#fff"
    const prox = PASSOS[a.passo + 1]
    x.fillText(a.fase === "boa" ? (prox ? (prox.parte !== ps.parte ? `Agora: ${NOME_PARTE[prox.parte].toLowerCase()}` : "Próximo passo…") : "Agora, a corrida!") : `${a.motivo ?? ""} · o carro volta para antes da curva`, L / 2, 326, L - 30)
    x.globalAlpha = 1
  }
  if (d.teclado) {
    x.font = "12px system-ui"; x.fillStyle = "rgba(229,231,235,.7)"
    x.fillText("R repõe o carro · Esc pausa", L / 2, 540 / Math.min(1.35, d.zoom) - 14)
  }
  x.restore()
}

/** O que mostrar embaixo da caixa enquanto o jogador tenta. */
function medida(d: DadosDaAula): { texto: string; cor: string; grande?: boolean; barra: number | null } | null {
  const a = d.aula, ps = passoAtual(a)!
  switch (ps.id) {
    case "virar": return { texto: `esquerda ${a.esq >= AULA.segura ? "✓" : "…"}   ·   direita ${a.dir >= AULA.segura ? "✓" : "…"}`, cor: CIANO, barra: (Math.min(a.esq, AULA.segura) + Math.min(a.dir, AULA.segura)) / (2 * AULA.segura) }
    case "frear": return { texto: d.ateFaixa !== null ? `a faixa em ${Math.max(0, Math.round(d.ateFaixa))} m · ${Math.round(d.kmh)} km/h (abaixo de ${AULA.parado})` : `${Math.round(d.kmh)} km/h`, cor: ROSA, barra: d.ateFaixa !== null ? 1 - d.ateFaixa / AULA.faixa : null }
    case "acelerar": return { texto: `${Math.round(d.kmh)} de ${AULA.acelerar} km/h`, cor: COR.bom, barra: d.kmh / AULA.acelerar }
    case "subir": return { texto: `marcha ${d.marcha} · suba para a ${a.marcha0 + 1}ª`, cor: CIANO, barra: null }
    case "reduzir": return { texto: `marcha ${d.marcha} · desça para a ${Math.max(1, a.marcha0 - 1)}ª`, cor: CIANO, barra: null }
    case "embreagem": return d.semEmbreagem
      ? { texto: `Sem a embreagem a marcha não entra: segure ${d.nome("embreagem")}`, cor: COR.ruim, barra: null }
      : { texto: `embreagem ${d.embreagem ? "APERTADA: agora troque" : "solta"} · marcha ${d.marcha}`, cor: d.embreagem ? COR.bom : CIANO, barra: null }
    case "mao": return { texto: d.kmh < AULA.maoKmh ? "acelere um pouco antes" : "segure um instante", cor: CIANO, barra: a.mao / AULA.maoSegura }
    case "curva":
    case "grampo": {
      const dc = dicaDaCurva(a, d.kmh)
      if (!dc) return null
      return { texto: TEXTO_DICA[dc], grande: true, cor: dc === "freie" || dc === "mao" ? COR.ruim : dc === "acelere" || dc === "saia" ? COR.bom : "#fde047", barra: null }
    }
  }
}

function caixa(x: CanvasRenderingContext2D, px: number, py: number, w: number, h: number) {
  const r = 6
  x.beginPath()
  x.moveTo(px + r, py); x.arcTo(px + w, py, px + w, py + h, r); x.arcTo(px + w, py + h, px, py + h, r)
  x.arcTo(px, py + h, px, py, r); x.arcTo(px, py, px + w, py, r)
  x.closePath(); x.fill(); x.stroke()
}

/** Quebra o texto em até duas linhas que cabem em `max`. */
function linhas(x: CanvasRenderingContext2D, txt: string, cx: number, y: number, max: number, alto: number) {
  if (x.measureText(txt).width <= max) { x.fillText(txt, cx, y); return }
  const p = txt.split(" ")
  let a = ""
  for (let k = 0; k < p.length; k++) {
    const t = a ? `${a} ${p[k]}` : p[k]
    if (x.measureText(t).width > max && a) { x.fillText(a, cx, y); x.fillText(p.slice(k).join(" "), cx, y + alto, max); return }
    a = t
  }
  x.fillText(a, cx, y, max)
}
