import { useState } from "react"
import { CheckCircle2, CloudRain, Flag, Lock, Moon, Swords, Zap } from "lucide-react"
import { type Carreira, reais } from "@/game/autodash/v4/carreira"
import { carroDaAposta, premioDoEvento } from "@/game/autodash/v4/carreira-eventos"
import { personaDe } from "@/game/autodash/v4/carreira-rivais"
import { type EventoCarreira, NOME_TIPO, REGRA_TIPO, REPETE, bloqueio, dataDaSemana, eventosDaTemporada, fechado, podeFechar } from "@/game/autodash/v4/carreira-temporada"
import { CARROS } from "@/game/autodash/v4/carros"
import { PISTAS } from "@/game/autodash/v4/pista"
import { cn } from "@/lib/utils"
import { BOTAO_FORTE, BOTAO_LEVE } from "../estilo"
import { Caixa } from "./comum"
import { TOQUE } from "./hub"

const nomePista = (id?: string) => PISTAS.find((p) => p.id === id)?.nome
const nomeCarro = (id: string | null) => CARROS.find((x) => x.id === id)?.nome ?? ""

interface Props {
  c: Carreira
  /** Corre o evento (a aposta já com o carro escolhido). */
  aoCorrer: (ev: EventoCarreira, aposta?: string) => void
  /** A copa da carreira em andamento é deste evento: o botão continua ela. */
  copaEm: string | null
  /** Há outra copa (fora da carreira, ou de outro evento) ocupando o campeonato. */
  ocupada: boolean
  aoFecharTemporada?: () => void
}

/** Um evento do calendário: data, tipo, pista, prêmio, o que trava e o botão de correr. */
export function CartaoEvento({ c, ev, aoCorrer, copaEm, ocupada, grande }: Omit<Props, "aoFecharTemporada"> & { ev: EventoCarreira; grande?: boolean }) {
  const [carroAposta, setCarroAposta] = useState<string | null>(null)
  const trava = bloqueio(c, ev), feito = c.feitos[ev.id], fim = fechado(c, ev)
  const continua = ev.tipo === "copa" && copaEm === ev.id
  const presa = ev.tipo === "copa" && !continua && ocupada
  const rival = ev.rival ? personaDe(ev.rival) : null
  const pode = (!trava || continua) && !presa
  const Icone = ev.tipo === "noite" ? Moon : ev.tipo === "duelo" || ev.tipo === "aposta" ? Swords : ev.nitro ? Zap : Flag
  return (
    <article className={cn("flex flex-col gap-1.5 rounded-xl border p-3", fim ? "border-green/30 bg-green/5" : pode ? "border-border-strong bg-surface" : "border-border bg-surface/60", grande && "p-4")}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[11px] uppercase tracking-[0.1em] text-faint-foreground">{dataDaSemana(c.temporada, ev.semana)} · {NOME_TIPO[ev.tipo]}{ev.opcional ? " · convite" : ""}</div>
          <div className={cn("flex items-center gap-1.5 font-display font-bold leading-tight", grande ? "text-xl" : "text-[15px]")}>
            <Icone className="size-4 shrink-0 text-amber-500" />{ev.nome}
          </div>
        </div>
        {fim ? <CheckCircle2 className="size-5 shrink-0 text-green" role="img" aria-label="feito" /> : trava && !continua ? <Lock className="size-4 shrink-0 text-faint-foreground" role="img" aria-label="trancado" /> : null}
      </div>
      <p className="text-[12px] leading-snug text-muted-foreground">
        {ev.pista ? `${nomePista(ev.pista)}` : ""}{ev.pista && ev.tipo !== "relogio" ? ` · ${ev.voltas} voltas` : ""}{ev.tempo === "chuva" && <CloudRain className="ml-1 inline size-3.5" role="img" aria-label="chuva" />}
        {ev.pista ? " · " : ""}{REGRA_TIPO[ev.tipo]}
      </p>
      {rival && <p className="text-[12px] text-muted-foreground">Contra <b className="text-foreground">{rival.nome}</b> “{rival.apelido}”, {rival.personalidade}.</p>}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px]">
        {ev.tipo !== "aposta" && <span className="tabular-nums text-green">{ev.tipo === "copa" ? "Prêmio por etapa e troféu" : `Até ${reais(premioDoEvento(ev, 1, c.atual))}`}</span>}
        {ev.inscricao > 0 && <span className="tabular-nums text-muted-foreground">Inscrição {reais(ev.inscricao)}{c.inscricoes.includes(ev.id) ? " (paga)" : ""}</span>}
        {ev.nitro && <span className="text-sky-400">Nitro liberado</span>}
        <span className="text-faint-foreground">Nível {ev.nivelMin}+</span>
      </div>
      {feito && <p className="text-[12px] font-semibold text-amber-400">Seu resultado: {feito.texto}{REPETE.has(ev.tipo) && !fim ? " · dá para melhorar" : ""}</p>}
      {ev.tipo === "aposta" && !fim && !trava && (
        <div className="flex flex-col gap-1 text-[12px]">
          <span>O {rival?.nome ?? "rival"} põe o <b>{nomeCarro(carroDaAposta({ ...c, aposta: { rival: ev.rival!, carro: carroAposta ?? c.atual ?? "" } }))}</b> na mesa. Qual dos seus vai?</span>
          <div className="flex flex-wrap gap-1">
            {c.carros.map((id) => (
              <button key={id} type="button" aria-pressed={carroAposta === id} onClick={() => setCarroAposta(id)} className={cn(BOTAO_LEVE, TOQUE, carroAposta === id && "border-red-500/60 text-foreground")}>{nomeCarro(id)}</button>
            ))}
          </div>
        </div>
      )}
      {!fim && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <span className="text-[12px] text-faint-foreground">{presa ? "Termine ou desista da copa em andamento antes" : trava && !continua ? trava : ""}</span>
          <button
            type="button" data-foco={grande ? true : undefined} disabled={!pode || (ev.tipo === "aposta" && !carroAposta)} onClick={() => aoCorrer(ev, carroAposta ?? undefined)}
            className={cn(grande ? BOTAO_FORTE : BOTAO_LEVE, TOQUE, "justify-center")}
          >
            <Flag className="size-4" />{continua ? "Continuar a copa" : feito ? "Tentar de novo" : ev.tipo === "aposta" ? "Apostar e correr" : "Correr"}
          </button>
        </div>
      )}
    </article>
  )
}

/** O calendário inteiro da temporada, e o botão de fechá-la. */
export function Calendario({ c, aoCorrer, copaEm, ocupada, aoFecharTemporada }: Props) {
  const [certeza, setCerteza] = useState(false)
  const lista = eventosDaTemporada(c), fecha = podeFechar(c)
  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-2 md:grid-cols-2">
        {lista.map((ev) => <CartaoEvento key={ev.id} c={c} ev={ev} aoCorrer={aoCorrer} copaEm={copaEm} ocupada={ocupada} />)}
      </div>
      {(fecha.pronta || fecha.antes) && aoFecharTemporada && (
        <Caixa titulo="Fim da temporada">
          <p className="text-[13px] text-muted-foreground">
            {fecha.pronta ? "Tudo o que o seu nível abre já foi corrido. Feche a temporada para ver a retrospectiva e abrir o próximo ano." : "Ainda há eventos abertos. Dá para fechar a temporada agora; o que não correu fica para trás."}
          </p>
          <button type="button" onClick={() => (fecha.pronta || certeza ? aoFecharTemporada() : setCerteza(true))} className={cn(fecha.pronta ? BOTAO_FORTE : BOTAO_LEVE, TOQUE, "self-end")}>
            {fecha.pronta ? "Fechar a temporada" : certeza ? "Fechar mesmo? Os eventos abertos ficam" : "Fechar a temporada antes"}
          </button>
        </Caixa>
      )}
    </div>
  )
}
