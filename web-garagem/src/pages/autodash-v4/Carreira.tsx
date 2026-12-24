import { useMemo, useState } from "react"
import { Banknote, Car, Lock, Trophy, Wrench } from "lucide-react"
import { COPAS, FOLGA_CARREIRA, acabou, copaDe, gravarCampeonato, lerCampeonato, novoCampeonato } from "@/game/autodash/v4/campeonato"
import {
  CARREIRA, CARROS_CARREIRA, type Carreira as Car3D, PESO_COPA, PESO_NIVEL, comprarCarro, copaAberta, gravarCarreira, instalarPeca, lerCarreira, novaCarreira,
  precoDaPeca, precoDoCarro, prepDe, premioDaCopa, premioDaEtapa, reais, temPeca, venderCarro,
} from "@/game/autodash/v4/carreira"
import { CARROS, nomeDaClasse } from "@/game/autodash/v4/carros"
import type { Escolhas } from "@/game/autodash/v4/lobby"
import { GRUPOS_PREP, fichaDoCarro, preparar, temPreparacao } from "@/game/autodash/v4/preparacao"
import { NIVEIS, NOME_NIVEL, type Nivel } from "@/game/autodash/v4/ritmo"
import { cn } from "@/lib/utils"
import { FichaPrep } from "./Garagem"
import { Janela } from "./Janela"
import { BOTAO_FORTE, BOTAO_LEVE } from "./estilo"
import { OPCAO_COMPACTA, Seletor } from "./Seletor"

type Aba = "copas" | "oficina" | "loja"
const carroDe = (id: string) => CARROS.find((c) => c.id === id)!

/**
 * A carreira (carreira.ts): o dinheiro, as copas que já abriram, a oficina (as peças compradas de
 * cada carro seu) e a concessionária. A copa em si corre no Campeonato de sempre.
 */
export function Carreira({ escolhas, aoCampeonato, aoFechar }: { escolhas: Escolhas; aoCampeonato: () => void; aoFechar: () => void }) {
  const [c, setC] = useState(lerCarreira)
  const [aba, setAba] = useState<Aba>(() => (c && c.carros.length ? "copas" : "loja"))
  const troca = (n: Car3D | null) => { if (!n) return; gravarCarreira(n); setC(n) }
  return (
    <Janela titulo="Carreira" aoFechar={aoFechar} className="w-[min(46rem,94vw)]">
      {!c ? <Comeco aoComecar={() => { troca(novaCarreira()); setAba("loja") }} /> : (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="text-[11px] uppercase tracking-[0.12em] text-faint-foreground">Na conta</div>
              <div className="flex items-center gap-2 font-display text-2xl font-bold tabular-nums"><Banknote className="size-6 text-green" />{reais(c.dinheiro)}</div>
            </div>
            <div role="tablist" className="flex gap-1">
              {([["copas", "Copas", Trophy], ["oficina", "Oficina", Wrench], ["loja", "Concessionária", Car]] as const).map(([id, nome, Icone]) => (
                <button key={id} type="button" role="tab" aria-selected={aba === id} onClick={() => setAba(id)} className={cn(BOTAO_LEVE, aba === id && "border-red-500/60 text-foreground")}>
                  <Icone className="size-4" />{nome}
                </button>
              ))}
            </div>
          </div>
          {aba === "copas" && <Copas c={c} escolhas={escolhas} aoTrocar={troca} aoCampeonato={aoCampeonato} aoLoja={() => setAba("loja")} />}
          {aba === "oficina" && <Oficina c={c} aoTrocar={troca} aoLoja={() => setAba("loja")} />}
          {aba === "loja" && <Loja c={c} aoTrocar={troca} />}
          {c.extrato.length > 0 && (
            <details className="text-[12px] text-muted-foreground">
              <summary className="cursor-pointer">Últimos ganhos</summary>
              <ul className="mt-1 flex flex-col gap-0.5">{c.extrato.map((g, k) => <li key={k} className="flex justify-between gap-3"><span>{g.oque}</span><span className="tabular-nums text-green">+{reais(g.quanto)}</span></li>)}</ul>
            </details>
          )}
        </div>
      )}
    </Janela>
  )
}

function Comeco({ aoComecar }: { aoComecar: () => void }) {
  return (
    <div className="flex flex-col gap-3 text-[14px]">
      <p>Você começa com <b>{reais(CARREIRA.inicial)}</b> e sem carro. Compre o primeiro na concessionária e corra as copas do campeonato.</p>
      <ul className="list-disc pl-5 text-[13px] text-muted-foreground">
        <li>Cada etapa paga pela sua posição, e o troféu da copa paga um prêmio a mais. Rivais mais difíceis e copas mais longas pagam mais.</li>
        <li>O dinheiro compra outros carros e as peças da oficina (motor, câmbio, pneus, peso e freios), carro por carro.</li>
        <li>As copas abrem em ordem: um pódio na anterior abre a seguinte.</li>
        <li>As peças da carreira são só dela. A aba Mecânica da Garagem continua livre no resto do jogo.</li>
      </ul>
      <button type="button" data-foco onClick={aoComecar} className={cn(BOTAO_FORTE, "justify-center")}>COMEÇAR A CARREIRA</button>
    </div>
  )
}

function Copas({ c, escolhas, aoTrocar, aoCampeonato, aoLoja }: { c: Car3D; escolhas: Escolhas; aoTrocar: (c: Car3D) => void; aoCampeonato: () => void; aoLoja: () => void }) {
  const [id, setId] = useState(() => [...COPAS].reverse().find((x) => copaAberta(c, x.id))?.id ?? COPAS[0].id)
  const [nivel, setNivel] = useState<Nivel>("pareo")
  const andamento = lerCampeonato(), ocupado = andamento && !acabou(andamento) ? andamento : null
  if (!c.carros.length) return <p className="text-[14px]">Sem carro ainda. <button type="button" onClick={aoLoja} className="underline">Compre o primeiro na concessionária.</button></p>
  const comecar = () => {
    gravarCampeonato(novoCampeonato({ copa: id, carro: c.atual!, acerto: escolhas.acerto, nivel, quantos: escolhas.quantos, classificacao: false, semente: Math.floor(Math.random() * 2 ** 31), carreira: true }))
    aoCampeonato()
  }
  return (
    <div className="flex flex-col gap-4">
      {ocupado && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-[13px]">
          <span>{ocupado.carreira ? "Copa da carreira em andamento" : "Há uma copa fora da carreira em andamento"}: <b>{copaDe(ocupado).nome}</b>, etapa {ocupado.resultados.length + 1}.</span>
          <button type="button" data-foco onClick={aoCampeonato} className={BOTAO_LEVE}>Abrir a copa</button>
        </div>
      )}
      <div role="radiogroup" aria-label="Copa" className="grid gap-2 sm:grid-cols-3">
        {COPAS.map((x, k) => {
          const aberta = copaAberta(c, x.id), ativa = x.id === id, melhor = c.melhor[x.id]
          return (
            <button
              key={x.id} type="button" role="radio" aria-checked={ativa} disabled={!aberta} onClick={() => setId(x.id)}
              className={cn("flex flex-col items-start gap-1 rounded-xl border p-3 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-red-500 disabled:opacity-50", ativa ? "border-red-500/60 bg-red-500/10" : "border-border bg-surface hover:border-border-strong")}
            >
              <span className="flex w-full items-center justify-between font-display text-[15px] font-bold">{x.nome}{!aberta ? <Lock className="size-4 text-faint-foreground" /> : melhor ? <span className="text-[12px] text-amber-400">{melhor}º</span> : null}</span>
              <span className="text-[12px] text-muted-foreground">{aberta ? `${x.etapas.length} etapas · ×${PESO_COPA[x.id] ?? 1} no prêmio${FOLGA_CARREIRA[x.id] ? " · rivais mais calmos" : ""}` : `Pódio na ${COPAS[k - 1].nome} abre esta`}</span>
            </button>
          )
        })}
      </div>
      <Seletor nome="Rivais" valor={nivel} aoMudar={setNivel} classeOpcao={OPCAO_COMPACTA}
        opcoes={NIVEIS.map((n) => ({ valor: n, rotulo: `${NOME_NIVEL[n]} ×${PESO_NIVEL[n]}` }))}
        dica={`Vencer uma etapa paga ${reais(premioDaEtapa(0, false, id, nivel))}; o título, mais ${reais(premioDaCopa(1, id, nivel))}.`} />
      <Seletor nome="Carro" valor={c.atual} aoMudar={(v) => aoTrocar({ ...c, atual: v })} classeOpcao={OPCAO_COMPACTA}
        opcoes={c.carros.map((x) => ({ valor: x as string | null, rotulo: `${carroDe(x).nome}${temPreparacao(prepDe(c, x)) ? " ★" : ""}` }))}
        dica="★: com peças da oficina. Os rivais correm com os outros carros da mesma classe, de fábrica." />
      <button type="button" data-foco disabled={!!ocupado} onClick={comecar} className={cn(BOTAO_FORTE, "justify-center")}>
        COMEÇAR A {(COPAS.find((x) => x.id === id) ?? COPAS[0]).nome.toUpperCase()}
      </button>
    </div>
  )
}

function Oficina({ c, aoTrocar, aoLoja }: { c: Car3D; aoTrocar: (c: Car3D) => void; aoLoja: () => void }) {
  const [id, setId] = useState(c.atual ?? c.carros[0])
  const [certeza, setCerteza] = useState(false)
  const carro = id ? carroDe(id) : null
  const prep = id ? prepDe(c, id) : null
  const fichas = useMemo(() => (carro && prep ? { fabrica: fichaDoCarro(carro.def), agora: fichaDoCarro(preparar(carro.def, prep)) } : null), [carro, prep])
  if (!carro || !prep || !fichas) return <p className="text-[14px]">Sem carro ainda. <button type="button" onClick={aoLoja} className="underline">Compre o primeiro na concessionária.</button></p>
  const andamento = lerCampeonato(), naCopa = !!andamento?.carreira && !acabou(andamento) && andamento.carro === carro.id
  return (
    <div className="flex flex-col gap-3">
      <Seletor nome="Carro" valor={id} aoMudar={(v) => { setId(v); setCerteza(false) }} classeOpcao={OPCAO_COMPACTA} opcoes={c.carros.map((x) => ({ valor: x, rotulo: carroDe(x).nome }))} />
      {GRUPOS_PREP.map((g) => (
        <div key={g.chave} className="flex flex-col gap-1">
          <div className="text-[11px] font-semibold uppercase tracking-[0.1em] text-faint-foreground">{g.nome}</div>
          <div className="flex flex-wrap gap-1.5">
            {g.pecas.map((p, k) => {
              const posta = (prep[g.chave] ?? 0) === k, tem = temPeca(c, carro.id, g.chave, k), preco = precoDaPeca(carro, g.chave, k)
              const pode = posta || tem || c.dinheiro >= preco
              return (
                <button
                  key={p.id} type="button" title={p.resumo} disabled={!pode || posta} onClick={() => aoTrocar(instalarPeca(c, carro, g.chave, k)!)}
                  className={cn("flex flex-col items-start rounded-lg border px-2.5 py-1 text-left text-[12px] outline-none focus-visible:ring-2 focus-visible:ring-red-500 disabled:cursor-default", posta ? "border-red-500/60 bg-red-500/10 text-foreground" : "border-border bg-surface hover:border-border-strong", !pode && "opacity-50")}
                >
                  <span className="font-semibold">{p.nome}</span>
                  <span className={cn("tabular-nums", posta ? "text-muted-foreground" : tem ? "text-green" : "text-muted-foreground")}>{posta ? "instalada" : tem ? "comprada" : reais(preco)}</span>
                </button>
              )
            })}
          </div>
        </div>
      ))}
      <FichaPrep fabrica={fichas.fabrica} agora={fichas.agora} preparado={temPreparacao(prep)} nota="Na carreira, os rivais correm com os outros carros da mesma classe, de fábrica. Peça comprada fica guardada: voltar ao Original e pôr de novo não custa nada." />
      <div className="flex justify-end">
        <button
          type="button" disabled={c.carros.length < 2 || naCopa} onClick={() => (certeza ? aoTrocar(venderCarro(c, carro)!) : setCerteza(true))} className={BOTAO_LEVE}
          title={c.carros.length < 2 ? "É o seu único carro" : naCopa ? "Está correndo uma copa" : undefined}
        >
          {certeza ? `Vender mesmo por ${reais(precoDoCarro(carro) * CARREIRA.revenda)}? As peças vão junto` : `Vender (${reais(precoDoCarro(carro) * CARREIRA.revenda)})`}
        </button>
      </div>
    </div>
  )
}

function Loja({ c, aoTrocar }: { c: Car3D; aoTrocar: (c: Car3D) => void }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {[...CARROS_CARREIRA].sort((a, b) => precoDoCarro(a) - precoDoCarro(b)).map((x) => {
        const preco = precoDoCarro(x), tem = c.carros.includes(x.id), pode = !tem && c.dinheiro >= preco
        return (
          <div key={x.id} className={cn("flex items-center justify-between gap-2 rounded-xl border px-3 py-2", tem ? "border-green/40 bg-green/5" : "border-border bg-surface")}>
            <div className="min-w-0">
              <div className="font-display text-[14px] font-bold">{x.nome}</div>
              <div className="text-[12px] text-muted-foreground">{nomeDaClasse(x)} · <span className="tabular-nums">{reais(preco)}</span></div>
            </div>
            {tem ? <span className="text-[12px] font-semibold text-green">Na garagem</span> : (
              <button type="button" disabled={!pode} onClick={() => aoTrocar(comprarCarro(c, x)!)} className={BOTAO_LEVE}>Comprar</button>
            )}
          </div>
        )
      })}
    </div>
  )
}
