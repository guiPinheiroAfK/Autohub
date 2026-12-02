// AutoDash — modes/corridas.ts. Como cada corrida de sessão começa (Fases 15 e
// 16). Todas rodam sobre a RaceSession; o que muda é a `regra` (race/types.ts).
import { type AutoDashEngine } from "../engine"
import { CARS, saveConfig } from "../data"
import { RaceSession } from "../race/session"
import { NIVEIS_CORRIDA, ritmoDoNivel } from "../race/niveis"
import { CIRCUITS } from "../world/circuits"
import { startRace } from "./race"
import { novoContrarrelogio, TEMPO } from "./contrarrelogio"
import { novoDrift, PISTA_DRIFT } from "./drift"
import { ROLE } from "./role"
import { novoRally, PISTA_RALLY } from "./rally"

function preparar(eng: AutoDashEngine) {
  eng.audio.ui()
  saveConfig(eng.cfg)
  eng.mode = "race"
  eng.arrancada = null
  eng.contrarrelogio = null
}

const ritmo = (eng: AutoDashEngine) => ritmoDoNivel(NIVEIS_CORRIDA[eng.cfg.nivelCorrida] ?? NIVEIS_CORRIDA[1], CARS[eng.cfg.carIdx])
const piloto = (eng: AutoDashEngine) => eng.cfg.pilotName || "VOCÊ"

/** Contrarrelógio: circuito fixo (sem a pista aleatória), uma volta de aquecimento mais as do lobby. */
export function correrContrarrelogio(eng: AutoDashEngine) {
  preparar(eng)
  const pista = Math.max(1, eng.racePista)
  eng.race = RaceSession.soloComBots(piloto(eng), eng.raceVoltas + 1, 0, ritmo(eng), pista)
  eng.race.regra = "tempo"
  eng.contrarrelogio = novoContrarrelogio(CIRCUITS[pista - 1].id, eng.cfg.carIdx)
  startRace(eng, eng.race.cfg.seed)
  eng.nitroMeter = TEMPO.nitro
}

/** Drift: o circuito de curvas (Serpente Neon), sozinho, valendo pontos em vez de tempo. */
export function correrDrift(eng: AutoDashEngine) {
  preparar(eng)
  const pista = CIRCUITS.findIndex((c) => c.id === PISTA_DRIFT) + 1
  eng.race = RaceSession.soloComBots(piloto(eng), eng.raceVoltas, 0, ritmo(eng), pista)
  eng.race.regra = "drift"
  eng.driftModo = novoDrift(PISTA_DRIFT, eng.cfg.carIdx, eng.race.cfg.voltas)
  startRace(eng, eng.race.cfg.seed)
}

/** Rally: uma etapa cronometrada na Estrada do Vale, de terra, sozinho. */
export function correrRally(eng: AutoDashEngine) {
  preparar(eng)
  const pista = CIRCUITS.findIndex((c) => c.id === PISTA_RALLY) + 1
  eng.race = RaceSession.soloComBots(piloto(eng), 1, 0, ritmo(eng), pista)
  eng.race.regra = "rally"
  eng.rally = novoRally(PISTA_RALLY, eng.cfg.carIdx)
  startRace(eng, eng.race.cfg.seed)
}

/** Rolê: cruzeiro na pista escolhida, sem trânsito, pontos nem fim; [V] abre o modo foto. */
export function correrRole(eng: AutoDashEngine) {
  preparar(eng)
  eng.race = RaceSession.soloComBots(piloto(eng), ROLE.voltas, 0, ritmo(eng), Math.max(1, eng.racePista))
  eng.race.regra = "role"
  startRace(eng, eng.race.cfg.seed)
}

/** Eliminação: a cada volta sai o último; uma rodada por rival. */
export function correrEliminacao(eng: AutoDashEngine) {
  preparar(eng)
  eng.race = RaceSession.soloComBots(piloto(eng), eng.raceBots, eng.raceBots, ritmo(eng), eng.racePista)
  eng.race.regra = "eliminacao"
  startRace(eng, eng.race.cfg.seed)
}

/** Sprint: um trecho longo com trânsito, de A até B. */
export function correrSprint(eng: AutoDashEngine) {
  preparar(eng)
  eng.race = RaceSession.soloComBots(piloto(eng), 1, eng.raceBots, ritmo(eng), 0)
  eng.race.regra = "sprint"
  startRace(eng, eng.race.cfg.seed)
}
