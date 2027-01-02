// O reflexo do céu na lataria (dono, 16/12: "tem alguma coisa que me incomoda no carro, parece
// que falta algo"). A tinta só pegava o brilho do sol: sem o céu e o horizonte refletidos, o
// carro parecia de plástico. Um cubo pequeno pintado com as cores do céu da pista (o zênite em
// cima, o horizonte claro no meio, os morros e o chão escuros embaixo) vira o `envMap` da
// tinta, do detalhe e do vidro: o capô e o teto refletem o céu, e as laterais, a linha do
// horizonte, como num carro de verdade. Uma textura de 6 × 64² por cena, sem custo de chamada.

import { Color, CubeTexture, SRGBColorSpace } from "three"
import { CEU } from "./ambiente"

/** As cores do que o carro reflete. */
export interface CoresDoReflexo {
  zenite: number; horizonte: number; morro: number; chao: number
  /**
   * As cores do neon da rua (Shibuya, dono 26/12: "nível Tokyo Drift"): no lugar da faixa de morros,
   * a lateral do cubo vira uma fileira de prédios, janelas, letreiros e telão, diferente em cada face,
   * e a lataria e o vidro passam a carregar o rosa, o ciano e o roxo da cidade conforme o carro vira.
   */
  neon?: readonly number[]
}

const PADRAO: CoresDoReflexo = { zenite: CEU.zenite, horizonte: CEU.horizonte, morro: CEU.morro, chao: 0x3d5a30 }

/** Quanto cada acabamento reflete (0 a 1). */
export const REFLEXO = { brilhante: 0.3, metalico: 0.38, fosco: 0.04, detalhe: 0.18, vidro: 0.5 }

/** Uma cor escurecida (o chão e os morros refletem menos que o céu). */
export const escurecer = (n: number, f: number) => new Color(n).multiplyScalar(f).getHex()

let atual: CubeTexture | null = null
/** O cubo pintado daqui (o único que este módulo solta: o capturado é de reflexo-capturado.ts). */
let pintado: CubeTexture | null = null
let chave = ""

function face(cores: CoresDoReflexo, lado: "cima" | "baixo" | "volta", qual = 0): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null
  const cv = document.createElement("canvas"); cv.width = cv.height = 64
  const x = cv.getContext?.("2d")
  if (!x || typeof x.createLinearGradient !== "function") return null
  const hex = (n: number) => "#" + n.toString(16).padStart(6, "0")
  if (lado === "cima") { x.fillStyle = hex(cores.zenite); x.fillRect(0, 0, 64, 64); return cv }
  if (lado === "baixo") { x.fillStyle = hex(cores.chao); x.fillRect(0, 0, 64, 64); return cv }
  // a volta: o céu clareando até o horizonte, uma faixa de morros e o chão logo abaixo
  const g = x.createLinearGradient(0, 0, 0, 32)
  g.addColorStop(0, hex(cores.zenite)); g.addColorStop(1, hex(cores.horizonte))
  x.fillStyle = g; x.fillRect(0, 0, 64, 32)
  x.fillStyle = hex(cores.morro); x.fillRect(0, 29, 64, 5)
  x.fillStyle = hex(cores.chao); x.fillRect(0, 34, 64, 30)
  if (cores.neon?.length) neonNaFace(x, cores.neon, qual, hex)
  return cv
}

/**
 * A rua de neon refletida numa face lateral (64²): os prédios escuros subindo do horizonte, janelas
 * acesas, letreiros em tiras e um telão; o chão molhado devolve um borrão das mesmas cores. Cada
 * face (`qual`) sorteia a sua, para o reflexo mudar quando o carro vira.
 */
function neonNaFace(x: CanvasRenderingContext2D, neon: readonly number[], qual: number, hex: (n: number) => string) {
  let s = 977 + qual * 131
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  const cor = () => hex(neon[Math.floor(r() * neon.length)])
  // a silhueta dos prédios por cima do horizonte, quase preta, com poucas janelas mornas
  for (let px = 0; px < 64;) {
    const w = 4 + Math.floor(r() * 7), alto = 8 + Math.floor(r() * 20)
    x.fillStyle = "#07060d"; x.fillRect(px, 33 - alto, w, alto + 1)
    x.fillStyle = "#6b5a7a"
    for (let jy = 35 - alto; jy < 31; jy += 3) for (let jx = px + 1; jx < px + w - 1; jx += 2) if (r() < 0.25) x.fillRect(jx, jy, 1, 1)
    px += w + (r() < 0.3 ? 1 : 0)
  }
  // os letreiros: tiras finas de cor viva, umas deitadas, outras em pé
  for (let k = 0; k < 9; k++) {
    x.fillStyle = cor()
    if (r() < 0.6) x.fillRect(Math.floor(r() * 58), 8 + Math.floor(r() * 22), 4 + Math.floor(r() * 8), 1 + Math.floor(r() * 2))
    else x.fillRect(Math.floor(r() * 62), 6 + Math.floor(r() * 16), 2, 6 + Math.floor(r() * 10))
  }
  // um telão
  x.fillStyle = cor(); x.fillRect(Math.floor(r() * 44), 10 + Math.floor(r() * 8), 12, 7)
  // o asfalto molhado: as mesmas cores borradas logo abaixo do horizonte
  x.globalAlpha = 0.35
  for (let k = 0; k < 6; k++) { x.fillStyle = cor(); x.fillRect(Math.floor(r() * 56), 34, 3 + Math.floor(r() * 6), 6 + Math.floor(r() * 8)) }
  x.globalAlpha = 1
}

/** O cubo do reflexo para estas cores (o mesmo enquanto as cores não mudam). */
export function definirReflexo(cores: Partial<CoresDoReflexo> = {}): CubeTexture | null {
  // o reflexo soma luz na tinta (como o verniz): o céu alto um pouco apagado, o horizonte claro
  // (a faixa de brilho que corre pela lateral) e o chão e os morros quase pretos, para não sujar a cor
  const k0 = { ...PADRAO, ...cores }
  const c = { zenite: escurecer(k0.zenite, 0.5), horizonte: k0.horizonte, morro: escurecer(k0.morro, 0.35), chao: escurecer(k0.chao, 0.12) }
  const neon = k0.neon?.length ? k0.neon : undefined
  const k = [c.zenite, c.horizonte, c.morro, c.chao, ...(neon ?? [])].join()
  if (atual && k === chave) return atual
  // com neon cada lateral é uma rua diferente; sem, as quatro são a mesma
  const voltas = neon ? [0, 1, 2, 3].map((q) => face({ ...c, neon }, "volta", q)) : [face(c, "volta")]
  const cima = face(c, "cima"), baixo = face(c, "baixo")
  const [v0, v1 = v0, v2 = v0, v3 = v0] = voltas
  if (!v0 || !v1 || !v2 || !v3 || !cima || !baixo) return null
  const t = new CubeTexture([v0, v1, cima, baixo, v2, v3])
  t.colorSpace = SRGBColorSpace; t.needsUpdate = true
  pintado?.dispose()
  atual = pintado = t; chave = k
  return t
}

/**
 * Põe em uso um cubo de fora (o capturado da cena). A chave zera: o próximo `definirReflexo`, mesmo
 * com as cores de antes, volta ao pintado em vez de devolver o da corrida ao lobby.
 */
export function usarReflexo(t: CubeTexture): void { atual = t; chave = "" }

/** O cubo de fora vai ser solto: sai de uso, se ainda for o atual. */
export function largarReflexo(t: CubeTexture): void { if (atual === t) { atual = null; chave = "" } }

/** O reflexo em uso (o padrão, de dia, se a cena ainda não definiu o dela). */
export const reflexoAtual = (): CubeTexture | null => atual ?? definirReflexo()


