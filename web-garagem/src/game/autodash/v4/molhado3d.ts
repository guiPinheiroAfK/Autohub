// AutoDash V4 — a pista molhada de verdade (estudo 22, frente 6; dono, 26/12: "quero aquela camada
// fina de agua quando chove" e "faróis que iluminam e passam pela chuva com aquela sensação").
//
// Três peças, nenhuma luz de verdade (luz custa um programa de shader em tudo da cena):
// - a película no asfalto: um remendo (onBeforeCompile) no material do asfalto que escurece o
//   chão, põe poças onde o ruído junta água, anéis das gotas perto da câmera e o céu refletido
//   com Fresnel (Lagarde 2013, "water drop 3b"). Zero chamada a mais;
// - as luzes na chuva (farois3d.ts, LuzesNaChuva): o risco esticado que cada luz deixa no molhado
//   (postes, neon, faróis, lanternas), o facho e o halo dos faróis. Uma chamada para todas;
// - os focos que acendem a chuva que cai (estacao3d.ts): os quatro faróis mais perto da câmera.
// `ChuvaNaPista` junta tudo e é o que render3d chama; a vitrine (F8, "Chuva de verdade") liga a
// chuva e a noite por cima de qualquer prova, só no desenho.
import {
  AmbientLight, type Camera, Color, DataTexture, type DirectionalLight, DynamicDrawUsage, Fog, type Group, HemisphereLight, LinearFilter,
  type MeshLambertMaterial, type MeshPhongMaterial, type Object3D, Points, type PointsMaterial, RepeatWrapping, RGBAFormat, type Scene, AdditiveBlending,
  type BufferAttribute, type Vector3, type Mesh,
} from "three"
import type { CarroDef } from "./carro"
import { LuzesNaChuva, LUZ_NA_CHUVA, farois, lenteDe } from "./farois3d"
import { Precipitacao } from "./estacao3d"
import { ParaBrisaMolhado, type Vidro } from "./parabrisa3d"
import { CaudasDeAgua, SPRAY3D } from "./spray3d"
import { reflexoDaCena } from "./reflexo-capturado"
import { ESPELHO_FRAG, ESPELHO_REFLEXO, type EspelhoMolhado } from "./espelho3d"

export const MOLHADO = {
  /** Quanto a água escurece o asfalto seco (o material da chuva já nasce escuro: lá é 0). */
  escurece: 0.45,
  /** m por ladrilho do ruído das poças e dos anéis das gotas. */
  ruido: 1 / 0.035, aneis: 1 / 0.9,
  /** Onde o ruído vira poça (0..1) e quanto a poça escurece o chão por baixo do reflexo. */
  poca: [0.58, 0.68] as const, escurecePoca: 0.45,
  /** m da câmera até onde os anéis aparecem (o mipmap os apagaria longe; some antes). */
  aneisAte: [12, 30] as const,
  /** Reflexo do céu: no chão liso visto de cima e rente (Fresnel), e na poça. */
  reflexo: { cima: 0.04, rente: 1, foraDaPoca: 0.35 },
  /** O cubo capturado da cena no lugar do céu de duas cores (Médio/Alto): quanto entra e o ganho. */
  cubo: { mistura: 0.8, ganho: 1.15 },
  /**
   * As pistas que já nascem com o chão molhado no desenho (a física segue seca): a Shibuya tem o
   * véu molhado de cenario-toquio ("a pista chove de noite") e o neon tem que riscar o asfalto.
   */
  sempreMolhadas: { shibuya: 0.5 } as Record<string, number>,
  /** A vitrine: quanta chuva cai e quanto o céu escurece na noite de mentira. */
  vitrine: { forca: 0.85, noite: 0.16, fundo: 0x0b0d18 },
}

function sorteio(semente: number) {
  let s = semente >>> 0 || 1
  return () => ((s = (s * 16807) % 2147483647) / 2147483647)
}

function dados(n: number, px: Uint8Array): DataTexture {
  const t = new DataTexture(px, n, n, RGBAFormat)
  t.wrapS = t.wrapT = RepeatWrapping
  t.magFilter = LinearFilter; t.minFilter = LinearFilter; t.generateMipmaps = false
  t.needsUpdate = true
  return t
}

/** Ruído de valor que repete nas bordas (128²): R grosso (as poças), G fino (a borda delas). */
export function texRuido(n = 128): DataTexture {
  const r = sorteio(77), px = new Uint8Array(n * n * 4)
  const camada = (cel: number) => {
    const g = Array.from({ length: cel * cel }, () => r())
    const v = (i: number, j: number) => g[((j + cel) % cel) * cel + ((i + cel) % cel)]
    return (x: number, y: number) => {
      const fx = (x / n) * cel, fy = (y / n) * cel, i = Math.floor(fx), j = Math.floor(fy)
      const u = fx - i, w = fy - j, su = u * u * (3 - 2 * u), sw = w * w * (3 - 2 * w)
      return (v(i, j) * (1 - su) + v(i + 1, j) * su) * (1 - sw) + (v(i, j + 1) * (1 - su) + v(i + 1, j + 1) * su) * sw
    }
  }
  const a = camada(4), b = camada(8), c = camada(16), d = camada(32)
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const o = (y * n + x) * 4
    px[o] = Math.round(255 * (a(x, y) * 0.55 + b(x, y) * 0.3 + c(x, y) * 0.15))
    px[o + 1] = Math.round(255 * (c(x, y) * 0.5 + d(x, y) * 0.5))
    px[o + 2] = 0; px[o + 3] = 255
  }
  return dados(n, px)
}

/**
 * Os anéis das gotas (Lagarde 2013, "water drop 2b"; refeito aqui): gotas espalhadas num ladrilho
 * que repete; em cada pixel R é o quanto se está perto do centro da gota (1 no centro, 0 na borda),
 * GB a direção do centro para fora e A a fase dela (cada gota cai numa hora).
 */
export function texAneis(n = 128, gotas = 46): DataTexture {
  const r = sorteio(311), px = new Uint8Array(n * n * 4)
  for (let k = 0; k < gotas; k++) {
    const cx = r() * n, cy = r() * n, raio = 7 + r() * 9, fase = Math.round(r() * 255)
    for (let dy = -Math.ceil(raio); dy <= Math.ceil(raio); dy++) for (let dx = -Math.ceil(raio); dx <= Math.ceil(raio); dx++) {
      const d = Math.hypot(dx, dy)
      if (d >= raio) continue
      const x = ((Math.floor(cx) + dx) % n + n) % n, y = ((Math.floor(cy) + dy) % n + n) % n, o = (y * n + x) * 4, perto = 1 - d / raio
      if (perto * 255 <= px[o]) continue // a gota mais perto do centro fica
      px[o] = Math.round(perto * 255)
      px[o + 1] = Math.round(((d > 0 ? dx / d : 0) * 0.5 + 0.5) * 255)
      px[o + 2] = Math.round(((d > 0 ? dy / d : 0) * 0.5 + 0.5) * 255)
      px[o + 3] = fase
    }
  }
  return dados(n, px)
}

/** O que o remendo do asfalto põe antes do main do vertex e do fragment (exportado para o teste). */
export const MOLHADO_VERT = /* glsl */ `varying vec3 vMundoM;\n`
export const MOLHADO_FRAG = /* glsl */ `
uniform float uMolhado;
uniform float uChuva;
uniform float uEscurece;
uniform float uT;
uniform vec3 uCeuAlto;
uniform vec3 uCeuBaixo;
uniform sampler2D uRuido;
uniform sampler2D uAneis;
#ifdef MOLHADO_ENV
uniform samplerCube uEnvChuva;
uniform float uEnvFlip;
uniform float uEnvK;
#endif
#ifdef MOLHADO_ESPELHO
${ESPELHO_FRAG}
#endif
varying vec3 vMundoM;
float molhPoca;
vec2 molhIncl;
// um anel: a frente da onda sai do centro da gota com a fase dela e some ao abrir
vec2 molhOnda(vec4 r, float t) {
  float f = fract(t + r.a);
  float banda = (f - (1.0 - r.r)) * 14.0;
  float o = sin(clamp(banda, 0.0, 3.14159)) * (1.0 - f) * step(0.004, r.r);
  return (r.gb * 2.0 - 1.0) * o;
}
`
/** Depois da cor da textura: o chão escurece com a água e mais na poça; os anéis perto da câmera. */
export const MOLHADO_COR = /* glsl */ `
molhPoca = 0.0;
molhIncl = vec2(0.0);
if (uMolhado > 0.001) {
  vec2 rr = texture2D(uRuido, vMundoM.xz * ${(1 / MOLHADO.ruido).toFixed(4)}).rg;
  molhPoca = smoothstep(${MOLHADO.poca[0].toFixed(2)}, ${MOLHADO.poca[1].toFixed(2)}, rr.r * 0.8 + rr.g * 0.2) * smoothstep(0.35, 0.8, uMolhado);
  diffuseColor.rgb *= mix(1.0, 1.0 - uEscurece, uMolhado) * (1.0 - ${MOLHADO.escurecePoca.toFixed(2)} * molhPoca);
#ifndef MOLHADO_LEVE
  float perto = (1.0 - smoothstep(${MOLHADO.aneisAte[0].toFixed(1)}, ${MOLHADO.aneisAte[1].toFixed(1)}, length(cameraPosition - vMundoM))) * uChuva;
  if (perto > 0.01) {
    vec2 q = vMundoM.xz * ${(1 / MOLHADO.aneis).toFixed(4)};
    molhIncl = (molhOnda(texture2D(uAneis, q), uT * 1.6) + molhOnda(texture2D(uAneis, q * 1.37 + vec2(0.37, 0.71)), uT * 1.75 + 0.5)) * perto;
  }
#endif
}
`
/** Depois da normal: os anéis entortam a normal (pegam o brilho do sol e dos postes). */
export const MOLHADO_NORMAL = /* glsl */ `
if (uMolhado > 0.001) normal = normalize(normal + (viewMatrix * vec4(molhIncl.x, 0.0, molhIncl.y, 0.0)).xyz * 0.6);
`
/** Antes de sair a cor: o céu refletido, forte rente (Fresnel) e na poça. */
export const MOLHADO_REFLEXO = /* glsl */ `
if (uMolhado > 0.001) {
  vec3 Vm = normalize(cameraPosition - vMundoM);
  vec3 Nm = normalize(vec3(molhIncl.x * 0.6, 1.0, molhIncl.y * 0.6));
  float fres = pow(clamp(1.0 - dot(Vm, Nm), 0.0, 1.0), 5.0);
  vec3 Rm = reflect(-Vm, Nm);
  vec3 ceu = mix(uCeuBaixo, uCeuAlto, clamp(Rm.y * 2.5, 0.0, 1.0));
#ifdef MOLHADO_ENV
  // o neon e os prédios de verdade (Rm e vMundoM são do mundo, como o cubo)
  vec3 env = textureCube(uEnvChuva, vec3(uEnvFlip * Rm.x, max(Rm.y, 0.0), Rm.z)).rgb;
  ceu = mix(ceu, env * ${MOLHADO.cubo.ganho.toFixed(2)}, uEnvK);
#endif
${ESPELHO_REFLEXO}
  float espelho = mix(${MOLHADO.reflexo.cima.toFixed(2)}, ${MOLHADO.reflexo.rente.toFixed(2)}, fres) * mix(${MOLHADO.reflexo.foraDaPoca.toFixed(2)}, 1.0, molhPoca) * uMolhado;
  outgoingLight = outgoingLight * (1.0 - espelho * 0.5) + ceu * espelho;
}
`
/** Os pontos dos shaders do Three (0.187) onde o remendo entra. */
export const MOLHADO_ONDE = { vert: "#include <project_vertex>", cor: "#include <map_fragment>", normal: "#include <normal_fragment_maps>", saida: "#include <opaque_fragment>" }

export interface AsfaltoMolhado {
  /** uMolhado (0..1), uChuva (0..1), uEscurece, uT, as cores do céu e as texturas. */
  readonly uniforms: Record<string, { value: unknown }>
}

/** Monta um shader do Three com o remendo (o que o onBeforeCompile faz; exportado para o teste). */
export function remendarShader(sh: { vertexShader: string; fragmentShader: string; uniforms: Record<string, { value: unknown }> }, u: Record<string, { value: unknown }>) {
  Object.assign(sh.uniforms, u)
  const O = MOLHADO_ONDE
  sh.vertexShader = MOLHADO_VERT + sh.vertexShader.replace(O.vert, `${O.vert}\n  vMundoM = (modelMatrix * vec4(transformed, 1.0)).xyz;`)
  sh.fragmentShader = MOLHADO_FRAG + sh.fragmentShader
    .replace(O.cor, `${O.cor}\n${MOLHADO_COR}`)
    .replace(O.normal, `${O.normal}\n${MOLHADO_NORMAL}`)
    .replace(O.saida, `${MOLHADO_REFLEXO}\n${O.saida}`)
}

/**
 * Põe a película de água no material do asfalto (o de render3d, que também vai na pit lane e no
 * escape). `seco`: o material é o do tempo seco (Lambert, claro): a água o escurece aqui; o da
 * chuva já nasce escuro (Phong). Com uMolhado 0 o shader pula tudo: a pista seca fica igual.
 */
export function molharAsfalto(mat: MeshLambertMaterial | MeshPhongMaterial, seco: boolean, ceu: { zenite: number; horizonte: number }, leve: boolean, espelho: EspelhoMolhado | null = null): AsfaltoMolhado {
  const alto = new Color(ceu.zenite), baixo = new Color(ceu.horizonte)
  const u: Record<string, { value: unknown }> = {
    uMolhado: { value: 0 }, uChuva: { value: 0 }, uEscurece: { value: seco ? MOLHADO.escurece : 0 }, uT: { value: 0 },
    uCeuAlto: { value: alto }, uCeuBaixo: { value: baixo.lerp(alto, 0.25) }, uRuido: { value: texRuido() }, uAneis: { value: texAneis() },
  }
  if (leve) mat.defines = { ...(mat.defines ?? {}), MOLHADO_LEVE: "" }
  // no Médio e no Alto, com o cubo já capturado, o molhado reflete a cena
  const cubo = leve ? null : reflexoDaCena()
  if (cubo) {
    mat.defines = { ...(mat.defines ?? {}), MOLHADO_ENV: "" }
    u.uEnvChuva = { value: cubo.tex }; u.uEnvFlip = { value: cubo.flip }; u.uEnvK = { value: MOLHADO.cubo.mistura }
  }
  // o espelho de verdade (espelho3d.ts, só no Alto): os carros, os postes e as árvores na água
  if (espelho && !leve) { mat.defines = { ...(mat.defines ?? {}), MOLHADO_ESPELHO: "" }; Object.assign(u, espelho.uniforms) }
  // encadeado com o que o material já tinha (o ruído do chão, variacao-chao.ts): antes, este
  // remendo apagava qualquer outro
  const antes = mat.onBeforeCompile, chave = mat.customProgramCacheKey()
  mat.onBeforeCompile = (sh, r) => { antes.call(mat, sh, r); remendarShader(sh, u) }
  mat.customProgramCacheKey = () => `${chave}|asfalto-molhado${leve ? "-leve" : ""}${cubo ? "-cubo" : ""}${espelho && !leve ? "-espelho" : ""}`
  return { uniforms: u }
}

// ── a água parada: o mar do Litoral e o porto ────────────────────────────────────────────────

/** O relógio das marolas, comum a toda água (`ChuvaNaPista.quadro` anda com ele). */
export const TEMPO_AGUA = { value: 0 }
/** m por ladrilho das marolas, quanto elas entortam a normal e de onde até onde somem (o ruído não tem mipmap). */
export const AGUA = { ladrilho: 16, inclina: 0.3, some: [30, 160] as const, f0: 0.04 }

export const AGUA_FRAG = /* glsl */ `
uniform samplerCube uEnvAgua;
uniform float uEnvFlipAgua;
uniform float uForcaAgua;
uniform float uTAgua;
uniform sampler2D uRuidoAgua;
varying vec3 vMundoA;
`
export const AGUA_REFLEXO = /* glsl */ `
{
  vec3 Va = cameraPosition - vMundoA;
  float longe = length(Va);
  Va /= longe;
  vec2 q = vMundoA.xz * ${(1 / AGUA.ladrilho).toFixed(4)};
  vec2 m1 = texture2D(uRuidoAgua, q + uTAgua * vec2(0.021, 0.013)).rg;
  vec2 m2 = texture2D(uRuidoAgua, q * 2.3 + uTAgua * vec2(-0.017, 0.029)).rg;
  vec2 incl = (m1 - m2) * vec2(1.0, 0.35) * ${AGUA.inclina.toFixed(2)} * (1.0 - smoothstep(${AGUA.some[0].toFixed(1)}, ${AGUA.some[1].toFixed(1)}, longe));
  vec3 Na = normalize(vec3(incl.x, 1.0, incl.y));
  vec3 Ra = reflect(-Va, Na);
  float fr = ${AGUA.f0.toFixed(2)} + ${(1 - AGUA.f0).toFixed(2)} * pow(clamp(1.0 - dot(Va, Na), 0.0, 1.0), 5.0);
  vec3 env = textureCube(uEnvAgua, vec3(uEnvFlipAgua * Ra.x, abs(Ra.y), Ra.z)).rgb;
  outgoingLight = mix(outgoingLight, env, clamp(fr * uForcaAgua, 0.0, 1.0));
}
`

/**
 * Reflexo de Fresnel do cubo da cena e marolas num material de água, encadeado com o que ele já
 * tinha. Sem cubo capturado (Baixo), não mexe em nada e devolve null; senão, a textura do ruído
 * (quem chamou solta).
 */
export function refletirAgua(mat: MeshLambertMaterial, forca: number): DataTexture | null {
  const cubo = reflexoDaCena()
  if (!cubo) return null
  const ruido = texRuido()
  const u = { uEnvAgua: { value: cubo.tex }, uEnvFlipAgua: { value: cubo.flip }, uForcaAgua: { value: forca }, uTAgua: TEMPO_AGUA, uRuidoAgua: { value: ruido } }
  const antes = mat.onBeforeCompile, chave = mat.customProgramCacheKey(), O = MOLHADO_ONDE
  mat.onBeforeCompile = (sh, r) => {
    antes.call(mat, sh, r)
    Object.assign(sh.uniforms, u)
    sh.vertexShader = "varying vec3 vMundoA;\n" + sh.vertexShader.replace(O.vert, `${O.vert}\n  vMundoA = (modelMatrix * vec4(transformed, 1.0)).xyz;`)
    sh.fragmentShader = AGUA_FRAG + sh.fragmentShader.replace(O.saida, `${AGUA_REFLEXO}\n${O.saida}`)
  }
  mat.customProgramCacheKey = () => `${chave}|agua`
  mat.needsUpdate = true // a captura do cubo já compilou o material sem o reflexo
  return ruido
}

/**
 * As luzes paradas da cena, para o risco delas no molhado: os brilhos aditivos (Points) postos
 * direto na cena pelos cenários (postes, neon, lâmpadas, lanternas). Os que andam (faíscas, sinais,
 * fumaça) usam buffer dinâmico ou vão num grupo: ficam de fora. Um cenário pode também dar as dele
 * em `scene.userData.luzesDaRua` (8 números por luz: x, y, z do Three, y do chão, r, g, b, largura).
 */
export function luzesParadasDa(s: Scene, chao: (x: number, z: number) => number): number[] {
  const out: number[] = [], cor = new Color()
  const dadas = s.userData.luzesDaRua as ArrayLike<number> | undefined
  if (dadas) for (let k = 0; k < dadas.length; k++) out.push(dadas[k])
  for (const o of s.children) {
    if (!(o instanceof Points)) continue
    const m = o.material as PointsMaterial
    if (Array.isArray(m) || m.blending !== AdditiveBlending || !m.sizeAttenuation) continue
    const pos = o.geometry.getAttribute("position") as BufferAttribute | undefined
    if (!pos || pos.usage === DynamicDrawUsage) continue
    const cores = o.geometry.getAttribute("color") as BufferAttribute | undefined
    o.updateMatrixWorld()
    const e = o.matrixWorld.elements, f = (m.opacity ?? 1) * 0.9
    for (let k = 0; k < pos.count; k++) {
      const lx = pos.getX(k), ly = pos.getY(k), lz = pos.getZ(k)
      const x = e[0] * lx + e[4] * ly + e[8] * lz + e[12], y = e[1] * lx + e[5] * ly + e[9] * lz + e[13], z = e[2] * lx + e[6] * ly + e[10] * lz + e[14]
      const yc = chao(x, z)
      if (y - yc < 0.8) continue // luz no chão não risca o chão
      if (cores) cor.setRGB(cores.getX(k), cores.getY(k), cores.getZ(k))
      else cor.copy(m.color)
      out.push(x, y, z, yc, cor.r * f, cor.g * f, cor.b * f, 1)
    }
  }
  return out
}

/**
 * As luzes na chuva cuidam dos faróis desta cena (o halo deles vem de LuzesNaChuva): na chuva, no
 * "Vai chover" e nas pistas sempre molhadas. Aí render3d não monta os brilhos de antes (Points),
 * para não somar dois halos.
 */
export const luzesNaChuvaNa = (pista: string, molhavel: boolean) => molhavel || (MOLHADO.sempreMolhadas[pista] ?? 0) > 0

/** O que a chuva na pista precisa da cena (render3d). */
export interface PecasDaChuva {
  cena: Scene
  asfalto: MeshLambertMaterial | MeshPhongMaterial
  /** O material do asfalto é o do seco (Lambert). */
  seco: boolean
  amb: { zenite: number; horizonte: number; escuro?: boolean }
  pista: string
  /** O clima pode molhar a pista (chuva ou "Vai chover"). */
  molhavel: boolean
  leve: boolean
  /** A altura do chão no Three (x, z). */
  chao: (x: number, z: number) => number
  carro: Group
  def: CarroDef
  rivais: () => readonly Object3D[]
  defRivais: () => readonly CarroDef[]
  /** O que já cai (render3d) e o para-brisa que já existe (null sem chuva nem neve). */
  queda: () => Precipitacao | null
  parabrisa: () => ParaBrisaMolhado | null
  cockpit: Group
  vidro: Vidro | null
  sol: DirectionalLight
  ceu: Object3D
  /** O espelho da água (espelho3d.ts), no Alto com a pista molhada; senão nada. */
  espelho?: EspelhoMolhado | null
}

/** A noite de mentira da vitrine: o que ela mexeu, para devolver. */
interface Antes { luzes: [HemisphereLight | AmbientLight, number][]; fundo: Color | null; neblina: Color | null; ceu: boolean; reflexo: [Color, Color] }

/**
 * A chuva na pista: a película do asfalto, as luzes na chuva e os focos da chuva que cai. render3d
 * monta uma por cena (no seco também: a vitrine liga a chuva em qualquer prova) e chama `quadro`
 * depois de pôr a câmera, antes de desenhar.
 */
export class ChuvaNaPista {
  readonly asfalto: AsfaltoMolhado
  private luzes: LuzesNaChuva | null = null
  /** A água que os carros levantam (spray3d.ts), só no gráfico normal e só com a pista molhada de verdade. */
  private caudas: CaudasDeAgua | null = null
  private readonly ruidosDaAgua: DataTexture[] = []
  private readonly p: PecasDaChuva
  private t = 0
  /** A vitrine ("Chuva de verdade"): a chuva, o para-brisa e o facho dela, e a noite de mentira. */
  private vit: { queda: Precipitacao; parabrisa: ParaBrisaMolhado | null; facho: Group | null; antes: Antes | null } | null = null
  /** Os quatro carros mais perto da câmera (índice: -1 o jogador) e a distância², sem lista nova por quadro. */
  private readonly perto = [0, 0, 0, 0]
  private readonly pertoD = [0, 0, 0, 0]

  constructor(p: PecasDaChuva) {
    this.p = p
    this.asfalto = molharAsfalto(p.asfalto, p.seco, p.amb, p.leve, p.espelho ?? null)
    // o mar e o porto (os cenários marcam com `userData.agua` = a força): aqui o cubo já existe
    if (!p.leve) p.cena.traverse((o) => {
      const forca = o.userData.agua as number | undefined
      const ruido = forca ? refletirAgua((o as Mesh).material as MeshLambertMaterial, forca) : null
      if (ruido) this.ruidosDaAgua.push(ruido)
    })
    if (luzesNaChuvaNa(p.pista, p.molhavel)) this.montarLuzes()
    if (p.molhavel) this.montarCaudas()
  }

  private get sempre() { return MOLHADO.sempreMolhadas[this.p.pista] ?? 0 }
  get noite() { return !!this.p.amb.escuro || !!this.vit?.antes }
  /** As luzes na chuva (null antes de precisar): para o teste e a medição. */
  get luzesNaChuva() { return this.luzes }
  get caudasDeAgua() { return this.caudas }
  get naVitrine() { return !!this.vit }

  private montarCaudas() {
    if (this.caudas || this.p.leve) return
    this.caudas = new CaudasDeAgua(this.noite)
    this.p.cena.add(this.caudas.malha)
  }

  private montarLuzes() {
    if (this.luzes) return
    this.luzes = new LuzesNaChuva(luzesParadasDa(this.p.cena, this.p.chao), this.p.leve)
    this.p.cena.add(this.luzes.malha)
  }

  /**
   * A vitrine liga (ou desliga) a chuva por cima da prova, só no desenho: cai chuva, o asfalto
   * molha, o para-brisa ganha gotas e limpador e, se `noite`, o céu escurece e os faróis acendem.
   */
  forcar(ligar: boolean, noite = true) {
    const p = this.p
    if (!ligar) {
      const v = this.vit
      if (!v) return
      p.cena.remove(v.queda.obj); v.queda.destruir()
      if (v.parabrisa) { p.cockpit.remove(v.parabrisa.grupo); v.parabrisa.destruir() }
      if (v.facho) p.carro.remove(v.facho)
      if (v.antes) this.clarear(v.antes)
      const pb = p.parabrisa()
      if (pb) pb.grupo.visible = true
      this.vit = null
      return
    }
    if (this.vit) return
    this.montarLuzes()
    this.montarCaudas()
    const escurecer = noite && !p.amb.escuro
    const queda = new Precipitacao(p.cena, "chuva", noite, p.leve)
    // o para-brisa da prova (se ela tem chuva ou neve) fica escondido: o da vitrine é o de chuva
    let parabrisa: ParaBrisaMolhado | null = null
    if (p.vidro) { parabrisa = new ParaBrisaMolhado(p.vidro, false, noite, !p.leve); parabrisa.grupo.visible = true; p.cockpit.add(parabrisa.grupo) }
    const pb = p.parabrisa()
    if (pb) pb.grupo.visible = false
    let facho: Group | null = null
    if (escurecer) { facho = farois(p.def, false, false, lenteDe(p.carro)); p.carro.add(facho) }
    this.vit = { queda, parabrisa, facho, antes: escurecer ? this.escurecer() : null }
  }

  private escurecer(): Antes {
    const s = this.p.cena, k = MOLHADO.vitrine.noite, ua = this.asfalto.uniforms, alto = ua.uCeuAlto.value as Color, baixo = ua.uCeuBaixo.value as Color
    const antes: Antes = { luzes: [], fundo: null, neblina: null, ceu: this.p.ceu.visible, reflexo: [alto.clone(), baixo.clone()] }
    // o asfalto molhado reflete o céu da noite, não o do dia
    alto.setHex(MOLHADO.vitrine.fundo); baixo.setHex(MOLHADO.vitrine.fundo).multiplyScalar(1.6)
    if (ua.uEnvK) ua.uEnvK.value = 0 // o cubo foi tirado de dia
    for (const o of s.children) if (o instanceof HemisphereLight || o instanceof AmbientLight) { antes.luzes.push([o, o.intensity]); o.intensity *= k * 1.6 }
    if (s.background instanceof Color) { antes.fundo = s.background.clone(); s.background.setHex(MOLHADO.vitrine.fundo) }
    if (s.fog instanceof Fog) { antes.neblina = s.fog.color.clone(); s.fog.color.setHex(MOLHADO.vitrine.fundo) }
    this.p.ceu.visible = false
    return antes
  }

  private clarear(a: Antes) {
    const s = this.p.cena
    for (const [l, i] of a.luzes) l.intensity = i
    if (a.fundo && s.background instanceof Color) s.background.copy(a.fundo)
    if (a.neblina && s.fog instanceof Fog) s.fog.color.copy(a.neblina)
    this.p.ceu.visible = a.ceu
    if (this.asfalto.uniforms.uEnvK) this.asfalto.uniforms.uEnvK.value = MOLHADO.cubo.mistura
    ;(this.asfalto.uniforms.uCeuAlto.value as Color).copy(a.reflexo[0]); (this.asfalto.uniforms.uCeuBaixo.value as Color).copy(a.reflexo[1])
  }

  /**
   * Um quadro. `molhada` (0..1) e `forca` (0..1, quanto cai): os da pista (clima.ts), `coberto` no
   * túnel; `dentro`: a câmera no banco; `ar` o vento; `vel` (m/s) e `lateral` (m/s²) do carro, para
   * as gotas do para-brisa da vitrine.
   */
  quadro(dt: number, cam: Camera, molhada: number, forca: number, coberto: boolean, dentro: boolean, ar: { x: number; y: number }, vel: number, lateral: number) {
    const p = this.p, v = this.vit
    this.t += dt
    TEMPO_AGUA.value = (TEMPO_AGUA.value + dt) % 1000
    const molh = Math.max(molhada, this.sempre, v ? 1 : 0), cai = coberto ? 0 : v ? MOLHADO.vitrine.forca : forca
    const ua = this.asfalto.uniforms
    ua.uMolhado.value = molh; ua.uChuva.value = cai; ua.uT.value = this.t
    const noite = this.noite
    if (v?.antes) p.sol.intensity *= MOLHADO.vitrine.noite
    // as luzes na chuva: as paradas sempre; as dos carros de noite (faróis) e na chuva (lanternas)
    const L = this.luzes
    if (L) {
      L.comecar()
      // de dia, a luz de chuva das lanternas só no gráfico normal (no Leve não custa a chamada)
      const lanterna = noite ? 1 : molh > 0.05 && !p.leve ? 0.55 : 0
      const longe2 = LUZ_NA_CHUVA.carroLonge ** 2, c = cam.position
      if (noite || lanterna > 0) {
        if (p.carro.visible) L.carro(p.carro, p.def, noite, noite, lanterna)
        const rs = p.rivais(), defs = p.defRivais()
        for (let k = 0; k < rs.length; k++) {
          const g = rs[k]
          if (!g.visible) continue
          const d2 = (g.position.x - c.x) ** 2 + (g.position.z - c.z) ** 2
          if (d2 > longe2) continue
          L.carro(g, defs[k] ?? p.def, noite, noite && d2 < 60 * 60, lanterna)
        }
      }
      const u = L.uniforms
      u.uMolhado.value = molh; u.uChuva.value = cai; u.uT.value = this.t
      L.pronto()
    }
    // a água que os carros levantam: a pista molhada de verdade (a do clima ou a da vitrine)
    const C = this.caudas
    if (C) {
      const agua = Math.max(molhada, v ? 1 : 0), c = cam.position, longe2 = LUZ_NA_CHUVA.carroLonge ** 2
      C.comecar()
      if (agua > 0.05) {
        if (p.carro.visible && !dentro) C.carro(p.carro, p.def, vel, agua)
        const rs = p.rivais(), defs = p.defRivais()
        for (let k = 0; k < rs.length; k++) {
          const g = rs[k], vr = C.velocidade(g, dt)
          if (g.visible && (g.position.x - c.x) ** 2 + (g.position.z - c.z) ** 2 < longe2) C.carro(g, defs[k] ?? p.def, vr, agua)
        }
      }
      ;(C.uniforms.uCor.value as Vector3).fromArray(noite ? SPRAY3D.noite : SPRAY3D.dia)
      C.pronto(this.t)
    }
    // a chuva que cai: a da vitrine (a da prova some enquanto ela está ligada) ou a da prova
    let q = p.queda()
    if (v) {
      if (q) q.obj.visible = false
      q = v.queda
      q.atualizar(dt, cam.position, ar, MOLHADO.vitrine.forca, 1)
      q.obj.visible = !coberto
      if (v.parabrisa && p.cockpit.visible) v.parabrisa.atualizar(dt, MOLHADO.vitrine.forca, coberto, 1, vel, lateral)
    }
    if (q) {
      q.dentro = dentro
      if (noite) this.focar(q, cam)
      else q.apagarFocos(0)
    }
  }

  /** Os faróis dos quatro carros mais perto da câmera acendem a chuva (um foco por carro, no meio dos dois faróis). */
  private focar(q: Precipitacao, cam: Camera) {
    const p = this.p, c = cam.position
    this.nPerto = 0
    this.pesar(-1, p.carro, c.x, c.z)
    const rs = p.rivais()
    for (let k = 0; k < rs.length; k++) this.pesar(k, rs[k], c.x, c.z)
    const [r, g, b] = LUZ_NA_CHUVA.farol, cb = Math.cos(LUZ_NA_CHUVA.baixa), sb = Math.sin(LUZ_NA_CHUVA.baixa), P = this.perto
    for (let k = 0; k < this.nPerto; k++) {
      const o = P[k] < 0 ? p.carro : rs[P[k]], def = P[k] < 0 ? p.def : (p.defRivais()[P[k]] ?? p.def)
      const cs = Math.cos(o.rotation.y), sn = Math.sin(o.rotation.y), fx = def.comprimento / 2
      q.focar(k, o.position.x + fx * cs, o.position.y + 0.62, o.position.z - fx * sn, cs * cb, -sb, -sn * cb, r, g, b)
    }
    q.apagarFocos(this.nPerto)
  }
  private nPerto = 0

  /** Entra na lista dos quatro mais perto (ordenada pela distância²), se estiver a menos de 70 m. */
  private pesar(k: number, g: Object3D, cx: number, cz: number) {
    if (!g.visible) return
    const P = this.perto, D = this.pertoD, d = (g.position.x - cx) ** 2 + (g.position.z - cz) ** 2
    if (d > 70 * 70) return
    let j = Math.min(this.nPerto, P.length - 1)
    if (this.nPerto === P.length && d >= D[j]) return
    while (j > 0 && D[j - 1] > d) { P[j] = P[j - 1]; D[j] = D[j - 1]; j-- }
    P[j] = k; D[j] = d
    if (this.nPerto < P.length) this.nPerto++
  }

  destruir() {
    this.forcar(false)
    ;(this.asfalto.uniforms.uRuido.value as DataTexture).dispose()
    ;(this.asfalto.uniforms.uAneis.value as DataTexture).dispose()
    this.luzes?.destruir()
    this.caudas?.destruir()
    for (const t of this.ruidosDaAgua) t.dispose()
  }
}
