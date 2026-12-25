import { ESTACOES, TEMPOS, ajustarClima } from "@/game/autodash/v4/clima"
import { HORAS } from "@/game/autodash/v4/hora"
import { HORA_FIXA, INTERIORES, type NomeAmbiente } from "@/game/autodash/v4/pista"
import { OPCAO_COMPACTA, Seletor } from "../Seletor"
import type { DoLobby } from "./modos"

/** Por que a hora não muda, nas pistas de hora fixa. */
const POR_QUE_HORA: Partial<Record<NomeAmbiente, string>> = {
  porto: "A Rua do Porto é sempre à noite.",
  cidade: "O Circuito do Centro é sempre à noite.",
  quarto: "O quarto é de noite, com o abajur aceso.",
  subsolo: "No subsolo a luz é sempre a dos tubos do teto.",
}

/**
 * Hora e névoa só mudam o desenho; a estação pinta o cenário; chuva e neve pegam menos.
 * `ambiente`: o da pista escolhida (fora dos modos de pista, nenhum). Num interior (estudo 19)
 * não há céu: só a hora aparece, travada; tempo, estação e névoa somem.
 */
export function PainelClima({ e, mudar, ambiente }: Pick<DoLobby, "e" | "mudar"> & { ambiente?: NomeAmbiente }) {
  const fixa = ambiente && HORA_FIXA.has(ambiente) ? POR_QUE_HORA[ambiente] ?? "Esta pista tem hora fixa." : undefined
  const dentro = !!ambiente && INTERIORES.has(ambiente)
  const dica = e.tempo === "chuva" || e.tempo === "neve" || e.tempo === "instavel" ? `${TEMPOS.find((x) => x.id === e.tempo)!.dica} Recorde e fantasma à parte.` : undefined
  return (
    <>
      <Seletor
        nome="Hora" valor={e.hora} aoMudar={(v) => mudar({ hora: v })} classeOpcao={OPCAO_COMPACTA}
        opcoes={HORAS.map((h) => ({ valor: h.id, rotulo: h.nome }))}
        desligado={fixa}
      />
      {dentro ? (
        <p className="text-xs text-muted-foreground">Pista coberta: não chove, não neva e não tem névoa nem estação. A escolha fica guardada para as outras pistas.</p>
      ) : (
        <>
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
      )}
    </>
  )
}
