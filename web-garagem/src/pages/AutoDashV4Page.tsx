import { useState } from "react"
import { jaViuAbertura } from "@/game/autodash/v4/abertura"
import { lerCampeonato, proximaProva } from "@/game/autodash/v4/campeonato"
import { gravarCarreira, lerCarreira } from "@/game/autodash/v4/carreira"
import { largar, provaDaEtapa } from "@/game/autodash/v4/carreira-eventos"
import type { DesafioDoDia } from "@/game/autodash/v4/desafio-do-dia"
import type { Desafio } from "@/game/autodash/v4/online/fantasma-amigo"
import { lerOpcoes } from "@/game/autodash/v4/opcoes"
import type { Prova } from "@/game/autodash/v4/prova"
import { Abertura } from "./autodash-v4/Abertura"
import { CartaoDesafio } from "./autodash-v4/CartaoDesafio"
import { Lobby } from "./autodash-v4/Lobby"
import { TelaJogo } from "./autodash-v4/TelaJogo"

/**
 * O que se vai jogar: a escolha do lobby (`livre`), o desafio de um amigo, uma prova marcada
 * (etapa do campeonato, evento da carreira ou desafio do dia) ou uma das telas especiais: o tutorial de drift, a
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
  /**
   * A abertura de Shibuya (estudo 22) abre sozinha só na primeira vez, e não com a câmera calma
   * nem com "reduzir movimento" no sistema (o botão em Controles e som ainda a mostra). Um desafio
   * de amigo no endereço vai direto ao cartão.
   */
  const [abertura, setAbertura] = useState(() => !jaViuAbertura() && !lerOpcoes().calma && !movimentoReduzido() && !temDesafioNoEndereco())
  /** Depois de uma etapa o lobby já abre na tabela da copa. */
  const [naTabela, setNaTabela] = useState(false)
  /** Depois de uma prova da carreira o lobby abre no hub dela. */
  const [naCarreira, setNaCarreira] = useState(false)
  const jogar = (j: Jogo) => { setNaTabela(false); setNaCarreira(false); setJogo(j) }
  const correrEtapa = () => {
    const c = lerCampeonato(), car = c?.carreira ? lerCarreira() : null
    // a etapa da carreira: o reparo do carro sai antes de largar (carreira-eventos.ts largar)
    const pronta = car && c?.carreira ? largar({ ...car, atual: c.carro }, null) : null
    if (pronta) gravarCarreira({ ...pronta, atual: car!.atual })
    const prova = c && (pronta ? provaDaEtapa(c, pronta) : proximaProva(c))
    if (prova) jogar({ tipo: "prova", prova })
  }
  const voltar = () => {
    const p = jogo?.tipo === "prova" ? jogo.prova : null
    setNaCarreira(!!p?.daCarreira); setNaTabela(!!p?.campeonato && !p.daCarreira); setJogo(null)
  }

  if (abertura) return <Abertura aoFim={() => setAbertura(false)} />
  if (!jogo) {
    return (
      <>
        <Lobby
          naTabela={naTabela}
          naCarreira={naCarreira}
          aoProva={(prova) => jogar({ tipo: "prova", prova })}
          aoCorrer={() => jogar({ tipo: "livre" })}
          aoTutorial={() => jogar({ tipo: "tutorial" })}
          aoEscola={() => jogar({ tipo: "escola" })}
          aoArrancada={() => jogar({ tipo: "arrancada" })}
          aoEvento={() => jogar({ tipo: "evento" })}
          aoEtapa={correrEtapa}
          aoDesafioDoDia={(dia) => jogar({ tipo: "prova", prova: dia.prova, dia })}
          aoAbertura={() => setAbertura(true)}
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

const movimentoReduzido = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches
const temDesafioNoEndereco = () => typeof location !== "undefined" && (location.search.includes("desafio=") || location.hash.startsWith("#d="))
