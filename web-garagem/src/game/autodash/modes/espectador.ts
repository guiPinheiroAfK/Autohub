// AutoDash — modes/espectador.ts. Assistir a corrida depois de chegar.
//
// Playtest 01/12: "o espectando jogadores não especta nada, você só fica vendo
// seu carro perdendo velocidade". Depois de um instante da sua chegada, a câmera
// passa a seguir um rival que ainda está correndo; ← → trocam, ENTER vai ao
// resultado. Enquanto assiste, o seu carro não colide nem pontua (a câmera é só
// câmera): quem corre são os bots ou a rede.
import { type AutoDashEngine, PLAYER_Z } from "../engine"
import { type Rival } from "../race/types"

export const ESPECTADOR = {
  depois: 2.2, // s da sua chegada em ponto morto antes de a câmera sair
  limite: 90,  // s assistindo, no máximo (alguém travado não prende a tela)
}

/** A câmera está seguindo um rival? */
export const assistindo = (eng: AutoDashEngine) =>
  eng.mode === "race" && eng.raceFinished && eng.raceSpectT > ESPECTADOR.depois && !!alvoDoEspectador(eng)

const correndo = (eng: AutoDashEngine): Rival[] =>
  (eng.race?.rivais ?? []).filter((r) => !r.finished).sort((a, b) => b.d - a.d)

export function alvoDoEspectador(eng: AutoDashEngine): Rival | null {
  return eng.race?.rivais.find((r) => r.id === eng.espectando && !r.finished) ?? null
}

export function trocarAlvo(eng: AutoDashEngine, passo: 1 | -1) {
  const lista = correndo(eng)
  if (!lista.length) return
  const i = lista.findIndex((r) => r.id === eng.espectando)
  const novo = lista[(i + passo + lista.length) % lista.length]
  eng.espectando = novo.id
  eng.playerX = novo.x // corte seco: não atravessa a pista até o outro carro
  eng.audio.ui()
}

export function verResultado(eng: AutoDashEngine) {
  eng.state = "raceresult"
  eng.fadeT = 0.22
}

/** Um quadro depois da sua chegada. */
export function passoEspectador(eng: AutoDashEngine, dt: number) {
  eng.raceSpectT += dt
  // daqui em diante o seu carro é intocável: bater coasting não pode virar game over
  eng.immuneT = Math.max(eng.immuneT, 0.5)
  const r = eng.race!
  const todosAcabaram = r.rivais.length > 0 && r.rivais.every((rv) => rv.finished)
  // sem rivais (contrarrelógio) não há o que assistir
  const sozinho = r.rivais.length === 0 && eng.raceSpectT > ESPECTADOR.depois
  if (todosAcabaram || sozinho || eng.raceSpectT > ESPECTADOR.limite) { verResultado(eng); return }
  if (eng.raceSpectT <= ESPECTADOR.depois) return
  let alvo = alvoDoEspectador(eng)
  if (!alvo) { // primeiro alvo, ou o anterior acabou de chegar: o líder entre os que correm
    alvo = correndo(eng)[0] ?? null
    if (!alvo) return
    eng.espectando = alvo.id
    eng.playerX = alvo.x
  }
  eng.steerVel = (alvo.x - eng.playerX) * 3
  eng.playerX += (alvo.x - eng.playerX) * Math.min(1, dt * 8)
  eng.position = (((alvo.z - PLAYER_Z) % eng.trackLen) + eng.trackLen) % eng.trackLen
  eng.speed = alvo.v
}
