// AutoDash V4 — peças do cenário em volta da pista, montadas uma vez (saíram do render3d.ts,
// 22/12): a pit lane com as garagens, o muro do box e a equipe; as poças da chuva; as árvores
// com as sombras; o pórtico da largada com as luzes; e as faixas da rodovia.
import {
  BoxGeometry, type BufferGeometry, CircleGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, type MeshPhongMaterial, Object3D, PlaneGeometry, type Scene,
} from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { type Mancha, direcaoDaSombra } from "./cenario-pecas"
import { pocasDa } from "./clima"
import { COR } from "./cores3d"
import { EFEITOS } from "./efeitos"
import type { NivelGrafico } from "./graficos"
import { plantarMata } from "./mata3d"
import { Bandeirada, EquipeDoBox } from "./equipe3d"
import { TOM_ASFALTO, faixa, parede } from "./fitas-da-pista"
import { type CoresMinhas, montarGaragens } from "./garagens3d"
import { misturar } from "./hora"
import { PIT, type Pit, entre, naGaragem, recuoDo } from "./pit"
import { PASSO, type Pista, pontoLateral, projetar } from "./pista"
import { rotulo } from "./placas3d"
import { lerVia } from "./salvos"
import type { Terreno } from "./terreno"
import { texPoca } from "./texturas"
import { TRANSITO } from "./trafego"

/** O muro entre a pista e o box (m): o concreto e a tela de proteção por cima, até `tela`. */
export const MURO_BOX = { alto: 1.15, tela: 3.2 }

/** O que a cena guarda da pit lane: a equipe de cada garagem, o fiscal da bandeirada e a borda das vagas do jogador (pisca). */
export interface PitLane3D { equipe: EquipeDoBox; bandeirada: Bandeirada; destaqueVaga: MeshBasicMaterial | null }

/**

 * A pit lane (pit.ts): o asfalto na faixa de grama da reta dos boxes, a mureta entre as
 * linhas do limitador, as duas linhas brancas e o box amarelo onde o carro para.
 */
export function montarPitLane(s: Scene, p: Pista, pit: Pit, asfalto: MeshLambertMaterial | MeshPhongMaterial, vc: <M extends MeshLambertMaterial | MeshBasicMaterial | MeshPhongMaterial>(m: M) => M, doJogador: number, [muroA, muroB]: readonly [number, number], minhas: CoresMinhas): PitLane3D {
  const passo = p.comprimento / p.n, sDe = (i: number) => i * passo
  const no = (a: number, b: number) => (i: number) => entre(sDe(i), a, b)
  const L = pit.lado, fora = p.muro - 0.4
  // o mesmo tom do asfalto da pista (a textura sozinha, sem a cor por vértice, sai clara)
  const tom = TOM_ASFALTO
  s.add(new Mesh(faixa(p, L * p.meia, L * fora, 0.006, no(pit.entra, pit.sai), tom), asfalto))
  // borda branca da pit lane e linha tracejada da entrada e da saída (o caminho em diagonal)
  const branco = new MeshBasicMaterial({ color: COR.linha })
  s.add(new Mesh(faixa(p, L * (fora - 0.25), L * (fora - 0.05), 0.02, no(pit.entra, pit.sai)), branco))
  const tracejado = (a: number, b: number) => (i: number) => no(a, b)(i) && Math.floor(i / 3) % 2 === 0
  for (const [a, b] of [[pit.entra, pit.limita], [pit.funde, pit.sai]]) {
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
      const pr = projetar(p, x, z, Math.round(a / passo)), alvo = dentroDe(pr.i) - p.meia
      const nx = -Math.sin(p.rumo[pr.i]) * L, ny = Math.cos(p.rumo[pr.i]) * L
      pos.setX(v, x + nx * alvo); pos.setZ(v, -(z + ny * alvo))
    }
    s.add(new Mesh(geo, branco))
  }
  // o recuo na frente das garagens: o chão de asfalto até as portas e o muro em diagonal nas pontas
  const recuo = (i: number) => recuoDo(pit, sDe(i)), noRecuo = (i: number) => recuo(i) > 0
  s.add(new Mesh(faixa(p, L * (fora - 0.05), (i) => L * (p.muro + recuo(i) + 0.3), 0.006, noRecuo, tom), asfalto))
  // (entre uma garagem e outra, no vão, o muro também)
  s.add(new Mesh(parede(p, (i) => L * (p.muro + recuo(i)), 0.9, (i) => (Math.floor(i / 8) % 2 ? muroA : muroB), (i) => noRecuo(i) && !naGaragem(pit, sDe(i))), vc(new MeshLambertMaterial({ side: DoubleSide }))))
  // linhas do limitador (de lado a lado da pit lane) e as garagens com as vagas (lote 4)
  for (const lin of [pit.limita, pit.libera]) s.add(new Mesh(faixa(p, L * pit.dentro, L * fora, 0.024, no(lin - 0.6, lin + 0.6)), branco))
  // a equipe de cada garagem e o fiscal da bandeirada (equipe3d.ts)
  const equipe = new EquipeDoBox(p, pit, doJogador, s, minhas)
  const bandeirada = new Bandeirada(p, pit)
  s.add(bandeirada.grupo)
  const garagens = montarGaragens(p, pit, doJogador, minhas)
  const destaqueVaga = (garagens.userData.destaque as MeshBasicMaterial | undefined) ?? null
  s.add(garagens)
  // o muro do box: concreto com faixas vermelhas e brancas, do limitador até o fim da faixa de
  // aceleração, com a tela de proteção por cima, como nos autódromos (dono, 16/12: "separação
  // entre a pista e os boxes maior, para garantir que ninguém se bata")
  const concreto = vc(new MeshLambertMaterial({ side: DoubleSide })), trecho = no(pit.limita, pit.funde - 2)
  s.add(new Mesh(parede(p, L * (pit.mureta - PIT.meiaMureta), MURO_BOX.alto, (i) => (Math.floor(i / 4) % 2 ? 0xd92b2b : 0xeef0f2), trecho), concreto))
  s.add(new Mesh(parede(p, L * (pit.mureta + PIT.meiaMureta), MURO_BOX.alto, () => 0xc9cdd3, trecho), concreto))
  s.add(new Mesh(parede(p, L * pit.mureta, MURO_BOX.tela, () => 0x9aa1ab, trecho), new MeshBasicMaterial({ color: 0x9aa1ab, transparent: true, opacity: 0.22, side: DoubleSide, depthWrite: false })))
  // os postes da tela, a cada 6 m
  const postes: BufferGeometry[] = []
  for (let i = 0; i < p.n; i += Math.max(1, Math.round(6 / passo))) {
    if (!trecho(i)) continue
    const q = pontoLateral(p, i, L * pit.mureta)
    postes.push(new BoxGeometry(0.08, MURO_BOX.tela, 0.08).translate(q.x, p.z[i] + MURO_BOX.tela / 2, -q.y))
  }
  if (postes.length) s.add(new Mesh(mergeGeometries(postes, false)!, new MeshLambertMaterial({ color: 0x5b6169 })))
  return { equipe, bandeirada, destaqueVaga }
}

/** As poças da chuva (clima.ts pocasDa) numa malha só; null sem poça nenhuma. */
export function montarPocas(s: Scene, p: Pista, ceu: number, gelo: boolean): Mesh | null {
  const gs: BufferGeometry[] = [], o = new Object3D()
  for (const q of pocasDa(p)) {
    const n = Math.max(1, Math.round(q.comp / PASSO)), i = (q.i + Math.floor(n / 2)) % p.n
    const r = p.rumo[i], x = p.x[i] - Math.sin(r) * q.lado, y = p.y[i] + Math.cos(r) * q.lado
    o.position.set(x, p.z[i] + 0.022, -y); o.rotation.set(-Math.PI / 2, 0, r); o.updateMatrix()
    gs.push(new PlaneGeometry(q.comp, q.meia * 2.2).applyMatrix4(o.matrix))
  }
  if (!gs.length) return null
  const cor = gelo ? 0xd5e6f2 : misturar(ceu, 0x1c222a, 0.5)
  const m = new Mesh(mergeGeometries(gs)!, new MeshBasicMaterial({ color: cor, map: texPoca(), transparent: true, opacity: gelo ? 0.6 : 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }))
  m.renderOrder = -1
  // no Médio/Alto a poça ganha o cubo da cena (reflexo-capturado.ts a acha pelo nome)
  m.name = "pocas"; m.userData.gelo = gelo
  s.add(m)
  return m
}

/** As árvores em volta da pista (instanciadas), com as sombras pintadas em `manchas`. */
export function plantarArvores(s: Scene, p: Pista, terreno: Terreno, N: number, corCopa: number, evitar: (x: number, y: number) => boolean, alcance: number, manchas: Mancha[], sol: readonly [number, number, number], forma: "pinheiro" | "palmeira" | "caatinga" = "pinheiro", copas: number[] = [], neve = false, nivel: NivelGrafico = "medio") {
  if (!N) return
  // a mata nova (mata3d.ts): espécies, bosques e arbustos; com a chave desligada, a de antes
  if (EFEITOS.mata) { plantarMata(s, p, terreno, N, corCopa, evitar, alcance, manchas, sol, forma, copas, neve, nivel); return }
  const luz = direcaoDaSombra(sol), chao = terreno.altura
  const palmeira = forma === "palmeira", caatinga = forma === "caatinga"
  // palmeira: tronco fino de 7 m e copa de folhas abertas (um guarda-chuva baixo de 8 lados);
  // caatinga: tronco claro e torto de 2,6 m e copa baixa e larga, achatada (a árvore do sertão)
  const tronco = new InstancedMesh(palmeira ? new CylinderGeometry(0.16, 0.26, 7, 6) : caatinga ? new CylinderGeometry(0.11, 0.2, 2.6, 4, 1, true).rotateZ(0.12) : new CylinderGeometry(0.25, 0.35, 2.2, 6),
    new MeshLambertMaterial({ color: palmeira ? 0x8a6a48 : caatinga ? 0xb9ad98 : COR.tronco }), N)
  const copa = new InstancedMesh(palmeira ? new ConeGeometry(3.1, 1.5, 8).translate(0, -0.3, 0) : caatinga ? copaDaCaatinga() : new ConeGeometry(2.2, 6, 7),
    new MeshLambertMaterial({ color: corCopa, flatShading: palmeira || caatinga }), N)
  const [meioTronco, alturaCopa] = palmeira ? [3.5, 7.1] : caatinga ? [1.3, 3] : [1.1, 4.8]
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
    const h = terreno.altura(q.x, q.y) - 0.3 // um pouco enterrada: no morro o pé não fica no ar
    o.position.set(q.x, h + meioTronco * esc, -q.y); o.scale.setScalar(esc)
    if (palmeira || caatinga) o.rotation.set(0, rnd() * 6.3, 0) // a copa gira, as folhas não ficam todas iguais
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
  if (neve && !palmeira && !caatinga && k) {
    const capa = new InstancedMesh(mergeGeometries([
      new ConeGeometry(0.72, 1.95, 7).translate(0, 2.12, 0),
      new CylinderGeometry(1.05, 1.3, 0.5, 7, 1, true).translate(0, -0.05, 0),
      new CylinderGeometry(1.62, 1.9, 0.4, 7, 1, true).translate(0, -1.6, 0),
    ])!, new MeshLambertMaterial({ color: 0xf3f6f9, emissive: 0x5a6068, side: DoubleSide }), k)
    const mtx = new Matrix4()
    for (let q = 0; q < k; q++) { copa.getMatrixAt(q, mtx); capa.setMatrixAt(q, mtx) }
    s.add(capa)
  }
  // na neve a palmeira leva uma capa de neve por cima das folhas (um cone um pouco menor, com
  // a mesma inclinação, colado em cima da copa): a palmeira verde no meio do branco destoava
  if (neve && palmeira && k) {
    const capa = new InstancedMesh(new ConeGeometry(2.6, 1.258, 8, 1, true).translate(0, -0.119, 0), new MeshLambertMaterial({ color: 0xf3f6f9, emissive: 0x5a6068, flatShading: true }), k)
    const mtx = new Matrix4()
    for (let q = 0; q < k; q++) { copa.getMatrixAt(q, mtx); capa.setMatrixAt(q, mtx) }
    s.add(capa)
  }
}

function copaDaCaatinga(): BufferGeometry {
  return mergeGeometries([
    new IcosahedronGeometry(1.7, 0).scale(1.5, 0.55, 1.2).translate(0.2, 0, 0.1),
    new IcosahedronGeometry(1.3, 0).scale(1.1, 0.55, 1).translate(-1.1, 0.3, -0.5),
  ])!
}

/** Pórtico da largada sobre a linha: viga com o nome da pista e as cinco luzes. */
export function montarPortico(s: Scene, p: Pista): MeshBasicMaterial[] {
  const vao = 2 * p.muro + 2, g = new Group()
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
  const luzes: MeshBasicMaterial[] = []
  for (let k = 0; k < 5; k++) {
    const caixa = new Mesh(new BoxGeometry(0.5, 1.3, 1.1), escuro)
    const z = (k - 2) * 1.35
    caixa.position.set(0, 7.1, z)
    const m = new MeshBasicMaterial({ color: 0x2a0a0a })
    const luz = new Mesh(new CircleGeometry(0.44, 18), m)
    luz.position.set(-0.26, 7.1, z); luz.rotation.y = -Math.PI / 2
    g.add(caixa, luz)
    luzes.push(m)
  }
  g.position.set(p.x[0], p.z[0], -p.y[0])
  g.rotation.y = p.rumo[0]
  s.add(g)
  return luzes
}

/**
 * As marcações da rodovia (trafego.ts): faixa dupla amarela no meio (a contramão do outro
 * lado), tracejado branco entre as duas faixas de cada mão e a linha da borda das faixas,
 * com o acostamento de fora. Na via expressa (mão única) o meio é tracejado branco também.
 */
export function pintarRodovia(s: Scene, p: Pista) {
  const F = TRANSITO.faixas, borda = Math.abs(F[0]) + 1.75
  const branca = new MeshBasicMaterial({ color: COR.linha, polygonOffset: true, polygonOffsetFactor: -1 })
  const amarela = new MeshBasicMaterial({ color: 0xf2c230, polygonOffset: true, polygonOffsetFactor: -1 })
  const tracejado = (i: number) => i % 12 < 4
  const linhas: BufferGeometry[] = []
  for (const lado of [-1, 1]) {
    linhas.push(faixa(p, lado * (Math.abs(F[1]) + 1.75 - 0.08), lado * (Math.abs(F[1]) + 1.75 + 0.08), 0.012, tracejado))
    linhas.push(faixa(p, lado * (borda - 0.1), lado * (borda + 0.1), 0.012))
  }
  if (lerVia() === "expressa") linhas.push(faixa(p, -0.08, 0.08, 0.012, tracejado))
  else s.add(new Mesh(mergeGeometries([faixa(p, 0.08, 0.22, 0.012), faixa(p, -0.22, -0.08, 0.012)])!, amarela))
  s.add(new Mesh(mergeGeometries(linhas)!, branca))
  // o acostamento, um cinza mais claro que o asfalto das faixas
  s.add(new Mesh(mergeGeometries([faixa(p, borda + 0.1, p.meia - 0.35, 0.008), faixa(p, -(p.meia - 0.35), -(borda + 0.1), 0.008)])!,
    new MeshLambertMaterial({ color: 0x8a8d92, polygonOffset: true, polygonOffsetFactor: -1 })))
}
