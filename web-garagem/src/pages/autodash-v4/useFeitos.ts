import { useCallback, useRef, useState } from "react"
import { acabou, gravarCampeonato, guardarTrofeu, lerCampeonato, posicaoFinal, somarEtapa } from "@/game/autodash/v4/campeonato"
import { contar, gravarProgresso, lerProgresso } from "@/game/autodash/v4/conquistas"
import { type DesafioDoDia, gravarSequencia, lerSequencia, somarDia } from "@/game/autodash/v4/desafio-do-dia"
import type { Feito } from "@/game/autodash/v4/prova"
import { gravarCarreira, lerCarreira, pagarEtapa, reais } from "@/game/autodash/v4/carreira"
import { EU } from "@/game/autodash/v4/corrida"

/** Um cartão que entra na tela durante a prova: conquista nova ou desafio cumprido. */
export interface Aviso { id: number; tipo: "conquista" | "desafio" | "carreira"; titulo: string; linha: string }

/**
 * Quem ouve os feitos do jogo: conta as conquistas, confere a meta do desafio do dia e guarda a
 * etapa do campeonato. O jogo só avisa o que aconteceu; nada disto mora dentro dele.
 */
export function useFeitos(desafio?: DesafioDoDia) {
  const [avisos, setAvisos] = useState<Aviso[]>([])
  const progresso = useRef(lerProgresso())
  const dia = useRef(desafio)
  const n = useRef(0)

  const avisar = useCallback((a: Omit<Aviso, "id">) => setAvisos((l) => [...l, { ...a, id: n.current++ }]), [])
  const tirar = useCallback((id: number) => setAvisos((l) => l.filter((a) => a.id !== id)), [])

  const aoFeito = useCallback((f: Feito) => {
    const conta = (x: Feito) => {
      const { novas, mudou } = contar(progresso.current, x, new Date().toISOString())
      if (mudou) gravarProgresso(progresso.current)
      for (const c of novas) avisar({ tipo: "conquista", titulo: c.nome, linha: c.como })
    }
    conta(f)
    const d = dia.current
    if (!d || !d.cumpriu(f)) return
    dia.current = undefined // cumprido: não conta de novo nesta prova
    const antes = lerSequencia(), s = somarDia(antes, d.dia)
    if (s === antes) return
    gravarSequencia(s)
    avisar({ tipo: "desafio", titulo: "Desafio do dia cumprido", linha: s.seguidos > 1 ? `${s.seguidos} dias seguidos` : d.titulo })
    conta({ tipo: "desafio", seguidos: s.seguidos })
  }, [avisar])

  const aoEtapa = useCallback((ordem: { nome: string; fora: boolean }[]) => {
    const c = lerCampeonato()
    if (!c) return
    const novo = somarEtapa(c, c.resultados.length, ordem)
    if (novo === c) return
    gravarCampeonato(novo)
    // carreira: o prêmio da etapa (e do troféu), pago uma vez, junto com a soma da etapa
    const car = novo.carreira ? lerCarreira() : null
    if (car) {
      const { carreira, ganhos } = pagarEtapa(car, novo, novo.resultados.length - 1, EU)
      gravarCarreira(carreira)
      for (const g of ganhos) avisar({ tipo: "carreira", titulo: `+ ${reais(g.quanto)}`, linha: g.oque })
    }
    if (!acabou(novo)) return
    guardarTrofeu(novo)
    aoFeito({ tipo: "campeonato", copa: novo.copa, pos: posicaoFinal(novo)! })
  }, [aoFeito, avisar])

  return { avisos, tirar, aoFeito, aoEtapa }
}
