import { useState } from "react"
import { Banknote, CalendarCheck, CalendarDays, Medal, Trophy } from "lucide-react"
import { acabou, copaDe, lerCampeonato, posicaoFinal, tabela } from "@/game/autodash/v4/campeonato"
import { lerCarreira, reais } from "@/game/autodash/v4/carreira"
import { CONQUISTAS, lerProgresso } from "@/game/autodash/v4/conquistas"
import { type DesafioDoDia, lerSequencia, seguidosAgora } from "@/game/autodash/v4/desafio-do-dia"
import { cn } from "@/lib/utils"

interface Props { desafio: DesafioDoDia; aoCampeonato: () => void; aoCarreira: () => void; aoDesafio: () => void; aoConquistas: () => void }

/** Os eventos do lobby (ao lado do carro no PC, embaixo no celular): a copa em andamento, o desafio de hoje e as conquistas. */
export function Eventos({ desafio, aoCampeonato, aoCarreira, aoDesafio, aoConquistas }: Props) {
  const [copa] = useState(lerCampeonato)
  const [car] = useState(lerCarreira)
  const [s] = useState(lerSequencia)
  const [p] = useState(lerProgresso)
  const feito = s.ultimo === desafio.dia, seguidos = seguidosAgora(s, desafio.dia)
  const ganhas = CONQUISTAS.filter((c) => p.ganhas[c.id]).length
  const lugar = copa ? tabela(copa).findIndex((l) => l.eu) + 1 : 0
  return (
    <section aria-label="Eventos" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
      <Cartao Icone={Banknote} titulo="Carreira" onClick={aoCarreira}>
        {car ? `${reais(car.dinheiro)} na conta · ${car.carros.length} ${car.carros.length === 1 ? "carro" : "carros"}` : "Compre carros e peças com o que ganhar nas copas."}
      </Cartao>
      <Cartao Icone={Trophy} titulo="Campeonato" onClick={aoCampeonato}>
        {!copa ? "Três copas, pontos por posição e troféu." : acabou(copa) ? `${copaDe(copa).nome}: ${posicaoFinal(copa)}º lugar` : `${copaDe(copa).nome}: etapa ${copa.resultados.length + 1} de ${copaDe(copa).etapas.length}${copa.resultados.length ? `, você em ${lugar}º` : ""}`}
      </Cartao>
      <Cartao Icone={feito ? CalendarCheck : CalendarDays} titulo={`Desafio do dia · ${desafio.titulo}`} aceso={feito} onClick={aoDesafio} selo={seguidos > 1 ? `${seguidos} dias seguidos` : undefined}>
        {feito ? "Cumprido. Amanhã tem outro." : desafio.meta}
      </Cartao>
      <Cartao Icone={Medal} titulo="Conquistas" onClick={aoConquistas}>{ganhas} de {CONQUISTAS.length}</Cartao>
    </section>
  )
}

function Cartao({ Icone, titulo, selo, aceso, onClick, children }: { Icone: typeof Trophy; titulo: string; selo?: string; aceso?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button" onClick={onClick}
      className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#121317]/80 px-3 py-2.5 backdrop-blur text-left outline-none transition hover:border-amber-500/60 focus-visible:ring-2 focus-visible:ring-red-500"
    >
      <Icone className={cn("size-6 shrink-0", aceso ? "text-green" : "text-amber-500")} />
      <span className="min-w-0">
        <span className="flex flex-wrap items-center gap-x-2 font-display text-[14px] font-bold leading-tight">{titulo}{selo && <span className="rounded bg-amber-500/15 px-1.5 text-[11px] font-semibold text-amber-600 dark:text-amber-400">{selo}</span>}</span>
        <span className="block text-[12px] leading-snug text-muted-foreground">{children}</span>
      </span>
    </button>
  )
}
