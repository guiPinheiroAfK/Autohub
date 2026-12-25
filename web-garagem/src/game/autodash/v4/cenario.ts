// AutoDash V4 — o que fica em volta da pista: céu, morros no horizonte, nuvens,
// arquibancada e boxes na reta, pneus nas curvas fechadas e placas de patrocínio.
// Só desenho, montado uma vez. Tudo de geometria simples e materiais sem textura
// pesada: o quadro seguia em ~1 ms e precisa continuar perto disso.
import { BoxGeometry, BufferGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide, InstancedMesh, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, OctahedronGeometry, PlaneGeometry, type Scene, Vector3 } from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { PISTA_ARRANCADA } from "./arrancada"
import { naFrenteDasGaragens } from "./pit"
import { type Pista, pontoLateral } from "./pista"
import { type Altura, type Lampada, type Mancha, type PocaDeLuz, acenderLampadas, arquibancada, boxes, caixa, direcaoDaSombra, livre, matOutdoor, sorteio } from "./cenario-pecas"
import { type Ambiente, ambienteDe } from "./ambiente"
import { climaDe } from "./clima"
import { type PeDoMorro, baloes, ceu, estrelas, lua, morros, nuvens } from "./cenario-ceu"
import { areaAoLado, naArea } from "./entorno3d"

const MARCAS = [["AUTOHUB", "#111827", "#facc15"], ["AUTODASH", "#d11a2a", "#ffffff"], ["V4", "#1d4ed8", "#ffffff"], ["GARAGEM", "#f8fafc", "#111827"]] as const

/**
 * Monta tudo em volta da pista. Devolve o que precisa acompanhar a câmera (céu).
 * `alt` assenta cada coisa no chão (com relevo a pista sobe e desce).
 */
export function montarCenario(s: Scene, p: Pista, alt: Altura = () => 0, amb: Ambiente = ambienteDe(p), corChao?: number): { ceu: Mesh; bandeiras: Mesh[]; evitar: (x: number, y: number) => boolean; manchas: Mancha[] } {
  const { cx, cy, raio } = caixa(p)
  const ceuM = ceu(2200, amb); ceuM.renderOrder = -1
  if (amb.estrelas) ceuM.add(estrelas(2000), lua(1900, amb.sol.pos))
  s.add(ceuM)
  const [dPerto, dLonge] = amb.distanciaMorro, [hPerto, hLonge] = amb.alturaMorro
  const predios = amb.silhueta === "predios"
  // o pé de cada morro na cor do chão com a névoa daquela distância (da beira da pista)
  const rLonge = Math.max(1500, raio + dLonge), rPerto = Math.max(amb.aspero ? 800 : 1100, raio + dPerto)
  const pe = (r: number, h: number): PeDoMorro | undefined => {
    if (corChao === undefined || predios) return undefined
    // o pé nunca entra na área da pista: na serra (morros altos, pista grande) a rampa larga
    // começava colada no muro e virava uma parede verde no meio do caminho (dono, 17/12)
    const largura = Math.max(40, Math.min(r * 0.45, Math.max(160, h * 2.6), r - raio - 120)), d = Math.max(0, r - largura - raio * 0.5)
    const f = Math.min(1, Math.max(0, (d - amb.neblina[0]) / (amb.neblina[1] - amb.neblina[0])))
    return { cor: new Color(corChao).lerp(new Color(amb.horizonte), f).getHex(), largura }
  }
  // dentro de casa (Quarto, Subsolo) a parede é o horizonte: sem morro nem nuvem
  if (!amb.interior) s.add(
    morros(cx, cy, rLonge, amb.morroLonge, hLonge, 3, amb.aspero, predios, pe(rLonge, hLonge), amb.chapada),
    morros(cx, cy, rPerto, amb.morro, hPerto, 11, amb.aspero * 0.6, predios, pe(rPerto, hPerto), amb.chapada),
  )
  if (amb.nuvens && !amb.interior) s.add(nuvens(cx, cy, raio + 600, amb))
  const evitar: ((x: number, y: number) => boolean)[] = [], manchas: Mancha[] = []
  if (amb.extras) evitar.push(...amb.extras(s, p, alt, manchas, amb.sol.pos, !!amb.escuro, amb.clima ?? climaDe("pista", "seco")))
  // a mata ao longe, entre as árvores da beira e o pé dos morros (o plano deixa de ser vazio)
  const peP = pe(rPerto, hPerto)
  if (peP && amb.arvores && (amb.arvore ?? "pinheiro") !== "palmeira" && !amb.rodovia) {
    s.add(mataAoLonge(p, alt, amb, (x, y) => evitar.some((e) => e(x, y)), raio + 40, rPerto - peP.largura * 0.6, cx, cy))
  }
  // a cidade, a rodovia e a reta de arrancada têm as luzes delas
  if (amb.escuro && !amb.horaFixa && !amb.rodovia && p.def.id !== PISTA_ARRANCADA.id) iluminarPista(s, p, alt)
  const luz = direcaoDaSombra(amb.sol.pos)

  // reta dos boxes: arquibancada de um lado, boxes do outro (onde houver espaço)
  const rumo = p.rumo[0]
  for (const lado of amb.boxes === false ? [] : [1, -1]) {
    const d = p.muro + 6
    // com pit lane (pit.ts) o prédio dos boxes fica de frente para o box, no meio dela
    const i0 = lado === -1 && p.pit ? Math.round(p.pit.box / (p.comprimento / p.n)) : 0
    const q = pontoLateral(p, i0, lado * d)
    if (!livre(p, pontoLateral(p, i0, lado * (d + 20)).x, pontoLateral(p, i0, lado * (d + 20)).y, p.muro + 4)) continue
    // com pit lane, as garagens das equipes ficam no lugar do muro (garagens3d.ts)
    if (lado === -1 && p.pit) continue
    const obj = lado === 1 ? arquibancada(110) : boxes(140)
    // o chão deles fica ocupado (o estacionamento e a roda-gigante de entorno3d.ts não entram)
    const ocupa = areaAoLado(p, i0, lado, d - 1, (lado === 1 ? 110 : 140) / 2 + 2, 9.5)
    evitar.push((x, y) => naArea(ocupa, x, y))
    obj.position.set(q.x, p.z[i0], -q.y)
    // o eixo +z do objeto aponta para longe da pista
    obj.rotation.y = (i0 ? p.rumo[i0] : rumo) + (lado === 1 ? Math.PI : 0)
    s.add(obj)
  }

  // pneus empilhados por fora das curvas fechadas, encostados no muro
  const pneus: { x: number; y: number; z: number }[] = []
  for (const c of amb.interior ? [] : p.curvas) {
    if (c.raio > 120) continue
    for (let i = c.ini - 20; i < c.fim + 10; i += 2) {
      for (const camada of [0, 1]) {
        const q = pontoLateral(p, i, -c.lado * (p.muro + 0.5 + camada * 0.7))
        pneus.push({ ...q, z: p.z[(i + p.n) % p.n] })
      }
    }
  }
  const pilha = new InstancedMesh(new CylinderGeometry(0.33, 0.33, 0.9, 10), new MeshLambertMaterial({ color: 0x1a1a1a }), pneus.length)
  const faixa = new InstancedMesh(new CylinderGeometry(0.335, 0.335, 0.18, 10), new MeshLambertMaterial({ color: 0xf4f4f4 }), pneus.length)
  const o = new Object3D()
  // mancha no chão sob a pilha (a camada de baixo), puxada um pouco para longe do sol
  const recuo = Math.min(0.9, 0.5 * luz.porMetro)
  pneus.forEach((q, k) => {
    o.position.set(q.x, q.z + 0.45, -q.y); o.updateMatrix(); pilha.setMatrixAt(k, o.matrix)
    o.position.y = q.z + 0.6; o.updateMatrix(); faixa.setMatrixAt(k, o.matrix)
    if (k % 2 === 0) manchas.push({ x: q.x + luz.dx * recuo, y: q.y - luz.dz * recuo, z: q.z + 0.02, larg: 1.3 + recuo, comp: 1.3, angulo: luz.angulo })
  })
  s.add(pilha, faixa)

  // placas de patrocínio nas retas, por fora. Juntas numa malha por marca: eram uma malha,
  // uma textura e uma chamada de desenho a cada 90 m de reta, e numa pista longa passavam
  // do teto de chamadas (estudo 11-pistas-longas.md); assim são no máximo 4
  const rnd = sorteio(23), postes: BufferGeometry[] = [], porMarca: BufferGeometry[][] = MARCAS.map(() => [])
  const pl = new Object3D()
  let n = 0
  for (let i = 30; i < (amb.interior ? 0 : p.n); i += 90) {
    if (Math.abs(p.k[i]) > 1 / 300) continue
    const lado = rnd() < 0.5 ? -1 : 1, q = pontoLateral(p, i, lado * (p.muro + 3))
    if (!livre(p, q.x, q.y, p.muro + 2) || naFrenteDasGaragens(p.pit, i * (p.comprimento / p.n), lado, 8)) continue
    const h = p.z[i]
    pl.position.set(q.x, h + 1.6, -q.y)
    pl.rotation.set(0, p.rumo[i] + (lado > 0 ? 0 : Math.PI), 0) // ao longo da pista, a frente virada para ela
    pl.updateMatrix()
    porMarca[n++ % MARCAS.length].push(new PlaneGeometry(10, 1.9).applyMatrix4(pl.matrix))
    for (const dx of [-4, 4]) postes.push(new BoxGeometry(0.15, 2.4, 0.15).translate(q.x + Math.cos(p.rumo[i]) * dx, h + 0.4, -(q.y + Math.sin(p.rumo[i]) * dx)))
  }
  porMarca.forEach((gs, k) => { if (gs.length) s.add(new Mesh(mergeGeometries(gs)!, matOutdoor(MARCAS[k][0], MARCAS[k][1], MARCAS[k][2]))) })
  if (postes.length) s.add(new Mesh(mergeGeometries(postes)!, new MeshLambertMaterial({ color: 0x4b5563 })))
  // bandeiras na reta, dos dois lados: mostram o vento (rodam e esticam com ele)
  const bandeiras: Mesh[] = []
  const cores = [0xd11a2a, 0xfacc15, 0x1d5fd6, 0xf4f4f4]
  const pano = new PlaneGeometry(1.8, 1.1, 6, 1).translate(0.9, 0, 0) // presa no mastro pela ponta
  const mastro = new CylinderGeometry(0.06, 0.08, 8, 6)
  const matMastro = new MeshLambertMaterial({ color: 0xd1d5db })
  for (let k = 0; k < (amb.interior ? 0 : 4); k++) {
    const i = (k * 18 + 10) % p.n, lado = k % 2 ? 1 : -1
    const q = pontoLateral(p, i, lado * (p.muro + 2))
    const m = new Mesh(mastro, matMastro); m.position.set(q.x, p.z[i] + 4, -q.y)
    const b = new Mesh(pano, new MeshLambertMaterial({ color: cores[k], side: DoubleSide })); b.position.set(q.x, p.z[i] + 7.3, -q.y)
    s.add(m, b); bandeiras.push(b)
  }
  // mais vida (estudo 01): torcida na grade da largada e balões ao longe, de dia
  if (amb.boxes !== false) { const t = torcida(p); if (t) s.add(t) }
  if (!amb.escuro && !amb.interior) s.add(baloes(cx, cy, raio))
  return { ceu: ceuM, bandeiras, evitar: (x, y) => evitar.some((f) => f(x, y)), manchas }
}

/**
 * Torcida em pé atrás do muro, dos dois lados da largada (60 m antes a 120 m depois da linha), de
 * frente para a pista. Só os lugares: quem desenha e anima é torcida3d.ts (`userData.lugares`).
 */
export function torcida(p: Pista): Object3D | null {
  const rnd = sorteio(4242), lugares: Vector3[] = [], giros: number[] = []
  for (const lado of [1, -1]) for (let s = -60; s < 120; s += 1.3) for (const fila of [0, 1]) {
    if (rnd() < 0.25) continue
    const i = (Math.round(s) + p.n) % p.n, d = p.muro + 0.9 + fila * 0.9 + rnd() * 0.3
    if (naFrenteDasGaragens(p.pit, i * (p.comprimento / p.n), lado)) continue
    const q = pontoLateral(p, i, lado * d)
    if (!livre(p, q.x, q.y, p.muro + 0.6)) continue
    // de pé no chão: o quadril na altura das pernas (torcida3d.ts)
    lugares.push(new Vector3(q.x, p.z[i], -q.y))
    // o -z da pessoa olha para a pista
    giros.push(p.rumo[i] + (lado > 0 ? Math.PI : 0) + (rnd() - 0.5) * 0.6)
  }
  if (!lugares.length) return null
  const o = new Object3D()
  o.userData = { lugares, giros, emPe: true }
  return o
}

/**
 * Autódromo, Serra e Litoral de noite (12/12): um poste de refletor a cada 55 m, trocando de
 * lado, com a mancha de luz caindo na pista. Quatro chamadas; de dia nada disto existe.
 */
function iluminarPista(s: Scene, p: Pista, alt: Altura) {
  const cada = Math.round(55 / (p.comprimento / p.n)), H = 11, lampadas: Lampada[] = [], pocas: PocaDeLuz[] = [], lugares: Object3D[] = []
  for (let i = cada >> 1, n = 0; i < p.n; i += cada, n++) {
    const lado = n % 2 ? 1 : -1, d = p.muro + 2, q = pontoLateral(p, i, lado * d)
    if (!livre(p, q.x, q.y, p.muro + 1.5) || naFrenteDasGaragens(p.pit, i * (p.comprimento / p.n), lado, 4)) continue
    const o = new Object3D(); o.position.set(q.x, alt(q.x, q.y), -q.y)
    o.rotation.y = p.rumo[i] + (lado > 0 ? 0 : Math.PI) // o +z local aponta para a pista
    o.updateMatrix(); lugares.push(o)
    const c = pontoLateral(p, i, lado * (d - 3))
    lampadas.push({ x: c.x, y: o.position.y + H - 0.3, z: -c.y, cor: 0xe3ecff })
    const a = pontoLateral(p, i, lado * p.meia * 0.35)
    pocas.push({ x: a.x, y: p.z[i] + 0.06, z: -a.y, raio: 15, cor: 0xaebfe6 })
  }
  if (!lugares.length) return
  const haste = mergeGeometries([new CylinderGeometry(0.1, 0.17, H, 6).translate(0, H / 2, 0), new BoxGeometry(0.1, 0.1, 3).translate(0, H - 0.1, 1.5)])!
  const hastes = new InstancedMesh(haste, new MeshLambertMaterial({ color: 0x6b7280 }), lugares.length)
  const cabecas = new InstancedMesh(new BoxGeometry(1.5, 0.2, 0.5).translate(0, H - 0.2, 3), new MeshBasicMaterial({ color: 0xf2f6ff }), lugares.length)
  lugares.forEach((o, k) => { hastes.setMatrixAt(k, o.matrix); cabecas.setMatrixAt(k, o.matrix) })
  s.add(hastes, cabecas)
  acenderLampadas(s, lampadas, pocas)
}

const BRANCO_NEVE = new Color(0xe8eef3)

/**
 * A mata ao longe (dono, 16/12: "o fundo fundo é aquele verde plano eterno"): capões de mato
 * espalhados no plano entre a pista e o pé dos morros, de `de` a `ate` metros do centro, longe
 * da pista e do que o ambiente reservou. Copas simples (um cone, sem tronco: de longe não se
 * vê), em tons da mata, com a névoa da cena: uma chamada de desenho só.
 */
export const MATA = { capoes: 150, porCapao: [12, 45] as const, espalha: [18, 70] as const, altura: [7, 14] as const }

export function mataAoLonge(p: Pista, alt: Altura, amb: Ambiente, evitar: (x: number, y: number) => boolean, de: number, ate: number, cx: number, cy: number): InstancedMesh {
  const rnd = sorteio(29), M = MATA
  const pontos: { x: number; y: number; e: number }[] = []
  if (ate > de + 40) for (let c = 0; c < M.capoes; c++) {
    const a = rnd() * Math.PI * 2, r = de + (ate - de) * Math.sqrt(rnd())
    const qx = cx + Math.cos(a) * r, qy = cy + Math.sin(a) * r
    const n = Math.round(M.porCapao[0] + rnd() * (M.porCapao[1] - M.porCapao[0])), esp = M.espalha[0] + rnd() * (M.espalha[1] - M.espalha[0])
    for (let k = 0; k < n; k++) {
      const u = rnd() * Math.PI * 2, v = esp * Math.sqrt(rnd())
      const x = qx + Math.cos(u) * v, y = qy + Math.sin(u) * v
      if (evitar(x, y) || !livre(p, x, y, p.muro + 60)) continue
      pontos.push({ x, y, e: M.altura[0] + rnd() * (M.altura[1] - M.altura[0]) })
    }
  }
  // na caatinga a mata de longe é baixa e larga (copa achatada), não o cone do pinheiro
  const baixa = amb.arvore === "caatinga"
  const forma = baixa ? new OctahedronGeometry(0.5, 0).rotateY(0.4).scale(1.4, 0.5, 1.4).translate(0, 0.35, 0) : new ConeGeometry(0.42, 1, 6, 1, true).translate(0, 0.5, 0)
  const malha = new InstancedMesh(forma, new MeshLambertMaterial({ color: 0xffffff, flatShading: baixa }), Math.max(1, pontos.length))
  const o = new Object3D(), cor = new Color(), copas = amb.copas?.length ? amb.copas : [amb.copa], neve = amb.clima?.tempo === "neve"
  pontos.forEach((q, k) => {
    o.position.set(q.x, alt(q.x, q.y) - 0.5, -q.y); o.scale.set(q.e * (0.8 + rnd() * 0.5), q.e, q.e * (0.8 + rnd() * 0.5)); o.rotation.y = rnd() * 6.3
    o.updateMatrix(); malha.setMatrixAt(k, o.matrix)
    cor.setHex(copas[Math.floor(rnd() * copas.length)]).multiplyScalar(0.75 + rnd() * 0.3)
    // na neve a mata de longe fica polvilhada (de longe o verde e o branco viram um cinza claro)
    if (neve) cor.lerp(BRANCO_NEVE, 0.35 + rnd() * 0.25)
    malha.setColorAt(k, cor)
  })
  malha.count = pontos.length
  return malha
}
