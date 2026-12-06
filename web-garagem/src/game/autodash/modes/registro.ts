// AutoDash — modes/registro.ts. Os modos de corrida do lobby (Fase 13).
//
// Cada modo é um registro; o lobby lê daqui o nome, o resumo, quais opções
// aparecem e o que o [ENTER] faz. Modo novo = um registro novo mais o módulo
// dele. A corrida por voltas continua com a lógica em race/session.ts.
import { type AutoDashEngine } from "../engine"
import { correrComBots } from "./race"
import { correrArrancada } from "./arrancada"
import { correrContrarrelogio, correrDrift, correrRally, correrRole, correrEliminacao, correrSprint } from "./corridas"

export type ModoId = "voltas" | "tempo" | "eliminacao" | "sprint" | "arrancada" | "drift" | "rally" | "role"

export interface ModoDeCorrida {
  id: ModoId
  nome: string
  resumo: string
  botao: string
  online: boolean          // tem sala online
  voltas: boolean          // o lobby deixa escolher o número de voltas
  bots: boolean            // tem rivais (quantidade e nível)
  pista: boolean           // o painel de circuito aparece
  iniciar(eng: AutoDashEngine): void
}

export const MODOS: ModoDeCorrida[] = [
  { id: "voltas", nome: "VOLTAS", resumo: "até 4 pilotos · quem cruzar primeiro leva", botao: "🏁 CORRER COM BOTS  [ENTER]", online: true, voltas: true, bots: true, pista: true, iniciar: (eng) => correrComBots(eng) },
  { id: "tempo", nome: "TEMPO", resumo: "pista limpa contra o fantasma da sua melhor volta", botao: "⏱ CONTRARRELÓGIO  [ENTER]", online: false, voltas: true, bots: false, pista: true, iniciar: (eng) => correrContrarrelogio(eng) },
  { id: "eliminacao", nome: "ELIMINAÇÃO", resumo: "a cada volta o último sai da prova", botao: "💀 SOBREVIVER  [ENTER]", online: true, voltas: false, bots: true, pista: true, iniciar: (eng) => correrEliminacao(eng) },
  { id: "sprint", nome: "SPRINT", resumo: "de A até B no meio do trânsito, sem volta", botao: "⚡ LARGAR  [ENTER]", online: true, voltas: false, bots: true, pista: false, iniciar: (eng) => correrSprint(eng) },
  { id: "arrancada", nome: "ARRANCADA", resumo: "reta, um rival e a troca na hora certa", botao: "🚦 ARRANCAR  [ENTER]", online: false, voltas: false, bots: false, pista: false, iniciar: (eng) => correrArrancada(eng) },
  { id: "drift", nome: "DRIFT", resumo: "só curva: encadeie drifts com [Shift] e vire o placar", botao: "🔥 DERRAPAR  [ENTER]", online: false, voltas: true, bots: false, pista: false, iniciar: (eng) => correrDrift(eng) },
  { id: "rally", nome: "RALLY", resumo: "uma etapa de terra e lama, o navegador canta a curva", botao: "🏔 LARGAR A ETAPA  [ENTER]", online: false, voltas: false, bots: false, pista: false, iniciar: (eng) => correrRally(eng) },
  { id: "role", nome: "ROLÊ", resumo: "cruzeiro sem pontos nem relógio · [V] vira modo foto", botao: "🌃 DAR UM ROLÊ  [ENTER]", online: false, voltas: false, bots: false, pista: true, iniciar: (eng) => correrRole(eng) },
]

export const modoById = (id: ModoId) => MODOS.find((m) => m.id === id) ?? MODOS[0]

export function proximoModo(id: ModoId): ModoId {
  return MODOS[(MODOS.findIndex((m) => m.id === id) + 1) % MODOS.length].id
}
