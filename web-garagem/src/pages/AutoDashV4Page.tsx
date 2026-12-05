import { useState } from "react"
import { Lobby } from "./autodash-v4/Lobby"
import { TelaJogo } from "./autodash-v4/TelaJogo"

/**
 * Protótipo da V4 do AutoDash: física nova e desenho em 3D (ADR 0016). Abre no lobby; o
 * jogo (com o Three.js) só é baixado e criado ao apertar CORRER, e é destruído ao voltar.
 */
export default function AutoDashV4Page() {
  const [tela, setTela] = useState<"lobby" | "jogo">("lobby")
  return tela === "lobby"
    ? <Lobby aoCorrer={() => setTela("jogo")} />
    : <TelaJogo aoVoltar={() => setTela("lobby")} />
}
