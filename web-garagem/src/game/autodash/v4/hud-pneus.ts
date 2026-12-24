// AutoDash V4 — HUD dos pneus (pneus.ts) e da pit lane (pit.ts), na mesma escala do HUD de
// sempre (960×540): o composto e quanto resta dele, à direita; e no meio, dentro da pit lane,
// o limitador, a troca e o pneu que vai entrar.
import { COR } from "./acessivel"
import type { Box } from "./mundo"
import { noCanto } from "./hud-zoom"
import { type Dano, totalDano } from "./dano"
import { PIT } from "./pit"
import { NOME_SERVICO, type Tarefa, planoDaParada, servicoEm } from "./oficina"

/** O nome de cada serviço da parada, no alto do HUD enquanto a equipe trabalha. */
const NOME_TAREFA: Record<Tarefa, string> = { pneus: "TROCANDO PNEUS", frente: "ARRUMANDO A FRENTE", traseira: "ARRUMANDO A TRASEIRA", esquerda: "LATERAL ESQUERDA", direita: "LATERAL DIREITA", combustivel: "ABASTECENDO" }
import { COMPOSTOS, type Pneu, TEMPERATURA, calorDe, fatorDoDesgaste, PNEU_GASTO } from "./pneus"

export interface EstadoPneus {
  /** Celular deitado: o pneu cresce da direita e a pit lane do alto no meio (hud-zoom.ts). */
  zoom?: number
  /** Sem pneu (sala com pneus desligados e dano ligado): só o dano e a pit lane. */
  pneu?: Pneu
  box: Box
  /** A pista tem pit lane. */
  temPit: boolean
  /** Tecla que troca o pneu da parada. */
  tecla: string
  /** Depois da bandeirada: a volta de desaceleração termina no box. */
  voltaDeVolta: boolean
  /** Dano das batidas (dano.ts): o carrinho das quatro zonas ao lado do pneu. */
  dano?: Dano
  /** O aviso "ir ao box?" (5 aceita) está na tela. */
  ofertaBox?: boolean
  /** Aceitou o box: metros até a entrada da pit lane (null sem chamado). */
  ateEntrada?: number | null
  /** Carro destruído: s até o guincho chegar (0: já levou; null: inteiro). */
  guincho?: number | null
}

/** "6: ARRUMAR TUDO ~14 s": o serviço da próxima parada e quanto ele leva com o carro como está. */
function servicoDoBox(e: EstadoPneus): string {
  const b = e.box, s = planoDaParada(!!e.pneu, e.dano, b.servico).total
  return `6: ${NOME_SERVICO[b.servico]} ~${Math.max(1, Math.round(s))} s`
}

/**
 * A escolha da parada, enquanto ainda dá (dono, 15/12: "não ficou muito claro a hora de decidir
 * o que eles vão arrumar"): um quadro embaixo, no meio, da chamada ao box até o carro parar,
 * com os dois serviços lado a lado (o escolhido aceso, com o tempo de cada um como o carro
 * está) e o pneu que vai entrar, na cor dele.
 */
function escolhaDaParada(x: CanvasRenderingContext2D, L: number, e: EstadoPneus) {
  // embaixo, sobre o volante e o painel: no meio da tela tapava a pit lane e a vaga (dono, 16/12:
  // "não dá pra ver onde to indo")
  const b = e.box, W = 330, H = e.pneu ? 78 : 56, x0 = L / 2 - W / 2, y = 540 - H - 10
  x.save()
  x.shadowBlur = 0
  x.fillStyle = "rgba(10,14,22,.78)"; x.strokeStyle = "rgba(253,224,71,.55)"; x.lineWidth = 1.5
  x.beginPath(); x.roundRect(x0, y, W, H, 8); x.fill(); x.stroke()
  x.textAlign = "center"; x.textBaseline = "middle"
  x.font = "bold 11px system-ui"; x.fillStyle = "#fde047"
  x.fillText("A PARADA · ESCOLHA ANTES DE PARAR NA VAGA", L / 2, y + 13)
  // os dois serviços: o aceso é o que a equipe vai fazer
  const opcoes = (["tudo", "pneus"] as const).filter((s) => s === "tudo" || e.pneu)
  const pw = 138, gap = 10, tw = opcoes.length * pw + (opcoes.length - 1) * gap
  opcoes.forEach((s, k) => {
    const px = L / 2 - tw / 2 + k * (pw + gap), aceso = b.servico === s, t = Math.max(1, Math.round(planoDaParada(!!e.pneu, e.dano, s).total))
    x.beginPath(); x.roundRect(px, y + 23, pw, 24, 12)
    if (aceso) { x.fillStyle = "#fde047"; x.fill() } else { x.strokeStyle = "#6b7280"; x.lineWidth = 1; x.stroke() }
    x.font = "bold 11px system-ui"; x.fillStyle = aceso ? "#111827" : "#9ca3af"
    x.fillText(`${NOME_SERVICO[s]} ~${t} s`, px + pw / 2, y + 35.5)
  })
  x.font = "bold 10px system-ui"; x.fillStyle = "#e5e7eb"; x.textAlign = "left"
  if (opcoes.length > 1) x.fillText("6", L / 2 - tw / 2 - 14, y + 35.5)
  if (e.pneu) {
    const c = COMPOSTOS[b.trocar]
    x.textAlign = "right"; x.fillStyle = "#e5e7eb"; x.fillText(`${e.tecla} · PNEU NOVO:`, L / 2 - 2, y + 64)
    x.textAlign = "left"; x.fillStyle = c.cor; x.font = "bold 12px system-ui"; x.fillText(`● ${c.nome.toUpperCase()}`, L / 2 + 6, y + 64)
  }
  x.restore()
}

/** Litros com a vírgula decimal: 26,2. */
export const litrosNaTela = (l: number) => l.toFixed(1).replace(".", ",")

/**
 * "ABASTECENDO 11,4 → 26,2 L" (dono, 24/12: "o número subindo"): de quanto o tanque já tem até
 * onde a equipe enche; cheio, "TANQUE 26,2 L". `de`: os litros quando o carro parou; `posto`:
 * os que já entraram; `litros`: o pedido.
 */
export function textoDoAbastecimento(de: number, posto: number, litros: number): string {
  return posto >= litros - 1e-6 ? `TANQUE ${litrosNaTela(de + litros)} L` : `ABASTECENDO ${litrosNaTela(de + posto)} → ${litrosNaTela(de + litros)} L`
}

/** O texto do abastecimento e a barra dele embaixo, enchendo da esquerda (centrado em `cx`, o alto do texto em `y`). */
function barraDoAbastecimento(x: CanvasRenderingContext2D, cx: number, y: number, de: number, posto: number, litros: number) {
  const W = 170, H = 6, u = Math.min(1, posto / litros), cheio = u >= 1 - 1e-6
  x.save()
  x.textAlign = "center"; x.textBaseline = "alphabetic"
  x.font = "bold 12px system-ui"; x.fillStyle = cheio ? COR.bom : "#fbbf24"
  x.fillText(textoDoAbastecimento(de, posto, litros), cx, y + 12)
  x.shadowBlur = 0
  x.fillStyle = "rgba(17,24,39,.85)"; x.beginPath(); x.roundRect(cx - W / 2, y + 18, W, H, 3); x.fill()
  if (u > 0) { x.fillStyle = cheio ? COR.bom : "#fbbf24"; x.beginPath(); x.roundRect(cx - W / 2, y + 18, Math.max(H, W * u), H, 3); x.fill() }
  x.restore()
}

/** Cor de uma roda pelo desgaste: verde, amarela no meio, laranja perto do penhasco, vermelha passada dele. */
const corDaRoda = (d: number) => (d < 0.35 ? COR.bom : d < 0.6 ? COR.aviso : d < PNEU_GASTO.penhasco ? "#fb923c" : COR.ruim)

/** Cor da temperatura (pneus.ts TEMPERATURA): azul frio, null na janela boa, vermelha quente. */
const corDoCalor = (t: number | undefined) => (t === undefined ? null : t < TEMPERATURA.janela[0] ? "#38bdf8" : t > TEMPERATURA.janela[1] ? "#ef4444" : null)

/** Cor de uma zona: verde inteira, amarela amassada, vermelha destruída. */
const corDaZona = (v: number) => (v < 0.05 ? COR.bom : v < 0.5 ? COR.aviso : COR.ruim)

export function desenharPneus(x: CanvasRenderingContext2D, W: number, H: number, e: EstadoPneus) {
  const s = H / 540, L = W / s
  x.save(); x.scale(s, s)
  x.shadowColor = "rgba(0,0,0,.7)"; x.shadowBlur = 6
  // o pneu: um anel na cor do composto, a letra e a barra do que resta
  const cx = L - 54, cy = 262
  x.save(); noCanto(x, L, cy, e.zoom)
  x.textAlign = "center"
  if (e.pneu) {
    const c = COMPOSTOS[e.pneu.composto], resta = 1 - e.pneu.desgaste
    x.lineWidth = 6; x.strokeStyle = "#111827"; x.beginPath(); x.arc(cx, cy, 17, 0, 7); x.stroke()
    x.lineWidth = 3; x.strokeStyle = c.cor; x.beginPath(); x.arc(cx, cy, 17, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * resta); x.stroke()
    x.font = "bold 15px system-ui"; x.fillStyle = c.cor; x.textAlign = "center"; x.textBaseline = "middle"
    x.fillText(c.letra, cx, cy + 1)
    x.textBaseline = "alphabetic"
    x.font = "bold 10px system-ui"; x.fillStyle = "#e5e7eb"
    x.fillText(`${c.nome.toUpperCase()} ${Math.round(resta * 100)}%`, cx, cy + 32)
    // passou do penhasco: o aviso de que o pneu acabou
    if (e.pneu.desgaste > PNEU_GASTO.penhasco) {
      x.fillStyle = COR.ruim
      x.fillText(`ADERÊNCIA ${Math.round(fatorDoDesgaste(e.pneu.desgaste) * 100)}%`, cx, cy + 44)
    } else {
      // a temperatura: frio (saindo do box) ou quente (escorregando demais)
      const t = calorDe(e.pneu), cor = t === null ? null : corDoCalor(t)
      if (t !== null && cor) { x.fillStyle = cor; x.fillText(t < TEMPERATURA.janela[0] ? "PNEU FRIO" : "PNEU QUENTE", cx, cy + 44) }
    }
  }
  // um carrinho visto de cima à esquerda do pneu: cada lado na cor do dano da sua zona, e cada
  // roda na cor do desgaste dela, com o que resta ao lado (dono, 09/12: "ver qual pneu está sofrendo")
  if (e.dano || e.pneu) {
    const d = e.dano, dx = cx - 74, w = 14, h = 26
    x.shadowBlur = 0
    x.fillStyle = "#1f2937"; x.fillRect(dx - w / 2, cy - h / 2, w, h)
    if (d) {
      x.fillStyle = corDaZona(d.frente); x.fillRect(dx - w / 2, cy - h / 2 - 3, w, 4)
      x.fillStyle = corDaZona(d.traseira); x.fillRect(dx - w / 2, cy + h / 2 - 1, w, 4)
      x.fillStyle = corDaZona(d.esquerda); x.fillRect(dx - w / 2 - 3, cy - h / 2, 4, h)
      x.fillStyle = corDaZona(d.direita); x.fillRect(dx + w / 2 - 1, cy - h / 2, 4, h)
    }
    if (e.pneu) {
      x.font = "bold 9px system-ui"; x.textBaseline = "middle"
      e.pneu.rodas.forEach((g, k) => {
        const dir = k % 2 === 1, rx = dx + (dir ? 1 : -1) * (w / 2 + 6), ry = cy + (k < 2 ? -h / 2 + 5 : h / 2 - 5)
        const furo = !!d?.furos?.[k]
        x.fillStyle = "#111827"; x.beginPath(); x.arc(rx, ry, 5.5, 0, 7); x.fill()
        const quente = corDoCalor(e.pneu!.calor?.[k])
        if (quente) { x.lineWidth = 1.6; x.strokeStyle = quente; x.beginPath(); x.arc(rx, ry, 6.3, 0, 7); x.stroke() }
        x.fillStyle = furo ? "#7f1d1d" : corDaRoda(g); x.beginPath(); x.arc(rx, ry, 4.2, 0, 7); x.fill()
        x.textAlign = dir ? "left" : "right"; x.fillStyle = furo ? COR.ruim : corDaRoda(g)
        x.fillText(furo ? "FURO" : `${Math.round((1 - g) * 100)}`, rx + (dir ? 8 : -8), ry)
      })
      x.textBaseline = "alphabetic"; x.textAlign = "center"
    }
    x.shadowBlur = 6
    const t = d ? totalDano(d) : 0
    if (t >= 0.01) { x.font = "bold 10px system-ui"; x.fillStyle = corDaZona(t); x.fillText(`DANO ${Math.round(t * 100)}%`, dx, cy + 32) }
  }

  x.restore()
  // a pit lane, no meio
  const b = e.box, my = 168
  noCanto(x, L / 2, 0, e.zoom)
  x.textAlign = "center"
  if (e.guincho != null) {
    // depois que o guincho leva, a tela é do resultado
    if (e.guincho > 0) {
      x.font = "bold 22px system-ui"; x.fillStyle = COR.ruim
      x.fillText("CARRO DESTRUÍDO", L / 2, my)
      x.font = "12px system-ui"; x.fillStyle = "#e5e7eb"
      x.fillText(`o guincho chega em ${Math.ceil(e.guincho)} s`, L / 2, my + 18)
    }
  } else if (b.troca > 0) {
    x.font = "bold 22px system-ui"; x.fillStyle = "#fde047"
    const agora = b.plano ? servicoEm(b.plano, b.plano.total - b.troca) : null
    x.fillText(`${agora ? NOME_TAREFA[agora.passo.o] : "CONSERTANDO"} · ${b.troca.toFixed(1)} s`, L / 2, my)
    x.font = "12px system-ui"; x.fillStyle = "#e5e7eb"
    const pneus = b.plano?.passos.some((p) => p.o === "pneus")
    if (e.pneu && pneus) x.fillText(`entra o ${COMPOSTOS[b.trocar].nome.toLowerCase()}${b.plano?.servico === "pneus" ? " · a lataria fica" : ""}`, L / 2, my + 18)
    if (b.abastece && b.plano?.litros) barraDoAbastecimento(x, L / 2, my + (e.pneu && pneus ? 34 : 16), b.abastece.de, b.abastece.posto, b.plano.litros)
  } else if (b.naPit) {
    x.font = "bold 18px system-ui"; x.fillStyle = b.limitador ? "#fb923c" : "#e5e7eb"
    x.fillText(b.limitador ? `LIMITADOR ${PIT.limite} km/h` : "PIT LANE", L / 2, my)
    x.font = "12px system-ui"; x.fillStyle = "#e5e7eb"
    x.fillText(b.trocou ? (e.pneu ? "pneu novo: siga para a saída" : "pronto: siga para a saída") : "pare na sua vaga (a do anel de luz)", L / 2, my + 18)
    if (!b.trocou && !e.voltaDeVolta && (e.pneu || e.dano)) escolhaDaParada(x, L, e)
  } else if (e.ateEntrada != null) {
    x.font = "bold 16px system-ui"; x.fillStyle = "#fde047"
    x.fillText(`BOX · entrada da pit lane em ${Math.round(e.ateEntrada)} m (à direita)`, L / 2, my)
    escolhaDaParada(x, L, e)
  } else if (e.ofertaBox && e.dano) {
    const d = e.dano, furos = d.furos.filter((f) => f).length
    x.font = "bold 18px system-ui"; x.fillStyle = "#fb923c"
    x.fillText(furos ? (furos > 1 ? "PNEUS FURADOS" : "PNEU FURADO") : d.rodas.some((r) => r >= 0.5) ? "RODA TORTA" : "CARRO DANIFICADO", L / 2, my)
    x.font = "12px system-ui"; x.fillStyle = "#e5e7eb"
    x.fillText(`5: ir ao box (${servicoDoBox(e)}) · ignore para seguir`, L / 2, my + 18)
  } else if (e.voltaDeVolta && e.temPit) {
    x.font = "bold 14px system-ui"; x.fillStyle = "#e5e7eb"
    // abaixo do painel de resultados (hud-corrida.ts: até 12 linhas, centrado em 270, acaba em ~430)
    x.fillText("FIM · entre na pit lane (à direita) e pare no box", L / 2, 452)
  }
  x.restore()
}
