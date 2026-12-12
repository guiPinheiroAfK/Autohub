// AutoDash V4 — HUD do Trânsito na rodovia (trafego.ts), por cima do HUD de sempre e na mesma
// escala (960×540). Refeito em 12/12: um painel no alto à esquerda (onde fica o tempo de volta nos
// outros modos) com os pontos, o recorde, quanto falta para o trânsito engrossar, o dano e as
// estrelas da polícia; embaixo do retrovisor só o que é de agora: o combo e o aviso do que vem
// adiante (obra, acidente, radar). No meio, o "QUASE! +400 x2" de cada passagem, e no fim o placar.
import type { Bloqueio } from "./bloqueios"
import { ESTRELAS, POLICIA, type Policia, estrelasDe } from "./policia"
import { PLACAR, type Placar, type RecordeTransito, type Via, intensidadeDe } from "./trafego"

const pts = (n: number) => Math.round(n).toLocaleString("pt-BR")
const seg = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0").replace(".", ",")}`
const km = (m: number) => (m / 1000).toFixed(1).replace(".", ",")

export interface EstadoTransito {
  /** A última linha do placar final: o que Enter e Esc fazem (vazia no toque, que tem botão). */
  rodape: string
  placar: Placar
  /** O recorde de antes desta corrida (null sem recorde). */
  recorde: RecordeTransito | null
  /** Esta corrida bateu o recorde. */
  novo: boolean
  /** Relógio do mundo (os avisos ficam um tempo na tela). */
  t: number
  /** O jogador está na contramão agora. */
  contramao: boolean
  via: Via
  /** A batida zera a rodada e a corrida segue (expressa e sala com amigos). */
  rodadas: boolean
  /** Dano do carro de 0 a 1 (1: quebrou), ou null com o dano desligado. */
  dano: number | null
  policia: Policia | null
  /** O bloqueio e o radar à frente (m), se perto. */
  bloqueio: { b: Bloqueio; m: number } | null
  radar: number | null
}

const DE_BLOQUEIO: Record<Bloqueio["tipo"], string> = { obra: "OBRAS", quebrado: "CARRO QUEBRADO", acidente: "ACIDENTE" }

/** O aviso do que vem adiante: o bloqueio ganha do radar (bate quem não lê). */
export function avisoAdiante(e: Pick<EstadoTransito, "bloqueio" | "radar">): { texto: string; m: number; cor: string; tipo: "bloqueio" | "radar" } | null {
  if (e.bloqueio) return { texto: `${DE_BLOQUEIO[e.bloqueio.b.tipo]} NA ${e.bloqueio.b.faixa === 0 ? "DIREITA" : "ESQUERDA"}`, m: e.bloqueio.m, cor: "#fb923c", tipo: "bloqueio" }
  if (e.radar !== null) return { texto: `RADAR · ${POLICIA.limite} km/h`, m: e.radar, cor: "#f8fafc", tipo: "radar" }
  return null
}

function caixa(x: CanvasRenderingContext2D, a: number, b: number, w: number, h: number, r: number, cor: string) {
  x.fillStyle = cor; x.beginPath(); x.roundRect(a, b, w, h, r); x.fill()
}

export function desenharTransito(x: CanvasRenderingContext2D, W: number, H: number, e: EstadoTransito) {
  const s = H / 540, L = W / s, pl = e.placar
  x.save(); x.scale(s, s)
  x.textBaseline = "alphabetic"
  if (e.policia && e.policia.flash > 0) { x.fillStyle = `rgba(255,255,255,${(e.policia.flash * 0.9).toFixed(2)})`; x.fillRect(0, 0, L, 540) }
  painel(x, e)
  x.textAlign = "center"
  agora(x, L, e)
  // o último QUASE, subindo e sumindo
  x.shadowColor = "rgba(0,0,0,.7)"; x.shadowBlur = 6
  const u = pl.ultimo, idade = u ? e.t - u.t : Infinity
  if (u && idade < 1.2 && !pl.fim) {
    x.globalAlpha = 1 - idade / 1.2
    x.font = "bold 26px system-ui"; x.fillStyle = u.corredor ? "#67e8f9" : u.contra ? "#f87171" : "#fde047"
    x.fillText(`${u.corredor ? "CORREDOR! " : u.raspou ? "RASPOU! " : u.contra ? "NA CARA! " : "QUASE! "}+${pts(u.pontos)}  x${u.mult}`, L / 2, 236 - idade * 30)
    x.globalAlpha = 1
  }
  const grande = (texto: string, cor: string, desde: number, dura: number, y: number, tam = 28) => {
    const i = e.t - desde
    if (i < 0 || i >= dura) return
    x.globalAlpha = Math.min(1, (dura - i) * 2)
    x.font = `bold ${tam}px system-ui`; x.fillStyle = cor; x.fillText(texto, L / 2, y)
    x.globalAlpha = 1
  }
  // expressa: bateu ou foi preso, a rodada zerou (a corrida segue)
  const z = pl.zerou
  if (z) grande(`${z.preso ? "PRESO!" : "BATEU!"}${z.pontos > 0 ? `  -${pts(z.pontos)}` : ""}`, "#ef4444", z.t, 2, 264)
  if (!pl.fim) {
    // o trânsito ficou mais bravo
    const a = pl.aviso
    if (a) grande(`TRÂNSITO ${PLACAR.estagios[a.estagio].nome}!`, PLACAR.estagios[a.estagio].cor, a.t, 2.2, 176, 24)
    const p = e.policia?.aviso
    if (p?.tipo === "estrela") grande(`${"★".repeat(p.estrelas)}  PROCURADO`, "#f87171", p.t, 2.2, 264, 24)
    if (p?.tipo === "despistou") grande(`DESPISTOU!  +${pts(p.pontos)}`, "#4ade80", p.t, 2.2, 264, 24)
  } else placarFinal(x, L, e)
  x.restore()
}

/** O painel do alto à esquerda. */
function painel(x: CanvasRenderingContext2D, e: EstadoTransito) {
  const pl = e.placar, pol = e.policia, est = PLACAR.estagios[pl.estagio], X = 16, w = 226
  const estrelas = pol ? estrelasDe(pol.calor) : 0, linhas = (e.dano !== null ? 1 : 0) + (estrelas > 0 ? 1 : 0), h = 104 + linhas * 24
  caixa(x, X, 14, w, h, 10, "rgba(8,10,16,.55)")
  caixa(x, X, 14, 4, h, 2, est.cor)
  x.textAlign = "left"
  x.font = "bold 32px ui-monospace, monospace"; x.fillStyle = "#fde047"
  x.fillText(pts(pl.pontos), X + 16, 48)
  x.font = "bold 11px system-ui"; x.fillStyle = "rgba(229,231,235,.85)"
  // a expressa mostra a melhor rodada quando ela já ficou para trás
  const melhor = e.rodadas && pl.melhorRodada > pl.pontos ? pl.melhorRodada : null, alvo = e.recorde?.pontos ?? null
  x.fillText(melhor !== null ? `MELHOR DE HOJE ${pts(melhor)}` : alvo !== null ? `RECORDE ${pts(alvo)}` : `${km(pl.m)} km`, X + 16, 65)
  if (melhor !== null || alvo !== null) { x.textAlign = "right"; x.fillText(`${km(pl.m)} km`, X + w - 12, 65); x.textAlign = "left" }
  // o trânsito: a barra enche até o próximo estágio, que fica marcado nela
  const bx = X + 16, bw = w - 28, cheio = Math.max(intensidadeDe(pl), est.de)
  caixa(x, bx, 78, bw, 5, 2.5, "rgba(255,255,255,.16)"); if (cheio > 0.01) caixa(x, bx, 78, bw * cheio, 5, 2.5, est.cor)
  x.fillStyle = "rgba(8,10,16,.9)"
  for (const s of PLACAR.estagios) if (s.de > 0) x.fillRect(bx + bw * s.de - 1, 77, 2, 7)
  x.font = "bold 11px system-ui"; x.fillStyle = est.cor; x.fillText(`TRÂNSITO ${est.nome}`, bx, 101)
  let y = 125
  if (e.dano !== null) {
    const d = e.dano, cor = d < 0.4 ? "#4ade80" : d < 0.75 ? "#facc15" : "#ef4444"
    x.fillStyle = "rgba(229,231,235,.85)"; x.fillText("CARRO", bx, y)
    caixa(x, bx + 48, y - 7, bw - 48, 6, 3, "rgba(255,255,255,.16)"); caixa(x, bx + 48, y - 7, Math.max(4, (bw - 48) * (1 - d)), 6, 3, cor)
    y += 24
  }
  if (pol && estrelas > 0) {
    // as estrelas piscam enquanto ninguém te vê (está despistando) e apagam esfriando
    const some = pol.cacando && !pol.visto && pol.cacadaT > POLICIA.aquece, pisca = some && Math.floor(e.t * 4) % 2 === 0
    x.font = "bold 18px system-ui"
    for (let k = 0; k < 5; k++) { x.fillStyle = k < estrelas ? (pisca ? "rgba(248,113,113,.35)" : pol.cacando ? "#f87171" : "#94a3b8") : "rgba(255,255,255,.16)"; x.fillText("★", bx + k * 18, y + 2) }
    x.font = "bold 10px system-ui"; x.textAlign = "right"; x.fillStyle = some ? "#4ade80" : "rgba(229,231,235,.85)"
    x.fillText(some ? `DESPISTANDO ${Math.max(0, ESTRELAS[estrelas - 1].despiste - pol.semVer).toFixed(1).replace(".", ",")} s` : pol.cacando ? (pol.cerco > 0 ? "CERCADO! ACELERE" : "POLÍCIA ATRÁS") : "ESFRIANDO", X + w - 12, y)
    x.textAlign = "left"
  }
}

/** Embaixo do retrovisor (que vai até ~78): o aviso do que vem, o combo e a contramão. */
function agora(x: CanvasRenderingContext2D, L: number, e: EstadoTransito) {
  const pl = e.placar
  if (pl.fim) return
  let y = 88
  const a = avisoAdiante(e)
  if (a) {
    const texto = `${a.texto} · ${Math.max(10, Math.round(a.m / 10) * 10)} m`
    x.font = "bold 13px system-ui"
    const w = x.measureText(texto).width + 30, perto = a.m < 160 && Math.floor(e.t * 5) % 2 === 0
    caixa(x, L / 2 - w / 2, y, w, 24, 6, a.tipo === "radar" ? "rgba(153,27,27,.85)" : perto ? "#fdba74" : a.cor)
    x.fillStyle = a.tipo === "radar" ? "#ffffff" : "#111827"; x.fillText(texto, L / 2, y + 16.5)
    y += 32
  }
  if (pl.combo > 0) {
    const w = 116, f = Math.max(0, pl.comboT / PLACAR.janela)
    caixa(x, L / 2 - w / 2, y, w, 30, 8, "rgba(8,10,16,.6)")
    x.font = "bold 19px system-ui"; x.fillStyle = f < 0.3 && Math.floor(e.t * 8) % 2 === 0 ? "#fca5a5" : "#fb923c"
    x.fillText(`COMBO x${pl.combo + 1}`, L / 2, y + 20)
    caixa(x, L / 2 - w / 2 + 6, y + 25, (w - 12) * f, 3, 1.5, "#fb923c")
    y += 38
  }
  if (e.contramao) {
    const pisca = Math.floor(e.t * 3) % 2 === 0
    caixa(x, L / 2 - 108, y, 216, 22, 6, pisca ? "rgba(185,28,28,.9)" : "rgba(127,29,29,.9)")
    x.font = "bold 13px system-ui"; x.fillStyle = "#ffffff"; x.fillText(`CONTRAMÃO · PONTOS x${PLACAR.contramao}`, L / 2, y + 15.5)
  }
}

function placarFinal(x: CanvasRenderingContext2D, L: number, e: EstadoTransito) {
  const pl = e.placar, pol = e.policia, w = 400, h = 226, px = L / 2 - w / 2, py = 172
  const titulo = pl.fim === "preso" ? "PRESO!" : e.dano !== null && e.dano >= 1 ? "CARRO DESTRUÍDO" : "BATEU!"
  x.shadowBlur = 0
  caixa(x, px, py, w, h, 12, "rgba(8,10,16,.86)"); caixa(x, px, py, w, 4, 2, e.novo ? "#4ade80" : "#ef4444")
  x.textAlign = "center"; x.fillStyle = e.novo ? "#4ade80" : "#f87171"; x.font = "bold 20px system-ui"
  x.fillText(e.novo ? `${titulo} · NOVO RECORDE` : titulo, L / 2, py + 34)
  x.font = "bold 42px ui-monospace, monospace"; x.fillStyle = "#fde047"
  x.fillText(pts(Math.max(pl.pontos, pl.melhorRodada)), L / 2, py + 82)
  x.font = "13px system-ui"; x.fillStyle = "#e5e7eb"
  x.fillText(`${km(pl.m)} km em ${seg(pl.t)} · trânsito ${PLACAR.estagios[pl.estagio].nome.toLowerCase()}`, L / 2, py + 110)
  x.fillText(`${pl.quase} QUASE${pl.corredores ? ` · ${pl.corredores} no corredor` : ""} · maior combo x${pl.maiorCombo + 1}${e.via === "dupla" ? ` · ${Math.round(pl.contramao)} s na contramão` : ""}`, L / 2, py + 130)
  if (pol && pol.multas > 0) x.fillText(`${pol.multas} multa${pol.multas > 1 ? "s" : ""} de radar · ${pol.despistes} despiste${pol.despistes === 1 ? "" : "s"} · até ${"★".repeat(Math.max(1, pol.maxEstrelas))}`, L / 2, py + 150)
  if (e.recorde && !e.novo) x.fillText(`Recorde: ${pts(e.recorde.pontos)} pontos em ${km(e.recorde.km * 1000)} km`, L / 2, py + 172)
  x.fillStyle = "rgba(229,231,235,.75)"; x.font = "12px system-ui"
  x.fillText(e.rodape, L / 2, py + h - 14)
}
