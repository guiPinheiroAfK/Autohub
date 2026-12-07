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
  /** O tutorial de drift (drift-tutorial.ts) abre o jogo no Pátio, com as lições. */
  const [tutorial, setTutorial] = useState(false)
  return tela === "lobby"
    ? <><Lobby aoCorrer={() => { setDesafio(null); setTutorial(false); setTela("jogo") }} aoTutorial={() => { setDesafio(null); setTutorial(true); setTela("jogo") }} /><CartaoDesafio aoAceitar={(d) => { setDesafio(d); setTutorial(false); setTela("jogo") }} /></>
    : <TelaJogo desafio={desafio} tutorial={tutorial} aoVoltar={() => { setDesafio(null); setTutorial(false); setTela("lobby") }} />
}
