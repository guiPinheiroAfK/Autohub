import { useState } from "react"
import { Banknote, BookOpen, CalendarDays, Car, Handshake, History, House, ListOrdered, Mail, TriangleAlert, Wrench } from "lucide-react"
import { acabou, copaDe, gravarCampeonato, lerCampeonato } from "@/game/autodash/v4/campeonato"
import { CARREIRA, type Carreira as Car3D, type Retrospectiva as Retro, gravarCarreira, lerCarreira, novaCarreira, reais } from "@/game/autodash/v4/carreira"
import { precoDoReparo } from "@/game/autodash/v4/carreira-equipe"
import { apostar, boasVindas, copaDoEvento, fecharCopa, fecharTemporada, largar, provaDoEvento } from "@/game/autodash/v4/carreira-eventos"
import { cenaDaLargada, cenaPendente, cenaPorId, comHistoria, verCena } from "@/game/autodash/v4/carreira-historia"
import { naoLidas } from "@/game/autodash/v4/carreira-mensagens"
import { patrocinadorDe } from "@/game/autodash/v4/carreira-patrocinio"
import { type EventoCarreira, anoDa, eventosDaTemporada, nivelDe, progressoDoNivel, proximoEvento, tituloDoNivel } from "@/game/autodash/v4/carreira-temporada"
import { CARROS } from "@/game/autodash/v4/carros"
import type { Escolhas } from "@/game/autodash/v4/lobby"
import type { Prova } from "@/game/autodash/v4/prova"
import { cn } from "@/lib/utils"
import { Janela } from "./Janela"
import { BOTAO_FORTE, BOTAO_LEVE } from "./estilo"
import { CartaoEvento, Calendario } from "./carreira/Calendario"
import { Cena } from "./carreira/Cena"
import { CapituloAtual } from "./carreira/Historia"
import { Barra, Caixa } from "./carreira/comum"
import { TOQUE, andarNoHub, css } from "./carreira/hub"
import { Equipe } from "./carreira/Equipe"
import { Mensagens } from "./carreira/Mensagens"
import { Loja, Oficina } from "./carreira/Oficina"
import { Historico, Retrospectiva, Tabela } from "./carreira/Tabela"

type Aba = "inicio" | "historia" | "calendario" | "oficina" | "loja" | "equipe" | "mensagens" | "tabela" | "historico"
const ABAS: readonly [Aba, string, typeof House][] = [
  ["inicio", "Início", House], ["historia", "História", BookOpen], ["calendario", "Calendário", CalendarDays], ["oficina", "Garagem", Wrench], ["loja", "Concessionária", Car],
  ["equipe", "Patrocínio e equipe", Handshake], ["mensagens", "Mensagens", Mail], ["tabela", "Tabela e rivais", ListOrdered], ["historico", "Temporadas", History],
]
const nomeCarro = (id: string | null) => CARROS.find((x) => x.id === id)?.nome ?? ""

interface Props {
  escolhas: Escolhas
  /** Abre a janela do campeonato (a tabela da copa da carreira em andamento). */
  aoCampeonato: () => void
  /** Corre a próxima etapa da copa gravada (a página monta a prova dela). */
  aoEtapa: () => void
  /** Corre um evento avulso da carreira. */
  aoProva: (p: Prova) => void
  aoFechar: () => void
}

/**
 * A carreira (dono, 24/12: "suba o nível do carreira, suba mesmo"): o hub da temporada, com a
 * próxima prova, o calendário, o dinheiro, o nível, o patrocínio, a garagem, a caixa de mensagens e
 * a tabela; no fim do ano, a retrospectiva. As copas correm no Campeonato de sempre; os outros
 * eventos vão direto para a pista. No celular as abas rolam de lado e tudo tem 44 px no dedo; no
 * controle, a cruz anda entre os botões (comum.tsx andarNoHub) e A confirma.
 */
export function Carreira({ escolhas, aoCampeonato, aoEtapa, aoProva, aoFechar }: Props) {
  // a copa da carreira que acabou (o jogo grava a última etapa): ao abrir, fecha o evento dela se
  // ainda não fechou (de novo não muda nada: fecharCopa não conta duas vezes)
  // a história (estudo 22): o save sem ela ganha o capítulo do progresso já aqui, gravado, para o
  // nível que subir depois não pular capítulo
  const [c, setC] = useState(() => {
    const lida = lerCarreira(), cp = lerCampeonato()
    const x = lida && comHistoria(lida)
    if (x && x !== lida) gravarCarreira(x)
    if (!x || !cp?.carreira || !cp.evento || !acabou(cp) || x.feitos[cp.evento]) return x
    const n = fecharCopa(x, cp).carreira
    gravarCarreira(n)
    return n
  })
  /** A cena aberta à mão: a da largada (e depois larga) ou uma revista na aba História. */
  const [cenaMao, setCenaMao] = useState<{ id: string; depois?: (n: Car3D) => void } | null>(null)
  const [aba, setAba] = useState<Aba>(() => (c && c.carros.length ? "inicio" : "loja"))
  const [retro, setRetro] = useState<Retro | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const troca = (n: Car3D | null) => { if (!n) return; gravarCarreira(n); setC(n) }

  const camp = lerCampeonato()

  if (!c) return <Janela titulo="Carreira" aoFechar={aoFechar} className="w-[min(46rem,94vw)]"><Comeco aoComecar={() => { troca(boasVindas(novaCarreira())); setAba("loja") }} /></Janela>

  const copaAtiva = camp && !acabou(camp) ? camp : null
  const copaEm = copaAtiva?.carreira && copaAtiva.evento ? copaAtiva.evento : null
  const ocupada = !!copaAtiva
  // a prova-chave da história passa antes pela cena da largada (uma vez)
  const correr = (ev: EventoCarreira, aposta?: string) => {
    const cena = cenaDaLargada(c, ev)
    if (cena) { setCenaMao({ id: cena.id, depois: (n) => largarDe(n, ev, aposta) }); return }
    largarDe(c, ev, aposta)
  }
  const largarDe = (c: Car3D, ev: EventoCarreira, aposta?: string) => {
    setAviso(null)
    if (ev.tipo === "copa") {
      if (copaEm === ev.id) { aoEtapa(); return }
      if (ocupada) { setAviso("Há uma copa em andamento: termine ou desista dela no Campeonato."); return }
    }
    let base: Car3D | null = c
    if (ev.tipo === "aposta" && aposta && ev.rival) base = apostar(c, ev.rival, aposta)
    const n = base && largar(base, ev)
    if (!n) { setAviso("Não deu para largar: falta a inscrição ou um carro."); return }
    troca(n)
    const semente = Math.floor(Math.random() * 2 ** 31)
    if (ev.tipo === "copa") { gravarCampeonato(copaDoEvento(n, ev, escolhas.acerto, semente)); aoEtapa(); return }
    aoProva(provaDoEvento(n, ev, escolhas.acerto, semente))
  }
  const fecharAno = () => { const r = fecharTemporada(c); troca(r.carreira); setRetro(r.retro) }

  const nivel = nivelDe(c.xp), prog = progressoDoNivel(c.xp), cartas = naoLidas(c)
  const pat = c.patrocinio?.temporada === c.temporada ? patrocinadorDe(c.patrocinio.id) : null
  // a cena da vez: a aberta à mão ou a primeira da fila (a reação depois da prova, o capítulo novo)
  const cena = cenaMao ? cenaPorId(cenaMao.id) : !retro ? cenaPendente(c) : null
  const fimDaCena = () => {
    if (!cena) return
    const n = verCena(c, cena.id)
    troca(n)
    const depois = cenaMao?.depois
    setCenaMao(null)
    depois?.(n)
  }
  return (
    <Janela titulo={`Carreira · Temporada ${c.temporada} (${anoDa(c.temporada)})`} aoFechar={aoFechar} className="w-[min(62rem,96vw)]">
      {cena ? <Cena cena={cena} aoFim={fimDaCena} /> : retro ? <Retrospectiva r={retro} aoSeguir={() => { setRetro(null); setAba("inicio") }} /> : (
        <div className="flex flex-col gap-3" onKeyDown={andarNoHub}>
          {/* o painel de cima: dinheiro, nível, patrocínio e o carro */}
          <div className="grid gap-2 sm:grid-cols-[auto_1fr_auto]">
            <div className="flex flex-col justify-center">
              <div className="text-[11px] uppercase tracking-[0.12em] text-faint-foreground">Na conta</div>
              <div className="flex items-center gap-2 font-display text-2xl font-bold tabular-nums"><Banknote className="size-6 text-green" />{reais(c.dinheiro)}</div>
              {c.divida > 0 && <div className="text-[12px] text-red-400">Dívida na oficina: {reais(c.divida)} (sai dos próximos prêmios)</div>}
            </div>
            <div className="flex min-w-0 flex-col justify-center gap-1 sm:px-3">
              <div className="flex items-baseline justify-between gap-2 text-[13px]"><b>Nível {nivel} · {tituloDoNivel(nivel)}</b><span className="text-[11px] tabular-nums text-muted-foreground">{prog.proximo ? `${c.xp} / ${prog.proximo} XP` : `${c.xp} XP`}</span></div>
              <Barra fracao={prog.fracao} rotulo="Reputação até o próximo nível" />
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[12px]">
              {pat ? <span className="rounded-md px-2 py-0.5 font-display font-black tracking-wide" style={{ color: css(pat.cor), background: css(pat.fundo) }}>{pat.nome.toUpperCase()}</span> : <span className="text-muted-foreground">Sem patrocinador</span>}
              {c.atual && <span className="text-muted-foreground">· {nomeCarro(c.atual)}{c.dano[c.atual] ? <TriangleAlert className="ml-1 inline size-3.5 text-amber-400" role="img" aria-label="amassado" /> : null}</span>}
            </div>
          </div>

          <div role="tablist" aria-label="Carreira" className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 [scrollbar-width:thin]">
            {ABAS.map(([id, nome, Icone]) => (
              <button key={id} type="button" role="tab" aria-selected={aba === id} onClick={() => setAba(id)} className={cn(BOTAO_LEVE, TOQUE, "shrink-0", aba === id && "border-red-500/60 text-foreground")}>
                <Icone className="size-4" />{nome}{id === "mensagens" && cartas > 0 && <span className="rounded-full bg-red-600 px-1.5 text-[11px] font-bold text-white">{cartas}</span>}
              </button>
            ))}
          </div>

          {aviso && <p role="status" className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-[13px]">{aviso}</p>}
          {aba === "inicio" && <Inicio c={c} aoCorrer={correr} copaEm={copaEm} ocupada={ocupada} aoCampeonato={aoCampeonato} aoAba={setAba} />}
          {aba === "historia" && <CapituloAtual c={c} aoCorrer={correr} copaEm={copaEm} ocupada={ocupada} aoRever={(id) => setCenaMao({ id })} completo />}
          {aba === "calendario" && <Calendario c={c} aoCorrer={correr} copaEm={copaEm} ocupada={ocupada} aoFecharTemporada={fecharAno} />}
          {aba === "oficina" && <Oficina c={c} aoTrocar={troca} aoLoja={() => setAba("loja")} />}
          {aba === "loja" && <Loja c={c} aoTrocar={troca} />}
          {aba === "equipe" && <Equipe c={c} aoTrocar={troca} />}
          {aba === "mensagens" && <Mensagens c={c} aoTrocar={troca} />}
          {aba === "tabela" && <Tabela c={c} />}
          {aba === "historico" && <Historico c={c} />}
          {c.extrato.length > 0 && aba === "inicio" && (
            <details className="text-[12px] text-muted-foreground">
              <summary className="cursor-pointer">Extrato</summary>
              <ul className="mt-1 flex flex-col gap-0.5">{c.extrato.map((g, k) => <li key={k} className="flex justify-between gap-3"><span>{g.oque}</span><span className={cn("tabular-nums", g.quanto >= 0 ? "text-green" : "text-red-400")}>{g.quanto >= 0 ? "+" : "−"}{reais(Math.abs(g.quanto))}</span></li>)}</ul>
            </details>
          )}
        </div>
      )}
    </Janela>
  )
}

/** A primeira página: a próxima prova em destaque, a copa em andamento, o reparo e o que vem depois. */
function Inicio({ c, aoCorrer, copaEm, ocupada, aoCampeonato, aoAba }: { c: Car3D; aoCorrer: (ev: EventoCarreira, aposta?: string) => void; copaEm: string | null; ocupada: boolean; aoCampeonato: () => void; aoAba: (a: Aba) => void }) {
  const prox = (copaEm && eventosDaTemporada(c).find((e) => e.id === copaEm)) || proximoEvento(c)
  const andamento = lerCampeonato(), copa = andamento && !acabou(andamento) ? andamento : null
  const depois = eventosDaTemporada(c).filter((e) => e.id !== prox?.id && !c.feitos[e.id]).slice(0, 4)
  const reparo = c.atual ? precoDoReparo(c, c.atual) : 0
  if (!c.carros.length) return <p className="text-[14px]">Sem carro ainda. <button type="button" onClick={() => aoAba("loja")} className={cn("underline", TOQUE)}>Compre o primeiro na concessionária.</button></p>
  return (
    <div className="grid gap-3 lg:grid-cols-[1.3fr_1fr]">
      <div className="flex flex-col gap-3">
        <CapituloAtual c={c} aoCorrer={aoCorrer} copaEm={copaEm} ocupada={ocupada} />
        <Caixa titulo="Próxima prova">
          {prox ? <CartaoEvento c={c} ev={prox} aoCorrer={aoCorrer} copaEm={copaEm} ocupada={ocupada} grande /> : <p className="text-[13px] text-muted-foreground">Nada aberto agora. Suba de nível ou feche a temporada no calendário.</p>}
        </Caixa>
        {copa && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-[13px]">
            <span>{copa.carreira ? "Copa da carreira" : "Copa fora da carreira"}: <b>{copaDe(copa).nome}</b>, etapa {copa.resultados.length + 1} de {copaDe(copa).etapas.length}.</span>
            <button type="button" onClick={aoCampeonato} className={cn(BOTAO_LEVE, TOQUE)}>Ver a tabela da copa</button>
          </div>
        )}
        {reparo > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-[13px]">
            <span><TriangleAlert className="mr-1 inline size-4 text-amber-400" />O {nomeCarro(c.atual)} está amassado: o reparo de {reais(reparo)} sai antes da próxima largada.</span>
            <button type="button" onClick={() => aoAba("oficina")} className={cn(BOTAO_LEVE, TOQUE)}>Garagem</button>
          </div>
        )}
      </div>
      <div className="flex flex-col gap-3">
        <Caixa titulo="Depois" extra={<button type="button" onClick={() => aoAba("calendario")} className={cn("text-[12px] text-muted-foreground underline", TOQUE)}>calendário</button>}>
          <ul className="flex flex-col gap-1 text-[13px]">
            {depois.map((e) => <li key={e.id} className="flex justify-between gap-2"><span>{e.nome}</span><span className="text-[12px] text-faint-foreground">nível {e.nivelMin}</span></li>)}
            {!depois.length && <li className="text-muted-foreground">Fim do calendário.</li>}
          </ul>
        </Caixa>
        <Caixa titulo="Mensagens" extra={<button type="button" onClick={() => aoAba("mensagens")} className={cn("text-[12px] text-muted-foreground underline", TOQUE)}>todas</button>}>
          <ul className="flex flex-col gap-1.5 text-[12px]">
            {c.caixa.slice(0, 3).map((m) => <li key={m.id} className={cn("leading-snug", !m.lida && "font-semibold")}><span className="text-faint-foreground">{m.nome}:</span> {m.titulo}</li>)}
            {!c.caixa.length && <li className="text-muted-foreground">Nada ainda.</li>}
          </ul>
        </Caixa>
      </div>
    </div>
  )
}

function Comeco({ aoComecar }: { aoComecar: () => void }) {
  return (
    <div className="flex flex-col gap-3 text-[14px]">
      <p>Você chega na cidade com uma mochila, <b>{reais(CARREIRA.inicial)}</b> e sem carro. O Tião, dono de uma oficina na Rua do Porto, te dá um sofá; o resto é com você.</p>
      <ul className="list-disc pl-5 text-[13px] text-muted-foreground">
        <li>Cada temporada tem um calendário: copas por pontos, provas únicas, eliminação, contra o relógio, duelos, arrancada, drift, resistência e a noite no Centro.</li>
        <li>Posição, ultrapassagem limpa, volta rápida e prova sem batida dão reputação. O nível abre eventos, peças e carros.</li>
        <li>Patrocinadores pagam por meta e põem o adesivo no carro. Um engenheiro melhor deixa a parada mais curta. Batida custa reparo.</li>
        <li>Os rivais têm nome e jeito. O que mais te ganhar vira o arquirrival, e no fim do ano dá para apostar o carro.</li>
        <li>A história anda em sete capítulos, do Porto até a noite de Shibuya, com objetivos que pagam e um rival que não joga limpo.</li>
        <li>As peças da carreira são só dela. A aba Mecânica da Garagem continua livre no resto do jogo.</li>
      </ul>
      <button type="button" data-foco onClick={aoComecar} className={cn(BOTAO_FORTE, TOQUE, "justify-center")}>COMEÇAR A CARREIRA</button>
    </div>
  )
}
