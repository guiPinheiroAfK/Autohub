// AutoDash V4 — HUD da pit lane (pit.ts), na mesma escala do HUD de sempre (960×540): no meio,
// dentro da pit lane, o limitador, a troca e o pneu que vai entrar. O composto e o desgaste de
// cada roda ficam no carrinho do estado do carro (hud-estado.ts).
import { COR } from "./acessivel"
import type { Box } from "./mundo"
import { noCanto } from "./hud-zoom"
import { type Dano, pastilhaGasta } from "./dano"
import { PIT } from "./pit"
import { desenharGuincho } from "./hud-guincho"
import type { GuinchoNaTela } from "./resgate3d"
import { NOME_SERVICO, type Tarefa, planoDaParada, servicoEm } from "./oficina"

/** O nome de cada serviço da parada, no alto do HUD enquanto a equipe trabalha. */
const NOME_TAREFA: Record<Tarefa, string> = { pneus: "TROCANDO PNEUS", frente: "ARRUMANDO A FRENTE", traseira: "ARRUMANDO A TRASEIRA", esquerda: "LATERAL ESQUERDA", direita: "LATERAL DIREITA", combustivel: "ABASTECENDO" }
import { COMPOSTOS, type Pneu } from "./pneus"

export interface EstadoPneus {
  /** Celular deitado: a pit lane cresce do alto no meio (hud-zoom.ts). */
  zoom?: number
  /** HUD enxuto do toque (hud-zoom.ts hudCompacto): a escolha da parada sobe para baixo do texto da pit lane (embaixo ficam a velocidade e os botões). */
  compacto?: boolean
  /** Sem pneu (sala com pneus desligados e dano ligado): só o dano e a pit lane. */
  pneu?: Pneu
  box: Box
  /** A pista tem pit lane. */
  temPit: boolean
  /** Tecla que troca o pneu da parada. */
  tecla: string
  /** Depois da bandeirada: a volta de desaceleração termina no box. */
  /** Dano das batidas (dano.ts): a oferta do box e o tempo da parada (o carrinho é hud-estado.ts). */
  dano?: Dano
  /** O aviso "ir ao box?" (5 aceita) está na tela. */
  ofertaBox?: boolean
  /** Aceitou o box: metros até a entrada da pit lane (null sem chamado). */
  ateEntrada?: number | null
  /** Carro destruído: s até o guincho chegar (0: já levou; null: inteiro). */
  guincho?: number | null
  /** O que o guincho está fazendo na cena (Cena3D.guinchoNaTela; hud-guincho.ts). */
  resgate?: GuinchoNaTela | null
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
  const b = e.box, W = 330, H = e.pneu ? 78 : 56, x0 = L / 2 - W / 2, y = e.compacto ? 196 : 540 - H - 10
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

/**
 * A pit lane, no meio do alto da tela (o limitador, a troca, a escolha da parada, o chamado ao box
 * e o guincho). O pneu e o dano, que ficavam aqui à direita, foram para o carrinho do estado do
 * carro (hud-estado.ts, dono 26/12: "tipo o que fizemos pro carro").
 */
export function desenharPneus(x: CanvasRenderingContext2D, W: number, H: number, e: EstadoPneus) {
  const s = H / 540, L = W / s
  x.save(); x.scale(s, s)
  x.shadowColor = "rgba(0,0,0,.7)"; x.shadowBlur = 6
  // a pit lane, no meio
  const b = e.box, my = 168
  noCanto(x, L / 2, 0, e.zoom)
  x.textAlign = "center"
  if (e.guincho != null) desenharGuincho(x, L / 2, my, e.guincho, e.resgate)
  else if (b.troca > 0) {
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
    if (!b.trocou && (e.pneu || e.dano)) escolhaDaParada(x, L, e)
  } else if (e.ateEntrada != null) {
    x.font = "bold 16px system-ui"; x.fillStyle = "#fde047"
    x.fillText(e.compacto ? `BOX EM ${Math.round(e.ateEntrada)} m · à direita` : `BOX · entrada da pit lane em ${Math.round(e.ateEntrada)} m (à direita)`, L / 2, my)
    escolhaDaParada(x, L, e)
  } else if (e.ofertaBox && e.dano) {
    const d = e.dano, furos = d.furos.filter((f) => f).length
    x.font = "bold 18px system-ui"; x.fillStyle = "#fb923c"
    x.fillText(furos ? (furos > 1 ? "PNEUS FURADOS" : "PNEU FURADO") : d.rodas.some((r) => r >= 0.5) ? "RODA TORTA" : pastilhaGasta(d) ? "PASTILHA GASTA" : "CARRO DANIFICADO", L / 2, my)
    x.font = "12px system-ui"; x.fillStyle = "#e5e7eb"
    // no toque o botão "Ir ao box" já diz o que fazer: a linha curta não invade o carrinho do estado à direita
    x.fillText(e.compacto ? `box ~${Math.max(1, Math.round(planoDaParada(!!e.pneu, e.dano, e.box.servico).total))} s · ou siga` : `5: ir ao box (${servicoDoBox(e)}) · ignore para seguir`, L / 2, my + 18)
  }
  x.restore()
}
