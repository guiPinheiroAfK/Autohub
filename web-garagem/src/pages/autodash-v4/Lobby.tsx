import { type KeyboardEvent, useEffect, useMemo, useRef, useState } from "react"
import { Link } from "react-router-dom"
import { ArrowLeft, Flag, Gamepad2, Gauge, GraduationCap, KeyRound, Keyboard, Paintbrush, Radio, Timer, TrafficCone, Trophy, Users, Wind } from "lucide-react"
import { CARROS, CARRO_PADRAO, PICAPE } from "@/game/autodash/v4/carros"
import { type Escolhas, MODOS_LOBBY, type ModoLobby, cartao, escolherModo, gravarEscolhas, hex, km, lerEscolhas, miniatura, modoNaPista, recordeArrancada, recordeDrift, recordeTransito, tempo } from "@/game/autodash/v4/lobby"
import { CORRIDA, VOLTAS_CORRIDA } from "@/game/autodash/v4/corrida"
import { NOME_TRASEIRA, TRASEIRAS } from "@/game/autodash/v4/drift"
import { LICOES } from "@/game/autodash/v4/drift-tutorial"
import { HORAS } from "@/game/autodash/v4/hora"
import { ESTACOES, TEMPOS, ajustarClima } from "@/game/autodash/v4/clima"
import { COMPOSTOS, LISTA_COMPOSTOS, compostoDoTempo } from "@/game/autodash/v4/pneus"
import { PISTAS } from "@/game/autodash/v4/pista"
import { PISTA_PARQUE } from "@/game/autodash/v4/drift"
import { NIVEIS, NOME_NIVEL, type Nivel } from "@/game/autodash/v4/ritmo"
import { POSICOES_LARGADA, QUANTOS_RIVAIS } from "@/game/autodash/v4/rivais"
import { CAMERAS } from "@/game/autodash/v4/salvos"
import { PINTURAS, lerVisual, salvarVisual } from "@/game/autodash/v4/visual"
import { type DesafioDoDia, desafioDe, diaDe } from "@/game/autodash/v4/desafio-do-dia"
import { cn } from "@/lib/utils"
import { Campeonato } from "./Campeonato"
import { Conquistas } from "./Conquistas"
import { Eventos } from "./Eventos"
import { Comandos } from "./Comandos"
import { Controles } from "./Controles"
import { OpcoesDoAparelho } from "./Opcoes"
import { usePadMenu } from "./usePadMenu"
import { useToque } from "./useToque"
import { FichaCarro, NomeCarro } from "./FichaCarro"
import { FilaCarros } from "./FilaCarros"
import { Garagem } from "./Garagem"
import { PreviaCarro } from "./PreviaCarro"
import { Janela } from "./Janela"
import { Bolinha } from "./Bolinha"
import { Recordes } from "./Recordes"
import { BOTAO_FORTE, BOTAO_LEVE } from "./estilo"
import { OPCAO_COMPACTA, Seletor } from "./Seletor"

const AMBIENTE: Record<string, string> = { dia: "dia claro", serra: "morro · tarde", porto: "rua · noite", litoral: "praia · pôr do sol" }
const NOME_LARGADA = { sorteio: "Sorteio", pole: "Pole", meio: "Meio", ultimo: "Último" } as const
/** Cada modo no cartão do topo: ícone, nome, uma linha e o que o botão grande diz. */
const MODO: Record<ModoLobby, { nome: string; resumo: string; botao: string; Icone: typeof Flag }> = {
  corrida: { nome: "Corrida", resumo: "contra rivais, com grade", botao: "CORRER", Icone: Flag },
  relogio: { nome: "Contra o relógio", resumo: "sozinho, contra o fantasma", botao: "CORRER", Icone: Timer },
  drift: { nome: "Drift", resumo: "pontos andando de lado", botao: "CORRER", Icone: Wind },
  transito: { nome: "Trânsito", resumo: "expressa sem fim, costurando", botao: "CORRER", Icone: TrafficCone },
  arrancada: { nome: "Arrancada", resumo: "402 m contra um rival", botao: "ARRANCAR", Icone: Gauge },
  tutorial: { nome: "Tutorial de drift", resumo: "seis lições no Pátio", botao: "COMEÇAR", Icone: GraduationCap },
}
const DICA_TRASEIRA = {
  presa: "Segura mais: sai de lado só com o freio de mão e gás firme. Para quem já pegou o jeito.",
  media: "O meio-termo, bom para começar: sai de lado no freio de mão e segura no gás.",
  solta: "Sai de lado com pouco; segurar é com você.",
} as const

/**
 * Lobby da V4 (estudo 03-lobby.md): uma tela, a última escolha já marcada e o foco em
 * CORRER. Cada troca grava na hora as chaves que o jogo lê (salvos.ts); CORRER grava de
 * novo e só então a página cria o jogo.
 */
interface Props {
  aoCorrer: () => void
  aoTutorial: () => void
  aoArrancada: () => void
  aoEvento: () => void
  /** Correr a próxima etapa da copa e o desafio de hoje (provas marcadas, prova.ts). */
  aoEtapa: () => void
  aoDesafioDoDia: (d: DesafioDoDia) => void
  /** Abre já na tabela do campeonato (voltou de uma etapa). */
  naTabela?: boolean
}

export function Lobby({ aoCorrer, aoTutorial, aoArrancada, aoEvento, aoEtapa, aoDesafioDoDia, naTabela }: Props) {
  const [e, setE] = useState<Escolhas>(lerEscolhas)
  const [janela, setJanela] = useState<"recordes" | "comandos" | "controles" | "garagem" | "campeonato" | "conquistas" | null>(naTabela ? "campeonato" : null)
  const [doDia] = useState(() => desafioDe(diaDe()))
  const toque = useToque()
  usePadMenu(true)
  const linhas = useRef<(HTMLElement | null)[]>([])
  const correr = useRef<HTMLButtonElement>(null)

  // o foco começa no CORRER sem rolar a página: o carro em exposição fica à vista no alto
  useEffect(() => { correr.current?.focus({ preventScroll: true }) }, [])
  // depois que o <dialog> fecha (ele devolve o foco a quem o abriu)
  const focarCorrer = () => setTimeout(() => correr.current?.focus({ preventScroll: true }), 0)

  const mudar = (parcial: Partial<Escolhas>) => setE((a) => {
    const n = { ...a, ...parcial }
    if (parcial.carro && parcial.carro !== a.carro) n.pintura = lerVisual(parcial.carro).pintura
    if (parcial.carro) n.picape = false
    gravarEscolhas(n)
    return n
  })
  const ir = () => {
    gravarEscolhas(e)
    if (e.modo === "arrancada") aoArrancada()
    else if (e.modo === "tutorial") aoTutorial()
    else aoCorrer()
  }

  // no Drift o Parque (drift.ts) entra como primeira "pista"; escolher ele não muda a pista salva
  const noParque = e.modo === "drift" && e.parque
  const lista = useMemo(() => e.modo === "drift" ? [PISTA_PARQUE, ...PISTAS] : PISTAS, [e.modo])
  const pistaAtual = noParque ? PISTA_PARQUE.id : e.pista
  const escolherPista = (id: string) => mudar(id === PISTA_PARQUE.id ? { parque: true } : { pista: id, parque: false })
  const cartoes = useMemo(() => lista.map((p) => ({ def: p, mini: miniatura(p), info: cartao(p.id, e.carro) })), [lista, e.carro])
  // na Arrancada a picape pode tomar o lugar do carro, sem mexer na escolha das pistas
  const carro = e.modo === "arrancada" && e.picape ? PICAPE : CARROS.find((c) => c.id === e.carro) ?? CARRO_PADRAO
  const escolhida = cartoes.find((c) => c.def.id === pistaAtual)
  const recTransito = useMemo(() => recordeTransito(e.carro, e.via, e.dano), [e.carro, e.via, e.dano])
  const recDrift = useMemo(() => recordeDrift(pistaAtual, e.carro, e.dano), [pistaAtual, e.carro, e.dano])
  const recArrancada = useMemo(() => recordeArrancada(carro.id), [carro.id])
  const acerto = carro.acertos.find((a) => a.id === e.acerto) ?? carro.acertos[0]
  // a receita do carro na vitrine: a da garagem, com a cor escolhida aqui. Com a garagem aberta a
  // vitrine do lobby sai (a garagem tem a dela; duas cenas 3D ao mesmo tempo só gastam), e ao
  // fechar volta com o que mudou lá
  const [corPicape, setCorPicape] = useState(() => lerVisual(PICAPE.id).pintura)
  const pintura = carro.so ? corPicape : e.pintura
  const trocarPintura = (v: number) => {
    if (!carro.so) return mudar({ pintura: v })
    salvarVisual(carro.id, { ...lerVisual(carro.id), pintura: v })
    setCorPicape(v)
  }
  const visual = useMemo(() => janela === "garagem" ? null : { ...lerVisual(carro.id), pintura }, [carro, pintura, janela])
  const pistaSempreNoite = lista.find((p) => p.id === pistaAtual)?.ambiente === "porto"
  const naPista = modoNaPista(e.modo)
  /** O nível dos rivais da Corrida, lembrado enquanto o modo é outro (no relógio `rivais` é null). */
  const nivel = useRef<Nivel>(e.rivais ?? "pareo")
  const trocarModo = (m: ModoLobby) => mudar(escolherModo(m, nivel.current))
  const linhaSalaTransito = (
    <li>
      Com os amigos, ao vivo, no mesmo trânsito: <Link to="/autodash/v4/sala?pista=rodovia" className="font-semibold text-red-400 underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-red-500">criar sala na rodovia</Link>
    </li>
  )
  const linhaRecTransito = (
    <li className="text-foreground">
      {recTransito !== null
        ? <>Seu recorde com o {carro.nome}: <b className="tabular-nums">{recTransito.toLocaleString("pt-BR")}</b> pontos</>
        : <>Sem corrida na rodovia com o {carro.nome} ainda.</>}
    </li>
  )
  const pontos = (n: number | null) => n === null ? "" : ` Recorde: ${n.toLocaleString("pt-BR")} pontos.`
  const dicaModo = e.modo === "corrida" ? `${e.quantos} rivais ${NOME_NIVEL[e.rivais ?? nivel.current].toLowerCase()}, pedidos em tempo contra o seu recorde.`
    : e.modo === "relogio" ? "Você, o cronômetro e o fantasma da sua melhor volta."
    : e.modo === "drift" ? `3 voltas sozinho: ande de lado para somar pontos; a sequência entra quando o carro endireita. Sem controle de tração. No jogo, a tecla 3 mostra o piloto de drift fazendo a volta.${pontos(recDrift)}`
    : e.modo === "transito" ? (e.via === "expressa"
      ? `Expressa de mão única, sem fim: costure o trânsito rápido e raspando para o combo subir. Bateu, a rodada zera e você segue.${pontos(recTransito)}`
      : `Rodovia de mão dupla, sem fim: pontos pela velocidade e por passar raspando, em combo. Bateu, acabou.${pontos(recTransito)}`)
    : e.modo === "arrancada" ? "402 m saindo parado, lado a lado com um rival no mesmo carro. A picape VAQUEIRO, de 1000 cv, só corre aqui."
    : "Aprenda o drift em seis lições no Pátio, da meia-volta à sequência longa."

  const trocarPista = (d: number) => {
    const i = lista.findIndex((p) => p.id === pistaAtual)
    escolherPista(lista[(i + d + lista.length) % lista.length].id)
  }
  // as linhas da tela em ordem (↑↓ anda entre elas): o modo é a 0, a pista a 1 (quando tem)
  let n = 1
  const prox = () => n++
  // a pista ganha o número dela quando aparece na tela (depois das linhas do carro)
  const kModo = 0
  let kPista = -1
  /** ↑↓ move entre as linhas; Enter vai de qualquer linha. */
  const navegar = (k: number) => (ev: KeyboardEvent<HTMLElement>) => {
    const alvo = ev.key === "ArrowUp" ? k - 1 : ev.key === "ArrowDown" ? k + 1 : null
    if (alvo !== null) {
      ev.preventDefault()
      ;(alvo >= n ? correr.current : linhas.current[Math.max(0, alvo)])?.focus()
    } else if (ev.key === "Enter") { ev.preventDefault(); ir() }
  }
  const linha = (k: number) => (el: HTMLElement | null) => { linhas.current[k] = el }
  /** A próxima linha: o ref e a navegação dela, para espalhar num Seletor. */
  const fila = () => { const k = prox(); return { ref: linha(k), aoNavegar: navegar(k) } }

  return (
    <div className="flex min-h-dvh flex-col bg-background lg:h-dvh lg:overflow-hidden font-sans text-foreground">
      <header className="flex shrink-0 flex-wrap items-center gap-3 border-b border-border px-4 py-3 lg:px-6">
        <Flag className="size-5 text-red-400" />
        <h1 className="font-display text-[17px] font-bold">AutoDash 3D <span className="font-medium text-muted-foreground">· protótipo</span></h1>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Botao onClick={() => setJanela("garagem")}><Paintbrush className="size-4" /> Garagem</Botao>
          <Botao onClick={() => setJanela("comandos")}><Keyboard className="size-4" /> Como jogar</Botao>
          <Botao onClick={() => setJanela("controles")}><Gamepad2 className="size-4" /> Controles e som</Botao>
          <Botao onClick={() => setJanela("recordes")}><Trophy className="size-4" /> Recordes</Botao>
          {/* fase E (decisão C5): o desafio, a sonda e a sala moram na tela de amigos */}
          <Link to="/autodash/v4/amigos" className={BOTAO_LEVE}><Users className="size-4" /> Amigos</Link>
          {/* sala ao vivo: com a API, a chave é o código; sem ela, convite por copiar e colar */}
          <Link to="/autodash/v4/sala" className={BOTAO_LEVE}><Radio className="size-4" /> Criar sala</Link>
          <Link to="/autodash/v4/sala?entrar" className={BOTAO_LEVE}><KeyRound className="size-4" /> Entrar com chave</Link>
          <Link to="/autodash" className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] text-muted-foreground outline-none hover:bg-surface-2 hover:text-foreground focus-visible:ring-2 focus-visible:ring-red-500">
            <ArrowLeft className="size-4" /> AutoDash
          </Link>
        </div>
      </header>

      {/* no PC a página tem a altura da janela: o que não cabe rola aqui, com o cabeçalho parado */}
      <main className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col gap-5 px-4 py-4 lg:overflow-y-auto lg:px-6">
        <Eventos key={janela} desafio={doDia} aoCampeonato={() => setJanela("campeonato")} aoDesafio={() => aoDesafioDoDia(doDia)} aoConquistas={() => setJanela("conquistas")} />
        {/* 1. o modo, em cartões (dono, 08/12): primeiro o que vai fazer, depois só as opções dele */}
        <section className="flex flex-col gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-faint-foreground">Modo</span>
          <div
            ref={linha(kModo)}
            role="radiogroup"
            aria-label="Modo"
            tabIndex={0}
            onKeyDown={(ev) => {
              if (ev.key === "ArrowLeft" || ev.key === "ArrowRight") {
                ev.preventDefault()
                const i = MODOS_LOBBY.indexOf(e.modo), d = ev.key === "ArrowRight" ? 1 : -1
                trocarModo(MODOS_LOBBY[(i + d + MODOS_LOBBY.length) % MODOS_LOBBY.length])
              } else navegar(kModo)(ev)
            }}
            className="grid grid-cols-2 gap-2 rounded-2xl p-1 outline-none ring-offset-2 ring-offset-background focus:ring-2 focus:ring-red-500 sm:grid-cols-3 lg:grid-cols-6"
          >
            {MODOS_LOBBY.map((m) => {
              const M = MODO[m], ativo = m === e.modo
              return (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={ativo}
                  tabIndex={-1}
                  onClick={() => trocarModo(m)}
                  className={cn(
                    "flex flex-col items-start gap-1.5 rounded-xl border p-3 text-left transition-colors",
                    ativo ? "border-red-500/60 bg-red-500/10" : "border-border bg-surface hover:border-border-strong",
                  )}
                >
                  <M.Icone className={cn("size-5", ativo ? "text-red-400" : "text-muted-foreground")} />
                  <span className="font-display text-[15px] font-bold leading-tight">{M.nome}</span>
                  <span className="text-[12px] leading-snug text-muted-foreground">{M.resumo}</span>
                </button>
              )
            })}
          </div>
          <p className="min-h-5 text-[13px] text-muted-foreground">{dicaModo}</p>
        </section>

        <div className="grid min-h-0 grid-cols-1 gap-x-8 gap-y-6 lg:grid-cols-[1.25fr_1fr]">
          {/* 2. com o quê (11/12, lobby novo): o carro em exposição, a ficha dele e a fila por classe */}
          <section className="flex min-h-0 flex-col gap-3">
            <div className="relative shrink-0 overflow-hidden rounded-2xl ring-1 ring-border">
              {visual
                ? <PreviaCarro def={carro.def} visual={visual} rotulo={`${carro.nome} em exposição, girando`} className="aspect-[16/9] rounded-none" desvio={0.15} />
                : <div className="aspect-[16/9] bg-[#0f1013]" />}
              <NomeCarro carro={carro} className="pointer-events-none absolute left-0 top-0 p-4 sm:p-5" />
              <button
                type="button"
                tabIndex={-1}
                onClick={() => setJanela("garagem")}
                className={cn(BOTAO_LEVE, "absolute bottom-3 right-3 bg-black/60 backdrop-blur")}
              >
                <Paintbrush className="size-4" /> Garagem
              </button>
            </div>
            <FichaCarro carro={carro} className="px-1" />
            <FilaCarros {...fila()} valor={carro.id} comPicape={e.modo === "arrancada"} aoMudar={(v) => mudar(v === PICAPE.id ? { picape: true } : { carro: v })} />
            <Seletor
              {...fila()}
              nome="Acerto"
              valor={acerto.id}
              aoMudar={(v) => mudar({ acerto: v })}
              opcoes={carro.acertos.map((a) => ({ valor: a.id, rotulo: a.nome, titulo: a.resumo }))}
              classeOpcao={OPCAO_COMPACTA}
              dica={acerto.resumo}
            />
            <Seletor
              {...fila()}
              nome="Pintura"
              valor={pintura}
              aoMudar={trocarPintura}
              opcoes={PINTURAS.map((p, i) => ({
                valor: i,
                titulo: p.nome,
                rotulo: <span className="block size-[18px] rounded-full border border-black/30" style={{ background: hex(p.corpo), boxShadow: `inset -5px -5px 0 ${hex(p.detalhe)}` }}><span className="sr-only">{p.nome}</span></span>,
              }))}
              classeOpcao="rounded-full p-[3px]"
              dica={<>{PINTURAS[pintura]?.nome} · rodas, acabamento e aerofólio na <button type="button" tabIndex={-1} onClick={() => setJanela("garagem")} className="underline underline-offset-2 hover:text-foreground">Garagem</button></>}
            />
          </section>

          {/* 3. onde e como: a pista, as opções do modo, o clima e o resto; CORRER no fim */}
          <section className="flex min-h-0 flex-col gap-3">
            {naPista ? (
              <>
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-faint-foreground">Pista</span>
            <div
              ref={linha((kPista = prox()))}
              role="radiogroup"
              aria-label="Pista"
              tabIndex={0}
              onKeyDown={(ev) => {
                if (ev.key === "ArrowLeft" || ev.key === "ArrowRight") { ev.preventDefault(); trocarPista(ev.key === "ArrowRight" ? 1 : -1) } else navegar(kPista)(ev)
              }}
              className={cn("grid grid-cols-3 gap-2 rounded-2xl p-1 outline-none ring-offset-2 ring-offset-background focus:ring-2 focus:ring-red-500", lista.length > 5 ? "sm:grid-cols-6" : "sm:grid-cols-5")}
            >
              {/* uma fileira: o desenho e o nome; os detalhes são só os da escolhida, embaixo */}
              {cartoes.map(({ def, mini }) => {
                const ativa = def.id === pistaAtual
                return (
                  <button
                    key={def.id}
                    type="button"
                    role="radio"
                    aria-checked={ativa}
                    tabIndex={-1}
                    onClick={() => escolherPista(def.id)}
                    className={cn(
                      "flex flex-col items-center gap-1 rounded-xl border p-2 text-center transition-colors",
                      ativa ? "border-red-500/60 bg-red-500/10" : "border-border bg-surface hover:border-border-strong",
                    )}
                  >
                    <svg viewBox={`-60 -60 ${mini.largura + 120} ${mini.altura + 120}`} className="h-12 w-full" aria-hidden>
                      <path d={mini.caminho} fill="none" stroke={ativa ? "#ef4444" : "var(--muted-foreground)"} strokeWidth={Math.max(mini.largura, mini.altura) / 40} strokeLinejoin="round" />
                    </svg>
                    <span className="font-display text-[12px] font-bold leading-tight">{def.nome}</span>
                  </button>
                )
              })}
            </div>
            {escolhida && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-[12px] text-muted-foreground tabular-nums">
                <span>
                  {km(escolhida.mini.comprimento)} · {AMBIENTE[escolhida.def.ambiente ?? "dia"] ?? escolhida.def.ambiente}
                  {escolhida.mini.desnivel > 1 ? ` · ${Math.round(escolhida.mini.desnivel)} m de desnível` : " · plana"}
                </span>
                {noParque ? <span>26 m de asfalto · 14 m de escape · sem rivais nem metas de volta</span> : <>
                <span className="flex items-center gap-1.5">
                  <Bolinha medalha={escolhida.info.tem} />
                  {escolhida.info.melhor === null ? <>sem volta com o {carro.nome}</> : (
                    <span className="text-foreground">
                      <b>{tempo(escolhida.info.melhor)}</b>
                      {escolhida.info.tem && <span className="text-muted-foreground"> · {escolhida.info.tem}</span>}
                      {escolhida.info.com && <span className="text-muted-foreground"> · {escolhida.info.com}</span>}
                    </span>
                  )}
                </span>
                <span>
                  {escolhida.info.proxima && escolhida.info.alvo !== null
                    ? <>Meta {escolhida.info.proxima} {tempo(escolhida.info.alvo)}{escolhida.info.falta !== null && <> · faltam {escolhida.info.falta.toFixed(2).replace(".", ",")} s</>}</>
                    : escolhida.info.tem === "ouro" ? "Ouro: o piloto automático ficou para trás" : "sem metas para este carro"}
                </span>
                </>}
              </div>
            )}
  
                {e.modo === "corrida" && (
                  <>
                    <Seletor
                      {...fila()}
                      nome="Rivais"
                      valor={e.rivais ?? nivel.current}
                      aoMudar={(v) => { nivel.current = v; mudar({ rivais: v }) }}
                      opcoes={NIVEIS.map((n) => ({ valor: n, rotulo: NOME_NIVEL[n] }))}
                      classeOpcao={OPCAO_COMPACTA}
                    />
                    <Seletor
                      {...fila()}
                      nome="Voltas"
                      valor={e.voltas}
                      aoMudar={(v) => mudar({ voltas: v })}
                      opcoes={VOLTAS_CORRIDA.map((n) => ({ valor: n, rotulo: n ? `${n} voltas` : "Livre" }))}
                      classeOpcao={OPCAO_COMPACTA}
                      dica={e.voltas
                        ? `${Math.floor(CORRIDA.tempoClass / 60)} min ${CORRIDA.tempoClass % 60} s sozinho valem a classificação (a melhor volta); depois, ${e.voltas} voltas. Cada corte de caminho soma ${CORRIDA.penalidade} s.`
                        : "Sem fim: os rivais andam enquanto você quiser."}
                    />
                    {e.voltas > 0 && (
                      <Seletor
                        {...fila()}
                        nome="Pneu"
                        valor={e.pneu}
                        aoMudar={(v) => mudar({ pneu: v })}
                        opcoes={[{ valor: "auto" as const, rotulo: "Engenheiro" }, ...LISTA_COMPOSTOS.map((c) => ({ valor: c, rotulo: COMPOSTOS[c].nome }))]}
                        classeOpcao={OPCAO_COMPACTA}
                        dica={e.pneu === "auto"
                          ? `Larga de ${COMPOSTOS[compostoDoTempo(e.tempo, e.voltas)].nome.toLowerCase()} (pelo tempo e pelas voltas). O pneu gasta: troque no box (pit lane depois da linha, tecla 4 escolhe o pneu).`
                          : `${COMPOSTOS[e.pneu].dica} Troque no box: pit lane depois da linha, tecla 4 escolhe o pneu.`}
                      />
                    )}
                    {!e.voltas && (
                      <Seletor
                        {...fila()}
                        nome="Largada"
                        valor={e.largada}
                        aoMudar={(v) => mudar({ largada: v })}
                        opcoes={POSICOES_LARGADA.map((p) => ({ valor: p, rotulo: NOME_LARGADA[p] }))}
                        classeOpcao={OPCAO_COMPACTA}
                      />
                    )}
                    <Seletor
                      {...fila()}
                      nome="Quantos"
                      valor={e.quantos}
                      aoMudar={(v) => mudar({ quantos: v })}
                      opcoes={QUANTOS_RIVAIS.map((n) => ({ valor: n, rotulo: String(n) }))}
                      classeOpcao={OPCAO_COMPACTA}
                    />
                  </>
                )}
                {e.modo === "drift" && (
                  <Seletor
                    {...fila()}
                    nome="Traseira"
                    valor={e.traseira}
                    aoMudar={(v) => mudar({ traseira: v })}
                    opcoes={TRASEIRAS.map((t) => ({ valor: t, rotulo: NOME_TRASEIRA[t] }))}
                    classeOpcao={OPCAO_COMPACTA}
                    dica={DICA_TRASEIRA[e.traseira]}
                  />
                )}
                <Seletor
                  {...fila()}
                  nome="Dano"
                  valor={e.dano}
                  aoMudar={(v) => mudar({ dano: v })}
                  opcoes={[{ valor: false, rotulo: "Desligado" }, { valor: true, rotulo: "Ligado" }]}
                  classeOpcao={OPCAO_COMPACTA}
                  dica={e.dano ? "O muro amassa o carro; se ele quebrar, a prova acaba. Recorde separado." : "O muro só derruba a sequência."}
                />
              </>
            ) : e.modo === "transito" ? (
              <>
              <Seletor
                {...fila()}
                nome="Via"
                valor={e.via}
                aoMudar={(v) => mudar({ via: v })}
                opcoes={[{ valor: "expressa" as const, rotulo: "Expressa" }, { valor: "dupla" as const, rotulo: "Mão dupla" }]}
                classeOpcao={OPCAO_COMPACTA}
              />
              <Seletor
                {...fila()}
                nome="Polícia"
                valor={e.policia}
                aoMudar={(v) => mudar({ policia: v })}
                opcoes={[{ valor: true, rotulo: "Ligada" }, { valor: false, rotulo: "Desligada" }]}
                classeOpcao={OPCAO_COMPACTA}
                dica={e.policia ? "Radar acima de 110 km/h vale uma estrela e uma viatura atrás. Suma da vista dela e ganhe pontos." : "Os radares não multam."}
              />
              <Seletor
                {...fila()}
                nome="Dano"
                valor={e.dano}
                aoMudar={(v) => mudar({ dano: v })}
                opcoes={[{ valor: false, rotulo: "Desligado" }, { valor: true, rotulo: "Ligado" }]}
                classeOpcao={OPCAO_COMPACTA}
                dica={e.dano ? "As batidas amassam o carro; se ele quebrar, a corrida acaba. Recorde separado." : e.via === "expressa" ? "A batida forte zera a rodada." : "A batida forte acaba a corrida."}
              />
              {e.via === "expressa" ? (
              <Lugar titulo="Expressa" linha="~10 km de mão única · quatro faixas · sem fim">
                <li>Todo mundo no mesmo sentido: a faixa da esquerda anda mais, caminhão e ônibus só nas duas da direita.</li>
                <li>Os pontos sobem com a velocidade; passar raspando e mais rápido dá QUASE em combo (até x8), e raspando de verdade vale o dobro. Passar entre dois, um de cada lado, também dobra.</li>
                <li>O trânsito engrossa com os pontos: calmo, movimentado, pesado e caótico.</li>
                <li>Toque leve zera o combo; batida forte zera a rodada, e a corrida segue. A melhor rodada vira recorde.</li>
                <li>Obras e carros quebrados fecham uma faixa: as placas avisam 400 m antes.</li>
                {linhaRecTransito}
                {linhaSalaTransito}
              </Lugar>
              ) : (
              <Lugar titulo="Rodovia" linha="~10 km de mão dupla · carros, caminhões e ônibus · sem fim">
                <li>Os pontos sobem com a velocidade; passar raspando e mais rápido dá QUASE em combo (até x8).</li>
                <li>Na contramão tudo vale o dobro, e quem vem não desvia.</li>
                <li>O trânsito fica mais bravo com os pontos: calmo, movimentado, pesado e caótico.</li>
                <li>{e.dano ? "Toque leve zera o combo; batida forte amassa, e o carro quebrado acaba a corrida." : "Toque leve zera o combo; batida forte acaba a corrida."}</li>
                <li>Obras e carros quebrados fecham a faixa da direita: as placas avisam 400 m antes.</li>
                {linhaRecTransito}
                {linhaSalaTransito}
              </Lugar>
              )}
              </>
            ) : e.modo === "arrancada" ? (
              <Lugar titulo="Reta da Arrancada" linha="402 m · duas faixas · árvore esportiva · paraquedas na frenagem">
                <li>Sair antes da verde é queimar: luz vermelha e derrota.</li>
                <li>Ganha quem cruza primeiro: reação + tempo da prova (+0,2 s por escorregada de lado).</li>
                <li>Cada um na sua faixa: passar da linha amarela do meio desclassifica.</li>
                <li>Depois da chegada o freio é leve: o freio de mão abre o paraquedas. Quem não para até o fim da área de frenagem (250 m) é desclassificado.</li>
                <li>Segure a embreagem e o gás para subir o giro, e solte na verde. No automático, freio e gás juntos seguram o giro de largada: solte o freio na verde.</li>
                <li className="text-foreground">
                  {recArrancada
                    ? <>Seu recorde com o {carro.nome}: <b className="tabular-nums">{recArrancada.et.toFixed(3).replace(".", ",")} s</b> a {Math.round(recArrancada.v402)} km/h</>
                    : <>Sem arrancada com o {carro.nome} ainda.</>}
                </li>
                <li>
                  Contra um amigo, ao vivo: <Link to="/autodash/v4/sala?pista=reta-arrancada" className="font-semibold text-red-400 underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-red-500">criar sala de arrancada</Link>
                </li>
              </Lugar>
            ) : (
              <Lugar titulo="Pátio de Drift" linha="seis lições que repetem até acertar · tecla 3 mostra o piloto de teste">
                {LICOES.map((l) => <li key={l.id}>{l.titulo}</li>)}
                <li>O carro anda no acerto de drift, com a traseira escolhida no modo Drift.</li>
              </Lugar>
            )}
            {/* o clima da prova, embaixo da pista (dono, 08/12: a coluna da esquerda sobrava vazia) */}
            <div className="mt-2 flex flex-col gap-2.5 border-t border-border pt-4">
              {/* hora e névoa (hora.ts): só desenho; recorde e medalha valem igual */}
              <Seletor
                {...fila()}
                nome="Hora"
                valor={e.hora}
                aoMudar={(v) => mudar({ hora: v })}
                opcoes={HORAS.map((h) => ({ valor: h.id, rotulo: h.nome }))}
                classeOpcao={OPCAO_COMPACTA}
                desligado={pistaSempreNoite ? "A Rua do Porto é sempre à noite." : undefined}
              />
              <Seletor
                {...fila()}
                nome="Névoa"
                valor={e.nevoa}
                aoMudar={(v) => mudar({ nevoa: v })}
                opcoes={[{ valor: false, rotulo: "Sem névoa" }, { valor: true, rotulo: "Névoa leve" }]}
                classeOpcao={OPCAO_COMPACTA}
                dica={e.nevoa ? "O fim das retas some na névoa; a física não muda." : undefined}
              />
              {/* estação e tempo (clima.ts): a estação pinta o cenário; chuva e neve pegam menos */}
              <Seletor
                {...fila()}
                nome="Estação"
                valor={e.tempo === "neve" ? "inverno" : e.estacao}
                aoMudar={(v) => mudar(ajustarClima(e, { estacao: v }))}
                opcoes={ESTACOES.map((x) => ({ valor: x.id, rotulo: x.nome }))}
                classeOpcao={OPCAO_COMPACTA}
              />
              <Seletor
                {...fila()}
                nome="Tempo"
                valor={e.tempo}
                aoMudar={(v) => mudar(ajustarClima(e, { tempo: v }))}
                opcoes={TEMPOS.map((x) => ({ valor: x.id, rotulo: x.nome, titulo: x.dica }))}
                classeOpcao={OPCAO_COMPACTA}
                dica={e.tempo === "chuva" || e.tempo === "neve" ? `${TEMPOS.find((x) => x.id === e.tempo)!.dica} Recorde e fantasma à parte.` : undefined}
              />
            </div>
            <Seletor
              {...fila()}
              nome="Câmera"
              valor={e.camera}
              aoMudar={(v) => mudar({ camera: v })}
              opcoes={CAMERAS.map((c, i) => ({ valor: i, rotulo: c }))}
            />
            <Seletor
              {...fila()}
              nome="Câmbio"
              valor={e.embreagem ? "embreagem" : e.sequencial ? "sequencial" : "automatico"}
              aoMudar={(v) => mudar({ sequencial: v !== "automatico", embreagem: v === "embreagem" })}
              opcoes={[{ valor: "automatico", rotulo: "Automático" }, { valor: "sequencial", rotulo: "Sequencial" }, { valor: "embreagem", rotulo: "Manual com embreagem" }]}
            />
            <Seletor
              {...fila()}
              nome="Controle de tração"
              valor={e.tc}
              aoMudar={(v) => mudar({ tc: v })}
              opcoes={[{ valor: "forte" as const, rotulo: "Forte" }, { valor: "leve" as const, rotulo: "Leve" }, { valor: "desligado" as const, rotulo: "Desligado" }]}
              classeOpcao={OPCAO_COMPACTA}
              dica={e.tc === "forte" ? "Segura a roda que patina e corta o motor se a traseira sair."
                : e.tc === "leve" ? "Só segura a roda que patina: a traseira mexe no gás."
                : "Tudo com o seu pé. No jogo, a tecla T troca o nível."}
            />
            <Seletor
              {...fila()}
              nome="Freio e direção"
              valor={`${e.abs ? "abs" : "sem"}-${e.contra ? "dir" : "sem"}`}
              aoMudar={(v) => mudar({ abs: v.startsWith("abs"), contra: v.endsWith("dir") })}
              opcoes={[
                { valor: "abs-dir", rotulo: "ABS + direção" },
                { valor: "abs-sem", rotulo: "Só ABS" },
                { valor: "sem-dir", rotulo: "Só direção" },
                { valor: "sem-sem", rotulo: "Nenhum" },
              ]}
              classeOpcao={OPCAO_COMPACTA}
              dica="ABS: freia sem travar e deixa virar freando. Direção: assistida, segura o contra-esterço. Parado, freio e gás juntos seguram o giro de largada."
            />
  
            <div className="sticky bottom-0 z-10 mt-auto flex flex-col items-stretch gap-2 bg-background/95 pb-2 pt-3 backdrop-blur">
              <button
                ref={correr}
                type="button"
                onClick={ir}
                onKeyDown={(ev) => {
                  if (naPista && (ev.key === "ArrowLeft" || ev.key === "ArrowRight")) { ev.preventDefault(); trocarPista(ev.key === "ArrowRight" ? 1 : -1) }
                  else if (ev.key === "ArrowUp") { ev.preventDefault(); linhas.current[n - 1]?.focus() }
                }}
                className={cn(BOTAO_FORTE, "justify-between rounded-2xl px-6 py-4 ring-offset-2 ring-offset-background focus:ring-4 focus:ring-red-400")}
              >
                <span className="font-display text-xl font-bold tracking-wide">{MODO[e.modo].botao}</span>
                <span className="text-[13px] text-white/80">
                  {naPista ? escolhida?.def.nome : MODO[e.modo].nome} · <kbd className="font-mono">Enter</kbd>
                </span>
              </button>
              {/* o evento de teste (dono, 09/12): a corrida já na 4ª de 8 voltas, todo mundo com o pneu gasto */}
              {e.modo === "corrida" && (
                <button
                  type="button"
                  onClick={() => { gravarEscolhas(e); aoEvento() }}
                  className="rounded-xl border border-amber-500/60 px-4 py-2 text-[13px] font-semibold text-amber-600 transition-colors hover:bg-amber-500/10 dark:text-amber-400"
                >
                  EVENTO · começar na 4ª volta de 8, com o pneu gasto
                </button>
              )}
              <p className="text-center text-[12px] text-muted-foreground [@media(pointer:coarse)]:hidden">
                ↑ ↓ muda de linha · ← → muda a opção{naPista ? ` (em ${MODO[e.modo].botao}, a pista)` : ""} · Enter vai
              </p>
            </div>
          </section>
        </div>
      </main>

      {janela === "garagem" && <Garagem carro={carro.id} aoFechar={() => { setJanela(null); setE(lerEscolhas()); setCorPicape(lerVisual(PICAPE.id).pintura); focarCorrer() }} />}
      {janela === "campeonato" && <Campeonato escolhas={e} aoCorrer={aoEtapa} aoFechar={() => { setJanela(null); focarCorrer() }} />}
      {janela === "conquistas" && <Conquistas aoFechar={() => { setJanela(null); focarCorrer() }} />}
      {janela === "recordes" && <Recordes aoFechar={() => { setJanela(null); focarCorrer() }} />}
      {janela === "controles" && (
        <Janela titulo="Controles e som" aoFechar={() => { setJanela(null); focarCorrer() }} className="w-[min(46rem,94vw)]">
          <div className="mb-4 border-b border-border pb-4"><OpcoesDoAparelho toque={toque} /></div>
          <Controles />
        </Janela>
      )}
      {janela === "comandos" && (
        <Janela titulo="Como jogar" aoFechar={() => { setJanela(null); focarCorrer() }} className="w-[min(44rem,94vw)]">
          <Comandos />
          <p className="mt-3 text-[12px] text-muted-foreground">Use teclado ou controle. No celular os botões aparecem na tela; em Controles e som você escolhe virar por setas, volante ou inclinando o aparelho. O controle também anda nos menus: cruz move, A confirma, B volta.</p>
        </Janela>
      )}
    </div>
  )
}

/** O lugar dos modos fora das pistas (a reta da arrancada, o Pátio): nome, uma linha e as regras. */
function Lugar({ titulo, linha, children }: { titulo: string; linha: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-border bg-surface p-4">
      <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-faint-foreground">Onde</span>
      <div className="font-display text-[17px] font-bold">{titulo}</div>
      <div className="text-[13px] text-muted-foreground">{linha}</div>
      <ul className="mt-1 flex list-none flex-col gap-1.5 text-[13px] text-muted-foreground">{children}</ul>
    </div>
  )
}

function Botao({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={BOTAO_LEVE}>
      {children}
    </button>
  )
}
