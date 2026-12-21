// AutoDash V4 — o piloto sentado dentro do carro (dono, 21/12: "não parecer ter algum motorista
// é meio estranho").
//
// Nas malhas prontas o vidro deixa ver por dentro (modelo.ts), e quem dirige está lá: capacete
// com viseira, macacão, os braços no volante, o banco e o painel atrás do vidro. Tudo entra na
// malha fosca do carro (cor no vértice), no fim dela: nenhuma chamada de desenho a mais, e de
// dentro do carro o desenho para antes do piloto (`mostrarPiloto`), que ali é a própria câmera.
import { BoxGeometry, type BufferGeometry, CylinderGeometry, Euler, type Group, Matrix4, type Mesh, Quaternion, RingGeometry, SphereGeometry, Vector3 } from "three"
import { peca, pintarVertices } from "./feicao"

/** O centro do capacete no chassi (m): x para a frente, y do chão, z com a esquerda em -z. */
export interface Assento { x: number; y: number; z: number }

/** Onde o banco não sai da conta de `assentoDaMalha`: carro aberto, ou de cabine estreita. */
export const ASSENTOS: Record<string, Partial<Assento>> = {
  // o R15 é aberto: o banco é o vão da esquerda, na frente do encosto alto
  zenite: { x: 0.36, y: 0.85, z: -0.24 },
  // o R18 tem a bolha baixa e estreita, com a tomada de ar por cima
  estrela: { x: 0.26, y: 0.77, z: -0.18 },
}

/** A altura da malha no ponto (x, z), de cima para baixo; null se nada passa ali. */
function alturaEm(geos: BufferGeometry[], x: number, z: number): number | null {
  let alto: number | null = null
  for (const g of geos) {
    const p = g.getAttribute("position").array
    for (let t = 0; t < p.length; t += 9) {
      const ax = p[t], az = p[t + 2], bx = p[t + 3], bz = p[t + 5], cx = p[t + 6], cz = p[t + 8]
      const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz)
      if (Math.abs(d) < 1e-9) continue
      const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d
      if (u < 0 || v < 0 || u + v > 1) continue
      const y = u * p[t + 1] + v * p[t + 4] + (1 - u - v) * p[t + 7]
      if (alto === null || y > alto) alto = y
    }
  }
  return alto
}

/** O banco de um carro de malha: ~1,1 m atrás da base do para-brisa, a cabeça logo abaixo do teto. */
export function assentoDaMalha(id: string, vidro: BufferGeometry, tinta: BufferGeometry): Assento {
  vidro.computeBoundingBox()
  const b = vidro.boundingBox!, o = ASSENTOS[id] ?? {}
  // na picape a cabine é curta: não passa do vidro de trás
  const x = o.x ?? Math.max(b.max.x - 1.1, b.min.x + 0.36), z = o.z ?? -0.33
  const teto = o.y === undefined ? Math.min(...[-0.1, 0, 0.1].map((d) => alturaEm([vidro, tinta], x + d, z) ?? Infinity)) : 0
  return { x, z, y: o.y ?? (Number.isFinite(teto) ? teto : 1.25) - 0.2 }
}

const PRETO = 0x141518, BANCO = 0x25272c, VISEIRA = 0x0a0c10

/** Vértices de cada cor que muda com o traje. */
interface Faixa { ini: number; fim: number }
export interface PilotoNoCarro { malha: Mesh; ini: number; terno: Faixa; capacete: Faixa }

/**
 * As peças do piloto sentado, na ordem: macacão, capacete, o resto. `aberto` (o protótipo sem
 * teto) já tem banco e painel na própria malha.
 */
export function pecasDoPiloto(a: Assento, terno: number, capacete: number, aberto = false): { pecas: BufferGeometry[]; nTerno: number; nCapacete: number } {
  const caixa = (cor: number, w: number, h: number, d: number, x: number, y: number, z: number, rz = 0) => peca(new BoxGeometry(w, h, d), [a.x + x, a.y + y, a.z + z], { rz, cor })
  const membro = (cor: number, de: Vector3, ate: Vector3, r: number) => {
    const d = ate.clone().sub(de), c = de.clone().add(ate).multiplyScalar(0.5)
    const g = new CylinderGeometry(r * 0.85, r, d.length(), 5, 1, true)
    g.applyMatrix4(new Matrix4().makeRotationFromQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.normalize())))
    return peca(g, [a.x + c.x, a.y + c.y, a.z + c.z], { cor })
  }
  const roda = new Vector3(0.45, -0.3, 0) // o centro do volante
  // tronco (ombros largos, um pouco deitado no banco), e os braços do ombro à mão
  const tronco = new CylinderGeometry(0.13, 0.12, 0.42, 7).applyMatrix4(new Matrix4().makeScale(0.85, 1, 1.55)).applyMatrix4(new Matrix4().makeRotationFromEuler(new Euler(0, 0, -0.22)))
  const ternos = [peca(tronco, [a.x - 0.06, a.y - 0.37, a.z], { cor: terno })]
  const luvas: BufferGeometry[] = []
  for (const s of [-1, 1]) {
    const ombro = new Vector3(0, -0.21, s * 0.17), cotovelo = new Vector3(0.18, -0.4, s * 0.2), mao = new Vector3(roda.x - 0.03, roda.y + 0.04, s * 0.14)
    ternos.push(membro(terno, ombro, cotovelo, 0.055), membro(terno, cotovelo, mao, 0.045))
    luvas.push(caixa(PRETO, 0.07, 0.08, 0.06, mao.x, mao.y, mao.z))
  }
  const casco = peca(new SphereGeometry(0.145, 9, 6).scale(1.06, 1, 0.94), [a.x, a.y, a.z], { cor: capacete })
  // a esfera do three começa em -x: a frente do carro (+x) é phi = π
  const viseira = peca(new SphereGeometry(0.154, 6, 1, Math.PI - 0.95, 1.9, 1.22, 0.48).scale(1.06, 1, 0.94), [a.x, a.y, a.z], { cor: VISEIRA })
  const resto = [viseira, caixa(PRETO, 0.12, 0.1, 0.12, -0.01, -0.16, 0), ...luvas]
  resto.push(peca(new RingGeometry(0.13, 0.165, 9).rotateY(-Math.PI / 2).rotateZ(-0.4), [a.x + roda.x, a.y + roda.y, a.z], { cor: PRETO }))
  if (!aberto) {
    // os dois bancos e o painel de porta a porta: a cabine não fica oca. O encosto para no
    // ombro, para o capacete aparecer da câmera de trás, a mais usada
    for (const z of [0, -2 * a.z]) resto.push(caixa(BANCO, 0.12, 0.56, 0.42, -0.24, -0.43, z, 0.2))
    resto.push(caixa(PRETO, 0.35, 0.22, -2 * a.z + 0.5, roda.x + 0.26, roda.y - 0.03, -a.z))
  }
  return { pecas: [...ternos, casco, ...resto], nTerno: ternos.length, nCapacete: 1 }
}

/** Pinta o macacão e o capacete de quem está no carro (traje.ts). */
export function vestirPiloto(g: Group, c: { terno: number; capacete: number }) {
  const p = g.userData.piloto as PilotoNoCarro | undefined
  if (!p) return
  pintarVertices(p.malha.geometry, c.terno, p.terno.ini, p.terno.fim)
  pintarVertices(p.malha.geometry, c.capacete, p.capacete.ini, p.capacete.fim)
}

/** Mostra ou esconde o piloto (da câmera de dentro ele não se vê). */
export function mostrarPiloto(g: Group, visivel: boolean) {
  const p = g.userData.piloto as PilotoNoCarro | undefined
  if (p) p.malha.geometry.setDrawRange(0, visivel ? Infinity : p.ini)
}
