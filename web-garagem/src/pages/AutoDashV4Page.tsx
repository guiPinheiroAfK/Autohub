import { useState } from "react"
import type { Desafio } from "@/game/autodash/v4/online/fantasma-amigo"
import { CartaoDesafio } from "./autodash-v4/CartaoDesafio"
import { Lobby } from "./autodash-v4/Lobby"
import { TelaJogo } from "./autodash-v4/TelaJogo"

/**
 * Protótipo da V4 do AutoDash: física nova e desenho em 3D (ADR 0016). Abre no lobby; o
 * jogo (com o Three.js) só é baixado e criado ao apertar CORRER, e é destruído ao voltar.
 * Um desafio de amigo no endereço (`?desafio=` ou `#d=`) abre o cartão por cima do lobby.
 */
export default function AutoDashV4Page() {
  const [tela, setTela] = useState<"lobby" | "jogo">("lobby")
  const [desafio, setDesafio] = useState<Desafio | null>(null)
  /**
   * Telas especiais: o tutorial de drift (drift-tutorial.ts) abre o jogo no Pátio, com as
   * lições; a arrancada (arrancada.ts), na reta de arrancada contra um rival.
   */
  // o evento (corrida.ts, EVENTO): a corrida que já começa na 4ª volta, com o pneu gasto
  const [especial, setEspecial] = useState<"tutorial" | "arrancada" | "evento" | null>(null)
  const jogar = (e: typeof especial, d: Desafio | null = null) => { setDesafio(d); setEspecial(e); setTela("jogo") }
  return tela === "lobby"
    ? <><Lobby aoCorrer={() => jogar(null)} aoTutorial={() => jogar("tutorial")} aoArrancada={() => jogar("arrancada")} aoEvento={() => jogar("evento")} /><CartaoDesafio aoAceitar={(d) => jogar(null, d)} /></>
    : <TelaJogo desafio={desafio} tutorial={especial === "tutorial"} arrancada={especial === "arrancada"} evento={especial === "evento"} aoVoltar={() => { setDesafio(null); setEspecial(null); setTela("lobby") }} />
}
