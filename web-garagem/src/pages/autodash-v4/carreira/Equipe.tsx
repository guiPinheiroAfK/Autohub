import { CheckCircle2, Handshake, Lock, Wrench } from "lucide-react"
import { reais } from "@/game/autodash/v4/carreira"
import { ENGENHEIROS, contratar } from "@/game/autodash/v4/carreira-equipe"
import { alvoDaMeta, assinar, patrocinadorDe, propostas, textoDaMeta } from "@/game/autodash/v4/carreira-patrocinio"
import { nivelDe } from "@/game/autodash/v4/carreira-temporada"
import { cn } from "@/lib/utils"
import { BOTAO_FORTE, BOTAO_LEVE } from "../estilo"
import { Barra, Caixa } from "./comum"
import { type DaAba, TOQUE, css } from "./hub"

/** O patrocínio (as propostas do ano ou o contrato com as metas) e o engenheiro. */
export function Equipe({ c, aoTrocar }: DaAba) {
  const nivel = nivelDe(c.xp), ct = c.patrocinio?.temporada === c.temporada ? c.patrocinio : null, p = ct ? patrocinadorDe(ct.id) : null
  return (
    <div className="flex flex-col gap-3">
      <Caixa titulo="Patrocínio">
        {ct && p ? (
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-3">
              <span className="rounded-md px-2.5 py-1 font-display text-[13px] font-black tracking-wide" style={{ color: css(p.cor), background: css(p.fundo) }}>{p.nome.toUpperCase()}</span>
              <span className="text-[12px] text-muted-foreground">{p.ramo} · o adesivo vai no seu carro nas provas da carreira</span>
            </div>
            <ul className="flex flex-col gap-2">
              {ct.metas.map((m, k) => (
                <li key={k} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2 text-[13px]">
                    <span className={cn("flex items-center gap-1.5", m.cumprida && "text-green")}>{m.cumprida && <CheckCircle2 className="size-4" />}{textoDaMeta(m.meta)}</span>
                    <span className="tabular-nums text-muted-foreground">{m.meta.tipo === "drift" ? `${m.feito.toLocaleString("pt-BR")} pts` : `${m.feito}/${alvoDaMeta(m.meta)}`} · {reais(m.paga)}</span>
                  </div>
                  <Barra fracao={m.feito / alvoDaMeta(m.meta)} rotulo={textoDaMeta(m.meta)} />
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <p className="text-[13px] text-muted-foreground">Três propostas para esta temporada. Cada meta cumprida paga; a assinatura paga as luvas na hora. Uma por temporada.</p>
            <div className="grid gap-2 md:grid-cols-3">
              {propostas(c.temporada, nivel).map((o) => {
                const q = patrocinadorDe(o.id)!
                return (
                  <article key={o.id} className="flex flex-col gap-2 rounded-xl border border-border bg-surface p-3">
                    <span className="self-start rounded-md px-2 py-0.5 font-display text-[12px] font-black tracking-wide" style={{ color: css(q.cor), background: css(q.fundo) }}>{q.nome.toUpperCase()}</span>
                    <ul className="flex flex-col gap-0.5 text-[12px]">
                      {o.metas.map((m, k) => <li key={k} className="flex justify-between gap-2"><span>{textoDaMeta(m.meta)}</span><span className="tabular-nums text-green">{reais(m.paga)}</span></li>)}
                    </ul>
                    <button type="button" onClick={() => aoTrocar(assinar(c, o))} className={cn(BOTAO_FORTE, TOQUE, "mt-auto justify-center py-2 text-[13px]")}>
                      <Handshake className="size-4" />Assinar · luvas {reais(q.luvas)}
                    </button>
                  </article>
                )
              })}
            </div>
          </div>
        )}
      </Caixa>
      <Caixa titulo="Engenheiro e equipe de box">
        <div className="grid gap-2 sm:grid-cols-2">
          {ENGENHEIROS.map((e, k) => {
            const tem = k === c.engenheiro, passou = k < c.engenheiro, pode = !tem && !passou && nivel >= e.nivel && c.dinheiro >= e.preco
            return (
              <div key={e.nome} className={cn("flex flex-col gap-1 rounded-xl border p-3", tem ? "border-green/40 bg-green/5" : "border-border bg-surface", passou && "opacity-50")}>
                <div className="flex items-center justify-between gap-2 font-display text-[14px] font-bold"><span className="flex items-center gap-1.5"><Wrench className="size-4 text-amber-500" />{e.nome}</span>{e.equipe > 1 && <span className="text-[12px] text-sky-400">parada −{Math.round((1 - 1 / e.equipe) * 100)}%</span>}</div>
                <p className="text-[12px] text-muted-foreground">{e.resumo}</p>
                {tem ? <span className="text-[12px] font-semibold text-green">Na equipe</span> : !passou && (
                  <button type="button" disabled={!pode} onClick={() => { const n = contratar(c, k, nivel); if (n) aoTrocar(n) }} className={cn(BOTAO_LEVE, TOQUE, "self-start")}>
                    {nivel < e.nivel ? <><Lock className="size-3.5" />nível {e.nivel}</> : `Contratar · ${reais(e.preco)}`}
                  </button>
                )}
              </div>
            )
          })}
        </div>
      </Caixa>
    </div>
  )
}
