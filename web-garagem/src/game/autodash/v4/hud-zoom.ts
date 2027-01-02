// AutoDash V4 — o HUD maior no celular deitado (pacote 2 do celular, levantamento de 18/12:
// "HUD legível deitado"). O HUD é desenhado num quadro de 540 linhas escalado para a tela: num
// celular deitado (~390 px de altura) cada unidade vira 0,72 px e as letras de 10 a 13 ficam com
// 7 a 9 px. Ampliar o quadro inteiro tiraria da tela o que fica embaixo; então cada bloco cresce
// a partir do seu canto (o painel da volta do alto à esquerda, a velocidade de baixo à direita,
// o mapa do alto à direita, o letreiro do alto no meio) e o meio da tela, que é do carro, fica livre.

/** Tamanho que se quer da unidade do HUD em px de tela e o máximo que um bloco cresce. */
export const ZOOM_HUD = { alvo: 0.95, maximo: 1.35 }

/** Quanto os blocos do HUD crescem numa tela de toque com `alturaCss` px de altura (1 = nada). */
export function zoomDoHud(alturaCss: number): number {
  if (!(alturaCss > 0)) return 1
  return Math.round(Math.min(ZOOM_HUD.maximo, Math.max(1, ZOOM_HUD.alvo * 540 / alturaCss)) * 100) / 100
}

/** Amplia o que vier depois em `z`, com o ponto (ax, ay) do quadro de 540 parado (o canto do bloco). Use entre save e restore. */
export function noCanto(x: CanvasRenderingContext2D, ax: number, ay: number, z: number | undefined) {
  if (!z || z === 1) return
  x.translate(ax, ay); x.scale(z, z); x.translate(-ax, -ay)
}

const SEM_SOMBRA = new WeakSet<CanvasRenderingContext2D>()

/**
 * Gráficos leves: o HUD sem a sombra borrada do texto (todo `shadowBlur` vira 0). A sombra é
 * pedida em dezenas de lugares dos HUDs; em vez de mexer em cada um, o contexto ignora o valor
 * enquanto `liga` for false. Sem canvas de verdade (testes), não faz nada.
 */
export function sombraNoHud(x: CanvasRenderingContext2D, liga: boolean) {
  if (liga) { SEM_SOMBRA.delete(x); return }
  SEM_SOMBRA.add(x)
  if (Object.getOwnPropertyDescriptor(x, "shadowBlur")) { x.shadowBlur = 0; return }
  const d = typeof CanvasRenderingContext2D === "undefined" ? undefined : Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, "shadowBlur")
  const get = d?.get, set = d?.set
  if (!get || !set) return
  Object.defineProperty(x, "shadowBlur", { configurable: true, get() { return get.call(x) }, set(v: number) { set.call(x, SEM_SOMBRA.has(x) ? 0 : v) } })
  x.shadowBlur = 0
}

/**
 * O HUD enxuto (dono, 28/12: "o HUD no celular tá EXTREMAMENTE poluído"): jogando no toque (o
 * dedo é o ponteiro, useToque.ts; o jogo recebe a largura dos botões em `toquePx`), a pista e o
 * carro são o foco. Uma faixa só no alto à esquerda (posição, volta, tempo), uma mensagem por vez
 * no meio e o estado do carro só quando algo está errado. O mesmo teste em todos os HUDs: no
 * computador nada muda.
 */
export const hudCompacto = (toquePx: number | undefined): boolean => !!toquePx && toquePx > 0

/** O que pode ir na mensagem do meio do HUD enxuto, na ordem de quem ganha o lugar. */
export const ORDEM_DO_CENTRO = ["largada", "erro", "aviso", "volta", "drs", "nitro", "engenheiro"] as const
export type MensagemDoCentro = (typeof ORDEM_DO_CENTRO)[number]

/** A mensagem que fica com o meio da tela (null: o meio fica livre). Uma por vez, nunca empilhadas. */
export function mensagemDoCentro(tem: Partial<Record<MensagemDoCentro, boolean>>): MensagemDoCentro | null {
  return ORDEM_DO_CENTRO.find((m) => tem[m]) ?? null
}
