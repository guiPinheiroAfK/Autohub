// AutoDash V4 — HUD num canvas 2D por cima do 3D: tempo, delta, pneus, ajudas e o motivo do erro.
import { COR } from "./acessivel"
import { type AcaoControle } from "./controles"
import { COMBUSTIVEL, type Carro, fatorDoCalor, escorrega, fracaoDoLimite, velocidade } from "./carro"
import { type Comando } from "./carro"
import { type Ajudas, type Teclas } from "./controle"
import { type Mundo, TEXTO_ADVERTENCIA, TEXTO_ERRO, TEXTO_PENALIDADE, deltaFantasma, tempoDaVolta } from "./mundo"
import { type MensagemDoCentro, hudCompacto, mensagemDoCentro, noCanto } from "./hud-zoom"
import type { PlacaDRS } from "./drs"
import { fracaoDoNitro, nitroNoCorte } from "./nitro"
import { type Pista } from "./pista"
import { type Medalha, metas } from "./medalhas"
import { LARGADA, type Largada } from "./largada"
import { type CorSetor, N_SETORES, type Setores } from "./setores"
import { PASSO_TELEMETRIA, type Telemetria, type Volta, perdaPorTrecho } from "./telemetria"

export const formatar = (s: number | null) =>
  s === null || !Number.isFinite(s) ? "—:——,———" : `${Math.floor(s / 60)}:${(s % 60).toFixed(3).padStart(6, "0").replace(".", ",")}`

const sinal = (d: number) => `${d > 0 ? "+" : "−"}${Math.abs(d).toFixed(2).replace(".", ",")}`

/** px de tela dos botões do alto à direita no toque (Toque.tsx): o mapa e o vento descem isso. */
const TOQUE_ALTO = 50

export interface EstadoHud {
  /** Quanto cada bloco cresce a partir do seu canto (hud-zoom.ts): >1 no celular deitado. */
  zoom?: number
  /**
   * Jogando no toque (celular): px de tela que os botões do canto de baixo à direita ocupam
   * (Toque.tsx). Velocidade, marcha e giro vão para a esquerda deles, o mapa desce dos botões do
   * alto, e o painel dos pneus e das ajudas (embaixo das setas) some.
   */
  toque?: number
  /** Sem o motivo do erro em letras grandes (o tutorial de drift tem o seu "DE NOVO"). */
  semErro?: boolean
  /** s que cada corte soma na corrida com voltas (o aviso diz a penalidade em vez de "a volta não vale"). */
  penalidade?: number | null
  /** A infração de agora é a primeira da corrida: o aviso é de advertência (bandeira preta e branca). */
  advertencia?: boolean
  /** Sem o painel de volta (tempo, melhor, última, setores, medalhas): o tutorial e a arrancada não têm volta. */
  /** A volta de agora caiu porque o jogador rebobinou. */
  rebobinou?: boolean
  semVolta?: boolean
  ajudas: Ajudas
  fantasmaLigado: boolean
  pausado: boolean
  ajuda: boolean       // mostrar os comandos
  fps: number | null   // null = escondido
  msPorQuadro: number
  /** O que a placa desenhou no último quadro (com o fps ligado): chamadas e triângulos. */
  desenho?: { chamadas: number; triangulos: number; buracos?: number | null }
  /** Painel de teclas (para gravar a tela e ver mão e resposta juntas); null = escondido. */
  teclas: { apertadas: Teclas; cmd: Comando | null; acao: string | null } | null
  /** As teclas de cada ação de dirigir, para o painel e a ajuda ("W / ↑"; controles.ts). */
  rotulos: Record<AcaoControle, string>
  /** Aviso curto no alto da tela (ex.: motor trocado), já com o tempo de vida resolvido. */
  aviso: { titulo: string; linha: string } | null
  /** Gráfico da telemetria (J); null = escondido. */
  telemetria: Telemetria | null
  setores: Setores
  /** Volta que acabou de fechar, para o letreiro grande (null = nada a mostrar). */
  fimVolta: { tempo: number; valida: boolean; melhor: boolean; medalha: Medalha | null } | null
  /** Frase do engenheiro sobre a volta que fechou (null = nada a dizer). */
  engenheiro?: { frase: string; ganhou: boolean } | null
  /** Controle (gamepad) conectado e usado nesta sessão. */
  controle: boolean
  /** Rivais no mapa (posição e cor) e o mais perto à frente e atrás. */
  rivais: { x: number; y: number; cor: number }[]
  largada: Largada | null
  /** Carro e acerto do laboratório (N e U trocam), já escritos para a tela. */
  acerto?: string
  /** Id do carro (carros.ts): as medalhas são por pista e por carro. */
  carro: string
  vizinhos: { frente: { nome: string; m: number } | null; tras: { nome: string; m: number } | null } | null
  /** Ordem da corrida (P1 no alto) com a distância de cada um para o jogador; null sem rivais. */
  posicoes?: { texto: string; m: number; eu: boolean }[] | null
  /** Nome e número sobre cada rival visível (tela 0..1, distância em m). */
  etiquetas?: { u: number; v: number; d: number; texto: string }[]
  /** Spotter: um rival emparelhado de um lado (disputa.ts). */
  spotter?: "esquerda" | "direita" | null
  /**
   * A placa do DRS (drs.ts placaDRS; dono, 27/12: "o jogo decide quando vale?"): a etiqueta e,
   * chegando ou na zona, o que está valendo e por quê. null/ausente: pista sem zona.
   */
  drs?: PlacaDRS | null
  /** O botão do nitro apertado (para avisar quando ele não abre no corte: nitro.ts nitroNoCorte). */
  nitroPedido?: boolean
  /** Câmera calma (acessibilidade): sem o realce do nitro nas linhas de velocidade. */
  calma?: boolean
  /**
   * A posição e a volta da corrida (hud-corrida.ts, fase "corrida"). No HUD enxuto do toque elas
   * entram na faixa do alto, em vez do placar grande no meio.
   */
  placar?: { posicao: number; total: number; volta: string; ultima: boolean; penal: number } | null
  /**
   * Há um cartão no alto do meio (a dica da aula da abertura, a lição da escola ou do tutorial, o
   * placar do drift): no HUD enxuto, a mensagem do meio desce para embaixo dele.
   */
  cartaoNoMeio?: boolean
}

/**
 * O número e o nome sobre os rivais (estudo 12): no HUD, sem chamada de desenho. Menor e mais
 * apagado de longe; os mais longe primeiro, para o de perto ficar por cima.
 */
function etiquetas(x: CanvasRenderingContext2D, L: number, es: { u: number; v: number; d: number; texto: string }[]) {
  x.save(); x.shadowBlur = 0; x.textAlign = "center"; x.textBaseline = "middle"
  for (const e of [...es].sort((a, b) => b.d - a.d)) {
    // 9 px na tela de 540 linhas (era 14, grande demais para o dono): de longe até 6 px
    const k = Math.max(0.65, Math.min(1, 30 / Math.max(1, e.d))), tam = Math.round(9 * k)
    x.globalAlpha = Math.max(0.35, Math.min(1, 1.4 - e.d / 160))
    x.font = `bold ${tam}px system-ui`
    const lw = x.measureText(e.texto).width + 6, px = e.u * L, py = e.v * 540
    x.fillStyle = "rgba(0,0,0,.55)"; x.fillRect(px - lw / 2, py - tam * 0.7, lw, tam * 1.4)
    x.fillStyle = "#fff"; x.fillText(e.texto, px, py)
  }
  x.restore()
}

/** As luzes de troca: quantos LEDs e de quantos rpm antes do giro de subir elas começam. */
export const LUZES_TROCA = { n: 10, faixa: 1800 }

/** Assistindo a quem ainda corre (espectador.ts): só o nome dos carros e o mapa; o resto é da página. */
export function desenharHudEspectador(x: CanvasRenderingContext2D, W: number, H: number, p: Pista, e: { alvo: Carro | null; etiquetas: NonNullable<EstadoHud["etiquetas"]>; rivais: EstadoHud["rivais"]; desce: number }) {
  const s = H / 540, L = W / s
  x.clearRect(0, 0, W, H)
  x.save(); x.scale(s, s); x.textBaseline = "alphabetic"
  if (e.etiquetas.length) etiquetas(x, L, e.etiquetas)
  if (e.alvo) minimapa(x, p, e.alvo, null, null, L - 90, 90 + e.desce, 140, e.rivais)
  x.restore()
}

/** A ordem da corrida: P, número e nome, e a distância para o jogador (a linha dele em amarelo). */
function faixaPosicoes(x: CanvasRenderingContext2D, px: number, py: number, ps: { texto: string; m: number; eu: boolean }[]) {
  x.save(); x.shadowBlur = 0; x.font = "bold 11px ui-monospace, monospace"; x.textBaseline = "middle"
  x.fillStyle = "rgba(0,0,0,.45)"; x.fillRect(px - 4, py - 4, 170, ps.length * 15 + 6)
  ps.forEach((p, k) => {
    const y = py + 6 + k * 15
    x.fillStyle = p.eu ? "#facc15" : "#e5e7eb"; x.textAlign = "left"
    x.fillText(`P${k + 1}`, px, y); x.fillText(p.texto, px + 28, y)
    if (!p.eu) { x.textAlign = "right"; x.fillStyle = "rgba(229,231,235,.75)"; x.fillText(`${p.m > 0 ? "+" : "−"}${Math.round(Math.abs(p.m))} m`, px + 162, y) }
  })
  x.restore()
}

const COR_MEDALHA: Record<Medalha, string> = { ouro: "#facc15", prata: "#d1d5db", bronze: "#d97706" }
const NOME_MEDALHA: Record<Medalha, string> = { ouro: "OURO", prata: "PRATA", bronze: "BRONZE" }

/** Medalha que já tem e a próxima meta, com quanto falta. */
function linhaMedalhas(x: CanvasRenderingContext2D, px: number, py: number, pista: string, carro: string, melhor: number | null) {
  const m = metas(pista, carro, melhor)
  if (!m.proxima && !m.tem) return
  x.save(); x.shadowBlur = 0; x.textAlign = "left"; x.font = "bold 12px ui-monospace, monospace"
  let cx = px
  if (m.tem) {
    x.fillStyle = COR_MEDALHA[m.tem]; x.beginPath(); x.arc(cx + 7, py - 4, 7, 0, 7); x.fill()
    cx += 20
  }
  x.fillStyle = "#e5e7eb"
  if (m.proxima && m.alvo !== null) {
    const falta = m.falta !== null ? ` · faltam ${m.falta.toFixed(2)}` : ""
    x.fillText(`META ${NOME_MEDALHA[m.proxima]} ${formatar(m.alvo)}${falta}`, cx, py)
  } else if (m.tem) x.fillText(`${NOME_MEDALHA[m.tem]}!`, cx, py)
  x.restore()
}

// as cores de sentido vêm da paleta (acessivel.ts: a de sempre ou a de daltônico)
const COR_SETOR: Record<CorSetor, string> = { get roxo() { return COR.recorde }, get verde() { return COR.bom }, get amarelo() { return COR.aviso }, invalido: "#9ca3af" }

/** Tempo da volta, melhor, última, a volta inválida, os setores e as medalhas (no alto à esquerda). */
function painelVolta(x: CanvasRenderingContext2D, L: number, w: Mundo, e: EstadoHud) {
  const tv = tempoDaVolta(w)
  x.font = "bold 30px ui-monospace, monospace"
  x.fillStyle = w.invalida ? COR.ruim : "#fff"
  x.fillText(tv === null ? "ATÉ A LINHA" : formatar(tv), 24, 46)
  x.font = "bold 15px ui-monospace, monospace"
  x.fillStyle = "#e5e7eb"
  x.fillText(`MELHOR ${formatar(w.melhor)}`, 24, 70)
  x.fillStyle = w.ultima !== null && !w.ultimaValida ? COR.ruim : "#e5e7eb"
  x.fillText(`ÚLTIMA ${formatar(w.ultima)}${w.ultima !== null && !w.ultimaValida ? "  NÃO VALEU" : ""}`, 24, 90)
  if (w.invalida && tv !== null) { x.fillStyle = COR.ruim; x.fillText(`VOLTA INVÁLIDA (${e.rebobinou ? "rebobinou" : "cortou caminho, passou do limite ou bateu no muro"})`, 24, 110) }
  caixasSetores(x, 24, 118, e.setores)
  linhaMedalhas(x, 24, 154, w.pista.def.id, e.carro, w.melhor)
  letreiroSetor(x, L, e.setores, w.t)
}

/** Três caixinhas dos setores da volta em andamento, coloridas quando fecham. */
function caixasSetores(x: CanvasRenderingContext2D, px: number, py: number, st: Setores) {
  x.save(); x.shadowBlur = 0; x.font = "bold 11px ui-monospace, monospace"; x.textAlign = "center"
  for (let k = 0; k < N_SETORES; k++) {
    const t = st.tempos[k], bx = px + k * 60
    const c = st.cores[k], cor = c ? COR_SETOR[c] : "rgba(255,255,255,.18)"
    x.fillStyle = k === st.atual && st.inicio !== null ? "rgba(255,255,255,.28)" : "rgba(0,0,0,.45)"
    x.fillRect(bx, py, 56, 18)
    x.fillStyle = cor; x.fillRect(bx, py + 15, 56, 3)
    x.fillStyle = "#fff"; x.fillText(t !== null ? t.toFixed(2) : `S${k + 1}`, bx + 28, py + 12)
  }
  x.restore()
}

/** Letreiro do setor que acabou de fechar: tempo, diferença e a cor. */
function letreiroSetor(x: CanvasRenderingContext2D, L: number, st: Setores, agora: number) {
  const u = st.ultimo
  if (!u || agora - u.t > 2.5) return
  x.save(); x.shadowBlur = 0; x.textAlign = "center"
  x.fillStyle = "rgba(0,0,0,.55)"; x.fillRect(L / 2 - 130, 198, 260, 34)
  x.fillStyle = COR_SETOR[u.cor]; x.fillRect(L / 2 - 130, 198, 6, 34)
  x.font = "bold 20px ui-monospace, monospace"; x.fillStyle = "#fff"
  const delta = u.delta === null ? "" : `  ${u.delta <= 0 ? "−" : "+"}${Math.abs(u.delta).toFixed(3)}`
  x.fillText(`S${u.setor + 1}  ${u.tempo.toFixed(3)}`, L / 2 - 30, 222)
  x.fillStyle = COR_SETOR[u.cor]; x.font = "bold 16px ui-monospace, monospace"
  x.fillText(delta || (u.cor === "roxo" ? "  RECORDE" : ""), L / 2 + 80, 221)
  x.restore()
}

/** A frase do engenheiro, embaixo do letreiro da volta, no estilo do setor. */
function letreiroEngenheiro(x: CanvasRenderingContext2D, L: number, d: NonNullable<EstadoHud["engenheiro"]>) {
  x.save(); x.shadowBlur = 0; x.textAlign = "center"; x.font = "bold 15px system-ui"
  const w = Math.min(L - 40, x.measureText(d.frase).width + 40), y = 372
  x.fillStyle = "rgba(0,0,0,.6)"; x.fillRect(L / 2 - w / 2, y, w, 30)
  x.fillStyle = d.ganhou ? COR_SETOR.verde : COR_SETOR.amarelo; x.fillRect(L / 2 - w / 2, y, 6, 30)
  x.fillStyle = "#fff"; x.fillText(d.frase, L / 2 + 3, y + 20, w - 20)
  x.restore()
}

/** Letreiro grande do fim de volta. */
/** Semáforo: cinco luzes vermelhas; apagadas, "VAI!" até reagir, e depois o tempo de reação. */
function semaforo(x: CanvasRenderingContext2D, L: number, l: Largada) {
  const y = 244, r = 15, passo = 40, x0 = L / 2 - (passo * (LARGADA.luzes - 1)) / 2
  x.fillStyle = "rgba(0,0,0,.7)"; x.fillRect(L / 2 - 112, y - 26, 224, 52)
  if (!l.apagou) {
    for (let i = 0; i < LARGADA.luzes; i++) {
      x.beginPath(); x.arc(x0 + i * passo, y, r, 0, Math.PI * 2)
      x.fillStyle = i < l.acesas ? "#ef4444" : "#3f3f46"; x.fill()
    }
    return
  }
  x.textAlign = "center"
  if (l.reacao === null) { x.fillStyle = COR.bom; x.font = "bold 30px system-ui"; x.fillText("VAI!", L / 2, y + 11) }
  else {
    const boa = l.reacao <= LARGADA.boa
    x.fillStyle = boa ? COR.bom : "#fff"; x.font = "bold 15px system-ui"
    x.fillText(boa ? "LARGADA PERFEITA" : "REAÇÃO", L / 2, y - 4)
    x.font = "bold 16px ui-monospace, monospace"; x.fillText(`${l.reacao.toFixed(3).replace(".", ",")} s`, L / 2, y + 16)
  }
}

function letreiroVolta(x: CanvasRenderingContext2D, L: number, f: NonNullable<EstadoHud["fimVolta"]>) {
  x.save(); x.shadowColor = "rgba(0,0,0,.7)"; x.shadowBlur = 10; x.textAlign = "center"
  x.font = "bold 44px ui-monospace, monospace"; x.fillStyle = f.valida ? "#fff" : COR.ruim
  x.fillText(formatar(f.tempo), L / 2, 290)
  x.font = "bold 20px system-ui"
  x.fillStyle = f.melhor ? COR_SETOR.roxo : f.valida ? "#e5e7eb" : COR.ruim
  x.fillText(f.melhor ? "MELHOR VOLTA!" : f.valida ? "VOLTA" : "NÃO VALEU", L / 2, 318)
  if (f.medalha) {
    x.fillStyle = COR_MEDALHA[f.medalha]; x.font = "bold 24px system-ui"
    x.fillText(`MEDALHA DE ${NOME_MEDALHA[f.medalha]}!`, L / 2, 350)
  }
  x.restore()
}

/**
 * Painel de teclas: as que têm ação, acesas quando apertadas, e o que o jogo mandou
 * de fato ao carro (volante pedido, ângulo real da roda, gás e freio depois das rampas).
 */
function painelTeclas(x: CanvasRenderingContext2D, px: number, py: number, c: Carro, p: NonNullable<EstadoHud["teclas"]>, r: EstadoHud["rotulos"]) {
  const t = p.apertadas, q = 34, e = 4
  const tecla = (rot: string, sub: string, cx: number, cy: number, w: number, on: boolean) => {
    x.fillStyle = on ? "#facc15" : "rgba(0,0,0,.5)"; x.fillRect(cx, cy, w, q)
    x.strokeStyle = on ? "#fde68a" : "rgba(255,255,255,.35)"; x.lineWidth = 1.5; x.strokeRect(cx + 0.5, cy + 0.5, w - 1, q - 1)
    x.fillStyle = on ? "#111" : "#e5e7eb"; x.textAlign = "center"
    x.font = "bold 14px system-ui"; x.fillText(rot, cx + w / 2, cy + 17)
    // o nome da ação cabe na tecla ("freio de mão" passava da tecla e colava na do lado)
    x.font = "10px system-ui"
    const larg = x.measureText(sub).width
    if (larg > w - 4) x.font = `${Math.max(7, Math.floor(10 * (w - 4) / larg))}px system-ui`
    x.fillText(sub, cx + w / 2, cy + 29)
  }
  // o rótulo é a primeira tecla de cada ação (curto, para caber), em maiúsculas
  const um = (a: AcaoControle) => (r[a].split(" / ")[0] ?? "—").toUpperCase()
  tecla(um("gas"), "gás", px + q + e, py, q, t.gas)
  tecla(um("esq"), "esq.", px, py + q + e, q, t.esq)
  tecla(um("freio"), "freio", px + q + e, py + q + e, q, t.freio)
  tecla(um("dir"), "dir.", px + 2 * (q + e), py + q + e, q, t.dir)
  tecla(um("mao"), "freio de mão", px, py + 2 * (q + e), q + 20, t.mao)
  tecla(um("embreagem"), "embreagem", px + q + 20 + e, py + 2 * (q + e), 2 * q + e - 20, !!t.embreagem)
  if (p.acao) tecla(p.acao, "apertou", px + q + e, py - q - e, q + 18, true)

  // barras: volante pedido e roda de verdade (centro = reto, cheio à esquerda = esquerda)
  const bx = px + 3 * (q + e) + 10, bw = 120
  const centrada = (rot: string, v: number, y: number, cor: string) => {
    x.fillStyle = "rgba(0,0,0,.5)"; x.fillRect(bx, y, bw, 12)
    const f = Math.max(-1, Math.min(1, v)), meio = bx + bw / 2
    x.fillStyle = cor; x.fillRect(f > 0 ? meio - f * bw / 2 : meio, y + 2, Math.abs(f) * bw / 2, 8)
    x.fillStyle = "rgba(255,255,255,.6)"; x.fillRect(meio - 0.5, y, 1, 12)
    x.fillStyle = "#e5e7eb"; x.textAlign = "left"; x.font = "11px system-ui"; x.fillText(rot, bx + bw + 6, y + 10)
  }
  const cheia = (rot: string, v: number, y: number, cor: string) => {
    x.fillStyle = "rgba(0,0,0,.5)"; x.fillRect(bx, y, bw, 12)
    x.fillStyle = cor; x.fillRect(bx + 2, y + 2, (bw - 4) * Math.max(0, Math.min(1, v)), 8)
    x.fillStyle = "#e5e7eb"; x.textAlign = "left"; x.font = "11px system-ui"; x.fillText(rot, bx + bw + 6, y + 10)
  }
  const cmd = p.cmd
  // a barra é desenhada com a esquerda do jogador à esquerda da tela
  centrada("volante", -(cmd?.volante ?? 0), py + 4, "#93c5fd")
  centrada(`roda ${Math.round(Math.abs(c.delta) * 180 / Math.PI)}°`, -fracaoDoLimite(c), py + 24, "#c4b5fd")
  cheia("gás", cmd?.gas ?? 0, py + 48, COR.bom)
  cheia("freio", cmd?.freio ?? 0, py + 68, COR.ruim)
}

/** Barra de uso do pneu: verde até 85%, amarelo no limite, vermelho saturado. */
function barraPneu(x: CanvasRenderingContext2D, px: number, py: number, rotulo: string, uso: number) {
  const w = 18, h = 70
  x.fillStyle = "rgba(0,0,0,.45)"; x.fillRect(px, py, w, h)
  const f = Math.min(1, uso)
  x.fillStyle = uso >= 1 ? COR.ruim : uso > 0.85 ? COR.aviso : COR.bom
  x.fillRect(px + 2, py + 2 + (h - 4) * (1 - f), w - 4, (h - 4) * f)
  x.fillStyle = "#e5e7eb"; x.font = "bold 12px system-ui"; x.textAlign = "center"
  x.fillText(rotulo, px + w / 2, py + h + 14)
}

function minimapa(x: CanvasRenderingContext2D, p: Pista, c: Carro, fx: number | null, fy: number | null, cx: number, cy: number, tam: number, rivais: EstadoHud["rivais"] = []) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
  for (let i = 0; i < p.n; i += 8) { minX = Math.min(minX, p.x[i]); maxX = Math.max(maxX, p.x[i]); minY = Math.min(minY, p.y[i]); maxY = Math.max(maxY, p.y[i]) }
  const k = tam / Math.max(maxX - minX, maxY - minY)
  const ox = cx - ((minX + maxX) / 2) * k, oy = cy + ((minY + maxY) / 2) * k
  x.strokeStyle = "rgba(255,255,255,.75)"; x.lineWidth = 3
  x.beginPath()
  for (let i = 0; i <= p.n; i += 4) { const j = i % p.n; const X = ox + p.x[j] * k, Y = oy - p.y[j] * k; if (i) x.lineTo(X, Y); else x.moveTo(X, Y) }
  x.stroke()
  if (fx !== null && fy !== null) { x.fillStyle = "#7dd3fc"; x.beginPath(); x.arc(ox + fx * k, oy - fy * k, 4, 0, 7); x.fill() }
  for (const r of rivais) {
    x.fillStyle = `#${r.cor.toString(16).padStart(6, "0")}`; x.strokeStyle = "#111"; x.lineWidth = 1
    x.beginPath(); x.arc(ox + r.x * k, oy - r.y * k, 3.5, 0, 7); x.fill(); x.stroke()
  }
  x.fillStyle = "#f43f5e"; x.beginPath(); x.arc(ox + c.x * k, oy - c.y * k, 5, 0, 7); x.fill()
}

/**
 * Gráfico da telemetria: velocidade por metro da volta atual (branco) contra a melhor
 * (azul), gás (verde) e freio (vermelho) da atual embaixo, e quanto tempo a atual
 * perdeu ou ganhou até aqui. A referência é a melhor volta, ou a última se não houver.
 */
function graficoTelemetria(x: CanvasRenderingContext2D, px: number, py: number, lw: number, lh: number, t: Telemetria, comprimento: number) {
  const ref: Volta | null = t.melhor ?? t.ultima
  const n = Math.ceil(comprimento / PASSO_TELEMETRIA)
  x.save(); x.shadowBlur = 0
  x.fillStyle = "rgba(0,0,0,.55)"; x.fillRect(px, py, lw, lh)
  const hv = lh - 34, base = py + 6 + hv
  const X = (i: number) => px + 6 + (i / n) * (lw - 12)
  const Y = (kmh: number) => base - Math.min(1, kmh / 280) * hv
  const curva = (v: number[], cor: string, ate = v.length) => {
    x.strokeStyle = cor; x.lineWidth = 1.5; x.beginPath()
    for (let i = 0; i < ate; i++) {
      if (i) x.lineTo(X(i), Y(v[i]))
      else x.moveTo(X(i), Y(v[i]))
    }
    x.stroke()
  }
  if (ref) curva(ref.v, "rgba(125,211,252,.9)")
  const a = t.atual
  curva(a.v, "#fff")
  // gás e freio da volta atual
  for (let i = 0; i < a.v.length; i++) {
    if (a.gas[i] > 0.05) { x.fillStyle = `rgba(74,222,128,${0.3 + 0.6 * a.gas[i]})`; x.fillRect(X(i), py + lh - 24, 2, 8) }
    if (a.freio[i] > 0.05) { x.fillStyle = `rgba(248,113,113,${0.3 + 0.6 * a.freio[i]})`; x.fillRect(X(i), py + lh - 14, 2, 8) }
  }
  x.font = "bold 11px system-ui"; x.textAlign = "left"
  x.fillStyle = "#fff"; x.fillText("ATUAL", px + 8, py + 16)
  x.fillStyle = "rgba(125,211,252,.95)"; x.fillText(ref === t.melhor && ref ? "MELHOR" : ref ? "ÚLTIMA" : "sem referência", px + 52, py + 16)
  if (ref && a.v.length > 1) {
    const p = perdaPorTrecho(a, ref), d = p[Math.min(p.length, a.v.length) - 1] ?? 0
    x.textAlign = "right"; x.fillStyle = d > 0 ? COR.ruim : COR.bom
    x.fillText(`${d > 0 ? "+" : "−"}${Math.abs(d).toFixed(2)} s até aqui`, px + lw - 8, py + 16)
  }
  x.restore()
}

/** Linhas de velocidade: começam aos 120 km/h e ficam mais fortes até ~260. */
export const VELOCIDADE_TELA = { de: 120, ate: 260, tracos: 26 }

/**
 * Traços nas bordas da tela que correm para fora a partir do ponto de fuga, mais
 * densos e longos com a velocidade, e uma vinheta escura nos cantos. Só desenho: dá a
 * sensação de velocidade que a câmera sozinha não dava (playtest: "a emoção não existe").
 */
function linhasVelocidade(x: CanvasRenderingContext2D, L: number, kmh: number, t: number, nitro = false) {
  // com o nitro aceso (dono, 27/12: "o nitro não mudou quase nada"): os traços ficam ciano, mais
  // fortes e mais numerosos, e a borda da tela ganha um brilho azul, como o empurrão nas costas
  const u0 = Math.min(1, Math.max(0, (kmh - VELOCIDADE_TELA.de) / (VELOCIDADE_TELA.ate - VELOCIDADE_TELA.de)))
  const u = nitro && kmh > 30 ? Math.min(1, Math.max(0.55, u0 + 0.35)) : u0
  if (u <= 0) return
  const cx = L / 2, cy = 250 // ponto de fuga, mais ou menos no horizonte
  x.save(); x.shadowBlur = 0
  // vinheta
  const g = x.createRadialGradient(cx, 270, 200, cx, 270, Math.max(L, 540) * 0.75)
  g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, `rgba(0,0,0,${0.35 * u})`)
  x.fillStyle = g; x.fillRect(0, 0, L, 540)
  if (nitro) {
    const b = x.createRadialGradient(cx, 270, 240, cx, 270, Math.max(L, 540) * 0.7)
    b.addColorStop(0, "rgba(34,211,238,0)"); b.addColorStop(1, `rgba(34,211,238,${0.16 + 0.06 * Math.sin(t * 40)})`)
    x.fillStyle = b; x.fillRect(0, 0, L, 540)
  }
  // traços: cada um nasce num ângulo fixo e escorre para fora, em ciclo
  x.strokeStyle = nitro ? `rgba(165,243,252,${0.25 + 0.35 * u})` : `rgba(255,255,255,${0.1 + 0.25 * u})`; x.lineCap = "round"
  const n = nitro ? Math.round(VELOCIDADE_TELA.tracos * 1.7) : VELOCIDADE_TELA.tracos
  for (let k = 0; k < n; k++) {
    const ang = k * 2.39996 // ângulo áureo: espalha sem padrão
    const fase = (t * (1.2 + 2.5 * u + (nitro ? 1.5 : 0)) + k * 0.37) % 1
    const r0 = 260 + fase * 380, r1 = r0 + 30 + 90 * u
    const ca = Math.cos(ang), sa = Math.sin(ang) * 0.62 // tela larga: achata em y
    x.lineWidth = 1 + 1.5 * u * fase
    x.beginPath(); x.moveTo(cx + ca * r0, cy + sa * r0); x.lineTo(cx + ca * r1, cy + sa * r1); x.stroke()
  }
  x.restore()
}

/**
 * Vento: seta para onde o ar anda, vista do carro (para cima é a frente), força e se
 * é contra, a favor ou de lado. Vento contra na reta tira velocidade e na freada ajuda.
 */
function indicadorVento(x: CanvasRenderingContext2D, cx: number, cy: number, w: Mundo) {
  const c = w.carro, f = Math.hypot(w.ar.x, w.ar.y)
  const rel = Math.atan2(w.ar.y, w.ar.x) - c.psi
  const sx = -Math.sin(rel), sy = -Math.cos(rel) // corpo → tela: frente para cima, esquerda para a esquerda
  x.save(); x.shadowBlur = 0
  x.fillStyle = "rgba(0,0,0,.4)"; x.beginPath(); x.arc(cx, cy, 22, 0, 7); x.fill()
  x.strokeStyle = "#e0f2fe"; x.fillStyle = "#e0f2fe"; x.lineWidth = 3
  const k = 8 + Math.min(1, f / 9) * 9
  x.beginPath(); x.moveTo(cx - sx * k, cy - sy * k); x.lineTo(cx + sx * k, cy + sy * k); x.stroke()
  const ax = cx + sx * (k + 5), ay = cy + sy * (k + 5), px = -sy, py = sx
  x.beginPath(); x.moveTo(ax, ay); x.lineTo(ax - sx * 8 + px * 5, ay - sy * 8 + py * 5); x.lineTo(ax - sx * 8 - px * 5, ay - sy * 8 - py * 5); x.closePath(); x.fill()
  const frente = Math.cos(rel)
  const tipo = frente < -0.5 ? "CONTRA" : frente > 0.5 ? "A FAVOR" : "DE LADO"
  x.textAlign = "center"; x.font = "bold 11px system-ui"; x.fillStyle = "#e0f2fe"
  x.fillText(`VENTO ${Math.round(f * 3.6)} km/h`, cx, cy + 36)
  x.fillStyle = "rgba(224,242,254,.75)"; x.fillText(tipo, cx, cy + 49)
  x.restore()
}

// ---- o HUD enxuto do toque (hud-zoom.ts hudCompacto; dono, 28/12: "o HUD no celular tá EXTREMAMENTE poluído") ----

type Peca = { texto: string; fonte: string; cor: string }
const medir = (x: CanvasRenderingContext2D, p: Peca) => { x.font = p.fonte; return x.measureText(p.texto).width }

/** O vento num ícone (a seta para onde o ar anda, vista do carro) e a força ao lado, em `cx, cy`. */
function ventoMiudo(x: CanvasRenderingContext2D, cx: number, cy: number, w: Mundo) {
  const f = Math.hypot(w.ar.x, w.ar.y), rel = Math.atan2(w.ar.y, w.ar.x) - w.carro.psi
  const sx = -Math.sin(rel), sy = -Math.cos(rel), k = 5
  x.strokeStyle = "#e0f2fe"; x.fillStyle = "#e0f2fe"; x.lineWidth = 2
  x.beginPath(); x.arc(cx, cy, 9, 0, 7); x.strokeStyle = "rgba(224,242,254,.45)"; x.lineWidth = 1; x.stroke()
  x.strokeStyle = "#e0f2fe"; x.lineWidth = 2
  x.beginPath(); x.moveTo(cx - sx * k, cy - sy * k); x.lineTo(cx + sx * k, cy + sy * k); x.stroke()
  const ax = cx + sx * (k + 2), ay = cy + sy * (k + 2), px = -sy, py = sx
  x.beginPath(); x.moveTo(ax, ay); x.lineTo(ax - sx * 5 + px * 3, ay - sy * 5 + py * 3); x.lineTo(ax - sx * 5 - px * 3, ay - sy * 5 - py * 3); x.closePath(); x.fill()
  x.font = "bold 10px system-ui"; x.textAlign = "left"; x.fillText(String(Math.round(f * 3.6)), cx + 12, cy + 4)
  x.textAlign = "left"
}

/** Largura do ícone do vento com o número ao lado. */
const LARG_VENTO = 34

/**
 * As linhas da faixa do alto do HUD enxuto. Primeira: posição, volta, tempo da volta e o delta do
 * fantasma. Segunda, miúda: a penalidade, a melhor volta (ou a volta inválida) e só o rival logo à
 * frente e o logo atrás (no lugar da classificação inteira, dos setores, da meta e da última).
 */
export function linhasDaFaixa(w: Pick<Mundo, "invalida" | "melhor">, tv: number | null | undefined, e: Pick<EstadoHud, "placar" | "posicoes" | "vizinhos" | "rebobinou">, delta: number | null): [Peca[], Peca[]] {
  const pos = e.placar ? { p: e.placar.posicao, de: e.placar.total } : e.posicoes?.length ? { p: e.posicoes.findIndex((q) => q.eu) + 1, de: e.posicoes.length } : null
  const l1: Peca[] = [], l2: Peca[] = [], miuda = "bold 10px system-ui"
  if (pos && pos.p > 0) l1.push({ texto: `P${pos.p}/${pos.de}`, fonte: "bold 19px ui-monospace, monospace", cor: "#facc15" })
  if (e.placar) l1.push({ texto: `V${e.placar.volta}`, fonte: "bold 15px ui-monospace, monospace", cor: e.placar.ultima ? "#fb923c" : "#fff" })
  if (tv !== undefined) l1.push({ texto: formatar(tv), fonte: "bold 17px ui-monospace, monospace", cor: w.invalida && tv !== null ? COR.ruim : tv === null ? "rgba(229,231,235,.55)" : "#fff" })
  if (delta !== null) l1.push({ texto: sinal(delta), fonte: "bold 14px ui-monospace, monospace", cor: delta <= 0 ? COR.bom : COR.ruim })
  if (e.placar && e.placar.penal > 0) l2.push({ texto: `+${e.placar.penal} s`, fonte: miuda, cor: COR.ruim })
  if (tv !== undefined) {
    if (w.invalida && tv !== null) l2.push({ texto: e.rebobinou ? "INVÁLIDA · rebobinou" : "VOLTA INVÁLIDA", fonte: miuda, cor: COR.ruim })
    else if (w.melhor !== null) l2.push({ texto: `MELHOR ${formatar(w.melhor)}`, fonte: miuda, cor: "#e5e7eb" })
  }
  const v = e.vizinhos
  if (v?.frente && v.frente.m < 400) l2.push({ texto: `▲ ${v.frente.nome} ${Math.round(v.frente.m)} m`, fonte: miuda, cor: v.frente.m < 30 ? "#facc15" : "#e5e7eb" })
  if (v?.tras && v.tras.m < 150) l2.push({ texto: `▼ ${v.tras.nome} ${Math.round(v.tras.m)} m`, fonte: miuda, cor: v.tras.m < 20 ? COR.ruim : "#cbd5e1" })
  return [l1, l2]
}

/** Desenha a faixa do alto à esquerda (unidades do quadro de 540, sem o zoom); devolve onde ela acaba embaixo. */
function faixaCompacta(x: CanvasRenderingContext2D, w: Mundo, e: EstadoHud, delta: number | null): number {
  const tv = e.semVolta ? undefined : tempoDaVolta(w)
  const [l1, l2] = linhasDaFaixa(w, tv, e, delta)
  // só o vento não abre a faixa: nos modos sem volta nem rivais (trânsito, arrancada) o alto à esquerda é do placar deles
  if (!l1.length && !l2.length) return 0
  const vento = !!w.vento
  const g1 = 10, g2 = 9, px = 14, py = 8
  const w1 = l1.reduce((t, p) => t + medir(x, p), 0) + g1 * Math.max(0, l1.length - 1) + (vento ? LARG_VENTO + (l1.length ? g1 : 0) : 0)
  const w2 = l2.reduce((t, p) => t + medir(x, p), 0) + g2 * Math.max(0, l2.length - 1)
  const tem1 = l1.length > 0 || vento, h = 6 + (tem1 ? 22 : 0) + (l2.length ? 14 : 0) + 2
  x.save(); x.shadowBlur = 0; x.textAlign = "left"
  x.fillStyle = "rgba(0,0,0,.45)"; x.beginPath(); x.roundRect(px - 6, py - 2, Math.max(w1, w2) + 12, h, 8); x.fill()
  x.shadowColor = "rgba(0,0,0,.6)"; x.shadowBlur = 4
  let cx = px
  const y1 = py + 20
  for (const p of l1) { x.font = p.fonte; x.fillStyle = p.cor; x.fillText(p.texto, cx, y1); cx += x.measureText(p.texto).width + g1 }
  if (vento) ventoMiudo(x, cx + 9, y1 - 6, w)
  cx = px
  const y2 = tem1 ? y1 + 15 : py + 12
  for (const p of l2) { x.font = p.fonte; x.fillStyle = p.cor; x.fillText(p.texto, cx, y2); cx += x.measureText(p.texto).width + g2 }
  x.restore()
  return py - 2 + h
}

/** Uma placa no meio, centrada em `L / 2` a partir de `y`: as linhas uma embaixo da outra, com a barra de cor à esquerda. */
function placaDoCentro(x: CanvasRenderingContext2D, L: number, y: number, linhas: (Peca & { alfa?: number })[], barra?: string) {
  const tam = (p: Peca) => Number(/(\d+)px/.exec(p.fonte)?.[1] ?? 12)
  const larg = Math.min(L * 0.56, Math.max(...linhas.map((p) => medir(x, p))) + 28)
  const h = linhas.reduce((t, p) => t + tam(p) + 5, 0) + 9
  x.save(); x.shadowBlur = 0; x.textAlign = "center"
  x.fillStyle = "rgba(0,0,0,.55)"; x.beginPath(); x.roundRect(L / 2 - larg / 2, y, larg, h, 8); x.fill()
  if (barra) { x.fillStyle = barra; x.fillRect(L / 2 - larg / 2, y + 4, 4, h - 8) }
  let yy = y + 5
  for (const p of linhas) {
    yy += tam(p) + 1
    x.globalAlpha = p.alfa ?? 1; x.font = p.fonte; x.fillStyle = p.cor; x.fillText(p.texto, L / 2, yy, larg - 16)
    yy += 4
  }
  x.restore()
}

/** O semáforo do HUD enxuto: menor, no lugar da mensagem do meio. */
function semaforoMiudo(x: CanvasRenderingContext2D, L: number, y: number, l: Largada) {
  const r = 9, passo = 26, x0 = L / 2 - (passo * (LARGADA.luzes - 1)) / 2, cy = y + 18
  x.save(); x.shadowBlur = 0
  x.fillStyle = "rgba(0,0,0,.7)"; x.beginPath(); x.roundRect(L / 2 - 76, y, 152, 36, 8); x.fill()
  x.textAlign = "center"
  if (!l.apagou) {
    for (let i = 0; i < LARGADA.luzes; i++) { x.beginPath(); x.arc(x0 + i * passo, cy, r, 0, 7); x.fillStyle = i < l.acesas ? "#ef4444" : "#3f3f46"; x.fill() }
  } else if (l.reacao === null) { x.fillStyle = COR.bom; x.font = "bold 24px system-ui"; x.fillText("VAI!", L / 2, cy + 9) }
  else {
    const boa = l.reacao <= LARGADA.boa
    x.fillStyle = boa ? COR.bom : "#fff"; x.font = "bold 13px system-ui"
    x.fillText(`${boa ? "PERFEITA" : "REAÇÃO"} ${l.reacao.toFixed(3).replace(".", ",")} s`, L / 2, cy + 5)
  }
  x.restore()
}

/**
 * O meio do HUD enxuto: uma mensagem por vez (hud-zoom.ts ORDEM_DO_CENTRO), curta, acima do
 * horizonte (não tapa o carro nem a pista logo à frente). No computador cada uma tem o seu lugar.
 */
function centroCompacto(x: CanvasRenderingContext2D, L: number, y: number, e: EstadoHud, erro: string | null, corte: ReturnType<typeof nitroNoCorte> | null) {
  const pd = e.drs ?? null
  const m: MensagemDoCentro | null = mensagemDoCentro({
    largada: !!e.largada, erro: erro !== null, aviso: !!e.aviso, volta: !!e.fimVolta,
    drs: !!pd && (pd.tom === "perto" || pd.tom === "disponivel" || pd.tom === "fechado"), nitro: !!corte, engenheiro: !!e.engenheiro,
  })
  if (m === "largada") semaforoMiudo(x, L, y, e.largada!)
  else if (m === "erro") placaDoCentro(x, L, y, [{ texto: erro!, fonte: "bold 15px system-ui", cor: "#fbbf24" }])
  else if (m === "aviso") placaDoCentro(x, L, y, [{ texto: e.aviso!.titulo, fonte: "bold 14px system-ui", cor: "#fff" }, ...(e.aviso!.linha ? [{ texto: e.aviso!.linha, fonte: "10px system-ui", cor: "rgba(255,255,255,.75)" }] : [])])
  else if (m === "volta") {
    const f = e.fimVolta!
    const rot = f.medalha ? `MEDALHA DE ${NOME_MEDALHA[f.medalha]}!` : f.melhor ? "MELHOR VOLTA!" : f.valida ? "VOLTA" : "NÃO VALEU"
    placaDoCentro(x, L, y, [
      { texto: formatar(f.tempo), fonte: "bold 22px ui-monospace, monospace", cor: f.valida ? "#fff" : COR.ruim },
      { texto: rot, fonte: "bold 11px system-ui", cor: f.medalha ? COR_MEDALHA[f.medalha] : f.melhor ? COR_SETOR.roxo : f.valida ? "#e5e7eb" : COR.ruim },
    ], f.melhor ? COR_SETOR.roxo : undefined)
  } else if (m === "drs") {
    const p = pd!, cor = p.tom === "disponivel" ? "#22c55e" : p.tom === "perto" ? "#facc15" : "#f87171"
    const alfa = p.tom === "disponivel" ? 0.65 + 0.35 * Math.sin(performance.now() / 160) : 1
    placaDoCentro(x, L, y, [{ texto: p.texto, fonte: "bold 14px system-ui", cor, alfa }, ...(p.tom === "fechado" && p.dica ? [{ texto: p.dica, fonte: "10px system-ui", cor: "rgba(229,231,235,.9)" }] : [])], cor)
  } else if (m === "nitro") placaDoCentro(x, L, y, [{ texto: corte === "suba" ? "NITRO NO CORTE: SUBA A MARCHA" : "NO LIMITE: O NITRO NÃO PASSA", fonte: "bold 12px system-ui", cor: "#fb923c" }])
  else if (m === "engenheiro") placaDoCentro(x, L, y, [{ texto: e.engenheiro!.frase, fonte: "bold 12px system-ui", cor: "#fff" }], e.engenheiro!.ganhou ? COR_SETOR.verde : COR_SETOR.amarelo)
}

/** Onde a mensagem do meio do HUD enxuto começa (unidades do quadro de 540): acima do horizonte; com um cartão no meio (aula, escola, tutorial, drift), embaixo dele. */
export const CENTRO_COMPACTO = { y: 150, comCartao: 222 }

export function desenharHud(x: CanvasRenderingContext2D, W: number, H: number, w: Mundo, e: EstadoHud, freando: boolean, fantasma: { x: number; y: number } | null) {
  const c = w.carro, s = H / 540 // tudo desenhado em 960×540 e escalado
  const compacto = hudCompacto(e.toque)
  let corte: ReturnType<typeof nitroNoCorte> | null = null
  x.clearRect(0, 0, W, H)
  x.save()
  x.scale(s, s)
  const L = W / s
  x.textBaseline = "alphabetic"
  linhasVelocidade(x, L, velocidade(c) * 3.6, w.t, !!c.nitroAceso && !e.calma)

  // velocidade (no toque, o bloco todo encosta à esquerda dos botões de freio e gás, que
  // ocupam ~168 px de tela no canto: Toque.tsx)
  x.save()
  // (px de tela → unidades do HUD: a tela tem clientWidth px e L unidades)
  const daDireita = e.toque ? e.toque * L / Math.max(1, x.canvas.clientWidth || W) : 0
  const z = e.zoom
  noCanto(x, L - daDireita, 540, z)
  x.translate(-daDireita, 0)
  x.textAlign = "right"; x.fillStyle = "#fff"; x.font = "bold 54px system-ui"
  x.shadowColor = "rgba(0,0,0,.6)"; x.shadowBlur = 6
  x.fillText(String(Math.round(velocidade(c) * 3.6)), L - 36, 510)
  x.font = "bold 14px system-ui"; x.fillText("km/h", L - 36, 526)
  // marcha e giro: barra vermelha perto do corte
  const cb = c.cambio, mt = c.def.motor
  x.font = "bold 26px system-ui"; x.fillText(cb.re ? "R" : `${cb.marcha}ª`, L - 36, 452)
  // sequencial: o modo embaixo da barra, e a redução recusada pisca em vermelho
  x.font = "bold 10px system-ui"; x.fillStyle = cb.recusou > 0 || cb.semEmbreagem > 0 || (cb.pareParaRe ?? 0) > 0 ? "#ef4444" : cb.embreagem ? "#facc15" : "rgba(229,231,235,.8)"
  // (no toque só os avisos: o bloco fica colado no volante)
  x.fillText((cb.pareParaRe ?? 0) > 0 ? (cb.re ? "PARE PARA ENGATAR A 1ª" : "PARE PARA ENGATAR A RÉ") : cb.recusou > 0 ? "GIRO ALTO: NÃO REDUZ" : cb.semEmbreagem > 0 ? "APERTE A EMBREAGEM" : cb.lancando ? "LARGADA: SOLTE O FREIO" : cb.embreagem ? "EMBREAGEM" : cb.comEmbreagem ? "MANUAL · EMBREAGEM + MARCHA" : e.toque ? "" : cb.manual ? "SEQUENCIAL" : "AUTOMÁTICO", L - 86, 464)
  // o motor quente (carro.ts MOTOR_QUENTE) toma o lugar do nome do acerto, em vermelho
  const quente = (c.motorCalor ?? 0) > 0.75
  if (quente) {
    const perde = Math.round((1 - fatorDoCalor(c)) * 100)
    x.fillStyle = (c.motorCalor ?? 0) > 1 ? "#ef4444" : "#fb923c"
    x.fillText(perde > 0 ? `MOTOR QUENTE −${perde}%` : "MOTOR ESQUENTANDO", L - 86, 430)
  } else if (e.acerto && !e.toque) x.fillText(e.acerto.toUpperCase(), L - 86, 430) // em cima da barra de giro
  // as luzes de troca (pacote do carro, 24/12): 10 LEDs em cima da marcha, verdes, amarelos e
  // vermelhos chegando no giro de subir; no giro de subir, todos piscam em azul
  const ini = mt.rpmSobe - LUZES_TROCA.faixa, acesas = Math.round(LUZES_TROCA.n * (cb.rpm - ini) / LUZES_TROCA.faixa)
  if (!cb.re && acesas > 0) {
    const pisca = cb.rpm >= mt.rpmSobe
    for (let k = 0; k < LUZES_TROCA.n; k++) {
      const aceso = pisca ? Math.floor(performance.now() / 70) % 2 === 0 : k < acesas
      x.fillStyle = !aceso ? "rgba(0,0,0,.45)" : pisca ? "#60a5fa" : k < 4 ? "#22c55e" : k < 7 ? "#facc15" : "#ef4444"
      x.beginPath(); x.arc(L - 76 + k * 7, 418, 2.6, 0, 7); x.fill()
    }
  }
  x.fillStyle = "#fff"
  // vácuo: colado em quem vai à frente o ar abre e o carro anda mais (disputa.ts vacuoAtras)
  const vac = c.vacuo ?? 0
  if (vac > 0.15) {
    x.fillStyle = "#67e8f9"; x.font = "bold 12px system-ui"; x.globalAlpha = Math.min(1, 0.4 + vac)
    x.fillText(`${"›".repeat(1 + Math.min(2, Math.floor(vac * 3)))} VÁCUO`, L - 86, e.acerto && !e.toque ? 414 : 430)
    x.globalAlpha = 1
  }
  // DRS (drs.ts placaDRS): a etiqueta em cima da barra de giro, sempre na pista com zona
  // (dono, 24/12: "tem q ter algo mostrando q DRS ou Hybrid estao ou nao sendo usados"), e em cima
  // dela o que vale agora (dono, 27/12: "o jogo decide quando vale?"): "DRS EM 300 m" chegando,
  // "DRS DISPONÍVEL · aperte 8" verde piscando, "DRS ABERTO", ou fechado e por quê
  const pd = e.drs ?? null, larg = pd?.tom === "apagado" && pd.texto === "DRS OFF" ? 56 : 40
  if (pd) {
    x.shadowBlur = 0
    const tom = pd.tom, pisca = 0.65 + 0.35 * Math.sin(performance.now() / 160)
    const cor = tom === "aberto" || tom === "disponivel" ? "#22c55e" : tom === "perto" ? "#facc15" : tom === "fechado" ? "#f87171" : "rgba(229,231,235,.35)"
    if (tom === "aberto") { x.fillStyle = "#16a34a"; x.fillRect(L - 236, 404, larg, 16) }
    else {
      x.fillStyle = "rgba(0,0,0,.45)"; x.fillRect(L - 236, 404, larg, 16)
      if (tom === "disponivel") x.globalAlpha = pisca
      x.strokeStyle = cor; x.lineWidth = tom === "apagado" ? 1 : 2; x.strokeRect(L - 235, 405, larg - 2, 14)
    }
    x.fillStyle = tom === "aberto" ? "#fff" : tom === "apagado" ? (larg > 40 ? "rgba(229,231,235,.4)" : "rgba(229,231,235,.7)") : cor
    x.font = "bold 12px system-ui"; x.textAlign = "center"; x.fillText(larg > 40 ? "DRS OFF" : "DRS", L - 236 + larg / 2, 416)
    x.globalAlpha = 1
    if (tom !== "apagado" && !compacto) {
      // a frase em duas linhas, à esquerda, em cima das etiquetas (fundo escuro para ler na pista clara)
      x.textAlign = "left"; x.font = "bold 13px system-ui"
      const w1 = x.measureText(pd.texto).width
      x.font = "bold 10px system-ui"
      const w2 = pd.dica ? x.measureText(pd.dica).width : 0
      x.fillStyle = "rgba(0,0,0,.5)"; x.fillRect(L - 240, 370, Math.max(w1, w2) + 8, pd.dica ? 31 : 18)
      if (tom === "disponivel") x.globalAlpha = pisca
      x.font = "bold 13px system-ui"; x.fillStyle = cor; x.fillText(pd.texto, L - 236, 384)
      x.globalAlpha = 1
      if (pd.dica) { x.font = "bold 10px system-ui"; x.fillStyle = "rgba(229,231,235,.9)"; x.fillText(pd.dica, L - 236, 397) }
      x.textAlign = "right"
    }
  }
  x.fillStyle = "#fff"
  x.shadowBlur = 0
  const bw = 150, bx = L - 236, by = 438
  x.fillStyle = "rgba(0,0,0,.45)"; x.fillRect(bx, by, bw, 12)
  x.fillStyle = cb.rpm > mt.rpmSobe - 300 ? "#ef4444" : cb.rpm > mt.rpmSobe - 1500 ? "#facc15" : "#e5e7eb"
  x.fillRect(bx + 2, by + 2, (bw - 4) * Math.min(1, cb.rpm / mt.rpmCorte), 8)
  // turbo (motor.ts): a pressão, num fio azul embaixo do giro (só nos carros com turbo)
  if (mt.turbo) {
    x.fillStyle = "rgba(0,0,0,.45)"; x.fillRect(bx, by + 13, bw, 4)
    x.fillStyle = "#38bdf8"; x.fillRect(bx + 1, by + 14, (bw - 2) * cb.pressao, 2)
  }
  // híbrido (carro.ts, `Hibrido`): a bateria em verde embaixo do giro; usando, acende e diz "ELÉTRICO"
  const hb = c.def.hibrido
  if (hb && c.bateria !== undefined) {
    const yb = by + (mt.turbo ? 19 : 14), frac = c.bateria / hb.kj, usando = (c.eletrico ?? 0) > 0
    // a etiqueta ao lado da do DRS: verde cheia empurrando, cinza parada, laranja com a bateria no fim
    const hx = L - 236 + larg + 6, baixa = frac < 0.15
    if (usando) { x.fillStyle = "#16a34a"; x.fillRect(hx, 404, 40, 16) }
    else { x.fillStyle = "rgba(0,0,0,.45)"; x.fillRect(hx, 404, 40, 16); x.strokeStyle = baixa ? "#f97316" : "rgba(229,231,235,.35)"; x.lineWidth = 1; x.strokeRect(hx + 0.5, 404.5, 39, 15) }
    x.fillStyle = usando ? "#fff" : baixa ? "#fb923c" : "rgba(229,231,235,.7)"; x.font = "bold 12px system-ui"; x.textAlign = "center"
    x.fillText(usando ? "⚡ ON" : "⚡ OFF", hx + 20, 416); x.textAlign = "right"
    x.fillStyle = "rgba(0,0,0,.45)"; x.fillRect(bx, yb, bw, 6)
    x.fillStyle = usando ? "#4ade80" : frac < 0.15 ? "#f97316" : "#16a34a"; x.fillRect(bx + 1, yb + 1, (bw - 2) * frac, 4)
    x.font = "bold 9px system-ui"; x.textAlign = "left"; x.fillStyle = usando ? "#4ade80" : "rgba(229,231,235,.75)"
    x.fillText(usando ? "⚡ ELÉTRICO" : `HÍBRIDO ${Math.round(frac * 100)}%`, bx, yb + 15); x.textAlign = "right"
  }
  // nitro (nitro.ts): a etiqueta ao lado da do ⚡ (ou da do DRS) é a própria barra: o azul enche
  // com a garrafa; aceso, ciano cheio piscando; vazia, contorno laranja
  if (c.def.nitro) {
    const nx = L - 236 + larg + 6 + (hb ? 46 : 0), frac = fracaoDoNitro(c), aceso = !!c.nitroAceso, vazia = frac < 0.02
    x.fillStyle = "rgba(0,0,0,.45)"; x.fillRect(nx, 404, 48, 16)
    x.fillStyle = aceso ? `rgba(34,211,238,${0.75 + 0.25 * Math.sin(performance.now() / 45)})` : "#2563eb"; x.fillRect(nx + 1, 405, 46 * frac, 14)
    x.strokeStyle = vazia ? "#f97316" : aceso ? "#67e8f9" : "rgba(229,231,235,.35)"; x.lineWidth = 1; x.strokeRect(nx + 0.5, 404.5, 47, 15)
    x.fillStyle = aceso ? "#0b1220" : vazia ? "#fb923c" : "#fff"; x.font = "bold 11px system-ui"; x.textAlign = "center"
    x.fillText("N₂O", nx + 24, 416); x.textAlign = "right"
    // apertado e fechado no corte: o porquê, para não parecer que o nitro não funciona
    corte = e.nitroPedido && !aceso && !vazia ? nitroNoCorte(c) : null
    if (corte && !compacto) {
      x.font = "bold 12px system-ui"; x.fillStyle = "#fb923c"
      x.fillText(corte === "suba" ? "NITRO NO CORTE: SUBA A MARCHA" : "NO LIMITE: O NITRO NÃO PASSA DAQUI", L - 36, 362)
    }
  }
  // combustível (carro.ts COMBUSTIVEL): os litros embaixo do modo do câmbio, à esquerda; baixo, laranja; seco, vermelho
  if (c.combustivel !== undefined) {
    const baixo = c.combustivel < COMBUSTIVEL.porVolta * 1.25, seco = c.combustivel <= 0
    x.font = "bold 10px system-ui"; x.textAlign = "left"; x.fillStyle = seco ? "#ef4444" : baixo ? "#fb923c" : "rgba(229,231,235,.8)"
    x.fillText(seco ? "SEM COMBUSTÍVEL" : `⛽ ${c.combustivel.toFixed(1)} L${baixo ? " · BAIXO" : ""}`, bx, c.def.hibrido ? by + (mt.turbo ? 19 : 14) + 27 : by + 38)
    x.textAlign = "right"
  }

  x.restore()
  x.shadowColor = "rgba(0,0,0,.6)"; x.shadowBlur = 6

  // tempo da volta, última, melhor, delta
  x.textAlign = "left"
  // o alto à esquerda: a volta, os setores, as medalhas e as posições
  const d = e.fantasmaLigado ? deltaFantasma(w) : null
  const ultimo = w.eventos[w.eventos.length - 1]
  const erro = ultimo && w.t - ultimo.t < 2.5 && !e.semErro
    ? (() => { const pen = e.penalidade ? (e.advertencia ? TEXTO_ADVERTENCIA : TEXTO_PENALIDADE)[ultimo.erro] : undefined; return pen ? pen(e.penalidade!) : TEXTO_ERRO[ultimo.erro] })()
    : null
  let fimDaFaixa = 0
  x.save(); noCanto(x, 0, 0, z)
  if (compacto) fimDaFaixa = faixaCompacta(x, w, e, d)
  else {
    if (!e.semVolta) painelVolta(x, L, w, e)
    if (e.posicoes && !e.teclas) faixaPosicoes(x, 24, 180, e.posicoes)
  }
  x.restore()
  if (compacto) {
    // o meio: uma mensagem por vez (semáforo, erro, aviso, volta, DRS, nitro, engenheiro)
    const y0 = e.cartaoNoMeio ? CENTRO_COMPACTO.comCartao : CENTRO_COMPACTO.y
    x.save(); noCanto(x, L / 2, y0, z); centroCompacto(x, L, y0, e, erro, corte); x.restore()
  }
  // o alto no meio: letreiros, semáforo e o delta do fantasma
  x.save(); noCanto(x, L / 2, 0, z)
  if (!compacto) {
    if (e.fimVolta) letreiroVolta(x, L, e.fimVolta)
    if (e.engenheiro) letreiroEngenheiro(x, L, e.engenheiro)
    if (e.largada) semaforo(x, L, e.largada)
  }
  if (d !== null && !compacto) {
    // ao lado do retrovisor (em cima dele não se lia nem um nem outro)
    x.textAlign = "left"; x.font = "bold 24px ui-monospace, monospace"
    x.fillStyle = d <= 0 ? COR.bom : COR.ruim
    x.fillText(sinal(d), L / 2 + 154, 48)
  }
  x.restore()

  // pneus (frente e trás): dá para ver quem saturou antes da saída
  x.shadowBlur = 0
  if (!e.toque) {
  barraPneu(x, 24, 420, "F", c.usoF)
  barraPneu(x, 48, 420, "T", c.usoR)
  x.textAlign = "left"; x.font = "bold 13px system-ui"
  // quase parado o rumo da velocidade não diz nada (rolando 1 km/h para trás dava "180°")
  const b = velocidade(c) < 3 ? 0 : escorrega(c)
  x.fillStyle = Math.abs(b) > 0.12 ? "#fb923c" : "#cbd5e1"
  x.fillText(`DERIVA ${Math.round(Math.abs(b) * 180 / Math.PI)}°`, 76, 440)
  x.fillStyle = freando ? COR.ruim : "#cbd5e1"; x.fillText(freando ? "FREIO" : "", 76, 458)
  // ajudas: acesas quando cortaram neste quadro
  const luz = (nome: string, on: boolean, agindo: boolean, px: number) => {
    x.fillStyle = !on ? "rgba(100,100,100,.6)" : agindo ? "#facc15" : "rgba(34,197,94,.85)"
    x.fillRect(px, 492, 66, 22)
    x.fillStyle = "#111"; x.textAlign = "center"; x.font = "bold 12px system-ui"
    x.fillText(nome, px + 33, 507)
  }
  luz(e.ajudas.tcLeve ? "TC LEVE" : "TC", e.ajudas.tc, c.ajudou && !freando, 24)
  luz("ABS", e.ajudas.abs, c.ajudou && freando, 94)
  luz("DIREÇÃO", e.ajudas.contra, false, 164)
  if (e.controle) luz("CONTROLE", true, false, 234)
  }
  const desce = e.toque ? TOQUE_ALTO * L / Math.max(1, x.canvas.clientWidth || W) : 0
  // o vento cresce para a esquerda, sem cobrir o mapa (que fica do tamanho de sempre: é desenho,
  // não letra, e maior ele descia por cima do pneu)
  x.save(); noCanto(x, e.toque ? L - 170 : L - 40, 0, z)
  if (w.vento && !compacto) indicadorVento(x, e.toque ? L - 225 : L - 90, e.toque ? 62 + desce : 190, w) // no toque, ao lado do mapa: embaixo é do pneu e dos botões
  x.restore()

  // motivo do erro, grande, por 2,5 s (no enxuto, na mensagem do meio)
  x.save(); noCanto(x, L / 2, 0, z)
  if (erro !== null && !compacto) {
    x.textAlign = "center"; x.font = "bold 24px system-ui"
    x.fillStyle = "rgba(0,0,0,.55)"; x.fillRect(L / 2 - 330, 196, 660, 40)
    x.fillStyle = "#fbbf24"; x.fillText(erro, L / 2, 224)
  }

  // abaixo do retrovisor e do painel da corrida (hud-corrida.ts vai até ~132)
  if (e.aviso && !compacto) {
    x.textAlign = "center"; x.shadowBlur = 0
    x.fillStyle = "rgba(0,0,0,.55)"; x.fillRect(L / 2 - 260, 140, 520, 48)
    x.fillStyle = "#fff"; x.font = "bold 18px system-ui"; x.fillText(e.aviso.titulo, L / 2, 161)
    x.fillStyle = "rgba(255,255,255,.75)"; x.font = "12px system-ui"; x.fillText(e.aviso.linha, L / 2, 179)
    x.shadowBlur = 6
  }
  x.restore()

  if (e.etiquetas?.length) etiquetas(x, L, e.etiquetas)
  minimapa(x, w.pista, c, fantasma?.x ?? null, fantasma?.y ?? null, L - 90, 90 + desce, 140, e.rivais)
  if (e.vizinhos && !compacto) {
    // o rival mais perto à frente e atrás, acima do vácuo, do acerto e da marcha (e fora dos botões do toque)
    x.save(); noCanto(x, L - daDireita, 540, z); x.shadowBlur = 0; x.textAlign = "right"; x.font = "bold 13px system-ui"
    const { frente, tras } = e.vizinhos
    if (frente && frente.m < 400) { x.fillStyle = frente.m < 30 ? "#facc15" : "#e5e7eb"; x.fillText(`▲ ${frente.nome} ${Math.round(frente.m)} m`, L - 36 - daDireita, 380) }
    if (tras && tras.m < 150) { x.fillStyle = tras.m < 20 ? COR.ruim : "#cbd5e1"; x.fillText(`▼ ${tras.nome} ${Math.round(tras.m)} m`, L - 36 - daDireita, 397) }
    x.restore()
  }
  if (e.spotter) {
    // "carro à esquerda / à direita": uma faixa na borda daquele lado, no meio da altura
    x.save(); x.shadowBlur = 0
    const esq = e.spotter === "esquerda", bx = esq ? 0 : L - 14
    noCanto(x, esq ? 0 : L, 270, z)
    const g = x.createLinearGradient(esq ? 0 : L, 0, esq ? 14 : L - 14, 0)
    g.addColorStop(0, "rgba(250,204,21,.85)"); g.addColorStop(1, "rgba(250,204,21,0)")
    x.fillStyle = g; x.fillRect(bx, 170, 14, 200)
    // no enxuto, só a faixa e a seta na borda (o letreiro ficava em cima dos botões e dos avisos)
    if (compacto) {
      x.fillStyle = "#facc15"; x.font = "bold 20px system-ui"; x.textAlign = esq ? "left" : "right"
      x.fillText(esq ? "◀" : "▶", esq ? 18 : L - 18, 277)
    } else {
      x.fillStyle = "rgba(0,0,0,.55)"; x.fillRect(esq ? 20 : L - 196, 256, 176, 28)
      x.fillStyle = "#facc15"; x.font = "bold 14px system-ui"; x.textAlign = esq ? "left" : "right"
      x.fillText(esq ? "◀ CARRO À ESQUERDA" : "CARRO À DIREITA ▶", esq ? 30 : L - 30, 275)
    }
    x.restore()
  }
  if (e.teclas) { x.shadowBlur = 0; painelTeclas(x, 24, 250, c, e.teclas, e.rotulos) }
  if (e.telemetria) graficoTelemetria(x, L / 2 - 230, 56, 460, 90, e.telemetria, w.pista.comprimento) // no alto: embaixo cobria o carro

  x.textAlign = "left"; x.font = "12px system-ui"; x.fillStyle = "rgba(255,255,255,.8)"
  if (e.ajuda) {
    const r = e.rotulos
    const linhas = [`${r.gas} gás · ${r.freio} freio e ré · ${r.esq} ${r.dir} volante · ${r.mao} freio de mão · ${r.embreagem} embreagem · ${r.sobe} ${r.reduz} marchas · ${r.hibrido} híbrido · ${r.drs} DRS · ${r.nitro} nitro`, "R volta para a pista · Backspace rebobina 5 s · Enter recomeça · C câmera · Tab olha para trás · 1 retrovisor · G fantasma · L linha de corrida", `${r.buzina} buzina · ${r.farol} farol · ${r.setaEsq} ${r.setaDir} setas · ${r.alerta} alerta · T tração · B ABS · K direção assistida · M som · N carro · V pintura · X pista · U acerto · roda do mouse marchas · Y baixa voltas · O rivais · J telemetria · I teclas · 9 fps · 0 esconde isto · Esc pausa`, "Controle: analógico volante · gatilhos gás e freio (padrão) · Y volta à pista · X câmera · Start pausa · teclas e botões mudam em Controles, no lobby"]
    // quebra nos " · " para não passar por baixo do câmbio e do velocímetro (à direita)
    const max = L - 246 - 200, quebradas: string[] = []
    for (const l of linhas) {
      let atual = ""
      for (const p of l.split(" · ")) {
        const tenta = atual ? `${atual} · ${p}` : p
        if (atual && x.measureText(tenta).width > max) { quebradas.push(atual); atual = p } else atual = tenta
      }
      quebradas.push(atual)
    }
    quebradas.forEach((l, i) => x.fillText(l, 246, 534 - (quebradas.length - 1 - i) * 15))
  }
  if (e.fps !== null) { x.fillStyle = "#a3e635"; x.font = `bold ${e.zoom && e.zoom > 1 ? 15 : 12}px system-ui`; x.fillText(`${e.fps.toFixed(0)} fps · ${(1000 / Math.max(1, e.fps)).toFixed(1)} ms/quadro · ${e.msPorQuadro.toFixed(1)} ms jogo${e.desenho ? ` · ${e.desenho.chamadas} chamadas · ${(e.desenho.triangulos / 1000).toFixed(0)} mil tri${e.desenho.buracos != null ? ` · som: ${e.desenho.buracos} buracos` : ""}` : ""}`, compacto ? 10 : 24, compacto ? fimDaFaixa * (z ?? 1) + 16 : 176) }
  if (e.pausado) {
    // escurece o quadro congelado; o menu de pausa (HTML, da página) fica por cima
    x.fillStyle = "rgba(0,0,0,.5)"; x.fillRect(0, 0, L, 540)
  }
  x.restore()
}
