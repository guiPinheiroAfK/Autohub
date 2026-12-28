// AutoDash V4 — as rodas da receita (estudo 19, 24/12; saiu do modelo.ts): os 8 desenhos de aro,
// a cor do aro, o tamanho (só desenho: o pneu fica de perfil baixo) e a pinça do freio colorida.
// A roda continua uma malha instanciada para as quatro (cor por vértice, o disco que avermelha
// do freio3d.ts); a pinça não gira com a roda, então é uma segunda malha instanciada (1 chamada,
// só no carro do jogador), posta pelo pivô (esterça e tomba junto, não gira).
import { BoxGeometry, type BufferGeometry, CircleGeometry, Color, CylinderGeometry, Float32BufferAttribute, InstancedMesh, MeshLambertMaterial, RingGeometry } from "three"
import { peca } from "./feicao"
import { comDisco } from "./freio3d"
import { letrasNoPneu } from "./estetica3d"
import { AROS, CORES, CORES_PINCA, TAMANHOS_ARO } from "./visual"

/** A fração do raio do pneu que o aro ocupa, com o tamanho escolhido (até 0,9: sobra borracha). */
export const fracaoDoAro = (base: number, tamanho = 0) => Math.min(0.9, base + (TAMANHOS_ARO[tamanho]?.cresce ?? 0))

/** A pinça: um arco atrás e em cima do cubo, entre o disco e os raios (fração do raio do aro). */
export const PINCA = { de: 0.5, ate: 0.9, inicio: Math.PI * 0.84, abre: Math.PI * 0.32, lados: 3, grafite: 0x3a3d42 }

/**
 * As camadas da face de fora da roda, em m por fora da face do pneu (+z): o disco de freio (o
 * fundo que se vê entre os raios), a pinça, os raios e o lábio do aro. Dono, 26/12: "o dourado
 * só aparece num pedaço, o preto tá sobrepondo as rodas". Não era profundidade: o fundo entre os
 * raios era da cor do pneu, os raios não chegavam na borda (iam até 0,62 R num aro de até 0,9 R)
 * e não havia lábio, então a roda lia como um disco preto com uma estrela fina; no TAIFU da
 * abertura o aro é preto, e o que se via dourado era só a pinça amarela. Agora o fundo é cinza
 * de disco, os raios vão do cubo ao lábio, o lábio fecha a borda na cor do aro e o pneu é um
 * anel (a banda e o flanco), sem tampa por cima do aro.
 */
export const CAMADAS_RODA = { disco: 0.006, pinca: 0.009, raio: 0.012, labio: 0.014 }

/** Cores da roda: o disco de freio entre os raios e o lábio usinado de um aro escuro. */
export const CORES_RODA = { disco: 0x44474d, labioUsinado: 0x7a7f87 }

/** O lábio do aro: a fração de dentro do raio do aro (a malha tem o lábio polido mais largo). */
export const LABIO = { comum: 0.88, malha: 0.82 }

/**
 * A roda um pouco mais de verdade sem um triângulo a mais (dono, 28/12: "só deixar levemente mais
 * real"; o BRASA com tudo ligado já fica a 33 triângulos dos 5 mil): o aro e os raios brilham como
 * metal (`metal`: a força do reflexo, materialDaRoda em freio3d.ts), o disco de freio um pouco; o
 * pneu ganha sombra pintada nos vértices: a banda clareia para o lado de fora (o ombro pegando
 * luz) e o flanco escurece junto do aro (a borracha some para dentro). Fatores sobre a cor.
 */
export const ACABAMENTO_RODA = { metal: { aro: 1, disco: 0.35 }, banda: { dentro: 0.75, fora: 1.25 }, flanco: { aro: 0.6, borda: 1.15 } }

/** O quanto a peça brilha como metal (o atributo `metal`, por vértice). */
function metal<T extends BufferGeometry>(g: T, k: number): T {
  g.setAttribute("metal", new Float32BufferAttribute(new Float32Array(g.getAttribute("position").count).fill(k), 1))
  return g
}

/** Escurece/clareia a cor dos vértices de `g` pelo fator que `f` dá a cada posição. */
function sombrear(g: BufferGeometry, f: (x: number, y: number, z: number) => number) {
  const p = g.getAttribute("position"), c = g.getAttribute("color")
  for (let k = 0; k < p.count; k++) { const m = f(p.getX(k), p.getY(k), p.getZ(k)); c.setXYZ(k, Math.min(1, c.getX(k) * m), Math.min(1, c.getY(k) * m), Math.min(1, c.getZ(k) * m)) }
  return g
}

/** Lados do pneu e do aro (a banda e o flanco têm os mesmos lados: as bordas casam). */
const LADOS_PNEU = 18, LADOS_ARO = 12

/** Aro muito escuro (preto, grafite): o lábio sai usinado, senão some contra o pneu. */
function corDoLabio(corAro: number): number {
  const c = new Color(corAro)
  if (c.r * 0.3 + c.g * 0.59 + c.b * 0.11 > 0.06) return corAro // (linear: ~0,27 em sRGB)
  return c.lerp(new Color(CORES_RODA.labioUsinado), 0.6).getHex()
}

/**
 * A geometria de uma roda (o eixo em z). Só a face de fora (+z) tem o aro, os raios e as letras:
 * a de dentro, virada para o carro, nunca aparece, e as rodas da esquerda vão viradas meia volta
 * (modelo.ts posarRodas), com a mesma face para fora. O pneu é a banda (cilindro aberto) e o
 * flanco de fora (um anel do aro à borda): nada dele passa na frente do aro.
 */
export function geometriaDaRoda(R: number, larguraPneu: number, fracAro: number, aro: number, corAro: number, letras: number | null): BufferGeometry {
  const ar = AROS[aro] ?? AROS[0], rA = R * fracAro, w2 = larguraPneu / 2
  const banda = new CylinderGeometry(R, R, larguraPneu, LADOS_PNEU, 1, true); banda.rotateX(Math.PI / 2)
  const flanco = new RingGeometry(rA, R, LADOS_PNEU, 1).translate(0, 0, w2)
  const naFace = (g: BufferGeometry, dz: number) => g.translate(0, 0, w2 + dz)
  const fundo = naFace(new CircleGeometry(rA, LADOS_ARO), CAMADAS_RODA.disco)
  // o raio: só a face de fora da caixa (a +z, a quinta das seis), do cubo até entrar no lábio.
  // Um braço por raio (até 26/12 era uma barra de lado a lado: o "5 raios" mostrava 10)
  const labioDe = ar.anel ? LABIO.malha : LABIO.comum, braco = rA * (labioDe + 0.04)
  const raio = new BoxGeometry(braco, ar.largura || 0.02, 0.002).translate(braco / 2, 0, w2 + CAMADAS_RODA.raio - 0.001)
  raio.setIndex(Array.from(raio.index!.array).slice(24, 30))
  // os raios em pares (`duplo`) abrem 0,07 rad para cada lado do lugar do raio
  const angulos = Array.from({ length: ar.raios }, (_, k) => (k * 2 * Math.PI) / ar.raios).flatMap((a) => (ar.duplo ? [a - 0.07, a + 0.07] : [a]))
  const raios = angulos.map((a) => metal(peca(raio, [0, 0, 0], { rz: a, cor: corAro }), ACABAMENTO_RODA.metal.aro))
  const extras: BufferGeometry[] = []
  // o cubo, onde os braços se encontram (por cima deles)
  if (ar.raios) extras.push(metal(peca(naFace(new CircleGeometry(rA * 0.2, 6), CAMADAS_RODA.labio), [0, 0, 0], { cor: corAro }), ACABAMENTO_RODA.metal.aro))
  // o lábio do aro, por fora dos raios: a borda que faz a roda ler como roda (o aro fechado já tem a borda)
  if (!ar.disco) extras.push(metal(peca(naFace(new RingGeometry(rA * labioDe, rA, LADOS_ARO, 1), CAMADAS_RODA.labio), [0, 0, 0], { cor: corDoLabio(corAro) }), ACABAMENTO_RODA.metal.aro))
  // a roda de aço: os furos escuros em volta do cubo, por cima do disco
  if (ar.furos) for (let k = 0; k < ar.furos; k++) {
    const a = (k * 2 * Math.PI) / ar.furos, d = rA * 0.6
    extras.push(peca(naFace(new CircleGeometry(rA * 0.11, 6).translate(Math.cos(a) * d, Math.sin(a) * d, 0), CAMADAS_RODA.raio), [0, 0, 0], { cor: CORES.pneu }))
  }
  const marca = letras === null ? [] : letrasNoPneu(R, larguraPneu, letras, fracAro, 1)
  // o fundo do aro, que aparece entre os raios, é o disco de freio e avermelha com o calor
  // (freio3d.ts), na mesma malha. O aro fechado ("Disco", "Aço") não deixa ver: o fundo leva a cor dele
  const A = ACABAMENTO_RODA
  const pneu = [
    sombrear(peca(banda, [0, 0, 0], { cor: CORES.pneu }), (_x, _y, z) => (z > 0 ? A.banda.fora : A.banda.dentro)),
    sombrear(peca(flanco, [0, 0, 0], { cor: CORES.pneu }), (x, y) => (Math.hypot(x, y) < (rA + R) / 2 ? A.flanco.aro : A.flanco.borda)),
  ]
  return comDisco([...pneu, ...raios, ...marca, ...extras], ar.disco ? null : metal(peca(fundo, [0, 0, 0], { cor: CORES_RODA.disco }), A.metal.disco), ar.disco ? metal(peca(fundo, [0, 0, 0], { cor: corAro }), A.metal.aro) : null)
}

/** A cor da pinça à mostra: a escolhida, a grafite do aro "Pinça à mostra", ou null (não aparece, como hoje). */
export function corDaPinca(aro: number, corPinca = 0): number | null {
  const c = CORES_PINCA[corPinca]?.cor ?? null
  if (c !== null) return c
  return AROS[aro]?.pinca ? PINCA.grafite : null
}

/**
 * As quatro pinças numa malha instanciada: um arco fino na face de fora da roda, por fora do
 * disco e por dentro dos raios (CAMADAS_RODA) (os raios passam por cima dela quando a roda gira). Fica atrás do
 * cubo, na altura dele (simétrica em cima e embaixo: a da esquerda vai virada de ponta-cabeça).
 */
export function pincas(R: number, larguraPneu: number, fracAro: number, cor: number): InstancedMesh {
  const r = R * fracAro
  const g = new RingGeometry(r * PINCA.de, r * PINCA.ate, PINCA.lados, 1, PINCA.inicio, PINCA.abre).translate(0, 0, larguraPneu / 2 + CAMADAS_RODA.pinca)
  const m = new InstancedMesh(g, new MeshLambertMaterial({ color: cor, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), 4)
  m.userData.pinca = true
  return m
}
