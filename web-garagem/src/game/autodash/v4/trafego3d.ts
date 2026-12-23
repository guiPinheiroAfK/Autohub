// AutoDash V4 — desenho do trânsito (trafego.ts): todos os veículos de rua em poucas chamadas de
// desenho, não importa quantos sejam. Uma `InstancedMesh` por modelo (sedã, hatch, táxi, viatura,
// moto, van, picape, caminhão, ônibus: caixas e troncos numa geometria, cor por vértice vezes a
// cor do veículo) e uma para as rodas. A cada quadro as vagas são enchidas do zero: modelo sem
// ninguém na pista não gasta chamada.
import {
  BoxGeometry, type BufferGeometry, Color, CylinderGeometry, DynamicDrawUsage, Float32BufferAttribute, Group, InstancedMesh, Matrix4, MeshBasicMaterial, MeshLambertMaterial, Quaternion, Vector3,
} from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { DEFS, type TipoVeiculo } from "./trafego"

/** As cores dos carros de rua (as do trânsito do 2D, traffic/types.ts:40). */
export const CORES_TRANSITO = [0x64748b, 0x0ea5e9, 0x84cc16, 0xec4899, 0xeab308, 0xe2e8f0, 0x7c3aed, 0xb45309]
/** As cabines dos caminhões e as faixas dos ônibus. */
const CORES_PESADO = [0xd11a2a, 0x1d4ed8, 0xf8fafc, 0x15803d, 0xf59e0b, 0x334155, 0x0e7490, 0x9a3412]
/** Vans de entrega: quase sempre brancas. */
const CORES_VAN = [0xf8fafc, 0xe5e7eb, 0xf8fafc, 0xfacc15, 0xf1f5f9, 0x93c5fd, 0xf8fafc, 0xd6d3d1]

/** Raio (m) da roda de cada tipo. */
export const RAIO_RODA: Record<TipoVeiculo, number> = { carro: 0.32, moto: 0.31, van: 0.36, picape: 0.39, caminhao: 0.5, onibus: 0.5 }
/** Altura (m) das lanternas e faróis de cada tipo. */
export const ALTURA_LUZ: Record<TipoVeiculo, number> = { carro: 0.7, moto: 0.86, van: 0.85, picape: 0.9, caminhao: 0.95, onibus: 1.15 }

/** O desenho de cada tipo; o carro comum vem em quatro. */
export type Modelo = "seda" | "hatch" | "taxi" | "viatura" | "moto" | "van" | "picape" | "caminhao" | "onibus"
const MODELOS: readonly Modelo[] = ["seda", "hatch", "taxi", "viatura", "moto", "van", "picape", "caminhao", "onibus"]
const TIPO_DO: Record<Modelo, TipoVeiculo> = { seda: "carro", hatch: "carro", taxi: "carro", viatura: "carro", moto: "moto", van: "van", picape: "picape", caminhao: "caminhao", onibus: "onibus" }
/** Pelo índice `cor` (0..63): a dezena em base 8 escolhe o modelo do carro comum. */
export function modeloDe(tipo: TipoVeiculo, cor: number): Modelo {
  if (tipo !== "carro") return tipo
  const m = Math.floor(cor / 8) % 8
  return m < 4 ? "seda" : m < 7 ? "hatch" : "taxi"
}
function corDe(m: Modelo, cor: number): number {
  const k = cor % 8
  return m === "taxi" || m === "viatura" ? 0xffffff : m === "van" ? CORES_VAN[k] : m === "caminhao" || m === "onibus" ? CORES_PESADO[k] : CORES_TRANSITO[k]
}

function pintar(g0: BufferGeometry, c: number): BufferGeometry {
  const g = g0.index ? g0.toNonIndexed() : g0
  const cor = new Color(c), n = g.getAttribute("position").count, a = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) { a[i * 3] = cor.r; a[i * 3 + 1] = cor.g; a[i * 3 + 2] = cor.b }
  g.setAttribute("color", new Float32BufferAttribute(a, 3))
  g.deleteAttribute("uv")
  return g
}

/** Uma caixa com uma cor em todos os vértices, posta em (x, y, z) do veículo (x à frente, z à direita). */
const caixa = (c: number, l: number, h: number, w: number, x: number, y: number, z = 0): BufferGeometry => pintar(new BoxGeometry(l, h, w).translate(x, y, z), c)

/**
 * Um tronco de pirâmide (cabine, capô): `l0`×`w0` embaixo e `l1`×`w1` em cima, com o topo
 * `recuo` m para a frente (> 0) ou para trás, do chão `y0` à altura `h`.
 */
function tronco(c: number, l0: number, w0: number, l1: number, w1: number, h: number, x: number, y0: number, recuo = 0): BufferGeometry {
  const g = new BoxGeometry(1, 1, 1).toNonIndexed(), p = g.getAttribute("position")
  for (let i = 0; i < p.count; i++) {
    const cima = p.getY(i) > 0
    p.setXYZ(i, x + p.getX(i) * (cima ? l1 : l0) + (cima ? recuo : 0), y0 + (cima ? h : 0), p.getZ(i) * (cima ? w1 : w0))
  }
  g.computeVertexNormals()
  return pintar(g, c)
}

/** Lanternas e faróis nas pontas (vermelho atrás, amarelado na frente); `fora` m a mais para fora. */
function luzes(m: Modelo, fora = 0): BufferGeometry[] {
  const t = TIPO_DO[m], d = DEFS[t], L = d.comprimento + 2 * fora, W = d.largura, y = ALTURA_LUZ[t]
  if (t === "moto") return [caixa(0xff2a2a, 0.06, 0.1, 0.16, -L / 2 - 0.01, y - 0.04), caixa(0xfff6d0, 0.06, 0.17, 0.17, L / 2 - 0.28, y + 0.04)]
  const z = W / 2 - 0.3, alta = t === "van" || t === "picape" ? 0.34 : 0.14, larg = alta > 0.2 ? 0.2 : 0.42
  const zt = alta > 0.2 ? W / 2 - 0.14 : z
  const g = [
    caixa(0xff2a2a, 0.06, alta, larg, -L / 2 - 0.02, y, zt), caixa(0xff2a2a, 0.06, alta, larg, -L / 2 - 0.02, y, -zt),
    caixa(0xfff6d0, 0.06, 0.13, 0.38, L / 2 + 0.02, y, z), caixa(0xfff6d0, 0.06, 0.13, 0.38, L / 2 + 0.02, y, -z),
  ]
  if (m === "taxi") g.push(caixa(0xfff3c0, 0.16 + fora, 0.16 + fora, 0.6 + fora, -0.15, 1.5))
  return g
}

const VIDRO = 0x232a35, PRETO = 0x17191d, GRAFITE = 0x30353d

/** Para-choques, saia, grade, placas e espelhos: o que todo carro pequeno tem. */
function miudezas(L: number, W: number, yEspelho: number, xEspelho: number): BufferGeometry[] {
  return [
    caixa(PRETO, L * 0.97, 0.16, W * 0.94, 0, 0.28),
    caixa(GRAFITE, 0.16, 0.22, W * 0.98, L / 2 - 0.02, 0.42), caixa(GRAFITE, 0.16, 0.22, W * 0.98, -L / 2 + 0.02, 0.42),
    caixa(PRETO, 0.06, 0.13, W * 0.4, L / 2 + 0.01, 0.69), // grade
    caixa(0xf8fafc, 0.04, 0.12, 0.42, -L / 2 - 0.08, 0.56), caixa(0xf8fafc, 0.04, 0.12, 0.42, L / 2 + 0.07, 0.44), // placas
    caixa(PRETO, 0.14, 0.13, 0.2, xEspelho, yEspelho, W / 2 + 0.06), caixa(PRETO, 0.14, 0.13, 0.2, xEspelho, yEspelho, -W / 2 - 0.06),
  ]
}

/** A cor da cabeça e dos ombros do motorista vistos pelo vidro. */
const SOMBRA = 0x08090b

/** Uma placa fina e escura colada por fora numa face: `eixo` "z" numa janela de lado (inclinada em x), "x" num para-brisa ou vidro de trás (inclinada em z). */
function placa(l: number, h: number, x: number, y: number, z: number, eixo: "x" | "z", ang = 0): BufferGeometry {
  const g = eixo === "z" ? new BoxGeometry(l, h, 0.02).rotateX(ang) : new BoxGeometry(0.02, h, l).rotateZ(ang)
  return pintar(g.translate(x, y, z), SOMBRA)
}

/**
 * O motorista (dono, 21/12: "não parecer ter algum motorista é meio estranho"). O vidro é opaco,
 * então ele é a sombra da cabeça e dos ombros colada nas faces da cabine em tronco (como `tronco`):
 * na janela da esquerda (volante à esquerda, z < 0), no para-brisa e no vidro de trás.
 */
function motorista(x: number, l0: number, w0: number, l1: number, w1: number, h: number, y0: number, rec: number): BufferGeometry[] {
  const xd = x + l0 * 0.06, zd = -w0 * 0.22, partes: BufferGeometry[] = []
  const xF0 = x + l0 / 2, xF1 = x + rec + l1 / 2, xT0 = x - l0 / 2, xT1 = x + rec - l1 / 2
  for (const [y, lLado, lFrente, alt] of [[y0 + h * 0.66, 0.2, 0.2, 0.24], [y0 + h * 0.3, 0.42, 0.46, 0.18]] as const) {
    const t = (y - y0) / h
    partes.push(
      placa(lLado, alt, xd, y, -(w0 / 2 + (w1 - w0) / 2 * t) - 0.012, "z", Math.atan((w0 - w1) / 2 / h)),
      placa(lFrente, alt, xF0 + (xF1 - xF0) * t + 0.012, y, zd, "x", Math.atan((xF0 - xF1) / h)),
      placa(lFrente, alt, xT0 + (xT1 - xT0) * t - 0.012, y, zd, "x", -Math.atan((xT1 - xT0) / h)),
    )
  }
  // os braços (dono, 23/12: "leve falta dos braços"): na janela, do ombro para a frente até o
  // volante; no para-brisa, os dois descendo até o aro
  const yO = y0 + h * 0.3, t = 0.3
  partes.push(...bracos(xd, yO, -(w0 / 2 + (w1 - w0) / 2 * t) - 0.012, Math.atan((w0 - w1) / 2 / h), xF0 + (xF1 - xF0) * t + 0.012, zd, Math.atan((xF0 - xF1) / h)))
  return partes
}

/**
 * Os braços do motorista: na janela da esquerda (o plano em `zJanela`, inclinado `incJanela`), do
 * ombro para a frente e um pouco para baixo; e, com `xVidro`, no para-brisa (inclinado `incVidro`),
 * os dois braços descendo até o aro do volante. Sombras como a cabeça: placas da mesma malha.
 */
function bracos(xd: number, yO: number, zJanela: number, incJanela: number, xVidro?: number, zMeio = 0, incVidro = 0): BufferGeometry[] {
  const p = [pintar(new BoxGeometry(0.28, 0.07, 0.02).rotateZ(-0.32).rotateX(incJanela).translate(xd + 0.33, yO - 0.05, zJanela), SOMBRA)]
  if (xVidro !== undefined) {
    for (const s of [-1, 1]) p.push(pintar(new BoxGeometry(0.02, 0.22, 0.07).rotateX(s * 0.38).rotateZ(incVidro).translate(xVidro, yO - 0.11, zMeio + s * 0.15), SOMBRA))
    p.push(pintar(new BoxGeometry(0.02, 0.05, 0.34).rotateZ(incVidro).translate(xVidro, yO - 0.23, zMeio), SOMBRA))
  }
  return p
}

/** O motorista atrás de vidros retos (van, caminhão): na janela da esquerda em `zJanela` e, com `xVidro`, no para-brisa. */
function motoristaReto(xd: number, yCabeca: number, zJanela: number, xVidro?: number): BufferGeometry[] {
  const p = [placa(0.2, 0.24, xd, yCabeca, zJanela - 0.012, "z"), placa(0.42, 0.18, xd, yCabeca - 0.3, zJanela - 0.012, "z")]
  if (xVidro !== undefined) p.push(placa(0.2, 0.24, xVidro + 0.012, yCabeca, zJanela * 0.45, "x"), placa(0.46, 0.18, xVidro + 0.012, yCabeca - 0.3, zJanela * 0.45, "x"))
  p.push(...bracos(xd, yCabeca - 0.3, zJanela - 0.012, 0, xVidro === undefined ? undefined : xVidro + 0.012, zJanela * 0.45))
  return p
}

/** Sedã ou hatch: corpo, capô caído, cabine de vidro em tronco, teto e colunas na cor. */
function carro(m: "seda" | "hatch" | "taxi" | "viatura"): BufferGeometry {
  const { comprimento: L, largura: W } = DEFS.carro, hatch = m === "hatch"
  // a cabine: no hatch vai até a traseira; no sedã sobra o porta-malas
  const l0 = hatch ? L * 0.62 : L * 0.56, l1 = hatch ? L * 0.42 : L * 0.3, x = hatch ? -L * 0.16 : -L * 0.07, rec = hatch ? -0.06 : -0.04
  const p = [
    tronco(0xffffff, L, W, L * 0.985, W * 0.94, 0.36, 0, 0.36),
    tronco(0xffffff, L * 0.97, W * 0.94, L * 0.9, W * 0.88, 0.12, 0, 0.72),
    tronco(VIDRO, l0, W * 0.86, l1, W * 0.7, 0.48, x, 0.83, rec),
    caixa(0xffffff, l1 * 1.04, 0.05, W * 0.71, x + rec, 1.33),
    tronco(0xffffff, 0.12, W * 0.872, 0.1, W * 0.712, 0.48, x - 0.02, 0.83, rec), // coluna do meio
    ...miudezas(L, W, 0.95, x + l0 * 0.42),
    ...luzes(m),
    ...motorista(x, l0, W * 0.86, l1, W * 0.7, 0.48, 0.83, rec),
  ]
  if (m === "taxi") p.push(caixa(0x1d4ed8, L * 0.8, 0.14, W + 0.015, 0, 0.56), caixa(PRETO, 0.2, 0.05, 0.64, -0.15, 1.39)) // faixa azul e a base da luminosa
  if (m === "viatura") p.push(
    caixa(0x111827, L * 0.42, 0.3, W + 0.015, 0.02, 0.6), caixa(0xfacc15, L * 0.42, 0.05, W + 0.025, 0.02, 0.6), // portas escuras com o friso
    caixa(PRETO, 0.26, 0.05, 1.2, x + rec, 1.38), caixa(0xef4444, 0.24, 0.12, 0.5, x + rec, 1.46, -0.32), caixa(0x2563eb, 0.24, 0.12, 0.5, x + rec, 1.46, 0.32),
  )
  return mergeGeometries(p)!
}

/** Van de entrega: caixa alta com o nariz curto e as janelas só na frente. */
function van(): BufferGeometry {
  const { comprimento: L, largura: W } = DEFS.van, nariz = 1.05
  return mergeGeometries([
    tronco(0xffffff, L - nariz, W, L - nariz - 0.12, W * 0.93, 1.75, -nariz / 2, 0.42),
    tronco(0xffffff, nariz, W, nariz * 0.9, W * 0.95, 0.66, L / 2 - nariz / 2, 0.42, -0.05),
    tronco(VIDRO, nariz * 0.95, W * 0.9, 0.12, W * 0.84, 0.86, L / 2 - nariz / 2 - 0.05, 1.07, -nariz / 2 + 0.06), // para-brisa
    caixa(VIDRO, 0.85, 0.55, W * 0.985, L / 2 - nariz - 0.5, 1.48), // janelas da frente
    caixa(0x94a3b8, 0.04, 1.35, 0.04, -L / 2 - 0.01, 1.3), // emenda das portas de trás
    ...miudezas(L, W, 1.15, L / 2 - nariz + 0.1),
    ...luzes("van"),
    ...motoristaReto(L / 2 - nariz - 0.45, 1.5, -W * 0.985 / 2),
  ])!
}

/** Picape cabine dupla com a caçamba aberta. */
function picape(): BufferGeometry {
  const { comprimento: L, largura: W } = DEFS.picape, y0 = 0.5
  return mergeGeometries([
    tronco(0xffffff, L, W, L * 0.985, W * 0.95, 0.52, 0, y0),
    tronco(VIDRO, L * 0.44, W * 0.88, L * 0.28, W * 0.74, 0.52, L * 0.03, y0 + 0.52, -0.08),
    caixa(0xffffff, L * 0.29, 0.06, W * 0.75, L * 0.03 - 0.08, y0 + 1.07),
    caixa(0x1f2937, L * 0.3, 0.04, W * 0.8, -L * 0.33, y0 + 0.53), // o fundo escuro da caçamba
    caixa(0xffffff, L * 0.32, 0.14, 0.09, -L * 0.33, y0 + 0.58, W * 0.43), caixa(0xffffff, L * 0.32, 0.14, 0.09, -L * 0.33, y0 + 0.58, -W * 0.43), caixa(0xffffff, 0.09, 0.14, W * 0.86, -L * 0.485, y0 + 0.58),
    caixa(PRETO, 0.08, 0.5, W * 0.7, -L * 0.15, y0 + 0.75), // santantônio
    ...miudezas(L, W, 1.15, L * 0.18),
    ...luzes("picape"),
    ...motorista(L * 0.03, L * 0.44, W * 0.88, L * 0.28, W * 0.74, 0.52, y0 + 0.52, -0.08),
  ])!
}

/** A moto com o piloto: quadro, tanque na cor, capacete na cor. */
function moto(): BufferGeometry {
  const L = DEFS.moto.comprimento
  return mergeGeometries([
    caixa(GRAFITE, 0.75, 0.34, 0.26, 0, 0.5),                       // motor
    tronco(0xffffff, 0.6, 0.3, 0.36, 0.2, 0.2, 0.18, 0.72, 0.04),   // tanque
    caixa(PRETO, 0.72, 0.09, 0.26, -0.42, 0.8),                     // banco
    caixa(0xffffff, 0.34, 0.12, 0.2, -0.82, 0.84),                  // rabeta
    caixa(PRETO, 0.08, 0.07, 0.68, 0.5, 1.02),                      // guidão
    caixa(GRAFITE, 0.09, 0.62, 0.2, 0.62, 0.68),                    // garfo
    caixa(0x374151, 0.3, 0.16, 0.42, -0.08, 0.86),                  // pernas
    tronco(0x1f2937, 0.3, 0.42, 0.26, 0.46, 0.56, -0.28, 0.86, 0.16), // tronco do piloto
    caixa(0x1f2937, 0.5, 0.11, 0.6, 0.16, 1.2),                     // braços
    caixa(0xffffff, 0.28, 0.27, 0.25, 0, 1.57), caixa(VIDRO, 0.05, 0.11, 0.2, 0.14, 1.58), // capacete e viseira
    caixa(PRETO, 0.42, 0.36, 0.42, -L / 2 + 0.18, 1.06),            // baú de entrega
    ...luzes("moto"),
  ])!
}

/** O caminhão: cabine na cor dele e baú branco comprido, para-choque, tanque e chassi escuros. */
function caminhao(): BufferGeometry {
  const { comprimento: L, largura: W } = DEFS.caminhao, cab = 2.3, y0 = 0.85
  return mergeGeometries([
    caixa(0x1f2937, L, 0.35, W * 0.8, 0, 0.6),                                       // chassi
    tronco(0xffffff, cab, W, cab * 0.86, W * 0.95, 2.1, L / 2 - cab / 2, y0, -0.12), // cabine (cor)
    tronco(0xffffff, 1.3, W * 0.8, 0.5, W * 0.7, 0.75, L / 2 - cab / 2 - 0.4, y0 + 2.1, -0.3), // defletor
    caixa(VIDRO, 0.1, 0.85, W * 0.86, L / 2 - 0.12, y0 + 1.45),                      // para-brisa
    caixa(VIDRO, 0.8, 0.7, W * 0.985, L / 2 - 1, y0 + 1.45),                         // janelas
    caixa(GRAFITE, 0.2, 0.45, W, L / 2 + 0.02, 0.62), caixa(PRETO, 0.06, 0.5, W * 0.6, L / 2 + 0.01, 1.25), // para-choque e grade
    caixa(PRETO, 0.12, 0.45, 0.2, L / 2 - 0.5, y0 + 1.6, W / 2 + 0.16), caixa(PRETO, 0.12, 0.45, 0.2, L / 2 - 0.5, y0 + 1.6, -W / 2 - 0.16),
    caixa(0xe5e7eb, L - cab - 0.4, 2.7, W, -cab / 2 - 0.2, y0 + 1.35),               // baú
    caixa(0x9ca3af, L - cab - 0.5, 0.25, W + 0.02, -cab / 2 - 0.2, y0 + 0.2),        // faixa do baú
    caixa(0xef4444, 0.03, 0.14, W * 0.94, -L / 2 - 0.01, y0 + 0.2),                  // faixa refletiva
    caixa(0xb6bcc5, 1.4, 0.5, 0.5, 0.6, 0.65, W / 2 - 0.3),                          // tanque
    ...luzes("caminhao"),
    ...motoristaReto(L / 2 - 1, y0 + 1.55, -W * 0.985 / 2, L / 2 - 0.07),
  ])!
}

/** O ônibus: caixa comprida, faixa de janelas escuras, saia e faixa na cor da empresa, porta e para-brisa. */
function onibus(): BufferGeometry {
  const { comprimento: L, largura: W } = DEFS.onibus, y0 = 0.8
  return mergeGeometries([
    tronco(0xf1f5f9, L, W, L * 0.99, W * 0.96, 2.9, 0, y0),
    caixa(0xffffff, L + 0.02, 0.5, W + 0.02, 0, y0 + 0.3),                           // saia (cor da empresa)
    caixa(0x1f2937, L * 0.86, 0.9, W + 0.02, -L * 0.04, y0 + 2.05),                  // janelas
    ...[-0.36, -0.2, -0.04, 0.12, 0.28].map((f) => caixa(0xf1f5f9, 0.09, 0.9, W + 0.04, L * f, y0 + 2.05)),
    caixa(VIDRO, 0.08, 1.4, W * 0.9, L / 2 + 0.01, y0 + 1.75),                       // para-brisa
    caixa(0xfde047, 0.06, 0.26, W * 0.6, L / 2 + 0.03, y0 + 2.65),                   // letreiro
    caixa(0x374151, 1, 2, 0.04, L / 2 - 1.2, y0 + 1.1, W / 2 + 0.01),                // porta
    caixa(0xffffff, L + 0.02, 0.18, W + 0.02, 0, y0 + 1.3),                          // faixa (cor)
    caixa(0xcbd5e1, 2.4, 0.3, W * 0.6, -1, y0 + 3),                                  // ar-condicionado
    caixa(PRETO, 0.2, 0.4, 0.16, L / 2 + 0.1, y0 + 2, W / 2 + 0.1), caixa(PRETO, 0.2, 0.4, 0.16, L / 2 + 0.1, y0 + 2, -W / 2 - 0.1),
    ...luzes("onibus"),
    placa(0.22, 0.26, L / 2 + 0.06, y0 + 1.85, -W * 0.28, "x"), placa(0.5, 0.2, L / 2 + 0.06, y0 + 1.55, -W * 0.28, "x"), // o motorista no para-brisa
  ])!
}

const GEOMETRIA: Record<Modelo, () => BufferGeometry> = {
  seda: () => carro("seda"), hatch: () => carro("hatch"), taxi: () => carro("taxi"), viatura: () => carro("viatura"), moto, van, picape, caminhao, onibus,
}

/** O trânsito na cena: uma malha instanciada por modelo e as rodas. */
export class DesenhoTransito {
  readonly grupo = new Group()
  private corpos: Record<Modelo, InstancedMesh>
  private rodas: InstancedMesh
  /** De noite, as lanternas e os faróis acesos (cor própria), por cima dos da carroceria. */
  private luzes: Record<Modelo, InstancedMesh> | null = null
  private m = new Matrix4()
  private r = new Matrix4()
  private q = new Quaternion()
  private eixo = new Vector3(0, 1, 0)
  private cor = new Color()
  private esc = new Vector3()
  private n: Record<Modelo, number>
  private nRodas = 0
  /** Onde ficam as rodas de cada tipo (x à frente, z à direita), o raio e a largura. */
  private cantos: Record<TipoVeiculo, { c: [number, number][]; raio: number; larg: number }>

  readonly vagas: number

  constructor(vagas: number, escuro = false) {
    this.vagas = vagas
    const n = Math.max(1, vagas), mat = new MeshLambertMaterial({ vertexColors: true })
    const por = <T>(f: (m: Modelo) => T) => Object.fromEntries(MODELOS.map((m) => [m, f(m)])) as Record<Modelo, T>
    this.n = por(() => 0)
    this.corpos = por((m) => new InstancedMesh(GEOMETRIA[m](), mat, n))
    const roda = mergeGeometries([
      pintar(new CylinderGeometry(1, 1, 0.26, 14).rotateX(Math.PI / 2), 0x18181b),
      pintar(new CylinderGeometry(0.62, 0.62, 0.275, 10).rotateX(Math.PI / 2), 0xaab1bb), // calota
      pintar(new BoxGeometry(1.02, 0.16, 0.285), 0x4b5563), pintar(new BoxGeometry(0.16, 1.02, 0.285), 0x4b5563), // raios: o giro aparece
    ])!
    this.rodas = new InstancedMesh(roda, mat, n * 4)
    if (escuro) {
      const acesa = new MeshBasicMaterial({ vertexColors: true })
      this.luzes = por((m) => new InstancedMesh(mergeGeometries(luzes(m, 0.02))!, acesa, n))
    }
    for (const im of [...Object.values(this.corpos), this.rodas, ...Object.values(this.luzes ?? {})]) {
      im.instanceMatrix.setUsage(DynamicDrawUsage)
      // as instâncias andam pela pista toda: a esfera de corte de uma vez só não vale
      im.frustumCulled = false
      im.visible = false
      this.grupo.add(im)
    }
    for (const m of MODELOS) this.corpos[m].setColorAt(0, this.cor.setHex(0xffffff))
    const de = (t: TipoVeiculo, dentro: number) => {
      const d = DEFS[t], z = d.largura / 2 - dentro
      const c: [number, number][] = t === "moto" ? [[d.a, 0], [-d.b, 0]] : [[d.a, z], [d.a, -z], [-d.b, z], [-d.b, -z]]
      return { c, raio: RAIO_RODA[t], larg: t === "moto" ? 0.5 : 1 }
    }
    this.cantos = { carro: de("carro", 0.1), moto: de("moto", 0), van: de("van", 0.12), picape: de("picape", 0.1), caminhao: de("caminhao", 0.2), onibus: de("onibus", 0.2) }
  }

  /** Começa um quadro: ninguém na pista. */
  comecar() {
    for (const m of MODELOS) this.n[m] = 0
    this.nRodas = 0
  }

  /**
   * Um veículo do `tipo`, na `cor` (0..63, que também escolhe o modelo; `modelo` manda nela), na
   * pose `pose` (a matriz no mundo, já assentada no chão), com as rodas girando `giro` rad e as
   * da frente esterçando `esterco` rad.
   */
  por(tipo: TipoVeiculo, cor: number, pose: Matrix4, giro: number, esterco: number, modelo: Modelo = modeloDe(tipo, cor)) {
    const k = this.n[modelo]++
    if (k >= this.vagas) return
    this.corpos[modelo].setMatrixAt(k, pose); this.luzes?.[modelo].setMatrixAt(k, pose)
    this.corpos[modelo].setColorAt(k, this.cor.setHex(corDe(modelo, cor)))
    const { c, raio, larg } = this.cantos[tipo]
    for (const [x, z] of c) {
      this.q.setFromAxisAngle(this.eixo, x > 0 ? esterco : 0)
      this.r.makeRotationFromQuaternion(this.q)
      this.m.makeRotationZ(giro).premultiply(this.r).scale(this.esc.set(raio, raio, larg)).setPosition(x, raio, z)
      this.rodas.setMatrixAt(this.nRodas++, this.m.premultiply(pose))
    }
  }

  /** Avisa o Three que as matrizes e as cores mudaram (uma vez por quadro). */
  pronto() {
    const por = (im: InstancedMesh, n: number) => {
      im.visible = n > 0; im.count = n
      if (!n) return
      im.instanceMatrix.needsUpdate = true
      if (im.instanceColor) im.instanceColor.needsUpdate = true
    }
    for (const m of MODELOS) { const n = Math.min(this.vagas, this.n[m]); por(this.corpos[m], n); if (this.luzes) por(this.luzes[m], n) }
    por(this.rodas, this.nRodas)
  }
}
