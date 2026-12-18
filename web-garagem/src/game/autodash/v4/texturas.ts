// AutoDash V4 — as texturas geradas num canvas (sem arquivo): asfalto, brita, grama de cada
// estação, neve, lama de neve, concreto, areia, poça e a beira de neve. Saíram de render3d.ts
// (só pintura de canvas, nada da cena).
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three"
import type { Ambiente } from "./ambiente"
import type { Clima } from "./clima"

/**
 * Grão miúdo: `n` pontinhos sorteados, cada um na cor da faixa do sorteio (`cores`: limiar e
 * cor, do maior para o menor; o último vale para o resto). Junta os de mesma cor num caminho
 * só: um preenchimento por cor em vez de milhares (a neve tinha ~26 mil fillRect).
 */
function grao(x: CanvasRenderingContext2D, a: () => number, T: number, n: number, cores: readonly (readonly [number, string])[], largura: () => number = () => 1) {
  const caminhos = cores.map(() => new Path2D())
  for (let k = 0; k < n; k++) {
    const g = a()
    let q = cores.findIndex(([lim]) => g > lim)
    if (q < 0) q = cores.length - 1
    caminhos[q].rect(a() * T, a() * T, largura(), 1)
  }
  cores.forEach(([, cor], q) => { x.fillStyle = cor; x.fill(caminhos[q]) })
}

/**
 * Texturas geradas num canvas (sem arquivo). Sem elas o chão era cor lisa e nada
 * passava pelo carro: 130 km/h parecia devagar e quem jogava chegava nas curvas
 * lentas com o dobro da velocidade (vídeo do playtest de 04/12).
 */
export function textura(tam: number, pintar: (x: CanvasRenderingContext2D, aleatorio: () => number) => void, repete: number): CanvasTexture {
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

export const TEX_ASFALTO = 6 // m por repetição

/** Brita: pedrinhas bege e cinza (a faixa usa uv em metros). */
export const texBrita = () => textura(256, (x, a) => {
  x.fillStyle = "#d6c08f"; x.fillRect(0, 0, 256, 256)
  for (let k = 0; k < 9000; k++) {
    const g = a()
    x.fillStyle = g > 0.66 ? "#f0e2bf" : g > 0.33 ? "#a88f64" : "#c4ab7c"
    x.beginPath(); x.arc(a() * 256, a() * 256, 0.8 + a() * 1.8, 0, 7); x.fill()
  }
}, 1 / 4)

/** Asfalto: grão miúdo e manchas, claro (a cor das faixas da pista multiplica por cima). */
export const texAsfalto = () => textura(256, (x, a) => {
  x.fillStyle = "#d8d8d8"; x.fillRect(0, 0, 256, 256)
  for (let k = 0; k < 40; k++) { // manchas largas
    const g = Math.trunc(190 + a() * 50)
    x.fillStyle = `rgba(${g},${g},${g},.35)`; x.beginPath(); x.arc(a() * 256, a() * 256, 10 + a() * 40, 0, 7); x.fill()
  }
  for (let k = 0; k < 9000; k++) { // grão
    const g = Math.trunc(130 + a() * 125)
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
export const texGrama = (e: Clima["estacao"] = "verao") => textura(512, (x, a) => {
  const t = GRAMA_DA[e]
  for (let f = 0; f < 4; f++) { x.fillStyle = t.faixas[f % 2]; x.fillRect(0, f * 128, 512, 128) }
  for (let k = 0; k < 60; k++) {
    x.fillStyle = a() > 0.5 ? t.manchas[0] : t.manchas[1]
    x.beginPath(); x.arc(a() * 512, a() * 512, 15 + a() * 60, 0, 7); x.fill()
  }
  const [er, eg, eb] = t.fioEscuro, [cr, cg, cb] = t.fioClaro
  for (let k = 0; k < 14000; k++) {
    const v = a()
    x.fillStyle = v > 0.5 ? `rgba(${er},${Math.trunc(eg + v * 60)},${eb},.5)` : `rgba(${cr},${Math.trunc(cg + v * 40)},${cb},.35)`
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
export const texNeve = () => textura(512, (x, a) => {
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
  grao(x, a, T, 14000, [[0.55, "rgba(255,255,255,.9)"], [0.1, "rgba(160,178,202,.35)"], [-1, "rgba(120,130,150,.4)"]])
}, 6000 / 24)

/**
 * A faixa entre a pista e o muro na neve: neve pisada e lama de neve (cinza, marrom), marcas de
 * pneu e borrifo do asfalto. Quem passa perto vê que é a beira de uma estrada, não um lençol.
 */
export const texLamaDeNeve = () => textura(512, (x, a) => {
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
  grao(x, a, T, 12000, [[0.6, "rgba(250,252,255,.7)"], [0.2, "rgba(110,105,100,.35)"], [-1, "rgba(70,70,74,.4)"]], () => 1 + (a() > 0.85 ? 1 : 0))
}, 6000 / 24)

/** Concreto da cidade: placas de 4 m com junta, manchas e grão (a Rua do Porto). */
export const texConcreto = () => textura(512, (x, a) => {
  x.fillStyle = "#8d8f94"; x.fillRect(0, 0, 512, 512)
  for (let k = 0; k < 50; k++) {
    x.fillStyle = a() > 0.5 ? "rgba(40,40,48,.16)" : "rgba(200,200,210,.10)"
    x.beginPath(); x.arc(a() * 512, a() * 512, 10 + a() * 50, 0, 7); x.fill()
  }
  for (let k = 0; k < 12000; k++) { const g = Math.trunc(100 + a() * 90); x.fillStyle = `rgba(${g},${g},${g + 6},.5)`; x.fillRect(a() * 512, a() * 512, 1, 1) }
  x.fillStyle = "rgba(30,30,36,.55)"
  for (let k = 0; k < 6; k++) { x.fillRect(k * 512 / 6, 0, 2, 512); x.fillRect(0, k * 512 / 6, 512, 2) }
}, 6000 / 24)

/** A areia da praia (a faixa entre o muro da Orla e o mar): areia clara com uns tufos de capim. */
export const texAreia = () => textura(512, (x, a) => {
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

/**
 * O chão do Litoral fora da praia (dono, 18/12: "por que só tem deserto? não acho que é assim
 * que o litoral funciona"): restinga verde, capim baixo e moitas escuras, com clareiras de areia.
 */
export const texRestinga = () => textura(512, (x, a) => {
  x.fillStyle = "#7d9447"; x.fillRect(0, 0, 512, 512)
  for (let k = 0; k < 26; k++) { // clareiras de areia
    x.fillStyle = a() > 0.5 ? "rgba(214,190,140,.55)" : "rgba(196,176,128,.4)"
    x.beginPath(); x.arc(a() * 512, a() * 512, 10 + a() * 38, 0, 7); x.fill()
  }
  for (let k = 0; k < 70; k++) { // moitas e manchas de mato
    x.fillStyle = a() > 0.5 ? "rgba(52,92,40,.45)" : "rgba(120,150,70,.35)"
    x.beginPath(); x.arc(a() * 512, a() * 512, 6 + a() * 30, 0, 7); x.fill()
  }
  for (let k = 0; k < 9000; k++) { const g = a(); x.fillStyle = g > 0.55 ? "rgba(170,190,100,.5)" : g > 0.2 ? "rgba(60,95,40,.45)" : "rgba(220,200,150,.4)"; x.fillRect(a() * 512, a() * 512, 1, 2) }
}, 6000 / 24)

/** A poça: uma mancha de borda macia e irregular (o canal alfa faz a forma). */
export function texPoca(): CanvasTexture {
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
export const texBeiraDeNeve = () => textura(64, (x, r) => {
  for (let k = 0; k < 900; k++) {
    const u = r(), a = r() * u * u
    x.fillStyle = `rgba(255,255,255,${a.toFixed(2)})`; x.fillRect(r() * 64, u * 64, 2 + r() * 4, 1 + r() * 2)
  }
}, 1)

/** Textura do chão de cada ambiente (cenario.ts `Ambiente.chao`). */
const TEX_CHAO: Record<Ambiente["chao"], () => CanvasTexture> = { grama: texGrama, concreto: texConcreto, areia: texAreia, restinga: texRestinga }

/** O chão do ambiente no clima: a neve cobre tudo; a grama segue a estação. */
export function texDoChao(amb: Ambiente, c: Clima): () => CanvasTexture {
  if (c.tempo === "neve") return texNeve
  return amb.chao === "grama" ? () => texGrama(c.estacao) : TEX_CHAO[amb.chao]
}
