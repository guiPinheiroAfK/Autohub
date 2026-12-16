// O reflexo do céu na lataria (dono, 16/12: "tem alguma coisa que me incomoda no carro, parece
// que falta algo"). A tinta só pegava o brilho do sol: sem o céu e o horizonte refletidos, o
// carro parecia de plástico. Um cubo pequeno pintado com as cores do céu da pista (o zênite em
// cima, o horizonte claro no meio, os morros e o chão escuros embaixo) vira o `envMap` da
// tinta, do detalhe e do vidro: o capô e o teto refletem o céu, e as laterais, a linha do
// horizonte, como num carro de verdade. Uma textura de 6 × 64² por cena, sem custo de chamada.

import { Color, CubeTexture, SRGBColorSpace } from "three"
import { CEU } from "./ambiente"

/** As cores do que o carro reflete. */
export interface CoresDoReflexo { zenite: number; horizonte: number; morro: number; chao: number }

const PADRAO: CoresDoReflexo = { zenite: CEU.zenite, horizonte: CEU.horizonte, morro: CEU.morro, chao: 0x3d5a30 }

/** Quanto cada acabamento reflete (0 a 1). */
export const REFLEXO = { brilhante: 0.3, metalico: 0.38, fosco: 0.04, detalhe: 0.18, vidro: 0.5 }

/** Uma cor escurecida (o chão e os morros refletem menos que o céu). */
export const escurecer = (n: number, f: number) => new Color(n).multiplyScalar(f).getHex()

let atual: CubeTexture | null = null
let chave = ""

function face(cores: CoresDoReflexo, lado: "cima" | "baixo" | "volta"): HTMLCanvasElement | null {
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
  return cv
}

/** O cubo do reflexo para estas cores (o mesmo enquanto as cores não mudam). */
export function definirReflexo(cores: Partial<CoresDoReflexo> = {}): CubeTexture | null {
  // o reflexo soma luz na tinta (como o verniz): o céu alto um pouco apagado, o horizonte claro
  // (a faixa de brilho que corre pela lateral) e o chão e os morros quase pretos, para não sujar a cor
  const k0 = { ...PADRAO, ...cores }
  const c = { zenite: escurecer(k0.zenite, 0.5), horizonte: k0.horizonte, morro: escurecer(k0.morro, 0.35), chao: escurecer(k0.chao, 0.12) }
  const k = [c.zenite, c.horizonte, c.morro, c.chao].join()
  if (atual && k === chave) return atual
  const volta = face(c, "volta"), cima = face(c, "cima"), baixo = face(c, "baixo")
  if (!volta || !cima || !baixo) return null
  const t = new CubeTexture([volta, volta, cima, baixo, volta, volta])
  t.colorSpace = SRGBColorSpace; t.needsUpdate = true
  atual?.dispose()
  atual = t; chave = k
  return t
}

/** O reflexo em uso (o padrão, de dia, se a cena ainda não definiu o dela). */
export const reflexoAtual = (): CubeTexture | null => atual ?? definirReflexo()


