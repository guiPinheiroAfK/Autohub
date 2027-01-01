import { Fragment, Suspense, lazy, useEffect, useState, useSyncExternalStore } from "react"
import { useSearchParams } from "react-router-dom"
import { jaViuAbertura } from "@/game/autodash/v4/abertura"
import { type Parte, aulaFeita, gravarAula, lerAula } from "@/game/autodash/v4/aula-abertura"
import { lerCampeonato, proximaProva } from "@/game/autodash/v4/campeonato"
import { gravarCarreira, lerCarreira } from "@/game/autodash/v4/carreira"
import { largar, provaDaEtapa } from "@/game/autodash/v4/carreira-eventos"
import type { DesafioDoDia } from "@/game/autodash/v4/desafio-do-dia"
import type { Desafio } from "@/game/autodash/v4/online/fantasma-amigo"
import { lerOpcoes, modoDev } from "@/game/autodash/v4/opcoes"
import type { Prova } from "@/game/autodash/v4/prova"
import { CENA_PASSEIO, ITENS_TOUR, type ItemTour, assinarTour, comecarTour, devolverOpcoes, devolverSeSobrou, irPara, lerTour, montarItem } from "@/game/autodash/v4/tour"
import { Abertura } from "./autodash-v4/Abertura"
import { CartaoDesafio } from "./autodash-v4/CartaoDesafio"
import { Lobby } from "./autodash-v4/Lobby"
import { TelaJogo } from "./autodash-v4/TelaJogo"
import { BarraDoTour } from "./autodash-v4/Tour"

// o sorteio do tour abre aqui dentro (`?sorteio`), para a barra continuar por cima
const SalaSorteioDoTour = lazy(() => import("./AutoDashV4SalaPage"))

/**
 * O que se vai jogar: a escolha do lobby (`livre`), o desafio de um amigo, uma prova marcada
 * (etapa do campeonato, evento da carreira ou desafio do dia) ou uma das telas especiais: o tutorial de drift, a
 * arrancada e o evento que começa na 4ª volta com o pneu gasto (corrida.ts, EVENTO).
 */
type Jogo =
  | { tipo: "livre" | "tutorial" | "escola" | "arrancada" | "evento" }
  /** A aula da abertura (aula-abertura.ts): a corrida de Shibuya, a 1ª volta com ajuda. */
  | { tipo: "aula"; parte: Parte }
  | { tipo: "amigo"; desafio: Desafio }
  | { tipo: "prova"; prova: Prova; dia?: DesafioDoDia }

/**
 * Protótipo da V4 do AutoDash: física nova e desenho em 3D (ADR 0016). Abre no lobby; o
 * jogo (com o Three.js) só é baixado e criado ao apertar CORRER, e é destruído ao voltar.
 * Um desafio de amigo no endereço (`?desafio=` ou `#d=`) abre o cartão por cima do lobby.
 * `?tour` abre o tour das novidades (tour.ts): a página monta o item e a barra fica por cima.
 */
export default function AutoDashV4Page() {
  const [busca, setBusca] = useSearchParams()
  // antes de qualquer leitura das opções: começa o tour do endereço ou devolve as de um que ficou pela metade
  // o `?tour` é do modo desenvolvedor (Configurações): desligado, o endereço só abre o jogo
  useState(() => { if (busca.has("tour") && modoDev()) comecarTour(); else devolverSeSobrou() })
  const tour = useSyncExternalStore(assinarTour, lerTour, lerTour)
  /** A `vez` do tour que está na tela; -1 (recarregou no meio): monta o item de novo. */
  const [montado, setMontado] = useState(() => (tour.ativo && tour.montou ? -1 : tour.vez))
  /** O item do tour na tela, para o que ele abre além do jogo (janela, cena, sorteio). */
  const [item, setItem] = useState<ItemTour | null>(null)
  const [jogo, setJogo] = useState<Jogo | null>(null)
  /**
   * A abertura de Shibuya (estudo 22) abre sozinha só na primeira vez, e não com a câmera calma
   * nem com "reduzir movimento" no sistema (o botão em Controles e som ainda a mostra). Um desafio
   * de amigo no endereço vai direto ao cartão.
   */
  const [abertura, setAbertura] = useState(() => !lerTour().ativo && !jaViuAbertura() && !lerOpcoes().calma && !movimentoReduzido() && !temDesafioNoEndereco())
  /**
   * A primeira vez (dono, 27/12): o filme mergulha no TAIFU e o jogo segue dali, na corrida de
   * Shibuya (a 1ª volta com o carro ajudando e as dicas, depois valendo), e só então o lobby. Só quando o filme abriu sozinho e a aula ainda
   * não foi feita; o "Ver a abertura" mostra só o filme.
   */
  const [aulaDepois, setAulaDepois] = useState(() => abertura && !aulaFeita())
  /** Acabou de sair da abertura: o lobby entra do preto em vez de piscar o fundo da página. */
  const [saiuDaAbertura, setSaiuDaAbertura] = useState(false)
  /** Depois de uma etapa o lobby já abre na tabela da copa. */
  const [naTabela, setNaTabela] = useState(false)
  /** Depois de uma prova da carreira o lobby abre no hub dela. */
  const [naCarreira, setNaCarreira] = useState(false)
  const jogar = (j: Jogo) => { setNaTabela(false); setNaCarreira(false); setItem(null); setJogo(j) }
  const correrEtapa = () => {
    const c = lerCampeonato(), car = c?.carreira ? lerCarreira() : null
    // a etapa da carreira: o reparo do carro sai antes de largar (carreira-eventos.ts largar)
    const pronta = car && c?.carreira ? largar({ ...car, atual: c.carro }, null) : null
    if (pronta) gravarCarreira({ ...pronta, atual: car!.atual })
    const prova = c && (pronta ? provaDaEtapa(c, pronta) : proximaProva(c))
    if (prova) jogar({ tipo: "prova", prova })
  }
  /** A aula: continua de onde parou (a 1ª volta com ajuda ou a corrida), ou do começo se já foi feita. */
  const jogarAula = () => { const p = lerAula(); jogar({ tipo: "aula", parte: p && p !== "feita" ? p : "aula" }) }
  const voltar = () => {
    // saiu da aula (acabou a corrida, Tab na corrida ou o lobby da pausa): o lobby entra do preto
    if (jogo?.tipo === "aula") setSaiuDaAbertura(true)
    const p = jogo?.tipo === "prova" ? jogo.prova : null
    setNaCarreira(!!p?.daCarreira); setNaTabela(!!p?.campeonato && !p.daCarreira); setItem(null); setJogo(null)
  }

  // trocar de item em dois passos: primeiro a tela fica vazia (o jogo e a sala de antes se
  // desmontam, e a sala devolve o carro que ela gravou), só então o item grava as opções dele
  const trocando = tour.vez !== montado
  useEffect(() => {
    if (tour.vez === montado) return
    // quem passa vários itens de uma vez (PageDown repetido) não monta um jogo por item: só o
    // último, depois de uma pausa curta. Criar e destruir um renderer por toque esgotava a
    // GPU do Chrome (a página ficava branca, "precision null"); a tela fica preta enquanto isso
    const espera = window.setTimeout(() => trocarPara(), 350)
    return () => window.clearTimeout(espera)
    function trocarPara() {
      const n = tour.ativo ? ITENS_TOUR[tour.i] : null
      if (n) montarItem(n); else devolverOpcoes()
      setItem(n); setNaTabela(false); setNaCarreira(false)
      setAbertura(n?.abre.tipo === "abertura")
      setJogo(n?.abre.tipo === "jogo" ? { tipo: "livre" } : null)
      setMontado(tour.vez)
      // o endereço acompanha: `?tour` sai (o índice já está salvo) e `?sorteio` só no item do sorteio
      const quer = n?.abre.tipo === "sorteio"
      if (busca.has("tour") || busca.has("sorteio") !== quer) {
        const b = new URLSearchParams(busca)
        b.delete("tour")
        if (quer) b.set("sorteio", ""); else b.delete("sorteio")
        setBusca(b, { replace: true })
      }
    }
  }, [tour.vez, tour.ativo, tour.i, montado, busca, setBusca])
  // recarregou num item já montado e o endereço ainda traz o `?tour`
  useEffect(() => {
    if (trocando || !busca.has("tour")) return
    const b = new URLSearchParams(busca)
    b.delete("tour")
    setBusca(b, { replace: true })
  }, [trocando, busca, setBusca])

  // cada item monta telas novas (`key`): o lobby relê as opções e o jogo nasce do zero
  const tela = () => {
    if (trocando) return <div className="fixed inset-0 bg-black" />
    if (abertura) {
      const fim = () => {
        setAbertura(false)
        // a primeira vez: do filme para a aula (o mergulho já escureceu a tela); senão, o lobby
        if (aulaDepois && !tour.ativo) { setAulaDepois(false); gravarAula("aula"); jogar({ tipo: "aula", parte: "aula" }) }
        else setSaiuDaAbertura(true)
      }
      return <Abertura key={montado} aula={aulaDepois && !tour.ativo} aoFim={fim} />
    }
    if (!jogo && item?.abre.tipo === "sorteio" && busca.has("sorteio")) {
      return <Suspense fallback={<div className="fixed inset-0 bg-black" />}><SalaSorteioDoTour key={montado} /></Suspense>
    }
    if (!jogo) {
      const janela = item?.abre.tipo === "garagem" || item?.abre.tipo === "carreira" ? item.abre.tipo : undefined
      return (
        <Fragment key={montado}>
          <Lobby
            naTabela={naTabela}
            naCarreira={naCarreira}
            abrirJanela={janela}
            aoTour={() => irPara(0)}
            aoProva={(prova) => jogar({ tipo: "prova", prova })}
            aoCorrer={() => jogar({ tipo: "livre" })}
            aoTutorial={() => jogar({ tipo: "tutorial" })}
            aoEscola={() => jogar({ tipo: "escola" })}
            aoArrancada={() => jogar({ tipo: "arrancada" })}
            aoEvento={() => jogar({ tipo: "evento" })}
            aoEtapa={correrEtapa}
            aoDesafioDoDia={(dia) => jogar({ tipo: "prova", prova: dia.prova, dia })}
            aoAbertura={() => { setAulaDepois(false); setAbertura(true) }}
            aoAula={jogarAula}
          />
          <CartaoDesafio aoAceitar={(desafio) => jogar({ tipo: "amigo", desafio })} />
          {/* saindo da abertura: o lobby aparece do preto, com a rua já desenhada por baixo */}
          {saiuDaAbertura && <div className="pointer-events-none fixed inset-0 z-[90] bg-black" style={{ animation: "sai-do-preto 1.3s ease-out forwards" }} onAnimationEnd={() => setSaiuDaAbertura(false)} />}
        </Fragment>
      )
    }
    return (
      <TelaJogo
        key={montado}
        // o passeio do fundo vivo vai como uma "cena" que o jogo conhece (jogo.ts abrirVitrineEm)
        cena={item?.abre.tipo === "jogo" ? (item.abre.passeio ? CENA_PASSEIO : item.abre.cena) : undefined}
        desafio={jogo.tipo === "amigo" ? jogo.desafio : null}
        tutorial={jogo.tipo === "tutorial"}
        escola={jogo.tipo === "escola"}
        arrancada={jogo.tipo === "arrancada"}
        evento={jogo.tipo === "evento"}
        aula={jogo.tipo === "aula" ? jogo.parte : undefined}
        prova={jogo.tipo === "prova" ? jogo.prova : undefined}
        desafioDoDia={jogo.tipo === "prova" ? jogo.dia : undefined}
        aoSeguir={voltar}
        aoVoltar={voltar}
      />
    )
  }
  return (
    <>
      {tela()}
      <BarraDoTour />
    </>
  )
}

const movimentoReduzido = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches
const temDesafioNoEndereco = () => typeof location !== "undefined" && (location.search.includes("desafio=") || location.hash.startsWith("#d="))
