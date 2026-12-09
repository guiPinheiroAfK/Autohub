// AutoDash V4 — as garagens da pit lane (lote 4, dono 09/12: "não é um box propriamente dito,
// é só um pit lane, tinha que ter um box ali dentro"). Só desenho: onde fica cada garagem e
// cada vaga está em pit.ts.
//
// Uma garagem por equipe (e a do jogador no meio), de frente para a pit lane, no lugar do muro:
// a boca aberta com o fundo na cor da equipe, o letreiro com o nome em cima, pneus empilhados
// dentro, três mecânicos na porta e as duas vagas pintadas no chão da faixa de trabalho.
// Cada garagem é uma malha com cor por vértice e um letreiro (duas chamadas de desenho).
import { BoxGeometry, CanvasTexture, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, SphereGeometry, type BufferGeometry } from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { peca } from "./feicao"
import { GARAGENS, PIT, type Pit, equipeVisivel, portaDasGaragens } from "./pit"
import { type Pista, pontoLateral } from "./pista"
import { EQUIPES } from "./visual"

/** Medidas da garagem (m): altura, fundo e a distância da porta até o meio da faixa de trabalho. */
export const GARAGEM_3D = { alto: 5, fundo: 9, faixa: PIT.trabalho + 0.4, cobre: 4.3 }

/**
 * O anel em volta das vagas do jogador (dono, 09/12: "algo transparente, cobrindo o bloco todo",
 * com prints de jogo): uma parede de luz de `alto` m, na cor da equipe, forte no chão e sumindo
 * para cima, `sobra` m além das vagas na frente e atrás e `lado` m de cada lado da faixa.
 */
export const ANEL_VAGA = { alto: 1.6, sobra: 1.2, lado: 1.1 }

/** A parede de luz: um cilindro aberto achatado em elipse, com o degradê no mapa. */
function anelDaVaga(cor: number, comprimento: number, largura: number): Mesh {
  const cv = document.createElement("canvas"); cv.width = 4; cv.height = 64
  const x = cv.getContext("2d")!, grad = x.createLinearGradient(0, 0, 0, 64)
  grad.addColorStop(0, "rgba(255,255,255,0)"); grad.addColorStop(0.55, "rgba(255,255,255,0.35)"); grad.addColorStop(1, "rgba(255,255,255,1)")
  x.fillStyle = grad; x.fillRect(0, 0, 4, 64)
  const A = ANEL_VAGA, geo = new CylinderGeometry(1, 1, A.alto, 48, 1, true)
  geo.scale(comprimento / 2, 1, largura / 2)
  const m = new Mesh(geo, new MeshBasicMaterial({ color: cor, map: new CanvasTexture(cv), transparent: true, depthWrite: false, side: DoubleSide }))
  m.renderOrder = 2
  return m
}

/** Nome e cores de cada garagem, pela ordem de GARAGENS.equipes (-1 é a do jogador). */
function identidade(equipe: number, doJogador: number): { nome: string; corpo: number; detalhe: number } {
  const e = EQUIPES[equipe >= 0 ? equipeVisivel(equipe, doJogador) : doJogador]
  if (e) return { nome: equipe < 0 ? `${e.nome} · VOCÊ` : e.nome, corpo: e.corpo, detalhe: e.detalhe }
  return { nome: "GARAGEM V4 · VOCÊ", corpo: 0xd11a2a, detalhe: 0xf4f4f4 }
}

const hex = (c: number) => `#${c.toString(16).padStart(6, "0")}`

function letreiro(nome: string, fundo: number, cor: number, largura: number): Mesh {
  const cv = document.createElement("canvas"); cv.width = 512; cv.height = 64
  const x = cv.getContext("2d")!
  x.fillStyle = hex(fundo); x.fillRect(0, 0, 512, 64)
  x.fillStyle = hex(cor); x.font = "bold 40px system-ui, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"
  const larg = x.measureText(nome).width
  if (larg > 490) x.font = `bold ${Math.floor(40 * 490 / larg)}px system-ui, sans-serif`
  x.fillText(nome.toUpperCase(), 256, 34)
  const m = new Mesh(new PlaneGeometry(largura, 1.1), new MeshLambertMaterial({ map: new CanvasTexture(cv) }))
  m.rotation.y = Math.PI // de frente para a pista (-z)
  return m
}

/**
 * Põe o grupo de uma garagem na porta dela, em `s`: virado para a pista (+z para longe dela) e
 * inclinado como a reta (dono, 09/12, na Serra: as vagas e o anel "clipando dentro do chão";
 * reta, a 7 m do meio a vaga ficava até 37 cm abaixo do asfalto). De frente, o +x da garagem
 * anda com a pista ou contra ela: gira em torno do z dela.
 */
export function porNaPorta(g: Group, p: Pista, pit: Pit, s: number) {
  const i = ((Math.round(s / (p.comprimento / p.n)) % p.n) + p.n) % p.n
  const q = pontoLateral(p, i, pit.lado * portaDasGaragens(p))
  g.position.set(q.x, p.z[i], -q.y)
  g.rotation.order = "YXZ"
  g.rotation.y = p.rumo[i] + (pit.lado === 1 ? Math.PI : 0)
  const frente = Math.cos(g.rotation.y) * Math.cos(p.rumo[i]) + Math.sin(g.rotation.y) * Math.sin(p.rumo[i]) > 0 ? 1 : -1
  g.rotation.z = frente * Math.atan(p.inclina[i])
}

/**
 * Monta as garagens da pit lane. `doJogador`: a equipe da pintura do jogador (EQUIPES), ou -1
 * (a garagem dele leva o nome da casa).
 */
export function montarGaragens(p: Pista, pit: Pit, doJogador = -1): Group {
  const raiz = new Group(), W = pit.largura, G = GARAGEM_3D
  const material = new MeshLambertMaterial({ vertexColors: true })
  const box = (sx: number, sy: number, sz: number) => new BoxGeometry(sx, sy, sz)
  GARAGENS.equipes.forEach((equipe, k) => {
    const id = identidade(equipe, doJogador), s = pit.garagens[k]
    const g = new Group()
    porNaPorta(g, p, pit, s)
    const partes: BufferGeometry[] = [
      // paredes dos lados, fundo na cor da equipe, teto e o chão de concreto da garagem
      peca(box(0.5, G.alto, G.fundo), [-W / 2 + 0.25, G.alto / 2, G.fundo / 2], { cor: 0xd1d5db }),
      peca(box(0.5, G.alto, G.fundo), [W / 2 - 0.25, G.alto / 2, G.fundo / 2], { cor: 0xd1d5db }),
      peca(box(W, G.alto, 0.3), [0, G.alto / 2, G.fundo], { cor: id.corpo }),
      peca(box(W - 1, 0.9, 0.05), [0, 2.2, G.fundo - 0.2], { cor: id.detalhe }),
      peca(box(W + 0.4, 0.5, G.fundo + 0.6), [0, G.alto + 0.25, G.fundo / 2 - 0.3], { cor: 0xeef0f2 }),
      // a cobertura sobre a faixa de trabalho (dono, 09/12: "a parte de cima deveria ser
      // coberta"): o teto avança sobre as vagas, um pouco mais baixo, com uma faixa na cor da equipe
      peca(box(W + 0.4, 0.25, G.cobre), [0, G.alto - 0.2, -G.cobre / 2], { cor: 0xe5e7eb }),
      peca(box(W + 0.4, 0.45, 0.12), [0, G.alto - 0.45, -G.cobre], { cor: id.corpo }),
      peca(box(W - 0.6, 0.05, G.fundo), [0, 0.02, G.fundo / 2], { cor: 0x8b9099 }),
      // pneus empilhados num canto e a bancada no outro
      ...[0, 1, 2, 3].map((n) => peca(new CylinderGeometry(0.34, 0.34, 0.26, 10), [-W / 2 + 1.2, 0.15 + n * 0.27, G.fundo - 1.4], { cor: 0x1a1a1a })),
      ...[0, 1, 2].map((n) => peca(new CylinderGeometry(0.34, 0.34, 0.26, 10), [-W / 2 + 2, 0.15 + n * 0.27, G.fundo - 1.6], { cor: 0x1a1a1a })),
      peca(box(2.4, 0.9, 0.8), [W / 2 - 1.8, 0.45, G.fundo - 0.8], { cor: id.detalhe }),
    ]
    // mecânicos na porta (dentro da garagem, a salvo dos carros), na cor da equipe
    for (const [x, z] of [[-PIT.vaga - 2.2, 0.9], [-PIT.vaga + 2.2, 0.7], [PIT.vaga + 2.2, 0.9]] as const) {
      partes.push(peca(box(0.5, 0.9, 0.32), [x, 0.95, z], { cor: id.corpo }))
      partes.push(peca(box(0.46, 0.8, 0.28), [x, 0.4, z], { cor: 0x2a2d33 }))
      partes.push(peca(new SphereGeometry(0.19, 8, 6), [x, 1.6, z], { cor: id.detalhe }))
    }
    // as duas vagas: o contorno no chão da faixa de trabalho, na cor de destaque da equipe (cada
    // equipe tem a sua, sem repetir). As do jogador ganham em volta o anel de luz que pulsa
    // (render3d.ts), para achar a sua de longe (dono, 09/12)
    const minha = equipe === -1
    const contorno = (v: number, comp: number, larg: number, e: number, y: number, cor: number) => [
      peca(box(comp, 0.02, e), [v, y, -G.faixa - larg / 2], { cor }), peca(box(comp, 0.02, e), [v, y, -G.faixa + larg / 2], { cor }),
      peca(box(e, 0.02, larg), [v + comp / 2, y, -G.faixa], { cor }), peca(box(e, 0.02, larg), [v - comp / 2, y, -G.faixa], { cor }),
    ]
    for (const v of [-PIT.vaga, PIT.vaga]) {
      partes.push(...contorno(v, 5.4, 2.6, minha ? 0.22 : 0.14, 0.05, id.detalhe))
    }
    g.add(new Mesh(mergeGeometries(partes, false)!, material))
    const placa = letreiro(id.nome, id.corpo, id.detalhe, W - 0.6)
    // o nome vai na frente da cobertura, por cima das vagas
    placa.position.set(0, G.alto - 0.35, -G.cobre - 0.1)
    g.add(placa)
    if (minha) {
      // o anel: material sem luz, que o render faz pulsar (userData.destaque da raiz)
      const A = ANEL_VAGA, anel = anelDaVaga(id.detalhe, 2 * PIT.vaga + 5.4 + 2 * A.sobra, 2.6 + 2 * A.lado)
      anel.position.set(0, A.alto / 2 + 0.02, -G.faixa)
      g.add(anel)
      raiz.userData.destaque = anel.material
    }
    raiz.add(g)
  })
  return raiz
}
