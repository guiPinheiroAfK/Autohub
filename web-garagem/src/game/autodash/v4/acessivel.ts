// Acessibilidade (pacote 3, 20/12): as opções que não mudam o jogo, só como ele chega a quem
// joga. Câmera calma (render3d `calma`), letras do HUD com contorno, cores para daltônico e o
// aviso escrito dos sons que importam (legendas).

/** As cores que dizem bom, ruim, atenção e recorde no HUD (setores, delta, pneus, câmbio). */
export interface Paleta { bom: string; ruim: string; aviso: string; recorde: string }
/** As de sempre: verde, vermelho, amarelo e roxo. */
export const PALETA_PADRAO: Paleta = { bom: "#4ade80", ruim: "#ef4444", aviso: "#facc15", recorde: "#c084fc" }
/**
 * Para daltônico (Okabe e Ito, que separam bem nas três formas comuns): azul no lugar do verde e
 * laranja no lugar do vermelho; o amarelo fica mais claro e o roxo vira rosa.
 */
export const PALETA_DALTONICO: Paleta = { bom: "#56b4e9", ruim: "#e69f00", aviso: "#f0e442", recorde: "#cc79a7" }

/** A paleta valendo agora (o HUD lê daqui a cada quadro; o jogo troca nas opções). */
export const COR: Paleta = { ...PALETA_PADRAO }
export function usarPaleta(daltonico: boolean) { Object.assign(COR, daltonico ? PALETA_DALTONICO : PALETA_PADRAO) }

/**
 * Letras do HUD com contorno escuro (alto contraste): cada `fillText` desenha antes um traço preto
 * em volta, e as letras se leem em cima do céu, da neve e da pista clara. Desligar volta ao
 * `fillText` do próprio contexto.
 */
export function contornoNoHud(x: CanvasRenderingContext2D, liga: boolean) {
  const proprio = Object.getPrototypeOf(x).fillText as CanvasRenderingContext2D["fillText"]
  if (!liga) { delete (x as Partial<CanvasRenderingContext2D>).fillText; return }
  x.fillText = function (this: CanvasRenderingContext2D, t: string, a: number, b: number, m?: number) {
    const [lw, ss, lj] = [this.lineWidth, this.strokeStyle, this.lineJoin]
    this.lineWidth = Math.max(3, Number(/([\d.]+)px/.exec(this.font)?.[1] ?? 0) / 5); this.strokeStyle = "rgba(0,0,0,.9)"; this.lineJoin = "round"
    if (m === undefined) this.strokeText(t, a, b); else this.strokeText(t, a, b, m)
    this.lineWidth = lw; this.strokeStyle = ss; this.lineJoin = lj
    if (m === undefined) proprio.call(this, t, a, b); else proprio.call(this, t, a, b, m)
  }
}

/** Os sons que ganham aviso escrito, e o texto de cada um. */
export const LEGENDA = {
  ganhou: "▲ ganhou uma posição",
  perdeu: "▼ perdeu uma posição",
  ultima: "🏁 última volta",
  chegada: "🏁 bandeirada",
  corte: "⚠ infração (limite de pista ou amarela)",
  radar: "📸 radar: multa",
  buzina: "📯 buzina",
  sirene: "🚨 sirene da polícia",
  box: "🔧 equipe no box",
  batida: "💥 batida",
  melhor: "★ melhor volta",
} as const
export type Legenda = keyof typeof LEGENDA

/** Quanto tempo (s) cada aviso fica e quantos cabem de uma vez. */
export const LEGENDAS = { dura: 2.6, max: 3, repete: 3 }

/** Os avisos escritos na tela: os mais novos embaixo; o mesmo aviso não repete em `repete` s. */
export class Legendas {
  ativas: { tipo: Legenda; ate: number; lado: string }[] = []
  private ultimo = new Map<Legenda, number>()
  ligadas = false

  dizer(tipo: Legenda, agora: number, lado = "") {
    if (!this.ligadas) return
    if (agora - (this.ultimo.get(tipo) ?? -Infinity) < LEGENDAS.repete) return
    this.ultimo.set(tipo, agora)
    this.ativas = this.ativas.filter((l) => l.tipo !== tipo && l.ate > agora)
    this.ativas.push({ tipo, ate: agora + LEGENDAS.dura, lado })
    if (this.ativas.length > LEGENDAS.max) this.ativas.shift()
  }

  /** Os textos na tela agora. */
  textos(agora: number): string[] {
    this.ativas = this.ativas.filter((l) => l.ate > agora)
    return this.ativas.map((l) => LEGENDA[l.tipo] + (l.lado ? ` (${l.lado})` : ""))
  }
}

/** Desenha os avisos no HUD (quadro de 960×540): embaixo, no meio, acima do bloco do câmbio. */
export function desenharLegendas(x: CanvasRenderingContext2D, W: number, H: number, textos: readonly string[]) {
  if (!textos.length) return
  const s = H / 540, L = W / s
  x.save(); x.scale(s, s)
  x.font = "bold 16px system-ui"; x.textAlign = "center"; x.textBaseline = "middle"
  textos.forEach((t, k) => {
    const y = 540 - 150 - (textos.length - 1 - k) * 30, w = x.measureText(t).width + 24
    x.fillStyle = "rgba(0,0,0,.72)"; x.fillRect(L / 2 - w / 2, y - 13, w, 26)
    x.fillStyle = "#fff"; x.fillText(t, L / 2, y + 1)
  })
  x.restore()
}

/** De que lado está uma coisa que se ouve (`lado` > 0 à esquerda). */
export const ladoDoSom = (lado: number) => (Math.abs(lado) < 0.3 ? "" : lado > 0 ? "à esquerda" : "à direita")
