import { ESTACOES, TEMPOS, ajustarClima } from "@/game/autodash/v4/clima"
import { HORAS } from "@/game/autodash/v4/hora"
import { OPCAO_COMPACTA, Seletor } from "../Seletor"
import type { DoLobby } from "./modos"

/** Hora e névoa só mudam o desenho; a estação pinta o cenário; chuva e neve pegam menos. */
export function PainelClima({ e, mudar, sempreNoite }: Pick<DoLobby, "e" | "mudar"> & { sempreNoite: boolean }) {
  const dica = e.tempo === "chuva" || e.tempo === "neve" || e.tempo === "instavel" ? `${TEMPOS.find((x) => x.id === e.tempo)!.dica} Recorde e fantasma à parte.` : undefined
  return (
    <>
      <Seletor
        nome="Hora" valor={e.hora} aoMudar={(v) => mudar({ hora: v })} classeOpcao={OPCAO_COMPACTA}
        opcoes={HORAS.map((h) => ({ valor: h.id, rotulo: h.nome }))}
        desligado={sempreNoite ? "A Rua do Porto é sempre à noite." : undefined}
      />
      <Seletor
        nome="Tempo" valor={e.tempo} aoMudar={(v) => mudar(ajustarClima(e, { tempo: v }))} classeOpcao={OPCAO_COMPACTA} dica={dica}
        opcoes={TEMPOS.map((x) => ({ valor: x.id, rotulo: x.nome, titulo: x.dica }))}
      />
      <Seletor
        nome="Estação" valor={e.tempo === "neve" ? "inverno" : e.estacao} aoMudar={(v) => mudar(ajustarClima(e, { estacao: v }))} classeOpcao={OPCAO_COMPACTA}
        opcoes={ESTACOES.map((x) => ({ valor: x.id, rotulo: x.nome }))}
      />
      <Seletor
        nome="Névoa" valor={e.nevoa} aoMudar={(v) => mudar({ nevoa: v })} classeOpcao={OPCAO_COMPACTA}
        opcoes={[{ valor: false, rotulo: "Sem névoa" }, { valor: true, rotulo: "Névoa leve" }]}
        dica={e.nevoa ? "O fim das retas some na névoa; a física não muda." : undefined}
      />
    </>
  )
}
