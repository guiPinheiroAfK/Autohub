import { useMemo } from "react"
import { CARROS, type CarroV4, GARAGEM, nomeDaClasse } from "@/game/autodash/v4/carros"
import { type Ficha, fichaDe } from "@/game/autodash/v4/ficha"
import { descreverMotor } from "@/game/autodash/v4/som"
import { cn } from "@/lib/utils"
import { TRACO_CIANO } from "./estilo"

const TRACAO = { traseira: "Traseira", dianteira: "Dianteira", integral: "Integral" } as const

/** As fichas de todos, uma vez: as barras são relativas ao melhor e ao pior da garagem. */
let todas: Map<string, Ficha> | null = null
const fichas = () => (todas ??= new Map(GARAGEM.map((c) => [c.id, fichaDe(c.id, c.def)])))

/** A aderência da barra: o pneu e um tanto da asa. */
const aderencia = (c: CarroV4) => c.def.mu + c.def.cla * 0.04

/** 0..1 entre o pior e o melhor da garagem (com folga de 12% embaixo, para a barra não sumir). */
function faixa(c: CarroV4, f: (c: CarroV4, x: Ficha) => number, menorMelhor = false) {
  const vs = CARROS.map((x) => f(x, fichas().get(x.id)!)), lo = Math.min(...vs), hi = Math.max(...vs)
  const t = hi === lo ? 1 : Math.max(0, Math.min(1, (f(c, fichas().get(c.id)!) - lo) / (hi - lo))) // a picape passa da régua das pistas
  return 0.12 + 0.88 * (menorMelhor ? 1 - t : t)
}

/**
 * O carro escolhido no lobby (11/12, lobby novo), embaixo da vitrine: o resumo, quatro barras
 * de caráter e a linha de números. Os carros da mesma classe empatam na volta (balanco.test):
 * a ficha diz como cada um anda, não quem ganha.
 */
/**
 * O nome do carro grande, a classe e o motor: vai por cima da vitrine. `neon` (o lobby, desde 26/12):
 * o letreiro dos carros no filme da abertura (o traço ciano, o nome com o brilho rosa e a linha de
 * baixo espaçada: "KITSUNE / V6 · CHAMAS NO FLANCO").
 */
export function NomeCarro({ carro, className, neon }: { carro: CarroV4; className?: string; neon?: boolean }) {
  if (neon) {
    return (
      <div className={className}>
        <div aria-hidden className={TRACO_CIANO} />
        <h2 className="mt-2 font-display text-3xl font-black italic leading-none tracking-tight text-white sm:text-4xl" style={{ textShadow: "0 0 18px rgba(255,63,191,.65), 0 2px 8px rgba(0,0,0,.7)" }}>{carro.nome}</h2>
        <div className="mt-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-white/80 [text-shadow:0_1px_4px_rgba(0,0,0,.9)] sm:text-[12px]">
          <span className="text-[#9ff5ff]">{nomeDaClasse(carro)}</span> · {descreverMotor(carro.motor).nome}
        </div>
      </div>
    )
  }
  return (
    <div className={className}>
      <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em]">
        <span className="rounded bg-red-500/15 px-1.5 py-0.5 text-red-400 ring-1 ring-inset ring-red-500/30">{nomeDaClasse(carro)}</span>
        <span className="text-white/60">{descreverMotor(carro.motor).nome}</span>
      </div>
      <h2 className="mt-1 font-display text-3xl font-black italic sm:text-4xl leading-none tracking-tight text-white drop-shadow">{carro.nome}</h2>
    </div>
  )
}

export function FichaCarro({ carro, className }: { carro: CarroV4; className?: string }) {
  const f = fichas().get(carro.id)!
  const barras = useMemo(() => [
    { nome: "Máxima", valor: `${f.maxima} km/h`, t: faixa(carro, (_, x) => x.maxima) },
    { nome: "0 a 100", valor: `${f.zeroCem.toFixed(1).replace(".", ",")} s`, t: faixa(carro, (_, x) => x.zeroCem, true) },
    { nome: "Peso por cv", valor: `${f.kgPorCv.toFixed(1).replace(".", ",")} kg/cv`, t: faixa(carro, (_, x) => x.kgPorCv, true) },
    { nome: "Aderência", valor: `pneu ${carro.def.mu.toFixed(2).replace(".", ",")}`, t: faixa(carro, aderencia) },
  ], [carro, f])

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <p className="text-[13px] leading-snug text-muted-foreground">{carro.resumo}</p>
      <dl className="flex flex-col gap-1.5">
        {barras.map((b) => (
          <div key={b.nome} className="grid grid-cols-[6.5rem_1fr_5rem] items-center gap-2 text-[12px]">
            <dt className="font-semibold uppercase tracking-[0.08em] text-faint-foreground">{b.nome}</dt>
            <div className="h-1.5 overflow-hidden rounded-full bg-surface-2 ring-1 ring-inset ring-border" aria-hidden>
              <div className="h-full rounded-full bg-gradient-to-r from-red-700 to-red-400 transition-[width] duration-500" style={{ width: `${Math.round(b.t * 100)}%` }} />
            </div>
            <dd className="text-right tabular-nums text-foreground">{b.valor}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] tabular-nums text-muted-foreground">
        <span><b className="text-foreground">{f.cv}</b> cv a {f.rpmCv.toLocaleString("pt-BR")} rpm{f.turbo && <> · <b className="text-sky-400">turbo</b></>}</span>
        <span><b className="text-foreground">{f.kg.toLocaleString("pt-BR")}</b> kg</span>
        <span><b className="text-foreground">{Math.round(f.frente * 100)}%</b> na frente</span>
        <span>Tração <b className="text-foreground">{TRACAO[f.tracao].toLowerCase()}</b></span>
        <span>Diferencial <b className="text-foreground">{f.diferencial}</b></span>
      </div>
    </div>
  )
}
