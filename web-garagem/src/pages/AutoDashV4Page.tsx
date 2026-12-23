import { useState } from "react"
import { lerCampeonato, proximaProva } from "@/game/autodash/v4/campeonato"
import { lerCarreira, prepDe } from "@/game/autodash/v4/carreira"
import type { DesafioDoDia } from "@/game/autodash/v4/desafio-do-dia"
import type { Desafio } from "@/game/autodash/v4/online/fantasma-amigo"
import type { Prova } from "@/game/autodash/v4/prova"
import { CartaoDesafio } from "./autodash-v4/CartaoDesafio"
import { Lobby } from "./autodash-v4/Lobby"
import { TelaJogo } from "./autodash-v4/TelaJogo"

/**
 * O que se vai jogar: a escolha do lobby (`livre`), o desafio de um amigo, uma prova marcada
 * (etapa do campeonato ou desafio do dia) ou uma das telas especiais: o tutorial de drift, a
 * arrancada e o evento que começa na 4ª volta com o pneu gasto (corrida.ts, EVENTO).
 */
type Jogo =
  | { tipo: "livre" | "tutorial" | "escola" | "arrancada" | "evento" }
  | { tipo: "amigo"; desafio: Desafio }
  | { tipo: "prova"; prova: Prova; dia?: DesafioDoDia }

/**
 * Protótipo da V4 do AutoDash: física nova e desenho em 3D (ADR 0016). Abre no lobby; o
 * jogo (com o Three.js) só é baixado e criado ao apertar CORRER, e é destruído ao voltar.
 * Um desafio de amigo no endereço (`?desafio=` ou `#d=`) abre o cartão por cima do lobby.
 */
export default function AutoDashV4Page() {
  const [jogo, setJogo] = useState<Jogo | null>(null)
  /** Depois de uma etapa o lobby já abre na tabela da copa. */
  const [naTabela, setNaTabela] = useState(false)
  const jogar = (j: Jogo) => { setNaTabela(false); setJogo(j) }
  const correrEtapa = () => {
    const c = lerCampeonato(), car = c?.carreira ? lerCarreira() : null
    const prova = c && proximaProva(c, car ? prepDe(car, c.carro) : undefined)
    if (prova) jogar({ tipo: "prova", prova })
  }
  const voltar = () => { setNaTabela(jogo?.tipo === "prova" && !!jogo.prova.campeonato); setJogo(null) }

  if (!jogo) {
    return (
      <>
        <Lobby
          naTabela={naTabela}
          aoCorrer={() => jogar({ tipo: "livre" })}
          aoTutorial={() => jogar({ tipo: "tutorial" })}
          aoEscola={() => jogar({ tipo: "escola" })}
          aoArrancada={() => jogar({ tipo: "arrancada" })}
          aoEvento={() => jogar({ tipo: "evento" })}
          aoEtapa={correrEtapa}
          aoDesafioDoDia={(dia) => jogar({ tipo: "prova", prova: dia.prova, dia })}
        />
        <CartaoDesafio aoAceitar={(desafio) => jogar({ tipo: "amigo", desafio })} />
      </>
    )
  }
  return (
    <TelaJogo
      desafio={jogo.tipo === "amigo" ? jogo.desafio : null}
      tutorial={jogo.tipo === "tutorial"}
      escola={jogo.tipo === "escola"}
      arrancada={jogo.tipo === "arrancada"}
      evento={jogo.tipo === "evento"}
      prova={jogo.tipo === "prova" ? jogo.prova : undefined}
      desafioDoDia={jogo.tipo === "prova" ? jogo.dia : undefined}
      aoSeguir={voltar}
      aoVoltar={voltar}
    />
  )
}
