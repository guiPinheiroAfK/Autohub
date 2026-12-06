import { useMemo } from "react"
import { CARROS } from "@/game/autodash/v4/carros"
import { metasDoCarro, quadroDeRecordes, tempo } from "@/game/autodash/v4/lobby"
import { PISTAS } from "@/game/autodash/v4/pista"
import { Bolinha } from "./Bolinha"
import { Janela } from "./Janela"

/** Quadro de recordes (neste navegador): variante × pista, com a medalha e as três metas de cada carro. */
export function Recordes({ aoFechar }: { aoFechar: () => void }) {
  const linhas = useMemo(() => quadroDeRecordes(), [])
  return (
    <Janela titulo="Recordes neste navegador" aoFechar={aoFechar} className="w-[min(56rem,94vw)]">
      <table className="w-full text-[13px]">
        <thead>
          <tr className="text-left text-[11px] uppercase tracking-[0.1em] text-faint-foreground">
            <th className="pb-2 font-semibold">Carro · asa</th>
            {PISTAS.map((p) => <th key={p.id} className="pb-2 text-right font-semibold">{p.nome}</th>)}
          </tr>
        </thead>
        {CARROS.map((c) => {
          const metas = metasDoCarro(c.id)
          return (
            <tbody key={c.id} className="border-t border-border">
              {linhas.filter((l) => l.variante.carro === c).map((l) => (
                <tr key={l.variante.idFisica}>
                  <td className="py-1 pr-3">
                    <span className="font-display font-semibold">{c.nome}</span>
                    {l.variante.acerto && <span className="text-muted-foreground"> · {l.variante.acerto.nome}</span>}
                  </td>
                  {l.tempos.map((t, i) => (
                    <td key={i} className="py-1 text-right tabular-nums">
                      {t.tempo === null ? <span className="text-faint-foreground">—</span> : (
                        <span className="inline-flex items-center gap-1.5">
                          {tempo(t.tempo)} <Bolinha medalha={t.medalha} />
                          <span className="sr-only">{t.medalha ?? "sem medalha"}</span>
                        </span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
              <tr className="text-[12px] text-muted-foreground">
                <td className="pb-2 pr-3">metas do {c.nome}</td>
                {metas.map((m, i) => (
                  <td key={i} className="pb-2 text-right tabular-nums">
                    {m ? (["ouro", "prata", "bronze"] as const).map((k) => (
                      <span key={k} className="ml-2 inline-flex items-center gap-1"><Bolinha medalha={k} />{tempo(m[k])}</span>
                    )) : "—"}
                  </td>
                ))}
              </tr>
            </tbody>
          )
        })}
      </table>
      <p className="mt-3 text-[12px] text-muted-foreground">
        O recorde é a melhor volta válida, a do fantasma. As medalhas são por carro e por pista, calibradas na asa
        de fábrica; as outras asas empatam na média das pistas.
      </p>
    </Janela>
  )
}
