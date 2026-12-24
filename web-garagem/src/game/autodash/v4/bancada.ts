// AutoDash V4 — a bancada do pacote do carro (dono, 24/12: "assim que você fizer tudo isso já
// monta um bgl tipo o atalho do F8 para eu poder testar tudo").
//
// F7 abre um painel em cima da pista, sem parar o jogo: cada número põe o carro num estado do
// pacote para sentir pilotando (o híbrido de corrida, o pneu frio ou fervendo, o tanque na
// reserva ou cheio, o motor quente) e o painel mostra os números ao vivo. As luzes de troca e a
// chama no escape já estão sempre lá. Com a bancada usada, nenhuma volta vale recorde.
// Fora da sala ao vivo, da carreira e do desafio (lá o carro é o do campeonato).
import { COMBUSTIVEL, type Carro, escalaDoCombustivel, fatorDoCalor, fatorDoPeso } from "./carro"
import { novoDano } from "./dano"
import { type Mundo } from "./mundo"
import { DADOS_HIBRIDO, HIBRIDOS_PREP } from "./preparacao"
import { TEMPERATURA, calorDe, fatorDaTemperatura, novoPneu } from "./pneus"

export interface Bancada {
  /** O último recado (o que a tecla fez) e até quando ele fica na tela (s do relógio). */
  recado: string; ate: number
  /** Já mexeu no carro: as voltas não valem mais recorde. */
  usou: boolean
}

export const novaBancada = (): Bancada => ({ recado: "", ate: 0, usou: false })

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
  x.restore()
}
