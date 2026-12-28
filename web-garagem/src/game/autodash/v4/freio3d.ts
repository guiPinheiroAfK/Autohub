// O disco de freio que avermelha (dono, 16/12: "ele não avermelha mesmo... pode fazer, fica
// legal"). Só desenho: a física não muda; o calor sai da freada que ela já calcula.
//
// A conta, por eixo (os dois discos do eixo iguais), em °C:
// - esquenta com a potência do freio: a desaceleração que sobra tirando o arrasto e o
//   rolamento, vezes a velocidade (W por kg do carro), na fração do eixo (`freioFrente`),
//   dividida pela massa do disco vezes o calor específico do ferro fundido (~500 J/kg·K);
// - esfria pelo ar, mais rápido andando (convecção forçada): ~60 s parado, ~12 s a 200 km/h.
// Conferência: de 300 a 80 km/h freando forte, o disco da frente de um carro de 1.200 kg (6 kg
// de disco) sobe ~400 °C: perto de 700 °C no fim de reta depois de umas voltas, como na corrida.
// Brilha a partir de ~480 °C (vermelho escuro), cereja a ~700 °C e laranja perto de 900 °C.
// Com o dano ligado o disco da frente é o da física (dano.ts `Dano.disco`, estudo 22: o que cede
// quente), e o desenho só segue ele; o de trás continua a conta daqui.

import { type BufferGeometry, Color, Float32BufferAttribute, InstancedBufferAttribute, type InstancedMesh, MeshPhongMaterial } from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import type { Carro } from "./carro"

export const DISCO = {
  /** kg do disco e J/(kg·K) do ferro fundido. */
  massa: 6, calor: 500,
  /** 1/s de esfriar: parado e a mais por m/s de vento. */
  esfria: 0.017, esfriaPorMs: 0.0011,
  /** °C do ar e onde o brilho começa e fica cheio. */
  ar: 25, brilha: 480, cheio: 920,
  /** m/s² de rolamento e motor que não passam pelo disco. */
  rola: 0.15,
}

/** Aquece e esfria os discos (frente, trás) pelo passo `dt` desta freada. */
export function aquecerDiscos(t: number[], c: Pick<Carro, "ax" | "vx" | "def">, dt: number) {
  const d = c.def, v = Math.abs(c.vx)
  const arrasto = (0.5 * 1.2 * d.cda * v * v) / d.massa
  const freia = Math.max(0, -Math.sign(c.vx || 1) * c.ax - arrasto - DISCO.rola)
  const watts = freia * v * d.massa // W no carro todo
  const k = DISCO.esfria + DISCO.esfriaPorMs * v
  for (let e = 0; e < 2; e++) {
    const fracao = (e === 0 ? d.freioFrente : 1 - d.freioFrente) / 2 // cada disco do eixo
    const entra = (watts * fracao) / (DISCO.massa * DISCO.calor)
    t[e] += (entra - k * (t[e] - DISCO.ar)) * dt
    if (t[e] < DISCO.ar) t[e] = DISCO.ar
  }
}

/** A luz do disco a `graus`: preto (não brilha) até `brilha`, vermelho escuro, cereja, laranja. */
export function brilhoDoDisco(graus: number, cor: Color): Color {
  const g = Math.min(1, Math.max(0, (graus - DISCO.brilha) / (DISCO.cheio - DISCO.brilha)))
  return cor.setRGB(Math.min(1, 1.3 * g), 0.4 * g * g, 0.06 * g * g * g)
}

/**
 * A geometria da roda com o disco: `fundo` (o fundo do aro, que se vê entre os raios) leva o
 * atributo `disco` 1 nas faces de lado, onde brilha; o resto (`pecas`, e `fechado`, o aro
 * "Disco" que esconde o freio) leva 0. O `brilho` por instância é a cor que cada roda emite.
 */
export function comDisco(pecas: BufferGeometry[], fundo: BufferGeometry | null, fechado: BufferGeometry | null): BufferGeometry {
  const marcar = (g: BufferGeometry, brilha: boolean) => {
    const N = g.getAttribute("normal"), d = new Float32Array(g.getAttribute("position").count)
    if (brilha && N) for (let k = 0; k < N.count; k++) d[k] = Math.abs(N.getZ(k)) > 0.9 ? 1 : 0
    g.setAttribute("disco", new Float32BufferAttribute(d, 1))
    // o reflexo de metal (rodas3d.ts ACABAMENTO_RODA): quem não marcou é borracha, sem reflexo
    if (!g.getAttribute("metal")) g.setAttribute("metal", new Float32BufferAttribute(new Float32Array(d.length), 1))
    return g
  }
  const todas = [...pecas.map((p) => marcar(p, false)), ...(fundo ? [marcar(fundo, true)] : []), ...(fechado ? [marcar(fechado, false)] : [])]
  const g = mergeGeometries(todas, false)!
  g.setAttribute("brilho", new InstancedBufferAttribute(new Float32Array(12), 3))
  return g
}

/**
 * O material das rodas: cor por vértice, nos vértices do disco o `brilho` da roda como luz própria
 * e, onde a roda é metal (atributo `metal`), o reflexo do sol (Phong; a borracha não reflete).
 */
export const REFLEXO_RODA = { brilho: 70, cor: 0x9a9a9a }

export function materialDaRoda(): MeshPhongMaterial {
  const m = new MeshPhongMaterial({ vertexColors: true, shininess: REFLEXO_RODA.brilho, specular: REFLEXO_RODA.cor })
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace("void main() {", "attribute float disco;\nattribute float metal;\nattribute vec3 brilho;\nvarying vec3 vBrilho;\nvarying float vMetal;\nvoid main() {\n  vBrilho = brilho * disco;\n  vMetal = metal;")
    s.fragmentShader = s.fragmentShader
      .replace("void main() {", "varying vec3 vBrilho;\nvarying float vMetal;\nvoid main() {")
      .replace("vec3 totalEmissiveRadiance = emissive;", "vec3 totalEmissiveRadiance = emissive + vBrilho;")
      .replace("material.specularColor = specular;", "material.specularColor = specular * vMetal;")
  }
  m.customProgramCacheKey = () => "roda-com-disco-metal"
  return m
}

const _c = new Color()

/** Passo do desenho: aquece os discos do carro `g` e acende cada um pela temperatura. */
export function esquentarFreios(g: { userData: Record<string, unknown> }, c: Pick<Carro, "ax" | "vx" | "def" | "dano">, dt: number) {
  const malha = g.userData.discos as InstancedMesh | undefined
  const brilho = malha?.geometry.getAttribute("brilho") as InstancedBufferAttribute | undefined
  if (!brilho) return
  const t = (g.userData.tempDiscos ??= [DISCO.ar, DISCO.ar]) as number[]
  if (dt > 0) aquecerDiscos(t, c, dt)
  // o disco da frente da física, quando há (o que cede quente: o que se vê é o que freia)
  if (c.dano?.disco !== undefined) t[0] = c.dano.disco
  for (let i = 0; i < 4; i++) { brilhoDoDisco(t[i < 2 ? 0 : 1], _c); brilho.setXYZ(i, _c.r, _c.g, _c.b) }
  brilho.needsUpdate = true
}
