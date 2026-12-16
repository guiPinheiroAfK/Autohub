// AutoDash V4 — as garagens da pit lane (lote 4, dono 09/12: "não é um box propriamente dito,
// é só um pit lane, tinha que ter um box ali dentro"). Só desenho: onde fica cada garagem e
// cada vaga está em pit.ts.
//
// Uma garagem por equipe (e a do jogador no meio), de frente para a pit lane, no lugar do muro:
// a boca aberta com o fundo na cor da equipe, o letreiro com o nome em cima, pneus empilhados
// dentro, três mecânicos na porta e as duas vagas pintadas no chão da faixa de trabalho.
// Cada garagem é uma malha com cor por vértice e um letreiro (duas chamadas de desenho).
import { BoxGeometry, CanvasTexture, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, type BufferGeometry } from "three"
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

/**
 * O que tem dentro da garagem (dono, 15/12: "deixar a box deles ali cheio das coisas, com
 * elevador, tudo, como se fosse realmente um box, com pneus, ferramentas"): o elevador de duas
 * colunas no meio, o armário de ferramentas e o painel delas na parede, a prateleira de pneus,
 * os quatro pneus da próxima parada nas mantas térmicas (na cor da equipe) perto da porta, o
 * compressor e o enrolador da mangueira, os monitores de tempo, a asa e o bico de reserva na
 * parede do fundo, o extintor e as luzes no teto. Tudo na mesma malha da garagem: nenhuma
 * chamada de desenho a mais. Medidas na garagem: x de um lado ao outro, z da porta (0) ao fundo.
 */
function oficina(W: number, corpo: number, detalhe: number): BufferGeometry[] {
  const G = GARAGEM_3D, box = (sx: number, sy: number, sz: number) => new BoxGeometry(sx, sy, sz)
  const pneu = () => new CylinderGeometry(0.34, 0.34, 0.27, 12)
  const ferro = 0x4b5563, carbono = 0x24262b, vermelho = 0xb91c1c, z0 = G.fundo / 2 + 0.6
  const p: BufferGeometry[] = [
    // o elevador: duas colunas, a viga em cima e os quatro braços baixos
    ...[-1, 1].flatMap((s) => [
      peca(box(0.28, 3.3, 0.28), [s * 1.65, 1.65, z0], { cor: ferro }),
      peca(box(0.6, 0.05, 0.6), [s * 1.65, 0.03, z0], { cor: ferro }),
      peca(box(1.15, 0.08, 0.14), [s * 1.05, 0.45, z0 - 0.55], { cor: 0xf59e0b }),
      peca(box(1.15, 0.08, 0.14), [s * 1.05, 0.45, z0 + 0.55], { cor: 0xf59e0b }),
    ]),
    peca(box(3.6, 0.22, 0.3), [0, 3.3, z0], { cor: ferro }),
    // o armário de ferramentas, com as gavetas, e o painel delas na parede de cima
    peca(box(0.6, 1.05, 1.3), [W / 2 - 0.65, 0.55, 3.2], { cor: vermelho }),
    ...[0, 1, 2, 3, 4].map((n) => peca(box(0.02, 0.03, 1.15), [W / 2 - 0.96, 0.2 + n * 0.19, 3.2], { cor: 0x7f1d1d })),
    peca(box(0.05, 1.3, 2.6), [W / 2 - 0.28, 1.95, 3.6], { cor: 0x9ca3af }),
    ...[0, 1, 2, 3, 4, 5].map((n) => peca(box(0.04, 0.34, 0.06), [W / 2 - 0.33, 1.7 + (n % 2) * 0.5, 2.6 + n * 0.38], { cor: 0x374151 })),
    // a prateleira de pneus na parede: duas tábuas e os pneus deitados nelas
    ...[0.9, 1.9].flatMap((y) => [
      peca(box(0.8, 0.06, 3), [-W / 2 + 0.8, y, 3.8], { cor: ferro }),
      ...[0, 1, 2, 3].map((n) => peca(pneu(), [-W / 2 + 0.8, y + 0.36, 2.6 + n * 0.72], { rx: Math.PI / 2, cor: 0x1a1a1a })),
    ]),
    ...[2.5, 5.1].map((z) => peca(box(0.06, 2.4, 0.06), [-W / 2 + 1.18, 1.2, z], { cor: ferro })),
    // os quatro da próxima parada, nas mantas térmicas, na boca da garagem
    ...[0, 1, 2, 3].map((n) => peca(new CylinderGeometry(0.37, 0.37, 0.3, 12), [-W / 2 + 1.2 + (n % 2) * 0.85, 0.17 + Math.floor(n / 2) * 0.31, 0.9], { cor: corpo })),
    peca(box(1.8, 0.06, 0.9), [-W / 2 + 1.6, 0.03, 0.9], { cor: ferro }),
    // o compressor e o enrolador da mangueira
    peca(new CylinderGeometry(0.28, 0.28, 0.9, 10), [W / 2 - 0.7, 0.35, 0.9], { rz: Math.PI / 2, cor: 0x1f2937 }),
    peca(new CylinderGeometry(0.3, 0.3, 0.14, 12), [W / 2 - 0.35, 1.5, 1.6], { rz: Math.PI / 2, cor: vermelho }),
    // os monitores de tempo, num pé perto da porta
    peca(box(0.08, 1.4, 0.08), [W / 2 - 1.6, 0.7, 1.4], { cor: ferro }),
    peca(box(1.0, 0.6, 0.06), [W / 2 - 1.6, 1.65, 1.4], { cor: 0x0f172a }),
    peca(box(0.9, 0.5, 0.01), [W / 2 - 1.6, 1.65, 1.36], { cor: 0x1d4ed8 }),
    // a asa e o bico de reserva na parede do fundo, e o extintor
    peca(box(1.9, 0.07, 0.4), [-1.2, 3.2, G.fundo - 0.3], { cor: carbono }),
    peca(box(1.4, 0.3, 0.5), [1.4, 3.1, G.fundo - 0.35], { cor: carbono }),
    peca(box(0.5, 0.05, 0.36), [1.4, 3.27, G.fundo - 0.35], { cor: detalhe }),
    peca(new CylinderGeometry(0.09, 0.09, 0.55, 8), [W / 2 - 0.45, 0.3, G.fundo - 1.6], { cor: 0xdc2626 }),
    // as luzes no teto e a faixa da equipe no chão, da porta ao elevador
    ...[2.5, 6].map((z) => peca(box(W - 2.2, 0.06, 0.28), [0, G.alto - 0.08, z], { cor: 0xffffff })),
    peca(box(0.18, 0.01, G.fundo - 1), [0, 0.05, G.fundo / 2], { cor: detalhe }),
    // o carro reserva no elevador, coberto pela capa da equipe (dono, 16/12: "box parece muito
    // vazio"), e o carrinho de ferramentas ao lado
    peca(box(1.85, 0.5, 4.1), [0, 0.78, z0], { cor: corpo }),
    peca(box(1.45, 0.42, 1.9), [0, 1.22, z0 + 0.2], { cor: corpo }),
    peca(box(1.9, 0.08, 1.2), [0, 1.04, z0 + 1.6], { cor: corpo }),
    ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => peca(new CylinderGeometry(0.34, 0.34, 0.3, 12), [sx * 0.82, 0.66, z0 + sz * 1.35], { rz: Math.PI / 2, cor: corpo }))),
    peca(box(1.2, 0.03, 0.7), [0, 1.44, z0 + 0.2], { cor: detalhe }),
    peca(box(0.65, 0.85, 0.95), [-2.7, 0.5, 2.2], { cor: vermelho }),
    peca(box(0.7, 0.04, 1.0), [-2.7, 0.95, 2.2], { cor: ferro }),
    ...[0, 1, 2].map((n) => peca(box(0.6, 0.02, 0.85), [-2.7 - 0.33, 0.25 + n * 0.22, 2.2], { cor: 0x7f1d1d })),
  ]
  return p
}

/**
 * O que fica no alto da faixa de trabalho, sem atrapalhar quem anda nela (dono, 16/12: "box
 * parece muito vazio para uma coisa desse nível"): o pórtico sob a cobertura, com as
 * mangueiras de ar das pistolas penduradas em cima de cada roda das vagas, o semáforo de saída,
 * os monitores virados para a vaga e as luzes. Medidas na garagem: x ao longo da pit lane, z da
 * porta (0) para a pista (negativo).
 */
function faixaDeTrabalho(W: number, detalhe: number): BufferGeometry[] {
  const G = GARAGEM_3D, box = (sx: number, sy: number, sz: number) => new BoxGeometry(sx, sy, sz)
  const ferro = 0x4b5563, escuro = 0x1f2937, alto = G.alto - 0.75, zf = -G.faixa
  const p: BufferGeometry[] = [
    // o pórtico: duas vigas ao longo da faixa, presas na cobertura
    ...[zf - 0.95, zf + 0.95].map((z) => peca(box(W - 0.4, 0.14, 0.14), [0, alto, z], { cor: ferro })),
    ...[-1, 1].map((s) => peca(box(0.1, 0.6, 2.1), [s * (W / 2 - 0.4), alto + 0.35, zf], { cor: ferro })),
    // as luzes sob a cobertura
    ...[-0.6, -G.cobre + 0.7].map((z) => peca(box(W - 1.4, 0.05, 0.22), [0, G.alto - 0.35, z], { cor: 0xffffff })),
  ]
  // as mangueiras: uma sobre cada roda das duas vagas (o carro para ao longo de x), com a
  // pistola amarela pendurada na ponta; só as que cabem na largura desta garagem
  for (const v of [-PIT.vaga, PIT.vaga]) for (const dx of [-1.35, 1.35]) for (const dz of [-0.95, 0.95]) {
    const x = v + dx
    if (Math.abs(x) > W / 2 - 0.3) continue
    p.push(peca(new CylinderGeometry(0.025, 0.025, 1.7, 6), [x, alto - 0.85, zf + dz], { cor: escuro }))
    p.push(peca(new CylinderGeometry(0.11, 0.11, 0.06, 10), [x, alto - 0.3, zf + dz], { cor: escuro }))
    p.push(peca(box(0.1, 0.16, 0.12), [x, alto - 1.76, zf + dz], { cor: 0xf2c12e }))
  }
  // o semáforo de saída, nas duas pontas, e os monitores no meio, virados para as vagas
  for (const s of [-1, 1]) {
    const x = s * Math.min(PIT.vaga + 2.9, W / 2 - 0.6)
    p.push(peca(box(0.06, 0.6, 0.06), [x, alto - 0.3, zf], { cor: ferro }))
    p.push(peca(box(0.3, 0.75, 0.3), [x, alto - 0.95, zf], { cor: 0x111111 }))
    p.push(peca(box(0.32, 0.16, 0.16), [x, alto - 0.78, zf], { cor: 0xdc2626 }))
    p.push(peca(box(0.32, 0.16, 0.16), [x, alto - 1.12, zf], { cor: 0x16a34a }))
  }
  for (const s of [-1, 1]) {
    p.push(peca(box(0.05, 0.5, 0.05), [s * 0.9, alto - 0.25, zf + 0.95], { cor: ferro }))
    p.push(peca(box(1.0, 0.6, 0.08), [s * 0.9, alto - 0.8, zf + 0.95], { cor: 0x0f172a }))
    p.push(peca(box(0.9, 0.5, 0.02), [s * 0.9, alto - 0.8, zf + 0.9], { cor: s < 0 ? 0x1d4ed8 : 0x15803d }))
  }
  // as faixas da equipe na frente das paredes, dos dois lados da porta
  for (const s of [-1, 1]) p.push(peca(box(0.5, 3.4, 0.04), [s * (W / 2 - 0.25), 2.3, -0.03], { cor: detalhe }))
  return p
}

/** Nome e cores de cada garagem, pela ordem de GARAGENS.equipes (-1 é a do jogador). */
/** As cores da pintura do jogador (visual.ts, coresDe): a garagem e a equipe dele, sem escuderia. */
export interface CoresMinhas { corpo: number; detalhe: number }

export function identidade(equipe: number, doJogador: number, minhas: CoresMinhas | null = null): { nome: string; corpo: number; detalhe: number } {
  const e = EQUIPES[equipe >= 0 ? equipeVisivel(equipe, doJogador) : doJogador]
  if (e) return { nome: equipe < 0 ? `${e.nome} · VOCÊ` : e.nome, corpo: e.corpo, detalhe: e.detalhe }
  // sem escuderia, a equipe veste a pintura do carro (dono, 16/12: "macacões da cor da equipe")
  return { nome: "GARAGEM V4 · VOCÊ", corpo: minhas?.corpo ?? 0xd11a2a, detalhe: minhas?.detalhe ?? 0xf4f4f4 }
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
export function montarGaragens(p: Pista, pit: Pit, doJogador = -1, minhas: CoresMinhas | null = null): Group {
  const raiz = new Group(), W = pit.largura, G = GARAGEM_3D
  const material = new MeshLambertMaterial({ vertexColors: true })
  const box = (sx: number, sy: number, sz: number) => new BoxGeometry(sx, sy, sz)
  GARAGENS.equipes.forEach((equipe, k) => {
    const id = identidade(equipe, doJogador, minhas), s = pit.garagens[k]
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
      ...oficina(W, id.corpo, id.detalhe),
      ...faixaDeTrabalho(W, id.detalhe),
    ]
    // os mecânicos andam (equipe3d.ts): esperam na porta e vão até o carro que para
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
