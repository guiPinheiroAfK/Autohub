import { useEffect, useState } from "react"
import { gravar, ler } from "@/game/autodash/v4/salvos"

export type ModoDica = "corrida" | "relogio" | "drift" | "transito" | "arrancada" | "tutorial" | "escola" | "sala"

/** O essencial de cada modo, para quem corre nele pela primeira vez: no teclado e no toque. */
const DICAS: Record<ModoDica, { titulo: string; linhas: string[]; toque?: string[] }> = {
  corrida: {
    titulo: "Corrida",
    linhas: ["Freie antes da curva e acelere na saída.", "R devolve o carro à pista; Esc pausa.", "Encostou num rival? Ele buzina e fica bravo."],
    toque: ["Freie antes da curva e acelere na saída.", "A boia no alto devolve o carro à pista."],
  },
  relogio: {
    titulo: "Contra o relógio",
    linhas: ["O carro transparente é a sua melhor volta.", "L mostra a linha de corrida, com os pontos de freada.", "Cortar caminho ou bater no muro anula a volta."],
    toque: ["O carro transparente é a sua melhor volta.", "Na pausa dá para ligar a linha de corrida."],
  },
  drift: {
    titulo: "Drift",
    linhas: ["Vire, toque o freio de mão e segure no gás.", "Os pontos entram quando o carro endireita.", "3 mostra o piloto de teste fazendo a volta."],
    toque: ["Vire, toque MÃO e segure no GÁS.", "Os pontos entram quando o carro endireita.", "VER mostra o piloto de teste."],
  },
  transito: {
    titulo: "Trânsito",
    linhas: ["Passe raspando e mais rápido: o combo sobe.", "F pisca o farol e H buzina: quem está na frente tenta sair.", "Cones e placas avisam faixa fechada; passar do limite no radar chama a polícia."],
    toque: ["Passe raspando e mais rápido: o combo sobe.", "O raio pisca o farol e o megafone buzina: quem está na frente tenta sair.", "Passar do limite no radar chama a polícia."],
  },
  arrancada: {
    titulo: "Arrancada",
    linhas: ["Antes do estágio, freio e gás juntos fazem o burnout: pneu quente larga melhor.", "Encoste devagar até as luzes do estágio acenderem; passou, dê ré. No estágio, freio e gás seguram o giro; solte o freio na verde.", "Depois da chegada, o freio de mão abre o paraquedas."],
    toque: ["Antes do estágio, FREIO e GÁS juntos fazem o burnout: pneu quente larga melhor.", "Encoste devagar até as luzes do estágio acenderem; passou, dê ré. No estágio, FREIO e GÁS seguram o giro; solte o FREIO na verde.", "Depois da chegada, MÃO abre o paraquedas."],
  },
  escola: { titulo: "Escola de pilotagem", linhas: ["Cada lição repete até passar.", "R volta ao começo da lição."], toque: ["Cada lição repete até passar."] },
  tutorial: { titulo: "Tutorial de drift", linhas: ["Cada lição repete até acertar.", "3 mostra como se faz."], toque: ["Cada lição repete até acertar.", "VER mostra como se faz."] },
  sala: { titulo: "Sala ao vivo", linhas: ["O dono larga quando todos estiverem prontos.", "Seus amigos veem o seu farol e as setas, e ouvem a buzina.", "Aqui a pausa não para a corrida."] },
}

const SEGUNDOS = 9
// no toque o cartão fica no alto do meio, onde estão as luzes da largada: espera elas apagarem
const ESPERA_TOQUE = 5

/** Cartão que aparece uma vez por modo, no começo, sem travar nada (some sozinho). */
export function Dicas({ modo, toque }: { modo: ModoDica; toque: boolean }) {
  const chave = `autodash_v4_dica:${modo}`
  const [vista, setVista] = useState(() => ler(chave) === "1")
  // no toque, a escola, o tutorial e a arrancada já abrem com o cartão deles no alto do meio (a lição,
  // o estágio): o cartão da dica ficava por cima (e não conta como vista, para aparecer no computador)
  const escondida = toque && (modo === "escola" || modo === "tutorial" || modo === "arrancada")
  const [apareceu, setApareceu] = useState(!toque)
  useEffect(() => {
    if (vista || escondida || apareceu) return
    const id = setTimeout(() => setApareceu(true), ESPERA_TOQUE * 1000)
    return () => clearTimeout(id)
  }, [vista, escondida, apareceu])
  useEffect(() => {
    if (vista || escondida || !apareceu) return
    const id = setTimeout(() => { gravar(chave, "1"); setVista(true) }, SEGUNDOS * 1000)
    return () => clearTimeout(id)
  }, [vista, escondida, apareceu, chave])
  if (vista || escondida || !apareceu) return null
  const d = DICAS[modo]
  return (
    <div className={`pointer-events-none absolute left-1/2 -translate-x-1/2 ${toque ? "top-[15%] w-[min(26rem,44%)] px-3 py-2" : "bottom-[3%] w-[min(28rem,46%)] px-4 py-3"} rounded-2xl bg-black/75 text-white`} role="status">
      {/* no toque, menor e mais alto: entre a faixa do tempo e os botões do alto, acima da mensagem do meio */}
      <div className={`font-display font-bold ${toque ? "text-[13px]" : "text-[15px]"}`}>{d.titulo}</div>
      <ul className={`mt-1 space-y-0.5 text-white/85 ${toque ? "text-[11px] leading-snug" : "text-[13px]"}`}>{((toque && d.toque) || d.linhas).map((l) => <li key={l}>{l}</li>)}</ul>
    </div>
  )
}
