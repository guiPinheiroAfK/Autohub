// AutoDash V4 — as peças novas do kit (estudo 19, 24/12; dono: "mais modificações estéticas"):
// ponteiras do escape (1, 2 ou 4 saídas), o aerofólio pato, o pescoço de cisne, as aletas do
// teto e os suportes do splitter. Como em estetica3d.ts: cada peça recebe as medidas achadas na
// geometria do próprio carro (modelo.ts) e devolve geometria para juntar nas malhas que já
// existem (nenhuma chamada a mais). Só desenho (decisão C2).
import { BoxGeometry, type BufferGeometry, CircleGeometry, CylinderGeometry } from "three"
import { peca } from "./feicao"

/**
 * Uma caixa só com as faces que se veem (o orçamento é de 5000 triângulos no carro todo):
 * 0 +x (frente), 1 -x, 2 +y (cima), 3 -y, 4 +z, 5 -z. Lâmina fina, por exemplo, só as duas faces largas.
 */
export function soFaces(x: number, y: number, z: number, faces: readonly number[]): BoxGeometry {
  const g = new BoxGeometry(x, y, z), i = g.index!.array, fica: number[] = []
  g.groups.forEach((gr, k) => { if (faces.includes(k)) for (let n = gr.start; n < gr.start + gr.count; n++) fica.push(i[n]) })
  g.setIndex(fica); g.clearGroups()
  return g
}

/** Cor das ponteiras (inox) e da boca escura. */
export const PONTEIRA = { cor: 0xb9bec5, boca: 0x0d0d0e, raio: 0.045, raioQuatro: 0.036, comprimento: 0.12, sai: 0.04, par: 0.065, lados: 6 }

/**
 * Onde ficam as saídas (z, m), de `saidas` (1, 2 ou 4), com `zLado` a distância do meio até o
 * escape de cada lado. Uma saída fica do lado esquerdo, como nos carros de rua.
 */
export function zDasPonteiras(saidas: number, zLado: number): number[] {
  if (saidas === 1) return [-zLado]
  if (saidas === 2) return [-zLado, zLado]
  if (saidas === 4) return [-zLado - PONTEIRA.par / 2, -zLado + PONTEIRA.par / 2, zLado - PONTEIRA.par / 2, zLado + PONTEIRA.par / 2]
  return []
}

/** As ponteiras: um cano aberto saindo `sai` m da traseira (`xTras`), na altura `y`, com a boca escura. */
export function ponteiras(saidas: number, xTras: number, y: number, zLado: number): BufferGeometry[] {
  const r = saidas === 4 ? PONTEIRA.raioQuatro : PONTEIRA.raio
  const cano = new CylinderGeometry(r, r * 0.92, PONTEIRA.comprimento, PONTEIRA.lados, 1, true), boca = new CircleGeometry(r * 0.82, PONTEIRA.lados).rotateY(-Math.PI / 2)
  const xc = xTras - PONTEIRA.sai + PONTEIRA.comprimento / 2
  return zDasPonteiras(saidas, zLado).flatMap((z) => [
    peca(cano, [xc, y, z], { rz: Math.PI / 2, cor: PONTEIRA.cor }),
    peca(boca, [xTras - PONTEIRA.sai + 0.012, y, z], { cor: PONTEIRA.boca }),
  ])
}

/** O pato: a tampa traseira que sobe numa cunha (na cor do carro), de `largura` m. */
export function pato(xTras: number, yTampa: number, largura: number, corda: number): BufferGeometry {
  return peca(new BoxGeometry(0.2 + 0.16 * corda, 0.06, largura), [xTras + 0.2, yTampa + 0.04, 0], { rz: 0.38 })
}

/**
 * O pescoço de cisne: a asa presa por cima (os suportes sobem por trás e dobram sobre o plano,
 * como nos GT de corrida). `asa`: o plano e as placas das pontas (cor do detalhe); `fosco`: os suportes.
 */
export function pescoco(xa: number, y: number, corda: number, envergadura: number, alto: number, zSuporte: number): { asa: BufferGeometry[]; fosco: BufferGeometry[] } {
  const asa = [peca(new BoxGeometry(corda, 0.045, envergadura), [xa, y, 0], { rz: -0.06 })]
  // (as placas sem o topo e o fundo de 2 cm; as pernas sem o pé, na tampa)
  for (const s of [-1, 1]) asa.push(peca(soFaces(corda * 1.15, 0.2, 0.02, [0, 1, 4, 5]), [xa - 0.01, y + 0.03, s * envergadura / 2]))
  const fosco: BufferGeometry[] = []
  for (const z of [-zSuporte, zSuporte]) {
    // a perna sobe atrás do bordo de fuga e passa da asa; o gancho deita por cima dela
    fosco.push(peca(soFaces(0.05, alto + 0.08, 0.03, [0, 1, 2, 4, 5]), [xa - corda * 0.42, y - alto / 2 + 0.05, z], { rz: -0.12, cor: 0x1b1b1b }))
    fosco.push(peca(soFaces(corda * 0.5, 0.025, 0.03, [0, 1, 2, 4, 5]), [xa - corda * 0.2, y + 0.04, z], { cor: 0x1b1b1b }))
  }
  return { asa, fosco }
}

/** As aletas no fim do teto (geradores de vórtice): sete lâminas pequenas, escuras. */
export function aletasNoTeto(teto: { x: number; y: number; comprimento: number }, largura: number): BufferGeometry[] {
  // (só as duas faces largas: a lâmina tem 8 mm)
  const lamina = soFaces(0.09, 0.035, 0.008, [4, 5]), x = teto.x - teto.comprimento * 0.42
  return Array.from({ length: 7 }, (_, k) => peca(lamina, [x, teto.y + 0.012, (k - 3) * largura * 0.11], { rz: 0.25, cor: 0x161616 }))
}

/** Os dois suportes do splitter (do para-choque até a lâmina), escuros. */
export function suportesDoSplitter(x: number, yLamina: number, altura: number, meia: number): BufferGeometry[] {
  const g = soFaces(0.02, altura, 0.02, [0, 1, 4, 5]) // (sem as pontas, coladas no para-choque e na lâmina)
  return [-1, 1].map((s) => peca(g, [x, yLamina + altura / 2, s * meia * 0.55], { cor: 0x1b1b1b }))
}
