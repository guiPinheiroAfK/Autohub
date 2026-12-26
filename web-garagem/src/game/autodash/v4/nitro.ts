// AutoDash V4 — o nitro (dono, 24/12: "quero mais modificações ... nível NFS"). A garrafa da peça
// "Nitro" (preparacao.ts): com o botão próprio (controles.ts, `nitro`) e o pé no fundo, o motor
// ganha `ganho` de torque enquanto a garrafa tem gás. A garrafa de volta enche ao cruzar a linha
// (jogo.ts, `encherNitro`); a recarregável enche sozinha, mais rápido de lado e no vácuo.
// Sem Three nem som: o escape acende pela leitura `Carro.nitroAceso` (o desenho) e o som lê o
// mesmo. Desligado na sala ao vivo e no desafio (a preparação não vale lá: jogo.ts, `defDoCarro`).
import type { Carro } from "./carro"

/** A garrafa: segundos de uso, o torque a mais e como enche. */
export interface Nitro {
  /** s de uso com a garrafa cheia. */
  carga: number
  /** Fração do torque a mais com o nitro aceso (0,3 = +30%). */
  ganho: number
  /** "volta": enche na linha; "recarga": enche sozinha (`recarga` s por s; mais `drift` de lado e `vacuo` × o vácuo). */
  modo: "volta" | "recarga"
  recarga?: number; drift?: number; vacuo?: number
}

export const NITRO = {
  /** O gás mínimo para o nitro abrir (o solenoide abre com o pé no fundo, como nos de verdade). */
  gas: 0.5,
  /** m/s abaixo dos quais não abre (parado, só queimaria o pneu). */
  vMin: 3,
  /** Deriva (rad) a partir da qual a recarregável conta como de lado. */
  deriva: 0.15,
}

/**
 * Um passo da garrafa: aberta (botão, pé no fundo, engatado e sem trocar), gasta `dt` e devolve o
 * multiplicador do torque; fechada, a recarregável enche. Sem objeto novo (240 Hz).
 */
export function passoNitro(c: Carro, n: Nitro, usa: boolean, gas: number, beta: number, dt: number): number {
  const cb = c.cambio
  const carga = c.nitro ?? 0
  const abre = usa && gas > NITRO.gas && carga > 0 && c.vx > NITRO.vMin && !cb.re && cb.trocando === 0 && !cb.cortou
  c.nitroAceso = abre
  if (abre) { c.nitro = Math.max(0, carga - dt); return 1 + n.ganho }
  if (n.modo === "recarga" && carga < n.carga) {
    const mais = (n.recarga ?? 0) + (Math.abs(beta) > NITRO.deriva && c.vx > NITRO.vMin ? n.drift ?? 0 : 0) + (c.vacuo ?? 0) * (n.vacuo ?? 0)
    c.nitro = Math.min(n.carga, carga + mais * dt)
  }
  return 1
}

/** A garrafa de volta enche (cruzou a linha). A recarregável não muda. */
export function encherNitro(c: Carro) {
  const n = c.def.nitro
  if (n && n.modo === "volta") c.nitro = n.carga
}

/** 0..1 da garrafa, para o HUD (0 sem nitro). */
export const fracaoDoNitro = (c: Carro) => (c.def.nitro && c.nitro !== undefined ? c.nitro / c.def.nitro.carga : 0)
