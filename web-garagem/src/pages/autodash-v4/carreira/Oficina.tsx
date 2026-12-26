import { useMemo, useState } from "react"
import { Lock, Tag, Wrench } from "lucide-react"
import { acabou, lerCampeonato } from "@/game/autodash/v4/campeonato"
import { CARREIRA, CARROS_CARREIRA, instalarPeca, precoDaPeca, precoDoCarro, prepDe, reais, temPeca, venderCarro } from "@/game/autodash/v4/carreira"
import { consertar, precoDoReparo } from "@/game/autodash/v4/carreira-equipe"
import { NIVEL_CLASSE, bloqueioDoCarro, comprarNaLoja, estoque, nivelDaPeca, nivelDe, precoNaLoja } from "@/game/autodash/v4/carreira-temporada"
import { CARROS, nomeDaClasse } from "@/game/autodash/v4/carros"
import { GRUPOS_PREP, fichaDoCarro, preparar, temPreparacao } from "@/game/autodash/v4/preparacao"
import { cn } from "@/lib/utils"
import { BOTAO_LEVE } from "../estilo"
import { FichaPrep } from "../Garagem"
import { OPCAO_COMPACTA, Seletor } from "../Seletor"
import { Caixa } from "./comum"
import { type DaAba, TOQUE } from "./hub"

const carroDe = (id: string) => CARROS.find((c) => c.id === id)!

/** A garagem da carreira: o carro da próxima prova, o reparo, as peças (com o nível que cada uma pede) e a venda. */
export function Oficina({ c, aoTrocar, aoLoja }: DaAba & { aoLoja: () => void }) {
  const [id, setId] = useState(c.atual ?? c.carros[0])
  const [certeza, setCerteza] = useState(false)
  const carro = id ? carroDe(id) : null
  const prep = id ? prepDe(c, id) : null
  const fichas = useMemo(() => (carro && prep ? { fabrica: fichaDoCarro(carro.def), agora: fichaDoCarro(preparar(carro.def, prep)) } : null), [carro, prep])
  if (!carro || !prep || !fichas) return <p className="text-[14px]">Sem carro ainda. <button type="button" onClick={aoLoja} className={cn("underline", TOQUE)}>Compre o primeiro na concessionária.</button></p>
  const nivel = nivelDe(c.xp), dano = c.dano[carro.id] ?? 0, reparo = precoDoReparo(c, carro.id)
  const andamento = lerCampeonato(), naCopa = !!andamento?.carreira && !acabou(andamento) && andamento.carro === carro.id
  const naAposta = c.aposta?.carro === carro.id
  return (
    <div className="flex flex-col gap-3">
      <Seletor nome="Carro" valor={id} aoMudar={(v) => { setId(v); setCerteza(false) }} classeOpcao={OPCAO_COMPACTA}
        opcoes={c.carros.map((x) => ({ valor: x, rotulo: `${carroDe(x).nome}${c.dano[x] ? " ⚠" : ""}${x === c.atual ? " ●" : ""}` }))}
        dica="● corre a próxima prova · ⚠ amassado" />
      <div className="flex flex-wrap items-center gap-2">
        {c.atual !== carro.id
          ? <button type="button" disabled={naCopa} onClick={() => aoTrocar({ ...c, atual: carro.id })} className={cn(BOTAO_LEVE, TOQUE)}>Correr com o {carro.nome}</button>
          : <span className="text-[12px] font-semibold text-green">É o carro da próxima prova</span>}
        {dano > 0 && (
          <button type="button" onClick={() => aoTrocar(consertar(c, carro.id))} className={cn(BOTAO_LEVE, TOQUE)}>
            <Wrench className="size-4" />Consertar {Math.round(dano * 100)}% de dano · {reais(reparo)}{reparo > c.dinheiro ? " (parte fiado)" : ""}
          </button>
        )}
      </div>
      {dano > 0 && reparo > c.dinheiro && <p className="text-[12px] text-muted-foreground">O que faltar de dinheiro fica fiado e sai dos próximos prêmios.</p>}
      {GRUPOS_PREP.map((g) => (
        <div key={g.chave} className="flex flex-col gap-1">
          <div className="text-[11px] font-semibold uppercase tracking-[0.1em] text-faint-foreground">{g.nome}</div>
          <div className="flex flex-wrap gap-1.5">
            {g.pecas.map((p, k) => {
              const posta = (prep[g.chave] ?? 0) === k, tem = temPeca(c, carro.id, g.chave, k), preco = precoDaPeca(carro, g.chave, k), pede = nivelDaPeca(g.chave, k)
              const aberta = tem || nivel >= pede, pode = posta || tem || (aberta && c.dinheiro >= preco)
              return (
                <button
                  key={p.id} type="button" disabled={!pode || posta} onClick={() => { const n = instalarPeca(c, carro, g.chave, k); if (n) aoTrocar(n) }}
                  className={cn("flex flex-col items-start rounded-lg border px-2.5 py-1 text-left text-[12px] outline-none focus-visible:ring-2 focus-visible:ring-red-500 disabled:cursor-default", TOQUE, posta ? "border-red-500/60 bg-red-500/10 text-foreground" : "border-border bg-surface hover:border-border-strong", !pode && "opacity-50")}
                >
                  <span className="font-semibold">{p.nome}</span>
                  <span className={cn("flex items-center gap-1 tabular-nums", posta ? "text-muted-foreground" : tem ? "text-green" : "text-muted-foreground")}>
                    {posta ? "instalada" : tem ? "comprada" : !aberta ? <><Lock className="size-3" />nível {pede}</> : reais(preco)}
                  </span>
                  <span className="text-[11px] leading-snug text-muted-foreground">{p.resumo}</span>
                </button>
              )
            })}
          </div>
        </div>
      ))}
      <FichaPrep fabrica={fichas.fabrica} agora={fichas.agora} preparado={temPreparacao(prep)} nota="Peça comprada fica guardada: voltar ao Original e pôr de novo não custa nada. O nitro só vale nos eventos que liberam." />
      <div className="flex flex-col items-end gap-1">
        <button
          type="button" disabled={c.carros.length < 2 || naCopa} onClick={() => { if (!certeza) { setCerteza(true); return } const n = venderCarro(c, carro); if (n) { aoTrocar(n); setId(n.atual ?? n.carros[0]); setCerteza(false) } }} className={cn(BOTAO_LEVE, TOQUE)}
        >
          {certeza ? `Vender mesmo por ${reais(precoDoCarro(carro) * CARREIRA.revenda)}? As peças vão junto${naAposta ? " e a aposta cai" : ""}` : `Vender (${reais(precoDoCarro(carro) * CARREIRA.revenda)})`}
        </button>
        {(c.carros.length < 2 || naCopa) && <span className="text-[11px] text-muted-foreground">{c.carros.length < 2 ? "É o seu único carro: não dá para vender." : "Está correndo uma copa com ele."}</span>}
      </div>
    </div>
  )
}

/** A concessionária: o estoque da temporada (muda todo ano), a oferta e o nível que cada classe pede. */
export function Loja({ c, aoTrocar }: DaAba) {
  const { carros, oferta } = estoque(c.temporada)
  const lista = [...CARROS_CARREIRA].sort((a, b) => precoDoCarro(a) - precoDoCarro(b))
  return (
    <div className="flex flex-col gap-3">
      <p className="text-[12px] text-muted-foreground">O estoque muda a cada temporada. GT abre no nível {NIVEL_CLASSE.gt}, protótipo no {NIVEL_CLASSE.prototipo}.</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {lista.map((x) => {
          const tem = c.carros.includes(x.id), naLoja = carros.includes(x), trava = bloqueioDoCarro(c, x), preco = precoNaLoja(c.temporada, x)
          return (
            <Caixa key={x.id} className={cn(tem ? "border-green/40 bg-green/5" : !naLoja && "opacity-60")}>
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 font-display text-[14px] font-bold">{x.nome}{oferta === x.id && <span className="flex items-center gap-0.5 rounded bg-amber-500/15 px-1.5 text-[11px] font-semibold text-amber-400"><Tag className="size-3" />oferta</span>}</div>
                  <div className="text-[12px] text-muted-foreground">
                    {nomeDaClasse(x)} · {oferta === x.id && <s className="mr-1 text-faint-foreground">{reais(precoDoCarro(x))}</s>}<span className="tabular-nums">{reais(preco)}</span>
                  </div>
                </div>
                {tem ? <span className="text-[12px] font-semibold text-green">Na garagem</span> : (
                  <button type="button" disabled={!!trava} onClick={() => { const n = comprarNaLoja(c, x); if (n) aoTrocar(n) }} className={cn(BOTAO_LEVE, TOQUE)}>
                    {trava ? <>{trava !== "Falta dinheiro" && <Lock className="size-3.5" />}{naLoja || trava === "Falta dinheiro" ? trava : "Sem estoque"}</> : "Comprar"}
                  </button>
                )}
              </div>
            </Caixa>
          )
        })}
      </div>
    </div>
  )
}
