// AutoDash V4 — o carro desenhado. Só desenho: a física não sabe de nada disto.
//
// Antes era um caixote com uma caixa em cima ("parece jogo do roblox", playtest de
// 04/12). Agora a carroceria é um perfil lateral de cupê extrudado na largura, com
// chanfro, cabine de vidro mais estreita, asa sobre suportes, faróis, lanternas,
// rodas com aro e raios, e uma sombra macia no chão. A pintura é escolhida pelo jogador
// (PINTURAS) e muda sem remontar o carro.
import {
  AdditiveBlending, BoxGeometry, CanvasTexture, ConeGeometry, CylinderGeometry, ExtrudeGeometry, Group, type Material, Mesh, MeshBasicMaterial,
  MeshLambertMaterial, MeshPhongMaterial, PlaneGeometry, Shape, TorusGeometry, Vector3,
} from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import type { CarroDef } from "./carro"

/** Pinturas: cor da carroceria e do detalhe (faixa, asa, retrovisores). */
export const PINTURAS = [
  { nome: "Vermelho corsa", corpo: 0xd11a2a, detalhe: 0x111111 },
  { nome: "Azul pista", corpo: 0x1d5fd6, detalhe: 0xf4f4f4 },
  { nome: "Amarelo", corpo: 0xf2c014, detalhe: 0x111111 },
  { nome: "Verde inglês", corpo: 0x0f5a3a, detalhe: 0xe9d9a8 },
  { nome: "Laranja", corpo: 0xf26b1d, detalhe: 0x1a1a1a },
  { nome: "Branco", corpo: 0xf0f0f0, detalhe: 0xd11a2a },
  { nome: "Preto", corpo: 0x161616, detalhe: 0xf2c014 },
  { nome: "Prata", corpo: 0xa9adb3, detalhe: 0x1d5fd6 },
] as const

const COR = { vidro: 0x14181f, pneu: 0x161616, aro: 0xc9ccd1, farol: 0xfff6d8, fantasma: 0x7dd3fc, plastico: 0x1b1b1b }

/**
 * Perfil lateral (x para a frente, y para cima), em fração do comprimento e em metros
 * de altura. A frente é baixa e em cunha, o teto cai num fastback até a traseira curta.
 */
const PERFIL_CORPO: readonly [number, number][] = [
  [0.5, 0.32], [0.5, 0.48], [0.44, 0.6], [0.3, 0.7], [0.12, 0.78], // capô
  [-0.3, 0.84], [-0.45, 0.86], [-0.5, 0.76], [-0.5, 0.42], [-0.47, 0.3], // traseira
]
const PERFIL_CABINE: readonly [number, number][] = [
  [0.12, 0.78], [-0.02, 1.2], [-0.22, 1.24], [-0.42, 0.88], [-0.3, 0.84],
]

function extrudar(pontos: readonly [number, number][], L: number, largura: number, chanfro: number) {
  const s = new Shape()
  pontos.forEach(([x, y], i) => (i ? s.lineTo(x * L, y) : s.moveTo(x * L, y)))
  s.closePath()
  const g = new ExtrudeGeometry(s, { depth: largura - 2 * chanfro, bevelEnabled: true, bevelThickness: chanfro, bevelSize: chanfro, bevelSegments: 3, curveSegments: 4 })
  g.translate(0, 0, -(largura - 2 * chanfro) / 2) // centrada na largura (z)
  g.computeVertexNormals()
  return g
}

/** Sombra macia: gradiente radial num plano deitado logo acima do chão. */
function sombra(L: number, W: number): Mesh {
  const cv = document.createElement("canvas"); cv.width = cv.height = 64
  const x = cv.getContext("2d")!, g = x.createRadialGradient(32, 32, 4, 32, 32, 32)
  g.addColorStop(0, "rgba(0,0,0,.55)"); g.addColorStop(1, "rgba(0,0,0,0)")
  x.fillStyle = g; x.fillRect(0, 0, 64, 64)
  const m = new Mesh(new PlaneGeometry(L * 1.25, W * 1.5), new MeshBasicMaterial({ map: new CanvasTexture(cv), transparent: true, depthWrite: false }))
  m.rotation.x = -Math.PI / 2; m.position.y = 0.025
  return m
}

/**
 * Monta o carro. A carroceria fica num grupo próprio (`chassi`), que inclina sobre as
 * rodas; cada roda tem um pivô que esterça e, dentro, a roda que gira.
 * `userData`: rodas, pivos, chassi, carroceria, luzFreio (material), chamas (escapamento), pintura (materiais da cor).
 */
export function montarCarro(def: CarroDef, fantasma = false, pintura = 0): Group {
  const g = new Group()
  const chassi = new Group(); g.add(chassi)
  const W = def.largura, L = def.comprimento
  const pt = PINTURAS[pintura % PINTURAS.length]
  const fant = () => new MeshBasicMaterial({ color: COR.fantasma, transparent: true, opacity: 0.3, depthWrite: false })
  const tinta = fantasma ? fant() : new MeshPhongMaterial({ color: pt.corpo, shininess: 90, specular: 0x666666 })
  const detalhe = fantasma ? tinta : new MeshPhongMaterial({ color: pt.detalhe, shininess: 60 })
  const fosco = (cor: number): Material => (fantasma ? tinta : new MeshLambertMaterial({ color: cor }))
  const vidro = fantasma ? tinta : new MeshPhongMaterial({ color: COR.vidro, shininess: 120, specular: 0xaaaaaa })

  // centrado no centro de massa: o perfil vai de -L/2 a L/2, um pouco para trás (motor
  // na frente, cabine recuada). A carroceria é mais estreita que as rodas: os
  // para-lamas saltam por cima delas, e é isso que dá forma ao carro visto de trás.
  const desloca = (def.a - def.b) / 2, CH = 0.08
  const Wc = W * 0.84
  const frente = desloca + L / 2 + CH, tras = desloca - L / 2 - CH
  const corpo = new Mesh(extrudar(PERFIL_CORPO, L, Wc, CH), tinta); corpo.position.x = desloca
  const cabine = new Mesh(extrudar(PERFIL_CABINE, L, Wc * 0.86, 0.06), vidro); cabine.position.x = desloca
  chassi.add(corpo, cabine)

  // rodas: pneu, aro claro e cinco raios para ver o giro, rente à borda do carro
  const R = 0.34, larguraPneu = 0.3, zRoda = W / 2 - larguraPneu / 2
  // para-lamas: meio cilindro na cor do carro sobre cada roda
  const arco = new CylinderGeometry(R + 0.1, R + 0.1, larguraPneu + 0.08, 16, 1, true, Math.PI / 2, Math.PI) // metade de cima, aberto dos lados
  arco.rotateX(Math.PI / 2)
  for (const x of [def.a, -def.b]) for (const z of [-zRoda, zRoda]) {
    const f = new Mesh(arco, tinta); f.position.set(x, R + 0.02, z); f.scale.set(1.15, 1, 1); chassi.add(f)
  }
  if (!fantasma) {
    // faixa no meio do capô
    const faixa = new Mesh(new BoxGeometry(L * 0.42, 0.012, 0.32), detalhe); faixa.position.set(desloca + L * 0.22, 0.765, 0); faixa.rotation.z = -0.19
    // asa: lâmina sobre dois suportes
    const lamina = new Mesh(new BoxGeometry(0.36, 0.05, W * 0.94), detalhe); lamina.position.set(tras + 0.25, 1.14, 0)
    for (const z of [-W * 0.26, W * 0.26]) { const s = new Mesh(new BoxGeometry(0.12, 0.3, 0.04), fosco(COR.plastico)); s.position.set(tras + 0.28, 0.98, z); chassi.add(s) }
    // saia e difusor em plástico escuro
    const saia = new Mesh(new BoxGeometry(L * 0.96, 0.12, Wc + 0.12), fosco(COR.plastico)); saia.position.set(desloca, 0.3, 0)
    const difusor = new Mesh(new BoxGeometry(0.3, 0.16, Wc * 0.9), fosco(COR.plastico)); difusor.position.set(tras + 0.1, 0.34, 0)
    // faróis, lanternas (acendem na freada) e escapamentos, para fora da carroceria
    const farol = new MeshBasicMaterial({ color: COR.farol })
    const luz = new MeshBasicMaterial({ color: 0x550000 })
    const cano = new CylinderGeometry(0.06, 0.06, 0.2, 10); cano.rotateZ(Math.PI / 2)
    // chama do escapamento: cone laranja aditivo, escondido; pisca na redução
    const fogo = new ConeGeometry(0.09, 0.55, 8, 1, true); fogo.rotateZ(Math.PI / 2); fogo.translate(-0.27, 0, 0)
    const matFogo = new MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.85, blending: AdditiveBlending, depthWrite: false })
    const chamas: Mesh[] = []
    for (const z of [-Wc * 0.36, Wc * 0.36]) {
      const f = new Mesh(new BoxGeometry(0.06, 0.1, 0.4), farol); f.position.set(frente - 0.08, 0.55, z); f.rotation.z = 0.6
      const l = new Mesh(new BoxGeometry(0.04, 0.1, 0.5), luz); l.position.set(tras - 0.005, 0.7, z)
      const e = new Mesh(cano, fosco(0x8a8f96)); e.position.set(tras - 0.02, 0.36, z * 0.55)
      const ch = new Mesh(fogo, matFogo); ch.position.set(tras - 0.1, 0.36, z * 0.55); ch.visible = false; chamas.push(ch)
      chassi.add(f, l, e, ch)
    }
    // faixa de luz entre as lanternas, como nos esportivos de hoje
    const barra = new Mesh(new BoxGeometry(0.03, 0.03, Wc * 0.4), luz); barra.position.set(tras - 0.005, 0.7, 0); chassi.add(barra)
    // retrovisores
    for (const z of [-Wc * 0.55, Wc * 0.55]) { const r = new Mesh(new BoxGeometry(0.16, 0.1, 0.14), detalhe); r.position.set(desloca + L * 0.06, 0.98, z); r.userData.retrovisor = true; chassi.add(r) }
    chassi.add(faixa, lamina, saia, difusor)
    g.userData.luzFreio = luz
    g.userData.chamas = chamas
    g.add(sombra(L, W))
  }

  const pneu = new CylinderGeometry(R, R, larguraPneu, 18); pneu.rotateX(Math.PI / 2)
  // aro e raios numa geometria só (uma chamada de desenho por roda em vez de seis)
  const aroCil = new CylinderGeometry(R * 0.68, R * 0.68, larguraPneu + 0.01, 14); aroCil.rotateX(Math.PI / 2)
  const raios = Array.from({ length: 5 }, (_, k) => new BoxGeometry(R * 1.25, 0.06, larguraPneu + 0.02).rotateZ((k * Math.PI) / 5))
  const aro = mergeGeometries([aroCil.toNonIndexed(), ...raios.map((r) => r.toNonIndexed())])!
  const pivos: Group[] = [], rodas: Mesh[] = []
  const matAro = fosco(COR.aro), matPneu = fosco(COR.pneu)
  for (const [x, z] of [[def.a, -zRoda], [def.a, zRoda], [-def.b, -zRoda], [-def.b, zRoda]]) {
    const pv = new Group(); pv.position.set(x, R, z); g.add(pv); pivos.push(pv)
    const r = new Mesh(pneu, matPneu); pv.add(r); rodas.push(r)
    if (!fantasma) {
      r.add(new Mesh(aro, matAro))
    }
  }
  g.userData.rodas = rodas
  g.userData.pivos = pivos
  g.userData.chassi = chassi
  g.userData.carroceria = chassi.children.filter((o) => !o.userData.retrovisor && !((g.userData.chamas ?? []) as Mesh[]).includes(o as Mesh)) // some na câmera de dentro (tapava o painel)
  g.userData.pintura = { tinta, detalhe }
  return g
}

/** Troca a pintura de um carro já montado (sem remontar). */
export function pintar(g: Group, pintura: number) {
  const p = g.userData.pintura as { tinta: MeshPhongMaterial; detalhe: MeshPhongMaterial } | undefined
  if (!p || !("specular" in p.tinta)) return // fantasma: não tem pintura
  const pt = PINTURAS[pintura % PINTURAS.length]
  p.tinta.color.setHex(pt.corpo); p.detalhe.color.setHex(pt.detalhe)
}

/**
 * Cockpit (câmera de dentro, pedido do dono em 05/12): painel, volante que gira com as
 * rodas, colunas do para-brisa, teto e portas, em volta do banco do motorista (à
 * esquerda). Vai dentro do `chassi`, então rola, mergulha e sobe a rampa com o carro.
 * Com a câmera aqui a carroceria e a cabine somem (de dentro, a lataria tapava o
 * painel); só os retrovisores continuam.
 * `userData`: volante (grupo que gira em x), olho (posição do olho no chassi).
 */
export function montarCockpit(def: CarroDef): Group {
  const g = new Group()
  const L = def.comprimento, Wc = def.largura * 0.84
  const desloca = (def.a - def.b) / 2
  const xPara = desloca + 0.12 * L, xTopo = desloca - 0.02 * L, xTras = desloca - 0.3 * L // base e topo do para-brisa, fim do teto
  const olho = new Vector3(desloca - 0.12 * L, 1.04, -0.32) // esquerda da física é -z
  const escuro = new MeshLambertMaterial({ color: 0x2a2c31 }), forro = new MeshLambertMaterial({ color: 0x3a3c41 }), preto = new MeshLambertMaterial({ color: 0x0c0c0e })
  const caixa = (w: number, h: number, d: number, m: Material, x: number, y: number, z: number) => { const b = new Mesh(new BoxGeometry(w, h, d), m); b.position.set(x, y, z); g.add(b); return b }
  // painel: do para-brisa até perto do volante, com uma aba sobre os mostradores
  // (vai até o assoalho: de dentro, a carroceria por baixo não aparece)
  caixa(0.55, 0.42, Wc * 0.96, escuro, xPara - 0.3, 0.61, 0)
  caixa(0.16, 0.05, 0.4, escuro, olho.x + 0.64, 0.845, olho.z)
  caixa(xPara - xTras, 0.04, Wc * 0.92, escuro, (xPara + xTras) / 2, 0.42, 0)
  // teto e colunas do para-brisa
  caixa(xTopo - xTras, 0.04, Wc * 0.86, forro, (xTopo + xTras) / 2, 1.21, 0)
  const dx = xTopo - xPara, dy = 1.21 - 0.8, comp = Math.hypot(dx, dy)
  for (const z of [-Wc * 0.43, Wc * 0.43]) { const c = caixa(comp, 0.07, 0.09, escuro, (xPara + xTopo) / 2, 1.005, z); c.rotation.z = Math.atan2(dy, dx) }
  // portas: o friso da janela, à altura do cotovelo
  for (const z of [-Wc * 0.46, Wc * 0.46]) caixa(xPara - xTras, 0.46, 0.06, forro, (xPara + xTras) / 2, 0.63, z)
  // volante: aro e três raios, inclinado para o motorista
  const volante = new Group(), aro = new Mesh(new TorusGeometry(0.17, 0.024, 8, 28), preto)
  aro.rotation.y = Math.PI / 2
  volante.add(aro)
  for (const ang of [0, Math.PI / 2, -Math.PI / 2]) { const r = new Mesh(new BoxGeometry(0.02, 0.17, 0.04), preto); r.rotation.x = ang; r.position.set(0, -Math.cos(ang) * 0.085, -Math.sin(ang) * 0.085); volante.add(r) }
  const marca = new Mesh(new BoxGeometry(0.03, 0.05, 0.03), new MeshLambertMaterial({ color: 0xf2c014 })); marca.position.set(0, 0.17, 0); volante.add(marca) // faixa do meio-dia: mostra o giro
  const coluna = new Group(); coluna.position.set(olho.x + 0.5, 0.9, olho.z); coluna.rotation.z = -0.45 // o rosto do volante olha para o motorista, um pouco para cima; coluna.add(volante); g.add(coluna)
  g.userData.volante = volante
  g.userData.olho = olho
  return g
}
