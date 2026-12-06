// AutoDash — render/gradientes.ts. Degradês PRÉ-DESENHADOS (Fase 9, desempenho).
//
// Medido em 01/12 (PROMPT-V3 §2): 4 preenchimentos de tela cheia com
// `createLinearGradient` custavam 13 ms por quadro; as mesmas áreas com
// `drawImage` de uma imagem pronta, 0,6 ms. Aqui o degradê é desenhado uma vez
// num canvas pequeno e depois só esticado na tela. O canvas só é repintado
// quando as cores mudam (a chave), não a cada quadro.
//
// O cache é por contexto de destino (WeakMap): cada engine tem o seu, e o teste
// de replay continua determinístico.

/** [posição 0..1, cor css] — a mesma forma do addColorStop. */
export type Parada = readonly [number, string]

interface Sprite { cv: HTMLCanvasElement; c: CanvasRenderingContext2D; chave: string }

const FAIXA = 256  // altura da faixa do degradê vertical
const HALO_MAX = 256 // maior lado do sprite de um halo

const caches = new WeakMap<CanvasRenderingContext2D, Map<string, Sprite>>()

function sprite(ctx: CanvasRenderingContext2D, slot: string, chave: string, w: number, h: number,
  pintar: (c: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  let mapa = caches.get(ctx)
  if (!mapa) { mapa = new Map(); caches.set(ctx, mapa) }
  let s = mapa.get(slot)
  if (!s) {
    const cv = document.createElement("canvas")
    cv.width = w; cv.height = h
    s = { cv, c: cv.getContext("2d")!, chave: "" }
    mapa.set(slot, s)
  }
  if (s.chave !== chave) {
    s.chave = chave
    if (s.cv.width !== w || s.cv.height !== h) { s.cv.width = w; s.cv.height = h }
    else s.c.clearRect(0, 0, w, h)
    pintar(s.c)
  }
  return s.cv
}

const chaveDe = (paradas: readonly Parada[]) => paradas.map(p => `${p[0]}:${p[1]}`).join("|")

/**
 * Igual a `createLinearGradient(0, y0, 0, y1)` + `fillRect(x, y, w, h)`: acima de
 * `y0` vale a primeira cor e abaixo de `y1` a última. `slot` identifica o uso
 * (um canvas por slot; dois usos com cores diferentes no mesmo quadro precisam
 * de slots diferentes, senão repintam um por cima do outro).
 */
export function degradeVertical(ctx: CanvasRenderingContext2D, slot: string, y0: number, y1: number,
  paradas: readonly Parada[], x: number, y: number, w: number, h: number) {
  if (w <= 0 || h <= 0 || y1 <= y0) return
  const fim = y + h
  if (y < y0) { ctx.fillStyle = paradas[0][1]; ctx.fillRect(x, y, w, Math.min(fim, y0) - y) }
  if (fim > y1) { const de = Math.max(y, y1); ctx.fillStyle = paradas[paradas.length - 1][1]; ctx.fillRect(x, de, w, fim - de) }
  const a = Math.max(y, y0), b = Math.min(fim, y1)
  if (b <= a) return
  const cv = sprite(ctx, `v:${slot}`, chaveDe(paradas), 1, FAIXA, (c) => {
    const g = c.createLinearGradient(0, 0, 0, FAIXA)
    for (const [p, cor] of paradas) g.addColorStop(p, cor)
    c.fillStyle = g
    c.fillRect(0, 0, 1, FAIXA)
  })
  const k = FAIXA / (y1 - y0)
  ctx.drawImage(cv, 0, (a - y0) * k, 1, (b - a) * k, x, a, w, b - a)
}

/**
 * Degradê de uma borda lateral: a primeira parada fica em `x` (ou em `x + w`
 * quando `espelhado`) e a última no lado oposto.
 */
export function degradeLateral(ctx: CanvasRenderingContext2D, slot: string, x: number, y: number,
  w: number, h: number, paradas: readonly Parada[], espelhado = false) {
  if (w <= 0 || h <= 0) return
  const cv = sprite(ctx, `l:${slot}`, chaveDe(paradas), FAIXA, 1, (c) => {
    const g = c.createLinearGradient(0, 0, FAIXA, 0)
    for (const [p, cor] of paradas) g.addColorStop(p, cor)
    c.fillStyle = g
    c.fillRect(0, 0, FAIXA, 1)
  })
  if (!espelhado) { ctx.drawImage(cv, x, y, w, h); return }
  ctx.save()
  ctx.translate(x + w, y)
  ctx.scale(-1, 1)
  ctx.drawImage(cv, 0, 0, w, h)
  ctx.restore()
}

/**
 * Luz redonda recortada numa elipse: igual a um `createRadialGradient` de raio
 * `r0` a `r1`, centrado em (cx, cy + dy), preenchendo a elipse (rx, ry) de
 * centro (cx, cy). Para pulsar a intensidade, use `globalAlpha` em vez de mudar
 * as cores (mudar a cor repinta o sprite).
 */
export function haloElipse(ctx: CanvasRenderingContext2D, slot: string, cx: number, cy: number,
  rx: number, ry: number, r0: number, r1: number, paradas: readonly Parada[], dy = 0) {
  if (rx <= 0 || ry <= 0 || r1 <= 0) return
  // sprite na proporção da elipse (o degradê continua redondo ao esticar por igual)
  const k = Math.min(1, HALO_MAX / (2 * Math.max(rx, ry)))
  const w = Math.max(2, Math.ceil(2 * rx * k)), h = Math.max(2, Math.ceil(2 * ry * k))
  const f = (v: number) => (v / Math.max(rx, ry)).toFixed(2) // forma independente do tamanho
  const chave = `${f(rx)},${f(ry)},${f(r0)},${f(r1)},${f(dy)}|${chaveDe(paradas)}`
  const cv = sprite(ctx, `h:${slot}`, chave, w, h, (c) => {
    const g = c.createRadialGradient(w / 2, h / 2 + dy * k, Math.max(0, r0 * k), w / 2, h / 2 + dy * k, r1 * k)
    for (const [p, cor] of paradas) g.addColorStop(p, cor)
    c.fillStyle = g
    c.beginPath(); c.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); c.fill()
  })
  ctx.drawImage(cv, cx - rx, cy - ry, 2 * rx, 2 * ry)
}
