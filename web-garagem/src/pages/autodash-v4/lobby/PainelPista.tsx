import { NOME_REGRA_DRS, REGRAS_DRS } from "@/game/autodash/v4/drs"
import { useMemo } from "react"
import { CORRIDA, VOLTAS_CORRIDA } from "@/game/autodash/v4/corrida"
import { NOME_TRASEIRA, PISTA_PARQUE, TRASEIRAS } from "@/game/autodash/v4/drift"
import { cartao, km, miniatura, recordeDrift, tempo } from "@/game/autodash/v4/lobby"
import type { PistaDef } from "@/game/autodash/v4/pista"
import { COMPOSTOS, LISTA_COMPOSTOS, compostoDoTempo } from "@/game/autodash/v4/pneus"
import { POSICOES_LARGADA, QUANTOS_RIVAIS } from "@/game/autodash/v4/rivais"
import { NIVEIS, NOME_NIVEL, type Nivel } from "@/game/autodash/v4/ritmo"
import { cn } from "@/lib/utils"
import { Bolinha } from "../Bolinha"
import { OPCAO_COMPACTA, Seletor } from "../Seletor"
import { vizinho } from "./linhas"
import type { DoLobby } from "./modos"
import { SeletorDano } from "./SeletorDano"

const AMBIENTE: Record<string, string> = { dia: "dia claro", serra: "morro · tarde", porto: "rua · noite", litoral: "praia · pôr do sol", sertao: "sertão · sol a pino" }
const NOME_LARGADA = { sorteio: "Sorteio", pole: "Pole", meio: "Meio", ultimo: "Último" } as const
const DICA_TRASEIRA = {
  presa: "Segura mais: sai de lado só com o freio de mão e gás firme. Para quem já pegou o jeito.",
  media: "O meio-termo, bom para começar: sai de lado no freio de mão e segura no gás.",
  solta: "Sai de lado com pouco; segurar é com você.",
} as const

interface Props extends DoLobby {
  lista: readonly PistaDef[]
  pista: PistaDef
  aoPista: (id: string) => void
  /** O nível da Corrida, lembrado enquanto o modo é outro (no relógio `rivais` é null). */
  nivel: Nivel
  aoEvento: () => void
}

/** Os modos que correm numa pista: a escolha dela, o recorde e as opções do modo. */
export function PainelPista({ e, mudar, carro, lista, pista, aoPista, nivel, aoEvento }: Props) {
  const desenhos = useMemo(() => lista.map((def) => ({ def, mini: miniatura(def) })), [lista])
  return (
    <>
      <div
        role="radiogroup" aria-label="Pista" tabIndex={0} data-linha
        onKeyDown={(ev) => { const p = vizinho(ev, lista, pista); if (p) aoPista(p.id) }}
        className="grid shrink-0 grid-cols-3 gap-1.5 rounded-xl outline-none ring-offset-2 ring-offset-background focus-visible:ring-2 focus-visible:ring-red-500"
      >
        {desenhos.map(({ def, mini }) => {
          const ativa = def.id === pista.id
          return (
            <button
              key={def.id} type="button" role="radio" aria-checked={ativa} tabIndex={-1}
              onClick={() => aoPista(def.id)}
              className={cn("flex flex-col items-center gap-1 rounded-lg border p-2 text-center", ativa ? "border-red-500/70 bg-red-500/15" : "border-border bg-surface hover:border-border-strong")}
            >
              <svg viewBox={`-60 -60 ${mini.largura + 120} ${mini.altura + 120}`} className="h-10 w-full" aria-hidden>
                <path d={mini.caminho} fill="none" stroke={ativa ? "#ef4444" : "var(--muted-foreground)"} strokeWidth={Math.max(mini.largura, mini.altura) / 36} strokeLinejoin="round" />
              </svg>
              <span className="font-display text-[11px] font-bold leading-tight">{def.nome}</span>
            </button>
          )
        })}
      </div>
      <SobrePista pista={pista} carro={carro} />
      {e.modo === "corrida" && <OpcoesCorrida e={e} mudar={mudar} nivel={nivel} aoEvento={aoEvento} />}
      {e.modo === "drift" && (
        <>
          <RecordeDrift pista={pista.id} carro={carro.id} dano={e.dano} />
          <Seletor
            nome="Traseira" valor={e.traseira} aoMudar={(v) => mudar({ traseira: v })}
            opcoes={TRASEIRAS.map((t) => ({ valor: t, rotulo: NOME_TRASEIRA[t] }))}
            classeOpcao={OPCAO_COMPACTA} dica={DICA_TRASEIRA[e.traseira]}
          />
          {/* o dano só é escolha no drift: na corrida com voltas vale sempre, e contra o relógio nunca */}
          <SeletorDano valor={e.dano} aoMudar={(v) => mudar({ dano: v })} dica={e.dano ? "O muro amassa o carro; se ele quebrar, a prova acaba. Recorde separado." : undefined} />
        </>
      )}
    </>
  )
}

function RecordeDrift({ pista, carro, dano }: { pista: string; carro: string; dano: boolean }) {
  const r = useMemo(() => recordeDrift(pista, carro, dano), [pista, carro, dano])
  return <p className="px-1 text-[12px] text-muted-foreground">{r === null ? "Nenhuma prova de drift aqui com este carro ainda." : <>Recorde de drift: <b className="tabular-nums text-foreground">{r.toLocaleString("pt-BR")}</b> pontos</>}</p>
}

/** A pista escolhida em uma ou duas linhas: medidas, o recorde do carro e a próxima medalha. */
function SobrePista({ pista, carro }: Pick<Props, "pista" | "carro">) {
  const mini = useMemo(() => miniatura(pista), [pista]), info = useMemo(() => cartao(pista.id, carro.id), [pista, carro])
  return (
    <div className="flex flex-col gap-0.5 px-1 text-[12px] tabular-nums text-muted-foreground">
      <span>{km(mini.comprimento)} · {AMBIENTE[pista.ambiente ?? "dia"] ?? pista.ambiente}{mini.desnivel > 1 ? ` · ${Math.round(mini.desnivel)} m de desnível` : " · plana"}</span>
      {pista.id === PISTA_PARQUE.id ? <span>26 m de asfalto e 14 m de escape, sem rivais nem metas de volta</span> : (
        <span className="flex flex-wrap items-center gap-x-3">
          <span className="flex items-center gap-1.5">
            <Bolinha medalha={info.tem} />
            {info.melhor === null ? <>sem volta com o {carro.nome}</> : <span><b className="text-foreground">{tempo(info.melhor)}</b>{info.tem && ` · ${info.tem}`}{info.com && ` · ${info.com}`}</span>}
          </span>
          <span>
            {info.proxima && info.alvo !== null
              ? <>meta {info.proxima} {tempo(info.alvo)}{info.falta !== null && <>, faltam {info.falta.toFixed(2).replace(".", ",")} s</>}</>
              : info.tem === "ouro" ? "ouro: o piloto automático ficou para trás" : "sem metas para este carro"}
          </span>
        </span>
      )}
    </div>
  )
}

function OpcoesCorrida({ e, mudar, nivel, aoEvento }: Pick<Props, "e" | "mudar" | "nivel" | "aoEvento">) {
  return (
    <>
      <Seletor
        nome="Rivais" valor={e.rivais ?? nivel} aoMudar={(v) => mudar({ rivais: v })} classeOpcao={OPCAO_COMPACTA}
        opcoes={NIVEIS.map((n) => ({ valor: n, rotulo: NOME_NIVEL[n] }))}
      />
      <Seletor
        nome="Quantos" valor={e.quantos} aoMudar={(v) => mudar({ quantos: v })} classeOpcao={OPCAO_COMPACTA}
        opcoes={QUANTOS_RIVAIS.map((n) => ({ valor: n, rotulo: String(n) }))}
      />
      <Seletor
        nome="Voltas" valor={e.voltas} aoMudar={(v) => mudar({ voltas: v })} classeOpcao={OPCAO_COMPACTA}
        opcoes={VOLTAS_CORRIDA.map((n) => ({ valor: n, rotulo: n ? String(n) : "Livre" }))}
        dica={e.voltas
          ? `Antes, ${Math.floor(CORRIDA.tempoClass / 60)} min ${CORRIDA.tempoClass % 60} s sozinho valem a classificação. Cada corte de caminho soma ${CORRIDA.penalidade} s.`
          : "Sem fim: os rivais andam enquanto você quiser."}
      />
      {e.voltas > 0 ? (
        <Seletor
          nome="Pneu" valor={e.pneu} aoMudar={(v) => mudar({ pneu: v })} classeOpcao={OPCAO_COMPACTA}
          opcoes={[{ valor: "auto" as const, rotulo: "Engenheiro" }, ...LISTA_COMPOSTOS.map((c) => ({ valor: c, rotulo: COMPOSTOS[c].nome }))]}
          dica={`${e.pneu === "auto" ? `Larga de ${COMPOSTOS[compostoDoTempo(e.tempo, e.voltas)].nome.toLowerCase()}, pelo tempo e pelas voltas.` : COMPOSTOS[e.pneu].dica} O pneu gasta: troque no box, depois da linha (tecla 4 escolhe).`}
        />
      ) : (
        <Seletor
          nome="Largada" valor={e.largada} aoMudar={(v) => mudar({ largada: v })} classeOpcao={OPCAO_COMPACTA}
          opcoes={POSICOES_LARGADA.map((p) => ({ valor: p, rotulo: NOME_LARGADA[p] }))}
        />
      )}
      {e.voltas > 0 && (
        <Seletor
          nome="Classificação" valor={e.classificacao} aoMudar={(v) => mudar({ classificacao: v })} classeOpcao={OPCAO_COMPACTA}
          opcoes={[{ valor: true, rotulo: "Com" }, { valor: false, rotulo: "Sem" }]}
          dica={e.classificacao ? "Antes da corrida, as voltas lançadas montam o grid." : "Direto no grid, na posição escolhida em Largada."}
        />
      )}
      {e.voltas > 0 && !e.classificacao && (
        <Seletor
          nome="Largada" valor={e.largada} aoMudar={(v) => mudar({ largada: v })} classeOpcao={OPCAO_COMPACTA}
          opcoes={POSICOES_LARGADA.map((p) => ({ valor: p, rotulo: NOME_LARGADA[p] }))}
        />
      )}
      <Seletor
        nome="DRS" valor={e.drs} aoMudar={(v) => mudar({ drs: v })} classeOpcao={OPCAO_COMPACTA}
        opcoes={REGRAS_DRS.map((r) => ({ valor: r, rotulo: NOME_REGRA_DRS[r] }))}
        dica={e.drs === "f1" ? "Na zona da reta maior: livre no treino; na corrida, da 3ª volta e a até 1 s do carro da frente. Tecla 8 abre." : e.drs === "livre" ? "A asa abre em qualquer volta, na zona (tecla 8): menos arrasto na reta." : "Sem asa móvel: a reta é igual para todos."}
      />
      {e.voltas > 0 && (
        <Seletor
          nome="Safety car" valor={e.safety} aoMudar={(v) => mudar({ safety: v })} classeOpcao={OPCAO_COMPACTA}
          opcoes={[{ valor: true, rotulo: "Ligado" }, { valor: false, rotulo: "Desligado" }]}
          dica={e.safety ? "Rival parado na pista por 6 s: sai o safety car, todos em fila sem ultrapassar." : "Sem safety car: a corrida não para."}
        />
      )}
      {e.voltas > 0 && (
        <Seletor
          nome="Combustível" valor={e.combustivel} aoMudar={(v) => mudar({ combustivel: v })} classeOpcao={OPCAO_COMPACTA}
          opcoes={[{ valor: true, rotulo: "Ligado" }, { valor: false, rotulo: "Desligado" }]}
          dica={e.combustivel ? "Larga com o tanque da prova (cheio pesa mais); seco, o motor morre. O box põe o que falta." : "Sem combustível: o tanque não acaba."}
        />
      )}
      {/* o evento de teste (dono, 09/12): a corrida já na 4ª de 8 voltas, todo mundo com o pneu gasto */}
      <button type="button" data-linha onClick={aoEvento} className="rounded-lg border border-amber-500/50 px-3 py-1.5 text-left text-[12px] font-semibold text-amber-400 outline-none hover:bg-amber-500/10 focus-visible:ring-2 focus-visible:ring-red-500">
        Evento: começar na 4ª volta de 8, com o pneu gasto
      </button>
    </>
  )
}
