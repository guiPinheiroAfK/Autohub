// AutoDash — modes/registro.ts. Os modos de corrida do lobby (Fase 13).
//
// Cada modo é um registro; o lobby lê daqui o nome, o resumo e o que o [ENTER]
// faz. Modo novo = um registro novo mais o módulo dele. A corrida por voltas
// continua com a lógica onde estava (race/session.ts); só passou a entrar por aqui.
import { type AutoDashEngine } from "../engine"
import { correrComBots } from "./race"
import { correrArrancada } from "./arrancada"

export type ModoId = "voltas" | "arrancada"

export interface ModoDeCorrida {
  id: ModoId
  nome: string
  resumo: string
  botao: string
  online: boolean          // tem sala online
  iniciar(eng: AutoDashEngine): void
}

export const MODOS: ModoDeCorrida[] = [
  { id: "voltas", nome: "VOLTAS", resumo: "até 4 pilotos · quem cruzar primeiro leva", botao: "🏁 CORRER COM BOTS  [ENTER]", online: true, iniciar: (eng) => correrComBots(eng) },
  { id: "arrancada", nome: "ARRANCADA", resumo: "reta, um rival e a troca na hora certa", botao: "🚦 ARRANCAR  [ENTER]", online: false, iniciar: (eng) => correrArrancada(eng) },
]

export const modoById = (id: ModoId) => MODOS.find((m) => m.id === id) ?? MODOS[0]

export function proximoModo(id: ModoId): ModoId {
  return MODOS[(MODOS.findIndex((m) => m.id === id) + 1) % MODOS.length].id
}
