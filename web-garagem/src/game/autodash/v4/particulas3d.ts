// AutoDash V4 — as partículas do carro no desenho 3D (saiu do render3d.ts, 22/12): as marcas de
// pneu no asfalto, a fumaça (dos pneus, do motor batido e o vapor do escape) e as faíscas (do
// muro, do assoalho e as pedrinhas da brita). Só desenho: nada disto mexe na física.
import { BufferAttribute, BufferGeometry, CanvasTexture, Color, DynamicDrawUsage, type Group, Mesh, MeshBasicMaterial, Points, PointsMaterial, type Scene, SRGBColorSpace, Vector3 } from "three"
import { type Carro, G, escorrega, velocidade } from "./carro"
import { type Dano, ativo, destruido } from "./dano"
import { EFEITOS, aquecerEscape, marcasDoPneu, vaporDoEscape } from "./efeitos-carro"
import type { Pista } from "./pista"
import type { Ambiente } from "./ambiente"
import type { Clima } from "./clima"
import { NIVEIS, type NivelGrafico } from "./graficos"

/** O que mais a cena conta às partículas (pacote C usa): o chão da pista, o tempo, o nível e a altura do terreno. */
export interface ExtraDasParticulas { chao?: Ambiente["chao"]; tempo?: Clima["tempo"]; nivel?: NivelGrafico; altura?: (x: number, y: number) => number }

const MARCAS = 2400 // quadriláteros de marca de pneu (anel) sem nível informado; com ele, NIVEIS[nivel].marcas

/** Quantas partículas, quanto vivem (s) e o tamanho (m) de cada lote. */
const EMOCAO = {
  fumaca: 900, fumacaVida: 1.6, fumacaTam: 2.4,
  // muro: faíscas no canto que encosta
  faiscas: 160, faiscaVida: 0.35, faiscaTam: 0.3, faiscaPorS: 260,
  // pedrinhas da brita (no mesmo lote das faíscas: nenhuma chamada a mais): vivem mais e quicam
  pedraVida: 0.9,
}

/**
 * O que as rodas de trás levantam do piso (dono, 28/12: polimento dos efeitos): pedaços de neve,
 * torrões de terra e gotas d'água, no mesmo lote das faíscas (nenhuma chamada a mais). `porS`:
 * por roda por segundo, cheio a partir de `vCheio` m/s; no Baixo sai a metade.
 */
export const PISO3D = {
  neve: { porS: 60, vCheio: 30, vida: 0.8, tam: [0.35, 0.6] },
  terra: { porS: 50, vCheio: 25, vida: 0.9, tam: [0.25, 0.45], poeiraPorS: 16 },
  agua: { porS: 40, vMin: 12, vFaixa: 30, vida: 0.4, tam: [0.15, 0.25] },
} as const

/** Os tipos do lote das faíscas. */
export const FAISCA = { muro: 0, pedra: 1, assoalho: 2, neve: 3, terra: 4, agua: 5 } as const
type TipoDeFaisca = (typeof FAISCA)[keyof typeof FAISCA]

type Rgb = readonly [number, number, number]
/** Uma cor pensada na tela (sRGB) no espaço linear que a cor por vértice pede. */
const linear = (r: number, g: number, b: number): Rgb => { const c = new Color().setRGB(r, g, b, SRGBColorSpace); return [c.r, c.g, c.b] }

/** O chão mole fora do asfalto: a cor do torrão e a da poeira (a do Sertão é vermelha). */
const SOLO: Partial<Record<Ambiente["chao"], { torrao: Rgb; poeira: Rgb }>> = {
  grama: { torrao: linear(0.3, 0.4, 0.2), poeira: [0.55, 0.46, 0.32] },
  restinga: { torrao: linear(0.3, 0.4, 0.2), poeira: [0.62, 0.56, 0.4] },
  terra: { torrao: linear(0.42, 0.27, 0.17), poeira: [0.72, 0.5, 0.36] },
  areia: { torrao: linear(0.85, 0.76, 0.58), poeira: [0.85, 0.76, 0.58] },
}

/** A marca de pneu em cada piso: o fundo do sulco, a beira (o que o pneu empurrou), a opacidade e a meia largura (m). */
interface Sulco { fundo: Rgb; beira: Rgb; alfa: number; meia: number }
const SULCO = {
  // o pneu espreme a água e o rastro fica mais escuro e fosco que o asfalto brilhando em volta (dono,
  // 28/12: "o carro deixa linhas brancas por onde passa, mesmo estando em cima do asfalto": era um
  // risco cinza claro, que de noite e na chuva parecia tinta)
  molhado: { fundo: linear(0.03, 0.03, 0.035), beira: linear(0.05, 0.05, 0.055), alfa: 0.35, meia: 0.12 },
  // na neve, em cima do asfalto: a lama da neve que o pneu amassa, cinza escura (a branca é só fora)
  lama: { fundo: linear(0.16, 0.17, 0.19), beira: linear(0.3, 0.32, 0.35), alfa: 0.45, meia: 0.13 },
  neve: { fundo: linear(0.6, 0.65, 0.72), beira: linear(0.98, 0.99, 1), alfa: 0.7, meia: 0.15 },
  terra: { fundo: linear(0.24, 0.17, 0.11), beira: linear(0.45, 0.36, 0.25), alfa: 0.65, meia: 0.13 },
  areia: { fundo: linear(0.55, 0.45, 0.3), beira: linear(0.86, 0.77, 0.59), alfa: 0.65, meia: 0.13 },
} satisfies Record<string, Sulco>

/**
 * O pneu sujo (dono, 28/12: "os pneus fiquem sujos dependendo de onde o carro passar, aí sim fazer
 * marcas no asfalto"): fora da pista, no chão mole, na brita ou na neve, cada roda pega a cor do
 * chão; de volta ao asfalto ela larga essa cor num rastro que vai apagando, metade a cada `meiaVida`
 * m rodados, até sumir abaixo de `some`. `alfa`: a opacidade do rastro com o pneu cheio de sujeira.
 * Cores (sRGB): a terra da grama, a do barro, a da areia, o pó da brita e a neve.
 */
export const PNEU_SUJO = {
  meiaVida: 40, some: 0.06, alfa: 0.5, meia: 0.11, passo: 1.2,
  cor: {
    grama: [0.28, 0.3, 0.16], restinga: [0.42, 0.38, 0.24], terra: [0.4, 0.26, 0.16], areia: [0.78, 0.68, 0.5],
    brita: [0.62, 0.58, 0.52], neve: [0.85, 0.88, 0.92],
  } as Record<string, readonly [number, number, number]>,
}

/**
 * O shader da marca: a beira mais clara e o fundo escuro dão a impressão de sulco, e os gomos do
 * pneu a cada 1/3 m. Os nomes `marcaUv` (m ao longo, 0..1 de lado a lado) e `marcaBorda` são nossos.
 */
function sulcoNoShader(sh: { vertexShader: string; fragmentShader: string }) {
  const decl = "varying vec2 vMarcaUv;\nvarying vec3 vMarcaBorda;\n"
  sh.vertexShader = "attribute vec2 marcaUv;\nattribute vec3 marcaBorda;\n" + decl + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n\tvMarcaUv = marcaUv; vMarcaBorda = marcaBorda;")
  sh.fragmentShader = decl + sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
  float borda = smoothstep(0.0, 0.22, vMarcaUv.y) * (1.0 - smoothstep(0.78, 1.0, vMarcaUv.y));
  diffuseColor.rgb = mix(vMarcaBorda, diffuseColor.rgb, borda) * (0.9 + 0.1 * step(0.5, fract(vMarcaUv.x * 3.0)));`)
}

/**
 * Fumaça do burnout (dono, 23/12: "só tem que subir o nível da fumaça"): a roda de trás girando
 * `gira` m/s além do chão, devagar (até `ate` m/s), solta até `porS` partículas por segundo de
 * cada carro. Cada uma vive `vida` s e cresce até `cresce` vezes o tamanho da fumaça de sempre:
 * a nuvem branca e grossa que fica no ar atrás do carro.
 */
const BURNOUT_FUMACA = { gira: 3, ate: 8, porS: 110, vida: 3.4, cresce: 2.4, alfa: 1.3 }

/**
 * A fumaça do drift no filme da abertura (dono, 26/12: "falta drift, falta fumaça e falta volume";
 * só lá, o jogo segue com a de cima): mais partículas no lote (uma chamada de desenho só, como
 * sempre), `porS` por carro escorregando (os quatro soltam, não só o herói), cada uma vivendo `vida`
 * s e crescendo `cresce` vezes como a do burnout: a nuvem grossa que fica na curva depois do trem.
 * Orçamento: 4 carros × `porS` × `vida` ≈ 2200 vivas no pico, dentro de `particulas`; no aparelho
 * leve, `leve` (menos e menores).
 * Dono, depois de ver o filme gravado: "tem umas horas que a fumaça meio que se mistura no carro junto
 * com a luz [...] às vezes soa estranho". A fumaça não tem luz própria (é um ponto sem sombra), então
 * branca, de noite, ela brilhava como neon, e os halos dos faróis (farois3d.ts, aditivos) somavam por
 * cima: uma bola de luz engolia o carro. No filme ela é cinza (`tom`, vezes a cor de sempre), mais
 * rala no miolo (`alfa`), e é desenhada depois das luzes (`ordem`): na frente de um farol ela o
 * apaga um pouco, em vez de o halo atravessar a nuvem (antes do para-brisa, que é a ordem 2 e copia
 * a tela: de dentro do carro a nuvem aparece pelo vidro).
 */
// Mais rala desde 31/12 (dono: "pode deixar rala"): a fumaça do filme custava ~0,9 ms de placa por
// quadro na abertura (uma nuvem de pontos transparentes por cima de metade da tela). ~40% menos
// partículas e cada uma um pouco mais fina; o tamanho e o tempo de vida seguem.
export const FUMACA_DO_FILME = {
  particulas: 1600, porS: 105, vida: 3.2, cresce: 1.8, alfa: 0.62, tom: 0.6, ordem: 1.5,
  leve: { particulas: 900, porS: 60, vida: 2.6, cresce: 1.4, alfa: 0.62, tom: 0.6, ordem: 1.5 },
}
export type FumacaDoFilme = Omit<typeof FUMACA_DO_FILME, "leve">

/** Os tons de sempre (sem lista nova por partícula): a fumaça do pneu, a do burnout e a poeira da brita. */
const BRANCA = [0.85, 0.85, 0.85] as const, BRANCA_BURNOUT = [0.93, 0.93, 0.95] as const, POEIRA = [0.8, 0.7, 0.54] as const, FULIGEM = [0.24, 0.23, 0.23] as const

/** Toda fumaça nasce assim: apagada, aparecendo em `s` segundos, e com `tam` vezes o tamanho de sempre. */
export const FUMACA_NASCE = { s: 0.15, tam: 0.45 }

export class Particulas {
  private marcas: BufferGeometry
  private marcaIdx = 0
  private fumaca!: Points
  private fumacaVida!: Float32Array
  private fumacaTom!: Float32Array // cinza da fumaça ou bege da poeira de brita
  private brita = 0
  private fumacaVel!: Float32Array
  private fumacaIdx = 0
  private fumacaSobra = 0
  private faiscas!: Points
  private faiscaVida!: Float32Array
  private faiscaVel!: Float32Array
  private faiscaIdx = 0
  private faiscaSobra = 0
  /** O tipo de cada ponto (`FAISCA`): a cor, o tamanho e o quique mudam. */
  private faiscaTipo!: Uint8Array
  /** A cor do torrão (o único tipo cuja cor depende do chão). */
  private faiscaCor!: Float32Array
  /** Quantos pontos cabem no lote das faíscas e quantos quadriláteros no anel das marcas (pelo nível). */
  private readonly nFaiscas: number
  private readonly nMarcas: number
  /** A sobra de cada jorro do piso e da poeira do chão. */
  private neveSobra = 0; private terraSobra = 0; private aguaSobra = 0; private poeiraSobra = 0
  private readonly sulcoSeco: Sulco
  private assoalho = 0; private assoalhoSobra = 0 // a prancha raspando no chão (efeitos-carro.ts)
  private pedras = 0; private pedraSobra = 0
  /** Fração da fumaça de cada partícula (o vapor do escape é quase transparente). */
  private fumacaAlfa!: Float32Array
  /** Quanto cada partícula vive no total (s) e quanto ela cresce até sumir (0: o tamanho de sempre). */
  private fumacaMax!: Float32Array
  private fumacaCresce!: Float32Array
  /** Quantas partículas de fumaça cabem no lote (EMOCAO.fumaca; no filme, FUMACA_DO_FILME). */
  private readonly nFumaca: number
  /** A fumaça do filme (null: a do jogo). */
  private readonly filme: FumacaDoFilme | null
  /** Partícula que sobrou de cada carro escorregando no filme (a fração de um quadro para o outro). */
  private derrapando = new WeakMap<Carro, number>()
  private calor = 0; private vaporSobra = 0; private gas = 0 // o escape quente (efeitos-carro.ts)
  private escapeMundo = new Vector3()
  private batidaNova = 0 // 0..1 da batida ainda não transformada em faísca
  private contatoMuro: { x: number; y: number } | null = null
  private ultimaRoda = Array.from({ length: 4 }, () => ({ tem: false, x: 0, y: 0, z: 0, nx: 0, ny: 0, u: 0 }))
  /** A sujeira de cada roda (PNEU_SUJO): quanto (0..1) e de que chão; e o rastro dela, uma emenda à parte. */
  private sujeira = Array.from({ length: 4 }, () => ({ q: 0, sulco: null as Sulco | null }))
  private rastro = Array.from({ length: 4 }, () => ({ tem: false, x: 0, y: 0, z: 0, u: 0 }))
  /** O chão sob o carro neste quadro (Cena3D.sentir). */
  private grama = 0
  /** O raspar no muro neste quadro (0..1). */
  private raspa = 0
  private ar = { x: 0, y: 0 }

  private pista: Pista
  private spray: readonly [number, number, number] | null

  /** O que a cena contou (o chão, o tempo, o nível, a altura do terreno). */
  readonly extra: ExtraDasParticulas

  constructor(s: Scene, pista: Pista, spray: readonly [number, number, number] | null, corMarca: number, filme: FumacaDoFilme | null = null, extra: ExtraDasParticulas = {}) {
    this.pista = pista; this.spray = spray
    this.extra = extra
    this.filme = filme
    const lotes = extra.nivel ? NIVEIS[extra.nivel] : null
    const n = this.nFumaca = filme ? filme.particulas : lotes?.fumaca ?? EMOCAO.fumaca
    const nf = this.nFaiscas = lotes?.faiscas ?? EMOCAO.faiscas
    const nm = this.nMarcas = lotes?.marcas ?? MARCAS
    this.fumacaVida = new Float32Array(n); this.fumacaTom = new Float32Array(n * 3); this.fumacaVel = new Float32Array(n * 3)
    this.fumacaAlfa = new Float32Array(n).fill(1); this.fumacaMax = new Float32Array(n).fill(EMOCAO.fumacaVida); this.fumacaCresce = new Float32Array(n)
    this.faiscaVida = new Float32Array(nf); this.faiscaVel = new Float32Array(nf * 3); this.faiscaTipo = new Uint8Array(nf); this.faiscaCor = new Float32Array(nf * 3)
    const marca = new Color(corMarca), fundo: Rgb = [marca.r, marca.g, marca.b]
    this.sulcoSeco = { fundo, beira: [fundo[0] * 1.1, fundo[1] * 1.1, fundo[2] * 1.1], alfa: 0.55, meia: 0.12 }
    // marcas de pneu (anel de quadriláteros, preenchido conforme o carro escorrega)
    this.marcas = new BufferGeometry()
    for (const [nome, tam] of [["position", 3], ["color", 4], ["marcaUv", 2], ["marcaBorda", 3]] as const)
      this.marcas.setAttribute(nome, new BufferAttribute(new Float32Array(nm * 4 * tam), tam).setUsage(DynamicDrawUsage))
    const idx: number[] = []
    // a face virada para cima (na ordem de antes ela ficava para baixo e o Three descartava: a marca
    // nunca aparecia de cima)
    for (let q = 0; q < nm; q++) idx.push(q * 4, q * 4 + 1, q * 4 + 2, q * 4 + 1, q * 4 + 3, q * 4 + 2)
    this.marcas.setIndex(idx)
    const mat = new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
    mat.onBeforeCompile = sulcoNoShader
    mat.customProgramCacheKey = () => "marca-com-sulco"
    const mm = new Mesh(this.marcas, mat)
    mm.frustumCulled = false
    mm.renderOrder = -1 // no chão, antes da sombra dos carros
    s.add(mm)
    this.montarFumaca(s)
    if (filme) this.fumaca.renderOrder = filme.ordem
    this.montarFaiscas(s)
  }

  /** O que o jogo conta do chão e da batida neste quadro (Cena3D.sentir); `batida` já é a força (0..1). */
  sentir(grama: number, brita: number, extra: { assoalho: number; pedras: number; gas: number } | undefined, ar: { x: number; y: number }, raspa: number, muro: { x: number; y: number } | null, batida: number) {
    this.grama = grama; this.brita = brita; this.ar = ar; this.raspa = raspa
    this.assoalho = extra?.assoalho ?? 0; this.pedras = extra?.pedras ?? 0; this.gas = extra?.gas ?? 0
    this.contatoMuro = muro
    if (muro) this.batidaNova = Math.max(this.batidaNova, batida)
  }

  /** O carro saltou (corte de câmera, replay): as marcas não emendam com as de antes. */
  soltarRodas() { for (const r of this.ultimaRoda) r.tem = false; for (const r of this.rastro) r.tem = false }

  /** A sujeira que a roda `k` tem agora (0..1): para o pneu do desenho e os testes. */
  sujeiraDaRoda(k: number) { return this.sujeira[k].q < PNEU_SUJO.some ? 0 : this.sujeira[k].q }
  /** A cor (linear) da sujeira da roda `k`, ou null limpa. */
  corDaSujeira(k: number): Rgb | null { return this.sujeira[k].sulco?.fundo ?? null }

  limparMarcas() {
    const pos = this.marcas.getAttribute("position") as BufferAttribute
    ;(pos.array as Float32Array).fill(0)
    pos.clearUpdateRanges(); pos.needsUpdate = true // o anel inteiro, não só o último pedaço
    this.soltarRodas()
  }

  /**
   * Marcas de pneu (efeitos-carro.ts marcasDoPneu): a frente risca quando trava no freio, a
   * traseira quando patina ou escorrega; na neve e no chão mole fora da pista as quatro deixam
   * sulco enquanto o carro anda (mais fraco). Ficam até o anel dar a volta.
   */
  marcar(c: Carro, i: number) {
    const p = this.pista, chao = this.extra.chao
    const neve = this.extra.tempo === "neve"
    const molhado = this.extra.tempo === "chuva" || (p.tempo?.molhada ?? 0) > 0.35
    const risca = marcasDoPneu(c), anda = velocidade(c) > 1.5
    const cp = Math.cos(c.psi), sp = Math.sin(c.psi)
    const rx = Math.cos(p.rumo[i]), ry = Math.sin(p.rumo[i])
    const W = c.def.largura / 2 - 0.15
    for (let k = 0; k < 4; k++) {
      const lado = k % 2 ? W : -W, frente = k >= 2, eixo = frente ? c.def.a : -c.def.b
      const x = c.x + cp * eixo - sp * lado, y = c.y + sp * eixo + cp * lado
      const ant = this.ultimaRoda[k]
      // a que distância do meio da pista a roda está (além da zebra é o chão em volta)
      const lat = Math.abs((y - p.y[i]) * rx - (x - p.x[i]) * ry), fora = lat > p.meia + 1
      const mole = fora && !!chao && !!SOLO[chao]
      this.sujar(k, x, y, fora, mole, neve, anda, i)
      const forte = frente ? risca.frente : risca.tras
      if (!(forte || (anda && (neve || mole)))) { ant.tem = false; continue }
      const d2 = ant.tem ? (x - ant.x) ** 2 + (y - ant.y) ** 2 : 0
      if (ant.tem && d2 < (forte ? 0.5 : 1.4)) continue
      const sulco: Sulco = neve ? (fora ? SULCO.neve : SULCO.lama) : mole ? (chao === "areia" ? SULCO.areia : SULCO.terra) : molhado ? SULCO.molhado : this.sulcoSeco
      // além do muro o terreno já não é a faixa da altura da pista
      const z = (lat > p.muro + 0.3 && this.extra.altura ? this.extra.altura(x, y) : p.z[i]) + 0.02
      const dx = x - ant.x, dy = y - ant.y, l = Math.hypot(dx, dy) || 1
      const nx = -dy / l * sulco.meia, ny = dx / l * sulco.meia
      const emenda = ant.tem && d2 < 16
      if (emenda) this.quadrilatero(ant, x, y, z, nx, ny, l, sulco, forte ? 1 : 0.5)
      ant.u = emenda ? ant.u + l : 0
      ant.tem = true; ant.x = x; ant.y = y; ant.z = z
    }
  }

  /**
   * A sujeira da roda `k` neste quadro: fora da pista, no chão mole, na brita ou na neve, ela enche;
   * no asfalto ela larga a cor no chão (o rastro) e vai acabando com a distância.
   */
  private sujar(k: number, x: number, y: number, fora: boolean, mole: boolean, neve: boolean, anda: boolean, i: number) {
    const S = PNEU_SUJO, su = this.sujeira[k], r = this.rastro[k], chao = this.extra.chao
    const onde = neve && fora ? "neve" : this.brita > 0.2 ? "brita" : mole && chao ? chao : null
    if (onde) {
      const c = S.cor[onde]
      if (c && anda) {
        const cor = linear(c[0], c[1], c[2])
        su.sulco = { fundo: cor, beira: [Math.min(1, cor[0] * 1.25), Math.min(1, cor[1] * 1.25), Math.min(1, cor[2] * 1.25)], alfa: S.alfa, meia: S.meia }
        su.q = 1
      }
      r.u = 0
      r.tem = false // no chão mole a marca é o sulco; o rastro começa quando volta ao asfalto
      return
    }
    if (su.q < S.some || !su.sulco || !anda) { r.tem = false; return }
    const d2 = r.tem ? (x - r.x) ** 2 + (y - r.y) ** 2 : 0
    if (r.tem && d2 < S.passo * S.passo) return
    const z = this.pista.z[i] + 0.021, l = Math.sqrt(d2) || 1
    if (r.tem && d2 < 16) {
      const nx = -(y - r.y) / l * S.meia, ny = (x - r.x) / l * S.meia
      this.quadrilatero(r, x, y, z, nx, ny, l, su.sulco, su.q)
      su.q *= Math.pow(0.5, l / S.meiaVida)
      r.u += l
    } else r.u = 0
    r.tem = true; r.x = x; r.y = y; r.z = z
  }

  /** Um quadrilátero do anel, da última posição da roda `ant` até (x, y, z). */
  private quadrilatero(ant: { x: number; y: number; z: number; u: number }, x: number, y: number, z: number, nx: number, ny: number, l: number, s: Sulco, forca: number) {
    const G0 = this.marcas, pos = G0.getAttribute("position") as BufferAttribute, cor = G0.getAttribute("color") as BufferAttribute
    const uv = G0.getAttribute("marcaUv") as BufferAttribute, borda = G0.getAttribute("marcaBorda") as BufferAttribute
    const q = this.marcaIdx++ % this.nMarcas
    pos.setXYZ(q * 4, ant.x + nx, ant.z, -(ant.y + ny)); pos.setXYZ(q * 4 + 1, ant.x - nx, ant.z, -(ant.y - ny))
    pos.setXYZ(q * 4 + 2, x + nx, z, -(y + ny)); pos.setXYZ(q * 4 + 3, x - nx, z, -(y - ny))
    for (let v = 0; v < 4; v++) {
      cor.setXYZW(q * 4 + v, s.fundo[0], s.fundo[1], s.fundo[2], s.alfa * forca)
      borda.setXYZ(q * 4 + v, s.beira[0], s.beira[1], s.beira[2])
      uv.setXY(q * 4 + v, v < 2 ? ant.u : ant.u + l, v % 2)
    }
    // só o pedaço novo vai para a placa (o anel tem até 4000 quadriláteros)
    for (const a of [pos, cor, uv, borda]) { a.addUpdateRange(q * 4 * a.itemSize, 4 * a.itemSize); a.needsUpdate = true }
  }

  private montarFumaca(s: Scene) {
    const g = new BufferGeometry(), n = this.nFumaca
    g.setAttribute("position", new BufferAttribute(new Float32Array(n * 3), 3).setUsage(DynamicDrawUsage))
    g.setAttribute("color", new BufferAttribute(new Float32Array(n * 4), 4).setUsage(DynamicDrawUsage))
    // `tam`: a fumaça do burnout cresce no ar (a de sempre fica em 1)
    g.setAttribute("tam", new BufferAttribute(new Float32Array(n).fill(1), 1).setUsage(DynamicDrawUsage))
    const cv = document.createElement("canvas"); cv.width = cv.height = 64
    const x = cv.getContext("2d")!, gr = x.createRadialGradient(32, 32, 0, 32, 32, 32)
    gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.5, "rgba(255,255,255,0.5)"); gr.addColorStop(1, "rgba(255,255,255,0)")
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64)
    const mat = new PointsMaterial({ size: EMOCAO.fumacaTam, map: new CanvasTexture(cv), vertexColors: true, transparent: true, depthWrite: false, sizeAttenuation: true })
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace("void main() {", "attribute float tam;\nvoid main() {").replace("gl_PointSize = size;", "gl_PointSize = size * tam;")
    }
    mat.customProgramCacheKey = () => "fumaca-com-tamanho"
    this.fumaca = new Points(g, mat)
    this.fumaca.frustumCulled = false
    s.add(this.fumaca)
  }

  private montarFaiscas(s: Scene) {
    const g = new BufferGeometry(), n = this.nFaiscas
    g.setAttribute("position", new BufferAttribute(new Float32Array(n * 3), 3).setUsage(DynamicDrawUsage))
    g.setAttribute("color", new BufferAttribute(new Float32Array(n * 4), 4).setUsage(DynamicDrawUsage))
    // `tam`: fração do tamanho em cada ponto (a pedrinha é menor que a faísca), no mesmo lote
    g.setAttribute("tam", new BufferAttribute(new Float32Array(n).fill(1), 1).setUsage(DynamicDrawUsage))
    // ponto redondo e macio, de miolo cheio (sem mapa cada um era um quadrado)
    const cv = document.createElement("canvas"); cv.width = cv.height = 32
    const x = cv.getContext("2d")!, gr = x.createRadialGradient(16, 16, 0, 16, 16, 16)
    gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.6, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)")
    x.fillStyle = gr; x.fillRect(0, 0, 32, 32)
    const mat = new PointsMaterial({ size: EMOCAO.faiscaTam, map: new CanvasTexture(cv), vertexColors: true, transparent: true, depthWrite: false, sizeAttenuation: true }) // aditivo sumia contra a grama clara
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace("void main() {", "attribute float tam;\nvoid main() {").replace("gl_PointSize = size;", "gl_PointSize = size * tam;")
    }
    mat.customProgramCacheKey = () => "faisca-com-tamanho"
    this.faiscas = new Points(g, mat)
    this.faiscas.frustumCulled = false
    s.add(this.faiscas)
  }

  /** Faíscas no canto que encosta no muro: um jorro na batida e um fio contínuo raspando. */
  soltarFaiscas(c: Carro, h: number, z: number) {
    const pos = this.faiscas.geometry.getAttribute("position") as BufferAttribute
    const cor = this.faiscas.geometry.getAttribute("color") as BufferAttribute
    const P = pos.array as Float32Array, C = cor.array as Float32Array, V = this.faiscaVel, n = this.nFaiscas
    const k = this.contatoMuro
    this.soltarDoChao(c, h, z, P, V)
    this.soltarDoPiso(c, h, z)
    if (k) {
      this.faiscaSobra += this.raspa * EMOCAO.faiscaPorS * h + (this.batidaNova > 0 ? 8 + 60 * Math.sqrt(this.batidaNova) : 0)
      const cp = Math.cos(c.psi), sp = Math.sin(c.psi)
      const gx = c.vx * cp - c.vy * sp, gy = c.vx * sp + c.vy * cp
      while (this.faiscaSobra >= 1) {
        this.faiscaSobra--
        const q = this.faiscaIdx++ % n
        P[q * 3] = k.x; P[q * 3 + 1] = z + 0.35 + Math.random() * 0.25; P[q * 3 + 2] = -k.y
        // quase na velocidade do carro (mais devagar elas ficavam atrás da câmera), e
        // espirram para cima e para os lados
        const u = 0.75 + Math.random() * 0.2
        V[q * 3] = gx * u + (Math.random() - 0.5) * 5; V[q * 3 + 1] = 1 + Math.random() * 3.5; V[q * 3 + 2] = -gy * u + (Math.random() - 0.5) * 5
        this.faiscaVida[q] = EMOCAO.faiscaVida * (0.5 + Math.random() * 0.5)
        this.marcarFaisca(q, FAISCA.muro)
      }
    } else this.faiscaSobra = 0
    this.batidaNova = 0
    for (let q = 0; q < n; q++) {
      const vida = this.faiscaVida[q]
      if (vida <= 0) { C[q * 4 + 3] = 0; continue }
      this.faiscaVida[q] = vida - h
      V[q * 3 + 1] -= G * h
      P[q * 3] += V[q * 3] * h; P[q * 3 + 2] += V[q * 3 + 2] * h
      const y = P[q * 3 + 1] + V[q * 3 + 1] * h
      const tipo = this.faiscaTipo[q]
      if (tipo === FAISCA.neve) {
        // o pedaço de neve cai e fica onde caiu, sem quicar
        if (y < z + 0.03) { V[q * 3] = 0; V[q * 3 + 1] = 0; V[q * 3 + 2] = 0 }
        P[q * 3 + 1] = Math.max(z + 0.03, y)
        C[q * 4] = 0.95; C[q * 4 + 1] = 0.97; C[q * 4 + 2] = 1; C[q * 4 + 3] = Math.min(1, vida / 0.25)
        continue
      }
      if (tipo === FAISCA.agua) {
        P[q * 3 + 1] = Math.max(z + 0.02, y)
        C[q * 4] = 0.8; C[q * 4 + 1] = 0.86; C[q * 4 + 2] = 0.95; C[q * 4 + 3] = 0.75 * Math.min(1, vida / 0.15)
        continue
      }
      if (tipo === FAISCA.pedra || tipo === FAISCA.terra) {
        // a pedrinha quica no chão perdendo quase tudo e para rolando
        if (y < z + 0.03 && V[q * 3 + 1] < 0) { V[q * 3 + 1] *= -0.3; V[q * 3] *= 0.5; V[q * 3 + 2] *= 0.5 }
        P[q * 3 + 1] = Math.max(z + 0.03, y)
        const u = Math.min(1, vida / 0.25) // some no fim
        if (tipo === FAISCA.terra) { C[q * 4] = this.faiscaCor[q * 3]; C[q * 4 + 1] = this.faiscaCor[q * 3 + 1]; C[q * 4 + 2] = this.faiscaCor[q * 3 + 2] }
        else { C[q * 4] = 0.42; C[q * 4 + 1] = 0.37; C[q * 4 + 2] = 0.3 }
        C[q * 4 + 3] = u
        continue
      }
      P[q * 3 + 1] = Math.max(z + 0.02, y)
      const u = Math.min(1, Math.max(0, vida / EMOCAO.faiscaVida))
      if (tipo === FAISCA.assoalho) { // titânio: amarela viva nascendo, laranja apagando, opaca até o fim
        C[q * 4] = 1; C[q * 4 + 1] = 0.45 + 0.45 * u; C[q * 4 + 2] = 0.05 + 0.35 * u * u; C[q * 4 + 3] = Math.sqrt(u)
        continue
      }
      C[q * 4] = 1; C[q * 4 + 1] = 0.55 + 0.4 * u; C[q * 4 + 2] = 0.15 + 0.5 * u * u; C[q * 4 + 3] = u
    }
    pos.needsUpdate = true; cor.needsUpdate = true
  }

  /**
   * O que sai do chão sob o carro, no lote das faíscas: a faísca da prancha do assoalho
   * (efeitos-carro.ts faiscaDoAssoalho), que nasce embaixo do meio do carro e fica para trás, e
   * as pedrinhas que as rodas de trás jogam na brita (pedrasDaBrita), que sobem, caem e quicam.
   */
  private soltarDoChao(c: Carro, h: number, z: number, P: Float32Array, V: Float32Array) {
    const n = this.nFaiscas, cp = Math.cos(c.psi), sp = Math.sin(c.psi)
    const gx = c.vx * cp - c.vy * sp, gy = c.vx * sp + c.vy * cp
    this.assoalhoSobra = this.assoalho > 0 ? this.assoalhoSobra + this.assoalho * EFEITOS.assoalho.porS * h : 0
    while (this.assoalhoSobra >= 1) {
      this.assoalhoSobra--
      // na ponta de trás da prancha, entre o meio e o eixo traseiro: de trás já se vê
      const q = this.faiscaIdx++ % n, f = -(0.4 + Math.random() * 0.7) * c.def.b, l = (Math.random() - 0.5) * c.def.largura * 0.6
      P[q * 3] = c.x + cp * f - sp * l; P[q * 3 + 1] = z + 0.06; P[q * 3 + 2] = -(c.y + sp * f + cp * l)
      // mais devagar que o carro: o rastro fica para trás e espirra baixo
      const u = 0.6 + Math.random() * 0.25
      V[q * 3] = gx * u + (Math.random() - 0.5) * 3; V[q * 3 + 1] = 0.4 + Math.random() * 1.6; V[q * 3 + 2] = -gy * u + (Math.random() - 0.5) * 3
      this.faiscaVida[q] = EMOCAO.faiscaVida * (0.7 + Math.random() * 0.5)
      this.marcarFaisca(q, FAISCA.assoalho)
    }
    this.pedraSobra = this.pedras > 0 ? this.pedraSobra + this.pedras * EFEITOS.brita.porS * h : 0
    const W = c.def.largura / 2 - 0.15
    while (this.pedraSobra >= 1) {
      this.pedraSobra--
      const q = this.faiscaIdx++ % n, lado = q % 2 ? W : -W
      P[q * 3] = c.x - cp * (c.def.b + 0.35) - sp * lado; P[q * 3 + 1] = z + 0.1; P[q * 3 + 2] = -(c.y - sp * (c.def.b + 0.35) + cp * lado)
      // o pneu as atira para trás e para o alto (no mundo, bem mais devagar que o carro)
      const u = 0.2 + Math.random() * 0.3
      V[q * 3] = gx * u + (Math.random() - 0.5) * 4; V[q * 3 + 1] = 1.5 + Math.random() * 3; V[q * 3 + 2] = -gy * u + (Math.random() - 0.5) * 4
      this.faiscaVida[q] = EMOCAO.pedraVida * (0.6 + Math.random() * 0.4)
      this.marcarFaisca(q, FAISCA.pedra)
    }
  }

  /**
   * O que as rodas de trás levantam do piso (PISO3D): pedaços de neve andando na neve (o dobro
   * fora da pista), torrões e poeira da cor do chão fora do asfalto e gotas na chuva.
   */
  private soltarDoPiso(c: Carro, h: number, z: number) {
    const v = velocidade(c), meio = this.extra.nivel === "baixo" ? 0.5 : 1
    const neve = this.extra.tempo === "neve", fora = this.grama > 0.5, chao = this.extra.chao
    const molhada = this.pista.tempo?.roteiro ? this.pista.tempo.molhada : 1
    const solo = fora && this.brita <= 0.4 && !neve && chao ? SOLO[chao] : undefined // a brita tem as pedras dela
    const rodas = 2 * meio * h
    const N = PISO3D.neve, T = PISO3D.terra, A = PISO3D.agua
    this.neveSobra = neve && v > 1 ? this.neveSobra + N.porS * Math.min(1, v / N.vCheio) * (fora ? 2 : 1) * rodas : 0
    this.terraSobra = solo && v > 1 ? this.terraSobra + T.porS * Math.min(1, v / T.vCheio) * rodas : 0
    this.aguaSobra = this.spray && !neve && v > A.vMin ? this.aguaSobra + A.porS * Math.min(1, (v - A.vMin) / A.vFaixa) * molhada * rodas : 0
    while (this.neveSobra >= 1) { this.neveSobra--; this.jogar(c, z, FAISCA.neve, N.vida, 0.5, 0.3, 1, 2.5, 2.5) }
    while (this.terraSobra >= 1) { this.terraSobra--; this.jogar(c, z, FAISCA.terra, T.vida, 0.4, 0.3, 1.5, 2.5, 3, solo!.torrao) }
    while (this.aguaSobra >= 1) { this.aguaSobra--; this.jogar(c, z, FAISCA.agua, A.vida, 0.65, 0.25, 1.5, 3, 4) }
    // a nuvem de poeira no lote da fumaça (na chuva o chão não levanta pó)
    this.poeiraSobra = solo && v > 5 && this.extra.tempo !== "chuva" ? this.poeiraSobra + T.poeiraPorS * Math.min(1, v / T.vCheio) * meio * h : 0
    while (this.poeiraSobra >= 1) { this.poeiraSobra--; this.poeiraDoChao(c, z, solo!.poeira) }
  }

  /** Um ponto saindo de uma roda de trás: vai a `u0`..`u0+u1` da velocidade do carro e sobe `sobe0`..`sobe0+sobe1` m/s. */
  private jogar(c: Carro, z: number, tipo: TipoDeFaisca, vida: number, u0: number, u1: number, sobe0: number, sobe1: number, abre: number, cor?: Rgb) {
    const P = (this.faiscas.geometry.getAttribute("position") as BufferAttribute).array as Float32Array, V = this.faiscaVel
    const q = this.faiscaIdx++ % this.nFaiscas
    const cp = Math.cos(c.psi), sp = Math.sin(c.psi), lado = (Math.random() < 0.5 ? -1 : 1) * (c.def.largura / 2 - 0.15), tras = c.def.b + 0.25
    P[q * 3] = c.x - cp * tras - sp * lado + (Math.random() - 0.5) * 0.3; P[q * 3 + 1] = z + 0.1; P[q * 3 + 2] = -(c.y - sp * tras + cp * lado)
    const u = u0 + Math.random() * u1
    V[q * 3] = (c.vx * cp - c.vy * sp) * u + (Math.random() - 0.5) * abre; V[q * 3 + 1] = sobe0 + Math.random() * sobe1; V[q * 3 + 2] = -(c.vx * sp + c.vy * cp) * u + (Math.random() - 0.5) * abre
    this.faiscaVida[q] = vida * (0.7 + Math.random() * 0.3)
    if (cor) { this.faiscaCor[q * 3] = cor[0]; this.faiscaCor[q * 3 + 1] = cor[1]; this.faiscaCor[q * 3 + 2] = cor[2] }
    this.marcarFaisca(q, tipo)
  }

  /** A poeira da cor do chão que a roda levanta fora do asfalto. */
  private poeiraDoChao(c: Carro, z: number, cor: Rgb) {
    const P = (this.fumaca.geometry.getAttribute("position") as BufferAttribute).array as Float32Array, V = this.fumacaVel
    const q = this.fumacaIdx++ % this.nFumaca
    const cp = Math.cos(c.psi), sp = Math.sin(c.psi), lado = (Math.random() < 0.5 ? -1 : 1) * (c.def.largura / 2 - 0.15)
    P[q * 3] = c.x - cp * (c.def.b + 0.4) - sp * lado; P[q * 3 + 1] = z + 0.25; P[q * 3 + 2] = -(c.y - sp * (c.def.b + 0.4) + cp * lado)
    V[q * 3] = (c.vx * cp - c.vy * sp) * 0.2 + (Math.random() - 0.5) * 2; V[q * 3 + 1] = 0.6 + Math.random(); V[q * 3 + 2] = -(c.vx * sp + c.vy * cp) * 0.2 + (Math.random() - 0.5) * 2
    this.fumacaVida[q] = this.fumacaMax[q] = 1.1 + Math.random() * 0.5; this.fumacaCresce[q] = 1.4
    this.pintar(q, cor, 1)
    this.fumacaAlfa[q] = 1
    // a vaga pode ter sido de outra: apagada até o próximo quadro da fumaça
    ;(this.fumaca.geometry.getAttribute("color") as BufferAttribute).setW(q, 0)
  }

  /** O tipo e o tamanho do ponto `q` do lote das faíscas (pedra, neve, terra e gota são menores). */
  private marcarFaisca(q: number, tipo: TipoDeFaisca) {
    this.faiscaTipo[q] = tipo
    const faixa = tipo === FAISCA.pedra ? [0.3, 0.45] : tipo === FAISCA.assoalho ? [0.4, 0.65] : tipo === FAISCA.neve ? PISO3D.neve.tam
      : tipo === FAISCA.terra ? PISO3D.terra.tam : tipo === FAISCA.agua ? PISO3D.agua.tam : [1, 1]
    const tam = this.faiscas.geometry.getAttribute("tam") as BufferAttribute
    ;(tam.array as Float32Array)[q] = faixa[0] + Math.random() * (faixa[1] - faixa[0])
    tam.needsUpdate = true
  }

  /**
   * O escape quente (efeitos-carro.ts aquecerEscape): depois de giro alto, parado ou devagar, sai
   * um vapor fino e quase transparente da ponteira, que sobe e some (no grid, no box, na
   * largada). Usa as partículas da fumaça, com pouca opacidade (`fumacaAlfa`).
   */
  vaporDoEscape(c: Carro, g: Group, h: number) {
    // a cor da fumaça do pneu da receita (estudo 19, modelo.ts `corFumaca`): o render passa o carro aqui a cada quadro
    this.tons.set(c, (g.userData.corFumaca as readonly [number, number, number] | null | undefined) ?? null)
    this.calor = aquecerEscape(this.calor, c.cambio.rpm, c.def.motor.rpmCorte, this.gas, velocidade(c), h)
    const taxa = vaporDoEscape(this.calor, velocidade(c))
    this.vaporSobra = taxa > 0 ? this.vaporSobra + taxa * h : 0
    if (this.vaporSobra < 1) return
    const chama = (g.userData.chamas as Mesh[] | undefined)?.[0]
    if (!chama) { this.vaporSobra = 0; return }
    chama.getWorldPosition(this.escapeMundo)
    const pos = this.fumaca.geometry.getAttribute("position") as BufferAttribute
    const P = pos.array as Float32Array, V = this.fumacaVel, n = this.nFumaca
    while (this.vaporSobra >= 1) {
      this.vaporSobra--
      const q = this.fumacaIdx++ % n
      P[q * 3] = this.escapeMundo.x + (Math.random() - 0.5) * 0.2; P[q * 3 + 1] = this.escapeMundo.y + 0.1; P[q * 3 + 2] = this.escapeMundo.z + (Math.random() - 0.5) * 0.2
      V[q * 3] = (Math.random() - 0.5) * 0.4 + this.ar.x * 0.3; V[q * 3 + 1] = 0.5 + Math.random() * 0.5; V[q * 3 + 2] = (Math.random() - 0.5) * 0.4 - this.ar.y * 0.3
      // a vida e o tamanho do vapor (antes a partícula herdava os do último que usou a vaga: o
      // vapor de uma vaga do burnout crescia 2,4 vezes e nascia quase apagado)
      this.fumacaVida[q] = this.fumacaMax[q] = EMOCAO.fumacaVida * 0.8; this.fumacaCresce[q] = 0
      this.fumacaTom.set([0.92, 0.93, 0.95], q * 3)
      this.fumacaAlfa[q] = 0.5 * (0.5 + 0.5 * this.calor)
    }
  }

  /** Fumaça das rodas de trás: nasce quando o pneu escorrega, sobe, espalha e some. */
  /**
   * O motor batido fumega (lote 3): com a frente amassada a partir de ~40%, ou o carro
   * destruído, sai fumaça escura do capô, mais grossa quanto pior. Usa as partículas da fumaça
   * dos pneus (soltarFumaca as anda e apaga).
   */
  fumacaDoMotor(c: Carro, d: Dano, h: number, z: number) {
    const frente = ativo(d, "frente"), quebrado = destruido(d)
    const forca = quebrado ? 1 : Math.max(0, (frente - 0.4) / 0.6)
    if (forca <= 0) return
    let sobra = (this.fumegando.get(c) ?? 0) + forca * 26 * h
    const pos = this.fumaca.geometry.getAttribute("position") as BufferAttribute
    const P = pos.array as Float32Array, V = this.fumacaVel, n = this.nFumaca
    const cp = Math.cos(c.psi), sp = Math.sin(c.psi), na = c.def.a + 0.5
    while (sobra >= 1) {
      sobra--
      const q = this.fumacaIdx++ % n
      P[q * 3] = c.x + cp * na + (Math.random() - 0.5) * 0.5; P[q * 3 + 1] = z + 0.9; P[q * 3 + 2] = -(c.y + sp * na) + (Math.random() - 0.5) * 0.5
      V[q * 3] = (Math.random() - 0.5) * 0.6; V[q * 3 + 1] = 1.2 + Math.random(); V[q * 3 + 2] = (Math.random() - 0.5) * 0.6
      // vive 1,4 vezes a de sempre, bem grossa no começo: a mesma curva de antes (0,55·(vida/1,6)²),
      // agora com a vida inteira em fumacaMax para o nascer (FUMACA_NASCE) contar do começo
      this.fumacaVida[q] = this.fumacaMax[q] = EMOCAO.fumacaVida * 1.4; this.fumacaCresce[q] = 0
      this.fumacaTom.set(quebrado ? [0.22, 0.22, 0.24] : [0.42, 0.42, 0.44], q * 3)
      this.fumacaAlfa[q] = 1.4 * 1.4
    }
    this.fumegando.set(c, sobra)
  }
  /** Partícula que sobrou de cada carro fumegando (a fração de um quadro para o outro). */
  private fumegando = new WeakMap<Carro, number>()

  /** Burnout: a roda de trás girando quase parado solta a nuvem grossa (`BURNOUT_FUMACA`). Vale para o rival também. */
  fumacaDoBurnout(c: Carro, h: number, z: number) {
    const B = BURNOUT_FUMACA, v = velocidade(c), gira = c.girando ? (c.vRoda ?? 0) - Math.max(0, c.vx) : 0
    if (v > B.ate || gira < B.gira) return
    let sobra = (this.queimando.get(c) ?? 0) + Math.min(1, (gira - B.gira) / 10) * (1 - v / B.ate) * B.porS * h
    const P = (this.fumaca.geometry.getAttribute("position") as BufferAttribute).array as Float32Array, V = this.fumacaVel, n = this.nFumaca
    const cp = Math.cos(c.psi), sp = Math.sin(c.psi), W = c.def.largura / 2 - 0.15
    while (sobra >= 1) {
      sobra--
      const q = this.fumacaIdx++ % n, lado = this.fumacaIdx % 2 ? W : -W
      P[q * 3] = c.x - cp * c.def.b - sp * lado; P[q * 3 + 1] = z + 0.25; P[q * 3 + 2] = -(c.y - sp * c.def.b + cp * lado)
      // a roda joga a fumaça para trás e para os lados; ela sobe devagar
      const tras = 1 + Math.random() * 2, abre = (Math.random() - 0.5) * 2.4
      V[q * 3] = -cp * tras - sp * abre; V[q * 3 + 1] = 0.3 + Math.random() * 0.6; V[q * 3 + 2] = sp * tras - cp * abre
      this.fumacaVida[q] = this.fumacaMax[q] = B.vida * (0.8 + Math.random() * 0.4)
      this.fumacaCresce[q] = B.cresce
      this.fumacaTom.set(this.tons.get(c) ?? BRANCA_BURNOUT, q * 3)
      this.fumacaAlfa[q] = B.alfa
    }
    this.queimando.set(c, sobra)
  }
  /** Partícula que sobrou de cada carro no burnout (a fração de um quadro para o outro). */
  private queimando = new WeakMap<Carro, number>()

  /**
   * A nuvem da pancada (dono, 27/12): pó, borracha e tinta levantando do ponto da batida em
   * (x, y, z) do Three, `n` partículas que nascem pequenas e abrem como a do burnout, puxadas pelo
   * carro a (vx, vz) m/s. `tom`: a poeira da pista ou o preto da borracha dos pneus da barreira.
   * As mesmas partículas da fumaça (soltarFumaca anda e apaga).
   */
  nuvemDaBatida(x: number, y: number, z: number, vx: number, vz: number, n: number, preta: boolean) {
    const P = (this.fumaca.geometry.getAttribute("position") as BufferAttribute).array as Float32Array, V = this.fumacaVel, N = this.nFumaca
    for (let j = 0; j < n; j++) {
      const q = this.fumacaIdx++ % N
      P[q * 3] = x + (Math.random() - 0.5) * 1.2; P[q * 3 + 1] = y + Math.random() * 0.6; P[q * 3 + 2] = z + (Math.random() - 0.5) * 1.2
      V[q * 3] = 0.35 * vx + (Math.random() - 0.5) * 4; V[q * 3 + 1] = 0.6 + Math.random() * 1.6; V[q * 3 + 2] = 0.35 * vz + (Math.random() - 0.5) * 4
      this.fumacaVida[q] = this.fumacaMax[q] = 1.6 + Math.random() * 1.2; this.fumacaCresce[q] = 1.6
      this.pintar(q, preta ? FULIGEM : POEIRA, 0.8 + 0.25 * Math.random())
      this.fumacaAlfa[q] = 1.2
    }
  }
  /** A cor da fumaça do pneu de cada carro (estudo 19); sem ela, a branca de sempre. */
  private tons = new WeakMap<Carro, readonly [number, number, number] | null>()
  /** Muda a cor da fumaça do pneu de um carro (null volta à branca). */
  tingirFumaca(c: Carro, cor: readonly [number, number, number] | null) { this.tons.set(c, cor) }

  /**
   * A fumaça do drift de um rival no filme (FUMACA_DO_FILME; fora dele, nada): só o pneu
   * escorregando, como a do herói em soltarFumaca, que é quem anda e apaga as partículas.
   */
  fumacaDoDrift(c: Carro, h: number, z: number) {
    const F = this.filme
    if (!F) return
    const v = velocidade(c), b = Math.abs(escorrega(c))
    const forca = v < 3 ? 0 : Math.min(1, Math.max(0, b - 0.07) * 5 + (c.patinouR ? 0.7 : 0) + (c.travouF ? 0.4 : 0))
    let sobra = (this.derrapando.get(c) ?? 0) + forca * F.porS * h
    const P = (this.fumaca.geometry.getAttribute("position") as BufferAttribute).array as Float32Array, V = this.fumacaVel, n = this.nFumaca
    const cp = Math.cos(c.psi), sp = Math.sin(c.psi), W = c.def.largura / 2 - 0.15
    while (sobra >= 1) {
      sobra--
      const q = this.fumacaIdx++ % n, lado = this.fumacaIdx % 2 ? W : -W
      P[q * 3] = c.x - cp * c.def.b - sp * lado; P[q * 3 + 1] = z + 0.3; P[q * 3 + 2] = -(c.y - sp * c.def.b + cp * lado)
      const gx = (c.vx * cp - c.vy * sp) * 0.15, gy = (c.vx * sp + c.vy * cp) * 0.15
      V[q * 3] = gx + (Math.random() - 0.5) * 2; V[q * 3 + 1] = 0.8 + Math.random() * 0.8; V[q * 3 + 2] = -gy + (Math.random() - 0.5) * 2
      this.fumacaVida[q] = this.fumacaMax[q] = F.vida * (0.8 + Math.random() * 0.4); this.fumacaCresce[q] = F.cresce
      this.pintar(q, this.tons.get(c) ?? BRANCA, F.tom)
      this.fumacaAlfa[q] = F.alfa
    }
    this.derrapando.set(c, sobra)
  }

  /** O tom da partícula `q`: a cor `tom` vezes `k` (a fumaça cinza do filme), sem lista nova. */
  private pintar(q: number, tom: readonly [number, number, number], k: number) {
    const T = this.fumacaTom
    T[q * 3] = tom[0] * k; T[q * 3 + 1] = tom[1] * k; T[q * 3 + 2] = tom[2] * k
  }

  soltarFumaca(c: Carro, h: number, z: number) {
    this.fumacaDoBurnout(c, h, z)
    const pos = this.fumaca.geometry.getAttribute("position") as BufferAttribute
    const cor = this.fumaca.geometry.getAttribute("color") as BufferAttribute
    const P = pos.array as Float32Array, C = cor.array as Float32Array, V = this.fumacaVel, n = this.nFumaca
    const v = velocidade(c), b = Math.abs(escorrega(c))
    const forca = v < 3 ? 0 : Math.min(1, Math.max(0, b - 0.07) * 5 + (c.patinouR ? 0.7 : 0) + (c.travouF ? 0.4 : 0)) * (this.grama > 0.9 && !this.brita ? 0.3 : 1)
      + (this.brita > 0.4 && v > 3 ? Math.min(1, v / 15) : 0) // brita levanta poeira mesmo sem escorregar
    // na chuva e na neve as rodas levantam água (ou neve) andando rápido, mesmo sem escorregar
    const spray = this.spray && v > 14 ? Math.min(1, (v - 14) / 30) * (this.pista.tempo?.roteiro ? Math.min(1, this.pista.tempo.molhada * 1.5) : 1) : 0
    this.fumacaSobra += spray * 70 * h
    const F = this.filme
    this.fumacaSobra += forca * (F ? F.porS : 90) * h // partículas por segundo no máximo
    const cp = Math.cos(c.psi), sp = Math.sin(c.psi), W = c.def.largura / 2 - 0.15
    while (this.fumacaSobra >= 1) {
      this.fumacaSobra--
      const q = this.fumacaIdx++ % n, lado = this.fumacaIdx % 2 ? W : -W
      const x = c.x - cp * c.def.b - sp * lado, y = c.y - sp * c.def.b + cp * lado
      P[q * 3] = x; P[q * 3 + 1] = z + 0.3; P[q * 3 + 2] = -y
      // herda um pouco do carro e espalha
      const gx = (c.vx * cp - c.vy * sp) * 0.15, gy = (c.vx * sp + c.vy * cp) * 0.15
      V[q * 3] = gx + (Math.random() - 0.5) * 2; V[q * 3 + 1] = 0.8 + Math.random() * 0.8; V[q * 3 + 2] = -gy + (Math.random() - 0.5) * 2
      this.fumacaVida[q] = this.fumacaMax[q] = F ? F.vida * (0.8 + Math.random() * 0.4) : EMOCAO.fumacaVida; this.fumacaCresce[q] = F ? F.cresce : 0
      // a poeira da brita e a água da chuva continuam da cor delas; só a fumaça do pneu tinge
      const tom = this.brita > 0.4 ? POEIRA : this.spray && spray > forca ? this.spray : (this.tons.get(c) ?? BRANCA)
      this.pintar(q, tom, F && tom !== this.spray ? F.tom : 1)
      this.fumacaAlfa[q] = F ? F.alfa : 1
    }
    const T = this.fumaca.geometry.getAttribute("tam") as BufferAttribute, TA = T.array as Float32Array
    for (let q = 0; q < n; q++) {
      const vida = this.fumacaVida[q]
      if (vida <= 0) { C[q * 4 + 3] = 0; continue }
      this.fumacaVida[q] = vida - h
      P[q * 3] += V[q * 3] * h; P[q * 3 + 1] += V[q * 3 + 1] * h; P[q * 3 + 2] += V[q * 3 + 2] * h
      V[q * 3] *= 1 - 1.5 * h; V[q * 3 + 2] *= 1 - 1.5 * h
      // nasce transparente e pequena e engrossa em FUMACA_NASCE.s (antes aparecia de uma vez, já
      // opaca e com os 2,4 m da fumaça, colada no pneu); a do burnout abre rápido e depois devagar,
      // como nuvem (a raiz da idade), em vez de crescer por igual
      const u = vida / this.fumacaMax[q], idade = this.fumacaMax[q] - vida, cresce = this.fumacaCresce[q]
      const nasce = Math.min(1, idade / FUMACA_NASCE.s)
      TA[q] = cresce > 0 ? FUMACA_NASCE.tam + (1 + cresce - FUMACA_NASCE.tam) * Math.sqrt(Math.max(0, 1 - u)) : FUMACA_NASCE.tam + (1 - FUMACA_NASCE.tam) * nasce
      C[q * 4] = this.fumacaTom[q * 3]; C[q * 4 + 1] = this.fumacaTom[q * 3 + 1]; C[q * 4 + 2] = this.fumacaTom[q * 3 + 2]; C[q * 4 + 3] = 0.55 * u * u * this.fumacaAlfa[q] * nasce
    }
    pos.needsUpdate = true; cor.needsUpdate = true; T.needsUpdate = true
  }
}
