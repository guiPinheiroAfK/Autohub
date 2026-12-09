// AutoDash V4 — desenho 3D (Three.js, ADR 0016). Só lê o mundo; não muda a física.
//
// Eixos: a física é um plano (x, y) com y para a esquerda. No Three o "para cima"
// é y, então o ponto (x, y) vira (x, altura, -y) e a direção psi vira rotation.y = psi.
// A altura é a da pista (pista.ts `z`, relevo) ou a do terreno (terreno.ts) em volta.
import {
  AdditiveBlending, AmbientLight, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Color, ConeGeometry, MeshPhongMaterial, Matrix4,
  CylinderGeometry, DirectionalLight, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, Fog, Group, HemisphereLight,
  Euler, InstancedMesh, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, OrthographicCamera, PerspectiveCamera, Quaternion,
  PlaneGeometry, Points, PointsMaterial, RepeatWrapping, Sphere, Sprite, SpriteMaterial, Scene, SRGBColorSpace, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget, type Material,
} from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { forcaDaBatida, forcaDaRaspa } from "./bordas"
import { type Carro, type CarroDef, G, aderencia, escorrega, fracaoDoLimite, velocidade } from "./carro"
import { linhaGuardada, perfilGuardado } from "./linha"
import { montarArredores } from "./arredores"
import { type Ambiente, type Mancha, ambienteDe, direcaoDaSombra, malhaDeManchas, montarCenario, opacidadeDaSombra } from "./cenario"
import { lerHora, lerNevoa, misturar } from "./hora"
import { type Clima, climaDe, pocasDa } from "./clima"
import { Precipitacao, montarEstacao, quedaDo } from "./estacao3d"
import { acenderFreio, montarCarro, montarCockpit, orientarSombra, pintar, posarRodas } from "./modelo"
import { type NoPodio, PODIO, animarPodio, montarPodio } from "./podio"
import { VISUAL_PADRAO, type VisualCarro } from "./visual"
import { PASSO, type Pista, pontoLateral, projetar } from "./pista"
import { PIT, type Pit } from "./pit"
import { type Terreno, montarTerreno } from "./terreno"
import { DesenhoTransito } from "./trafego3d"
import { casaDaGrade } from "./rivais"
import { ARRANCADA, PISTA_ARRANCADA } from "./arrancada"
import { PISTA_RODOVIA, TRANSITO, type TipoVeiculo } from "./trafego"
import { type CenaArrancada, type EstadoArvore, montarArrancada, posarParaquedas } from "./cenario-arrancada"

const COR = {
  grama: 0x4f8a3c, asfalto: 0x5a5d63, linha: 0xf1f1f1, zebraA: 0xd92b2b, zebraB: 0xf4f4f4,
  muro: 0xd8d8d8, muroFaixa: 0x1d4ed8,
  tronco: 0x6b4423, copa: 0x2f6b2f, placa: 0xfacc15, marca: 0x111111,
}

/**
 * Altura do chão desenhado (asfalto e faixas até o muro, sem a espessura da zebra) no ponto
 * (x, y) da física, perto da amostra `dica`. A `faixa` liga a linha lateral de cada
 * amostra, na altura dela, à da amostra seguinte; por dentro da curva essas linhas se
 * apertam (a 13 m do centro de um grampo de 20 m, ficam a 35 cm uma da outra), então o
 * ponto anda `ao / (1 - lado·k)` amostras, não `ao`.
 */
export function alturaNaPista(p: Pista, x: number, y: number, dica = -1): number {
  const { i, lado } = projetar(p, x, y, dica), h = p.rumo[i]
  const ao = (x - p.x[i]) * Math.cos(h) + (y - p.y[i]) * Math.sin(h)
  const f = Math.max(-1, Math.min(1, (ao / PASSO) / Math.max(0.05, 1 - lado * p.k[i])))
  const j = (i + (f >= 0 ? 1 : -1) + p.n) % p.n
  return p.z[i] + (p.z[j] - p.z[i]) * Math.abs(f)
}

/** Faixa de triângulos ao longo da pista, entre dois afastamentos laterais. */
export function faixa(p: Pista, de: number, ate: number, altura: number, filtro?: (i: number) => boolean, cor?: (i: number) => number) {
  const pos: number[] = [], cores: number[] = [], idx: number[] = [], uv: number[] = []
  const c = new Color()
  let v = 0
  for (let i = 0; i < p.n; i++) {
    if (filtro && !filtro(i) && !filtro((i + 1) % p.n)) continue
    const j = (i + 1) % p.n
    const a = pontoLateral(p, i, de), b = pontoLateral(p, i, ate), a2 = pontoLateral(p, j, de), b2 = pontoLateral(p, j, ate)
    const h = altura + p.z[i], h2 = altura + p.z[j]
    pos.push(a.x, h, -a.y, b.x, h, -b.y, a2.x, h2, -a2.y, b2.x, h2, -b2.y)
    // em metros: a textura do asfalto repete a cada TEX_ASFALTO m (ver o material)
    uv.push(de, i, ate, i, de, i + 1, ate, i + 1)
    c.setHex(cor ? cor(i) : 0xffffff)
    for (let k = 0; k < 4; k++) cores.push(c.r, c.g, c.b)
    // a face aponta para cima com `de` < `ate`; do lado direito (afastamentos negativos,
    // de > ate) a ordem inverte, senão a faixa fica de costas e some (linha e zebra da direita)
    if (ate > de) idx.push(v, v + 2, v + 1, v + 1, v + 2, v + 3)
    else idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2)
    v += 4
  }
  const g = new BufferGeometry()
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute("color", new BufferAttribute(new Float32Array(cores), 3))
  g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/**
 * Texturas geradas num canvas (sem arquivo). Sem elas o chão era cor lisa e nada
 * passava pelo carro: 130 km/h parecia devagar e quem jogava chegava nas curvas
 * lentas com o dobro da velocidade (vídeo do playtest de 04/12).
 */
function textura(tam: number, pintar: (x: CanvasRenderingContext2D, aleatorio: () => number) => void, repete: number): CanvasTexture {
  const cv = document.createElement("canvas")
  cv.width = cv.height = tam
  const x = cv.getContext("2d")!
  let semente = 12345
  const aleatorio = () => ((semente = (semente * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
  pintar(x, aleatorio)
  const t = new CanvasTexture(cv)
  t.wrapS = t.wrapT = RepeatWrapping
  t.repeat.set(repete, repete)
  t.colorSpace = SRGBColorSpace
  return t
}

const TEX_ASFALTO = 6 // m por repetição

/** Brita: pedrinhas bege e cinza (a faixa usa uv em metros). */
const texBrita = () => textura(256, (x, a) => {
  x.fillStyle = "#d6c08f"; x.fillRect(0, 0, 256, 256)
  for (let k = 0; k < 9000; k++) {
    const g = a()
    x.fillStyle = g > 0.66 ? "#f0e2bf" : g > 0.33 ? "#a88f64" : "#c4ab7c"
    x.beginPath(); x.arc(a() * 256, a() * 256, 0.8 + a() * 1.8, 0, 7); x.fill()
  }
}, 1 / 4)

/** Faixa de texto (nome da pista no pórtico). */
function rotulo(texto: string): Mesh {
  const cv = document.createElement("canvas"); cv.width = 512; cv.height = 96
  const x = cv.getContext("2d")!
  x.fillStyle = "#111827"; x.fillRect(0, 0, 512, 96)
  x.fillStyle = "#f8fafc"; x.font = "bold 52px system-ui, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"
  x.fillText(texto, 256, 50, 490)
  return new Mesh(new PlaneGeometry(10, 1.9), new MeshBasicMaterial({ map: new CanvasTexture(cv), side: DoubleSide }))
}

/** Asfalto: grão miúdo e manchas, claro (a cor das faixas da pista multiplica por cima). */
const texAsfalto = () => textura(256, (x, a) => {
  x.fillStyle = "#d8d8d8"; x.fillRect(0, 0, 256, 256)
  for (let k = 0; k < 40; k++) { // manchas largas
    const g = 190 + a() * 50 | 0
    x.fillStyle = `rgba(${g},${g},${g},.35)`; x.beginPath(); x.arc(a() * 256, a() * 256, 10 + a() * 40, 0, 7); x.fill()
  }
  for (let k = 0; k < 9000; k++) { // grão
    const g = 130 + a() * 125 | 0
    x.fillStyle = `rgb(${g},${g},${g})`; x.fillRect(a() * 256, a() * 256, 1 + (a() > 0.8 ? 1 : 0), 1)
  }
}, 1 / TEX_ASFALTO)

/**
 * Tons da grama por estação: as duas faixas de corte, as manchas, os fios (escuro e claro, em
 * r,g,b com o verde variando) e pontinhos por cima (flores na primavera, folhas no outono).
 */
interface TonsGrama { faixas: [string, string]; manchas: [string, string]; fioEscuro: [number, number, number]; fioClaro: [number, number, number]; pontos?: string[] }
const GRAMA_DA: Record<Clima["estacao"], TonsGrama> = {
  verao: { faixas: ["#4c8a3a", "#5a9a44"], manchas: ["rgba(40,90,30,.18)", "rgba(120,170,80,.16)"], fioEscuro: [30, 80, 25], fioClaro: [140, 180, 90] },
  primavera: { faixas: ["#529a3c", "#62aa48"], manchas: ["rgba(50,110,35,.18)", "rgba(150,200,90,.18)"], fioEscuro: [35, 95, 30], fioClaro: [160, 205, 100], pontos: ["#ffffff", "#fde047", "#f9a8d4", "#f0abfc"] },
  outono: { faixas: ["#7f8a3e", "#8c9446"], manchas: ["rgba(120,90,30,.22)", "rgba(170,150,70,.2)"], fioEscuro: [90, 85, 30], fioClaro: [170, 160, 80], pontos: ["#c2410c", "#ea580c", "#d97706", "#b45309", "#991b1b"] },
  inverno: { faixas: ["#66704c", "#717a54"], manchas: ["rgba(80,80,60,.2)", "rgba(190,200,190,.14)"], fioEscuro: [70, 78, 50], fioClaro: [150, 160, 130] },
}

/** Grama: faixas de corte e tufos em duas escalas, nos tons da estação. */
const texGrama = (e: Clima["estacao"] = "verao") => textura(512, (x, a) => {
  const t = GRAMA_DA[e]
  for (let f = 0; f < 4; f++) { x.fillStyle = t.faixas[f % 2]; x.fillRect(0, f * 128, 512, 128) }
  for (let k = 0; k < 60; k++) {
    x.fillStyle = a() > 0.5 ? t.manchas[0] : t.manchas[1]
    x.beginPath(); x.arc(a() * 512, a() * 512, 15 + a() * 60, 0, 7); x.fill()
  }
  const [er, eg, eb] = t.fioEscuro, [cr, cg, cb] = t.fioClaro
  for (let k = 0; k < 14000; k++) {
    const v = a()
    x.fillStyle = v > 0.5 ? `rgba(${er},${eg + v * 60 | 0},${eb},.5)` : `rgba(${cr},${cg + v * 40 | 0},${cb},.35)`
    x.fillRect(a() * 512, a() * 512, 1, 2)
  }
  for (const [k, cor] of (t.pontos ?? []).entries()) {
    x.fillStyle = cor
    for (let q = 0; q < (e === "outono" ? 260 : 140) / (k + 1); q++) x.fillRect(a() * 512, a() * 512, e === "outono" ? 3 : 2, 2)
  }
}, 6000 / 24)

/**
 * Neve no chão (dono, 08/12: "neve com textura, não essas coisas que só deixam o mapa branco"):
 * ondas de neve que o vento deixa (uma face clara e a outra em sombra azul), buracos azulados,
 * chão aparecendo onde a camada é fina, capim seco furando a neve e o brilho dos cristais.
 * O vento sopra de um lado só: as ondas seguem a mesma direção, como na neve de verdade.
 */
const texNeve = () => textura(512, (x, a) => {
  const T = 512
  x.fillStyle = "#e6ebf1"; x.fillRect(0, 0, T, T)
  // relevo largo: manchas de luz e de sombra em duas escalas (repetidas nas bordas para emendar)
  const mancha = (cx: number, cy: number, r: number, cor: string) => {
    for (const dx of [-T, 0, T]) for (const dy of [-T, 0, T]) {
      const g = x.createRadialGradient(cx + dx, cy + dy, 0, cx + dx, cy + dy, r)
      g.addColorStop(0, cor); g.addColorStop(1, "rgba(0,0,0,0)")
      x.fillStyle = g; x.fillRect(cx + dx - r, cy + dy - r, 2 * r, 2 * r)
    }
  }
  for (let k = 0; k < 26; k++) mancha(a() * T, a() * T, 50 + a() * 110, a() > 0.45 ? "rgba(178,194,216,.45)" : "rgba(255,255,255,.7)")
  // chão aparecendo onde a camada é fina (terra e capim seco, meio coberto)
  for (let k = 0; k < 3; k++) {
    const cx = a() * T, cy = a() * T
    for (let q = 0; q < 18; q++) {
      x.fillStyle = a() > 0.5 ? "rgba(120,104,84,.2)" : "rgba(96,100,72,.18)"
      x.beginPath(); x.ellipse(cx + (a() - 0.5) * 60, cy + (a() - 0.5) * 30, 4 + a() * 12, 2 + a() * 5, 0.4, 0, 7); x.fill()
    }
  }
  // ondas do vento: arcos alongados, a crista clara e a sombra azul logo abaixo
  for (let k = 0; k < 55; k++) {
    const cx = a() * T, cy = a() * T, L = 14 + a() * 40, curva = (a() - 0.5) * 14, ang = (a() - 0.5) * 0.7
    x.save(); x.translate(cx, cy); x.rotate(ang); x.lineCap = "round"
    x.strokeStyle = "rgba(165,182,206,.32)"; x.lineWidth = 2 + a() * 3
    x.beginPath(); x.moveTo(-L, 2); x.quadraticCurveTo(0, 2 + curva, L, 2); x.stroke()
    x.strokeStyle = "rgba(255,255,255,.7)"; x.lineWidth = 1.5 + a() * 2
    x.beginPath(); x.moveTo(-L, 0); x.quadraticCurveTo(0, curva, L, 0); x.stroke()
    x.restore()
  }
  // capim seco furando a neve, em tufos
  for (let k = 0; k < 60; k++) {
    const cx = a() * T, cy = a() * T
    for (let f = 0; f < 6; f++) {
      x.strokeStyle = a() > 0.5 ? "rgba(140,120,80,.75)" : "rgba(100,92,60,.7)"; x.lineWidth = 1
      const bx = cx + (a() - 0.5) * 8
      x.beginPath(); x.moveTo(bx, cy); x.lineTo(bx + (a() - 0.5) * 5, cy - 3 - a() * 6); x.stroke()
    }
  }
  // grão: cristais brilhando e pontinhos de sombra
  for (let k = 0; k < 14000; k++) { const g = a(); x.fillStyle = g > 0.55 ? "rgba(255,255,255,.9)" : g > 0.1 ? "rgba(160,178,202,.35)" : "rgba(120,130,150,.4)"; x.fillRect(a() * T, a() * T, 1, 1) }
}, 6000 / 24)

/**
 * A faixa entre a pista e o muro na neve: neve pisada e lama de neve (cinza, marrom), marcas de
 * pneu e borrifo do asfalto. Quem passa perto vê que é a beira de uma estrada, não um lençol.
 */
const texLamaDeNeve = () => textura(512, (x, a) => {
  const T = 512
  x.fillStyle = "#c9ced5"; x.fillRect(0, 0, T, T)
  for (let k = 0; k < 90; k++) {
    x.fillStyle = a() > 0.55 ? "rgba(122,112,100,.28)" : a() > 0.3 ? "rgba(238,242,246,.55)" : "rgba(150,160,175,.35)"
    x.beginPath(); x.ellipse(a() * T, a() * T, 10 + a() * 50, 6 + a() * 22, a() * 3, 0, 7); x.fill()
  }
  // marcas de pneu ao longo da pista (na faixa, u é o lado e v anda com a pista: riscos em pé)
  for (let k = 0; k < 14; k++) {
    const u = a() * T, larg = 4 + a() * 3
    for (const d of [0, 16 + a() * 6]) {
      x.fillStyle = "rgba(90,88,86,.3)"; x.fillRect(u + d, 0, larg, T)
      x.fillStyle = "rgba(60,60,62,.22)"
      for (let q = 0; q < T; q += 5) x.fillRect(u + d + (a() - 0.5) * 1.5, q, larg, 2) // o desenho da banda
    }
  }
  for (let k = 0; k < 12000; k++) { const g = a(); x.fillStyle = g > 0.6 ? "rgba(250,252,255,.7)" : g > 0.2 ? "rgba(110,105,100,.35)" : "rgba(70,70,74,.4)"; x.fillRect(a() * T, a() * T, 1 + (a() > 0.85 ? 1 : 0), 1) }
}, 6000 / 24)

/** Concreto da cidade: placas de 4 m com junta, manchas e grão (a Rua do Porto). */
const texConcreto = () => textura(512, (x, a) => {
  x.fillStyle = "#8d8f94"; x.fillRect(0, 0, 512, 512)
  for (let k = 0; k < 50; k++) {
    x.fillStyle = a() > 0.5 ? "rgba(40,40,48,.16)" : "rgba(200,200,210,.10)"
    x.beginPath(); x.arc(a() * 512, a() * 512, 10 + a() * 50, 0, 7); x.fill()
  }
  for (let k = 0; k < 12000; k++) { const g = 100 + a() * 90 | 0; x.fillStyle = `rgba(${g},${g},${g + 6},.5)`; x.fillRect(a() * 512, a() * 512, 1, 1) }
  x.fillStyle = "rgba(30,30,36,.55)"
  for (let k = 0; k < 6; k++) { x.fillRect(k * 512 / 6, 0, 2, 512); x.fillRect(0, k * 512 / 6, 512, 2) }
}, 6000 / 24)

/** Restinga do Litoral: areia clara com tufos de capim e manchas de areia molhada. */
const texAreia = () => textura(512, (x, a) => {
  x.fillStyle = "#d9c193"; x.fillRect(0, 0, 512, 512)
  for (let k = 0; k < 60; k++) {
    x.fillStyle = a() > 0.6 ? "rgba(150,120,80,.16)" : "rgba(250,235,200,.18)"
    x.beginPath(); x.arc(a() * 512, a() * 512, 15 + a() * 60, 0, 7); x.fill()
  }
  for (let k = 0; k < 9000; k++) { const g = a(); x.fillStyle = g > 0.5 ? "rgba(255,244,214,.45)" : "rgba(150,122,82,.4)"; x.fillRect(a() * 512, a() * 512, 1, 1) }
  for (let k = 0; k < 90; k++) { // tufos de capim da restinga
    const cx = a() * 512, cy = a() * 512
    x.fillStyle = a() > 0.5 ? "rgba(96,122,56,.7)" : "rgba(130,146,70,.6)"
    for (let f = 0; f < 7; f++) x.fillRect(cx + (a() - 0.5) * 10, cy + (a() - 0.5) * 6, 1, 3 + a() * 4)
  }
}, 6000 / 24)

/** A poça: uma mancha de borda macia e irregular (o canal alfa faz a forma). */
function texPoca(): CanvasTexture {
  const cv = document.createElement("canvas"); cv.width = 128; cv.height = 64
  const x = cv.getContext("2d")!
  for (let k = 0; k < 6; k++) {
    const g = x.createRadialGradient(64 + (k - 2.5) * 12, 32 + Math.sin(k * 2.3) * 6, 2, 64 + (k - 2.5) * 12, 32, 22 + (k % 3) * 6)
    g.addColorStop(0, "rgba(255,255,255,.85)"); g.addColorStop(0.7, "rgba(255,255,255,.55)"); g.addColorStop(1, "rgba(255,255,255,0)")
    x.fillStyle = g; x.fillRect(0, 0, 128, 64)
  }
  return new CanvasTexture(cv)
}

/** A beira da pista na neve: neve compactada que vai sumindo para o meio (alfa do lado de dentro). */
function texBeiraDeNeve(): CanvasTexture {
  const cv = document.createElement("canvas"); cv.width = 64; cv.height = 64
  const x = cv.getContext("2d")!
  for (let k = 0; k < 900; k++) {
    const u = Math.random(), a = Math.random() * u * u
    x.fillStyle = `rgba(255,255,255,${a.toFixed(2)})`; x.fillRect(Math.random() * 64, u * 64, 2 + Math.random() * 4, 1 + Math.random() * 2)
  }
  const t = new CanvasTexture(cv); t.wrapS = t.wrapT = RepeatWrapping
  return t
}

/** Textura do chão de cada ambiente (cenario.ts `Ambiente.chao`). */
const TEX_CHAO: Record<Ambiente["chao"], () => CanvasTexture> = { grama: texGrama, concreto: texConcreto, areia: texAreia }

/** O chão do ambiente no clima: a neve cobre tudo; a grama segue a estação. */
function texDoChao(amb: Ambiente, c: Clima): () => CanvasTexture {
  if (c.tempo === "neve") return texNeve
  return amb.chao === "grama" ? () => texGrama(c.estacao) : TEX_CHAO[amb.chao]
}

/** Parede vertical ao longo de um afastamento lateral. */
function parede(p: Pista, lado: number, alt: number, cor: (i: number) => number, filtro?: (i: number) => boolean) {
  const pos: number[] = [], cores: number[] = [], idx: number[] = []
  const c = new Color()
  // o pé desce um metro para dentro do chão (no morro o terreno não deixa fresta embaixo) e
  // fica mais escuro até 50 cm do chão: a sombra de contato "assada" na cor (estudo 05, passo 3)
  const ALTURAS = [-1, 0.02, 0.5, alt], TOM = [0.42, 0.5, 1, 1], L = ALTURAS.length
  let v = 0
  for (let i = 0; i < p.n; i += 2) {
    if (filtro && !filtro(i)) continue
    const j = (i + 2) % p.n
    const a = pontoLateral(p, i, lado), b = pontoLateral(p, j, lado)
    const za = p.z[i], zb = p.z[j]
    c.setHex(cor(i))
    for (const [q, z] of [[a, za], [b, zb]] as const) for (let r = 0; r < L; r++) {
      pos.push(q.x, z + ALTURAS[r], -q.y)
      cores.push(c.r * TOM[r], c.g * TOM[r], c.b * TOM[r])
    }
    for (let r = 0; r < L - 1; r++) idx.push(v + r, v + L + r, v + r + 1, v + r + 1, v + L + r, v + L + r + 1)
    v += 2 * L
  }
  const g = new BufferGeometry()
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute("color", new BufferAttribute(new Float32Array(cores), 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/**
 * Sombra de contato no chão, ao pé do muro dos dois lados: uma faixa de 0,9 m que escurece
 * até o muro (cor por vértice com transparência). Uma malha, uma chamada (estudo 05, passo 3).
 */
function peDoMuro(p: Pista, opacidade: number): BufferGeometry {
  const pos: number[] = [], cores: number[] = [], idx: number[] = []
  let v = 0
  for (const lado of [-1, 1]) for (let i = 0; i < p.n; i += 2) {
    const j = (i + 2) % p.n
    for (const [k, d, a] of [[i, p.muro - 0.9, 0], [i, p.muro - 0.03, opacidade], [j, p.muro - 0.9, 0], [j, p.muro - 0.03, opacidade]] as const) {
      const q = pontoLateral(p, k, lado * d)
      pos.push(q.x, p.z[k] + 0.016, -q.y)
      cores.push(0.04, 0.06, 0.04, a)
    }
    idx.push(v, v + 2, v + 1, v + 1, v + 2, v + 3)
    v += 4
  }
  const g = new BufferGeometry()
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute("color", new BufferAttribute(new Float32Array(cores), 4))
  g.setIndex(idx)
  return g
}

/**
 * Faróis acesos à noite, sem luz de verdade (frentes 1 e 5): o facho é uma mancha aditiva no
 * chão à frente do carro e cada farol ganha um brilho (ponto aditivo). Filhos do carro, andam
 * com ele: 2 chamadas.
 */
function farois(def: CarroDef): Group {
  const cv = document.createElement("canvas"); cv.width = cv.height = 64
  const x = cv.getContext("2d")!, gr = x.createRadialGradient(32, 32, 0, 32, 32, 32)
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.4, "rgba(255,255,255,0.5)"); gr.addColorStop(1, "rgba(255,255,255,0)")
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64)
  const halo = new CanvasTexture(cv), g = new Group(), frente = def.comprimento / 2
  const facho = new Mesh(new CircleGeometry(1, 24).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: halo, color: 0xfff1c8, transparent: true, opacity: 0.32, blending: AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }))
  facho.scale.set(9, 1, 4.2); facho.position.set(frente + 7.5, 0.06, 0); facho.renderOrder = -1
  const pos = new Float32BufferAttribute([frente, 0.62, def.largura / 2 - 0.35, frente, 0.62, -(def.largura / 2 - 0.35)], 3)
  const pg = new BufferGeometry(); pg.setAttribute("position", pos)
  const brilho = new Points(pg, new PointsMaterial({ map: halo, color: 0xfff6dc, size: 1.6, sizeAttenuation: true, transparent: true, opacity: 0.9, blending: AdditiveBlending, depthWrite: false }))
  brilho.frustumCulled = facho.frustumCulled = false
  g.add(facho, brilho)
  return g
}

/** Placa de distância (150, 100, 50) antes de uma curva. */
function placa(texto: string): Mesh {
  const cv = document.createElement("canvas")
  cv.width = 128; cv.height = 96
  const x = cv.getContext("2d")!
  x.fillStyle = "#fff"; x.fillRect(0, 0, 128, 96)
  x.strokeStyle = "#111"; x.lineWidth = 8; x.strokeRect(4, 4, 120, 88)
  x.fillStyle = "#111"; x.font = "bold 56px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"
  x.fillText(texto, 64, 52)
  const m = new Mesh(new PlaneGeometry(1.6, 1.2), new MeshBasicMaterial({ map: new CanvasTexture(cv), side: DoubleSide }))
  return m
}

/** Suspensão só de desenho: quanto a carroceria inclina por g e a mola que a leva até lá. */
// rolagem 4°/g → 2,5°/g (08/12): carro esportivo rola uns 1,5–3°/g; com 4° parecia um sedã mole
const SUSPENSAO = { rolagemPorG: 2.5 * Math.PI / 180, arfagemPorG: 2.2 * Math.PI / 180, mola: 11, amortece: 0.45 }


const MARCAS = 2400 // quadriláteros de marca de pneu (anel)

/**
 * Emoção (rodada 5: "a emoção ainda não existe"). Só desenho: nada disto mexe na física.
 * - tremor: a câmera vibra com a velocidade, muito mais na zebra e na grama, e leva
 *   um tranco na batida;
 * - campo de visão abre com a velocidade (a pista "corre" mais nas bordas);
 * - fumaça sai das rodas de trás quando o pneu escorrega ou patina;
 * - a câmera segue a direção do carro mais devagar, para o carro girar na tela quando
 *   se vira (antes ele ficava sempre reto no meio e a curva parecia não acontecer);
 * - as rodas da frente aparecem viradas pela fração da curva no limite (`rodaNoLimite`
 *   na curva mais fechada que o pneu aguenta), não pelo ângulo real: com a direção
 *   assistida o ângulo certo é pequeno (4° a 6° em alta) e some na tela.
 */
/** Ângulo das rodas da frente no desenho (rad). */
const rodaNaTela = (c: Carro) => Math.max(-0.6, Math.min(0.6, fracaoDoLimite(c) * EMOCAO.rodaNoLimite))

/**
 * Câmera do capô (C). O dono controla melhor por ela (05/12), mas "não vê a pista à
 * frente": antes ficava a 1,15 m olhando reto pelo nariz para 30 m à frente, e na curva
 * a pista sumia para o lado. Agora fica mais alta, mira um pouco para baixo e mais longe,
 * abre mais o campo de visão e vira a "cabeça" para dentro da curva, como o piloto olha
 * a tangência: o giro do carro em `cabeca` s, no máximo `cabecaMax` rad.
 */
/**
 * Câmeras de dentro e de fora (05/12, pedido do dono): `dentro` é o banco do motorista
 * (modo 3, vai junto com o chassi: rola, mergulha e sobe a rampa); `tras` é segurar Tab,
 * na frente do carro olhando para ele; `re` liga sozinha com a ré, alta, na frente,
 * mirando atrás do carro. O retrovisor desenha o que fica atrás numa faixa no alto da
 * tela (fração da largura), com ângulo aberto para mostrar os lados.
 */
const VISTA = {
  dentro: { fov: 72, olhaBaixo: 0.04, tremor: 0.5 },
  tras: { dist: 6, alto: 1.5, mira: 0, miraAlto: 0.7, fov: 62 },
  re: { dist: 6.5, alto: 3.6, mira: -7, miraAlto: 0.3, fov: 62 },
  // `cada`: o espelho é redesenhado a cada 2 quadros (no outro fica a imagem anterior);
  // `longe`/`miudo`: na passada dele some o que tem raio < 25 m e está a mais de 300 m.
  // Baixar o `far` para 300 m tirava mais chamadas, mas apagava os morros (16% dos
  // pixels do espelho); assim muda 0,02% (estudos-v5/04-otimizacao.md, passo 2).
  retrovisor: { largura: 0.3, topo: 0.012, fov: 18, aspecto: 4, px: 512, alto: 1.15, borda: 3, cada: 2, longe: 300, miudo: 25 },
}

const CAPO = { alto: 1.4, olhaM: 38, olhaY: 0.45, fovExtra: 8, cabeca: 0.35, cabecaMax: 0.3, segue: 4, rampa: 0.5 }

const EMOCAO = {
  tremorVel: 0.006, tremorZebra: 0.09, tremorGrama: 0.13, tremorBatida: 0.05, // m
  fovBase: 60, fovPorKmh: 0.07, fovMax: 18,
  // a câmera mira para onde o carro anda (não para onde ele aponta) e gira devagar:
  // na curva o carro aparece virado para dentro, de lado, com as rodas esterçadas
  // (vídeo de referência do dono, Roblox GT3: ~20–25° na tela; a V4 mostrava 6–16°)
  segueRumo: 1.5, segueDeriva: 1, inclina: 0.035, // rad de rolagem da câmera por g lateral
  rodaNoLimite: 0.45, // rad desenhados com a roda no limite (~26°)
  fumaca: 220, fumacaVida: 1.6, fumacaTam: 2.4,
  // muro: tremor contínuo raspando e faíscas no canto que encosta
  tremorRaspa: 0.05, faiscas: 96, faiscaVida: 0.35, faiscaTam: 0.3, faiscaPorS: 260,
}

/**
 * Linha de corrida pintada na pista. A cor diz o que fazer agora, pela velocidade
 * de quem joga: verde dá para ir, amarelo é frear logo, vermelho é frear já (a freada
 * que falta para chegar à velocidade daquele trecho passa do que o pneu dá). Some
 * atrás do carro e esmaece longe.
 */
// vermelho a 60% da freada possível: sobra margem para o tempo de reação (no vídeo da
// rodada 5, com o vermelho a 85%, quem freava no vermelho ainda entrava rápido)
// `fator`: fração da aderência na velocidade de cada trecho. 0,92 sem vento passava limpo;
// com o vento do jogo o piloto dos testes a 92% (e até a 89%) escapava de frente no
// Curvão com vento a favor (a asa perde carga). A 88% fez 8 voltas limpas.
const LINHA = { largura: 1.3, alcance: 380, some: 260, freadaBoa: 0.35, freadaLimite: 0.6, fator: 0.88 }

export class Cena3D {
  readonly renderer: WebGLRenderer
  readonly scene = new Scene()
  readonly camera = new PerspectiveCamera(62, 16 / 9, 0.3, 2500)
  private carro: Group
  private fantasma: Group
  private marcas: BufferGeometry
  private marcaIdx = 0
  private linhaCor!: BufferAttribute
  private linhaVel!: Float64Array // m/s alvo em cada metro da linha
  private linhaMesh!: Mesh
  linhaVisivel = true
  // emoção: o chão sob as rodas e a batida do quadro (vêm do jogo, em sentir())
  private zebra = 0; private grama = 0; private tranco = 0; private tempo = 0
  private panoCam = 0 // 0..1: o paraquedas aberto afasta a câmera de trás
  private fumaca!: Points
  private fumacaVida = new Float32Array(EMOCAO.fumaca)
  private fumacaTom = new Float32Array(EMOCAO.fumaca * 3) // cinza da fumaça ou bege da poeira de brita
  private brita = 0
  private fumacaVel = new Float32Array(EMOCAO.fumaca * 3)
  private fumacaIdx = 0
  private fumacaSobra = 0
  private faiscas!: Points
  private faiscaVida = new Float32Array(EMOCAO.faiscas)
  private faiscaVel = new Float32Array(EMOCAO.faiscas * 3)
  private faiscaIdx = 0
  private faiscaSobra = 0
  private raspa = 0 // 0..1 raspando no muro neste quadro
  private batidaNova = 0 // 0..1 da batida ainda não transformada em faísca
  private contatoMuro: { x: number; y: number } | null = null
  private ultimaRoda: ({ x: number; y: number; z: number } | null)[] = [null, null]
  private camRumo = 0
  private olhar = 0 // câmera do capô: quanto a "cabeça" já virou para dentro da curva (rad)
  private camPos = new Vector3()
  // estado da suspensão de desenho (ângulo e rapidez) e das acelerações suavizadas da câmera
  private rol = 0; private rolV = 0; private arf = 0; private arfV = 0
  private axS = 0; private ayS = 0
  private giroRoda = 0
  private marchaAntes = 1; private chama = 0 // estouro do escapamento na redução (s restantes)
  modoCamera = 0 // 0 atrás, 1 capô, 2 longe, 3 dentro
  olharTras = false // Tab segurado: vê o carro de frente
  retrovisorLigado = true
  private cockpit: Group
  private retro = new PerspectiveCamera(VISTA.retrovisor.fov, VISTA.retrovisor.aspecto, 0.3, 900)
  private retroAlvo = new WebGLRenderTarget(VISTA.retrovisor.px, VISTA.retrovisor.px / VISTA.retrovisor.aspecto)
  private retroCena = new Scene()
  private retroCam = new OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private retroQuadro = 0
  private retroValido = false // a textura tem uma imagem recente (senão redesenha já)
  /** Peças paradas e pequenas do cenário (centro e raio no mundo), para o espelho pular as longe. */
  private miudos: { o: Object3D; x: number; y: number; z: number; r: number }[] = []
  private escondidos: Object3D[] = []
  private tela = new Vector2()
  private q = new Quaternion(); private qv = new Quaternion(); private eu = new Euler()
  private v3 = new Vector3()
  escala = 1     // resolução interna (cai sozinha se o quadro pesar)
  private pista: Pista
  private ceu: Mesh
  private def: CarroDef
  private rivais: Group[] = []
  private podio: Group | null = null // pódio depois da bandeirada (podio.ts)
  private podioT = 0
  /** O trânsito (trafego3d.ts): duas malhas instanciadas para todos os carros de rua. */
  private transito: DesenhoTransito | null = null
  private poseTransito = new Group()
  private giroTransito: number[] = []
  private bandeiras: Mesh[]
  private ar = { x: 0, y: 0 }
  private luzes: MeshBasicMaterial[] = []
  private terreno: Terreno
  private dicaFantasma = -1
  private sol: readonly [number, number, number] // posição do sol: a sombra dos carros cai para longe dele
  /** O desenho da reta de arrancada (árvore, placares), só nela. */
  private arrancada: CenaArrancada | null = null

  /** O que cai do céu perto da câmera (estacao3d.ts), quando o clima tem. */
  private queda: Precipitacao | null = null
  /**
   * A pit lane (pit.ts): o asfalto na faixa de grama da reta dos boxes, a mureta entre as
   * linhas do limitador, as duas linhas brancas e o box amarelo onde o carro para.
   */
  private pitLane(s: Scene, p: Pista, pit: Pit, asfalto: MeshLambertMaterial | MeshPhongMaterial, vc: <M extends MeshLambertMaterial | MeshBasicMaterial | MeshPhongMaterial>(m: M) => M) {
    const passo = p.comprimento / p.n, sDe = (i: number) => i * passo
    const no = (a: number, b: number) => (i: number) => sDe(i) >= a && sDe(i) <= b
    const L = pit.lado, fora = p.muro - 0.4
    // o mesmo tom do asfalto da pista (a textura sozinha, sem a cor por vértice, sai clara)
    const tom = (i: number) => (Math.floor(i / 6) % 2 ? 0x6e7177 : 0x686b71)
    s.add(new Mesh(faixa(p, L * p.meia, L * fora, 0.006, no(pit.entra, pit.sai), tom), asfalto))
    // borda branca da pit lane e linha tracejada da entrada e da saída (o caminho em diagonal)
    const branco = new MeshBasicMaterial({ color: COR.linha })
    s.add(new Mesh(faixa(p, L * (fora - 0.25), L * (fora - 0.05), 0.02, no(pit.entra, pit.sai)), branco))
    const tracejado = (a: number, b: number) => (i: number) => no(a, b)(i) && Math.floor(i / 3) % 2 === 0
    for (const [a, b] of [[pit.entra, pit.limita], [pit.libera, pit.sai]]) {
      const dentroDe = (i: number) => {
        // a borda da pit lane vem da beira da pista até a mureta (entrada) e volta (saída)
        const k = Math.max(0, Math.min(1, (sDe(i) - a) / (b - a)))
        return p.meia + (a === pit.entra ? k : 1 - k) * (pit.mureta - p.meia)
      }
      const geo = faixa(p, L * p.meia, L * (p.meia + 0.2), 0.022, tracejado(a, b))
      // puxa cada ponto da linha para a borda inclinada: a faixa sai reta e é deslocada por amostra
      const pos = geo.getAttribute("position")
      for (let v = 0; v < pos.count; v++) {
        const x = pos.getX(v), z = -pos.getZ(v)
        const pr = projetar(p, x, z), alvo = dentroDe(pr.i) - p.meia
        const nx = -Math.sin(p.rumo[pr.i]) * L, ny = Math.cos(p.rumo[pr.i]) * L
        pos.setX(v, x + nx * alvo); pos.setZ(v, -(z + ny * alvo))
      }
      s.add(new Mesh(geo, branco))
    }
    // linhas do limitador (de lado a lado da pit lane) e o box
    for (const lin of [pit.limita, pit.libera]) s.add(new Mesh(faixa(p, L * pit.dentro, L * fora, 0.024, no(lin - 0.6, lin + 0.6)), branco))
    s.add(new Mesh(faixa(p, L * (pit.dentro + 0.5), L * (fora - 0.6), 0.02, no(pit.box - PIT.folgaBox, pit.box + PIT.folgaBox)), new MeshBasicMaterial({ color: 0xf5c518 })))
    s.add(new Mesh(faixa(p, L * (pit.dentro + 0.9), L * (fora - 1), 0.024, no(pit.box - PIT.folgaBox + 0.6, pit.box + PIT.folgaBox - 0.6), tom), asfalto))
    // mureta: concreto com faixas vermelhas e brancas, baixa (o carro vê por cima)
    s.add(new Mesh(parede(p, L * (pit.mureta - PIT.meiaMureta), 0.85, (i) => (Math.floor(i / 4) % 2 ? 0xd92b2b : 0xeef0f2), no(pit.limita, pit.libera - 2)), vc(new MeshLambertMaterial({ side: DoubleSide }))))
    s.add(new Mesh(parede(p, L * (pit.mureta + PIT.meiaMureta), 0.85, () => 0xc9cdd3, no(pit.limita, pit.libera - 2)), vc(new MeshLambertMaterial({ side: DoubleSide }))))
  }

  /** Neve: os pinheiros ganham neve nos galhos (arvores). */
  private nevando = false
  /** Chuva ou neve: as rodas levantam água ou neve (spray) andando rápido. */
  private spray: [number, number, number] | null = null

  constructor(canvas: HTMLCanvasElement, pista: Pista, def: CarroDef, visual: VisualCarro = VISUAL_PADRAO, clima: Clima = climaDe()) {
    this.pista = pista
    this.def = def
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
    // a hora e a névoa do lobby (hora.ts): só desenho, lidas ao montar a cena
    const s = this.scene, amb = ambienteDe(pista, lerHora(), lerNevoa(), clima)
    s.background = new Color(amb.horizonte)
    s.fog = new Fog(amb.horizonte, amb.neblina[0], amb.neblina[1])
    s.add(new HemisphereLight(amb.ceuLuz, amb.chaoLuz, amb.hemisferio), new AmbientLight(0xffffff, amb.ambiente))
    const sol = new DirectionalLight(amb.sol.cor, amb.sol.forca); sol.position.set(...amb.sol.pos); s.add(sol)
    this.sol = amb.sol.pos

    // chão, asfalto, linhas, zebras, muro
    const aniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy())
    this.nevando = clima.tempo === "neve"
    const texChao = texDoChao(amb, clima)
    const grama = texChao(); grama.anisotropy = aniso
    // com relevo, o terreno em volta acompanha a pista e o plano fica embaixo, no horizonte
    this.terreno = montarTerreno(pista, grama, amb.vales?.(pista) ?? [])
    // a neve devolve quase toda a luz: com o sol fraco do céu fechado ficava cinza-barro; um
    // brilho próprio (a mesma textura) a deixa branca sem apagar o relevo pintado
    const brilhoDaNeve = (m: MeshLambertMaterial) => { if (clima.tempo === "neve") { m.emissive.setHex(0x8a919b); m.emissiveMap = m.map } return m }
    const chao = new Mesh(new PlaneGeometry(6000, 6000), brilhoDaNeve(new MeshLambertMaterial({ map: grama })))
    chao.rotation.x = -Math.PI / 2; chao.position.y = this.terreno.malha ? this.terreno.base - 0.05 : -0.03
    // centrado na pista (pista longa passava de ~1,7 km da largada e a borda aparecia na
    // névoa; estudo 11-pistas-longas.md), andando em múltiplos do ladrilho de 24 m para a
    // textura seguir alinhada com a do terreno
    const centro = (a: Float64Array) => { let lo = Infinity, hi = -Infinity; for (const v of a) { lo = Math.min(lo, v); hi = Math.max(hi, v) } return Math.round((lo + hi) / 2 / 24) * 24 }
    chao.position.x = centro(pista.x); chao.position.z = -centro(pista.y)
    s.add(chao)
    if (this.terreno.malha) {
      brilhoDaNeve(this.terreno.malha.material as MeshLambertMaterial)
      s.add(this.terreno.malha)
      // com relevo, a grama até o muro anda junto com a pista (o terreno, de malha mais
      // grossa, fica um palmo abaixo e não fura o chão nos grampos)
      const gramaFaixa = (clima.tempo === "neve" ? texLamaDeNeve : texChao)(); gramaFaixa.anisotropy = aniso; gramaFaixa.repeat.set(1 / 24, 1 / 24)
      for (const lado of [-1, 1]) s.add(new Mesh(faixa(pista, lado * pista.meia, lado * (pista.muro + 0.3), -0.01), new MeshLambertMaterial({ map: gramaFaixa })))
    } else if (clima.tempo === "neve") {
      // sem relevo a grama até o muro é o plano; na neve ela vira a lama pisada da beira
      const lama = texLamaDeNeve(); lama.anisotropy = aniso; lama.repeat.set(1 / 24, 1 / 24)
      for (const lado of [-1, 1]) s.add(new Mesh(faixa(pista, lado * pista.meia, lado * (pista.muro + 0.3), -0.008), new MeshLambertMaterial({ map: lama })))
    }
    const vc = <M extends MeshLambertMaterial | MeshBasicMaterial | MeshPhongMaterial>(m: M) => { m.vertexColors = true; return m }
    const m = pista.meia
    const asfalto = texAsfalto(); asfalto.anisotropy = aniso
    // molhado: mais escuro e com brilho (o sol baixo da chuva risca o asfalto); na neve, um
    // cinza pisado com a beira branca de neve compactada
    const matAsfalto = clima.tempo === "chuva"
      ? vc(new MeshPhongMaterial({ map: asfalto, color: 0x80868e, shininess: 80, specular: 0x5a6068 }))
      : vc(new MeshLambertMaterial({ map: asfalto, color: clima.tempo === "neve" ? 0xb4b9c0 : 0xffffff }))
    s.add(new Mesh(faixa(pista, -m, m, 0, undefined, (i) => (Math.floor(i / 6) % 2 ? 0x6e7177 : 0x686b71)), matAsfalto))
    if (clima.tempo === "chuva" || clima.tempo === "neve") this.pocas(s, pista, amb.horizonte, clima.tempo === "neve")
    if (clima.tempo === "neve") {
      const beira = new MeshBasicMaterial({ map: texBeiraDeNeve(), transparent: true, depthWrite: false, color: 0xe8edf2 })
      for (const lado of [-1, 1]) s.add(new Mesh(faixa(pista, lado * (m - 1.1), lado * (m + 0.02), 0.018), beira))
    }
    for (const lado of [-1, 1]) {
      s.add(new Mesh(faixa(pista, lado * (m - 0.35), lado * (m - 0.15), 0.01), new MeshBasicMaterial({ color: COR.linha })))
      // zebra nas curvas: por dentro e por fora, 3 m de cada cor
      const naCurva = (i: number) => Math.abs(pista.k[i]) > 1 / 400
      s.add(new Mesh(faixa(pista, lado * m, lado * (m + 1.1), 0.015, naCurva, (i) => (Math.floor(i / 3) % 2 ? COR.zebraA : COR.zebraB)), vc(new MeshLambertMaterial())))
      // caixa de brita por fora das curvas que a pista pede, do fim da zebra até o muro
      if (pista.brita.some((b) => b === lado)) {
        const brita = texBrita(); brita.anisotropy = aniso
        s.add(new Mesh(faixa(pista, lado * (m + 1.1), lado * (pista.muro - 0.2), 0.012, (i) => pista.brita[i] === lado), new MeshLambertMaterial({ map: brita })))
      }
      const [muroA, muroB] = amb.muro ?? [COR.muro, COR.muroFaixa]
      s.add(new Mesh(parede(pista, lado * pista.muro, 0.9, (i) => (Math.floor(i / 8) % 2 ? muroA : muroB)), vc(new MeshLambertMaterial({ side: DoubleSide }))))
    }
    if (pista.pit) this.pitLane(s, pista, pista.pit, matAsfalto, vc)
    // a reta de arrancada tem o desenho dela (cenario-arrancada.ts): sem o quadriculado, o pórtico e as placas de freada
    const naArrancada = pista.def.id === PISTA_ARRANCADA.id, naRodovia = pista.def.id === PISTA_RODOVIA.id
    if (naArrancada) this.arrancada = montarArrancada(s, pista)
    if (naRodovia) this.pintarRodovia(s)
    // largada: quadriculado
    // deitada, atravessando a pista e inclinada com a rampa (reta, ficava meio enterrada na Serra)
    if (!naArrancada && !naRodovia) {
      const gLarg = new PlaneGeometry(2.4, pista.def.largura).rotateX(-Math.PI / 2).rotateZ(Math.atan(pista.inclina[0]))
      const larg = new Mesh(gLarg, new MeshBasicMaterial({ map: quadriculado() }))
      larg.rotation.y = pista.rumo[0]
      larg.position.set(pista.x[0], pista.z[0] + 0.02, -pista.y[0])
      s.add(larg)
    }
    // grade de largada pintada (dono, 08/12: "falta marcações de grid na pista"): uma caixa por
    // casa da corrida (rivais.ts, casaDaGrade), aberta para trás, com a linha na frente do bico.
    // Na reta de arrancada e no Pátio não tem grade.
    if (!naArrancada && !naRodovia && pista.def.id !== "patio-drift" && pista.def.id !== "parque-drift") s.add(gradePintada(pista))
    // placas de freada por fora de cada curva fechada
    for (const c of naArrancada || naRodovia ? [] : pista.curvas) {
      if (c.raio > 120 || c.nome.endsWith("(saída)")) continue
      for (const d of [150, 100, 50]) {
        const i = (c.ini - d + pista.n) % pista.n
        // na rua o muro fica a 7 m: a placa vai para a calçada, à frente dele
        const q = pontoLateral(pista, i, -c.lado * Math.min(m + 2.2, pista.muro - 0.7))
        const pl = placa(String(d))
        pl.position.set(q.x, pista.z[i] + 1.2, -q.y)
        pl.rotation.y = pista.rumo[i] - Math.PI / 2 // de frente para quem chega
        s.add(pl)
      }
    }
    const cen = montarCenario(s, pista, this.terreno.altura, amb)
    this.ceu = cen.ceu; this.bandeiras = cen.bandeiras
    // placas no muro, arquibancadas nas curvas lentas, tendas e postos de fiscal (arredores.ts)
    const arredor = montarArredores(s, pista, amb, this.terreno.altura, cen.evitar)
    // a estação: bonecos e montes de neve, folhas caídas, canteiros (estacao3d.ts)
    const daEstacao = montarEstacao(s, pista, clima, this.terreno.altura, (x, y) => cen.evitar(x, y) || arredor(x, y))
    const evitar = (x: number, y: number) => cen.evitar(x, y) || arredor(x, y) || daEstacao(x, y)
    this.arvores(s, amb.arvores, amb.copa, evitar, amb.alcanceArvores, cen.manchas, amb.sol.pos, amb.arvore, amb.copas)
    const queda = quedaDo(clima)
    if (queda) this.queda = new Precipitacao(s, queda, !!amb.escuro)
    if (clima.tempo === "chuva") this.spray = [0.78, 0.8, 0.84]
    if (clima.tempo === "neve") this.spray = [0.95, 0.96, 0.98]
    // sombras pintadas (estudo 05, passos 2 e 3): árvores, pneus e passarela numa malha só,
    // e a faixa escura ao pé do muro em outra (sem shadow map)
    const opac = opacidadeDaSombra(amb)
    if (cen.manchas.length) s.add(malhaDeManchas(cen.manchas, opac))
    const pe = new Mesh(peDoMuro(pista, Math.min(0.5, opac * 0.9)), new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 }))
    pe.renderOrder = -1
    s.add(pe)
    if (!naArrancada && !naRodovia) this.portico(s)

    // marcas de pneu (anel de quadriláteros, preenchido conforme o carro escorrega)
    this.marcas = new BufferGeometry()
    const pos = new Float32Array(MARCAS * 4 * 3)
    this.marcas.setAttribute("position", new BufferAttribute(pos, 3).setUsage(DynamicDrawUsage))
    const idx: number[] = []
    for (let q = 0; q < MARCAS; q++) idx.push(q * 4, q * 4 + 2, q * 4 + 1, q * 4 + 1, q * 4 + 2, q * 4 + 3)
    this.marcas.setIndex(idx)
    const mm = new Mesh(this.marcas, new MeshBasicMaterial({ color: COR.marca, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }))
    mm.frustumCulled = false
    mm.renderOrder = -1 // no chão, antes da sombra dos carros
    s.add(mm)

    this.montarLinha(def)
    this.montarFumaca(s)
    this.montarFaiscas(s)

    this.fantasma = montarCarro(def, VISUAL_PADRAO, "fantasma"); this.fantasma.visible = false
    this.carro = montarCarro(def, visual, "jogador")
    if (amb.escuro) this.carro.add(farois(def)) // à noite, o facho dos faróis no chão (estudo 01, mais vida)
    this.cockpit = montarCockpit(def); this.cockpit.visible = false
    ;(this.carro.userData.chassi as Group).add(this.cockpit)
    // retrovisor: a imagem de trás num quadro preto, espelhada (o que está à esquerda fica à esquerda)
    this.retroAlvo.texture.colorSpace = SRGBColorSpace
    this.retroAlvo.texture.repeat.x = -1; this.retroAlvo.texture.offset.x = 1
    const bordaRetro = new Mesh(new PlaneGeometry(2, 2), new MeshBasicMaterial({ color: 0x0b0b0c }))
    const espelho = new Mesh(new PlaneGeometry(2, 2), new MeshBasicMaterial({ map: this.retroAlvo.texture })); espelho.position.z = -0.1
    bordaRetro.position.z = -0.5
    this.retroCena.add(bordaRetro, espelho)
    this.retroCena.userData.espelho = espelho
    this.acharMiudos()
    s.add(this.fantasma, this.carro)
  }

  /** Lista o cenário parado e pequeno (antes de entrarem carros, linha e partículas). */
  private acharMiudos() {
    const s = this.scene, esfera = new Sphere()
    s.updateMatrixWorld(true)
    s.traverse((o) => {
      const m = o as Mesh
      if (!(m.isMesh || (o as Sprite).isSprite) || (o as InstancedMesh).isInstancedMesh || !o.frustumCulled || o === this.ceu || o === this.linhaMesh) return
      const g = m.geometry
      if (!g.boundingSphere) g.computeBoundingSphere()
      esfera.copy(g.boundingSphere!).applyMatrix4(o.matrixWorld)
      if (esfera.radius < VISTA.retrovisor.miudo) this.miudos.push({ o, x: esfera.center.x, y: esfera.center.y, z: esfera.center.z, r: esfera.radius })
    })
  }

  private montarLinha(def: CarroDef) {
    const p = this.pista, t = linhaGuardada(p), N = p.n
    this.linhaVel = perfilGuardado(t, def, LINHA.fator)
    const pos = new Float32Array(N * 2 * 3), idx: number[] = []
    for (let i = 0; i < N; i++) {
      const a = (i - 1 + N) % N, b = (i + 1) % N
      const dx = t.x[b] - t.x[a], dy = t.y[b] - t.y[a], l = Math.hypot(dx, dy) || 1
      const ox = -dy / l * LINHA.largura / 2, oy = dx / l * LINHA.largura / 2
      const h = p.z[i] + 0.035
      pos.set([t.x[i] + ox, h, -(t.y[i] + oy), t.x[i] - ox, h, -(t.y[i] - oy)], i * 6)
      const j = (i + 1) % N
      idx.push(2 * i, 2 * j, 2 * i + 1, 2 * j, 2 * j + 1, 2 * i + 1)
    }
    const g = new BufferGeometry()
    g.setAttribute("position", new BufferAttribute(pos, 3))
    this.linhaCor = new BufferAttribute(new Float32Array(N * 2 * 4), 4)
    this.linhaCor.setUsage(DynamicDrawUsage)
    g.setAttribute("color", this.linhaCor)
    g.setIndex(idx)
    this.linhaMesh = new Mesh(g, new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 }))
    this.linhaMesh.frustumCulled = false
    this.linhaMesh.renderOrder = -1 // a sombra dos carros passa por cima da linha (estudo 05)
    this.scene.add(this.linhaMesh)
  }

  /** Pinta a linha à frente do carro (índice `i` da pista) pela velocidade atual. */
  private pintarLinha(c: Carro, i: number) {
    // na rodovia não há traçado: o caminho é a faixa, e a linha passaria por cima do trânsito
    const mostra = this.linhaVisivel && this.pista.def.id !== PISTA_RODOVIA.id
    this.linhaMesh.visible = mostra
    if (!mostra) return
    const N = this.pista.n, cor = this.linhaCor.array as Float32Array, v = velocidade(c)
    const aMax = aderencia(c.def, v), inc = this.pista.inclina
    cor.fill(0)
    for (let d = 2; d < LINHA.alcance; d++) {
      const j = (i + d) % N, vt = this.linhaVel[j]
      // freada que falta para chegar a `vt` em `d` metros, em fração do que o pneu dá
      // (morro abaixo o pneu freia menos; morro acima, mais)
      const precisa = v > vt ? (v * v - vt * vt) / (2 * d) / Math.max(1, aMax + G * inc[j]) : 0
      let r: number, gg: number, b: number
      if (precisa < LINHA.freadaBoa) { const f = precisa / LINHA.freadaBoa; r = 0.2 + 0.75 * f; gg = 0.85; b = 0.3 * (1 - f) }
      else if (precisa < LINHA.freadaLimite) { r = 0.98; gg = 0.8 - 0.5 * (precisa - LINHA.freadaBoa) / (LINHA.freadaLimite - LINHA.freadaBoa); b = 0.1 }
      else { r = 0.95; gg = 0.15; b = 0.12 }
      const alfa = (d < 8 ? d / 8 : 1) * (d > LINHA.some ? 1 - (d - LINHA.some) / (LINHA.alcance - LINHA.some) : 1) * 0.75
      // sem array novo por metro (era ~20% do lixo por quadro)
      const o = j * 8
      cor[o] = cor[o + 4] = r; cor[o + 1] = cor[o + 5] = gg; cor[o + 2] = cor[o + 6] = b; cor[o + 3] = cor[o + 7] = alfa
    }
    this.linhaCor.needsUpdate = true
  }

  /**
   * As poças da física (clima.ts pocasDa), desenhadas onde estão: na chuva, água escura que
   * pega a cor do céu; na neve, placas de gelo claras. Uma malha só.
   */
  private pocas(s: Scene, p: Pista, ceu: number, gelo: boolean) {
    const gs: BufferGeometry[] = [], o = new Object3D()
    for (const q of pocasDa(p)) {
      const n = Math.max(1, Math.round(q.comp / PASSO)), i = (q.i + Math.floor(n / 2)) % p.n
      const r = p.rumo[i], x = p.x[i] - Math.sin(r) * q.lado, y = p.y[i] + Math.cos(r) * q.lado
      o.position.set(x, p.z[i] + 0.022, -y); o.rotation.set(-Math.PI / 2, 0, r); o.updateMatrix()
      gs.push(new PlaneGeometry(q.comp, q.meia * 2.2).applyMatrix4(o.matrix))
    }
    if (!gs.length) return
    const cor = gelo ? 0xd5e6f2 : misturar(ceu, 0x1c222a, 0.5)
    const m = new Mesh(mergeGeometries(gs)!, new MeshBasicMaterial({ color: cor, map: texPoca(), transparent: true, opacity: gelo ? 0.6 : 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }))
    m.renderOrder = -1
    s.add(m)
  }

  private arvores(s: Scene, N: number, corCopa: number, evitar: (x: number, y: number) => boolean, alcance: number, manchas: Mancha[], sol: readonly [number, number, number], forma: "pinheiro" | "palmeira" = "pinheiro", copas: number[] = []) {
    if (!N) return
    const luz = direcaoDaSombra(sol), chao = this.terreno.altura
    const p = this.pista, palmeira = forma === "palmeira"
    // palmeira: tronco fino de 7 m e copa de folhas abertas (um guarda-chuva baixo de 8 lados)
    const tronco = new InstancedMesh(palmeira ? new CylinderGeometry(0.16, 0.26, 7, 6) : new CylinderGeometry(0.25, 0.35, 2.2, 6), new MeshLambertMaterial({ color: palmeira ? 0x8a6a48 : COR.tronco }), N)
    const copa = new InstancedMesh(palmeira ? new ConeGeometry(3.1, 1.5, 8).translate(0, -0.3, 0) : new ConeGeometry(2.2, 6, 7), new MeshLambertMaterial({ color: corCopa, flatShading: palmeira }), N)
    const [meioTronco, alturaCopa] = palmeira ? [3.5, 7.1] : [1.1, 4.8]
    const corDaCopa = new Color()
    if (copas.length) (copa.material as MeshLambertMaterial).color.setHex(0xffffff)
    const o = new Object3D()
    let k = 0, semente = 7
    const rnd = () => ((semente = (semente * 16807) % 2147483647) / 2147483647)
    for (let t = 0; t < N * 4 && k < N; t++) {
      const i = Math.floor(rnd() * p.n), lado = (rnd() < 0.5 ? -1 : 1) * (p.muro + 6 + rnd() * alcance)
      const q = pontoLateral(p, i, lado)
      if (evitar(q.x, q.y)) continue
      // não plantar em cima de outro trecho da pista
      let livre = true
      for (let j = 0; j < p.n && livre; j += 4) if ((p.x[j] - q.x) ** 2 + (p.y[j] - q.y) ** 2 < (p.muro + 4) ** 2) livre = false
      if (!livre) continue
      const esc = 0.8 + rnd() * 0.6
      const h = this.terreno.altura(q.x, q.y) - 0.3 // um pouco enterrada: no morro o pé não fica no ar
      o.position.set(q.x, h + meioTronco * esc, -q.y); o.scale.setScalar(esc)
      if (palmeira) o.rotation.set(0, rnd() * 6.3, 0) // a copa gira, as folhas não ficam todas iguais
      o.updateMatrix(); tronco.setMatrixAt(k, o.matrix)
      o.position.y = h + alturaCopa * esc; o.updateMatrix(); copa.setMatrixAt(k, o.matrix)
      // a estação pinta cada copa com uma cor da paleta, um pouco mais clara ou escura
      if (copas.length) copa.setColorAt(k, corDaCopa.setHex(copas[Math.floor(rnd() * copas.length)]).multiplyScalar(0.88 + rnd() * 0.24))
      // a sombra da copa no chão, para longe do sol, deitada conforme o terreno; se cair
      // perto da pista (em outra altura) encurta, para não flutuar sobre o asfalto
      // começa no tronco e se estica para longe do sol (com o sol baixo, até 8 m)
      let d = Math.min(8, alturaCopa * esc * luz.porMetro) / 2, cx = q.x, cy = q.y
      for (let tenta = 0; tenta < 3; tenta++, d *= 0.5) {
        cx = q.x + luz.dx * d; cy = q.y - luz.dz * d
        let longe = true
        for (let j = 0; j < p.n && longe; j += 6) if ((p.x[j] - cx) ** 2 + (p.y[j] - cy) ** 2 < (p.muro + 2) ** 2) longe = false
        if (longe) break
      }
      const e = 1.5, hx = chao(cx + e, cy) - chao(cx - e, cy), hy = chao(cx, cy + e) - chao(cx, cy - e)
      manchas.push({ x: cx, y: cy, z: chao(cx, cy) + 0.06, larg: 4.4 * esc + 2 * d, comp: 4 * esc, angulo: luz.angulo, normal: [-hx / (2 * e), 1, hy / (2 * e)] })
      k++
    }
    tronco.count = copa.count = k
    s.add(tronco, copa)
    // na neve: o pinheiro segue verde, com neve no alto e numa camada nos galhos do meio
    if (this.nevando && !palmeira && k) {
      const capa = new InstancedMesh(mergeGeometries([
        new ConeGeometry(0.72, 1.95, 7).translate(0, 2.12, 0),
        new CylinderGeometry(1.05, 1.3, 0.5, 7, 1, true).translate(0, -0.05, 0),
        new CylinderGeometry(1.62, 1.9, 0.4, 7, 1, true).translate(0, -1.6, 0),
      ])!, new MeshLambertMaterial({ color: 0xf3f6f9, emissive: 0x5a6068, side: DoubleSide }), k)
      const mtx = new Matrix4()
      for (let q = 0; q < k; q++) { copa.getMatrixAt(q, mtx); capa.setMatrixAt(q, mtx) }
      s.add(capa)
    }
  }

  /** Pórtico da largada sobre a linha: viga com o nome da pista e as cinco luzes. */
  private portico(s: Scene) {
    const p = this.pista, vao = 2 * p.muro + 2, g = new Group()
    const escuro = new MeshLambertMaterial({ color: 0x1f2937 })
    g.add(new Mesh(mergeGeometries([
      ...[-1, 1].map((l) => new BoxGeometry(0.8, 8.4, 0.8).translate(0, 4.2, l * vao / 2)),
      new BoxGeometry(1, 1.2, vao + 0.8).translate(0, 8.4, 0),
    ])!, escuro))
    const nome = rotulo(p.def.nome.toUpperCase())
    nome.scale.set(Math.min(vao * 0.6, 14) / 10, 0.6, 1)
    nome.position.set(-0.52, 8.4, 0); nome.rotation.y = -Math.PI / 2 // de frente para quem chega
    g.add(nome)
    // as luzes ficam abaixo da viga, viradas para o grid
    this.luzes = []
    for (let k = 0; k < 5; k++) {
      const caixa = new Mesh(new BoxGeometry(0.5, 1.3, 1.1), escuro)
      const z = (k - 2) * 1.35
      caixa.position.set(0, 7.1, z)
      const m = new MeshBasicMaterial({ color: 0x2a0a0a })
      const luz = new Mesh(new CircleGeometry(0.44, 18), m)
      luz.position.set(-0.26, 7.1, z); luz.rotation.y = -Math.PI / 2
      g.add(caixa, luz)
      this.luzes.push(m)
    }
    g.position.set(p.x[0], p.z[0], -p.y[0])
    g.rotation.y = p.rumo[0]
    s.add(g)
  }

  /**
   * As marcações da rodovia (trafego.ts): faixa dupla amarela no meio (a contramão do outro
   * lado), tracejado branco entre as duas faixas de cada mão e a linha da borda das faixas,
   * com o acostamento de fora.
   */
  private pintarRodovia(s: Scene) {
    const p = this.pista, F = TRANSITO.faixas, borda = Math.abs(F[0]) + 1.75
    const branca = new MeshBasicMaterial({ color: COR.linha, polygonOffset: true, polygonOffsetFactor: -1 })
    const amarela = new MeshBasicMaterial({ color: 0xf2c230, polygonOffset: true, polygonOffsetFactor: -1 })
    const tracejado = (i: number) => i % 12 < 4
    const linhas: BufferGeometry[] = []
    for (const lado of [-1, 1]) {
      linhas.push(faixa(p, lado * (Math.abs(F[1]) + 1.75 - 0.08), lado * (Math.abs(F[1]) + 1.75 + 0.08), 0.012, tracejado))
      linhas.push(faixa(p, lado * (borda - 0.1), lado * (borda + 0.1), 0.012))
    }
    s.add(new Mesh(mergeGeometries(linhas)!, branca))
    s.add(new Mesh(mergeGeometries([faixa(p, 0.08, 0.22, 0.012), faixa(p, -0.22, -0.08, 0.012)])!, amarela))
    // o acostamento, um cinza mais claro que o asfalto das faixas
    s.add(new Mesh(mergeGeometries([faixa(p, borda + 0.1, p.meia - 0.35, 0.008), faixa(p, -(p.meia - 0.35), -(borda + 0.1), 0.008)])!,
      new MeshLambertMaterial({ color: 0x8a8d92, polygonOffset: true, polygonOffsetFactor: -1 })))
  }

  /** A árvore da arrancada (só na reta dela). */
  arvoreArrancada(e: EstadoArvore) { this.arrancada?.arvore(e) }

  /** O placar da chegada de uma faixa na arrancada (0 esquerda, 1 direita). */
  placarArrancada(faixa: 0 | 1, et: number | null, kmh: number | null) { this.arrancada?.placar(faixa, et, kmh) }

  /** Acende as luzes do pórtico (0..5) junto com o semáforo do HUD. */
  luzesLargada(acesas: number) {
    this.luzes.forEach((m, k) => m.color.setHex(k < acesas ? 0xff2a1a : 0x2a0a0a))
  }

  tamanho(w: number, h: number) {
    this.renderer.setSize(w, h, false)
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5) * this.escala)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
  }

  private marcar(c: Carro, i: number) {
    const z = this.pista.z[i] + 0.02
    const forte = c.usoR > 0.97 || c.patinouR || c.travouF || Math.abs(escorrega(c)) > 0.1
    const pos = this.marcas.getAttribute("position") as BufferAttribute
    const cp = Math.cos(c.psi), sp = Math.sin(c.psi)
    const W = c.def.largura / 2 - 0.15
    for (let k = 0; k < 2; k++) {
      const lado = k ? W : -W
      const x = c.x - cp * c.def.b - sp * lado, y = c.y - sp * c.def.b + cp * lado
      const ant = this.ultimaRoda[k]
      if (!forte || velocidade(c) < 3) { this.ultimaRoda[k] = null; continue }
      if (ant && (x - ant.x) ** 2 + (y - ant.y) ** 2 < 0.5) continue
      if (ant) {
        const dx = x - ant.x, dy = y - ant.y, l = Math.hypot(dx, dy) || 1
        const nx = -dy / l * 0.12, ny = dx / l * 0.12
        const q = this.marcaIdx++ % MARCAS, a = pos.array as Float32Array, o = q * 12
        a.set([ant.x + nx, ant.z, -(ant.y + ny), ant.x - nx, ant.z, -(ant.y - ny), x + nx, z, -(y + ny), x - nx, z, -(y - ny)], o)
        pos.needsUpdate = true
      }
      this.ultimaRoda[k] = { x, y, z }
    }
  }

  private montarFumaca(s: Scene) {
    const g = new BufferGeometry(), n = EMOCAO.fumaca
    g.setAttribute("position", new BufferAttribute(new Float32Array(n * 3), 3).setUsage(DynamicDrawUsage))
    g.setAttribute("color", new BufferAttribute(new Float32Array(n * 4), 4).setUsage(DynamicDrawUsage))
    const cv = document.createElement("canvas"); cv.width = cv.height = 64
    const x = cv.getContext("2d")!, gr = x.createRadialGradient(32, 32, 0, 32, 32, 32)
    gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.5, "rgba(255,255,255,0.5)"); gr.addColorStop(1, "rgba(255,255,255,0)")
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64)
    const mat = new PointsMaterial({ size: EMOCAO.fumacaTam, map: new CanvasTexture(cv), vertexColors: true, transparent: true, depthWrite: false, sizeAttenuation: true })
    this.fumaca = new Points(g, mat)
    this.fumaca.frustumCulled = false
    s.add(this.fumaca)
  }

  private montarFaiscas(s: Scene) {
    const g = new BufferGeometry(), n = EMOCAO.faiscas
    g.setAttribute("position", new BufferAttribute(new Float32Array(n * 3), 3).setUsage(DynamicDrawUsage))
    g.setAttribute("color", new BufferAttribute(new Float32Array(n * 4), 4).setUsage(DynamicDrawUsage))
    const mat = new PointsMaterial({ size: EMOCAO.faiscaTam, vertexColors: true, transparent: true, depthWrite: false, sizeAttenuation: true }) // aditivo sumia contra a grama clara
    this.faiscas = new Points(g, mat)
    this.faiscas.frustumCulled = false
    s.add(this.faiscas)
  }

  /** Faíscas no canto que encosta no muro: um jorro na batida e um fio contínuo raspando. */
  private soltarFaiscas(c: Carro, h: number, z: number) {
    const pos = this.faiscas.geometry.getAttribute("position") as BufferAttribute
    const cor = this.faiscas.geometry.getAttribute("color") as BufferAttribute
    const P = pos.array as Float32Array, C = cor.array as Float32Array, V = this.faiscaVel, n = EMOCAO.faiscas
    const k = this.contatoMuro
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
      }
    } else this.faiscaSobra = 0
    this.batidaNova = 0
    for (let q = 0; q < n; q++) {
      const vida = this.faiscaVida[q]
      if (vida <= 0) { C[q * 4 + 3] = 0; continue }
      this.faiscaVida[q] = vida - h
      V[q * 3 + 1] -= G * h
      P[q * 3] += V[q * 3] * h; P[q * 3 + 1] = Math.max(z + 0.02, P[q * 3 + 1] + V[q * 3 + 1] * h); P[q * 3 + 2] += V[q * 3 + 2] * h
      const u = Math.max(0, vida / EMOCAO.faiscaVida)
      C[q * 4] = 1; C[q * 4 + 1] = 0.55 + 0.4 * u; C[q * 4 + 2] = 0.15 + 0.5 * u * u; C[q * 4 + 3] = u
    }
    pos.needsUpdate = true; cor.needsUpdate = true
  }

  /** Fumaça das rodas de trás: nasce quando o pneu escorrega, sobe, espalha e some. */
  private soltarFumaca(c: Carro, h: number, z: number) {
    const pos = this.fumaca.geometry.getAttribute("position") as BufferAttribute
    const cor = this.fumaca.geometry.getAttribute("color") as BufferAttribute
    const P = pos.array as Float32Array, C = cor.array as Float32Array, V = this.fumacaVel, n = EMOCAO.fumaca
    const v = velocidade(c), b = Math.abs(escorrega(c))
    const forca = v < 3 ? 0 : Math.min(1, Math.max(0, b - 0.07) * 5 + (c.patinouR ? 0.7 : 0) + (c.travouF ? 0.4 : 0)) * (this.grama > 0.9 && !this.brita ? 0.3 : 1)
      + (this.brita > 0.4 && v > 3 ? Math.min(1, v / 15) : 0) // brita levanta poeira mesmo sem escorregar
    // na chuva e na neve as rodas levantam água (ou neve) andando rápido, mesmo sem escorregar
    const spray = this.spray && v > 14 ? Math.min(1, (v - 14) / 30) : 0
    this.fumacaSobra += spray * 70 * h
    this.fumacaSobra += forca * 90 * h // partículas por segundo no máximo
    const cp = Math.cos(c.psi), sp = Math.sin(c.psi), W = c.def.largura / 2 - 0.15
    while (this.fumacaSobra >= 1) {
      this.fumacaSobra--
      const q = this.fumacaIdx++ % n, lado = this.fumacaIdx % 2 ? W : -W
      const x = c.x - cp * c.def.b - sp * lado, y = c.y - sp * c.def.b + cp * lado
      P[q * 3] = x; P[q * 3 + 1] = z + 0.3; P[q * 3 + 2] = -y
      // herda um pouco do carro e espalha
      const gx = (c.vx * cp - c.vy * sp) * 0.15, gy = (c.vx * sp + c.vy * cp) * 0.15
      V[q * 3] = gx + (Math.random() - 0.5) * 2; V[q * 3 + 1] = 0.8 + Math.random() * 0.8; V[q * 3 + 2] = -gy + (Math.random() - 0.5) * 2
      this.fumacaVida[q] = EMOCAO.fumacaVida
      const tom = this.brita > 0.4 ? [0.8, 0.7, 0.54] : this.spray && spray > forca ? this.spray : [0.85, 0.85, 0.85]
      this.fumacaTom.set(tom, q * 3)
    }
    for (let q = 0; q < n; q++) {
      const vida = this.fumacaVida[q]
      if (vida <= 0) { C[q * 4 + 3] = 0; continue }
      this.fumacaVida[q] = vida - h
      P[q * 3] += V[q * 3] * h; P[q * 3 + 1] += V[q * 3 + 1] * h; P[q * 3 + 2] += V[q * 3 + 2] * h
      V[q * 3] *= 1 - 1.5 * h; V[q * 3 + 2] *= 1 - 1.5 * h
      const u = vida / EMOCAO.fumacaVida
      C[q * 4] = this.fumacaTom[q * 3]; C[q * 4 + 1] = this.fumacaTom[q * 3 + 1]; C[q * 4 + 2] = this.fumacaTom[q * 3 + 2]; C[q * 4 + 3] = 0.55 * u * u
    }
    pos.needsUpdate = true; cor.needsUpdate = true
  }

  /**
   * O que o jogo conta do chão e da batida neste quadro (só para o desenho). `raspa` é a
   * velocidade ao longo do muro (m/s) e `muro` o ponto onde o carro encosta (faíscas).
   */
  sentir(zebra: number, grama: number, impacto: number, ar?: { x: number; y: number }, brita = 0, raspa = 0, muro: { x: number; y: number } | null = null) {
    this.zebra = zebra; this.grama = grama; this.brita = brita
    if (ar) this.ar = ar
    // tranco pelo quadrado da força (até 25 m/s): toque mal mexe, pancada sacode
    const b = forcaDaBatida(impacto)
    if (b > 0) this.tranco = Math.min(1, this.tranco + b)
    this.raspa = muro ? forcaDaRaspa(raspa) : 0
    this.contatoMuro = muro
    if (muro) this.batidaNova = Math.max(this.batidaNova, b)
  }

  /**
   * Monta (ou desmonta, com lista vazia) os carros dos rivais, com o nome em cima. Na sala ao
   * vivo cada um vem com o próprio carro (`def`) e a própria receita (`visual`).
   */
  /**
   * `etiqueta`: o nome num sprite sobre o carro (online). Os rivais do jogo põem o nome no
   * HUD (`etiquetasRivais`), que não custa chamada de desenho (estudo 12: com 7 rivais o
   * sprite passava o teto).
   */
  montarRivais(quais: { nome: string; pintura: number; def?: CarroDef; visual?: VisualCarro }[], comEtiqueta = true) {
    // cada carro tem os próprios materiais e texturas (modelo.ts), então solta tudo
    for (const g of this.rivais) { this.scene.remove(g); soltar(g) }
    this.rivais = quais.map((q) => {
      const g = montarCarro(q.def ?? this.def, q.visual ?? { ...VISUAL_PADRAO, pintura: q.pintura }, "rival")
      if (comEtiqueta) g.add(etiqueta(q.nome))
      this.scene.add(g)
      return g
    })
  }

  /**
   * Onde fica, na tela (0..1, de cima para baixo), o ponto 2,1 m acima de cada rival, e a que
   * distância (m) da câmera; null atrás dela, fora da tela ou além de `ate` m. Chamar depois
   * de `desenhar` (a câmera do quadro).
   */
  etiquetasRivais(ate = 160): ({ u: number; v: number; d: number } | null)[] {
    const p = this.tmpEtiqueta, cam = this.camera
    return this.rivais.map((g) => {
      if (!g.visible) return null
      p.copy(g.position); p.y += 2.1
      const d = p.distanceTo(cam.position)
      if (d > ate) return null
      p.project(cam)
      if (p.z > 1 || p.x < -1.05 || p.x > 1.05 || p.y < -1.05 || p.y > 1.05) return null
      return { u: (p.x + 1) / 2, v: (1 - p.y) / 2, d }
    })
  }
  private tmpEtiqueta = new Vector3()

  /** Posição dos rivais neste quadro (rodas esterçam e giram; luz de freio pela desaceleração). */
  desenharRivais(cs: Carro[], dt: number, is: number[] = [], alerta: boolean[] = []) {
    const h = Math.min(dt, 1 / 30)
    cs.forEach((c, k) => {
      const g = this.rivais[k]
      if (!g) return
      this.assentar(g, c.x, c.y, c.psi, is[k] ?? 0)
      g.userData.giro = (g.userData.giro ?? 0) - (c.vx / (g.userData.raioRoda as number)) * h
      posarRodas(g, rodaNaTela(c), g.userData.giro)
      const ch = g.userData.chassi as Group
      ch.rotation.x = Math.max(-1.6, Math.min(1.6, c.ay / 9.81)) * SUSPENSAO.rolagemPorG
      ch.rotation.z = Math.max(-1.6, Math.min(1.6, c.ax / 9.81)) * SUSPENSAO.arfagemPorG
      acenderFreio(g, c.ax < -3 || !!alerta[k]) // alerta: as lanternas piscam depois de um toque
      if (this.arrancada) posarParaquedas(g, c, this.tempo + k)
      // a mancha de sombra só de perto: de longe não se vê e é 1 chamada por carro (estudo 12:
      // 7 rivais na tela passavam o pico de 180)
      const sb = g.userData.sombra as Mesh | undefined
      if (sb) sb.visible = g.position.distanceToSquared(this.camera.position) < 70 * 70
    })
  }

  /** Monta (ou desmonta, com zero) o trânsito: `vagas` veículos, a reserva junto (trafego3d.ts). */
  montarTrafego(vagas: number) {
    if (this.transito) { this.scene.remove(this.transito.grupo); soltar(this.transito.grupo); this.transito = null }
    this.giroTransito = new Array(vagas).fill(0)
    if (!vagas) return
    this.transito = new DesenhoTransito(vagas)
    this.scene.add(this.transito.grupo)
  }

  /** Posição do trânsito neste quadro: assentado no relevo como os rivais, rodas girando. A reserva some. */
  desenharTrafego(vs: readonly { carro: Carro; tipo: TipoVeiculo; cor: number; ativo: boolean; proj: { i: number } }[], dt: number) {
    const d = this.transito
    if (!d) return
    const h = Math.min(dt, 1 / 30), g = this.poseTransito
    vs.forEach((v, k) => {
      if (!v.ativo) { d.esconder(k); return }
      const c = v.carro
      this.assentar(g, c.x, c.y, c.psi, v.proj.i)
      g.updateMatrix()
      this.giroTransito[k] = ((this.giroTransito[k] ?? 0) - (c.vx / (v.tipo === "carro" ? 0.32 : 0.5)) * h) % (Math.PI * 2)
      d.posar(k, v.tipo, v.cor, g.matrix, this.giroTransito[k], c.delta)
    })
    d.pronto()
  }

  /** Troca a pintura do carro (V no jogo). */
  pintura(i: number) { pintar(this.carro, i) }

  limparMarcas() {
    ;(this.marcas.getAttribute("position").array as Float32Array).fill(0)
    this.marcas.getAttribute("position").needsUpdate = true
    this.ultimaRoda = [null, null]
  }

  /**
   * Põe um carro no chão da amostra `i`: na altura da pista e inclinado com ela (arfagem
   * pela rampa na direção do nariz, rolagem pela rampa de lado quando o carro está torto).
   * A altura é a do chão desenhado no ponto (antes era a da amostra, em degraus de até
   * 12 cm por metro na Serra). A sombra assenta vértice a vértice (`alturaNaPista`).
   */
  private assentar(g: Group, x: number, y: number, psi: number, i: number) {
    const p = this.pista, inc = p.inclina[i], d = p.rumo[i] - psi
    g.rotation.order = "YZX"
    g.position.set(x, p.plana ? 0 : alturaNaPista(p, x, y, i), -y)
    g.rotation.set(Math.atan(inc * Math.sin(d)), psi, Math.atan(inc * Math.cos(d)))
    this.dicaChao = i
    orientarSombra(g, this.sol, this.chao)
  }
  private dicaChao = 0
  /**
   * Põe um ponto da sombra (Three) no chão: além do muro ele para no pé do muro (fora, o
   * terreno é mais baixo e a mancha flutuaria); a altura é a de `alturaNaPista`.
   */
  private chao = (v: Vector3) => {
    const p = this.pista, pr = projetar(p, v.x, -v.z, this.dicaChao), lim = p.muro - 0.05
    if (Math.abs(pr.lado) > lim) {
      const puxa = Math.sign(pr.lado) * lim - pr.lado // para a esquerda (física) é (-sen, cos); no Three, (-sen, -cos)
      v.x -= Math.sin(pr.rumo) * puxa; v.z -= Math.cos(pr.rumo) * puxa
    }
    v.y = p.plana ? 0 : alturaNaPista(p, v.x, -v.z, pr.i)
  }

  /** Desenha um quadro. `fantasma` é a pose do fantasma, ou null. */
  desenhar(c: Carro, freando: boolean, fantasma: { x: number; y: number; psi: number } | null, dt: number, i = 0) {
    this.pintarLinha(c, i)
    const g = this.carro, p = this.pista
    this.assentar(g, c.x, c.y, c.psi, i)
    if (this.arrancada) posarParaquedas(g, c, this.tempo)
    const h = Math.min(dt, 1 / 30)
    // rodas: as da frente esterçam, todas giram com a velocidade
    this.giroRoda -= (c.vx / (g.userData.raioRoda as number)) * h
    posarRodas(g, rodaNaTela(c), this.giroRoda)
    // carroceria: rola para fora da curva e mergulha na freada, numa mola que passa um
    // pouco do ponto (é aí que a inércia aparece). Esquerda da física é -z no Three.
    const ch = g.userData.chassi as Group
    const mola = (ang: number, vel: number, alvo: number) => {
      const w = SUSPENSAO.mola, acel = w * w * (alvo - ang) - 2 * SUSPENSAO.amortece * w * vel
      vel += acel * h
      return [ang + vel * h, vel]
    }
    ;[this.rol, this.rolV] = mola(this.rol, this.rolV, Math.max(-1.6, Math.min(1.6, c.ay / 9.81)) * SUSPENSAO.rolagemPorG)
    ;[this.arf, this.arfV] = mola(this.arf, this.arfV, Math.max(-1.6, Math.min(1.6, c.ax / 9.81)) * SUSPENSAO.arfagemPorG)
    ch.rotation.x = this.rol
    ch.rotation.z = this.arf
    acenderFreio(g, freando)
    // escapamento estoura quando reduz com giro (como no vídeo de referência): uns 0,15 s, tremendo
    const marcha = c.cambio.marcha
    if (marcha < this.marchaAntes && velocidade(c) > 8) this.chama = 0.15
    this.marchaAntes = marcha
    this.chama = Math.max(0, this.chama - h)
    for (const m of (g.userData.chamas as Mesh[] | undefined) ?? []) {
      m.visible = this.chama > 0
      if (m.visible) m.scale.set(0.6 + Math.random() * 0.8, 1, 1)
    }
    this.fantasma.visible = !!fantasma
    if (fantasma) {
      this.dicaFantasma = projetar(p, fantasma.x, fantasma.y, this.dicaFantasma).i
      this.assentar(this.fantasma, fantasma.x, fantasma.y, fantasma.psi, this.dicaFantasma)
      this.fantasma.position.y += 0.01
    } else this.dicaFantasma = -1
    this.marcar(c, i)
    this.soltarFumaca(c, h, p.z[i])
    this.soltarFaiscas(c, h, p.z[i])

    // câmera: segue a direção do carro puxada para onde ele anda (a deriva aparece)
    const v = velocidade(c)
    const alvoRumo = c.psi + (v > 3 ? escorrega(c) * EMOCAO.segueDeriva : 0)
    let d = alvoRumo - this.camRumo
    d = Math.atan2(Math.sin(d), Math.cos(d))
    // parado ou devagar a câmera volta logo para trás do carro (manobra, resgate)
    this.camRumo += d * Math.min(1, dt * (EMOCAO.segueRumo + Math.max(0, 6 - v) * 0.5))
    const dentro = this.modoCamera === 3, capo = this.modoCamera === 1 || dentro
    const vista = this.olharTras ? VISTA.tras : c.cambio.re ? VISTA.re : null
    const [atrasBase, alto, frente] = [[6.4, 2.3, 5], [-0.6, CAPO.alto, CAPO.olhaM], [13, 5.5, 4]][dentro ? 1 : this.modoCamera]
    // a câmera sente o carro: acelerando fica para trás, freando chega perto, e na
    // curva escorrega para fora
    this.axS += (c.ax - this.axS) * Math.min(1, h * 3)
    this.ayS += (c.ay - this.ayS) * Math.min(1, h * 3)
    const solta = capo ? 0 : 1
    // com o paraquedas aberto (arrancada) a câmera de trás recua e sobe: o pano fica embaixo do carro na tela, sem tampá-lo
    const pano = capo ? 0 : Math.min(1, (c.paraquedas ?? 0) / ARRANCADA.paraquedas.cda)
    this.panoCam += (pano - this.panoCam) * Math.min(1, h * 2)
    const atras = atrasBase + solta * Math.max(-1.2, Math.min(1.2, this.axS * 0.12)) + this.panoCam * 5
    const cx = Math.cos(this.camRumo), cy = Math.sin(this.camRumo)
    const fora = -solta * Math.max(-0.9, Math.min(0.9, this.ayS * 0.07)) // para o lado de fora da curva
    // relevo: a câmera de trás anda na altura do carro e mira nele sem inclinar junto com
    // a rampa, então a pista à frente aparece subindo ou despencando. A do capô inclina
    // com o carro pela metade (a cabeça do piloto compensa um pouco)
    const zDe = (m: number) => p.z[(i + Math.round(m / PASSO) + p.n * 4) % p.n]
    // A do capô parte da altura do carro (`assentar`, suave). Antes partia de `p.z[i]`, que sobe
    // em degraus de 1 m: na subida a câmera pulava uns 10 cm a cada metro e o capô tremia na
    // tela (dono, 08/12: "convulsões… nas subidas abaixo de 100 km/h").
    const zCarro = g.position.y
    const zCam = capo ? zCarro - p.inclina[i] * atras : p.z[i]
    const zOlha = capo ? zCarro + (zDe(frente) - p.z[i]) * CAPO.rampa : p.z[i]
    const alvo = new Vector3(c.x - cx * atras - cy * fora, alto + this.panoCam * 2.2 + zCam, -(c.y - cy * atras + cx * fora))
    if (capo) { const cp = Math.cos(c.psi), sp = Math.sin(c.psi); alvo.set(c.x - cp * atras, alto + zCam, -(c.y - sp * atras)) }
    this.camPos.lerp(alvo, capo ? 1 : Math.min(1, dt * 12))
    if (this.camPos.lengthSq() === 0) this.camPos.copy(alvo)
    this.camera.position.copy(this.camPos)
    // tremor: um pouco com a velocidade, muito na zebra e na grama, e o tranco da batida
    this.tempo += h
    this.tranco = Math.max(0, this.tranco - h * 3)
    const kmh = v * 3.6, rapido = Math.min(1, kmh / 120)
    const amp = EMOCAO.tremorVel * kmh / 100 + rapido * (EMOCAO.tremorZebra * this.zebra + EMOCAO.tremorGrama * this.grama) + EMOCAO.tremorBatida * this.tranco * 6 + EMOCAO.tremorRaspa * this.raspa
    const t = this.tempo
    this.camera.position.y += amp * (Math.sin(t * 61) * 0.6 + Math.sin(t * 37.3) * 0.4)
    this.camera.position.x += amp * 0.5 * Math.sin(t * 47.1)
    const alvoOlhar = capo ? Math.max(-CAPO.cabecaMax, Math.min(CAPO.cabecaMax, c.r * CAPO.cabeca)) : 0
    this.olhar += (alvoOlhar - this.olhar) * Math.min(1, h * CAPO.segue)
    const olhaRumo = capo ? c.psi + this.olhar : this.camRumo
    this.camera.lookAt(c.x + Math.cos(olhaRumo) * frente, (capo ? CAPO.olhaY : 0.9) + zOlha, -(c.y + Math.sin(olhaRumo) * frente))
    // a câmera deita um pouco para dentro da curva
    // (no capô a câmera rola com a carroceria, como a cabeça de quem está dentro: o capô fica
    // parado na tela e o horizonte é que inclina. Antes ela deitava para dentro enquanto o capô
    // rolava para fora, e um lado do capô parecia levantar: dono, 08/12)
    this.camera.rotateZ(capo ? -this.rol : Math.max(-0.06, Math.min(0.06, this.ayS / 9.81 * EMOCAO.inclina)))
    let fov = EMOCAO.fovBase + Math.min(EMOCAO.fovMax, kmh * EMOCAO.fovPorKmh) + (capo ? CAPO.fovExtra : 0)
    this.cockpit.visible = dentro && !vista
    for (const m of g.userData.carroceria as Mesh[]) m.visible = !this.cockpit.visible
    if (vista) {
      // olhar para trás (Tab) e ré: na frente do carro, mirando nele ou atrás dele
      const cp = Math.cos(c.psi), sp = Math.sin(c.psi), z0 = p.z[i]
      this.camPos.set(c.x + cp * vista.dist, z0 + vista.alto, -(c.y + sp * vista.dist))
      this.camera.position.copy(this.camPos)
      this.camera.lookAt(c.x + cp * vista.mira, z0 + vista.miraAlto, -(c.y + sp * vista.mira))
      fov = vista.fov
    } else if (dentro) {
      // no banco: o olho anda com o chassi (rolagem, mergulho, rampa) e a cabeça vira para a tangência
      g.updateMatrixWorld(true)
      this.camera.position.copy(this.cockpit.userData.olho as Vector3).applyMatrix4(ch.matrixWorld)
      this.camPos.copy(this.camera.position)
      this.camera.position.y += VISTA.dentro.tremor * amp * (Math.sin(t * 61) * 0.6 + Math.sin(t * 37.3) * 0.4)
      ch.getWorldQuaternion(this.q)
      this.camera.quaternion.copy(this.q).multiply(this.qv.setFromEuler(this.eu.set(0, -Math.PI / 2 + this.olhar, 0)))
      this.camera.rotateX(-VISTA.dentro.olhaBaixo)
      ;(this.cockpit.userData.volante as Group).rotation.x = -rodaNaTela(c) * 4.5
      fov = VISTA.dentro.fov + Math.min(EMOCAO.fovMax, kmh * EMOCAO.fovPorKmh) * 0.6
    }
    if (Math.abs(this.camera.fov - fov) > 0.05) { this.camera.fov = fov; this.camera.updateProjectionMatrix() }
    if (this.podio) fov = this.olharPodio(h)
    // bandeiras: apontam para onde o ar vai, esticam com a força e tremulam
    const fa = Math.hypot(this.ar.x, this.ar.y), ang = Math.atan2(this.ar.y, this.ar.x)
    this.bandeiras.forEach((b, k) => {
      b.rotation.y = ang + 0.12 * Math.sin(this.tempo * (3 + fa * 0.6) + k)
      b.rotation.x = 0.25 * Math.sin(this.tempo * (5 + fa) + k * 2)
      b.scale.set(0.35 + 0.65 * Math.min(1, fa / 8), 1, 1)
      b.rotation.z = -(1 - Math.min(1, fa / 6)) * 1.1 // vento fraco: o pano cai
    })
    this.ceu.position.copy(this.camera.position) // o céu acompanha: nunca se chega perto dele
    this.queda?.atualizar(h, this.camera.position, this.ar, this.pista.tempo?.forca ?? 0.5)
    this.renderer.render(this.scene, this.camera)
    if (this.retrovisorLigado && !vista && !this.podio) this.desenharRetrovisor(c, i)
    else this.retroValido = false
  }

  /**
   * Retrovisor: uma câmera no teto olhando para trás desenha numa textura pequena, e a
   * textura vai espelhada num quadro no alto da tela. O próprio carro some nessa vista
   * (senão a asa e o teto tapavam tudo).
   */
  private desenharRetrovisor(c: Carro, i: number) {
    const R = VISTA.retrovisor, r = this.renderer, p = this.pista
    // a cena de trás só a cada `cada` quadros; no outro o quadro mostra a imagem anterior
    if (!this.retroValido || ++this.retroQuadro >= R.cada) {
      this.retroQuadro = 0
      this.retroValido = true
      const cp = Math.cos(c.psi), sp = Math.sin(c.psi), z0 = p.z[i]
      this.retro.position.set(c.x - cp * 0.3, z0 + R.alto, -(c.y - sp * 0.3))
      // mira 40 m atrás, na altura da pista de lá (na descida o espelho não olha para o céu)
      const j = (i - Math.round(40 / PASSO) + p.n * 4) % p.n
      this.retro.lookAt(c.x - cp * 40, p.z[j] + 0.8, -(c.y - sp * 40))
      const e = this.escondidos, cam = this.retro.position
      for (const m of this.miudos) {
        if (m.o.visible && Math.hypot(m.x - cam.x, m.y - cam.y, m.z - cam.z) - m.r > R.longe) { m.o.visible = false; e.push(m.o) }
      }
      this.carro.visible = false
      r.setRenderTarget(this.retroAlvo)
      r.render(this.scene, this.retro)
      r.setRenderTarget(null)
      this.carro.visible = true
      for (const o of e) o.visible = true
      e.length = 0
    }
    // o quadro: centrado no alto, `largura` da tela, na proporção do espelho
    const tela = r.getSize(this.tela)
    const w = Math.round(tela.x * R.largura), h = Math.round(w / R.aspecto)
    const x = Math.round((tela.x - w) / 2), y = Math.round(tela.y * (1 - R.topo)) - h
    ;(this.retroCena.userData.espelho as Mesh).scale.set(1 - (2 * R.borda) / w, 1 - (2 * R.borda) / h, 1)
    const auto = r.autoClear
    r.autoClear = false
    r.setViewport(x, y, w, h)
    r.clearDepth()
    r.render(this.retroCena, this.retroCam)
    r.setViewport(0, 0, tela.x, tela.y)
    r.autoClear = auto
  }

  /**
   * Pódio (lote 4): monta os três primeiros na reta, 40 m depois da largada, de frente para
   * quem vem pela pista, e esconde os carros da corrida. A câmera passa a balançar na frente
   * dele (`olharPodio`) até `esconderPodio`.
   */
  mostrarPodio(top: readonly NoPodio[]) {
    this.esconderPodio()
    const p = this.pista, i = Math.round(40 / PASSO) % p.n, h = p.rumo[i]
    const g = montarPodio(top)
    g.position.set(p.x[i], p.z[i], -p.y[i])
    // +z do grupo (a frente do pódio) apontando para a largada: quem olha vem pela pista
    g.rotation.y = Math.atan2(-Math.cos(h), Math.sin(h))
    this.scene.add(g)
    this.podio = g; this.podioT = 0
  }

  esconderPodio() {
    if (!this.podio) return
    this.scene.remove(this.podio); soltar(this.podio)
    this.podio = null
    this.carro.visible = true
    for (const r of this.rivais) r.visible = true
  }

  get noPodio() { return this.podio !== null }

  /** A câmera na frente do pódio, indo e voltando devagar de um lado ao outro; devolve o fov. */
  private olharPodio(h: number): number {
    const g = this.podio!, c = PODIO.cam
    this.podioT += h
    animarPodio(g, this.podioT)
    this.carro.visible = false; this.fantasma.visible = false; this.cockpit.visible = false; this.linhaMesh.visible = false
    for (const m of this.carro.userData.carroceria as Mesh[]) m.visible = true
    for (const r of this.rivais) r.visible = false
    const a = c.balanco * Math.sin(this.podioT * c.vel)
    // um pouco mais longe no começo: a câmera chega perto do pódio nos primeiros segundos
    const d = c.dist + 10 * Math.exp(-this.podioT * 0.8)
    this.camera.position.set(Math.sin(a) * d, c.alto, Math.cos(a) * d).applyMatrix4(g.matrixWorld)
    this.camPos.copy(this.camera.position)
    this.camera.up.set(0, 1, 0)
    this.camera.lookAt(this.v3.set(0, g.userData.centro as number, 0).applyMatrix4(g.matrixWorld))
    return 48
  }

  destruir() {
    soltar(this.scene)
    this.retroAlvo.dispose()
    this.renderer.dispose()
  }

  /**
   * Fim do jogo (voltar ao lobby): além de soltar tudo, devolve o contexto WebGL na hora.
   * Sem isto, cada ida e volta deixa um contexto vivo até a coleta de lixo, e o navegador
   * avisa "too many active WebGL contexts" depois de uns 16. Trocar de pista ou de carro
   * usa `destruir`, que mantém o contexto do mesmo canvas.
   */
  encerrar() {
    this.destruir()
    this.renderer.forceContextLoss()
  }
}

/** Solta geometria, material e textura de tudo o que está pendurado em `raiz`. */
function soltar(raiz: Object3D) {
  raiz.traverse((o) => {
    const m = o as Mesh
    if ((o as InstancedMesh).isInstancedMesh) (o as InstancedMesh).dispose()
    m.geometry?.dispose()
    const mat = m.material as Material | Material[] | undefined
    for (const x of Array.isArray(mat) ? mat : mat ? [mat] : []) {
      ;(x as MeshBasicMaterial).map?.dispose()
      x.dispose()
    }
  })
}

/** Nome do rival flutuando sobre o carro. */
function etiqueta(nome: string): Sprite {
  const cv = document.createElement("canvas"); cv.width = 256; cv.height = 64
  const x = cv.getContext("2d")!
  x.fillStyle = "rgba(0,0,0,.55)"; x.fillRect(28, 8, 200, 48)
  x.fillStyle = "#fff"; x.font = "bold 34px system-ui, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"
  x.fillText(nome, 128, 34)
  const sp = new Sprite(new SpriteMaterial({ map: new CanvasTexture(cv), depthWrite: false, transparent: true }))
  sp.scale.set(1.6, 0.4, 1); sp.position.y = 1.9 // era 2,6 × 0,65 m: grande demais
  return sp
}

/** As caixas da grade, num desenho só: linha na frente de cada casa e as duas laterais. */
function gradePintada(p: Pista): Mesh {
  const G = GRADE_PINTADA, partes: BufferGeometry[] = []
  for (let k = 0; k < G.casas; k++) {
    const c = casaDaGrade(k), s = c.s + G.bico
    const i = ((Math.round(s / PASSO) % p.n) + p.n) % p.n, r = p.rumo[i], q = pontoLateral(p, i, c.lado)
    // no plano da casa: x para a frente (ao longo da pista), z para o lado
    const pecas: [number, number, number, number][] = [
      [G.traco, G.largura, 0, 0],
      [G.lateral, G.traco, -G.lateral / 2, G.largura / 2],
      [G.lateral, G.traco, -G.lateral / 2, -G.largura / 2],
    ]
    for (const [dx, dz, ox, oz] of pecas) {
      partes.push(new PlaneGeometry(dx, dz).rotateX(-Math.PI / 2).translate(ox, 0, oz).rotateZ(Math.atan(p.inclina[i])).rotateY(r).translate(q.x, p.z[i] + 0.022, -q.y))
    }
  }
  return new Mesh(mergeGeometries(partes), new MeshBasicMaterial({ color: COR.linha }))
}
const GRADE_PINTADA = { casas: 12, bico: 2.7, largura: 2.4, traco: 0.18, lateral: 1.6 }

function quadriculado(): CanvasTexture {
  const cv = document.createElement("canvas")
  cv.width = 64; cv.height = 256
  const x = cv.getContext("2d")!
  for (let i = 0; i < 2; i++) for (let j = 0; j < 8; j++) { x.fillStyle = (i + j) % 2 ? "#111" : "#fff"; x.fillRect(i * 32, j * 32, 32, 32) }
  return new CanvasTexture(cv)
}

