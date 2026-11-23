// AutoDash — traffic/fisica.ts. Física e "cabeça" do motorista civil.
//
// Playtest 23/11: "do nada os NPCs freiam, diminuem demais a velocidade; só param
// com tudo, muito irreal". A causa: o civil não tinha inércia. A velocidade de
// cruzeiro caía NO MESMO QUADRO (antiOverlap derrubava para `da frente − 70`, a
// "freada de susto" cortava 45%, a trava de pista cheia 40%). Aqui moram as peças
// que dão corpo a ele:
//   - dinâmica: aceleração e freio com limite por tipo (caminhão demora a parar);
//   - cabeça: tempo de reação, distância que gosta de manter, distração;
//   - batida: quando o freio não basta, os corpos se encontram de verdade —
//     o de trás perde a velocidade, os dois escorregam e ficam na pista como
//     obstáculo (pisca-alerta e fumaça) até você passar.
// Tudo puro (sem engine): o driver e o spawner só chamam estas funções.
import { KMH2UPS } from "../data"
import { KINDS, type Traffic, type TrafficKind } from "./types"

export interface Perfil {
  acel: number          // km/h por s ao retomar o cruzeiro
  freioConforto: number // km/h por s: o freio de quem segue o carro da frente com calma
  freioMax: number      // km/h por s: pisou fundo (limite físico)
  massa: number         // relativa ao carro de passeio (conta na batida)
}

export const PERFIL: Record<TrafficKind, Perfil> = {
  car:       { acel: 16, freioConforto: 45, freioMax: 90, massa: 1 },
  moto:      { acel: 24, freioConforto: 50, freioMax: 80, massa: 0.3 },
  truck:     { acel: 7,  freioConforto: 28, freioMax: 55, massa: 4 },
  bus:       { acel: 8,  freioConforto: 30, freioMax: 60, massa: 3.5 },
  police:    { acel: 55, freioConforto: 90, freioMax: 170, massa: 1.1 },
  roadblock: { acel: 0,  freioConforto: 0,  freioMax: 0,  massa: 1.1 },
}

export const FISICA = {
  olha: 30000,         // u: até onde o civil enxerga o carro da frente (~2 s a 100 km/h)
  colado: 90,          // u: folga mínima além dos corpos
  headway: [0.1, 0.26] as const, // s: o quanto cada motorista gosta de abrir (cola ou abre)
  reacao: { car: [0.28, 0.75], moto: [0.2, 0.45], truck: [0.45, 0.95], bus: [0.45, 0.9] } as Partial<Record<TrafficKind, readonly [number, number]>>,
  distraiPorS: 0.012,  // chance por s de olhar o celular (cresce com o trânsito bravo)
  distraidoS: [1, 1.9] as const,
  distraiLongeDe: 32000, // u: só se distrai fora da janela que o jogador consegue ler (a 200 km/h ≈ 1,2 s)
  desvioTaxa: 1.1,     // faixa/s do desvio de emergência (o normal é 0,45)
  desvioS: 1,          // s de desvio
  // batida
  tapaKmh: 7,          // diferença de velocidade abaixo da qual é só um toque (sem estrago)
  estragoKmh: 10,      // "severidade" a partir da qual o veículo fica batido
  atrito: 55,          // km/h por s: o batido escorrega até parar
  maxBatidos: 4,       // batidos ao mesmo tempo na pista (acima disso, vira só toque)
}

const lerp = (r: readonly [number, number], u: number) => r[0] + (r[1] - r[0]) * u
const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v)

/** Sorteia o jeito deste motorista na primeira vez que ele dirige. */
export function motorista(t: Traffic): void {
  if (t.reacao === undefined) t.reacao = lerp(FISICA.reacao[t.kind] ?? FISICA.reacao.car!, Math.random())
  if (t.headway === undefined) t.headway = lerp(FISICA.headway, Math.random())
}

/** Um passo da velocidade até `alvo`, sem passar do que o carro consegue acelerar/frear. */
export function passoVelocidade(v: number, alvo: number, dt: number, p: Perfil): number {
  if (alvo >= v) return Math.min(alvo, v + p.acel * dt)
  return Math.max(alvo, v - p.freioMax * dt)
}

/**
 * Maior velocidade com a qual ainda dá para igualar `vFrente` freando a `freio`
 * (km/h por s) em `folga` u: v² = vf² + 2·a·s (s/KMH2UPS converte u em km/h·s).
 */
export function velSegura(vFrente: number, folga: number, freio: number): number {
  return Math.sqrt(Math.max(0, vFrente) ** 2 + 2 * freio * Math.max(0, folga) / KMH2UPS)
}

/** Freio (km/h por s) que falta para igualar `vFrente` em `folga` u. 0 se não está fechando. */
export function freioNecessario(v: number, vFrente: number, folga: number): number {
  const fecha = v - vFrente
  if (fecha <= 0) return 0
  return fecha * fecha / (2 * Math.max(1, folga) / KMH2UPS)
}

/**
 * A velocidade do carro da frente COMO O MOTORISTA PERCEBE: atrasada pelo tempo
 * de reação (média exponencial). Quando o da frente pisa no freio, quem vem atrás
 * só percebe um instante depois — é daí que vem a freada tardia e, às vezes, a batida.
 */
export function enxergar(self: Traffic, lead: Traffic | null, dt: number): number | null {
  if (!lead) { self.vistoDe = undefined; return null }
  const real = lead.vReal ?? lead.speed
  if (self.vistoDe !== lead || self.vistoV === undefined) { self.vistoDe = lead; self.vistoV = real; return real }
  const k = 1 - Math.exp(-dt / Math.max(0.05, self.reacao ?? 0.4))
  self.vistoV += (real - self.vistoV) * k
  return self.vistoV
}

/**
 * Dá para nascer em `lane`, em `z`, já com `speed`? Nascer logo atrás de um mais lento
 * (ou logo à frente de um mais rápido) é nascer numa batida certa: quem chega não tem
 * distância para frear. Vale o freio de conforto de quem fica atrás.
 */
export function nasceSemRisco(
  traffic: readonly Traffic[], z: number, lane: number, kind: TrafficKind, speed: number,
  wrapDz: (a: number, b: number) => number,
): boolean {
  for (const o of traffic) {
    if (o.dead || o.role === "oncoming") continue
    if (Math.abs(o.offset - lane) >= 0.3 && Math.abs(o.targetOffset - lane) >= 0.3) continue
    const dz = wrapDz(o.z, z) // >0: o à frente do novo
    const sep = (KINDS[kind].len + KINDS[o.kind].len) / 2 + FISICA.colado
    const vO = o.parked ? 0 : (o.vReal ?? o.speed)
    if (dz >= 0) {
      if (freioNecessario(speed, vO, dz - sep) > PERFIL[kind].freioConforto) return false
    } else if (freioNecessario(vO, speed, -dz - sep) > PERFIL[o.kind].freioConforto) return false
  }
  return true
}

// --- batida ---------------------------------------------------------------

export interface CtxBatida {
  wrapDz(a: number, b: number): number
  trackLen: number
  maxBatidos: number
  /** Chamado a cada batida de verdade (som, aviso). `batidos` = quem ficou batido agora. */
  aoBater?(info: { tras: Traffic; frente: Traffic; dv: number; batidos: Traffic[] }): void
}

/** Põe o veículo no estado "batido": escorrega até parar, depois fica na pista. */
export function iniciarBatida(t: Traffic, lado: number): void {
  t.batido = true
  t.batida = {
    t: 0, lado,
    alvoOffset: clamp(t.offset + lado * (0.16 + Math.random() * 0.26), -0.92, 0.92),
    alvoAng: lado * (0.3 + Math.random() * 0.45),
  }
  t.targetOffset = t.offset
  t.blinkT = 0; t.yieldT = 0; t.sustoT = 0; t.evasivaT = 0; t.distraidoT = 0
  t.alerta = true
  t.freioT = 1
}

/** Quem pode ser a "frente" de uma batida: civil em movimento, ou qualquer coisa parada na pista. */
function podeSerAlvo(b: Traffic): boolean {
  if (b.dead || b.role === "oncoming" || b.posto || b.viaduto) return false
  if (b.parked) return true
  return b.role === "civilian"
}

/**
 * Corpos que se encontram. `traffic` é percorrido uma vez: para cada civil em
 * movimento, o veículo logo à frente (na mesma faixa) com o qual ele se sobrepõe.
 * Quem vem atrás e mais rápido empurra: a velocidade comum sai da conservação do
 * momento (o caminhão quase não sente um carro; o carro para na traseira do caminhão).
 */
export function resolverBatidas(traffic: Traffic[], ctx: CtxBatida): void {
  let batidos = traffic.filter(t => t.batido && !t.dead).length
  for (const a of traffic) {
    if (a.dead || a.parked || a.role !== "civilian" || a.viaduto) continue
    const ka = KINDS[a.kind]
    for (const b of traffic) {
      if (b === a || !podeSerAlvo(b)) continue
      const kb = KINDS[b.kind]
      const d = ctx.wrapDz(b.z, a.z) // >0: b à frente de a
      const sep = (ka.len + kb.len) / 2
      if (d <= 0 || d >= sep) continue
      if (Math.abs(a.offset - b.offset) >= (ka.w + kb.w) / 2 * 0.9) continue
      const vA = a.vReal ?? a.speed
      const vB = b.parked ? 0 : (b.vReal ?? b.speed)
      const dv = vA - vB
      if (dv <= 0) continue // quem está atrás não é mais rápido: só convive (troca de faixa raspando)
      // separa os corpos (ninguém atravessa ninguém)
      a.z = (((b.z - sep) % ctx.trackLen) + ctx.trackLen) % ctx.trackLen
      const mA = PERFIL[a.kind].massa, mB = PERFIL[b.kind].massa
      const fixo = !!b.parked
      const vf = fixo ? 0 : (mA * vA + mB * vB) / (mA + mB)
      a.vReal = vf
      if (!fixo) b.vReal = vf
      if (dv < FISICA.tapaKmh) { a.freioT = Math.max(a.freioT ?? 0, 0.4); continue } // um toque
      // batida de verdade: a severidade de cada um é a parte da diferença de velocidade que ele absorve
      const sevA = fixo ? dv : dv * mB / (mA + mB)
      const sevB = fixo ? 0 : dv * mA / (mA + mB)
      const lado = Math.random() < 0.5 ? -1 : 1
      const novos: Traffic[] = []
      if (!a.batido && sevA >= FISICA.estragoKmh && batidos < ctx.maxBatidos) { iniciarBatida(a, lado); novos.push(a); batidos++ }
      if (!fixo && !b.batido && sevB >= FISICA.estragoKmh && batidos < ctx.maxBatidos) { iniciarBatida(b, -lado); novos.push(b); batidos++ }
      for (const t of [a, b]) if (t.batido && !t.parked) { t.speed = vf; t.vReal = vf }
      if (!fixo && !b.batido) b.freioT = Math.max(b.freioT ?? 0, 0.5) // o atingido que seguiu em frente pisa no freio
      if (novos.length) ctx.aoBater?.({ tras: a, frente: b, dv, batidos: novos })
    }
  }
}

/**
 * Um quadro de um veículo batido: escorrega com atrito, gira e vai para o lado.
 * Ao parar vira `parked` (obstáculo comum: os outros desviam, o jogador bate) com
 * pisca-alerta. Retorna a velocidade do quadro.
 */
export function derrapar(t: Traffic, dt: number, trackLen: number): number {
  const b = t.batida!
  b.t += dt
  const v = Math.max(0, (t.vReal ?? t.speed) - FISICA.atrito * dt)
  const passoLado = 0.55 * dt
  t.offset += clamp(b.alvoOffset - t.offset, -passoLado, passoLado)
  t.targetOffset = t.offset
  t.ang = (t.ang ?? 0) + clamp(b.alvoAng - (t.ang ?? 0), -2.4 * dt, 2.4 * dt)
  t.z = (((t.z + v * KMH2UPS * dt) % trackLen) + trackLen) % trackLen
  t.speed = v; t.vReal = v
  if (v < 0.5) { t.speed = 0; t.vReal = 0; t.parked = true; t.alerta = true; t.freioT = 0; t.batida = undefined; return 0 }
  return v
}
