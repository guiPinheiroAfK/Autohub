import { useEffect, useState } from "react"
import { ArrowLeft, Bot, Check, Dices, Flag, Paintbrush, Wrench } from "lucide-react"
import { CARRO_PADRAO, CLASSES, GARAGEM } from "@/game/autodash/v4/carros"
import { precoDaPeca } from "@/game/autodash/v4/carreira"
import { hex, km, miniatura } from "@/game/autodash/v4/lobby"
import { PISTAS } from "@/game/autodash/v4/pista"
import { AJUSTES_FINOS, GRUPOS_PREP, type GrupoPrep, PREPARACAO_ORIGINAL, type Preparacao } from "@/game/autodash/v4/preparacao"
import { CHAVE_ACERTO, CHAVE_CARRO, acertoDe, defDe, gravar, lerAcerto } from "@/game/autodash/v4/salvos"
import { PINTURAS, type VisualCarro, coresDe, lerVisual, salvarVisual } from "@/game/autodash/v4/visual"
import { CLASSES_SORTEIO, type ClasseSorteio } from "@/game/autodash/v4/online/protocolo"
import { GRUPOS_LIVRES, GRUPOS_PAGOS, cabe, custoDaPrep, orcamentoDo } from "@/game/autodash/v4/online/oficina"
import { type Sessao, SalaHost } from "@/game/autodash/v4/online/sala"
import { type ConduzSorteio, NOME_CLASSE_SORTEIO, SORTEIO, faltam } from "@/game/autodash/v4/online/sorteio"
import { cn } from "@/lib/utils"
import { BOTAO_FORTE, BOTAO_LEVE } from "./estilo"
import { Garagem } from "./Garagem"
import { PreviaCarro } from "./PreviaCarro"
import { OPCAO_COMPACTA, Seletor } from "./Seletor"

const ROTULO = "text-[11px] font-semibold uppercase tracking-[0.12em] text-faint-foreground"
const reais = (n: number) => `R$ ${n.toLocaleString("pt-BR")}`
const grupo = (g: GrupoPrep) => GRUPOS_PREP.find((x) => x.chave === g)!

interface Props {
  sessao: Sessao
  /** Só no dono: conduz as fases (e o "Começar já"). */
  conduz: ConduzSorteio | null
  codigo: string | null
  aviso: string | null
  sair: () => void
  procurarOutra: () => void
}

/**
 * A sala de sorteio (estudo 22, frente 5; dono, 26/12): espera por gente (30 s; sozinho, entram
 * bots), votação da classe e da classificação (15 s), e a oficina rápida (60 s ou todos prontos):
 * o carro sorteado, um dinheiro para a mecânica básica e o resto de graça (acerto, suspensão,
 * aero, ajuste fino e estética). Quem decide e conta o tempo é o dono da sala.
 */
export function SalaSorteio({ sessao: s, conduz, codigo, aviso, sair, procurarOutra }: Props) {
  // a contagem regressiva: redesenha algumas vezes por segundo
  const [, setTique] = useState(0)
  useEffect(() => { const id = setInterval(() => setTique((t) => t + 1), 250); return () => clearInterval(id) }, [])
  const st = s.cfg.sorteio
  const fora = s.hostSaiu || (!!s.aviso && !s.host)

  return (
    <div className="sempre-escuro flex min-h-dvh flex-col bg-background font-sans text-foreground">
      <header className="flex shrink-0 items-center gap-3 border-b border-border px-4 py-3 lg:px-6">
        <Dices className="size-5 text-red-400" />
        <h1 className="font-display text-[17px] font-bold">Sorteio <span className="font-medium text-muted-foreground">· {st ? FASE[st.fase] : "entrando"}</span></h1>
        {st && !fora && <span className="ml-2 rounded-lg bg-red-600/20 px-2 py-0.5 font-display text-lg font-bold tabular-nums text-red-300" aria-live="polite">{faltam(st, s.agoraSala())} s</span>}
        <button type="button" onClick={sair} className={`${BOTAO_LEVE} ml-auto`}><ArrowLeft className="size-4" /> Sair</button>
      </header>
      <main className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 gap-x-8 gap-y-5 px-4 py-5 lg:grid-cols-[1fr_1.2fr] lg:px-6">
        <section className="flex min-w-0 flex-col gap-4">
          {fora || !st ? (
            <div className="space-y-3 rounded-2xl border border-border bg-surface p-4">
              <p className="text-amber-400">{s.aviso ?? "Conectando à sala…"}</p>
              {fora && <button type="button" onClick={procurarOutra} className={`${BOTAO_FORTE} justify-center`}><Dices className="size-5" /> Procurar outra sala</button>}
            </div>
          ) : (
            <>
              {aviso && <p className="text-[12px] text-amber-400">{aviso}</p>}
              <Jogadores s={s} />
              {st.fase === "espera" && (
                <div className="rounded-2xl border border-border bg-surface p-4 text-[13px]">
                  <p>{s.humanos.length > 1 ? "Tem gente! A votação abre no fim da contagem." : `Esperando alguém entrar${codigo ? ` (sala ${codigo})` : ""}. Sem ninguém, entram bots e a corrida sai do mesmo jeito.`}</p>
                  {conduz && s.humanos.length > 1 && <button type="button" onClick={() => conduz.comecarJa()} className={`${BOTAO_FORTE} mt-3 w-full justify-center`}><Flag className="size-5" /> Votar já</button>}
                </div>
              )}
            </>
          )}
        </section>
        <section className="flex min-w-0 flex-col gap-3">
          {st && !fora && st.fase === "votacao" && <Votacao s={s} />}
          {st && !fora && st.fase === "oficina" && <Oficina s={s} />}
          {st && !fora && st.fase === "espera" && (
            <div className="rounded-2xl border border-border bg-surface p-4 text-[13px] text-muted-foreground">
              <p className="font-display text-base font-bold text-foreground">Como funciona</p>
              <ol className="mt-2 list-decimal space-y-1 pl-5">
                <li>Todos votam a classe do carro (Rua, GT, Proto ou Qualquer) e se tem classificação. Empate: sorteio.</li>
                <li>Sai a pista e um carro da classe para cada um.</li>
                <li>Oficina de {SORTEIO.oficina / 1000} s: dinheiro para a mecânica; acerto, suspensão, aero e estética de graça.</li>
                <li>Corrida de {SORTEIO.voltas} voltas.</li>
              </ol>
            </div>
          )}
        </section>
      </main>
    </div>
  )
}

const FASE = { espera: "esperando gente", votacao: "votação", oficina: "oficina" } as const

function Jogadores({ s }: { s: Sessao }) {
  const oficina = s.cfg.sorteio?.fase === "oficina"
  return (
    <div className="rounded-2xl border border-border bg-surface p-4">
      <span className={ROTULO}>Na sala · {s.jogadores.length}</span>
      <ul className="mt-2 flex flex-col gap-1">
        {s.jogadores.map((j) => {
          const tinta = coresDe(j.visual), carro = GARAGEM.find((c) => c.id === j.carro)
          const votou = s.cfg.sorteio?.votos.some((v) => v.id === j.id)
          return (
            <li key={j.id} className={cn("flex items-center gap-2.5 rounded-lg px-2 py-1.5", j.id === s.eu && "bg-yellow-400/10")}>
              <span className="size-5 shrink-0 rounded-md border border-border-strong" style={{ background: `linear-gradient(135deg, ${hex(tinta.corpo)} 60%, ${hex(tinta.detalhe)} 60%)` }} aria-hidden />
              <span className={cn("font-display font-bold", j.id === s.eu && "text-yellow-400")}>{j.nome}</span>
              {j.bot && <span className="flex items-center gap-1 rounded bg-surface-2 px-1.5 text-[10px] uppercase text-muted-foreground"><Bot className="size-3" /> bot</span>}
              <span className="ml-auto text-[12px] text-muted-foreground">
                {oficina && carro && <span className="mr-2 font-display font-semibold text-foreground">{carro.nome}</span>}
                {j.bot ? "" : s.cfg.sorteio?.fase === "votacao" ? (votou ? <span className="text-green-400">votou</span> : "votando…") : oficina ? (j.pronto ? <span className="text-green-400"><Check className="inline size-3.5" /> pronto</span> : "na oficina…") : ""}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** Os votos: cada clique manda (e troca) o meu; ao lado, quantos votaram em cada opção. */
function Votacao({ s }: { s: Sessao }) {
  const votos = s.cfg.sorteio?.votos ?? [], meu = votos.find((v) => v.id === s.eu)
  const [classe, setClasse] = useState<ClasseSorteio | null>(meu?.classe ?? null)
  const [classif, setClassif] = useState<boolean | null>(meu?.classif ?? null)
  const votar = (c: ClasseSorteio | null, q: boolean | null) => {
    setClasse(c); setClassif(q)
    // o voto só sai com as duas escolhas; até lá, a que falta vale "tanto faz" no sorteio
    if (c && q !== null) s.votar(c, q)
  }
  const botao = (ativo: boolean, n: number, rotulo: string, f: () => void) => (
    <button type="button" onClick={f} className={cn("flex flex-1 flex-col items-center gap-0.5 rounded-xl border px-2 py-3 font-display font-bold outline-none focus-visible:ring-2 focus-visible:ring-red-500", ativo ? "border-red-500/70 bg-red-500/15" : "border-border bg-surface-2 hover:border-border-strong")}>
      <span className="text-base">{rotulo}</span>
      <span className="text-[11px] font-normal text-muted-foreground">{n} {n === 1 ? "voto" : "votos"}</span>
    </button>
  )
  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-4">
      <div>
        <span className={ROTULO}>Classe do carro</span>
        <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {CLASSES_SORTEIO.map((c) => <div key={c} className="flex">{botao(classe === c, votos.filter((v) => v.classe === c).length, NOME_CLASSE_SORTEIO[c], () => votar(c, classif ?? false))}</div>)}
        </div>
      </div>
      <div>
        <span className={ROTULO}>Classificação</span>
        <div className="mt-1.5 flex gap-2">
          {botao(classif === true, votos.filter((v) => v.classif).length, `Com (${SORTEIO.classif} min)`, () => votar(classe ?? "qualquer", true))}
          {botao(classif === false, votos.filter((v) => !v.classif).length, "Sem", () => votar(classe ?? "qualquer", false))}
        </div>
      </div>
      <p className="text-[12px] text-muted-foreground">{meu ? "Voto contado (dá para trocar até o fim)." : "Escolha e o voto sai na hora."} Empate, ou ninguém votou: sai no sorteio. "Qualquer" sorteia a classe, todos na mesma.</p>
    </div>
  )
}

/** A oficina rápida: o carro sorteado, o dinheiro para a mecânica e o resto de graça. */
function Oficina({ s }: { s: Sessao }) {
  const st = s.cfg.sorteio!
  const eu = s.euJogador
  const carro = GARAGEM.find((c) => c.id === eu?.carro) ?? CARRO_PADRAO
  const orcamento = orcamentoDo(carro, st.orcamento)
  const [acertoId, setAcertoId] = useState(() => lerAcerto(carro).id)
  const [visual, setVisual] = useState<VisualCarro>(() => lerVisual(carro.id))
  const [prep, setPrep] = useState<Preparacao>({ ...PREPARACAO_ORIGINAL })
  const [pronto, setPronto] = useState(false)
  const [garagem, setGaragem] = useState(false)
  const pista = PISTAS.find((p) => p.id === s.pista)

  /** Manda (e guarda o carro e o acerto: é o que o jogo lê ao montar a pista; a preparação vai só pela sala). */
  const mandar = (m: { acerto?: string; visual?: VisualCarro; prep?: Preparacao; pronto?: boolean }) => {
    const a = acertoDe(carro, m.acerto ?? acertoId), v = m.visual ?? visual
    gravar(CHAVE_CARRO, carro.id); gravar(CHAVE_ACERTO, a.id); salvarVisual(carro.id, v)
    s.perfil({ idFisica: defDe(carro, a).id, carro: carro.id, visual: v, prep: m.prep ?? prep, pronto: m.pronto ?? pronto })
  }
  // o carro chegou (ou mudou): começa do acerto e da estética guardados dele, mecânica original
  const [visto, setVisto] = useState<string | null>(null)
  useEffect(() => {
    if (!eu || visto === carro.id) return
    setVisto(carro.id)
    const a = lerAcerto(carro).id, v = lerVisual(carro.id), p = { ...PREPARACAO_ORIGINAL }
    setAcertoId(a); setVisual(v); setPrep(p); setPronto(false)
    mandar({ acerto: a, visual: v, prep: p, pronto: false })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [carro.id, !!eu])

  const trocarPeca = (g: GrupoPrep, k: number) => { const n = { ...prep, [g]: k }; setPrep(n); mandar({ prep: n }) }
  const gasto = custoDaPrep(carro, prep)
  const marcar = () => { setPronto(!pronto); mandar({ pronto: !pronto }) }

  const linhaPeca = (g: GrupoPrep, paga: boolean) => {
    const gr = grupo(g), k = prep[g] ?? 0
    return (
      <Seletor key={g} nome={gr.nome} valor={k} aoMudar={(v) => trocarPeca(g, v)} classeOpcao={OPCAO_COMPACTA}
        opcoes={gr.pecas.map((pc, i) => ({
          valor: i, titulo: pc.resumo,
          rotulo: paga && i ? <>{pc.nome} <span className="opacity-70">{reais(precoDaPeca(carro, g, i))}</span></> : pc.nome,
          desligada: paga && !cabe(carro, prep, g, i, orcamento),
        }))}
        dica={gr.pecas[k]?.resumo} />
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-4">
        {pista && (() => { const mini = miniatura(pista); return (
          <svg viewBox={`-60 -60 ${mini.largura + 120} ${mini.altura + 120}`} className="h-16 w-24 shrink-0" aria-hidden>
            <path d={mini.caminho} fill="none" stroke="#ef4444" strokeWidth={Math.max(mini.largura, mini.altura) / 40} strokeLinejoin="round" />
          </svg>) })()}
        <div className="min-w-0">
          <span className={ROTULO}>Saiu no sorteio</span>
          <p className="font-display text-lg font-bold leading-tight">{pista?.nome ?? s.pista} <span className="text-[13px] font-medium text-muted-foreground">{pista ? km(miniatura(pista).comprimento) : ""} · {SORTEIO.voltas} voltas · {st.classif ? `classificação de ${SORTEIO.classif} min` : "sem classificação"}</span></p>
          <p className="text-[13px]">Seu carro: <b className="font-display">{carro.nome}</b> <span className="text-muted-foreground">({st.classe ? CLASSES[st.classe].nome : ""})</span></p>
        </div>
      </div>

      <div className="flex flex-col gap-2.5 rounded-2xl border border-border bg-surface p-4">
        <div className="flex items-center gap-2">
          <span className={ROTULO}>Estética e acerto · de graça</span>
          <button type="button" onClick={() => setGaragem(true)} className={`${BOTAO_LEVE} ml-auto`}><Paintbrush className="size-4" /> Garagem</button>
        </div>
        <PreviaCarro def={carro.def} visual={visual} rotulo={`Prévia do ${carro.nome} sorteado girando`} className="aspect-[16/9]" />
        {garagem && <Garagem carro={carro.id} semMecanica aoFechar={() => { setGaragem(false); const v = lerVisual(carro.id); setVisual(v); mandar({ visual: v }) }} />}
        <p className="text-[11px] text-muted-foreground">Na Garagem, só a estética vale aqui: a mecânica da sala é a desta oficina.</p>
        <Seletor nome="Acerto" valor={acertoId} aoMudar={(id) => { setAcertoId(id); mandar({ acerto: id }) }} classeOpcao={OPCAO_COMPACTA}
          opcoes={carro.acertos.map((a) => ({ valor: a.id, rotulo: a.nome, titulo: a.resumo }))} dica={acertoDe(carro, acertoId).resumo} />
        <Seletor nome="Pintura" valor={visual.pintura} aoMudar={(v) => { const n = { ...visual, pintura: v, equipe: -1 }; setVisual(n); mandar({ visual: n }) }}
          opcoes={PINTURAS.map((p, i) => ({ valor: i, titulo: p.nome, rotulo: <span className="block size-[18px] rounded-full border border-black/30" style={{ background: hex(p.corpo), boxShadow: `inset -5px -5px 0 ${hex(p.detalhe)}` }}><span className="sr-only">{p.nome}</span></span> }))}
          classeOpcao="rounded-full p-[3px]" />
        {GRUPOS_LIVRES.map((g) => linhaPeca(g, false))}
        {AJUSTES_FINOS.map((a) => (
          <Seletor key={a.chave} nome={a.nome} valor={prep[a.chave] ?? 0} classeOpcao={OPCAO_COMPACTA}
            aoMudar={(v) => { const n = { ...prep, [a.chave]: v }; setPrep(n); mandar({ prep: n }) }}
            opcoes={Array.from({ length: 2 * a.max + 1 }, (_, i) => i - a.max).map((v) => ({ valor: v, rotulo: v > 0 ? `+${v}` : String(v) }))}
            dica={a.dica(prep[a.chave] ?? 0)} />
        ))}
      </div>

      <div className="flex flex-col gap-2.5 rounded-2xl border border-border bg-surface p-4">
        <div className="flex items-center gap-2">
          <Wrench className="size-4 text-red-400" />
          <span className={ROTULO}>Mecânica · {reais(orcamento)} para gastar</span>
          <span className={cn("ml-auto font-display font-bold tabular-nums", gasto > orcamento ? "text-red-400" : "text-green-400")}>sobra {reais(orcamento - gasto)}</span>
        </div>
        {GRUPOS_PAGOS.map((g) => linhaPeca(g, true))}
        <p className="text-[11px] text-muted-foreground">Os preços são os da carreira. Peça leve ou forte gasta mais rápido quando o dano está ligado.</p>
      </div>

      <button type="button" onClick={marcar} className={cn(BOTAO_FORTE, "justify-between rounded-2xl px-6 py-4", pronto && "from-emerald-600/30 to-emerald-800/30 text-emerald-200 ring-1 ring-inset ring-emerald-400/50")}>
        <span className="flex items-center gap-2 font-display text-xl font-bold tracking-wide">{pronto ? <><Check className="size-5" /> PRONTO</> : "ESTOU PRONTO"}</span>
        <span className="text-[13px] opacity-80">{pronto ? "esperando os outros (clique para mexer mais)" : `ou larga em ${faltam(st, s.agoraSala())} s do jeito que estiver`}</span>
      </button>
      {s instanceof SalaHost && <p className="text-[12px] text-muted-foreground">Todos prontos: a corrida começa na hora.</p>}
    </div>
  )
}
