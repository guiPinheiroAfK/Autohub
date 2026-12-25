// AutoDash V4 — o piloto sentado dentro do carro (dono, 21/12: "não parecer ter algum motorista
// é meio estranho").
//
// Nas malhas prontas o vidro deixa ver por dentro (modelo.ts), e quem dirige está lá: capacete
// com viseira, macacão, os braços no volante, o banco e o painel atrás do vidro. Tudo entra na
// malha fosca do carro (cor no vértice), no fim dela: nenhuma chamada de desenho a mais, e de
// dentro do carro o desenho para antes do piloto (`mostrarPiloto`), que ali é a própria câmera.
import { BoxGeometry, type BufferAttribute, type BufferGeometry, CylinderGeometry, Euler, type Group, Matrix4, type Mesh, Quaternion, RingGeometry, SphereGeometry, Vector3 } from "three"
import type { Carro } from "./carro"
import { peca, pintarVertices } from "./feicao"
import { giroDoCarro } from "./volante"
import { type Jeito, type MaoNaTroca, TROCA, jeitoDe, novaMaoNaTroca, passoDaTroca } from "./troca3d"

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

// ————————————————————————————————————————————————————————————————————————————————————————
// O piloto vivo (estudo 19, frente 5: "braços que seguem o volante, a mão no câmbio, a cabeça
// que olha a tangência"). A malha continua a mesma (a fosca do carro, sem chamada a mais): a
// cada quadro os vértices do tronco, dos braços, das luvas e da cabeça são reposicionados a
// partir da pose de fábrica, só na faixa do piloto (o resto da malha não sobe para a placa).
//
// Referências da vida real usadas nos números:
// - volante: carro de rua 900° de batente a batente (13:1), num grampo de ~12 m de raio o volante
//   vai a ~160–180°; GT 540°, protótipo 360° (volante.ts). Mão rápida corrigindo: ~900°/s;
// - pegada: as mãos ficam em "9 e 15" e acompanham o aro até cruzar o braço (~110–120° de
//   volante); passando disso, uma solta e pega de novo mais adiante (a troca de pegada de quem
//   vira muito, "shuffle"), em ~0,25 s, sempre pelo lado de dentro do aro;
// - câmbio (troca3d.ts, cada carro com o seu jeito): no H e na alavanca sequencial a mão sai do
//   volante, engata e volta (H ~0,45 s; motorista comum leva 0,5–1 s, piloto 0,3 s); na
//   borboleta a mão não sai, o dedo puxa;
// - cabeça: quem dirige olha o ponto de tangência da curva (Land & Lee, 1994) ~1 s antes de
//   virar, e o pescoço faz uns 70% do giro do olhar; e inclina a cabeça para dentro da curva,
//   contra a rolagem da carroceria (reflexo optocinético cervical, Zikovitz & Harris, 1999).

/** Os números do piloto vivo (rad, m e s). */
export const PILOTO_VIVO = {
  /** O volante gira até o ângulo das rodas × relação: no máximo `rapidez` rad/s, com `atraso` s. */
  volante: { rapidez: (900 * Math.PI) / 180, atraso: 0.05 },
  /** Centro e raio do aro (m do capacete), e a inclinação dele (rad, o alto para a frente). */
  aro: { x: 0.45, y: -0.3, raio: 0.1475, deita: 0.4 },
  /** Até onde cada mão alcança no aro (rad das 12 h, + para a esquerda): a esquerda e a direita. */
  alcance: [[-(30 * Math.PI) / 180, (200 * Math.PI) / 180], [-(200 * Math.PI) / 180, (30 * Math.PI) / 180]] as const,
  /** A pegada de sempre (9 e 15 h). */
  pegada: [Math.PI / 2, -Math.PI / 2] as const,
  /**
   * Troca de pegada: s para soltar e pegar (mais `repegaPorRad` por rad de aro percorrido), quanto
   * à frente ela pega (rad) e quanto a mão sai do aro (m) no meio do caminho.
   */
  repega: 0.2, repegaPorRad: 0.06, adiante: Math.PI / 3, sai: 0.06,
  /** De volta à pegada de sempre: com o volante perto do meio (rad), girando devagar (rad/s) e a mão longe dela (rad). */
  volta: { meio: 0.35, devagar: 1.5, longe: 0.45 },
  /** m do aro ao centro da luva, para o lado do piloto (a luva nunca entra no aro). */
  afasta: 0.035,
  /**
   * A mão no câmbio (troca3d.ts tem o relógio de cada jeito): s da ida (no mínimo), do engate e da
   * volta no H, onde fica a bola da alavanca (m do capacete), o curso dela para trás e para a
   * frente, o passo de lado da grade do H, a m/s média da mão indo e quanto o dedo puxa a borboleta (m).
   */
  cambio: { ida: TROCA.h.ida, engata: TROCA.h.tranco, volta: TROCA.h.volta, alavanca: [0.27, -0.47, 0.3] as const, curso: 0.05, lado: 0.03, mao: TROCA.mao, dedo: 0.012 },
  /** O tranco do corpo na troca (troca3d.ts, de −1 a 1): rad do tronco e da cabeça para a frente por unidade. */
  trancoDaTroca: { tronco: 0.035, cabeca: 0.04 },
  /** Cabeça: m até a beira de dentro da curva, quanto do olhar é pescoço, o máximo (rad), s de atraso e rad/s. */
  cabeca: { beira: 4, pescoco: 0.7, max: 0.75, atraso: 0.25, rapidez: 3, inclina: 0.11, inclinaMax: 0.16, acena: 0.05 },
  /** Tronco: rad por g que ele vai para fora da curva e para a frente na freada (o cinto segura). */
  tronco: { lado: 0.035, frente: 0.03, atraso: 0.12 },
}

/** Faixas de vértice de cada peça do piloto, na ordem de `pecasDoPiloto` (contada uma vez por tipo de carro). */
const CONTAGEM = new Map<boolean, number[]>()
function contagemDoPiloto(aberto: boolean): number[] {
  let c = CONTAGEM.get(aberto)
  if (!c) {
    const p = pecasDoPiloto({ x: 0, y: 1, z: -0.33 }, 0, 0, aberto)
    c = p.pecas.map((g) => g.getAttribute("position").count)
    for (const g of p.pecas) g.dispose()
    CONTAGEM.set(aberto, c)
  }
  return c
}
/** Índices das peças em `pecasDoPiloto`: tronco, braço e antebraço da esquerda e da direita, capacete, viseira, pescoço, luvas e o aro. */
const PECA = { tronco: 0, braco: [1, 3], antebraco: [2, 4], casco: 5, viseira: 6, pescoco: 7, luva: [8, 9], aro: 10 } as const

/** O ombro, o cotovelo e a mão de fábrica (m do capacete): a esquerda e a direita (como em `pecasDoPiloto`). */
const OMBRO_P = [[0, -0.21, -0.17], [0, -0.21, 0.17]] as const
const COTOVELO_P = [[0.18, -0.4, -0.2], [0.18, -0.4, 0.2]] as const
const MAO_P = [[PILOTO_VIVO.aro.x - 0.03, PILOTO_VIVO.aro.y + 0.04, -0.14], [PILOTO_VIVO.aro.x - 0.03, PILOTO_VIVO.aro.y + 0.04, 0.14]] as const

/** O que cada mão faz: no aro, trocando de pegada, ou no câmbio (só a direita; troca3d.ts). `sobe`: s da troca de pegada; `de`: de onde a pegada saiu (rad). */
type Mao = { modo: "aro" | "repega" | "cambio"; pega: number; t: number; de: number; para: number; sobe: number; ida: number }

/** O estado do piloto vivo de um carro (em `userData.pilotoVivo`). */
export interface PilotoVivo {
  ini: number; n: number
  pos: Float32Array; nor: Float32Array
  faixas: [number, number][]
  a: Vector3
  giro: number; esterco: number; def: string
  volante: number
  maos: [Mao, Mao]
  /** A mão que troca de marcha (troca3d.ts): o jeito do carro, a fase, a alavanca, as borboletas e o tranco do corpo. */
  troca: MaoNaTroca
  cabeca: { gira: number; inclina: number; acena: number }
  tronco: { lado: number; frente: number }
  /** Onde estão agora (m do chassi): as mãos, os cotovelos e os ombros, e o ponto do aro mais perto de cada mão. */
  mao: [Vector3, Vector3]; cotovelo: [Vector3, Vector3]; ombro: [Vector3, Vector3]
  /** Trocas de pegada, idas à alavanca e cliques de borboleta (os testes contam). */
  repegas: number; trocas: number; cliques: number
  versao: number
}

const suaveP = (u: number) => { const v = Math.min(1, Math.max(0, u)); return v * v * (3 - 2 * v) }
/** Vai até `alvo` com atraso `tau` s e no máximo `rapidez` por s (derivada limitada: sem pulo). */
const seguir = (x: number, alvo: number, tau: number, rapidez: number, dt: number) => {
  const p = (alvo - x) * Math.min(1, dt / tau)
  return x + Math.max(-rapidez * dt, Math.min(rapidez * dt, p))
}

/** Prepara o piloto vivo do carro `g` (uma vez; null se o carro não tem piloto). */
function prepararPiloto(g: Group, def: Carro["def"]): PilotoVivo | null {
  const p = g.userData.piloto as PilotoNoCarro | undefined
  if (!p) return null
  const geo = p.malha.geometry, P = geo.getAttribute("position"), N = geo.getAttribute("normal")
  const n = P.count - p.ini
  const soma = (l: number[]) => l.reduce((s, x) => s + x, 0)
  const aberto = soma(contagemDoPiloto(true)) === n
  const cont = contagemDoPiloto(aberto)
  if (soma(cont) !== n || !N) return null
  const faixas: [number, number][] = []
  let k = 0
  for (const c of cont) { faixas.push([k, k + c]); k += c }
  const pos = Float32Array.from((P.array as Float32Array).subarray(3 * p.ini)), nor = Float32Array.from((N.array as Float32Array).subarray(3 * p.ini))
  // o capacete é uma esfera em volta do assento: o centro da caixa dele é o assento
  const [c0, c1] = faixas[PECA.casco], mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity]
  for (let v = c0; v < c1; v++) for (let e = 0; e < 3; e++) { mn[e] = Math.min(mn[e], pos[3 * v + e]); mx[e] = Math.max(mx[e], pos[3 * v + e]) }
  const a = new Vector3((mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, (mn[2] + mx[2]) / 2)
  const giro = giroDoCarro(def)
  const mao = (h: 0 | 1): Mao => ({ modo: "aro", pega: PILOTO_VIVO.pegada[h], t: 0, de: 0, para: 0, sobe: 0, ida: 0 })
  const v3 = () => new Vector3()
  return {
    ini: p.ini, n, pos, nor, faixas, a, giro, esterco: def.esterco, def: def.id, volante: 0, maos: [mao(0), mao(1)], troca: novaMaoNaTroca(jeitoDe(def, false)),
    cabeca: { gira: 0, inclina: 0, acena: 0 }, tronco: { lado: 0, frente: 0 }, mao: [v3(), v3()], cotovelo: [v3(), v3()], ombro: [v3(), v3()], repegas: 0, trocas: 0, cliques: 0, versao: -1,
  }
}

// rascunhos (nada novo por quadro)
const _m = new Matrix4(), _t = new Matrix4(), _h = new Matrix4(), _q = new Quaternion(), _q2 = new Quaternion(), _e = new Euler()
const _v = new Vector3(), _w = new Vector3(), _d = new Vector3(), _d0 = new Vector3(), _c = new Vector3(), _p = new Vector3(), _o = new Vector3()
const EIXO_X = new Vector3(1, 0, 0), EIXO_Z = new Vector3(0, 0, 1)

/** O ponto do aro no ângulo `psi` (rad das 12 h, + para a esquerda), `fora` m para o lado do piloto. */
export function pontoDoAro(a: Vector3, psi: number, fora: number, out: Vector3): Vector3 {
  const A = PILOTO_VIVO.aro, su = Math.sin(A.deita), cu = Math.cos(A.deita)
  const c = Math.cos(psi) * A.raio, s = Math.sin(psi) * A.raio
  // u: o "alto" do aro (deitado para a frente); n: a normal, para o piloto; a esquerda é −z
  return out.set(a.x + A.x + c * su - fora * cu, a.y + A.y + c * cu + fora * su, a.z - s)
}

/** O centro do aro e a normal dele (para o lado do piloto), no chassi. */
export function centroDoAro(a: Vector3, out: Vector3) { return out.set(a.x + PILOTO_VIVO.aro.x, a.y + PILOTO_VIVO.aro.y, a.z) }
export const NORMAL_DO_ARO = new Vector3(-Math.cos(PILOTO_VIVO.aro.deita), Math.sin(PILOTO_VIVO.aro.deita), 0)

/** Aplica a matriz rígida `m` às faixas [de, ate) da pose de fábrica, na malha. */
function aplicar(v: PilotoVivo, P: Float32Array, N: Float32Array, de: number, ate: number, m: Matrix4) {
  const e = m.elements, o = v.ini
  for (let k = de; k < ate; k++) {
    const b = 3 * k, x = v.pos[b], y = v.pos[b + 1], z = v.pos[b + 2], nx = v.nor[b], ny = v.nor[b + 1], nz = v.nor[b + 2], d = 3 * (o + k)
    P[d] = e[0] * x + e[4] * y + e[8] * z + e[12]; P[d + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; P[d + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]
    N[d] = e[0] * nx + e[4] * ny + e[8] * nz; N[d + 1] = e[1] * nx + e[5] * ny + e[9] * nz; N[d + 2] = e[2] * nx + e[6] * ny + e[10] * nz
  }
}

/** A matriz que leva o segmento de fábrica (a0 → b0) ao novo (a → b): gira e anda, sem esticar. */
function segmento(m: Matrix4, a0: Vector3, b0: Vector3, a: Vector3, b: Vector3) {
  _d0.subVectors(b0, a0).normalize(); _d.subVectors(b, a).normalize()
  _q.setFromUnitVectors(_d0, _d)
  m.makeRotationFromQuaternion(_q)
  // o meio de fábrica vai ao meio novo
  _c.addVectors(a0, b0).multiplyScalar(0.5).applyMatrix4(m)
  _o.addVectors(a, b).multiplyScalar(0.5).sub(_c)
  m.setPosition(_o)
}

/** A rotação `q` em volta do ponto `p`: T(p)·R·T(−p). */
function emVolta(m: Matrix4, q: Quaternion, p: Vector3) {
  m.makeRotationFromQuaternion(q)
  _c.copy(p).applyMatrix4(m)
  m.setPosition(_o.subVectors(p, _c))
  return m
}

/** O cotovelo (dois ossos, `l1` e `l2`) entre o ombro `s` e a mão `h`, caindo para baixo e para fora; a mão fora do alcance vem para perto. */
function cotovelo(s: Vector3, h: Vector3, l1: number, l2: number, lado: number, out: Vector3) {
  _d.subVectors(h, s)
  let d = _d.length()
  const max = l1 + l2 - 1e-3, min = Math.abs(l1 - l2) + 1e-3
  if (d > max) { h.copy(s).addScaledVector(_d, max / d); d = max } else if (d < min) { h.copy(s).addScaledVector(_d, min / Math.max(d, 1e-6)); d = min }
  _d.divideScalar(d)
  const ao = (l1 * l1 - l2 * l2 + d * d) / (2 * d), alto = Math.sqrt(Math.max(0, l1 * l1 - ao * ao))
  // o polo: para baixo e para fora do corpo
  _p.set(0.15, -1, lado * 0.6)
  _p.addScaledVector(_d, -_p.dot(_d)).normalize()
  return out.copy(s).addScaledVector(_d, ao).addScaledVector(_p, alto)
}

const _a0 = new Vector3(), _b0 = new Vector3(), _ombro0 = new Vector3(), _cot0 = new Vector3(), _mao0 = new Vector3()

/**
 * Um quadro do piloto vivo do carro `g`. `c`: o carro (aceleração, câmbio, def); `roda`: o ângulo
 * das rodas da frente no desenho (rad, > 0 à esquerda); `curva`: a curvatura da pista ~1 s à
 * frente (1/m, > 0 à esquerda); `desenha`: mexe na malha (longe ou de dentro, só o estado anda);
 * `troca`: o piloto troca de marcha com a mão (na alavanca ou na borboleta, troca3d.ts) quando o
 * câmbio troca, seja o sequencial ou o automático; `jeito` força um jeito (a vitrine).
 */
export function animarPiloto(g: Group, c: Pick<Carro, "def" | "ax" | "ay" | "cambio">, roda: number, curva: number, dt: number, desenha: boolean, troca: boolean, jeito: Jeito | null = null): PilotoVivo | null {
  let v = g.userData.pilotoVivo as PilotoVivo | null | undefined
  if (v === undefined || (v && v.def !== c.def.id)) { v = prepararPiloto(g, c.def); g.userData.pilotoVivo = v }
  if (!v) return null
  const V = PILOTO_VIVO
  dt = Math.max(0, Math.min(dt, 1 / 20))
  // o volante: as rodas × a relação, até o batente
  const meio = v.giro / 2, alvo = Math.max(-meio, Math.min(meio, (roda / v.esterco) * meio))
  const antes = v.volante
  v.volante = seguir(v.volante, alvo, V.volante.atraso, V.volante.rapidez, dt)
  const th = v.volante, w = dt > 0 ? (th - antes) / dt : 0
  // a troca de marcha (troca3d.ts): a mão direita vai à alavanca (H ou sequencial) quando a
  // esquerda está firme no aro; na borboleta as mãos ficam e o dedo puxa
  const K = V.cambio, L = K.alavanca, tr = v.troca, mDir = v.maos[1]
  _v.set(v.a.x + L[0], v.a.y + L[1], v.a.z + L[2])
  passoDaTroca(tr, jeito ?? jeitoDe(c.def, c.cambio.comEmbreagem), c.cambio.marcha, c.ax, dt, v.maos[0].modo === "aro" && mDir.modo !== "repega", v.mao[1].distanceTo(_v), troca)
  if (tr.fase !== "aro" && mDir.modo !== "cambio") { mDir.modo = "cambio"; mDir.de = mDir.pega + th }
  else if (tr.fase === "aro" && mDir.modo === "cambio") { mDir.modo = "aro"; mDir.pega = V.pegada[1] - th }
  v.trocas = tr.trocas; v.cliques = tr.cliques
  // as mãos no aro: cada uma acompanha até onde alcança; passando, solta e pega mais adiante (uma por vez)
  for (let h: 0 | 1 = 0; h < 2; h = (h + 1) as 0 | 1) {
    const m = v.maos[h], outra = v.maos[1 - h], livre = outra.modo === "aro"
    if (m.modo === "aro") {
      const psi = m.pega + th, lo = V.alcance[h][0], hi = V.alcance[h][1], casa = V.pegada[h] // (por índice: a desestruturação criava o iterador a cada quadro)
      if ((psi > hi || psi < lo) && livre) {
        m.modo = "repega"; m.t = 0; m.de = psi; m.para = casa + (psi > hi ? -V.adiante : V.adiante) - th; m.sobe = V.repega + V.repegaPorRad * Math.abs(m.para + th - psi); v.repegas++
      } else if (livre && Math.abs(th) < V.volta.meio && Math.abs(w) < V.volta.devagar && Math.abs(psi - casa) > V.volta.longe) {
        m.modo = "repega"; m.t = 0; m.de = psi; m.para = casa - th; m.sobe = V.repega + V.repegaPorRad * Math.abs(casa - psi); v.repegas++
      }
    } else if (m.modo === "repega") {
      m.t += dt
      if (m.t >= m.sobe) { m.modo = "aro"; m.pega = m.para }
    }
  }
  // cabeça: olha a tangência da curva à frente e inclina para dentro; o tronco vai com a inércia
  const C = V.cabeca, k = Math.abs(curva), olhar = Math.acos(1 / (1 + C.beira * k)) * C.pescoco
  const gy = c.ay / 9.81, gx = c.ax / 9.81
  v.cabeca.gira = seguir(v.cabeca.gira, Math.sign(curva) * Math.min(C.max, olhar), C.atraso, C.rapidez, dt)
  v.cabeca.inclina = seguir(v.cabeca.inclina, -Math.max(-C.inclinaMax, Math.min(C.inclinaMax, C.inclina * gy)), C.atraso, C.rapidez, dt)
  v.cabeca.acena = seguir(v.cabeca.acena, Math.max(-0.1, Math.min(0.1, C.acena * gx)), C.atraso, C.rapidez, dt)
  const T = V.tronco
  v.tronco.lado = seguir(v.tronco.lado, Math.max(-0.08, Math.min(0.08, T.lado * gy)), T.atraso, 1.5, dt)
  v.tronco.frente = seguir(v.tronco.frente, Math.max(-0.06, Math.min(0.06, T.frente * gx)), T.atraso, 1.5, dt)
  // a pose: tronco em volta do quadril, cabeça em volta do pescoço, braços entre o ombro e a mão
  const a = v.a
  // (o tranco da troca: para a frente é o ângulo negativo em z)
  const TT = V.trancoDaTroca
  _q.setFromAxisAngle(EIXO_X, v.tronco.lado).multiply(_q2.setFromAxisAngle(EIXO_Z, v.tronco.frente - TT.tronco * tr.tranco))
  emVolta(_t, _q, _w.set(a.x - 0.06, a.y - 0.58, a.z))
  _q.setFromEuler(_e.set(v.cabeca.inclina, v.cabeca.gira, v.cabeca.acena - TT.cabeca * tr.tranco, "YXZ"))
  emVolta(_h, _q, _w.set(a.x - 0.01, a.y - 0.13, a.z)).premultiply(_t)
  for (let h: 0 | 1 = 0; h < 2; h = (h + 1) as 0 | 1) {
    const s = h === 0 ? -1 : 1, m = v.maos[h], H = v.mao[h]
    if (m.modo === "aro") {
      pontoDoAro(a, m.pega + th, V.afasta, H)
      // na borboleta o dedo puxa: a mão vem um pouco para o piloto
      if (tr.borboleta[h] > 0) H.addScaledVector(NORMAL_DO_ARO, K.dedo * tr.borboleta[h])
    } else if (m.modo === "repega") {
      const u = m.t / m.sobe, psi = m.de + (m.para + th - m.de) * suaveP(u)
      pontoDoAro(a, psi, V.afasta + V.sai * Math.sin(Math.PI * Math.min(1, u)), H)
    } else {
      // do aro (de onde a pegada saiu na ida; na volta, a pegada de sempre) à bola da alavanca,
      // por dentro; na bola, ela anda com a alavanca (para trás sobe, para a frente reduz)
      const u = tr.rumo, psi = tr.fase === "ida" && tr.de === 0 ? m.de : V.pegada[1]
      _v.set(a.x + L[0] - tr.alavanca * K.curso, a.y + L[1], a.z + L[2] + tr.lado * K.lado)
      pontoDoAro(a, psi, V.afasta, H).lerp(_v, u).addScaledVector(NORMAL_DO_ARO, 0.05 * Math.sin(Math.PI * u))
    }
    // ombro (com o tronco), cotovelo (dois ossos) e a mão que o braço alcança
    const o = OMBRO_P[h], co = COTOVELO_P[h], mo = MAO_P[h]
    _ombro0.set(a.x + o[0], a.y + o[1], a.z + o[2]); _cot0.set(a.x + co[0], a.y + co[1], a.z + co[2]); _mao0.set(a.x + mo[0], a.y + mo[1], a.z + mo[2])
    v.ombro[h].copy(_ombro0).applyMatrix4(_t)
    cotovelo(v.ombro[h], H, _ombro0.distanceTo(_cot0), _cot0.distanceTo(_mao0), s, v.cotovelo[h])
  }
  if (!desenha) return v
  const geo = (g.userData.piloto as PilotoNoCarro).malha.geometry, PA = geo.getAttribute("position") as BufferAttribute, NA = geo.getAttribute("normal") as BufferAttribute
  if (geo.drawRange.count === v.ini) return v // de dentro: o piloto não aparece
  const P = PA.array as Float32Array, N = NA.array as Float32Array, F = v.faixas
  aplicar(v, P, N, F[PECA.tronco][0], F[PECA.tronco][1], _t)
  aplicar(v, P, N, F[PECA.pescoco][0], F[PECA.pescoco][1], _t)
  aplicar(v, P, N, F[PECA.casco][0], F[PECA.viseira][1], _h)
  for (let h: 0 | 1 = 0; h < 2; h = (h + 1) as 0 | 1) {
    const o = OMBRO_P[h], co = COTOVELO_P[h], mo = MAO_P[h]
    _a0.set(a.x + o[0], a.y + o[1], a.z + o[2]); _b0.set(a.x + co[0], a.y + co[1], a.z + co[2])
    segmento(_m, _a0, _b0, v.ombro[h], v.cotovelo[h])
    aplicar(v, P, N, F[PECA.braco[h]][0], F[PECA.braco[h]][1], _m)
    _a0.copy(_b0); _b0.set(a.x + mo[0], a.y + mo[1], a.z + mo[2])
    segmento(_m, _a0, _b0, v.cotovelo[h], v.mao[h])
    aplicar(v, P, N, F[PECA.antebraco[h]][0], F[PECA.antebraco[h]][1], _m)
    // a luva vai com o antebraço, no lugar da mão
    _c.copy(_b0).applyMatrix4(_m.setPosition(0, 0, 0))
    _m.setPosition(_o.subVectors(v.mao[h], _c))
    aplicar(v, P, N, F[PECA.luva[h]][0], F[PECA.luva[h]][1], _m)
  }
  // só a faixa do piloto sobe para a placa; se outra coisa mudou a malha neste quadro (o
  // amassado), sobe tudo
  const sozinho = PA.version === v.versao
  PA.clearUpdateRanges(); NA.clearUpdateRanges()
  if (sozinho) { const de = 3 * (v.ini + F[0][0]), n = 3 * (F[PECA.luva[1]][1] - F[0][0]); PA.addUpdateRange(de, n); NA.addUpdateRange(de, n) }
  PA.needsUpdate = true; NA.needsUpdate = true
  v.versao = PA.version
  return v
}
