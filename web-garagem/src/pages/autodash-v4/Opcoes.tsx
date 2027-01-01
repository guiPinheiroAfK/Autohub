import { type ReactNode, useState } from "react"
import { type Opcoes as O, gravarOpcoes, lerOpcoes } from "@/game/autodash/v4/opcoes"
import { SeletorNeon } from "./estilo"
import { PainelOpcoes } from "./opcoes/PainelOpcoes"

/** Avisa quem toca (a música do lobby) que as opções mudaram, para o volume acompanhar na hora. */
export const OPCOES_MUDARAM = "autodash-v4-opcoes"

/** Gráficos, som, controles e acessibilidade em abas (opcoes/PainelOpcoes.tsx). */
export function CamposOpcoes({ o, aoMudar, toque, extras, className }: { o: O; aoMudar: (m: Partial<O>) => void; toque: boolean; extras?: { controles?: ReactNode; rodape?: ReactNode; dev?: ReactNode }; className?: string }) {
  return <PainelOpcoes o={o} aoMudar={aoMudar} toque={toque} contexto="lobby" extras={extras} className={className} />
}

/** As mesmas opções fora da corrida (janela "Configurações" do lobby). */
export function OpcoesDoAparelho({ toque, controles, rodape, dev, className }: { toque: boolean; controles?: ReactNode; rodape?: ReactNode; dev?: ReactNode; className?: string }) {
  const [o, setO] = useState<O>(lerOpcoes)
  // no lobby, o acento ciano do lobby (dono, 26/12: "essas opções em vermelho com lobby roxo"); na pausa, o vermelho
  return (
    <SeletorNeon.Provider value={true}>
      <CamposOpcoes o={o} toque={toque} extras={{ controles, rodape, dev }} className={className} aoMudar={(m) => { const n = { ...o, ...m }; setO(n); gravarOpcoes(n); dispatchEvent(new Event(OPCOES_MUDARAM)) }} />
    </SeletorNeon.Provider>
  )
}
