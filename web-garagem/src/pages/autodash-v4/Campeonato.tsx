import { type CSSProperties, useState } from "react"
import { CloudRain, Flag, Trophy } from "lucide-react"
import {
  type Campeonato as Copa3D, COPAS, acabou, chaveTrofeu, copaDe, gravarCampeonato, lerCampeonato, lerTrofeus, novoCampeonato, pontosDaEtapa, posicaoFinal, tabela,
} from "@/game/autodash/v4/campeonato"
import { CARROS } from "@/game/autodash/v4/carros"
import type { Escolhas } from "@/game/autodash/v4/lobby"
import { PISTAS } from "@/game/autodash/v4/pista"
import { NIVEIS, NOME_NIVEL, type Nivel } from "@/game/autodash/v4/ritmo"
import { QUANTOS_RIVAIS, type QuantosRivais } from "@/game/autodash/v4/rivais"
import { cn } from "@/lib/utils"
import { Janela } from "./Janela"
import { BOTAO_FORTE, BOTAO_LEVE } from "./estilo"
import { OPCAO_COMPACTA, Seletor } from "./Seletor"

const COR_TROFEU = ["", "text-amber-400", "text-zinc-300", "text-amber-700"]
const nomePista = (id: string) => PISTAS.find((p) => p.id === id)?.nome ?? id

/** O campeonato: escolher a copa, ver a tabela entre as etapas e o troféu no fim. */
export function Campeonato({ escolhas, aoCorrer, aoFechar }: { escolhas: Escolhas; aoCorrer: () => void; aoFechar: () => void }) {
  const [copa, setCopa] = useState(lerCampeonato)
  const troca = (c: Copa3D | null) => { gravarCampeonato(c); setCopa(c) }
  return (
    <Janela titulo={copa ? copaDe(copa).nome : "Campeonato"} aoFechar={aoFechar} className="w-[min(44rem,94vw)]">
      {copa ? <Andamento copa={copa} aoCorrer={aoCorrer} aoLargar={() => troca(null)} /> : <Nova escolhas={escolhas} aoComecar={troca} />}
    </Janela>
  )
}

function Nova({ escolhas: e, aoComecar }: { escolhas: Escolhas; aoComecar: (c: Copa3D) => void }) {
  const [id, setId] = useState(COPAS[0].id)
  const [nivel, setNivel] = useState<Nivel>(e.rivais ?? "pareo")
  const [quantos, setQuantos] = useState<QuantosRivais>(e.quantos)
  const [classificacao, setClassificacao] = useState(false)
  const [trofeus] = useState(lerTrofeus)
  const carro = CARROS.find((c) => c.id === e.carro) ?? CARROS[0]
  return (
    <div className="flex flex-col gap-4">
      <div role="radiogroup" aria-label="Copa" className="grid gap-2 sm:grid-cols-3">
        {COPAS.map((c) => {
          const pos = trofeus[chaveTrofeu(c.id, nivel)], ativa = c.id === id
          return (
            <button
              key={c.id} type="button" role="radio" aria-checked={ativa} onClick={() => setId(c.id)}
              className={cn("flex flex-col items-start gap-1 rounded-xl border p-3 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-red-500", ativa ? "border-red-500/60 bg-red-500/10" : "border-border bg-surface hover:border-border-strong")}
            >
              <span className="flex w-full items-center justify-between font-display text-[15px] font-bold">{c.nome}<Trophy className={cn("size-4", COR_TROFEU[pos] || "text-faint-foreground")} aria-label={pos ? `melhor: ${pos}º` : "sem troféu"} /></span>
              <span className="text-[12px] text-muted-foreground">{c.resumo}</span>
              <span className="text-[12px] leading-snug text-muted-foreground">{c.etapas.map((x) => nomePista(x.pista)).join(" · ")}</span>
            </button>
          )
        })}
      </div>
      <Seletor nome="Rivais" valor={nivel} aoMudar={setNivel} opcoes={NIVEIS.map((n) => ({ valor: n, rotulo: NOME_NIVEL[n] }))} classeOpcao={OPCAO_COMPACTA} />
      <Seletor nome="Quantos" valor={quantos} aoMudar={setQuantos} opcoes={QUANTOS_RIVAIS.map((n) => ({ valor: n, rotulo: String(n) }))} classeOpcao={OPCAO_COMPACTA} />
      <Seletor
        nome="Grade" valor={classificacao} aoMudar={setClassificacao} classeOpcao={OPCAO_COMPACTA}
        opcoes={[{ valor: false, rotulo: "Invertida" }, { valor: true, rotulo: "Classificação" }]}
        dica={classificacao ? "A sua melhor volta decide de onde você larga, em cada etapa." : "Quem lidera a tabela larga atrás de todos. Vai direto para a corrida."}
      />
      <p className="text-[13px] text-muted-foreground">Você corre a copa inteira de <b className="text-foreground">{carro.nome}</b> (o carro e o acerto escolhidos no lobby). Pontos: 25, 18, 15, 12, 10, 8…</p>
      <button type="button" data-foco onClick={() => aoComecar(novoCampeonato({ copa: id, carro: carro.id, acerto: e.acerto, nivel, quantos, classificacao, semente: Math.floor(Math.random() * 2 ** 31) }))} className={cn(BOTAO_FORTE, "justify-center")}>
        COMEÇAR A COPA
      </button>
    </div>
  )
}

function Andamento({ copa: c, aoCorrer, aoLargar }: { copa: Copa3D; aoCorrer: () => void; aoLargar: () => void }) {
  const [certeza, setCerteza] = useState(false)
  const feitas = c.resultados.length, etapas = copaDe(c).etapas, linhas = tabela(c), pos = posicaoFinal(c), fim = acabou(c)
  const ultimos = feitas ? pontosDaEtapa(c, feitas - 1) : null
  // de onde cada um veio na tabela da etapa anterior: a linha desliza até o lugar novo
  const antes = feitas > 1 ? tabela({ ...c, resultados: c.resultados.slice(0, -1) }).map((l) => l.nome) : null
  return (
    <div className="flex flex-col gap-4">
      {pos !== null && (
        <div className="flex flex-col items-center gap-1 rounded-2xl border border-border bg-surface-2 py-5 text-center">
          <Trophy className={cn("animate-medalha size-14", COR_TROFEU[pos] || "text-faint-foreground")} />
          <div className="font-display text-2xl font-bold">{pos === 1 ? "Campeão!" : `${pos}º lugar`}</div>
          <div className="text-[13px] text-muted-foreground">{linhas.find((l) => l.eu)?.pontos} pontos em {etapas.length} etapas · rivais {NOME_NIVEL[c.nivel].toLowerCase()}</div>
        </div>
      )}
      <ol className="flex flex-wrap gap-2">
        {etapas.map((e, k) => {
          const i = c.resultados[k]?.ordem.findIndex((x) => x.nome === linhas.find((l) => l.eu)?.nome) ?? -1
          return (
            <li key={k} className={cn("flex min-w-32 flex-1 flex-col gap-0.5 rounded-xl border px-3 py-2 text-[12px]", k === feitas ? "border-red-500/60 bg-red-500/10" : "border-border bg-surface")}>
              <span className="flex items-center justify-between gap-2 text-faint-foreground">Etapa {k + 1}{e.tempo === "chuva" && <CloudRain className="size-3.5" aria-label="chuva" />}</span>
              <span className="font-display text-[13px] font-bold leading-tight">{nomePista(e.pista)}</span>
              <span className="text-muted-foreground">{i >= 0 ? (c.resultados[k].ordem[i].fora ? "abandonou" : `chegou em ${i + 1}º`) : `${e.voltas} voltas`}</span>
            </li>
          )
        })}
      </ol>
      <table className="w-full text-[13px] tabular-nums">
        <thead>
          <tr className="text-left text-[11px] uppercase tracking-[0.1em] text-faint-foreground">
            <th className="w-8 pb-1.5 font-semibold">#</th><th className="pb-1.5 font-semibold">Piloto</th><th className="pb-1.5 text-right font-semibold">Vitórias</th><th className="pb-1.5 text-right font-semibold">Pontos</th>
          </tr>
        </thead>
        <tbody key={feitas}>
          {linhas.map((l, k) => {
            const de = antes ? antes.indexOf(l.nome) - k : 0, ganhou = ultimos?.get(l.nome) ?? 0
            return (
              <tr key={l.nome} className={cn("animate-linha border-t border-border", l.eu && "bg-amber-400/10 font-semibold")} style={{ "--de": de } as CSSProperties}>
                <td className="py-1.5 pl-1">{k + 1}</td>
                <td className="py-1.5">{l.nome}{de !== 0 && <span className={cn("ml-2 text-[11px]", de > 0 ? "text-green" : "text-red-400")}>{de > 0 ? `▲${de}` : `▼${-de}`}</span>}</td>
                <td className="py-1.5 text-right">{l.vitorias || "—"}</td>
                <td className="py-1.5 pr-1 text-right">{ultimos && <span className="mr-2 text-[11px] font-normal text-muted-foreground">+{ganhou}</span>}{l.pontos}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <div className="flex flex-wrap justify-end gap-2">
        {fim
          ? <button type="button" data-foco onClick={aoLargar} className={BOTAO_FORTE}><Trophy className="size-4" /> Nova copa</button>
          : <>
            <button type="button" onClick={() => (certeza ? aoLargar() : setCerteza(true))} className={BOTAO_LEVE}>{certeza ? "Largar mesmo? Perde a copa" : "Desistir da copa"}</button>
            <button type="button" data-foco onClick={aoCorrer} className={BOTAO_FORTE}><Flag className="size-4" /> Correr a etapa {feitas + 1}</button>
          </>}
      </div>
    </div>
  )
}
