import { useState } from "react"
import { Briefcase, Handshake, Mail, MailOpen, Swords, User, Wrench } from "lucide-react"
import type { Mensagem, Remetente } from "@/game/autodash/v4/carreira"
import { lerMensagem, lerTodas, naoLidas } from "@/game/autodash/v4/carreira-mensagens"
import { cn } from "@/lib/utils"
import { BOTAO_LEVE } from "../estilo"
import { type DaAba, TOQUE } from "./hub"

const ICONE: Record<Remetente, typeof Mail> = { empresario: Briefcase, patrocinio: Handshake, arqui: Swords, engenheiro: Wrench, oficina: Wrench, rival: User }

/** Uma mensagem: fechada mostra quem e o assunto; tocar abre e marca como lida. */
function Linha({ m, aberta, aoAbrir }: { m: Mensagem; aberta: boolean; aoAbrir: () => void }) {
  const Icone = ICONE[m.de] ?? Mail
  return (
    <li>
      <button
        type="button" aria-expanded={aberta} onClick={aoAbrir}
        className={cn("flex w-full items-start gap-3 rounded-xl border px-3 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-red-500", TOQUE, m.lida ? "border-border bg-surface" : "border-amber-500/40 bg-amber-500/5", m.de === "arqui" && "border-red-500/40")}
      >
        <Icone className={cn("mt-0.5 size-5 shrink-0", m.de === "arqui" ? "text-red-400" : "text-amber-500")} />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-baseline justify-between gap-x-2">
            <span className={cn("text-[13px]", !m.lida && "font-bold")}>{m.titulo}</span>
            <span className="text-[11px] text-faint-foreground">{m.nome} · temporada {m.temporada}</span>
          </span>
          <span className={cn("block text-[12px] leading-snug text-muted-foreground", !aberta && "line-clamp-1")}>{m.texto}</span>
        </span>
      </button>
    </li>
  )
}

/** A caixa de mensagens: o empresário, o patrocinador, o engenheiro e os rivais. */
export function Mensagens({ c, aoTrocar }: DaAba) {
  const [aberta, setAberta] = useState<number | null>(null)
  if (!c.caixa.length) return <p className="text-[13px] text-muted-foreground">Nenhuma mensagem ainda. Corra uma prova e o telefone toca.</p>
  return (
    <div className="flex flex-col gap-2">
      {naoLidas(c) > 0 && (
        <button type="button" onClick={() => aoTrocar(lerTodas(c))} className={cn(BOTAO_LEVE, TOQUE, "self-end")}><MailOpen className="size-4" />Marcar todas como lidas</button>
      )}
      <ul className="flex flex-col gap-1.5">
        {c.caixa.map((m) => <Linha key={m.id} m={m} aberta={aberta === m.id} aoAbrir={() => { setAberta(aberta === m.id ? null : m.id); if (!m.lida) aoTrocar(lerMensagem(c, m.id)) }} />)}
      </ul>
    </div>
  )
}
