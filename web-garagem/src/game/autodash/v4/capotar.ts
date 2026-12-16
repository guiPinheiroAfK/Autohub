// Capotar (fila do dono, 15/12: "nunca vi um carro capotar", e ele tentou). Na vida real quase
// todo carro capota "tropeçando": escorregando de lado, as rodas do lado que vai à frente batem
// numa guia ou cavam na terra, e o impulso ali vira giro em volta delas. Carro baixo e largo não
// capota só de virar no asfalto (precisaria de mais de 1,6 g de lado), e aqui também não.
//
// O modelo é o de reconstrução de acidentes:
// - o tropeço é um choque plástico em volta da quina de baixo do lado que vai à frente: a
//   quantidade de movimento de lado vira giro, L = m·v·(h − hq), com I = m·(k² + a² + (h − hq)²);
// - o carro capota se a energia do giro passa a de subir o centro de massa por cima da quina;
//   senão ele levanta as rodas e cai de volta;
// - na brita e na grama a roda cava em vez de bater numa quina dura: só parte da energia vira
//   giro (APOIO.terra). Na salsicha (meio-fio de 10 cm) é a guia de verdade;
// - rolando, a seção do carro é um retângulo que gira em volta da quina que encosta; cada quina
//   nova que bate é outro choque plástico (é aí que a energia vai embora) e o arrasto no chão é o
//   dos laudos de capotamento, uns 0,45 g;
// - parado de rodas para baixo, segue; de lado ou de teto, espera o resgate (ou o guincho).
import { DETALHES, trechosDaSalsicha } from "./detalhes3d"
import { type Carro, G } from "./carro"
import type { Pista } from "./pista"

/** As pistas sem salsicha (o desenho também não põe: render3d.ts, Detalhes). */
const SEM_SALSICHA = new Set(["reta-arrancada", "rodovia"])
export const salsichaNaPista = (p: Pista) => !SEM_SALSICHA.has(p.def.id)

export const CAPOTAR = {
  /** fração da energia do tropeço que vira giro quando a roda cava na brita ou na grama */
  terra: 0.7,
  /** arrasto do carro rolando ou arrastando de lado (g): laudos de capotamento, 0,4–0,5 g */
  arrasto: 0.45,
  /** o giro de lado (rad/s) abaixo do qual um carro apoiado numa face fica parado nela */
  parar: 0.6,
  /** m/s de lado abaixo dos quais nem se olha o tropeço (passo comum de pista) */
  minimo: 4,
}

/**
 * A seção do carro vista de frente: meia largura (a), altura da carroceria (H), altura do
 * centro de massa (h) e o raio de giração em volta do eixo do comprimento (k). A altura vem da
 * do centro de massa (carro de rua ~1,4 m, GT ~1,25 m, protótipo ~1,07 m); k ≈ 0,31 da largura
 * (um carro de 1500 kg tem uns 550 kg·m² de inércia de rolagem).
 */
export function secaoDe(c: Carro) {
  const a = c.def.largura / 2, h = c.def.altura, H = 0.55 + 1.75 * h, k = 0.31 * c.def.largura
  return { a, h, H, k }
}

/** As quatro quinas da seção, em volta do centro de massa (y para cima, x para a direita). */
function quinas(c: Carro): [number, number][] {
  const { a, h, H } = secaoDe(c)
  return [[a, -h], [a, H - h], [-a, H - h], [-a, -h]]
}

export interface Capotagem {
  /** ângulo de rolagem (rad, > 0 tomba para a direita do carro) e o giro (rad/s) */
  fi: number; w: number
  /** a quina que encosta no chão (índice de `quinas`) */
  apoio: number
  /** quinas que já bateram (o dano lê) */
  batidas: number
  /** já parou: `rodas` diz se parou de pé */
  parado: boolean
  rodas: boolean
  /** a altura do centro de massa acima do chão, para o desenho */
  y: number
}

const gira = (x: number, y: number, fi: number): [number, number] => [x * Math.cos(fi) + y * Math.sin(fi), -x * Math.sin(fi) + y * Math.cos(fi)]

/**
 * O tropeço: o carro escorrega de lado a `vLado` m/s (> 0 para a direita dele) e as rodas desse
 * lado param numa quina a `hq` m do chão (a guia) ou cavam (`terra`). Devolve o giro inicial
 * (rad/s) e se ele passa da quina; o carro que não passa só levanta e cai.
 */
export function tropeco(c: Carro, vLado: number, hq: number, terra: boolean) {
  const { a, h, k } = secaoDe(c), braco = Math.max(0.05, h - hq)
  const I = k * k + a * a + braco * braco // por massa, em volta da quina
  let w = Math.abs(vLado) * braco / I
  if (terra) w *= Math.sqrt(CAPOTAR.terra)
  // energia para levar o centro de massa até em cima da quina
  const sobe = Math.hypot(a, braco) - braco
  const levanta = 0.5 * I * w * w / (G * sobe)
  return { w: Math.sign(vLado) * w, passa: levanta > 1, levanta }
}

/** A velocidade de lado (m/s) a partir da qual o carro capota num tropeço (os testes leem). */
export function vDeCapotar(c: Carro, hq: number, terra: boolean) {
  const { a, h, k } = secaoDe(c), braco = Math.max(0.05, h - hq)
  const I = k * k + a * a + braco * braco, sobe = Math.hypot(a, braco) - braco
  return Math.sqrt(2 * G * sobe / I) * I / braco / (terra ? Math.sqrt(CAPOTAR.terra) : 1)
}

/** Começa a capotagem com o giro do tropeço (`w` > 0 tomba para a direita). */
export function comecar(c: Carro, w: number): Capotagem {
  return { fi: 0, w, apoio: w > 0 ? 0 : 3, batidas: 0, parado: false, rodas: false, y: secaoDe(c).h }
}

/**
 * Um passo da capotagem: o giro em volta da quina de apoio com o peso puxando, a quina nova que
 * bate (choque plástico: w' = w·(k² + r1·r2)/(k² + r2²)) e o arrasto no chão freando o carro.
 */
export function passoCapotar(c: Carro, k: Capotagem, dt: number) {
  const q = quinas(c), { k: raio } = secaoDe(c), k2 = raio * raio
  if (!k.parado) {
    // o centro de massa visto da quina de apoio
    const [px, py] = gira(q[k.apoio][0], q[k.apoio][1], k.fi)
    const rx = -px, ry = -py
    // o peso puxa em volta da quina: α = −g·rx/(k² + r²)  (rx > 0: o centro está à direita da quina)
    const alfa = G * rx / (k2 + rx * rx + ry * ry)
    k.w += alfa * dt
    k.fi += k.w * dt
    // a altura do centro: a quina de apoio fica no chão
    const [ax, ay] = gira(q[k.apoio][0], q[k.apoio][1], k.fi)
    k.y = -ay
    // a quina mais baixa que não é o apoio passou do chão: choque
    let nova = -1, menor = 0
    for (let j = 0; j < 4; j++) {
      if (j === k.apoio) continue
      const [, jy] = gira(q[j][0], q[j][1], k.fi)
      if (jy - ay < menor - 1e-6) { menor = jy - ay; nova = j }
    }
    if (nova >= 0) {
      const [nx, ny] = gira(q[nova][0], q[nova][1], k.fi)
      const r1x = -ax, r1y = -ay, r2x = -nx, r2y = -ny
      k.w *= (k2 + r1x * r2x + r1y * r2y) / (k2 + r2x * r2x + r2y * r2y)
      k.apoio = nova; k.batidas++
      k.y = -ny
    }
    // parada: apoiado numa face (duas quinas no chão) e quase sem giro
    const [bx, by] = gira(q[(k.apoio + 1) % 4][0], q[(k.apoio + 1) % 4][1], k.fi)
    const [cx, cy] = gira(q[(k.apoio + 3) % 4][0], q[(k.apoio + 3) % 4][1], k.fi)
    void bx; void cx
    const naFace = Math.min(Math.abs(by - ay), Math.abs(cy - ay)) < 0.02
    if (naFace && Math.abs(k.w) < CAPOTAR.parar) {
      // assenta na face mais perto (o ângulo vai ao múltiplo de 90° mais perto)
      const quarto = Math.round(k.fi / (Math.PI / 2))
      k.fi = quarto * Math.PI / 2; k.w = 0; k.parado = true
      k.rodas = ((quarto % 4) + 4) % 4 === 0
      const [, fy] = gira(q[k.apoio][0], q[k.apoio][1], k.fi)
      k.y = -Math.min(fy, ...q.map(([x, y]) => gira(x, y, k.fi)[1]))
    }
  }
  // o carro arrasta no chão: a velocidade cai no arrasto, o giro de rumo também
  const v = Math.hypot(c.vx, c.vy), cai = CAPOTAR.arrasto * G * dt
  const f = v > cai ? (v - cai) / v : 0
  c.vx *= f; c.vy *= f; c.r *= f
  const cp = Math.cos(c.psi), sp = Math.sin(c.psi)
  c.x += (c.vx * cp - c.vy * sp) * dt
  c.y += (c.vx * sp + c.vy * cp) * dt
  c.psi += c.r * dt
  c.ax = 0; c.ay = 0; c.delta = 0
  c.usoF = 0; c.usoR = 0; c.travouF = false; c.patinouR = false
}

/** A salsicha mais perto de `lado` (m do eixo, sinal da física) na amostra `i`, como o desenho. */
export function naSalsicha(p: Pista, i: number, lado: number, meiaCarro: number): boolean {
  const D = DETALHES.salsicha
  for (const t of trechosDaSalsicha(p)) {
    const dentro = (((i - t.ini) % p.n) + p.n) % p.n < t.fim - t.ini
    if (!dentro || Math.sign(lado) !== t.lado) continue
    const centro = p.meia + 1.1 + D.afasta + D.larg / 2, l = Math.abs(lado)
    if (l + meiaCarro > centro - D.larg / 2 && l - meiaCarro < centro + D.larg / 2) return true
  }
  return false
}
