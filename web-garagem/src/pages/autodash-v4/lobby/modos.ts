import { Flag, Gauge, GraduationCap, School, Timer, TrafficCone, Wind } from "lucide-react"
import type { CarroV4 } from "@/game/autodash/v4/carros"
import type { Escolhas, ModoLobby } from "@/game/autodash/v4/lobby"

/** Cada modo na barra do alto: ícone, nome, uma linha e o que o botão grande diz. */
export const MODO: Record<ModoLobby, { nome: string; curto: string; resumo: string; botao: string; Icone: typeof Flag }> = {
  corrida: { nome: "Corrida", curto: "Corrida", resumo: "contra rivais, com grade", botao: "CORRER", Icone: Flag },
  relogio: { nome: "Contra o relógio", curto: "Relógio", resumo: "sozinho, contra o fantasma", botao: "CORRER", Icone: Timer },
  drift: { nome: "Drift", curto: "Drift", resumo: "pontos andando de lado", botao: "CORRER", Icone: Wind },
  transito: { nome: "Trânsito", curto: "Trânsito", resumo: "costurando a expressa", botao: "CORRER", Icone: TrafficCone },
  arrancada: { nome: "Arrancada", curto: "Arrancada", resumo: "402 m contra um rival", botao: "ARRANCAR", Icone: Gauge },
  tutorial: { nome: "Tutorial de drift", curto: "Tutorial", resumo: "seis lições no Pátio", botao: "COMEÇAR", Icone: GraduationCap },
  escola: { nome: "Escola de pilotagem", curto: "Escola", resumo: "cinco lições de corrida", botao: "COMEÇAR", Icone: School },
}

/** O que todo painel do lobby recebe: as escolhas, como mudar e o carro que vai correr. */
export interface DoLobby { e: Escolhas; mudar: (parcial: Partial<Escolhas>) => void; carro: CarroV4 }
