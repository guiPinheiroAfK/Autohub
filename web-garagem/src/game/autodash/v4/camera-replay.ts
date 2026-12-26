// As câmeras do replay e do modo foto: de onde olhar, para onde e com que lente. Sem Three.js:
// pontos no mundo do jogo (x, y no plano, z para cima); o desenho converte.
import { PASSO, type Pista } from "./pista"

export const CAMERAS_REPLAY = ["tv", "atras", "capo", "alto", "livre"] as const
export type CameraReplay = (typeof CAMERAS_REPLAY)[number]
export const NOME_CAMERA: Record<CameraReplay, string> = { tv: "TV", atras: "Atrás", capo: "Capô", alto: "Helicóptero", livre: "Livre" }

/** `rol`: a câmera inclinada (rad, o "dutch angle" da abertura); sem ele, o horizonte reto. */
/**
 * Uma câmera de fora (replay, espectador, filme): de onde, para onde, a lente e a rolagem. Com
 * `cabine`, ela fica no olho do piloto do carro do jogador (o `de` é só aproximado: vale o olho do
 * cockpit, cabine3d.ts) e mira em `para`, com o cockpit desenhado e animado (o volante, as mãos, a
 * alavanca e o tranco da troca), como a câmera de dentro do jogo.
 */
export interface Olhar { de: [number, number, number]; para: [number, number, number]; fov: number; rol?: number; cabine?: boolean }
interface Alvo { x: number; y: number; z: number; psi: number; i: number }

export const TV = {
  /** m entre uma câmera e outra (na rodovia, reta e rápida, mais longe). */
  espaco: 95, espacoRodovia: 150,
  /** m para dentro do muro e acima do chão. */
  recuo: 0.7, alto: 2.6,
  /** Metros de pista que cabem na altura da imagem, em volta do carro: a lente fecha de longe. */
  quadro: 5.6, fov: [10, 58] as const,
}

/**
 * A câmera de TV da vez: postos fixos ao longo da pista, do lado de fora da curva (nas retas, um de
 * cada lado). O posto é o do trecho em que o carro está, e o corte para o próximo é seco.
 */
export function cameraDeTv(p: Pista, c: Alvo): Olhar {
  const espaco = p.comprimento > 6000 ? TV.espacoRodovia : TV.espaco
  const postos = Math.max(1, Math.round(p.comprimento / espaco)), tam = p.n / postos
  const k = Math.min(postos - 1, Math.floor(c.i / tam)), i = Math.floor((k + 0.6) * tam) % p.n
  let curva = 0
  for (let d = -20; d <= 20; d += 4) curva += p.k[(i + d + p.n) % p.n]
  const lado = (Math.abs(curva) > 0.02 ? -Math.sign(curva) : k % 2 ? 1 : -1) * (p.muro - TV.recuo)
  const de: Olhar["de"] = [p.x[i] - Math.sin(p.rumo[i]) * lado, p.y[i] + Math.cos(p.rumo[i]) * lado, p.z[i] + TV.alto]
  const para: Olhar["para"] = [c.x, c.y, c.z + 0.7]
  const d = Math.hypot(para[0] - de[0], para[1] - de[1], para[2] - de[2])
  return { de, para, fov: lente(d, TV.quadro) }
}

/** O ângulo da lente para caber `m` metros na altura da imagem a `d` metros. */
export const lente = (d: number, m: number) => Math.max(TV.fov[0], Math.min(TV.fov[1], (2 * Math.atan(m / 2 / Math.max(1, d)) * 180) / Math.PI))

/**
 * O helicóptero não vira nem sobe de estalo: o rumo e a altura vão atrás dos da pista com esses
 * tempos (s). Antes iam juntos com o ponto da pista, que a fita guarda 30 vezes por segundo, e a
 * câmera dava saltos (dono, 16/12: "não parece que segue, parece que teleporta").
 */
export const HELI = { rumo: 0.6, alto: 0.4 }
export interface Heli { r: number; z: number }

/**
 * Do alto, atrás do carro, virada pela pista (e não pelo carro: não balança quando ele escorrega).
 * Com `h`, o rumo e a altura seguem suaves por `dt` s (h vazio ou dt 0 num corte: começa no alvo).
 */
export function cameraDoAlto(p: Pista, c: Alvo, h: Heli | null = null, dt = 0): Olhar {
  const n = p.n, i = (c.i - Math.round(6 / PASSO) + n) % n, j = (c.i + Math.round(10 / PASSO)) % n
  let r = Math.atan2(p.y[j] - p.y[i], p.x[j] - p.x[i]), z = c.z
  if (h) {
    if (!Number.isFinite(h.r)) { h.r = r; h.z = z }
    const kr = 1 - Math.exp(-dt / HELI.rumo), kz = 1 - Math.exp(-dt / HELI.alto)
    h.r += Math.atan2(Math.sin(r - h.r), Math.cos(r - h.r)) * kr
    h.z += (z - h.z) * kz
    r = h.r; z = h.z
  }
  return { de: [c.x - Math.cos(r) * 17, c.y - Math.sin(r) * 17, z + 13], para: [c.x + Math.cos(r) * 5, c.y + Math.sin(r) * 5, z], fov: 46 }
}

/** A câmera que o dedo ou o mouse leva em volta do carro. Ângulos em graus. */
export interface Orbita { volta: number; sobe: number; dist: number; fov: number; alto: number }
export const ORBITA: Readonly<Orbita> = { volta: 150, sobe: 9, dist: 7, fov: 45, alto: 0.6 }
export const LIMITES = { sobe: [1, 85], dist: [3, 40], fov: [15, 90], alto: [0.1, 2.5] } as const
const entre = (v: number, [a, b]: readonly [number, number]) => Math.max(a, Math.min(b, v))

export const ajustarOrbita = (o: Orbita, m: Partial<Orbita>): Orbita => {
  const n = { ...o, ...m }
  return { volta: ((n.volta % 360) + 360) % 360, sobe: entre(n.sobe, LIMITES.sobe), dist: entre(n.dist, LIMITES.dist), fov: entre(n.fov, LIMITES.fov), alto: entre(n.alto, LIMITES.alto) }
}

/** Em volta do carro, girando com ele: 0° é na frente, 90° à esquerda, 180° atrás. `chao` devolve a altura do terreno num ponto. */
export function cameraLivre(c: Alvo, o: Orbita, chao: (x: number, y: number) => number): Olhar {
  const a = c.psi + (o.volta * Math.PI) / 180, e = (o.sobe * Math.PI) / 180, h = Math.cos(e) * o.dist
  const x = c.x + Math.cos(a) * h, y = c.y + Math.sin(a) * h
  return { de: [x, y, Math.max(c.z + o.alto + Math.sin(e) * o.dist, chao(x, y) + 0.25)], para: [c.x, c.y, c.z + o.alto], fov: o.fov }
}
