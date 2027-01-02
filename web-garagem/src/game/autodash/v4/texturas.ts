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
  // brita da massa aparecendo: pedrinhas claras com a sombra embaixo. Eram 130 quase brancas
  // (215–255): de longe viravam sal e pimenta, o asfalto ficava "sujo" (pacote I, 28/12: 70, cinza claro)
  for (let k = 0; k < 70; k++) {
    const px = a() * 253, py = a() * 253, g = Math.trunc(168 + a() * 34)
    x.fillStyle = "rgba(95,95,95,.35)"; x.fillRect(px, py + 1, 2, 2)
    x.fillStyle = `rgb(${g},${g},${g})`; x.fillRect(px, py, 2, 2)
  }
  // trincas seladas com piche, finas; desenhadas também deslocadas de um ladrilho para emendar
  x.strokeStyle = "rgba(70,70,74,.45)"; x.lineWidth = 1.2
  for (let k = 0; k < 2; k++) {
    let px = a() * 256, py = a() * 256
    const passos: [number, number][] = [[px, py]], rumo = a() * 6.3
    for (let j = 0; j < 7; j++) { px += Math.cos(rumo) * 11 + (a() - 0.5) * 12; py += Math.sin(rumo) * 11 + (a() - 0.5) * 12; passos.push([px, py]) }
    for (const dx of [-256, 0, 256]) for (const dy of [-256, 0, 256]) {
      x.beginPath(); passos.forEach(([qx, qy], j) => (j ? x.lineTo(qx + dx, qy + dy) : x.moveTo(qx + dx, qy + dy))); x.stroke()
    }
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

/**
 * Grama: faixas de corte e tufos em duas escalas, nos tons da estação. Dono, 28/12 ("a grama também
 * poderia ter um up"): as faixas de corte mais leves (eram blocos de cor que marcavam o ladrilho de
 * 24 m), as manchas macias (degradê, não círculo de borda dura), mais folhas e de três tons, e uns
 * trevos escuros e pontinhos de terra.
 */
export const texGrama = (e: Clima["estacao"] = "verao") => textura(512, (x, a) => {
  const t = GRAMA_DA[e], T = 512
  x.fillStyle = t.faixas[0]; x.fillRect(0, 0, T, T)
  // as faixas do cortador, de leve (a cor da outra faixa a 45%)
  x.globalAlpha = 0.45; x.fillStyle = t.faixas[1]
  for (let f = 1; f < 4; f += 2) x.fillRect(0, f * 128, T, 128)
  x.globalAlpha = 1
  // manchas macias, repetidas nas bordas para emendar
  for (let k = 0; k < 36; k++) {
    const cx = a() * T, cy = a() * T, r = 30 + a() * 80, cor = a() > 0.5 ? t.manchas[0] : t.manchas[1]
    for (const dx of [-T, 0, T]) for (const dy of [-T, 0, T]) {
      const g = x.createRadialGradient(cx + dx, cy + dy, 0, cx + dx, cy + dy, r)
      g.addColorStop(0, cor); g.addColorStop(1, cor.replace(/,[^,]*\)$/, ",0)"))
      x.fillStyle = g; x.fillRect(cx + dx - r, cy + dy - r, 2 * r, 2 * r)
    }
  }
  const [er, eg, eb] = t.fioEscuro, [cr, cg, cb] = t.fioClaro
  // os trevos: grupinhos escuros
  for (let k = 0; k < 90; k++) {
    const cx = a() * T, cy = a() * T
    x.fillStyle = `rgba(${er},${eg + 10},${eb},.45)`
    for (let q = 0; q < 3; q++) { x.beginPath(); x.arc(cx + (a() - 0.5) * 5, cy + (a() - 0.5) * 5, 1.6 + a(), 0, 7); x.fill() }
  }
  // as folhas: três tons, de 2 a 4 px de comprido
  for (let k = 0; k < 26000; k++) {
    const v = a(), px = a() * T, py = a() * T, h = 2 + Math.floor(a() * 3)
    x.fillStyle = v > 0.62 ? `rgba(${er},${Math.trunc(eg + v * 50)},${eb},.5)` : v > 0.25 ? `rgba(${cr},${Math.trunc(cg + v * 40)},${cb},.4)` : `rgba(${Math.trunc((er + cr) / 2)},${Math.trunc((eg + cg) / 2)},${Math.trunc((eb + cb) / 2)},.45)`
    x.fillRect(px, py, 1, h)
  }
  // pontinhos de terra
  for (let k = 0; k < 160; k++) { x.fillStyle = "rgba(110,90,60,.35)"; x.fillRect(a() * T, a() * T, 2, 1) }
  for (const [k, cor] of (t.pontos ?? []).entries()) {
    x.fillStyle = cor
    for (let q = 0; q < (e === "outono" ? 260 : 140) / (k + 1); q++) x.fillRect(a() * T, a() * T, e === "outono" ? 3 : 2, 2)
  }
}, 6000 / 24)

/**
 * Uma mancha macia (elipse com degradê até sumir), repetida nas bordas para o ladrilho emendar.
 * O degradê termina na mesma cor, transparente: para "rgba(0,0,0,0)" o meio puxava para o cinza
 * e a neve ficava suja (28/12). Os chãos dos outros biomas usavam círculos de borda dura, que,
 * repetidos a cada 24 m, liam como bolinhas carimbadas no campo: agora são estas.
 */
function manchaMacia(x: CanvasRenderingContext2D, T: number, cx: number, cy: number, rx: number, ry: number, ang: number, cor: string) {
  for (const dx of [-T, 0, T]) for (const dy of [-T, 0, T]) {
    if (cx + dx + rx < 0 || cx + dx - rx > T || cy + dy + rx < 0 || cy + dy - rx > T) continue
    x.save(); x.translate(cx + dx, cy + dy); x.rotate(ang); x.scale(1, ry / rx)
    const g = x.createRadialGradient(0, 0, 0, 0, 0, rx)
    g.addColorStop(0, cor); g.addColorStop(1, cor.replace(/,[^,]*\)$/, ",0)"))
    x.fillStyle = g; x.fillRect(-rx, -rx, 2 * rx, 2 * rx)
    x.restore()
  }
}

/**
 * Neve no chão (dono, 08/12: "neve com textura, não essas coisas que só deixam o mapa branco"; 28/12:
 * "a neve em si, a que está por cima da grama, está feia"). Era cinza, com os traços duros das ondas
 * e do capim que, repetidos a cada 24 m, viravam riscos brancos pelo campo todo. Agora é neve
 * fofa: o branco puxado para o azul, o relevo só em manchas macias de luz e de sombra azul (nada
 * de linha), a crista das ondas do vento como faixas largas e borradas, e o brilho dos cristais
 * em pontinhos claros. O chão ainda aparece, bem de leve, onde a camada é fina.
 */
export const texNeve = () => textura(512, (x, a) => {
  const T = 512
  x.fillStyle = "#f2f6fb"; x.fillRect(0, 0, T, T)
  const mancha = (cx: number, cy: number, rx: number, ry: number, ang: number, cor: string) => manchaMacia(x, T, cx, cy, rx, ry, ang, cor)
  // o relevo largo: sombra azul e luz, em duas escalas
  for (let k = 0; k < 18; k++) mancha(a() * T, a() * T, 90 + a() * 120, 90 + a() * 120, 0, a() > 0.5 ? "rgba(206,220,240,.4)" : "rgba(255,255,255,.75)")
  // as ondas do vento: faixas compridas e borradas, a sombra azul de um lado e a luz do outro
  for (let k = 0; k < 22; k++) {
    const cx = a() * T, cy = a() * T, L = 60 + a() * 90, ang = 0.25 + (a() - 0.5) * 0.3
    mancha(cx, cy + 6, L, 10 + a() * 8, ang, "rgba(196,212,236,.34)")
    mancha(cx, cy, L * 0.9, 7 + a() * 6, ang, "rgba(255,255,255,.8)")
  }
  // o chão aparecendo onde a camada é fina, bem de leve
  for (let k = 0; k < 4; k++) mancha(a() * T, a() * T, 18 + a() * 26, 8 + a() * 10, a() * 3, "rgba(150,150,140,.12)")
  // os cristais: pontinhos claros e uns de sombra azul, miúdos
  grao(x, a, T, 9000, [[0.6, "rgba(255,255,255,.95)"], [-1, "rgba(176,192,216,.3)"]])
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
  // manchas macias de sujeira e de concreto lavado, e umas de óleo, pequenas e escuras
  for (let k = 0; k < 50; k++) { const rr = 14 + a() * 60; manchaMacia(x, 512, a() * 512, a() * 512, rr, rr * (0.5 + a() * 0.5), a() * 3, a() > 0.5 ? "rgba(40,40,48,.22)" : "rgba(205,205,214,.16)") }
  for (let k = 0; k < 10; k++) { const rr = 5 + a() * 12; manchaMacia(x, 512, a() * 512, a() * 512, rr, rr * 0.7, a() * 3, "rgba(20,20,26,.3)") }
  for (let k = 0; k < 12000; k++) { const g = Math.trunc(100 + a() * 90); x.fillStyle = `rgba(${g},${g},${g + 6},.5)`; x.fillRect(a() * 512, a() * 512, 1, 1) }
  x.fillStyle = "rgba(30,30,36,.55)"
  for (let k = 0; k < 6; k++) { x.fillRect(k * 512 / 6, 0, 2, 512); x.fillRect(0, k * 512 / 6, 512, 2) }
}, 6000 / 24)

/**
 * A areia da praia (a faixa entre o muro da Orla e o mar): areia clara com uns tufos de capim.
 * Na chuva a areia molhada escurece; na neve, a neve cobre a praia em montes, com a areia
 * aparecendo onde o vento varreu (a praia não fica dourada no meio do inverno branco).
 */
export const texAreia = (t: Clima["tempo"] = "seco") => textura(512, (x, a) => {
  x.fillStyle = t === "chuva" ? "#a8936c" : "#d9c193"; x.fillRect(0, 0, 512, 512)
  for (let k = 0; k < 60; k++) { const rr = 20 + a() * 70; manchaMacia(x, 512, a() * 512, a() * 512, rr, rr * (0.4 + a() * 0.5), 0.4 + (a() - 0.5) * 0.4, a() > 0.6 ? "rgba(150,120,80,.22)" : "rgba(250,235,200,.24)") }
  // as marolas que o vento desenha na areia: faixas finas e macias, todas para o mesmo lado
  for (let k = 0; k < 40; k++) { const cx = a() * 512, cy = a() * 512, L = 30 + a() * 60; manchaMacia(x, 512, cx, cy + 3, L, 3 + a() * 2, 0.4, "rgba(160,130,90,.2)"); manchaMacia(x, 512, cx, cy, L, 2.5 + a() * 2, 0.4, "rgba(255,246,220,.3)") }
  for (let k = 0; k < 9000; k++) { const g = a(); x.fillStyle = g > 0.5 ? "rgba(255,244,214,.45)" : "rgba(150,122,82,.4)"; x.fillRect(a() * 512, a() * 512, 1, 1) }
  for (let k = 0; k < 90; k++) { // tufos de capim da restinga
    const cx = a() * 512, cy = a() * 512
    x.fillStyle = a() > 0.5 ? "rgba(96,122,56,.7)" : "rgba(130,146,70,.6)"
    for (let f = 0; f < 7; f++) x.fillRect(cx + (a() - 0.5) * 10, cy + (a() - 0.5) * 6, 1, 3 + a() * 4)
  }
  if (t === "chuva") { // marcas de água escorrida e poças rasas
    for (let k = 0; k < 40; k++) { x.fillStyle = "rgba(70,62,50,.25)"; x.beginPath(); x.ellipse(a() * 512, a() * 512, 8 + a() * 26, 3 + a() * 8, a() * 3, 0, 7); x.fill() }
  }
  if (t === "neve") { // a neve por cima: montes largos e macios, sombra azul de um lado
    for (let k = 0; k < 120; k++) {
      const cx = a() * 512, cy = a() * 512, r = 30 + a() * 70
      x.fillStyle = "rgba(160,178,200,.35)"; x.beginPath(); x.ellipse(cx + 4, cy + 5, r, r * 0.6, 0.3, 0, 7); x.fill()
      x.fillStyle = "rgba(244,247,250,.92)"; x.beginPath(); x.ellipse(cx, cy, r, r * 0.6, 0.3, 0, 7); x.fill()
    }
    for (let k = 0; k < 4000; k++) { x.fillStyle = a() > 0.5 ? "rgba(255,255,255,.7)" : "rgba(190,205,222,.5)"; x.fillRect(a() * 512, a() * 512, 1, 1) }
  }
}, 6000 / 24)

/**
 * O chão do Litoral fora da praia (dono, 18/12: "por que só tem deserto? não acho que é assim
 * que o litoral funciona"): restinga verde, capim baixo e moitas escuras, com clareiras de areia.
 */
const RESTINGA: Record<Clima["estacao"], { fundo: string; mato: [string, string]; fio: [string, string]; flores?: string[] }> = {
  verao: { fundo: "#7d9447", mato: ["rgba(52,92,40,.45)", "rgba(120,150,70,.35)"], fio: ["rgba(170,190,100,.5)", "rgba(60,95,40,.45)"] },
  primavera: { fundo: "#7f9a48", mato: ["rgba(52,96,40,.45)", "rgba(126,160,72,.35)"], fio: ["rgba(176,198,104,.5)", "rgba(60,98,40,.45)"], flores: ["#f9a8d4", "#facc15", "#ffffff", "#c084fc"] },
  // no outono e no inverno o capim da restinga seca e fica palha; as moitas seguem escuras
  outono: { fundo: "#8f9450", mato: ["rgba(70,90,40,.45)", "rgba(170,150,80,.35)"], fio: ["rgba(196,180,110,.5)", "rgba(90,100,50,.45)"] },
  inverno: { fundo: "#878a5a", mato: ["rgba(64,80,46,.45)", "rgba(160,150,100,.35)"], fio: ["rgba(186,176,130,.5)", "rgba(84,92,58,.45)"] },
}

export const texRestinga = (e: Clima["estacao"] = "verao") => textura(512, (x, a) => {
  const t = RESTINGA[e]
  x.fillStyle = t.fundo; x.fillRect(0, 0, 512, 512)
  for (let k = 0; k < 26; k++) { const rr = 14 + a() * 46; manchaMacia(x, 512, a() * 512, a() * 512, rr, rr * (0.5 + a() * 0.5), a() * 3, a() > 0.5 ? "rgba(214,190,140,.6)" : "rgba(196,176,128,.45)") } // clareiras de areia
  for (let k = 0; k < 70; k++) { const rr = 8 + a() * 34; manchaMacia(x, 512, a() * 512, a() * 512, rr, rr * (0.6 + a() * 0.4), a() * 3, a() > 0.5 ? t.mato[0] : t.mato[1]) } // moitas e manchas de mato
  for (let k = 0; k < 9000; k++) { const g = a(); x.fillStyle = g > 0.55 ? t.fio[0] : g > 0.2 ? t.fio[1] : "rgba(220,200,150,.4)"; x.fillRect(a() * 512, a() * 512, 1, 2) }
  if (t.flores) for (let k = 0; k < 160; k++) { x.fillStyle = t.flores[k % t.flores.length]; x.fillRect(a() * 512, a() * 512, 2, 2) }
}, 6000 / 24)

/**
 * O chão do Sertão (estudo 15-sertao.md): terra vermelha batida com rachaduras, cascalho e tufos
 * de capim seco. Na chuva a caatinga brota (manchas de verde por cima); na primavera, um verde
 * ralo e flores miúdas; no inverno e no outono o capim fica palha.
 */
export const texTerra = (e: Clima["estacao"] = "verao", t: Clima["tempo"] = "seco") => textura(512, (x, a) => {
  const chuva = t === "chuva"
  x.fillStyle = chuva ? "#8a5a3a" : "#b07a50"; x.fillRect(0, 0, 512, 512)
  for (let k = 0; k < 50; k++) { const rr = 18 + a() * 60; manchaMacia(x, 512, a() * 512, a() * 512, rr, rr * (0.5 + a() * 0.5), a() * 3, a() > 0.5 ? "rgba(200,150,105,.36)" : "rgba(120,72,44,.3)") } // terra mais clara e mais escura
  // pedrinhas: um ponto claro com a sombra embaixo
  for (let k = 0; k < 260; k++) { const px = a() * 512, py = a() * 512, rr = 1 + a() * 2.2; x.fillStyle = "rgba(70,44,30,.45)"; x.fillRect(px, py + 1, rr + 1, rr); x.fillStyle = a() > 0.5 ? "rgba(214,200,180,.8)" : "rgba(170,150,130,.8)"; x.fillRect(px, py, rr, rr) }
  // as rachaduras da terra seca: linhas quebradas que se encontram
  x.strokeStyle = chuva ? "rgba(70,40,25,.35)" : "rgba(92,54,32,.55)"; x.lineWidth = 1.2
  for (let k = 0; k < 70; k++) {
    let px = a() * 512, py = a() * 512
    x.beginPath(); x.moveTo(px, py)
    for (let s = 0; s < 5; s++) { px += (a() - 0.5) * 40; py += (a() - 0.5) * 40; x.lineTo(px, py) }
    x.stroke()
  }
  for (let k = 0; k < 7000; k++) { const g = a(); x.fillStyle = g > 0.6 ? "rgba(230,190,150,.45)" : g > 0.3 ? "rgba(110,70,45,.4)" : "rgba(160,150,140,.5)"; x.fillRect(a() * 512, a() * 512, 1 + (g < 0.1 ? 1 : 0), 1) }
  // capim: palha na seca; verde na chuva e um pouco na primavera
  const capim = chuva ? ["rgba(80,140,50,.75)", "rgba(110,160,60,.7)"] : e === "primavera" ? ["rgba(130,150,70,.7)", "rgba(190,170,100,.65)"] : ["rgba(196,170,110,.7)", "rgba(170,140,90,.65)"]
  for (let k = 0; k < (chuva ? 260 : 120); k++) {
    const cx = a() * 512, cy = a() * 512
    x.fillStyle = capim[k % 2]
    for (let f = 0; f < 8; f++) x.fillRect(cx + (a() - 0.5) * 12, cy + (a() - 0.5) * 7, 1, 3 + a() * 5)
  }
  if (chuva) for (let k = 0; k < 40; k++) { const rr = 12 + a() * 34; manchaMacia(x, 512, a() * 512, a() * 512, rr, rr * 0.7, a() * 3, "rgba(70,120,45,.4)") }
  if (e === "primavera" && !chuva) for (let k = 0; k < 120; k++) { x.fillStyle = ["#facc15", "#ffffff", "#f472b6"][k % 3]; x.fillRect(a() * 512, a() * 512, 2, 2) }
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

/**
 * Grão de duas cores com `fillRect` (sem Path2D): as texturas das pistas novas são pintadas ao montar
 * o cenário, e os testes do cenário rodam sem navegador (o canvas de mentira não tem Path2D).
 */
function pontilhar(x: CanvasRenderingContext2D, a: () => number, T: number, n: number, claro: string, escuro: string) {
  for (const cor of [claro, escuro]) { x.fillStyle = cor; for (let k = 0; k < n / 2; k++) x.fillRect(a() * T, a() * T, 1, 1) }
}

/**
 * Taco do Quarto (estudo 19, frente 1): tábuas de madeira no chão, na escala do brinquedo (~1:64:
 * a tábua de 7 cm vira ~4,8 m). Cinco tábuas por ladrilho de 24 m, com emenda desencontrada.
 * Dono, 28/12 ("subir a qualidade do cenário do quarto"): o veio era um risco reto e a tábua uma
 * cor chapada. Agora o veio ondula pela tábua, há nós com os anéis em volta, a tábua tem o
 * chanfro (a borda mais escura, o meio com o brilho do verniz) e manchas macias de uso.
 */
export const texTaco = () => textura(512, (x, a) => {
  const T = 512, tons = ["#9a6334", "#a86e3b", "#8c5a2f", "#b0763f", "#93602f"]
  const L = T / 5
  for (let f = 0; f < 5; f++) {
    // a emenda de cada fileira cai num lugar diferente (o desenho de tábua corrida)
    const corte = a() * T
    for (const [y0, x0, w] of [[f * L, -T + corte, T], [f * L, corte, T]] as const) {
      x.save(); x.beginPath(); x.rect(x0, y0, w, L); x.clip()
      x.fillStyle = tons[Math.floor(a() * tons.length)]; x.fillRect(x0, y0, w, L)
      // o verniz: o meio da tábua mais claro, as bordas do chanfro mais escuras
      const v = x.createLinearGradient(0, y0, 0, y0 + L)
      v.addColorStop(0, "rgba(50,26,10,.32)"); v.addColorStop(0.12, "rgba(255,225,180,0)"); v.addColorStop(0.45, "rgba(255,228,186,.12)")
      v.addColorStop(0.88, "rgba(255,225,180,0)"); v.addColorStop(1, "rgba(40,20,8,.38)")
      x.fillStyle = v; x.fillRect(x0, y0, w, L)
      // o veio: linhas que ondulam ao longo da tábua, umas escuras e umas claras
      x.lineWidth = 1
      for (let k = 0; k < 26; k++) {
        const yb = y0 + 4 + a() * (L - 8), amp = 1 + a() * 4, onda = 60 + a() * 140, fase = a() * 7
        x.strokeStyle = a() > 0.4 ? `rgba(58,30,12,${0.12 + a() * 0.14})` : `rgba(255,222,172,${0.06 + a() * 0.08})`
        x.beginPath()
        for (let px = x0; px <= x0 + w; px += 8) { const py = yb + Math.sin(px / onda + fase) * amp; if (px === x0) x.moveTo(px, py); else x.lineTo(px, py) }
        x.stroke()
      }
      // um ou dois nós: o miolo escuro e os anéis que o veio contorna
      for (let k = 0, nk = a() > 0.45 ? 1 + (a() > 0.7 ? 1 : 0) : 0; k < nk; k++) {
        const cx = x0 + a() * w, cy = y0 + L * (0.3 + a() * 0.4), r = 3 + a() * 4
        for (let q = 4; q >= 1; q--) { x.strokeStyle = `rgba(60,30,10,${0.1 + 0.06 * (4 - q)})`; x.beginPath(); x.ellipse(cx, cy, r * q * 1.8, r * q * 0.6, 0, 0, 7); x.stroke() }
        x.fillStyle = "rgba(50,24,8,.7)"; x.beginPath(); x.ellipse(cx, cy, r, r * 0.7, 0, 0, 7); x.fill()
      }
      x.restore()
      x.fillStyle = "rgba(40,22,8,.75)"; x.fillRect(x0 + w - 2, y0, 2, L)
    }
    x.fillStyle = "rgba(40,22,8,.8)"; x.fillRect(0, f * L, T, 3)
  }
  // o uso: manchas macias, umas mais gastas (claras) e umas mais escuras
  for (let k = 0; k < 14; k++) { const r = 30 + a() * 70; manchaMacia(x, T, a() * T, a() * T, r, r * 0.6, a() * 3, a() > 0.5 ? "rgba(255,226,180,.1)" : "rgba(50,26,10,.12)") }
  pontilhar(x, a, T, 3000, "rgba(255,230,190,.12)", "rgba(50,28,10,.14)")
}, 6000 / 24)

/**
 * O tapete do Quarto: a barra de losangos na borda e o miolo de lã com um desenho de rua (o
 * tapete de brincar de carrinho: quadras, cruzamentos e faixa de pedestre). `repete` 1: uma
 * vez no tapete inteiro.
 */
export const texTapete = () => textura(512, (x, a) => {
  x.fillStyle = "#3f6fa8"; x.fillRect(0, 0, 512, 512)
  x.fillStyle = "#7cb35a"; x.fillRect(40, 40, 432, 432)
  // as ruas do tapete
  x.fillStyle = "#5b5f66"
  for (const k of [150, 330]) { x.fillRect(40, k, 432, 34); x.fillRect(k, 40, 34, 432) }
  x.fillStyle = "#f4f4f4"
  for (const k of [150, 330]) for (let q = 48; q < 472; q += 22) { x.fillRect(q, k + 16, 11, 2); x.fillRect(k + 16, q, 2, 11) }
  // quadras com casinhas e um lago
  const cores = ["#e2574c", "#f2c14e", "#f7f1e3", "#8e6cbd"]
  for (let k = 0; k < 18; k++) { x.fillStyle = cores[k % 4]; x.fillRect(60 + a() * 380, 60 + a() * 380, 16, 16) }
  x.fillStyle = "#4aa3df"; x.beginPath(); x.arc(240, 250, 38, 0, 7); x.fill()
  // a barra: losangos na borda azul
  x.fillStyle = "#f2c14e"
  for (let q = 0; q < 512; q += 32) for (const [px, py] of [[q + 16, 20], [q + 16, 492], [20, q + 16], [492, q + 16]]) {
    x.beginPath(); x.moveTo(px, py - 10); x.lineTo(px + 10, py); x.lineTo(px, py + 10); x.lineTo(px - 10, py); x.closePath(); x.fill()
  }
  // a lã: fiapos claros e escuros
  pontilhar(x, a, 512, 9000, "rgba(255,255,255,.12)", "rgba(0,0,0,.14)")
}, 1)

/**
 * A pista de autorama (Quarto): plástico cinza-chumbo com as duas fendas do carrinho (o trilho de
 * metal dos lados de cada uma) e a emenda das peças. Na `faixa` da pista: u = lado (m), v = metro.
 * Ladrilho: a largura inteira (10 m) por uma peça de 22 m.
 */
export function texAutorama(): CanvasTexture {
  const t = textura(256, (x, a) => {
    x.fillStyle = "#3b3e44"; x.fillRect(0, 0, 256, 256)
    pontilhar(x, a, 256, 2500, "rgba(255,255,255,.05)", "rgba(0,0,0,.10)")
    for (const u of [0.27, 0.73]) {
      const c = u * 256
      x.fillStyle = "#c9ccd1"; x.fillRect(c - 9, 0, 3, 256); x.fillRect(c + 6, 0, 3, 256) // o trilho
      x.fillStyle = "#111215"; x.fillRect(c - 3, 0, 6, 256) // a fenda
    }
    x.fillStyle = "#e9e9e9"; x.fillRect(0, 0, 4, 256); x.fillRect(252, 0, 4, 256) // a borda pintada
    // a emenda da peça (os encaixes de rabo de andorinha)
    x.fillStyle = "#1e2024"; x.fillRect(0, 0, 256, 3)
    for (const u of [0.12, 0.5, 0.88]) { x.fillRect(u * 256 - 8, 0, 16, 9); x.fillStyle = "#2a2d32"; x.fillRect(u * 256 - 5, 3, 10, 4); x.fillStyle = "#1e2024" }
  }, 1)
  t.repeat.set(1, 1)
  return t
}

/**
 * Fachada de prédio à noite (Circuito do Centro): o desenho (concreto, vidro, vão das janelas) e o que
 * acende (as janelas acesas, quentes ou frias, algumas com a cortina meio fechada). 8 janelas por 8
 * andares no ladrilho: o prédio repete o ladrilho na altura e a instância estica na largura.
 */
export function texFachadaNoite(): [CanvasTexture, CanvasTexture] {
  const W = 256, H = 256
  const cvs = [0, 1].map(() => { const c = document.createElement("canvas"); c.width = W; c.height = H; return c })
  const [f, e] = cvs.map((c) => c.getContext("2d")!)
  let semente = 777
  const a = () => ((semente = (semente * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
  f.fillStyle = "#7a7e8a"; f.fillRect(0, 0, W, H)
  e.fillStyle = "#000000"; e.fillRect(0, 0, W, H)
  const quentes = ["#ffd58a", "#ffe2a8", "#fff1cf", "#ffb347"], frias = ["#a9dcff", "#cfe8ff", "#8fc7ff"]
  for (let andar = 0; andar < 8; andar++) {
    f.fillStyle = "rgba(40,42,50,.35)"; f.fillRect(0, andar * 32 + 28, W, 4) // a laje entre os andares
    for (let c = 0; c < 8; c++) {
      const x0 = c * 32 + 6, y0 = andar * 32 + 6, r = a()
      f.fillStyle = "#1b2030"; f.fillRect(x0, y0, 20, 20)
      f.fillStyle = "rgba(255,255,255,.08)"; f.fillRect(x0, y0, 20, 3) // reflexo no vidro
      if (r < 0.42) {
        const lista = a() < 0.7 ? quentes : frias
        e.fillStyle = lista[Math.floor(a() * lista.length)]; e.fillRect(x0, y0, 20, 20)
        if (a() < 0.35) { e.fillStyle = "#3a2a18"; e.fillRect(x0, y0, 20, 6 + a() * 8) } // a cortina
      } else if (r < 0.52) { e.fillStyle = "#26365a"; e.fillRect(x0, y0, 20, 20) } // a tevê ligada
    }
  }
  return cvs.map((c) => { const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.colorSpace = SRGBColorSpace; return t }) as [CanvasTexture, CanvasTexture]
}

/**
 * O piso da garagem (Subsolo): concreto liso polido, mais escuro que o da rua, com mancha de óleo e
 * marca de pneu; a faixa amarela das vagas fica nas malhas do cenário.
 */
export const texPisoGaragem = () => textura(512, (x, a) => {
  x.fillStyle = "#6e7177"; x.fillRect(0, 0, 512, 512)
  for (let k = 0; k < 40; k++) {
    x.fillStyle = a() > 0.65 ? "rgba(20,20,24,.22)" : "rgba(210,212,220,.08)"
    x.beginPath(); x.arc(a() * 512, a() * 512, 8 + a() * 46, 0, 7); x.fill()
  }
  for (let k = 0; k < 10; k++) { x.fillStyle = "rgba(25,22,20,.35)"; x.beginPath(); x.ellipse(a() * 512, a() * 512, 6 + a() * 10, 3 + a() * 6, a() * 3, 0, 7); x.fill() } // óleo
  pontilhar(x, a, 512, 6000, "rgba(220,222,230,.18)", "rgba(30,30,34,.22)")
  x.fillStyle = "rgba(20,20,24,.5)"
  for (let k = 0; k < 4; k++) { x.fillRect(k * 128, 0, 2, 512); x.fillRect(0, k * 128, 512, 2) } // a junta de dilatação
}, 6000 / 24)

/** Textura do chão de cada ambiente (cenario.ts `Ambiente.chao`). */
const TEX_CHAO: Record<Ambiente["chao"], () => CanvasTexture> = { grama: texGrama, concreto: texConcreto, areia: texAreia, restinga: texRestinga, terra: texTerra, taco: texTaco }

/** O chão do ambiente no clima: a neve cobre tudo; a grama segue a estação. */
export function texDoChao(amb: Ambiente, c: Clima): () => CanvasTexture {
  if (c.tempo === "neve") return texNeve
  if (amb.chao === "grama") return () => texGrama(c.estacao)
  if (amb.chao === "restinga") return () => texRestinga(c.estacao)
  if (amb.chao === "areia") return () => texAreia(c.tempo)
  if (amb.chao === "terra") return () => texTerra(c.estacao, c.tempo)
  return TEX_CHAO[amb.chao]
}
