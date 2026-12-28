// AutoDash V4 — o estado do carro no HUD: um carrinho só, visto de cima, com tudo o que gasta no
// lugar dele (dono, 26/12: "HUD com o freio, chassi e susp, não é que ficou ruim, mas poderia ficar
// melhor, tipo o que fizemos pro carro, porque assim tem muita informação dispersa"). Antes eram
// três barras (freio, motor, chassi) numa coluna ao lado do carrinho dos pneus; agora:
// - a lataria: cada lado do carrinho na cor do dano da sua zona (dano.ts);
// - as rodas: o pneu na cor do desgaste, com o que resta ao lado e o anel da temperatura (pneus.ts);
// - o freio: o disco no meio de cada roda, na cor da pastilha, e em brasa quando esquenta;
// - a suspensão: o braço entre o carro e a roda, na cor da roda torta (e a roda torce junto);
// - o motor: o bloco no lugar dele (na frente, no meio ou atrás, conforme o carro);
// - à esquerda, os avisos curtos ("FREIO QUENTE 81%") só do que está gasto, o pior primeiro.
// À direita, o composto do pneu (o anel com a letra). Pisca na batida, como o tranco da câmera.
// A lataria e o freio só com o dano ligado (a regra que faz as peças gastarem); os pneus com eles.
import { COR, PALETA_DALTONICO } from "./acessivel"
import { type Carro } from "./carro"
import { DE_FABRICA, FREIO_GASTO, type ZonaDano, fatorDaPastilha, fatorDoCalor, fatorDoMotor, motorQuebrou, pastilhaGasta, totalDano } from "./dano"
import { noCanto } from "./hud-zoom"
import { COMPOSTOS, PNEU_GASTO, TEMPERATURA, calorDe, fatorDoDesgaste } from "./pneus"

/** Como está uma peça: bom, aviso e ruim (a paleta de acessivel.ts), o freio quente, o pneu frio e o metal que não gastou. */
export type Nivel = "bom" | "aviso" | "ruim" | "quente" | "frio" | "metal"

/** Uma linha do estado: o nome, o que resta (0..1) e o aviso curto (null: nenhum). */
export interface LinhaEstado { nome: string; resta: number; aviso: string | null; nivel: Nivel }

const nivelDo = (resta: number): Nivel => (resta >= 0.85 ? "bom" : resta >= 0.6 ? "aviso" : "ruim")

/**
 * As três peças do carro agora (sem dano: nenhuma). Freio: a força que sobra (pastilha × disco
 * quente); motor: a força que o gasto deixa; chassi: o inverso da média do dano das zonas.
 */
export function estadoDoCarro(c: Carro): LinhaEstado[] {
  const d = c.dano
  if (!d) return []
  const dur = c.def.durabilidade ?? DE_FABRICA
  const pastilha = fatorDaPastilha(d), calor = fatorDoCalor(d, dur.fading), freio = pastilha * calor
  const quente = (d.disco ?? FREIO_GASTO.ar) > dur.fading && calor < 0.97
  const motor = motorQuebrou(d) ? 0 : fatorDoMotor(d), chassi = 1 - totalDano(d)
  return [
    { nome: "FREIO", resta: freio, nivel: quente ? "quente" : nivelDo(freio),
      aviso: pastilhaGasta(d) && pastilha < 0.9 ? "PASTILHA" : quente ? "QUENTE" : null },
    { nome: "MOTOR", resta: motor, nivel: nivelDo(motor), aviso: motor === 0 ? "QUEBROU" : motor < 0.95 ? "GASTO" : null },
    { nome: "CHASSI", resta: chassi, nivel: nivelDo(chassi),
      aviso: (d.lataria ?? 1) > 1.05 ? "FRÁGIL" : (d.lataria ?? 1) < 0.95 ? "GAIOLA" : null },
  ]
}

/** Onde fica o motor (o desenho do carrinho põe o bloco lá). */
export type LugarDoMotor = "frente" | "meio" | "atras"

/** Os de motor central (os protótipos e a SUÇUARANA) e o de motor traseiro (CANGACEIRO, o boxer atrás do eixo); o resto, na frente. */
const MOTOR_NO_MEIO = ["sucuarana", "zenite", "estrela"], MOTOR_ATRAS = ["cangaceiro"]
export function lugarDoMotor(id: string): LugarDoMotor {
  const base = id.split("-")[0]
  return MOTOR_NO_MEIO.includes(base) ? "meio" : MOTOR_ATRAS.includes(base) ? "atras" : "frente"
}

/** Os cantos na ordem de `Rodas` (dano.ts): dianteira esquerda, dianteira direita, traseira esquerda, traseira direita. */
export const CANTOS = ["DE", "DD", "TE", "TD"] as const

/** Uma roda do carrinho: o pneu, o disco do freio e o braço da suspensão daquele canto. */
export interface RodaNaTela {
  /** % do pneu que resta (null: corrida sem pneus). */
  resta: number | null
  pneu: Nivel
  furo: boolean
  /** O anel da temperatura do pneu (null: na janela boa, ou sem pneus). */
  calor: "frio" | "quente" | null
  /** Roda torta (0 reta, 1 toda torta) e a cor do braço. */
  torta: number
  suspensao: Nivel
  /** O disco: a cor da pastilha (null: sem o dano ligado) e quanto ele brilha de quente (0..1; só os da frente, que são os medidos). */
  freio: Nivel | null
  brasa: number
}

/** Um aviso ao lado do carrinho. */
export interface AvisoNaTela { texto: string; nivel: Nivel }

/** Tudo o que o carrinho mostra, sem cores (as cores saem da paleta na hora de desenhar). */
export interface VistaDoCarro {
  motor: LugarDoMotor
  /** O bloco do motor (null: sem o dano ligado). */
  blocoDoMotor: Nivel | null
  motorQuebrou: boolean
  /** A cor de cada lado (null: sem o dano ligado). */
  zonas: Record<ZonaDano, Nivel> | null
  /** A lataria da preparação: alívio (amassa mais) e gaiola (amassa menos). */
  lataria: "fragil" | "gaiola" | null
  rodas: RodaNaTela[]
  /** O composto do pneu à direita (null: sem pneus). */
  composto: { letra: string; nome: string; cor: string; resta: number } | null
  avisos: AvisoNaTela[]
  /** 0..1: o tranco da última batida (a moldura pisca). */
  golpe: number
}

/** Quantos avisos cabem ao lado do carrinho (a altura dele). */
export const MAX_AVISOS = 4
const PESO: Record<Nivel, number> = { ruim: 0, quente: 1, aviso: 2, frio: 3, bom: 4, metal: 5 }

/** Zona: verde inteira, amarela amassada, vermelha destruída. */
const nivelDaZona = (v: number): Nivel => (v < 0.05 ? "bom" : v < 0.5 ? "aviso" : "ruim")
/** Pneu: verde, amarelo no meio, quente (laranja) perto do penhasco, vermelho passado dele. */
const nivelDoPneu = (g: number): Nivel => (g < 0.35 ? "bom" : g < 0.6 ? "aviso" : g < PNEU_GASTO.penhasco ? "quente" : "ruim")
/** Braço da suspensão: metal reto, amarelo torto, vermelho torto de tudo. */
const nivelDaSuspensao = (r: number): Nivel => (r < 0.1 ? "metal" : r < 0.5 ? "aviso" : "ruim")
/** Roda torta a partir daqui já se sente (dano.ts rodasRuins): ganha aviso escrito. */
const TORTA_SENTE = 0.25
const pc = (v: number) => `${Math.round(v * 100)}%`

/** O carro no HUD agora, ou null quando não há nada a mostrar (sem pneus e sem dano). */
export function vistaDoCarro(c: Carro): VistaDoCarro | null {
  const d = c.dano, p = c.pneu
  if (!d && !p) return null
  const avisos: AvisoNaTela[] = []
  const [freio, motor, chassi] = estadoDoCarro(c)
  const dur = c.def.durabilidade ?? DE_FABRICA
  // o freio: a pastilha dá a cor dos quatro discos; o calor, a brasa dos da frente
  let corDoDisco: Nivel | null = null, brasa = 0
  if (d && freio) {
    const pastilha = fatorDaPastilha(d)
    corDoDisco = pastilhaGasta(d) || pastilha < 0.85 ? nivelDo(pastilha) === "bom" ? "aviso" : nivelDo(pastilha) : "metal"
    const t = d.disco ?? FREIO_GASTO.ar
    brasa = Math.max(0, Math.min(1, (t - dur.fading * 0.75) / (dur.fading * 0.5)))
    // uma linha só para o freio: a força que sobra e o porquê (a pastilha, o calor ou os dois)
    const gasta = freio.aviso === "PASTILHA", quente = freio.nivel === "quente", f = pc(freio.resta)
    if (gasta && quente) avisos.push({ texto: `FREIO QUENTE ${f} · PASTILHA`, nivel: freio.resta >= 0.6 ? "quente" : "ruim" })
    else if (gasta) avisos.push({ texto: `PASTILHA GASTA ${f}`, nivel: freio.resta >= 0.6 ? "aviso" : "ruim" })
    else if (quente) avisos.push({ texto: `FREIO QUENTE ${f}`, nivel: "quente" })
    else if (freio.resta < 0.85) avisos.push({ texto: `FREIO ${f}`, nivel: freio.nivel })
  }
  if (d && motor?.aviso) avisos.push(motor.aviso === "QUEBROU" ? { texto: "MOTOR QUEBROU", nivel: "ruim" } : { texto: `MOTOR GASTO ${pc(motor.resta)}`, nivel: motor.nivel === "bom" ? "aviso" : motor.nivel })
  const lataria = !d ? null : (d.lataria ?? 1) > 1.05 ? "fragil" : (d.lataria ?? 1) < 0.95 ? "gaiola" : null
  if (d && chassi) {
    const t = totalDano(d)
    if (t >= 0.01) avisos.push({ texto: `DANO ${pc(t)}${lataria === "fragil" ? " · FRÁGIL" : lataria === "gaiola" ? " · GAIOLA" : ""}`, nivel: nivelDaZona(t) })
  }
  // as rodas
  const rodas: RodaNaTela[] = [0, 1, 2, 3].map((k) => {
    const g = p?.rodas[k], tc = p?.calor?.[k], torta = d?.rodas[k] ?? 0
    return {
      resta: g === undefined ? null : Math.round((1 - g) * 100), pneu: g === undefined ? "metal" : nivelDoPneu(g), furo: !!d?.furos?.[k],
      calor: tc === undefined ? null : tc < TEMPERATURA.janela[0] ? "frio" : tc > TEMPERATURA.janela[1] ? "quente" : null,
      torta, suspensao: nivelDaSuspensao(torta), freio: corDoDisco, brasa: k < 2 ? brasa : 0,
    }
  })
  const furos = CANTOS.filter((_, k) => rodas[k].furo)
  if (furos.length) avisos.push({ texto: `${furos.length > 1 ? "PNEUS FURADOS" : "PNEU FURADO"} ${furos.join("+")}`, nivel: "ruim" })
  const tortas = CANTOS.filter((_, k) => rodas[k].torta >= TORTA_SENTE && !rodas[k].furo)
  if (d && tortas.length) avisos.push({ texto: `SUSP. TORTA ${tortas.join("+")}`, nivel: Math.max(...d.rodas) >= 0.5 ? "ruim" : "aviso" })
  // o pneu: passado do penhasco, a aderência; antes dele, a temperatura
  let composto: VistaDoCarro["composto"] = null
  if (p) {
    const cp = COMPOSTOS[p.composto]
    composto = { letra: cp.letra, nome: cp.nome.toUpperCase(), cor: cp.cor, resta: 1 - p.desgaste }
    if (p.desgaste > PNEU_GASTO.penhasco) avisos.push({ texto: `ADERÊNCIA ${pc(fatorDoDesgaste(p.desgaste))}`, nivel: "ruim" })
    else {
      const t = calorDe(p)
      if (t !== null && t < TEMPERATURA.janela[0]) avisos.push({ texto: "PNEU FRIO", nivel: "frio" })
      else if (t !== null && t > TEMPERATURA.janela[1]) avisos.push({ texto: "PNEU QUENTE", nivel: "ruim" })
    }
  }
  avisos.sort((a, b) => PESO[a.nivel] - PESO[b.nivel])
  return {
    motor: lugarDoMotor(c.def.id), blocoDoMotor: d && motor ? (motor.resta >= 0.95 ? "metal" : motor.nivel === "bom" ? "aviso" : motor.nivel) : null,
    motorQuebrou: !!d && motorQuebrou(d),
    zonas: d ? { frente: nivelDaZona(d.frente), traseira: nivelDaZona(d.traseira), esquerda: nivelDaZona(d.esquerda), direita: nivelDaZona(d.direita) } : null,
    lataria, rodas, composto, avisos: avisos.slice(0, MAX_AVISOS), golpe: d?.golpe ?? 0,
  }
}

/** A cor de um nível na paleta valendo (daltônico troca o verde e o vermelho; acessivel.ts). */
export function corDoNivel(n: Nivel): string {
  const dalt = COR.ruim === PALETA_DALTONICO.ruim
  switch (n) {
    case "bom": return COR.bom
    case "aviso": return COR.aviso
    case "ruim": return COR.ruim
    // o laranja do quente sai do vermelho; para daltônico, cujo ruim já é laranja, o vermelhão de Okabe e Ito
    case "quente": return dalt ? "#d55e00" : "#fb923c"
    case "frio": return "#38bdf8"
    case "metal": return "#9ca3af"
  }
}

// ---- o desenho (quadro de 540 linhas, como os outros HUDs) ----

/** As medidas do carrinho (unidades do quadro de 540): o corpo, as rodas e onde elas ficam. */
const M = { corpoL: 24, corpoA: 48, rodaL: 8, rodaA: 14, rodaX: 21, rodaY: 14, braco: 3, linha: 11 }

/** O corpo parado do carrinho (a carroceria, os vidros, a gaiola) desenhado uma vez por tamanho. */
const CACHE = new Map<string, HTMLCanvasElement>()

function corpoDoCarro(x: CanvasRenderingContext2D, ox: number, oy: number, lataria: VistaDoCarro["lataria"]) {
  const w = M.corpoL, h = M.corpoA
  x.fillStyle = "#1f2937"; x.beginPath(); x.roundRect(ox, oy, w, h, [8, 8, 5, 5]); x.fill()
  // para-brisa e vidro de trás
  x.fillStyle = "#374151"
  x.beginPath(); x.roundRect(ox + 4, oy + h * 0.3, w - 8, 7, [3, 3, 1, 1]); x.fill()
  x.beginPath(); x.roundRect(ox + 5, oy + h * 0.62, w - 10, 5, [1, 1, 2, 2]); x.fill()
  if (lataria === "gaiola") {
    // a gaiola: o X das barras na cabine
    x.strokeStyle = "#6b7280"; x.lineWidth = 1
    x.beginPath(); x.moveTo(ox + 4, oy + h * 0.3); x.lineTo(ox + w - 4, oy + h * 0.62 + 5); x.moveTo(ox + w - 4, oy + h * 0.3); x.lineTo(ox + 4, oy + h * 0.62 + 5); x.stroke()
  } else if (lataria === "fragil") {
    // o alívio: o contorno tracejado (a lataria fina)
    x.strokeStyle = "#6b7280"; x.lineWidth = 1; x.setLineDash([2, 2])
    x.beginPath(); x.roundRect(ox + 2, oy + 2, w - 4, h - 4, [6, 6, 3, 3]); x.stroke(); x.setLineDash([])
  }
}

/** Desenha o corpo parado em (ox, oy), do cache quando dá (k: px de tela por unidade). */
function corpoEmCache(x: CanvasRenderingContext2D, ox: number, oy: number, k: number, lataria: VistaDoCarro["lataria"]) {
  if (typeof document === "undefined" || !(k > 0)) { corpoDoCarro(x, ox, oy, lataria); return }
  const chave = `${Math.round(k * 100)}|${lataria}`, borda = 2
  let cv = CACHE.get(chave)
  if (!cv) {
    cv = document.createElement("canvas")
    cv.width = Math.ceil((M.corpoL + borda * 2) * k); cv.height = Math.ceil((M.corpoA + borda * 2) * k)
    const g = cv.getContext("2d")
    if (!g) { corpoDoCarro(x, ox, oy, lataria); return }
    g.scale(k, k); corpoDoCarro(g, borda, borda, lataria)
    if (CACHE.size > 8) CACHE.clear()
    CACHE.set(chave, cv)
  }
  x.drawImage(cv, ox - borda, oy - borda, cv.width / k, cv.height / k)
}

/**
 * No HUD enxuto do toque (hud-zoom.ts hudCompacto) o carrinho só aparece quando algo está errado:
 * um aviso que não seja só o pneu frio da saída, um furo, uma roda torta, uma zona amassada, o
 * motor quebrado, o pneu gasto ou fora da temperatura boa, ou o tranco de uma batida agora.
 */
export function carroComProblema(v: VistaDoCarro): boolean {
  if (v.golpe > 0.05 || v.motorQuebrou) return true
  if (v.avisos.some((a) => a.nivel !== "frio")) return true
  if (v.zonas && Object.values(v.zonas).some((n) => n !== "bom")) return true
  return v.rodas.some((r) => r.furo || r.calor === "quente" || r.pneu === "ruim" || r.pneu === "quente" || r.suspensao !== "metal")
}

/** Quanto o carrinho cresce no HUD enxuto (menos que o resto: fica no canto, só quando precisa). */
const ZOOM_ESTADO_COMPACTO = 1.15

/**
 * Desenha o carrinho no quadro de 540 linhas, à direita no meio da altura, crescendo do canto
 * direito no celular deitado (`zoom`, hud-zoom.ts). Sem pneus e sem dano, nada. No HUD enxuto
 * (`compacto`), só com problema, menor e um pouco mais baixo: embaixo do mapa e acima do freio de mão.
 */
export function desenharEstado(x: CanvasRenderingContext2D, W: number, H: number, c: Carro, zoom?: number, compacto?: boolean) {
  const v = vistaDoCarro(c)
  if (!v) return
  if (compacto) {
    if (!carroComProblema(v)) return
    zoom = Math.min(zoom ?? 1, ZOOM_ESTADO_COMPACTO)
  }
  const s = H / 540, L = W / s, cy = compacto ? 285 : 262
  // o carrinho fica no meio da altura, um pouco abaixo do mapa; os avisos à esquerda dele, para o
  // bloco não crescer para baixo (no celular deitado, embaixo estão os botões de freio e gás)
  const dx = L - 144, cy0 = cy + 2, w = M.corpoL, h = M.corpoA
  const temAnel = !!v.composto, fimDoCarro = L - (temAnel ? 8 : 96), comecoDoCarro = L - 194
  x.save(); x.scale(s, s); noCanto(x, L, cy, zoom)
  x.font = "bold 9px system-ui"
  const largAvisos = v.avisos.length ? Math.max(...v.avisos.map((a) => x.measureText(a.texto).width)) + 18 : 0
  const x0 = comecoDoCarro - largAvisos, x1 = fimDoCarro
  const topo = cy0 - h / 2 - 8, baixo = cy0 + h / 2 + 8
  x.shadowBlur = 0
  // a moldura: um fundo leve, que junta tudo num bloco só
  x.fillStyle = "rgba(10,14,22,.5)"; x.beginPath(); x.roundRect(x0, topo, x1 - x0, baixo - topo, 8); x.fill()
  // a batida: a moldura pisca em vermelho pela força do tranco (dano.ts `golpe`, some em ~0,4 s)
  if (v.golpe > 0.05) {
    x.globalAlpha = Math.min(0.8, v.golpe); x.strokeStyle = corDoNivel("ruim"); x.lineWidth = 2
    x.beginPath(); x.roundRect(x0, topo, x1 - x0, baixo - topo, 8); x.stroke(); x.globalAlpha = 1
  }
  // as rodas (atrás do corpo): o braço da suspensão, o pneu, o anel do calor e o disco no meio
  const k = s * (zoom && zoom > 0 ? zoom : 1)
  x.font = "bold 9px system-ui"; x.textBaseline = "middle"
  v.rodas.forEach((r, i) => {
    const dir = i % 2 === 1, lado = dir ? 1 : -1, rx = dx + lado * M.rodaX, ry = cy0 + (i < 2 ? -M.rodaY : M.rodaY)
    x.strokeStyle = corDoNivel(r.suspensao); x.lineWidth = M.braco
    x.beginPath(); x.moveTo(dx + lado * (w / 2 - 1), ry); x.lineTo(rx - lado * (M.rodaL / 2 - 1), ry); x.stroke()
    x.save(); x.translate(rx, ry)
    // a roda torta torce para fora (a convergência que a pancada tirou)
    if (r.torta > 0.05) x.rotate(lado * (i < 2 ? 1 : -1) * Math.min(0.45, r.torta * 0.5))
    if (r.calor) { x.strokeStyle = corDoNivel(r.calor === "frio" ? "frio" : "ruim"); x.lineWidth = 1.6; x.beginPath(); x.roundRect(-M.rodaL / 2 - 1.5, -M.rodaA / 2 - 1.5, M.rodaL + 3, M.rodaA + 3, 4); x.stroke() }
    x.fillStyle = r.furo ? "#7f1d1d" : r.resta === null ? "#4b5563" : corDoNivel(r.pneu)
    x.beginPath(); x.roundRect(-M.rodaL / 2, -M.rodaA / 2, M.rodaL, M.rodaA, 3); x.fill()
    if (r.freio) {
      if (r.brasa > 0.02) { x.globalAlpha = 0.35 + 0.55 * r.brasa; x.fillStyle = corDoNivel("quente"); x.beginPath(); x.arc(0, 0, 3 + 2 * r.brasa, 0, 7); x.fill(); x.globalAlpha = 1 }
      x.fillStyle = "#111827"; x.beginPath(); x.arc(0, 0, 3, 0, 7); x.fill()
      x.fillStyle = r.brasa > 0.5 ? corDoNivel("quente") : corDoNivel(r.freio); x.beginPath(); x.arc(0, 0, 2, 0, 7); x.fill()
    }
    x.restore()
    // o que resta do pneu ao lado da roda (ou o furo)
    if (r.resta !== null || r.furo) {
      x.shadowBlur = 6; x.shadowColor = "rgba(0,0,0,.7)"
      x.textAlign = dir ? "left" : "right"; x.fillStyle = r.furo ? corDoNivel("ruim") : corDoNivel(r.pneu)
      x.fillText(r.furo ? "FURO" : String(r.resta), rx + lado * (M.rodaL / 2 + 4), ry)
      x.shadowBlur = 0
    }
  })
  // o corpo, e por cima a cor de cada lado (a zona do dano)
  const ox = dx - w / 2, oy = cy0 - h / 2
  corpoEmCache(x, ox, oy, k, v.lataria)
  if (v.zonas) {
    const z = v.zonas
    x.save(); x.beginPath(); x.roundRect(ox, oy, w, h, [8, 8, 5, 5]); x.clip()
    x.fillStyle = corDoNivel(z.esquerda); x.fillRect(ox, oy + 6, 3.5, h - 12)
    x.fillStyle = corDoNivel(z.direita); x.fillRect(ox + w - 3.5, oy + 6, 3.5, h - 12)
    x.fillStyle = corDoNivel(z.frente); x.fillRect(ox, oy, w, 4.5)
    x.fillStyle = corDoNivel(z.traseira); x.fillRect(ox, oy + h - 4.5, w, 4.5)
    x.restore()
  }
  // o motor: um bloco com as velas, no lugar dele
  if (v.blocoDoMotor) {
    const my = v.motor === "frente" ? oy + 11 : v.motor === "meio" ? oy + h * 0.62 + 2 : oy + h - 11
    const cor = corDoNivel(v.blocoDoMotor), bw = 12, bh = 7
    x.fillStyle = "#111827"; x.fillRect(dx - bw / 2 - 1, my - bh / 2 - 1, bw + 2, bh + 2)
    x.fillStyle = cor; x.fillRect(dx - bw / 2, my - bh / 2, bw, bh)
    x.fillStyle = "#111827"
    for (let j = 0; j < 3; j++) x.fillRect(dx - bw / 2 + 2 + j * 3.5, my - 1.5, 1.5, 3)
    if (v.motorQuebrou) {
      x.strokeStyle = corDoNivel("ruim"); x.lineWidth = 1.8
      x.beginPath(); x.moveTo(dx - 6, my - 6); x.lineTo(dx + 6, my + 6); x.moveTo(dx + 6, my - 6); x.lineTo(dx - 6, my + 6); x.stroke()
    }
  }
  // o composto: um anel na cor dele, a letra e quanto resta
  if (v.composto) {
    const cx = L - 54, ay = cy0 - 4, cp = v.composto
    x.lineWidth = 6; x.strokeStyle = "#111827"; x.beginPath(); x.arc(cx, ay, 15, 0, 7); x.stroke()
    x.lineWidth = 3; x.strokeStyle = cp.cor; x.beginPath(); x.arc(cx, ay, 15, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * cp.resta); x.stroke()
    x.shadowBlur = 6; x.shadowColor = "rgba(0,0,0,.7)"
    x.textAlign = "center"; x.font = "bold 14px system-ui"; x.fillStyle = cp.cor; x.fillText(cp.letra, cx, ay + 1)
    x.font = "bold 9px system-ui"; x.fillStyle = "#e5e7eb"; x.fillText(`${cp.nome} ${Math.round(cp.resta * 100)}%`, cx, ay + 26)
    x.shadowBlur = 0
  }
  // os avisos: só do que está gasto, o pior primeiro
  if (v.avisos.length) {
    x.shadowBlur = 6; x.shadowColor = "rgba(0,0,0,.7)"
    x.textAlign = "right"; x.font = "bold 9px system-ui"
    v.avisos.forEach((a, i) => {
      const y = cy0 - (v.avisos.length - 1) * M.linha / 2 + i * M.linha
      x.fillStyle = corDoNivel(a.nivel); x.beginPath(); x.arc(comecoDoCarro - 6, y, 2.5, 0, 7); x.fill()
      x.fillText(a.texto, comecoDoCarro - 12, y)
    })
  }
  x.restore()
}
