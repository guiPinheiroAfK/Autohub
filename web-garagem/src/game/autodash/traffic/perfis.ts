// AutoDash — traffic/perfis.ts. Quem está ao volante (Fase 11).
//
// Um perfil é uma variação do civil: muda o cruzeiro, o desenho e, em dois
// casos, para de vez em quando (táxi pega passageiro, ônibus para no ponto). A
// parada só baixa o cruzeiro e liga o pisca-alerta: quem freia, desvia e acende
// a luz de freio é o motorista civil de sempre (traffic/driver.ts), com inércia.
// Nenhum sorteio sai do Math.random nem do rngEv: o perfil vem de um hash de onde
// o carro nasceu, para não mudar a sequência que os cenários calibrados usam.
import { type Traffic, type TrafficKind, type WorldView } from "./types"
import { hash01 } from "../world/cenario"

export type Perfil = "taxi" | "onibus" | "kei" | "van" | "crew"

// chance de cada perfil por região, entre os carros de passeio (o resto é comum)
const CARROS: Record<string, [Perfil, number][]> = {
  cidade: [["taxi", 0.16], ["kei", 0.1], ["van", 0.08], ["crew", 0.07]],
  costa: [["van", 0.16], ["kei", 0.08], ["crew", 0.05], ["taxi", 0.03]],
  serra: [["van", 0.12], ["crew", 0.04], ["kei", 0.04]],
  rodovia: [["van", 0.12], ["crew", 0.05], ["taxi", 0.02]],
}

export const PARADAS = {
  // [mínimo, máximo] s entre paradas, quanto dura e a que velocidade (km/h) cai
  taxi: { cada: [10, 24] as const, dura: 2.4, ate: 34 },
  onibus: { cada: [14, 30] as const, dura: 3.2, ate: 22 },
  // ninguém para na sua cara: na sua faixa, só bem longe à frente ou já atrás
  longe: 7000,
  atras: -1500,
  outraFaixa: 3000,
  beira: 0.5, // só para quem está numa faixa de fora
  vizinho: 3500, // ninguém a menos disto antes de encostar
}

export function sortearPerfil(kind: TrafficKind, biomaId: string, u: number): Perfil | undefined {
  if (kind === "bus") return u < 0.6 ? "onibus" : undefined
  if (kind !== "car") return undefined
  let r = u
  for (const [perfil, chance] of CARROS[biomaId] ?? CARROS.cidade) if ((r -= chance) < 0) return perfil
  return undefined
}

/** Velocidade de cruzeiro (km/h) deste perfil, a partir da sorteada para o tipo. */
export function cruzeiroDoPerfil(perfil: Perfil | undefined, base: number, u: number): number {
  // diferenças contidas: cruzeiros muito espalhados viram parede no trânsito pesado
  if (perfil === "kei") return base * 0.93
  if (perfil === "van") return base * 0.97
  if (perfil === "crew") return Math.max(base, 112 + u * 14)
  return base
}

export const corDoPerfil = (perfil: Perfil | undefined, base: string) => (perfil === "taxi" ? "#facc15" : perfil === "crew" ? "#18181b" : base)

function podeParar(t: Traffic, world: WorldView): boolean {
  if (Math.abs(t.offset) < PARADAS.beira || t.offset !== t.targetOffset) return false
  const d = world.wrapDz(t.z, world.playerZ)
  if (d < PARADAS.atras || d > PARADAS.longe) return true
  return d > PARADAS.outraFaixa && Math.abs(world.playerX - t.offset) > 0.4
}

/** Parar aqui não aperta ninguém: nada de mão dupla, racha por perto ou outro carro ao lado. */
function caminhoFolgado(t: Traffic, world: WorldView): boolean {
  if (world.maoDupla?.(t.z)) return false
  return !world.traffic.some((o) => o !== t && (o.role === "racha" || Math.abs(world.wrapDz(o.z, t.z)) < PARADAS.vizinho))
}

/** Um quadro do perfil: começa e termina as paradas. */
export function passoPerfil(t: Traffic, world: WorldView, dt: number) {
  if (t.perfil !== "taxi" && t.perfil !== "onibus") return
  if (world.demo || t.role !== "civilian" || t.parked || t.batido || t.batida || t.posto || t.saindoPosto || t.viaduto) return
  const p = PARADAS[t.perfil]
  if (t.paraT !== undefined && t.paraT > 0) {
    t.paraT -= dt
    if (t.paraT <= 0) { t.speed = t.cruzeiro ?? t.speed; t.alerta = false; t.proximaT = undefined }
    return
  }
  const espera = () => p.cada[0] + hash01(Math.floor(t.z), 91) * (p.cada[1] - p.cada[0])
  t.proximaT = (t.proximaT ?? espera()) - dt
  if (t.proximaT > 0 || !podeParar(t, world) || !caminhoFolgado(t, world)) return
  t.cruzeiro = t.speed
  t.speed = p.ate
  t.alerta = true
  t.paraT = p.dura
}
