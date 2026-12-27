import { NOME_REGRA_DRS, REGRAS_DRS } from "@/game/autodash/v4/drs"
import { useMemo, useState } from "react"
import { JEITOS_DOS_RIVAIS, type JeitoDosRivais } from "@/game/autodash/v4/disputa"
import { gravarJeitoDosRivais, lerJeitoDosRivais } from "@/game/autodash/v4/opcoes"
import { CORRIDA, VOLTAS_CORRIDA } from "@/game/autodash/v4/corrida"
import { NOME_TRASEIRA, PISTA_PARQUE, TRASEIRAS } from "@/game/autodash/v4/drift"
import { cartao, recordeDrift, tempo } from "@/game/autodash/v4/lobby"
import type { PistaDef } from "@/game/autodash/v4/pista"
import { COMPOSTOS, LISTA_COMPOSTOS, compostoDoTempo } from "@/game/autodash/v4/pneus"
import { POSICOES_LARGADA, QUANTOS_RIVAIS } from "@/game/autodash/v4/rivais"
import { NIVEIS, NOME_NIVEL, type Nivel } from "@/game/autodash/v4/ritmo"
import { Bolinha } from "../Bolinha"
import { OPCAO_COMPACTA, Seletor } from "../Seletor"
import { EscolhaPista } from "./EscolhaPista"
import type { DoLobby } from "./modos"
import { SeletorDano } from "./SeletorDano"

const NOME_LARGADA = { sorteio: "Sorteio", pole: "Pole", meio: "Meio", ultimo: "Último" } as const
/** Uma linha do que cada escolha faz (estudo 20: nada escondido só no `title`). */
const DICA_LARGADA = {
  sorteio: "A posição na grade sai no sorteio.",
  pole: "Você larga na frente de todos.",
  meio: "Você larga no meio do pelotão.",
  ultimo: "Você larga em último: tem que passar todo mundo.",
} as const
const DICA_NIVEL: Record<Nivel, string> = {
  tranquilos: "Rivais que freiam cedo e erram: bom para aprender a pista.",
  pareo: "Rivais no seu ritmo: briga de verdade.",
  dificeis: "Rivais rápidos e sem medo: para quem já tem ouro.",
}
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
  return (
    <>
      <EscolhaPista lista={lista} pista={pista} carro={carro} aoPista={aoPista} />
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

/** O recorde do carro na pista escolhida e a próxima medalha (o resto está no cartão da pista). */
function SobrePista({ pista, carro }: Pick<Props, "pista" | "carro">) {
  const info = useMemo(() => cartao(pista.id, carro.id), [pista, carro])
  if (pista.id === PISTA_PARQUE.id) return <p className="px-1 text-[12px] text-muted-foreground">26 m de asfalto e 14 m de escape, sem rivais nem metas de volta.</p>
  return (
    <p className="flex flex-wrap items-center gap-x-3 px-1 text-[12px] tabular-nums text-muted-foreground">
      <span className="flex items-center gap-1.5">
        <Bolinha medalha={info.tem} />
        {info.melhor === null ? <>sem volta com o {carro.nome}</> : <span>Recorde <b className="text-foreground">{tempo(info.melhor)}</b>{info.tem && ` · ${info.tem}`}{info.com && ` · ${info.com}`}</span>}
      </span>
      <span>
        {info.proxima && info.alvo !== null
          ? <>meta {info.proxima} {tempo(info.alvo)}{info.falta !== null && <>, faltam {info.falta.toFixed(2).replace(".", ",")} s</>}</>
          : info.tem === "ouro" ? "ouro: o piloto automático ficou para trás" : "sem metas para este carro"}
      </span>
    </p>
  )
}

function OpcoesCorrida({ e, mudar, nivel, aoEvento }: Pick<Props, "e" | "mudar" | "nivel" | "aoEvento">) {
  // como os rivais disputam (estudo 22): guardado à parte (opcoes.ts), a corrida lê ao montar os rivais
  const [jeito, setJeito] = useState<JeitoDosRivais>(lerJeitoDosRivais)
  const trocarJeito = (v: JeitoDosRivais) => { setJeito(v); gravarJeitoDosRivais(v) }
  return (
    <>
      <Seletor
        nome="Rivais" valor={e.rivais ?? nivel} aoMudar={(v) => mudar({ rivais: v })} classeOpcao={OPCAO_COMPACTA}
        opcoes={NIVEIS.map((n) => ({ valor: n, rotulo: NOME_NIVEL[n] }))} dica={DICA_NIVEL[e.rivais ?? nivel]}
      />
      <Seletor
        nome="Estilo" valor={jeito} aoMudar={trocarJeito} classeOpcao={OPCAO_COMPACTA}
        opcoes={JEITOS_DOS_RIVAIS.map((j) => ({ valor: j.id, rotulo: j.rotulo }))}
        dica={`Rivais ${JEITOS_DOS_RIVAIS.find((j) => j.id === jeito)?.rotulo.toLowerCase()}: ${JEITOS_DOS_RIVAIS.find((j) => j.id === jeito)?.dica}.`}
      />
      <Seletor
        nome="Quantos" valor={e.quantos} aoMudar={(v) => mudar({ quantos: v })} classeOpcao={OPCAO_COMPACTA}
        opcoes={QUANTOS_RIVAIS.map((n) => ({ valor: n, rotulo: String(n) }))} dica={`${e.quantos} rivais na pista com você.`}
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
          opcoes={POSICOES_LARGADA.map((p) => ({ valor: p, rotulo: NOME_LARGADA[p] }))} dica={DICA_LARGADA[e.largada]}
        />
      )}
      {e.voltas > 0 && (
        <Seletor
          nome="Classificação" valor={e.classificacao} aoMudar={(v) => mudar({ classificacao: v })} classeOpcao={OPCAO_COMPACTA}
          opcoes={[{ valor: true, rotulo: "Com" }, { valor: false, rotulo: "Sem" }]}
          dica={e.classificacao ? "Antes da corrida, as voltas lançadas montam a grade." : "Direto na grade, na posição escolhida em Largada."}
        />
      )}
      {e.voltas > 0 && !e.classificacao && (
        <Seletor
          nome="Largada" valor={e.largada} aoMudar={(v) => mudar({ largada: v })} classeOpcao={OPCAO_COMPACTA}
          opcoes={POSICOES_LARGADA.map((p) => ({ valor: p, rotulo: NOME_LARGADA[p] }))} dica={DICA_LARGADA[e.largada]}
        />
      )}
      <Seletor
        nome="DRS" valor={e.drs} aoMudar={(v) => mudar({ drs: v })} classeOpcao={OPCAO_COMPACTA}
        opcoes={REGRAS_DRS.map((r) => ({ valor: r, rotulo: NOME_REGRA_DRS[r] }))}
        dica={e.drs === "f1" ? "Abre na reta maior, depois da linha branca: no treino sempre; na corrida, da 3ª volta e a até 1 s do carro da frente na linha. O HUD avisa; tecla 8 ou botão DRS." : e.drs === "livre" ? "Abre em toda volta, na reta maior depois da linha branca (tecla 8 ou botão DRS): menos arrasto." : "Sem asa móvel: a reta é igual para todos."}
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
      <button type="button" data-linha onClick={aoEvento} className="rounded-lg border border-amber-500/50 px-3 py-1.5 text-left text-[12px] font-semibold text-amber-400 outline-none hover:bg-amber-500/10 focus-visible:ring-2 focus-visible:ring-[#22e2ff]">
        Evento: começar na 4ª volta de 8, com o pneu gasto
        <span className="block font-normal text-amber-400/70">Pula para o meio da corrida, já com a estratégia de box em jogo.</span>
      </button>
    </>
  )
}
