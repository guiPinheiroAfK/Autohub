import { Paintbrush } from "lucide-react"
import { hex } from "@/game/autodash/v4/lobby"
import { PINTURAS } from "@/game/autodash/v4/visual"
import { BOTAO_LEVE } from "../estilo"
import { FichaCarro } from "../FichaCarro"
import { OPCAO_COMPACTA, Seletor } from "../Seletor"
import type { DoLobby } from "./modos"

interface Props extends DoLobby { pintura: number; aoPintar: (i: number) => void; aoGaragem: () => void }

/** A ficha do carro escolhido, o acerto da asa e a cor; o resto da aparência é na garagem. */
export function PainelCarro({ e, mudar, carro, pintura, aoPintar, aoGaragem }: Props) {
  const acerto = carro.acertos.find((a) => a.id === e.acerto) ?? carro.acertos[0]
  return (
    <>
      <FichaCarro carro={carro} className="px-1" />
      <Seletor
        nome="Acerto" valor={acerto.id} aoMudar={(v) => mudar({ acerto: v })} classeOpcao={OPCAO_COMPACTA} dica={acerto.resumo}
        opcoes={carro.acertos.map((a) => ({ valor: a.id, rotulo: a.nome, titulo: a.resumo }))}
      />
      <Seletor
        nome="Pintura" valor={pintura} aoMudar={aoPintar} classeOpcao="rounded-full p-[3px]" dica={PINTURAS[pintura]?.nome}
        opcoes={PINTURAS.map((p, i) => ({
          valor: i,
          titulo: p.nome,
          rotulo: <span className="block size-5 rounded-full border border-black/30" style={{ background: hex(p.corpo), boxShadow: `inset -5px -5px 0 ${hex(p.detalhe)}` }}><span className="sr-only">{p.nome}</span></span>,
        }))}
      />
      <button type="button" data-linha onClick={aoGaragem} className={`${BOTAO_LEVE} self-start`}>
        <Paintbrush className="size-4" /> Rodas, aerofólio, kit e adesivos na Garagem
      </button>
    </>
  )
}
