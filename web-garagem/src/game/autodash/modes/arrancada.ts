// AutoDash — modes/arrancada.ts. Arrancada (Fase 14): reta, um rival, câmbio na mão.
//
// Como se joga: no grid, segure o acelerador (o controle de largada prende o giro
// no ponto); no VERDE aperte [E] para soltar a embreagem (antes do verde =
// queimou). Depois é trocar na luz. Quem só segura o acelerador também anda: o
// carro larga e troca sozinho, tarde — funciona, mas perde (playtest 01/12:
// "arrancada não funcionou").
// O rival usa o SEU carro e a mesma física (`sim/longitudinal.ts`): o tempo dele
// é simulado na largada, sem elástico. Roda em `mode: "race"` sem sessão de
// corrida; `eng.arrancada` diz que é este modo.
import { type AutoDashEngine, H, PLAYER_Z } from "../engine"
import { CARS, KMH2UPS, SEG_LEN, PAINTS, saveConfig } from "../data"
import { motorDe, faixa, forcaEm, rpmPorKmh, giroNaFrac, boostAlvo } from "../physics/motores"
import { relacao, fatorMarcha, nMarchas } from "../physics/cambio"
import { finalDriveOf } from "../physics/traction"
import { rpmFor } from "../physics/rpm"
import { shiftUp } from "../physics/gearbox"
import { passoLongitudinal } from "../sim/longitudinal"
import { launch } from "./solo"
import { startRace } from "./race"
import { type Rival } from "../race/types"

export const ARRANCADA = {
  distancias: [201, 402] as const, // metros
  faixaJogador: 0.25,
  faixaRival: -0.25, // à esquerda: do outro lado o conta-giros tapava o carro dele
  // o rival é desenhado este tanto à frente: lado a lado de verdade ele ficaria
  // cortado e gigante na borda da tela (só desenho; os tempos não mudam)
  avancoVisual: 900,
  perfeita: 0.05,   // janela da troca perfeita, em fração da faixa do motor
  boa: 0.15,        // até aqui antes do ponto ainda é boa
  trocaRapida: 0.6, // a troca perfeita demora só esta fração do tempo
  nitro: 45,        // uma carga, ~1,2 s
  giroLargada: 0.6, // fração da faixa em que o controle de largada prende o giro
  autoLargada: 1,   // s depois do verde sem [E]: com o pé no acelerador, larga sozinho
  autoTroca: 0.6,   // s batendo no corte até a marcha subir sozinha
  trava: 0.3,       // s entre apertos aceitos: uma rolada de scroll não pula marchas
  espera: 5,        // s depois da sua chegada sem o rival, o resultado sai assim mesmo
  limite: 40,       // s: quem não larga ou não chega perde
}

export type Troca = "ideal" | "boa" | "cedo" | "tarde"
export type Nota = "PERFEITA" | "BOA" | "CEDO" | "TARDE"

/** Nível do rival: reação no verde (s), jeito de trocar e qualidade da largada. */
export const NIVEIS: { nome: string; reacao: number; troca: Troca; largada: number; nitro?: boolean }[] = [
  { nome: "NOVATO", reacao: 0.65, troca: "cedo", largada: 32 },
  { nome: "DA RUA", reacao: 0.45, troca: "boa", largada: 52 },
  { nome: "REI DA PISTA", reacao: 0.22, troca: "ideal", largada: 52 },
  { nome: "LENDA", reacao: 0.16, troca: "ideal", largada: 52, nitro: true },
]

export interface Passada {
  km: number[]      // distância a cada quadro, contando do VERDE (a reação entra)
  tempo: number     // s do verde até a linha
  vFinal: number    // km/h na linha
}

export interface Arrancada {
  metros: number
  nivel: number
  rival: Rival
  passada: Passada
  largou: boolean
  queimou: boolean
  t: number              // s desde o verde
  reacao: number | null  // s do verde até soltar a embreagem
  t100: number | null
  tempo: number | null   // seu tempo na linha
  vFinal: number
  km0: number            // eng.km no verde
  nota: Nota | null      // da última troca
  notaT: number
  perfeitas: number
  trocas: number
  fim: "venceu" | "perdeu" | "queimou" | null
  recorde: number | null // melhor tempo salvo antes desta passada
  novoRecorde: boolean
  travaT: number         // s até aceitar outro [E]
  corteT: number         // s seguidos no corte
}

const DT = 1 / 60
export const UNIDADES_POR_KM = KMH2UPS * 3600

// a conta é pura (carro + motor + marcha) e o HUD pede a cada quadro
const ideais = new Map<string, number>()

/** Giro ideal para trocar da marcha `g` para a seguinte: onde a próxima passa a empurrar mais. */
export function giroIdeal(eng: AutoDashEngine, g: number): number {
  const chave = `${eng.cfg.carIdx}:${eng.cfg.customs?.[eng.cfg.carIdx]?.motor ?? ""}:${g}`
  let r = ideais.get(chave)
  if (r === undefined) { r = calcularGiroIdeal(eng, g); ideais.set(chave, r) }
  return r
}

function calcularGiroIdeal(eng: AutoDashEngine, g: number): number {
  const m = motorDe(eng), spec = CARS[eng.cfg.carIdx]
  if (g >= nMarchas(eng)) return m.corte
  for (let rpm = giroNaFrac(m, 0.45); rpm < m.corte - 80; rpm += 25) {
    const v = (rpm - m.idle) / (relacao(eng, g) * rpmPorKmh(m) * finalDriveOf(spec))
    const proximo = rpmFor(eng, v, g + 1)
    if (forcaEm(m, proximo, 1) * fatorMarcha(eng, g + 1) >= forcaEm(m, rpm, 1) * fatorMarcha(eng, g)) return rpm
  }
  return m.corte - 80
}

export function notaDaTroca(eng: AutoDashEngine, g: number, rpm: number): Nota {
  const f = faixa(motorDe(eng))
  const d = (rpm - giroIdeal(eng, g)) / f
  if (Math.abs(d) <= ARRANCADA.perfeita) return "PERFEITA"
  if (d > 0) return "TARDE"
  return d >= -ARRANCADA.boa ? "BOA" : "CEDO"
}

/** Giro em que um piloto com este jeito sobe a marcha `g`. */
function giroDaEstrategia(eng: AutoDashEngine, g: number, troca: Troca): number {
  const m = motorDe(eng), f = faixa(m), ideal = giroIdeal(eng, g)
  if (troca === "ideal") return ideal
  if (troca === "boa") return ideal - f * 0.1
  if (troca === "cedo") return ideal - f * 0.28
  return m.corte - 80 // tarde: fica batendo no corte antes de subir
}

/** Uma passada inteira na mesma física do jogo (o rival, e o teste de equilíbrio). */
export function simularPassada(cfg: AutoDashEngine["cfg"], metros: number, piloto: { reacao: number; troca: Troca; largada: number; nitro?: boolean }): Passada {
  const mudo = new Proxy({}, { get: () => () => {} })
  const eng = {
    cfg: { ...cfg, transmission: "manual" }, state: "racing", clima: "limpo", touge: null,
    speed: piloto.largada, rpm: 0, gear: 1, boost: 0, eixo: 0, gasF: 1,
    shiftT: 0, marchaDoGiro: 1, reduzindo: false, wheelspinT: 0, bogT: 0, patina: 0,
    nitroOn: false, nitroMeter: 0, particles: [], audio: mudo, somT: 0, pitchY: 0, trauma: 0,
  } as unknown as AutoDashEngine
  const spec = CARS[cfg.carIdx], m = motorDe(eng)
  eng.rpm = giroNaFrac(m, 0.55)
  eng.boost = 0.35 * boostAlvo(m, eng.rpm, 1)
  eng.eixo = eng.boost
  const km: number[] = []
  let d = 0, t = 0, noCorte = 0
  const alvo = metros / 1000
  while (d < alvo && t < ARRANCADA.limite) {
    t += DT
    if (t >= piloto.reacao) {
      // a lenda solta o mesmo nitro que você tem, já embalada na segunda
      if (piloto.nitro && eng.gear === 2 && eng.nitroMeter === 0 && !eng.nitroOn) { eng.nitroOn = true; eng.nitroMeter = ARRANCADA.nitro }
      if (eng.shiftT <= 0 && eng.gear < nMarchas(eng) && eng.rpm >= giroDaEstrategia(eng, eng.gear, piloto.troca) - 1) {
        // quem troca tarde ainda segura um instante no corte
        noCorte += DT
        if (piloto.troca !== "tarde" || noCorte > 0.35) {
          eng.gear++
          eng.shiftT = (spec.shiftMs / 1000) * (piloto.troca === "ideal" ? ARRANCADA.trocaRapida : 1)
          noCorte = 0
        }
      }
      eng.somT += DT
      passoLongitudinal(eng, spec, m, { throttle: 1, braking: false, centrif: 0, grade: 0, dt: DT })
      d += eng.speed * DT / 3600
    }
    km.push(d)
  }
  return { km, tempo: t, vFinal: eng.speed }
}

// ── recordes locais ──────────────────────────────────────────────────────────
const CHAVE = "autodash_arrancada_v1"

export function recordes(): Record<string, number> {
  try { return JSON.parse(localStorage.getItem(CHAVE) ?? "{}") } catch { return {} }
}
export const chaveRecorde = (carIdx: number, metros: number) => `${CARS[carIdx].id}:${metros}`
function salvarRecorde(chave: string, tempo: number) {
  try { localStorage.setItem(CHAVE, JSON.stringify({ ...recordes(), [chave]: tempo })) } catch { /* sem armazenamento: o recorde vale só na sessão */ }
}

// ── no jogo ──────────────────────────────────────────────────────────────────
export function correrArrancada(eng: AutoDashEngine) {
  eng.audio.ui()
  saveConfig(eng.cfg)
  eng.mode = "race"
  eng.race = null
  eng.arrancada = novaArrancada(eng)
  startRace(eng)
}

export function novaArrancada(eng: AutoDashEngine): Arrancada {
  const metros = eng.arrancadaMetros, nivel = eng.arrancadaNivel
  const n = NIVEIS[nivel]
  const custom = eng.cfg.customs[eng.cfg.carIdx]
  return {
    metros, nivel,
    passada: simularPassada(eng.cfg, metros, n),
    rival: {
      id: "rival", nome: n.nome, car: eng.cfg.carIdx, paint: (custom.paint + 2) % PAINTS.length, bot: true, cor: "#fb923c",
      z: PLAYER_Z, lap: 0, d: 0, v: 0, x: ARRANCADA.faixaRival, crashed: false, finished: false, staleFor: 0,
    },
    largou: false, queimou: false, t: 0, reacao: null, t100: null, tempo: null, vFinal: 0, km0: 0,
    nota: null, notaT: 0, perfeitas: 0, trocas: 0, fim: null,
    recorde: recordes()[chaveRecorde(eng.cfg.carIdx, metros)] ?? null, novoRecorde: false,
    travaT: 0, corteT: 0,
  }
}

/** Reta plana, sem placas, cones ou trânsito (chamado pelo startRace). */
export function montarPistaArrancada(eng: AutoDashEngine) {
  eng.segments = Array.from({ length: 2200 }, () => ({ curve: 0, y1: 0, y2: 0 }))
  eng.trackLen = eng.segments.length * SEG_LEN
  eng.ramais = []; eng.trechos = []; eng.pistaId = null
  eng.obstacles = []; eng.zones = []
  eng.roadSigns = [{ z: PLAYER_Z + (eng.arrancada!.metros / 1000) * UNIDADES_POR_KM, type: "chegada" }]
  eng.arrancada = novaArrancada(eng)
  eng.playerX = ARRANCADA.faixaJogador
}

/** Segmento da linha de chegada (para o desenho). */
export const segDaChegada = (a: Arrancada) => Math.floor((PLAYER_Z + (a.metros / 1000) * UNIDADES_POR_KM) / SEG_LEN)

/** [E] / botão de subir marcha. Devolve true se a arrancada tratou o aperto. */
export function marchaNaArrancada(eng: AutoDashEngine): boolean {
  const a = eng.arrancada
  if (!a || eng.mode !== "race") return false
  if (a.fim) return true
  if (eng.state === "countdown") {
    if (eng.partidaT > 0) return true // o motor ainda está pegando
    a.queimou = true; a.fim = "queimou"
    eng.state = "racing"
    eng.floaters.push({ text: "QUEIMOU A LARGADA!", color: "#ef4444", y: H * 0.32, life: 2, big: true })
    eng.audio.uiLow()
    return true
  }
  if (eng.state !== "racing" || a.travaT > 0) return true
  if (!a.largou) { largar(eng, a); return true }
  if (eng.gear >= nMarchas(eng) || eng.shiftT > 0) return true
  subir(eng, a, notaDaTroca(eng, eng.gear, eng.rpm))
  return true
}

function largar(eng: AutoDashEngine, a: Arrancada) {
  a.largou = true
  a.reacao = a.t
  a.travaT = ARRANCADA.trava
  launch(eng) // a qualidade da largada vem do giro, como na corrida
  eng.nitroMeter = ARRANCADA.nitro
  eng.floaters.push({ text: `reação ${a.t.toFixed(3).replace(".", ",")} s`, color: "#f8fafc", y: H * 0.43, life: 1.4, big: false })
}

function subir(eng: AutoDashEngine, a: Arrancada, nota: Nota) {
  shiftUp(eng)
  a.nota = nota; a.notaT = 0.9; a.trocas++
  a.travaT = ARRANCADA.trava; a.corteT = 0
  if (nota === "PERFEITA") { eng.shiftT *= ARRANCADA.trocaRapida; a.perfeitas++ }
}

/** Rede de segurança de quem só acelera: larga atrasado e troca depois de bater no corte. */
function ajudar(eng: AutoDashEngine, a: Arrancada, dt: number) {
  if (a.fim) return
  if (!a.largou) {
    if (a.t >= ARRANCADA.autoLargada && eng.gasF > 0.5) largar(eng, a)
    return
  }
  const noCorte = eng.gear >= 1 && eng.gear < nMarchas(eng) && eng.shiftT <= 0 && eng.rpm >= motorDe(eng).corte - 120
  a.corteT = noCorte ? a.corteT + dt : 0
  if (a.corteT >= ARRANCADA.autoTroca) subir(eng, a, "TARDE")
}

/** Um quadro correndo (depois da física): rival, cronômetros e resultado. */
export function passoArrancada(eng: AutoDashEngine, dt: number) {
  const a = eng.arrancada
  if (!a) return
  if (a.notaT > 0) a.notaT -= dt
  if (a.queimou) return
  a.t += dt
  if (a.travaT > 0) a.travaT -= dt
  ajudar(eng, a, dt)
  // rival: lê a passada simulada no instante atual; depois da linha segue embalado
  const i = Math.min(a.passada.km.length - 1, Math.max(0, Math.round(a.t / DT) - 1))
  const alem = Math.max(0, a.t - a.passada.tempo)
  const km = (a.passada.km[i] ?? 0) + alem * a.passada.vFinal * 0.8 / 3600
  a.rival.v = alem > 0 ? a.passada.vFinal * 0.8 : i > 0 ? (a.passada.km[i] - a.passada.km[i - 1]) * 3600 / DT : 0
  a.rival.d = km * UNIDADES_POR_KM
  a.rival.z = PLAYER_Z + a.rival.d
  const meu = eng.km - a.km0
  if (a.t100 === null && eng.speed >= 100) a.t100 = a.t - (a.reacao ?? 0)
  if (a.tempo === null && a.largou && meu >= a.metros / 1000) {
    a.tempo = a.t; a.vFinal = eng.speed
    eng.floaters.push({ text: `🏁 ${a.t.toFixed(3).replace(".", ",")} s`, color: "#fde047", y: H * 0.3, life: 2.4, big: true })
  }
  if (a.fim) return
  const rivalChegou = a.t >= a.passada.tempo
  if (a.tempo !== null) {
    a.fim = a.tempo <= a.passada.tempo ? "venceu" : "perdeu"
    const chave = chaveRecorde(eng.cfg.carIdx, a.metros)
    if (a.recorde === null || a.tempo < a.recorde) { a.novoRecorde = true; salvarRecorde(chave, a.tempo) }
    eng.audio.levelUp()
  } else if ((rivalChegou && a.t > a.passada.tempo + ARRANCADA.espera) || a.t > ARRANCADA.limite) {
    a.fim = "perdeu"
  }
}
