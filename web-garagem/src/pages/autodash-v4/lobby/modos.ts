import { Flag, Gauge, GraduationCap, School, Timer, TrafficCone, Wind } from "lucide-react"
import type { CarroV4 } from "@/game/autodash/v4/carros"
import type { Escolhas, ModoLobby } from "@/game/autodash/v4/lobby"

/** Cada modo na barra do alto: ícone, nome, uma linha e o que o botão grande diz. */
export const MODO: Record<ModoLobby, { nome: string; curto: string; resumo: string; botao: string; Icone: typeof Flag }> = {
  corrida: { nome: "Corrida", curto: "Corrida", resumo: "contra rivais, com grade de largada", botao: "CORRER", Icone: Flag },
  relogio: { nome: "Contra o relógio", curto: "Relógio", resumo: "sozinho, contra o seu fantasma", botao: "CORRER", Icone: Timer },
  drift: { nome: "Drift", curto: "Drift", resumo: "pontos andando de lado", botao: "CORRER", Icone: Wind },
  transito: { nome: "Trânsito", curto: "Trânsito", resumo: "costure o trânsito da rodovia", botao: "CORRER", Icone: TrafficCone },
  arrancada: { nome: "Arrancada", curto: "Arrancada", resumo: "402 m contra um rival", botao: "ARRANCAR", Icone: Gauge },
  tutorial: { nome: "Tutorial de drift", curto: "Tutorial", resumo: "seis lições de drift", botao: "COMEÇAR", Icone: GraduationCap },
  escola: { nome: "Escola de pilotagem", curto: "Escola", resumo: "seis lições de corrida", botao: "COMEÇAR", Icone: School },
}

/** O rótulo pequeno que nomeia cada bloco do lobby (Comece aqui, Corrida rápida, Aprender, Eventos, Com amigos). */
export const ROTULO_BLOCO = "px-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/55"

/** O que todo painel do lobby recebe: as escolhas, como mudar e o carro que vai correr. */
export interface DoLobby { e: Escolhas; mudar: (parcial: Partial<Escolhas>) => void; carro: CarroV4 }
