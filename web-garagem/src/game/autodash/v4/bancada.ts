// AutoDash V4 — a bancada do pacote do carro (dono, 24/12: "assim que você fizer tudo isso já
// monta um bgl tipo o atalho do F8 para eu poder testar tudo").
//
// F7 abre um painel em cima da pista, sem parar o jogo: cada número põe o carro num estado do
// pacote para sentir pilotando (o híbrido de corrida, o pneu frio ou fervendo, o tanque na
// reserva ou cheio, o motor quente) e o painel mostra os números ao vivo. As luzes de troca e a
// chama no escape já estão sempre lá. Com a bancada usada, nenhuma volta vale recorde.
// Fora da sala ao vivo, da carreira e do desafio (lá o carro é o do campeonato).
// O dinamômetro (24/12, as peças novas): a curva de torque e de potência do carro de fábrica
// (com o acerto) e a de agora, uma por cima da outra, ao lado do painel.
import { COMBUSTIVEL, type Carro, type CarroDef, escalaDoCombustivel, fatorDoCalor, fatorDoPeso } from "./carro"
import { type MotorDef, torque } from "./motor"
import { fracaoDoNitro } from "./nitro"
import { novoDano } from "./dano"
import { type Mundo } from "./mundo"
import { DADOS_HIBRIDO, HIBRIDOS_PREP } from "./preparacao"
import { TEMPERATURA, calorDe, fatorDaTemperatura, novoPneu } from "./pneus"

export interface Bancada {
  /** O último recado (o que a tecla fez) e até quando ele fica na tela (s do relógio). */
  recado: string; ate: number
  /** Já mexeu no carro: as voltas não valem mais recorde. */
  usou: boolean
  /** O carro de fábrica (com o acerto, sem as peças): o "antes" do dinamômetro. */
  base?: CarroDef
  /** As curvas do dinamômetro, feitas uma vez por motor (o desenho só lê). */
  dino?: { de: MotorDef; para: MotorDef; antes: Dino; agora: Dino }
}

export const novaBancada = (base?: CarroDef): Bancada => ({ recado: "", ate: 0, usou: false, ...(base ? { base } : {}) })

/** Uma curva do dinamômetro: o giro, o torque (N·m, turbo cheio) e a potência (cv) em cada ponto. */
export interface Dino { rpm: number[]; nm: number[]; cv: number[]; maxNm: number; maxCv: number; rpmCv: number }

/** Quantos pontos o dinamômetro mede, da lenta ao corte. */
export const PONTOS_DINO = 40

/**
 * O motor no dinamômetro: o torque com o turbo cheio (como no rolo, pé no fundo e esperando a
 * pressão) e a potência (cv = N·m × rpm ÷ 7023). Os números são os do jogo (a curva da corrida).
 */
export function medirDino(m: MotorDef, pontos = PONTOS_DINO): Dino {
  const rpm: number[] = [], nm: number[] = [], cv: number[] = []
  let maxNm = 0, maxCv = 0, rpmCv = m.rpmLenta
  for (let i = 0; i < pontos; i++) {
    const r = m.rpmLenta + (m.rpmCorte - m.rpmLenta) * i / (pontos - 1), t = torque(m, r), p = t * r / 7023
    rpm.push(r); nm.push(t); cv.push(p)
    if (t > maxNm) maxNm = t
    if (p > maxCv) { maxCv = p; rpmCv = r }
  }
  return { rpm, nm, cv, maxNm, maxCv, rpmCv }
}

/** As curvas para o carro de agora (refeitas só quando o motor muda: a tecla 1, outra peça). */
export function dinoDe(b: Bancada, c: Carro) {
  const de = b.base?.motor ?? c.def.motor, para = c.def.motor
  if (!b.dino || b.dino.de !== de || b.dino.para !== para) b.dino = { de, para, antes: medirDino(de), agora: medirDino(para) }
  return b.dino
}

/** As teclas da bancada, na ordem do painel. */
export const ITENS_BANCADA = [
  { tecla: "1", nome: "Híbrido de corrida (liga / tira)" },
  { tecla: "2", nome: "Pneus frios (saindo do box)" },
  { tecla: "3", nome: "Pneus fervendo" },
  { tecla: "4", nome: "Tanque na reserva (2 L)" },
  { tecla: "5", nome: "Tanque cheio (60 L, pesado)" },
  { tecla: "6", nome: "Motor quente" },
  { tecla: "0", nome: "Tudo de volta ao normal" },
] as const

/** A temperatura do pneu em °C, para ler (1, o meio da janela, é ~90 °C). */
export const grausDoPneu = (t: number) => Math.round(20 + 70 * t)
/** A do motor: 1, o limite, é 120 °C. */
export const grausDoMotor = (t: number) => Math.round(85 + 35 * t)

function comPneu(w: Mundo): NonNullable<Carro["pneu"]> {
  return (w.carro.pneu ??= novoPneu("medio", w.pista.comprimento))
}

function abastecer(w: Mundo, litros: number) {
  const c = w.carro
  c.combustivel = litros; c.escalaCombustivel ??= escalaDoCombustivel(w.pista.comprimento)
  w.box.tanque = COMBUSTIVEL.tanque // no box, a equipe enche
}

/** Aplica a tecla `tecla` (ITENS_BANCADA) no carro do mundo. Devolve o recado, ou null se a tecla não é da bancada. */
export function aplicarBancada(b: Bancada, w: Mundo, tecla: string): string | null {
  const c = w.carro
  let recado: string
  switch (tecla) {
    case "1": {
      if (c.def.hibrido) {
        const { hibrido: _, ...sem } = c.def
        c.def = sem; delete c.bateria; delete c.eletrico
        recado = "Híbrido tirado"
      } else {
        const dh = DADOS_HIBRIDO[2]!
        c.def = { ...c.def, hibrido: { kw: HIBRIDOS_PREP[2].fator, kj: dh.kj, recupera: dh.recupera } }
        c.bateria = dh.kj; c.eletrico = 0
        recado = "Híbrido ligado: segure 7 (ou gás cheio da 3ª para cima); freando, recarrega"
      }
      break
    }
    case "2": { const p = comPneu(w); p.calor = [TEMPERATURA.box, TEMPERATURA.box, TEMPERATURA.box, TEMPERATURA.box]; recado = "Pneus frios: menos aderência até esquentar nas curvas"; break }
    case "3": { const p = comPneu(w); p.calor = [1.6, 1.6, 1.6, 1.6]; recado = "Pneus fervendo: escorregam até esfriar"; break }
    case "4": abastecer(w, 2); recado = "2 L no tanque: seco, o motor morre (o box abastece)"; break
    case "5": abastecer(w, COMBUSTIVEL.tanque); recado = "Tanque cheio: 45 kg a mais, acelera menos"; break
    case "6": c.dano ??= novoDano(); c.motorCalor = 1.4; recado = "Motor quente: perde força; abaixo de 85% do giro esfria"; break
    case "0": {
      if (c.def.hibrido) c.bateria = c.def.hibrido.kj
      if (c.pneu) c.pneu.calor = [0.9, 0.9, 0.9, 0.9]
      if (c.combustivel !== undefined) c.combustivel = COMBUSTIVEL.tanque / 2
      if (c.motorCalor !== undefined) c.motorCalor = 0
      recado = "Tudo normal: bateria cheia, pneus na janela, meio tanque, motor frio"
      break
    }
    default: return null
  }
  b.usou = true; b.recado = recado; b.ate = w.t + 4
  return recado
}

/** As linhas ao vivo do painel: o que cada coisa do pacote está fazendo agora. */
export function linhasDaBancada(c: Carro): string[] {
  const l: string[] = []
  const h = c.def.hibrido
  l.push(h && c.bateria !== undefined ? `Híbrido: bateria ${Math.round(c.bateria / h.kj * 100)}%${(c.eletrico ?? 0) > 0 ? " · ⚡ empurrando" : ""}` : "Híbrido: sem (tecla 1)")
  const p = c.pneu, t = p ? calorDe(p) : null
  if (p && t !== null && p.calor) {
    const [a, b2] = TEMPERATURA.janela
    l.push(`Pneus: ${p.calor.map(grausDoPneu).join("/")} °C (bom ${grausDoPneu(a)}–${grausDoPneu(b2)}) · aderência ${p.calor.map((q) => Math.round(fatorDaTemperatura(q) * 100)).join("/")}%`)
  } else l.push("Pneus: sem a conta (teclas 2 e 3)")
  l.push(c.combustivel !== undefined ? `Combustível: ${c.combustivel.toFixed(1)} L · força ${Math.round(fatorDoPeso(c) * 100)}% pelo peso` : "Combustível: desligado (teclas 4 e 5)")
  l.push(c.motorCalor !== undefined ? `Motor: ${grausDoMotor(c.motorCalor)} °C · força ${Math.round(fatorDoCalor(c) * 100)}%` : "Motor: sem a conta (tecla 6)")
  l.push(`Giro: ${Math.round(c.cambio.rpm)} rpm · ${c.cambio.marcha}ª · luzes de troca em cima da marcha`)
  const m = c.def.motor
  if (m.turbo) l.push(`Turbo: pressão ${Math.round(c.cambio.pressao * 100)}% · enche de ${m.turbo.entra} rpm, atraso ${m.turbo.atraso.toFixed(2)} s`)
  if (c.def.nitro) l.push(`Nitro: ${Math.round(fracaoDoNitro(c) * 100)}% (${(c.nitro ?? 0).toFixed(1)} s)${c.nitroAceso ? " · aceso" : ""} · +${Math.round(c.def.nitro.ganho * 100)}% de torque`)
  return l
}

/** O painel da bancada, à esquerda embaixo dos setores (à direita ficam os pneus e o mapa). */
export function desenharBancada(x: CanvasRenderingContext2D, H: number, b: Bancada, c: Carro, t: number) {
  const s = H / 540, larg = 330, x0 = 12, y0 = 160
  const vivas = linhasDaBancada(c)
  const alto = 34 + ITENS_BANCADA.length * 14 + 10 + vivas.length * 14 + (b.ate > t ? 20 : 0) + 18
  x.save(); x.scale(s, s)
  x.fillStyle = "rgba(10,12,18,.82)"; x.fillRect(x0, y0, larg, alto)
  x.strokeStyle = "#f59e0b"; x.lineWidth = 1; x.strokeRect(x0 + 0.5, y0 + 0.5, larg - 1, alto - 1)
  x.textAlign = "left"; x.textBaseline = "alphabetic"
  x.fillStyle = "#f59e0b"; x.font = "bold 13px system-ui"; x.fillText("BANCADA DO CARRO · F7 fecha", x0 + 10, y0 + 20)
  let y = y0 + 38
  x.font = "11px system-ui"
  for (const it of ITENS_BANCADA) { x.fillStyle = "#fbbf24"; x.fillText(it.tecla, x0 + 10, y); x.fillStyle = "#e5e7eb"; x.fillText(it.nome, x0 + 26, y); y += 14 }
  y += 6
  x.fillStyle = "#93c5fd"
  for (const v of vivas) { x.fillText(v, x0 + 10, y); y += 14 }
  if (b.ate > t) { y += 6; x.fillStyle = "#4ade80"; x.font = "bold 11px system-ui"; x.fillText(b.recado, x0 + 10, y, larg - 20); y += 14 }
  x.fillStyle = "rgba(229,231,235,.55)"; x.font = "10px system-ui"
  x.fillText(b.usou ? "Mexeu no carro: as voltas não valem recorde." : "A chama: tire o pé com o giro alto.", x0 + 10, y0 + alto - 8)
  desenharDino(x, dinoDe(b, c), x0 + larg + 8, y0, c.cambio.rpm)
  x.restore()
}

/**
 * O dinamômetro: torque (laranja) e potência (azul), o de fábrica tracejado e apagado, o de agora
 * cheio; a linha branca é o giro de agora. Em cima, os picos e a diferença.
 */
function desenharDino(x: CanvasRenderingContext2D, d: NonNullable<Bancada["dino"]>, x0: number, y0: number, rpm: number) {
  const larg = 230, alto = 150, gx = x0 + 30, gy = y0 + 30, gl = larg - 40, ga = alto - 48
  x.fillStyle = "rgba(10,12,18,.82)"; x.fillRect(x0, y0, larg, alto)
  x.strokeStyle = "#f59e0b"; x.lineWidth = 1; x.strokeRect(x0 + 0.5, y0 + 0.5, larg - 1, alto - 1)
  const { antes, agora } = d
  const r0 = Math.min(antes.rpm[0], agora.rpm[0]), r1 = Math.max(antes.rpm[antes.rpm.length - 1], agora.rpm[agora.rpm.length - 1])
  const maxNm = Math.max(antes.maxNm, agora.maxNm) * 1.08, maxCv = Math.max(antes.maxCv, agora.maxCv) * 1.08
  const px = (r: number) => gx + gl * (r - r0) / Math.max(1, r1 - r0)
  const linha = (dn: Dino, v: number[], max: number, cor: string, tracejado: boolean) => {
    x.strokeStyle = cor; x.lineWidth = tracejado ? 1 : 1.8; x.setLineDash(tracejado ? [3, 3] : [])
    x.beginPath()
    for (let i = 0; i < dn.rpm.length; i++) { const X = px(dn.rpm[i]), Y = gy + ga - ga * v[i] / max; if (i) x.lineTo(X, Y); else x.moveTo(X, Y) }
    x.stroke()
  }
  x.strokeStyle = "rgba(229,231,235,.15)"; x.setLineDash([]); x.strokeRect(gx, gy, gl, ga)
  linha(antes, antes.nm, maxNm, "rgba(251,146,60,.55)", true); linha(antes, antes.cv, maxCv, "rgba(96,165,250,.55)", true)
  linha(agora, agora.nm, maxNm, "#fb923c", false); linha(agora, agora.cv, maxCv, "#60a5fa", false)
  x.setLineDash([])
  if (rpm >= r0 && rpm <= r1) { x.strokeStyle = "rgba(255,255,255,.6)"; x.beginPath(); x.moveTo(px(rpm), gy); x.lineTo(px(rpm), gy + ga); x.stroke() }
  const dif = (a: number, b: number) => { const p = Math.round((b / a - 1) * 100); return p ? ` (${p > 0 ? "+" : ""}${p}%)` : "" }
  x.textAlign = "left"; x.font = "bold 12px system-ui"; x.fillStyle = "#f59e0b"; x.fillText("DINAMÔMETRO", x0 + 10, y0 + 16)
  x.font = "10px system-ui"
  x.fillStyle = "#fb923c"; x.fillText(`${Math.round(agora.maxNm)} N·m${dif(antes.maxNm, agora.maxNm)}`, x0 + 96, y0 + 13)
  x.fillStyle = "#60a5fa"; x.fillText(`${Math.round(agora.maxCv)} cv a ${Math.round(agora.rpmCv / 100) * 100}${dif(antes.maxCv, agora.maxCv)}`, x0 + 96, y0 + 25)
  x.fillStyle = "rgba(229,231,235,.6)"
  x.fillText(`${Math.round(r0)}`, gx, gy + ga + 12); x.textAlign = "right"; x.fillText(`${Math.round(r1)} rpm`, gx + gl, gy + ga + 12)
  x.textAlign = "left"; x.fillText("tracejado: de fábrica · cheio: agora", x0 + 10, y0 + alto - 6)
}
