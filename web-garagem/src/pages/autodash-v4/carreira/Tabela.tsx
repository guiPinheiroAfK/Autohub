import { Flame, Trophy } from "lucide-react"
import { type Carreira, type Retrospectiva as Retro, reais } from "@/game/autodash/v4/carreira"
import { tabelaDaTemporada } from "@/game/autodash/v4/carreira-eventos"
import { JEITO_DA_PERSONALIDADE, PERSONAS, arquirrival, corDoRival, equipeDoRival, personaDe } from "@/game/autodash/v4/carreira-rivais"
import { anoDa, tituloDoNivel } from "@/game/autodash/v4/carreira-temporada"
import { CARROS, type Classe } from "@/game/autodash/v4/carros"
import { tempoCorrida } from "@/game/autodash/v4/corrida"
import { PISTAS } from "@/game/autodash/v4/pista"
import { cn } from "@/lib/utils"
import { BOTAO_FORTE } from "../estilo"
import { Caixa } from "./comum"
import { TOQUE, css } from "./hub"

const nomeCarro = (id?: string) => CARROS.find((x) => x.id === id)?.nome ?? ""
const nomeDe = (id: string) => (id === "VOCÊ" ? "Você" : personaDe(id)?.nome ?? id)

/** A tabela da temporada e os rivais: personalidade, carro, cor, frase e o placar contra você. */
export function Tabela({ c }: { c: Carreira }) {
  const t = tabelaDaTemporada(c), arqui = arquirrival(c)
  const classe: Classe = CARROS.find((x) => x.id === c.atual)?.classe ?? "rua"
  return (
    <div className="flex flex-col gap-3">
      <Caixa titulo={`Tabela da temporada ${c.temporada}`}>
        {t.length <= 1 && !t[0]?.pontos ? <p className="text-[13px] text-muted-foreground">A tabela começa na primeira corrida.</p> : (
          <table className="w-full text-[13px] tabular-nums">
            <thead><tr className="text-left text-[11px] uppercase tracking-[0.1em] text-faint-foreground"><th className="w-8 pb-1">#</th><th className="pb-1">Piloto</th><th className="pb-1 text-right">Pontos</th></tr></thead>
            <tbody>
              {t.map((l, k) => (
                <tr key={l.nome} className={cn("border-t border-border", l.eu && "bg-amber-400/10 font-semibold")}>
                  <td className="py-1.5 pl-1">{k + 1}</td>
                  <td className="py-1.5">{nomeDe(l.nome)}{l.nome === arqui && <span className="ml-2 text-[11px] font-semibold text-red-400">arquirrival</span>}</td>
                  <td className="py-1.5 pr-1 text-right">{l.pontos}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Caixa>
      <Caixa titulo="Os rivais">
        <div className="grid gap-2 sm:grid-cols-2">
          {PERSONAS.map((p) => {
            const x = c.placar[p.id], eh = p.id === arqui
            return (
              <article key={p.id} className={cn("flex flex-col gap-1 rounded-xl border p-3", eh ? "border-red-500/50 bg-red-500/5" : "border-border bg-surface")}>
                <div className="flex items-center gap-2">
                  <span className="size-3 shrink-0 rounded-full ring-1 ring-white/20" style={{ background: css(corDoRival(p.id)) }} aria-hidden />
                  <span className="font-display text-[14px] font-bold">{p.nome}</span>
                  <span className="text-[12px] text-muted-foreground">“{p.apelido}”</span>
                  {eh && <Flame className="ml-auto size-4 text-red-400" role="img" aria-label="arquirrival" />}
                </div>
                <p className="text-[12px] text-muted-foreground"><b className="text-foreground">{p.personalidade}</b>: {JEITO_DA_PERSONALIDADE[p.personalidade]}. {equipeDoRival(p.id) ?? ""} · {nomeCarro(p.carros[classe])}</p>
                <p className="text-[12px] italic text-muted-foreground">“{p.frase}”</p>
                {x && <p className="text-[12px] tabular-nums">Na sua frente {x.ganhou}× · atrás {x.perdeu}×</p>}
              </article>
            )
          })}
        </div>
      </Caixa>
    </div>
  )
}

/** A retrospectiva de uma temporada (no fim dela e no histórico). */
export function Retrospectiva({ r, aoSeguir }: { r: Retro; aoSeguir?: () => void }) {
  const pista = PISTAS.find((p) => p.id === r.melhorVolta?.pista)?.nome
  const itens: [string, string][] = [
    ["Provas", String(r.provas)], ["Vitórias", String(r.vitorias)], ["Pódios", String(r.podios)], ["Ultrapassagens", String(r.ultrapassagens)],
    ["Dinheiro ganho", reais(r.ganho)], ["Reputação", `+${r.xp} XP · nível ${r.nivel} (${tituloDoNivel(r.nivel)})`],
    ["Melhor volta", r.melhorVolta ? `${tempoCorrida(r.melhorVolta.tempo)} no ${pista ?? r.melhorVolta.pista}` : "—"],
    ["Arquirrival", r.arqui ? nomeDe(r.arqui) : "ninguém"],
  ]
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col items-center gap-1 rounded-2xl border border-border bg-surface-2 py-5 text-center">
        <Trophy className={cn("animate-medalha size-14", r.lugar === 1 ? "text-amber-400" : r.lugar === 2 ? "text-zinc-300" : r.lugar === 3 ? "text-amber-700" : "text-faint-foreground")} />
        <div className="font-display text-2xl font-bold">Temporada {r.temporada} · {anoDa(r.temporada)}</div>
        <div className="text-[13px] text-muted-foreground">{r.lugar === 1 ? "Campeão do ano" : `${r.lugar}º na tabela · campeão: ${nomeDe(r.campeao)}`}</div>
      </div>
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {itens.map(([k, v]) => (
          <div key={k} className="rounded-xl border border-border bg-surface px-3 py-2">
            <dt className="text-[11px] uppercase tracking-[0.1em] text-faint-foreground">{k}</dt>
            <dd className="font-display text-[14px] font-bold tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
      {aoSeguir && <button type="button" data-foco onClick={aoSeguir} className={cn(BOTAO_FORTE, TOQUE, "justify-center")}>COMEÇAR A TEMPORADA {r.temporada + 1}</button>}
    </div>
  )
}

/** As temporadas que já fecharam. */
export function Historico({ c }: { c: Carreira }) {
  if (!c.historico.length) return <p className="text-[13px] text-muted-foreground">A primeira temporada ainda não fechou.</p>
  return <div className="flex flex-col gap-4">{c.historico.map((r) => <Retrospectiva key={r.temporada} r={r} />)}</div>
}
