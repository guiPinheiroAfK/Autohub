import { useState } from "react"
import { Banknote, CalendarCheck, CalendarDays, ChevronRight, Medal, Trophy } from "lucide-react"
import { acabou, copaDe, lerCampeonato, posicaoFinal, tabela } from "@/game/autodash/v4/campeonato"
import { lerCarreira, reais } from "@/game/autodash/v4/carreira"
import { CONQUISTAS, lerProgresso } from "@/game/autodash/v4/conquistas"
import { type DesafioDoDia, lerSequencia, seguidosAgora } from "@/game/autodash/v4/desafio-do-dia"
import { cn } from "@/lib/utils"
import { CARTAO_VIDRO } from "./estilo"
import { ROTULO_BLOCO } from "./lobby/modos"

/**
 * A carreira em destaque (estudo 20: "o jogador novo entende em 5 segundos o que fazer"): é o
 * jogo "de verdade", então vem primeiro e maior, com "Comece aqui" para quem não tem carreira e
 * "Continuar" com o dinheiro e a temporada para quem tem.
 */
export function CartaoCarreira({ aoCarreira }: { aoCarreira: () => void }) {
  const [car] = useState(lerCarreira)
  return (
    <section aria-label={car ? "Sua carreira" : "Comece aqui"}>
      <h2 className={cn(ROTULO_BLOCO, "mb-1 block", !car && "text-[#9ff5ff]")}>{car ? "Sua carreira" : "Comece aqui"}</h2>
      <button
        type="button" onClick={aoCarreira} data-linha
        className={cn("group flex w-full items-center gap-3 rounded-2xl px-3.5 py-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-[#22e2ff] lg:flex-col lg:items-stretch lg:gap-2", CARTAO_VIDRO)}
      >
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="flex items-center gap-2 font-display text-[22px] font-black uppercase italic leading-none tracking-tight text-white">
            <Banknote className="size-6 shrink-0 text-amber-400" /> Carreira
          </span>
          <span className="mt-1.5 block text-[12px] leading-snug text-white/75">
            {car
              ? `Temporada ${car.temporada} · ${reais(car.dinheiro)} na conta · ${car.carros.length} ${car.carros.length === 1 ? "carro" : "carros"}`
              : "Comece com um carro de rua, corra as copas, ganhe dinheiro e compre carros e peças."}
          </span>
        </span>
        <span className="inline-flex shrink-0 items-center justify-center gap-1 rounded-xl border border-white/20! bg-white/[0.06] px-3 py-2 font-display text-[13px] font-bold italic text-white transition group-hover:border-[#22e2ff]/60! group-hover:bg-[#22e2ff]/10">
          {car ? "Continuar" : "Começar"} <ChevronRight className="size-4" />
        </span>
      </button>
    </section>
  )
}

interface Props { desafio: DesafioDoDia; aoCampeonato: () => void; aoDesafio: () => void; aoConquistas: () => void }

/** O resto dos eventos (embaixo da carreira no PC, depois das opções no celular): a copa avulsa, o desafio de hoje e as conquistas. */
export function Eventos({ desafio, aoCampeonato, aoDesafio, aoConquistas }: Props) {
  const [copa] = useState(lerCampeonato)
  const [s] = useState(lerSequencia)
  const [p] = useState(lerProgresso)
  const feito = s.ultimo === desafio.dia, seguidos = seguidosAgora(s, desafio.dia)
  const ganhas = CONQUISTAS.filter((c) => p.ganhas[c.id]).length
  const lugar = copa ? tabela(copa).findIndex((l) => l.eu) + 1 : 0
  return (
    <section aria-label="Eventos">
      <h2 className={cn(ROTULO_BLOCO, "mb-1 block")}>Eventos</h2>
      <div className="grid gap-1.5 sm:grid-cols-3 lg:grid-cols-1">
        <Cartao Icone={Trophy} titulo="Campeonato" onClick={aoCampeonato}>
          {!copa ? "Copa avulsa: etapas, pontos e troféu." : acabou(copa) ? `${copaDe(copa).nome}: ${posicaoFinal(copa)}º lugar` : `${copaDe(copa).nome}: etapa ${copa.resultados.length + 1} de ${copaDe(copa).etapas.length}${copa.resultados.length ? `, você em ${lugar}º` : ""}`}
        </Cartao>
        <Cartao Icone={feito ? CalendarCheck : CalendarDays} titulo={`Desafio do dia · ${desafio.titulo}`} aceso={feito} onClick={aoDesafio} selo={seguidos > 1 ? `${seguidos} dias seguidos` : undefined}>
          {feito ? "Cumprido. Amanhã tem outro." : desafio.meta}
        </Cartao>
        <Cartao Icone={Medal} titulo="Conquistas" onClick={aoConquistas}>{ganhas} de {CONQUISTAS.length} ganhas</Cartao>
      </div>
    </section>
  )
}

function Cartao({ Icone, titulo, selo, aceso, onClick, children }: { Icone: typeof Trophy; titulo: string; selo?: string; aceso?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button" onClick={onClick}
      className={cn("flex items-center gap-2.5 rounded-xl px-3 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-[#22e2ff]", CARTAO_VIDRO)}
    >
      <Icone className={cn("size-5 shrink-0", aceso ? "text-green" : "text-amber-500")} />
      <span className="min-w-0">
        <span className="flex flex-wrap items-center gap-x-2 font-display text-[13px] font-bold leading-tight">{titulo}{selo && <span className="rounded bg-amber-500/15 px-1.5 text-[11px] font-semibold text-amber-600 dark:text-amber-400">{selo}</span>}</span>
        <span className="block text-[12px] leading-snug text-muted-foreground">{children}</span>
      </span>
    </button>
  )
}
