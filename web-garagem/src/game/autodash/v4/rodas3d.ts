// AutoDash V4 — as rodas da receita (estudo 19, 24/12; saiu do modelo.ts): os 8 desenhos de aro,
// a cor do aro, o tamanho (só desenho: o pneu fica de perfil baixo) e a pinça do freio colorida.
// A roda continua uma malha instanciada para as quatro (cor por vértice, o disco que avermelha
// do freio3d.ts); a pinça não gira com a roda, então é uma segunda malha instanciada (1 chamada,
// só no carro do jogador), posta pelo pivô (esterça e tomba junto, não gira).
import { BoxGeometry, type BufferGeometry, CircleGeometry, CylinderGeometry, InstancedMesh, MeshLambertMaterial, RingGeometry } from "three"
import { peca } from "./feicao"
import { comDisco } from "./freio3d"
import { letrasNoPneu } from "./estetica3d"
import { AROS, CORES, CORES_PINCA, TAMANHOS_ARO } from "./visual"

/** A fração do raio do pneu que o aro ocupa, com o tamanho escolhido (até 0,9: sobra borracha). */
export const fracaoDoAro = (base: number, tamanho = 0) => Math.min(0.9, base + (TAMANHOS_ARO[tamanho]?.cresce ?? 0))

/** A pinça: um arco atrás e em cima do cubo, entre o disco e os raios (fração do raio do aro). */
export const PINCA = { de: 0.5, ate: 0.9, inicio: Math.PI * 0.84, abre: Math.PI * 0.32, lados: 3, grafite: 0x3a3d42 }

/**
 * A geometria de uma roda (o eixo em z). Só a face de fora (+z) tem o aro, os raios e as letras:
 * a de dentro, virada para o carro, nunca aparece, e as rodas da esquerda vão viradas meia volta
 * (modelo.ts posarRodas), com a mesma face para fora. Até 24/12 as duas faces eram iguais;
 * a de dentro custava até 90 triângulos por roda, que o estudo 19 precisou para as peças novas.
 * Os quatro desenhos de antes saem iguais vistos de fora.
 */
export function geometriaDaRoda(R: number, larguraPneu: number, fracAro: number, aro: number, corAro: number, letras: number | null): BufferGeometry {
  const ar = AROS[aro] ?? AROS[0]
  const pneu = new CylinderGeometry(R, R, larguraPneu, 18); pneu.rotateX(Math.PI / 2)
  // (só a face do aro e do raio que se vê: o resto são 5 mm de borda no pneu)
  const face = (g: BufferGeometry, dz: number) => g.translate(0, 0, (larguraPneu + dz) / 2)
  const aroCil = face(new CircleGeometry(R * fracAro, 14), 0.01)
  // o raio: só a face de fora da caixa (a +z, a quinta das seis)
  const raio = new BoxGeometry(R * 1.25, ar.largura || 0.02, larguraPneu + 0.02); raio.setIndex(Array.from(raio.index!.array).slice(24, 30))
  // os raios em pares (`duplo`) abrem 0,07 rad para cada lado do lugar do raio
  const angulos = Array.from({ length: ar.raios }, (_, k) => (k * Math.PI) / ar.raios).flatMap((a) => (ar.duplo ? [a - 0.07, a + 0.07] : [a]))
  const raios = angulos.map((a) => peca(raio, [0, 0, 0], { rz: a, cor: corAro }))
  const extras: BufferGeometry[] = []
  // a malha: o lábio polido do aro, por fora dos raios finos
  if (ar.anel) extras.push(peca(face(new RingGeometry(R * fracAro * 0.86, R * fracAro, 12), 0.024), [0, 0, 0], { cor: corAro }))
  // a roda de aço: os furos escuros em volta do cubo, por cima do disco
  if (ar.furos) for (let k = 0; k < ar.furos; k++) {
    const a = (k * 2 * Math.PI) / ar.furos, d = R * fracAro * 0.6
    extras.push(peca(face(new CircleGeometry(R * fracAro * 0.11, 6).translate(Math.cos(a) * d, Math.sin(a) * d, 0), 0.016), [0, 0, 0], { cor: CORES.pneu }))
  }
  const fundo = ar.disco ? corAro : aro === 0 ? corAro : CORES.pneu
  const marca = letras === null ? [] : letrasNoPneu(R, larguraPneu, letras, fracAro, 1)
  // o fundo do aro, que aparece entre os raios, faz o papel do disco de freio e avermelha com
  // o calor (freio3d.ts), na mesma malha: nem chamada nem triângulo a mais. O aro fechado
  // ("Disco", "Aço") não deixa ver
  return comDisco([peca(pneu, [0, 0, 0], { cor: CORES.pneu }), ...raios, ...marca, ...extras], ar.disco ? null : peca(aroCil, [0, 0, 0], { cor: fundo }), ar.disco ? peca(aroCil, [0, 0, 0], { cor: fundo }) : null)
}

/** A cor da pinça à mostra: a escolhida, a grafite do aro "Pinça à mostra", ou null (não aparece, como hoje). */
export function corDaPinca(aro: number, corPinca = 0): number | null {
  const c = CORES_PINCA[corPinca]?.cor ?? null
  if (c !== null) return c
  return AROS[aro]?.pinca ? PINCA.grafite : null
}

/**
 * As quatro pinças numa malha instanciada: um arco fino na face de fora da roda, 2,5 mm por fora do
 * disco e por dentro dos raios (os raios passam por cima dela quando a roda gira). Fica atrás do
 * cubo, na altura dele (simétrica em cima e embaixo: a da esquerda vai virada de ponta-cabeça).
 */
export function pincas(R: number, larguraPneu: number, fracAro: number, cor: number): InstancedMesh {
  const r = R * fracAro
  const g = new RingGeometry(r * PINCA.de, r * PINCA.ate, PINCA.lados, 1, PINCA.inicio, PINCA.abre).translate(0, 0, larguraPneu / 2 + 0.0075)
  const m = new InstancedMesh(g, new MeshLambertMaterial({ color: cor, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), 4)
  m.userData.pinca = true
  return m
}
