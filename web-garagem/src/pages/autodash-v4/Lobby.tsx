import { useEffect, useMemo, useRef, useState } from "react"
import { Link } from "react-router-dom"
import { ArrowLeft, Keyboard, Music, Paintbrush, Settings, Sparkles, Trophy, VolumeX } from "lucide-react"
import { lerAula } from "@/game/autodash/v4/aula-abertura"
import { CARROS, CARRO_PADRAO, PICAPE } from "@/game/autodash/v4/carros"
import { type DesafioDoDia, desafioDe, diaDe } from "@/game/autodash/v4/desafio-do-dia"
import { PISTA_PARQUE } from "@/game/autodash/v4/drift"
import { type Escolhas, type ModoLobby, escolherModo, fecharBoasVindas, gravarEscolhas, lerEscolhas, modoNaPista, mostrarBoasVindas } from "@/game/autodash/v4/lobby"
import { PISTAS } from "@/game/autodash/v4/pista"
import type { Prova } from "@/game/autodash/v4/prova"
import { TOTAL_TOUR } from "@/game/autodash/v4/tour"
import type { Nivel } from "@/game/autodash/v4/ritmo"
import type { Margens } from "@/game/autodash/v4/vitrine"
import { lerVisual, salvarVisual } from "@/game/autodash/v4/visual"
import { MUSICA_LOBBY, MusicaDoLobby, gravarMusicaDoLobby, musicaDoLobbyLigada, podeTocarNoLobby } from "@/game/autodash/v4/musica-lobby"
import { lerOpcoes, modoDev } from "@/game/autodash/v4/opcoes"
import { CHAVE_MUDO, ler } from "@/game/autodash/v4/salvos"
import { sincronizarProgresso } from "@/game/autodash/v4/progresso-conta"
import { cn } from "@/lib/utils"
import { Campeonato } from "./Campeonato"
import { Carreira } from "./Carreira"
import { Comandos } from "./Comandos"
import { ContaNoLobby, type EstadoSalvo } from "./ContaNoLobby"
import { Conquistas } from "./Conquistas"
import { Controles } from "./Controles"
import { BOTAO_NEON, FOCO_NEON, PAINEL_NEON, SeletorNeon } from "./estilo"
import { CartaoCarreira, Eventos } from "./Eventos"
import { NomeCarro } from "./FichaCarro"
import { Garagem } from "./Garagem"
import { Janela } from "./Janela"
import { Amigos } from "./lobby/Amigos"
import { BarraModos } from "./lobby/BarraModos"
import { BoasVindas } from "./lobby/BoasVindas"
import { FilaCarros } from "./lobby/FilaCarros"
import { andarNasLinhas, vizinho } from "./lobby/linhas"
import { MODO } from "./lobby/modos"
import { PainelCarro } from "./lobby/PainelCarro"
import { PainelClima } from "./lobby/PainelClima"
import { PainelDirecao } from "./lobby/PainelDirecao"
import { PainelArrancada, PainelEscola, PainelTransito, PainelTutorial } from "./lobby/PainelLugar"
import { PainelPista } from "./lobby/PainelPista"
import { TELA_BAIXA, TELA_LARGA, useMedia } from "./lobby/useMedia"
import { OPCOES_MUDARAM, OpcoesDoAparelho } from "./Opcoes"
import { PreviaCarro } from "./PreviaCarro"
import { Recordes } from "./Recordes"
import { usePadMenu } from "./usePadMenu"
import { useToque } from "./useToque"

interface Props {
  aoCorrer: () => void
  aoTutorial: () => void
  aoEscola: () => void
  aoArrancada: () => void
  aoEvento: () => void
  /** Correr a próxima etapa da copa e o desafio de hoje (provas marcadas, prova.ts). */
  aoEtapa: () => void
  aoDesafioDoDia: (d: DesafioDoDia) => void
  /** Abre já na tabela do campeonato (voltou de uma etapa). */
  naTabela?: boolean
  /** Abre já no hub da carreira (voltou de uma prova dela), e corre um evento dela. */
  naCarreira?: boolean
  aoProva: (p: Prova) => void
  /** Rever a abertura de Shibuya (estudo 22): o botão fica em Configurações. */
  aoAbertura?: () => void
  /** A aula da abertura (aula-abertura.ts): a corrida de Shibuya, a 1ª volta com ajuda. */
  aoAula?: () => void
  /** O tour das novidades (estudo 22): o botão fica no modo desenvolvedor das Configurações. */
  aoTour?: () => void
  abrirJanela?: "garagem" | "carreira"
}

type NomeJanela = "recordes" | "comandos" | "controles" | "garagem" | "campeonato" | "conquistas" | "carreira"
const ABAS = ["prova", "carro", "clima", "direcao"] as const
type Aba = (typeof ABAS)[number]
const NOME_ABA: Record<Aba, string> = { prova: "Prova", carro: "Carro", clima: "Clima", direcao: "Direção" }

/**
 * O que os painéis cobrem do palco (px), para o carro ficar no meio do vão (o nome do carro, como
 * antes, fica por cima do alto do carro e não conta). PC: a coluna da carreira (15,5rem), a das
 * opções (26rem), no alto o cabeçalho e os modos com o rótulo dos grupos (~150), e embaixo a
 * fila de carros. Celular: o palco é só a faixa sob o cabeçalho (os modos saíram de cima dele no
 * estudo 20), então só o cabeçalho cobre.
 */
const COBERTO: Margens = { esquerda: 290, direita: 450, topo: 150, base: 150 }
/** No PC, com a faixa de primeira vez embaixo do nome do carro: o carro desce para o vão que sobra. */
const COBERTO_FAIXA: Margens = { ...COBERTO, topo: 320 }
const LIVRE: Margens = { esquerda: 0, direita: 0, topo: 64, base: 0 }
const DEITADO: Margens = { esquerda: 0, direita: 0, topo: 60, base: 0 }

/**
 * Lobby da V4 (estudo 03-lobby.md; refeito em 12/12 e no estudo 20): a garagem 3D atrás de
 * tudo e uma ordem só de leitura, para quem chega pela primeira vez: a Carreira em destaque
 * ("comece aqui"), depois a corrida rápida (os modos, com o grupo Aprender), as opções em abas
 * e o CORRER sempre à vista, e os eventos e os amigos. No PC cabe numa tela (a carreira, os
 * eventos e os amigos na coluna da esquerda); no celular empilha e rola. Cada troca grava na
 * hora as chaves que o jogo lê (salvos.ts).
 *
 * Desde 26/12 (dono: "o lobby tem que ficar mais a cara da abertura") o fundo é a esquina de Shibuya
 * do filme (rua-do-lobby.ts) e o lobby fala o neon dele: o nome do carro no letreiro do filme, o
 * vidro escuro com a borda ciano, o CORRER em neon rosa e a intro calma da trilha tocando baixinho
 * em laço (musica-lobby.ts), com o botão de desligar. Só a pele mudou: a ordem, os lugares, as teclas
 * e os nomes acessíveis são os de antes.
 */
export function Lobby({ aoCorrer, aoTutorial, aoEscola, aoArrancada, aoEvento, aoEtapa, aoDesafioDoDia, naTabela, naCarreira, aoProva, aoAbertura, aoAula, aoTour, abrirJanela }: Props) {
  const [e, setE] = useState<Escolhas>(lerEscolhas)
  const [janela, setJanela] = useState<NomeJanela | null>(abrirJanela ?? (naCarreira ? "carreira" : naTabela ? "campeonato" : null))
  const [aba, setAba] = useState<Aba>("prova")
  const [doDia] = useState(() => desafioDe(diaDe()))
  // lido uma vez, antes de qualquer troca gravar as escolhas (que contam como "já jogou")
  const [boasVindas, setBoasVindas] = useState(mostrarBoasVindas)
  // o X some junto com a faixa: o foco volta ao CORRER em vez de cair no body
  const fecharFaixa = () => { fecharBoasVindas(); setBoasVindas(false); setTimeout(() => correr.current?.focus({ preventScroll: true }), 0) }
  const toque = useToque(), larga = useMedia(TELA_LARGA), baixa = useMedia(TELA_BAIXA)
  usePadMenu(true)
  const correr = useRef<HTMLButtonElement>(null)

  // a música do lobby: só depois de um gesto (quem chegou da abertura ou de uma corrida já fez um, e
  // ela espera o fim da abertura soar); ao sair do lobby (a corrida, a abertura), desce e fecha
  const musica = useRef<MusicaDoLobby | null>(null)
  const [comMusica, setComMusica] = useState(musicaDoLobbyLigada)
  useEffect(() => {
    const m = new MusicaDoLobby()
    musica.current = m
    if ((navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive) m.gesto(MUSICA_LOBBY.espera)
    const gesto = () => m.gesto()
    addEventListener("pointerdown", gesto, true)
    addEventListener("keydown", gesto, true)
    return () => { removeEventListener("pointerdown", gesto, true); removeEventListener("keydown", gesto, true); m.fechar(); musica.current = null }
  }, [])
  // a janela de Configurações pode ter mexido no volume geral: a música acompanha quando ela fecha
  useEffect(() => { if (!janela) musica.current?.atualizar() }, [janela])
  // o modo desenvolvedor (Configurações) bloqueia o online na hora
  const [dev, setDev] = useState(modoDev)
  useEffect(() => {
    const mudou = () => { musica.current?.atualizar(); setDev(modoDev()) }
    addEventListener(OPCOES_MUDARAM, mudou)
    return () => removeEventListener(OPCOES_MUDARAM, mudou)
  }, [])
  const trocarMusica = () => {
    const liga = !comMusica
    gravarMusicaDoLobby(liga)
    setComMusica(liga)
    musica.current?.gesto() // o clique é um gesto: liga na hora (ou cala)
  }
  const semSom = !podeTocarNoLobby(lerOpcoes(), ler(CHAVE_MUDO) === "1", true)

  // o foco começa no CORRER sem rolar a página: o carro em exposição fica à vista no alto
  useEffect(() => { correr.current?.focus({ preventScroll: true }) }, [])

  // progresso na conta (progresso-conta.ts): a cada volta ao lobby, junta o do navegador com o
  // da conta; se chegou coisa da conta, o lobby lê de novo
  const [salvo, setSalvo] = useState<EstadoSalvo>(null)
  const [, setRelido] = useState(0)
  useEffect(() => {
    let vivo = true
    void sincronizarProgresso().then(({ r, mudouAqui }) => {
      if (!vivo) return
      setSalvo(r === "sem-conta" ? "aparelho" : r === "erro" ? "erro" : "conta")
      if (mudouAqui) { setE(lerEscolhas()); setCorPicape(lerVisual(PICAPE.id).pintura); setRelido((n) => n + 1) }
    })
    return () => { vivo = false }
  }, [])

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
    else if (e.modo === "escola") aoEscola()
    else aoCorrer()
  }
  const fechar = () => {
    if (janela === "garagem") { setE(lerEscolhas()); setCorPicape(lerVisual(PICAPE.id).pintura) }
    setJanela(null)
    // depois que o <dialog> fecha (ele devolve o foco a quem o abriu)
    setTimeout(() => correr.current?.focus({ preventScroll: true }), 0)
  }

  // no Drift o Parque (drift.ts) entra como primeira "pista"; escolher ele não muda a pista salva
  const lista = useMemo(() => e.modo === "drift" ? [PISTA_PARQUE, ...PISTAS] : PISTAS, [e.modo])
  const pista = (e.modo === "drift" && e.parque ? PISTA_PARQUE : PISTAS.find((p) => p.id === e.pista)) ?? PISTAS[0]
  const escolherPista = (id: string) => mudar(id === PISTA_PARQUE.id ? { parque: true } : { pista: id, parque: false })
  const naPista = modoNaPista(e.modo)

  // na Arrancada a picape pode tomar o lugar do carro, sem mexer na escolha das pistas
  const carro = e.modo === "arrancada" && e.picape ? PICAPE : CARROS.find((c) => c.id === e.carro) ?? CARRO_PADRAO
  const [corPicape, setCorPicape] = useState(() => lerVisual(PICAPE.id).pintura)
  const pintura = carro.so ? corPicape : e.pintura
  const trocarPintura = (v: number) => {
    if (!carro.so) return mudar({ pintura: v })
    salvarVisual(carro.id, { ...lerVisual(carro.id), pintura: v })
    setCorPicape(v)
  }
  // com a garagem aberta o palco do lobby sai (ela tem o dela; duas cenas 3D ao mesmo tempo só
  // gastam), e ao fechar volta com o que mudou lá
  const visual = useMemo(() => janela === "garagem" ? null : { ...lerVisual(carro.id), pintura }, [carro, pintura, janela])

  /** O nível dos rivais da Corrida, lembrado enquanto o modo é outro (no relógio `rivais` é null). */
  const [nivel, setNivel] = useState<Nivel>(e.rivais ?? "pareo")
  const trocarModo = (m: ModoLobby) => {
    if (e.rivais) setNivel(e.rivais)
    mudar(escolherModo(m, e.rivais ?? nivel))
    setAba("prova")
  }
  const doLobby = { e, mudar, carro }
  /** Direto para a Escola (da faixa de primeira vez): grava o modo, como o CORRER faria. */
  const irEscola = () => { gravarEscolhas({ ...e, ...escolherModo("escola", e.rivais ?? nivel) }); aoEscola() }
  // `key={janela}`: relidos quando uma janela fecha (a carreira, a copa e as conquistas mudam lá dentro)
  const social = (
    <>
      <Eventos key={janela} desafio={doDia} aoCampeonato={() => setJanela("campeonato")} aoDesafio={() => aoDesafioDoDia(doDia)} aoConquistas={() => setJanela("conquistas")} />
      <Amigos conta={salvo === "aparelho" ? "Entre na conta do AutoHub (no alto) para levar o progresso a outro aparelho." : null} bloqueado={dev} />
    </>
  )
  const faixa = boasVindas && <BoasVindas aoEscola={irEscola} aoCarreira={() => setJanela("carreira")} aoFechar={fecharFaixa} />

  return (
    <>
      <div onKeyDown={andarNasLinhas(ir)} className="sempre-escuro relative flex min-h-dvh flex-col bg-[#090a0d] font-sans text-foreground lg:h-dvh lg:min-h-0 lg:overflow-hidden">
        {/* o palco: no PC é o fundo da tela inteira; no celular, uma faixa no alto */}
        <div className="absolute inset-x-0 top-0 h-[17.5rem] sm:h-[21rem] lg:h-full [@media(max-height:480px)]:max-lg:h-[12.5rem]">
          {visual && <PreviaCarro def={carro.def} visual={visual} rotulo={`${carro.nome} em exposição, girando`} className="aspect-auto h-full rounded-none bg-[#090a0d]" margens={larga ? (boasVindas ? COBERTO_FAIXA : COBERTO) : baixa ? DEITADO : LIVRE} rua pausado={janela !== null} />}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#090a0d] via-transparent via-25% to-transparent" />
          <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-[#090a0d] via-[#090a0d]/70 to-transparent lg:h-40" />
        </div>

        <header className="relative z-10 flex shrink-0 items-center gap-0.5 px-3 py-2 sm:px-4 lg:gap-1 lg:px-6">
          <h1 className="mr-auto flex items-center gap-2 whitespace-nowrap font-display text-[16px] font-black uppercase italic tracking-tight text-white sm:text-xl">
            <span>Auto<span className="text-[#ff5cc8]">Dash</span> 3D</span>
            <span className="hidden rounded border border-white/25! px-1.5 py-0.5 text-[9px] font-bold not-italic tracking-widest text-white/70 sm:inline">Beta</span>
          </h1>
          <NoCabecalho Icone={Paintbrush} nome="Garagem" curto="Garagem" onClick={() => setJanela("garagem")} />
          <NoCabecalho Icone={Trophy} nome="Recordes" curto="Recordes" onClick={() => setJanela("recordes")} />
          <NoCabecalho Icone={Settings} nome="Configurações" curto="Ajustes" onClick={() => setJanela("controles")} />
          <NoCabecalho Icone={Keyboard} nome="Como jogar" curto="Ajuda" onClick={() => setJanela("comandos")} />
          <Link to="/autodash" title="Voltar ao AutoDash 2D" className={NO_CABECALHO}><ArrowLeft className="size-4" /><span className="sr-only lg:not-sr-only">AutoDash 2D</span></Link>
          <ContaNoLobby salvo={salvo} className="ml-0.5 lg:ml-2" />
        </header>

        {/* o miolo não segura o ponteiro: onde não há painel, arrastar gira o carro. A ordem do
            código é a do celular (de cima para baixo); no PC cada bloco vai para a sua célula */}
        <main className="pointer-events-none relative z-10 flex min-h-0 flex-1 flex-col gap-3 px-3 *:pointer-events-auto sm:px-4 lg:grid lg:grid-cols-[15.5rem_minmax(0,1fr)_26rem] lg:grid-rows-[auto_minmax(0,1fr)_auto] lg:gap-x-5 lg:px-6 lg:pb-5">
          {/* o vão do palco, com o nome do carro (no PC, o meio da tela; a faixa de primeira vez fica ali) */}
          <div className="pointer-events-none! flex h-[13.5rem] flex-col sm:h-[17rem] lg:col-start-2 lg:row-start-2 lg:h-auto lg:min-h-0 lg:gap-3 [@media(max-height:480px)]:max-lg:h-[9rem]">
            <div className="flex items-start justify-between gap-2">
              <NomeCarro carro={carro} neon className="pt-1 lg:pt-0" />
              <button
                type="button" onClick={trocarMusica} aria-pressed={comMusica} aria-label="Música do lobby"
                title={semSom ? "O som do jogo está desligado (Configurações)" : comMusica ? "Desligar a música do lobby" : "Ligar a música do lobby"}
                className={cn("pointer-events-auto inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border bg-[#0f1013]/75 px-3 text-[12px] font-semibold backdrop-blur-md transition hover:bg-[#1a1b20]", FOCO_NEON, comMusica && !semSom ? "border-[#22e2ff]/45! text-white" : "border-white/15 text-white/60")}
              >
                {comMusica && !semSom ? <Music className="size-4" /> : <VolumeX className="size-4" />}
                <span>{semSom ? "Sem som" : comMusica ? "Música" : "Sem música"}</span>
              </button>
            </div>
            {larga && faixa && <div className="pointer-events-auto max-w-[28rem]">{faixa}</div>}
          </div>
          {!larga && faixa}

          {/* comece aqui: a carreira; no PC a coluna inteira da esquerda, com os eventos e os amigos */}
          <div className="flex flex-col gap-3 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:min-h-0 lg:overflow-y-auto lg:[scrollbar-width:none]">
            <CartaoCarreira key={janela} aoCarreira={() => setJanela("carreira")} />
            {larga && social}
          </div>

          <div className="lg:col-span-2 lg:col-start-2 lg:row-start-1"><BarraModos valor={e.modo} aoMudar={trocarModo} /></div>

          <div className="min-w-0 lg:col-span-2 lg:col-start-1 lg:row-start-3 lg:self-end">
            <FilaCarros valor={carro.id} visual={visual} comPicape={e.modo === "arrancada"} aoMudar={(v) => mudar(v === PICAPE.id ? { picape: true } : { carro: v })} />
          </div>

          {/* as opções, em abas, e o CORRER embaixo delas */}
          <div className="contents lg:col-start-3 lg:row-span-2 lg:row-start-2 lg:flex lg:min-h-0 lg:flex-col lg:gap-3">
            <section aria-label="Opções" className={cn("pointer-events-auto flex min-h-0 flex-col rounded-2xl lg:flex-1", PAINEL_NEON)}>
              <div
                role="tablist" aria-label="Opções" tabIndex={0} data-linha
                onKeyDown={(ev) => { const a = vizinho(ev, ABAS, aba); if (a) setAba(a) }}
                className="grid shrink-0 grid-cols-4 rounded-t-2xl border-b border-white/10! outline-none focus-visible:ring-2 focus-visible:ring-[#22e2ff]"
              >
                {ABAS.map((a) => (
                  <button
                    key={a} type="button" role="tab" aria-selected={a === aba} aria-controls="painel-lobby" tabIndex={-1} onClick={() => setAba(a)}
                    className={cn("border-b-2 px-1 py-2.5 font-display text-[13px] font-bold", a === aba ? "border-[#22e2ff]! text-white" : "border-transparent text-muted-foreground hover:text-white")}
                  >
                    {NOME_ABA[a]}
                  </button>
                ))}
              </div>
              <SeletorNeon.Provider value>
              <div id="painel-lobby" role="tabpanel" aria-label={NOME_ABA[aba]} className="flex min-h-0 flex-1 flex-col gap-3 p-3 lg:overflow-y-auto lg:p-4">
                {aba === "prova" && (naPista
                  ? <PainelPista {...doLobby} lista={lista} pista={pista} aoPista={escolherPista} nivel={nivel} aoEvento={() => { gravarEscolhas(e); aoEvento() }} />
                  : e.modo === "transito" ? <PainelTransito {...doLobby} />
                  : e.modo === "arrancada" ? <PainelArrancada carro={carro} />
                  : e.modo === "escola" ? <PainelEscola />
                  : <PainelTutorial />)}
                {aba === "carro" && <PainelCarro {...doLobby} pintura={pintura} aoPintar={trocarPintura} aoGaragem={() => setJanela("garagem")} />}
                {aba === "clima" && <PainelClima e={e} mudar={mudar} ambiente={naPista ? pista.ambiente : undefined} />}
                {aba === "direcao" && <PainelDirecao e={e} mudar={mudar} />}
              </div>
              </SeletorNeon.Provider>
            </section>

            {!larga && <div className="pointer-events-auto flex flex-col gap-3">{social}</div>}

            <div className="pointer-events-auto sticky bottom-0 z-10 -mx-3 bg-gradient-to-t from-[#090a0d] via-[#090a0d]/95 to-transparent px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-4 sm:-mx-4 sm:px-4 lg:static lg:m-0 lg:bg-none lg:p-0">
              <button
                ref={correr} type="button" onClick={ir} data-linha
                onKeyDown={(ev) => { const p = naPista ? vizinho(ev, lista, pista) : null; if (p) escolherPista(p.id) }}
                className={cn(BOTAO_NEON, "w-full justify-between rounded-2xl px-6 py-3.5 [@media(max-height:480px)]:py-2")}
              >
                <span className="text-2xl font-black italic tracking-wide">{MODO[e.modo].botao}</span>
                <span className="text-right text-[12px] font-semibold leading-tight text-white/90 [text-shadow:none]">{carro.nome}<br />{naPista ? pista.nome : MODO[e.modo].nome}</span>
              </button>
              <p className="mt-2 hidden text-center text-[11px] text-white/50 lg:block [@media(pointer:coarse)]:hidden">↑ ↓ muda de linha · ← → muda a opção · Enter vai</p>
            </div>
          </div>
        </main>
      </div>

      <div className="sempre-escuro">
        {janela === "garagem" && <Garagem carro={carro.id} aoFechar={fechar} />}
        {janela === "campeonato" && <Campeonato escolhas={e} aoCorrer={aoEtapa} aoFechar={fechar} />}
        {janela === "carreira" && <Carreira escolhas={e} aoCampeonato={() => setJanela("campeonato")} aoEtapa={aoEtapa} aoProva={aoProva} aoFechar={fechar} />}
        {janela === "conquistas" && <Conquistas aoFechar={fechar} />}
        {janela === "recordes" && <Recordes aoFechar={fechar} />}
        {janela === "controles" && (
          <Janela titulo="Configurações" aoFechar={fechar} vidro className="w-[min(48rem,calc(94vw-env(safe-area-inset-left)-env(safe-area-inset-right)))] [@media(max-height:430px)]:p-3">
            <OpcoesDoAparelho
              toque={toque}
              className="h-[min(33rem,calc(92dvh-6rem))] [@media(max-height:430px)]:h-[calc(92dvh-4.75rem)]"
              controles={<Controles />}
              dev={aoTour && (
                <button type="button" onClick={() => { fechar(); aoTour() }} className={cn(BOTAO_RODAPE, "inline-flex items-center gap-2 self-start")}>
                  <Sparkles className="size-4" /> Tour das novidades · {TOTAL_TOUR} itens
                </button>
              )}
              rodape={(aoAbertura || aoAula) && (
                <div className="flex flex-col gap-2 text-[12px]">
                  {aoAbertura && (
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-muted-foreground">A abertura: quatro JDM preparados, de noite em Shibuya (uns 40 s).</span>
                      <button type="button" onClick={() => { fechar(); aoAbertura() }} className={BOTAO_RODAPE}>Ver a abertura</button>
                    </div>
                  )}
                  {aoAula && (
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-muted-foreground">{textoDaAula()}</span>
                      <button type="button" onClick={() => { fechar(); aoAula() }} className={BOTAO_RODAPE}>{lerAula() && lerAula() !== "feita" ? "Continuar a aula" : "Tutorial da abertura"}</button>
                    </div>
                  )}
                </div>
              )}
            />
          </Janela>
        )}
        {janela === "comandos" && (
          <Janela titulo="Como jogar" aoFechar={fechar} className="w-[min(44rem,94vw)]">
            <Comandos />
            <p className="mt-3 text-[12px] text-muted-foreground">Use teclado ou controle. No celular os botões aparecem na tela; em Configurações você escolhe virar por setas, volante ou inclinando o aparelho. O controle também anda nos menus: cruz move, A confirma, B volta.</p>
          </Janela>
        )}
      </div>
    </>
  )
}

const BOTAO_RODAPE = cn("min-h-9 shrink-0 rounded-lg border border-white/15! px-3 py-1.5 font-semibold text-white/90 hover:border-white/30! hover:bg-white/10", FOCO_NEON)

const NO_CABECALHO = "flex min-h-10 min-w-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-[13px] font-medium text-white/70 outline-none hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-[#22e2ff]"

/**
 * Um item do cabeçalho: ícone e nome. Na tela estreita, o nome curto embaixo do ícone (estudo 20:
 * nada só no `title`); no PC, o nome inteiro ao lado.
 */
function NoCabecalho({ Icone, nome, curto, onClick }: { Icone: typeof Trophy; nome: string; curto: string; onClick: () => void }) {
  return (
    <button type="button" title={nome} aria-label={nome} onClick={onClick} className={cn(NO_CABECALHO, "flex-col gap-0.5 px-1.5 lg:flex-row lg:gap-1.5 lg:px-2.5")}>
      <Icone className="size-4" />
      <span aria-hidden className="text-[9px] leading-none text-white/60 lg:hidden">{curto}</span>
      <span aria-hidden className="hidden lg:inline">{nome}</span>
    </button>
  )
}

/** A linha do tutorial da abertura em Configurações: o que tem nele e onde parou. */
function textoDaAula() {
  const p = lerAula()
  const onde = p === "corrida" ? " Você parou na corrida (sem ajuda)." : ""
  return `A primeira corrida em Shibuya: na 1ª volta o carro ajuda e mostra como guiar, frear, acelerar, as marchas e o freio de mão; depois, valendo.${onde}`
}
