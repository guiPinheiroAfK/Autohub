import { useEffect, useRef, useState } from "react"
import { PortaoDev } from "./autodash-v4/BloqueioDev"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { ArrowLeft, Bot, Check, Copy, Dices, Flag, KeyRound, Paintbrush, Users } from "lucide-react"
import { CARROS, CARRO_PADRAO, GARAGEM, nomeDaClasse } from "@/game/autodash/v4/carros"
import { hex, km, miniatura } from "@/game/autodash/v4/lobby"
import { gravarNome, lerNome } from "@/game/autodash/v4/online/fantasma-amigo"
import { nomeDaConta, useContaDoJogo } from "./autodash-v4/ContaNoLobby"
import { ConvitesHost, type Convite, criarResposta, lerChave, linkDoConvite } from "@/game/autodash/v4/online/chave"
import { CorridaOnline } from "@/game/autodash/v4/online/corrida"
import { CONFIG_RTC, aberto, aceitarResposta, configDaSala, criarCanais, oferta, receberCanais, responder } from "@/game/autodash/v4/online/rtc"
import { PISTA_SORTEIO, type Sessao, SalaConvidado, SalaHost, ehArrancada, ehRodovia, ehSorteio, maxJogadores, temVoltas } from "@/game/autodash/v4/online/sala"
import { SinalHost, lerSala, novoId, pedirEntrada, procurarSorteio } from "@/game/autodash/v4/online/sinal"
import { ConduzSorteio, SORTEIO } from "@/game/autodash/v4/online/sorteio"
import { JEITOS_DOS_RIVAIS } from "@/game/autodash/v4/disputa"
import { lerJeitoDosRivais } from "@/game/autodash/v4/opcoes"
import { agendaReal, canalRtc } from "@/game/autodash/v4/online/transporte"
import { PISTA_ARRANCADA } from "@/game/autodash/v4/arrancada"
import { PISTAS, montarPista } from "@/game/autodash/v4/pista"
import { PISTA_RODOVIA } from "@/game/autodash/v4/trafego"
import { CHAVE_ACERTO, CHAVE_CARRO, FISICA, acertoDe, defDe, gravar, gravarPicape, lerAcerto, lerCarro, lerCarroDaArrancada, lerPista } from "@/game/autodash/v4/salvos"
import { CLASSIF_SALA, MAX_JOGADORES } from "@/game/autodash/v4/online/protocolo"
import { NIVEIS, NOME_NIVEL } from "@/game/autodash/v4/ritmo"
import { EQUIPES, PINTURAS, type VisualCarro, coresDe, lerVisual, salvarVisual } from "@/game/autodash/v4/visual"
import { cn } from "@/lib/utils"
import { ESTACOES, TEMPOS, ajustarClima } from "@/game/autodash/v4/clima"
import { OPCAO_COMPACTA, Seletor } from "./autodash-v4/Seletor"
import { TelaJogo } from "./autodash-v4/TelaJogo"
import { Garagem } from "./autodash-v4/Garagem"
import { BOTAO_FORTE, BOTAO_LEVE } from "./autodash-v4/estilo"
import { PreviaCarro } from "./autodash-v4/PreviaCarro"
import { lerPiloto } from "@/game/autodash/v4/traje"
import { SalaSorteio } from "./autodash-v4/SalaSorteio"

/** 0 = voltas livres (dono, 10/12: "deveríamos ter voltas livres"). */
const VOLTAS_SALA = [0, 1, 2, 3, 5, 8]
const nomeVoltas = (n: number) => (n ? `${n} ${n === 1 ? "volta" : "voltas"}` : "voltas livres")
/** As pistas da sala: as de corrida, a rodovia do trânsito e a reta da arrancada (402 m, dois jogadores). */
const PISTAS_SALA = [...PISTAS, PISTA_RODOVIA, PISTA_ARRANCADA]
/** O que se faz na sala desta pista, em uma frase. */
const modoDaSala = (pista: string, voltas: number) => (ehArrancada(pista) ? "arrancada" : ehRodovia(pista) ? "trânsito" : nomeVoltas(voltas))
const campo = "rounded-lg border border-border-strong bg-background px-2 py-1 outline-none focus-visible:ring-2 focus-visible:ring-red-500"
/** Até o canal abrir depois da resposta (ms): passou, a rede não deixou conectar direto. */
const ESPERA_CONEXAO = 15_000
/** Sem API, o convidado espera o dono colar a resposta dele (ms). */
const ESPERA_DONO = 10 * 60_000
/** No sorteio, quanto o convidado espera o dono responder antes de desistir e criar a sua (ms). */
const DESISTE_SORTEIO = 12_000
/** De quanto em quanto (ms) quem criou e está sozinho procura uma sala de sorteio mais antiga. */
const PROCURA_OUTRA = 5000

/** O rótulo pequeno em caixa alta de cada bloco do formulário. */
const ROTULO = "text-[11px] font-semibold uppercase tracking-[0.12em] text-faint-foreground"

/** O meu carro como vai no "ola" (o mesmo que o jogo vai usar: a escolha salva no lobby e na garagem). */
function euNaSala(nome: string, pista: string) {
  const carro = ehArrancada(pista) ? lerCarroDaArrancada() : lerCarro(), def = defDe(carro, lerAcerto(carro)), visual = lerVisual(carro.id)
  return { nome: nome.trim().slice(0, 12) || "PILOTO", idFisica: def.id, carro: carro.id, pintura: visual.pintura, visual, piloto: lerPiloto() }
}

const prazo = <T,>(p: Promise<T>, ms: number, erro: string) =>
  Promise.race([p, new Promise<never>((_, nao) => setTimeout(() => nao(new Error(erro)), ms))])

interface Ligado {
  sessao: Sessao
  /** A corrida nasce na hora de ir para a pista: no sorteio, a pista só sai depois da votação. */
  corrida: CorridaOnline | null
  /** Só no dono da sala de sorteio. */
  conduz?: ConduzSorteio | null
  sinal: SinalHost | null
  /** Com API: o código (a chave curta). */
  codigo: string | null
  /** Sem API: os convites por copiar e colar. */
  convites: ConvitesHost | null
}

/** A pista da sala, já sorteada (antes disso, a primeira: não chega a ser usada). */
const defDaPista = (id: string) => PISTAS_SALA.find((p) => p.id === id) ?? PISTAS[0]
const corridaDe = (l: Ligado) => (l.corrida ??= new CorridaOnline(l.sessao, montarPista(defDaPista(l.sessao.pista))))

/**
 * Sala ao vivo da V4 (E2; ADR 0017): até 12 carros (gente e bots), no carro que o dono escolhe,
 * sem batida entre a gente. Sem parâmetro, cria a sala; com `?entrar`, `?c=CODIGO` ou `#k=CONVITE`, entra nela.
 * Com `?sorteio` (estudo 22), procura uma sala de sorteio aberta e entra, ou cria uma e espera.
 * A chave é o código de 4 letras quando a API está no ar; sem ela, a sala segue por copiar e
 * colar (convite e resposta, como a sonda). Antes da pista vem a espera (`Espera`): cada um
 * acerta e pinta o carro e marca pronto; o dono inicia (com classificação, se escolheu).
 */
export default function AutoDashV4SalaPage() {
  return <PortaoDev precisa="desligado"><Pagina /></PortaoDev>
}

function Pagina() {
  const nav = useNavigate()
  const [busca] = useSearchParams()
  const [chaveInicial] = useState(() => {
    const k = location.hash.startsWith("#k=") ? location.hash.slice(3) : null
    return k ?? busca.get("c")?.trim().toUpperCase() ?? null
  })
  const sorteio = busca.has("sorteio")
  const entrando = !sorteio && (chaveInicial !== null || busca.has("entrar"))
  const [nome, setNome] = useState(lerNome)
  // sem nome ainda, o da conta do AutoHub (ContaNoLobby.tsx); dá para trocar
  const { user } = useContaDoJogo()
  useEffect(() => { if (user) setNome((n) => n || nomeDaConta(user.nome)) }, [user])
  // ?pista=reta-arrancada ou rodovia (atalhos do lobby) abre a sala já nela
  const [pista, setPista] = useState(() => PISTAS_SALA.find((p) => p.id === busca.get("pista"))?.id ?? lerPista().id)
  const [voltas, setVoltas] = useState(2)
  // o estilo do carro na prévia 3D; a Garagem grava e a prévia relê ao fechar
  const [meuVisual, setMeuVisual] = useState(() => lerVisual(lerCarro().id))
  const [garagem, setGaragem] = useState(false)
  const [chave, setChave] = useState(chaveInicial ?? "")
  const [estado, setEstado] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  /** Sem API, o convidado copia isto de volta para o dono. */
  const [minhaResposta, setMinhaResposta] = useState<string | null>(null)
  const [ligado, setLigado] = useState<Ligado | null>(null)
  const [, setVersao] = useState(0)
  const [copiado, setCopiado] = useState<string | null>(null)
  const [colada, setColada] = useState("")
  const [erroColar, setErroColar] = useState<string | null>(null)
  const ligadoRef = useRef<Ligado | null>(null)
  const pendente = useRef<RTCPeerConnection | null>(null)
  const redesenhar = () => setVersao((v) => v + 1)

  // o sorteio grava o carro sorteado como a escolha (é o que o jogo lê); ao sair, volta o do lobby
  const [doLobby] = useState(() => { const c = lerCarro(); return { carro: c.id, acerto: lerAcerto(c).id } })
  // sair da página fecha a sala (host) ou a conexão (convidado)
  useEffect(() => () => {
    const l = ligadoRef.current
    l?.conduz?.parar(); l?.sinal?.fechar(); l?.convites?.fechar(); l?.sessao.fechar(); pendente.current?.close()
    if (sorteio) { gravar(CHAVE_CARRO, doLobby.carro); gravar(CHAVE_ACERTO, doLobby.acerto) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const ligar = (sessao: Sessao, extra: Pick<Ligado, "sinal" | "codigo" | "convites"> & { conduz?: ConduzSorteio | null }) => {
    const l: Ligado = { sessao, corrida: null, ...extra }
    sessao.aoMudar = () => {
      // sem API: alguém saiu antes da largada e abriu vaga → convite novo
      if (l.convites && !l.convites.convite && !sessao.largada && sessao.host) void l.convites.gerar().then(redesenhar)
      redesenhar()
    }
    ligadoRef.current = l
    setLigado(l)
  }

  /** O dono atende cada oferta que a API traz: responde e, com o canal aberto, põe o convidado na sala. */
  const atender = (sessao: SalaHost, sinal: SinalHost) => {
    // o TURN da sala chega depois de criá-la (o código); até lá, o STUN
    const rtc: { c: RTCConfiguration } = { c: CONFIG_RTC }
    sinal.aoConvidado = async (_peerId, _nome, ofertaTexto) => {
      const pc = new RTCPeerConnection(rtc.c)
      const canais = receberCanais(pc)
      let resposta: string
      try { resposta = await responder(pc, ofertaTexto) } catch { pc.close(); return null }
      void canais.then(async ({ estado: e, evento: v }) => {
        if (await aberto(v, ESPERA_CONEXAO)) sessao.adicionar(canalRtc(pc, e, v))
        else pc.close()
      })
      setTimeout(() => { if (pc.connectionState !== "connected") pc.close() }, ESPERA_CONEXAO + 5000)
      return resposta
    }
    return rtc
  }

  const criar = async () => {
    gravarNome(nome)
    setErro(null); setAviso(null); setEstado("Criando a sala…")
    const cfg = { pista, voltas: temVoltas(pista) ? voltas : ehArrancada(pista) ? 1 : 0, fisica: FISICA, rivais: lerJeitoDosRivais() }
    const sessao = new SalaHost(agendaReal, euNaSala(nome, pista), cfg)
    const sinal = new SinalHost(agendaReal)
    const rtc = atender(sessao, sinal)
    try {
      // a API guarda 1 a 9 voltas; livre (0) chega ao convidado pelo evento da sala
      const i = await sinal.criar({ ...cfg, voltas: cfg.voltas || 1 })
      rtc.c = await configDaSala(i.code)
      setEstado(null)
      ligar(sessao, { sinal, codigo: i.code, convites: null })
    } catch (e) {
      // sem API (sem deploy, servidor fora): a sala segue por copiar e colar
      sinal.fechar()
      setEstado("Servidor da sala fora do ar: preparando o convite…")
      const convites = new ConvitesHost(sessao, cfg)
      try { await convites.gerar() } catch (e2) { sessao.fechar(); setEstado(null); setErro(e2 instanceof Error ? e2.message : String(e2)); return }
      setEstado(null)
      setAviso(`Servidor da sala fora do ar (${e instanceof Error ? e.message : String(e)}). A sala funciona por copiar e colar: mande o convite e cole a resposta de cada amigo.`)
      ligar(sessao, { sinal: null, codigo: null, convites })
    }
  }

  /**
   * Cria a sala de sorteio e espera (dono, 26/12; sem ninguém em 30 s, entram bots). Sem a API
   * ninguém acha a sala: corre sozinho contra os bots, com a votação e a oficina do mesmo jeito.
   */
  const criarSorteio = async () => {
    const cfg = { pista: PISTA_SORTEIO, voltas: SORTEIO.voltas, fisica: FISICA }
    const sessao = new SalaHost(agendaReal, euNaSala(nome, PISTA_SORTEIO), cfg)
    const sinal = new SinalHost(agendaReal)
    const rtc = atender(sessao, sinal)
    let codigo: string | null = null
    try {
      const i = await sinal.criar(cfg)
      rtc.c = await configDaSala(i.code)
      codigo = i.code
    } catch (e) {
      sinal.fechar()
      setAviso(`Servidor da sala fora do ar (${e instanceof Error ? e.message : String(e)}): ninguém acha esta sala, você corre contra os bots.`)
    }
    // a votação fecha a entrada: a sala some da API e ninguém mais cai nela
    const conduz = new ConduzSorteio(sessao, () => { if (codigo) sinal.fechar() })
    setEstado(null)
    ligar(sessao, { sinal: codigo ? sinal : null, codigo, convites: null, conduz })
  }

  /** O botão Sorteio: entra na sala de sorteio aberta mais antiga; sem nenhuma (ou não deu), cria. */
  const procurando = useRef(false)
  const entrarNoSorteio = async () => {
    if (procurando.current) return
    procurando.current = true
    gravarNome(nome)
    setErro(null); setAviso(null); setEstado("Procurando uma sala de sorteio…")
    try {
      const code = await procurarSorteio(FISICA).catch(() => null)
      if (code) {
        try { await entrarPorCodigo(code, DESISTE_SORTEIO); setEstado(null); return } catch {
          ;(pendente.current as RTCPeerConnection | null)?.close(); pendente.current = null
        }
      }
      setEstado("Nenhuma sala aberta: criando a sua…")
      await criarSorteio()
    } catch (e) {
      setEstado(null); setErro(e instanceof Error ? e.message : String(e))
    } finally { procurando.current = false }
  }
  useEffect(() => {
    if (sorteio) void entrarNoSorteio()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // dois criaram ao mesmo tempo: quem está sozinho na sala mais nova vai para a mais antiga
  useEffect(() => {
    const l = ligado
    if (!l?.conduz || !l.codigo) return
    const sozinho = () => ligadoRef.current === l && l.sessao.cfg.sorteio?.fase === "espera" && l.sessao.humanos.length === 1
    const id = setInterval(() => {
      if (!sozinho()) return
      void procurarSorteio(FISICA).catch(() => null).then(async (outra) => {
        if (!outra || outra === l.codigo || !sozinho()) return
        l.conduz?.parar(); l.sinal?.fechar(); l.sessao.fechar()
        ligadoRef.current = null; setLigado(null)
        setEstado("Achei uma sala de sorteio mais antiga: entrando…")
        try { await entrarPorCodigo(outra, DESISTE_SORTEIO); setEstado(null) } catch { await criarSorteio() }
      })
    }, PROCURA_OUTRA)
    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ligado])

  const conferir = (c: { fisica: number; pista: string }) => {
    if (c.fisica !== FISICA) return "A sala está em outra versão do jogo: os dois precisam recarregar a página."
    if (!ehSorteio(c.pista) && !PISTAS_SALA.some((p) => p.id === c.pista)) return "A sala está numa pista que esta versão não tem: recarregue a página."
    return null
  }

  /** Com API: oferta pela API, espera a resposta do dono. */
  const entrarPorCodigo = async (code: string, desiste?: number) => {
    let info
    try { info = await lerSala(code) } catch (e) {
      const m = e instanceof Error ? e.message : String(e)
      throw new Error(/não encontrada/i.test(m) ? m : `Servidor da sala fora do ar (${m}). Peça ao dono da sala o convite (texto que começa com AD4C.) e cole aqui.`)
    }
    const ruim = conferir(info)
    if (ruim) throw new Error(ruim)
    setEstado("Preparando a conexão…")
    const pc = new RTCPeerConnection(await configDaSala(code))
    pendente.current = pc
    const { estado: e, evento: v } = criarCanais(pc)
    const of = await oferta(pc)
    setEstado("Esperando o dono da sala responder…")
    const resp = await pedirEntrada(agendaReal, code, novoId(), nome || "PILOTO", of, undefined, undefined, desiste)
    setEstado("Conectando…")
    await aceitarResposta(pc, resp)
    if (!(await aberto(v, ESPERA_CONEXAO))) throw new Error("Não deu para conectar com o dono da sala (a rede de um dos dois bloqueia, e o repasse do servidor não está ligado ou não passou). A sonda de conexão mostra o porquê.")
    pendente.current = null
    ligar(new SalaConvidado(agendaReal, canalRtc(pc, e, v), euNaSala(nome, info.pista), { pista: info.pista, voltas: info.voltas, fisica: FISICA }), { sinal: null, codigo: null, convites: null })
  }

  /** Sem API: responde ao convite e espera o dono colar a resposta. */
  const entrarPorConvite = async (c: Convite) => {
    const ruim = conferir(c)
    if (ruim) throw new Error(ruim)
    const pc = new RTCPeerConnection(CONFIG_RTC)
    pendente.current = pc
    const canais = receberCanais(pc)
    setEstado("Preparando a resposta…")
    setMinhaResposta(await criarResposta(await responder(pc, c.oferta)))
    setEstado("Mande a resposta ao dono da sala e espere ele colar…")
    const { estado: e, evento: v } = await prazo(canais, ESPERA_DONO, "O dono da sala não colou a resposta a tempo. Peça um convite novo.")
    if (!(await aberto(v, ESPERA_CONEXAO))) throw new Error("Não deu para conectar direto com o dono da sala (a rede de um dos dois bloqueia). A sonda de conexão mostra o porquê.")
    pendente.current = null
    setMinhaResposta(null)
    ligar(new SalaConvidado(agendaReal, canalRtc(pc, e, v), euNaSala(nome, c.pista), { pista: c.pista, voltas: c.voltas, fisica: FISICA }), { sinal: null, codigo: null, convites: null })
  }

  const entrar = async () => {
    gravarNome(nome)
    setErro(null); setMinhaResposta(null)
    pendente.current?.close(); pendente.current = null
    const k = await lerChave(chave)
    try {
      if (k.tipo === "erro") throw new Error(k.erro)
      if (k.tipo === "resposta") throw new Error("Isso é uma resposta: quem cola a resposta é o dono da sala. Aqui vai o código ou o convite.")
      if (k.tipo === "codigo") await entrarPorCodigo(k.code)
      else await entrarPorConvite(k.convite)
      setEstado(null)
    } catch (err) {
      ;(pendente.current as RTCPeerConnection | null)?.close(); pendente.current = null
      setEstado(null); setMinhaResposta(null); setErro(err instanceof Error ? err.message : String(err))
    }
  }

  /** O dono começa: a API e os convites saem de cena e todos vão para a pista. */
  const iniciar = () => {
    const l = ligadoRef.current
    if (!l || !(l.sessao instanceof SalaHost)) return
    l.sinal?.fechar()
    l.convites?.fechar()
    l.sessao.iniciar()
  }

  const colarResposta = async (b: HTMLButtonElement) => {
    b.blur()
    const c = ligadoRef.current?.convites
    if (!c) return
    setErroColar(null)
    const e = await c.colar(colada)
    setErroColar(e)
    if (!e) setColada("")
    redesenhar()
  }

  /** Sai desta sala de sorteio (o dono saiu, recusou ou o jogador quer outra) e procura de novo. */
  const procurarOutra = () => {
    const l = ligadoRef.current
    l?.conduz?.parar(); l?.sinal?.fechar(); l?.sessao.fechar()
    ligadoRef.current = null; setLigado(null)
    void entrarNoSorteio()
  }

  const copiar = async (t: string) => { try { await navigator.clipboard.writeText(t); setCopiado(t) } catch { setCopiado(null) } }
  const BotaoCopiar = ({ texto, rotulo }: { texto: string; rotulo: string }) => (
    <button type="button" onClick={(e) => { e.currentTarget.blur(); void copiar(texto) }} className={BOTAO_LEVE}><Copy className="size-4" />{copiado === texto ? "Copiado" : rotulo}</button>
  )

  if (ligado) {
    const s = ligado.sessao
    // humanos: os bots dão lugar a quem chega; cheio só com gente
    const convite = s.humanos.length < maxJogadores(s.pista) ? ligado.convites?.convite ?? null : null
    // o sorteio até a largada (a recusa e a saída do dono também: a pista ainda pode nem ter saído)
    if ((sorteio || ehSorteio(s.pista) || s.cfg.sorteio) && !s.cfg.iniciou) {
      return <SalaSorteio sessao={s} conduz={ligado.conduz ?? null} codigo={ligado.codigo} aviso={aviso} sair={() => nav("/autodash/v4")} procurarOutra={procurarOutra} />
    }
    if (!s.cfg.iniciou && !s.hostSaiu && !(s.aviso && !s.host)) {
      return (
        <Espera sessao={s} codigo={ligado.codigo} convite={convite} aviso={aviso} erroApi={ligado.sinal?.erro ?? null}
          colada={colada} setColada={setColada} erroColar={erroColar} colarResposta={colarResposta} BotaoCopiar={BotaoCopiar}
          iniciar={iniciar} sair={() => nav("/autodash/v4/amigos")} />
      )
    }
    return (
      <>
        <TelaJogo online={corridaDe(ligado)} aoVoltar={() => nav(s.cfg.sorteio ? "/autodash/v4" : "/autodash/v4/amigos")} />
        {s.aviso && (
          <div className="sempre-escuro fixed right-3 top-16 z-50 w-64 max-w-[80vw] space-y-2 rounded-2xl border border-border-strong bg-surface/95 p-3 text-sm text-foreground shadow-xl">
            <h2 className="flex items-center gap-2 font-display font-bold"><Users className="size-4" /> Sala ao vivo</h2>
            <p className="text-amber-400">{s.aviso}</p>
            <button type="button" onClick={() => nav("/autodash/v4/amigos")} className={`${BOTAO_LEVE} w-full justify-center`}><ArrowLeft className="size-4" /> Sair da sala</button>
          </div>
        )}
      </>
    )
  }

  if (sorteio) {
    return (
      <div className="sempre-escuro flex min-h-dvh flex-col bg-background font-sans text-foreground">
        <header className="flex shrink-0 items-center gap-3 border-b border-border px-4 py-3 lg:px-6">
          <Dices className="size-5 text-red-400" />
          <h1 className="font-display text-[17px] font-bold">Sorteio <span className="font-medium text-muted-foreground">· ao vivo</span></h1>
          <Link to="/autodash/v4" className={`${BOTAO_LEVE} ml-auto`}><ArrowLeft className="size-4" /> Lobby</Link>
        </header>
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-3 px-4 py-8">
          <p className="text-[13px] text-muted-foreground">Pista e carro saem na sorte; a classe e a classificação, quem está na sala vota. Sem ninguém em {SORTEIO.espera / 1000} s, entram bots.</p>
          {estado && <p className="animate-pulse font-display text-lg font-bold">{estado}</p>}
          {erro && <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">{erro}</p>}
          {!estado && <button type="button" onClick={() => void entrarNoSorteio()} className={`${BOTAO_FORTE} justify-center text-base`}><Dices className="size-5" /> Procurar de novo</button>}
        </main>
      </div>
    )
  }

  const carro = lerCarro(), acerto = lerAcerto(carro), equipe = meuVisual.equipe >= 0 ? EQUIPES[meuVisual.equipe] : null
  const tinta = PINTURAS[meuVisual.pintura] ?? PINTURAS[0]
  return (
    <div className="sempre-escuro flex min-h-dvh flex-col bg-background font-sans text-foreground">
      <header className="flex shrink-0 items-center gap-3 border-b border-border px-4 py-3 lg:px-6">
        {entrando ? <KeyRound className="size-5 text-red-400" /> : <Users className="size-5 text-red-400" />}
        <h1 className="font-display text-[17px] font-bold">{entrando ? "Entrar com chave" : "Criar sala"} <span className="font-medium text-muted-foreground">· ao vivo</span></h1>
        <Link to="/autodash/v4" className={`${BOTAO_LEVE} ml-auto`}><ArrowLeft className="size-4" /> Lobby</Link>
      </header>

      <main className="mx-auto grid w-full max-w-5xl flex-1 grid-cols-1 gap-x-8 gap-y-6 px-4 py-5 md:grid-cols-[1fr_18rem] lg:grid-cols-[1fr_20rem] lg:px-6">
        <section className="flex min-w-0 flex-col gap-5">
          <label className="grid grid-cols-1 items-center gap-1 sm:grid-cols-[6.5rem_1fr] sm:gap-3">
            <span className={ROTULO}>Apelido</span>
            <input value={nome} maxLength={12} onChange={(e) => setNome(e.target.value)} className={`${campo} w-full max-w-56 py-1.5 font-display font-bold uppercase tracking-wide`} placeholder="PILOTO" />
          </label>

          {entrando ? (
            <label className="flex flex-col gap-1.5">
              <span className={ROTULO}>Chave da sala</span>
              <textarea value={chave} onChange={(e) => setChave(e.target.value)} rows={chave.length > 20 ? 4 : 1} className={`${campo} w-full py-2 font-mono ${chave.length > 20 ? "text-[11px]" : "text-xl tracking-[0.3em] uppercase"}`} placeholder="ABCD" />
              <span className="text-[12px] text-muted-foreground">O código de 4 letras ou o convite (começa com AD4C.) que o dono da sala mandou.</span>
            </label>
          ) : (
            <>
              <div className="flex flex-col gap-2">
                <span className={ROTULO}>Pista</span>
                <div role="radiogroup" aria-label="Pista" className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {PISTAS_SALA.map((def) => {
                    const ativa = def.id === pista, mini = miniatura(def)
                    return (
                      <button key={def.id} type="button" role="radio" aria-checked={ativa} onClick={() => setPista(def.id)}
                        className={cn("flex flex-col gap-1.5 rounded-xl border p-2.5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-red-500",
                          ativa ? "border-red-500/60 bg-red-500/10" : "border-border bg-surface hover:border-border-strong")}>
                        <svg viewBox={`-60 -60 ${mini.largura + 120} ${mini.altura + 120}`} className="h-16 w-full" aria-hidden>
                          <path d={mini.caminho} fill="none" stroke={ativa ? "#ef4444" : "var(--muted-foreground)"} strokeWidth={Math.max(mini.largura, mini.altura) / 40} strokeLinejoin="round" />
                        </svg>
                        <span className="font-display text-[13px] font-bold leading-tight">{def.nome}</span>
                        <span className="text-[11px] text-muted-foreground">{ehArrancada(def.id) ? "arrancada · 402 m · 2 jogadores" : ehRodovia(def.id) ? `trânsito · ${km(mini.comprimento)} · até ${maxJogadores(def.id)}` : km(mini.comprimento)}</span>
                      </button>
                    )
                  })}
                </div>
              </div>
              {temVoltas(pista) && <Seletor nome="Voltas" valor={voltas} aoMudar={setVoltas}
                opcoes={VOLTAS_SALA.map((n) => ({ valor: n, rotulo: n ? nomeVoltas(n) : "Livre" }))}
                classeOpcao={OPCAO_COMPACTA} />}
            </>
          )}
        </section>

        <aside className="flex flex-col gap-3 md:sticky md:top-5 md:self-start">
          <div className="rounded-2xl border border-border bg-surface p-4">
            <span className={ROTULO}>Seu carro</span>
            <PreviaCarro def={carro.def} visual={meuVisual} rotulo={`Prévia do ${carro.nome} girando`} className="mt-2" />
            <div className="mt-2 flex items-center gap-3">
              <div className="min-w-0">
                <div className="font-display text-[17px] font-bold leading-tight">{carro.nome}</div>
                <div className="text-[12px] text-muted-foreground">{nomeDaClasse(carro)} · {acerto.nome.toLowerCase()} · {equipe ? `equipe ${equipe.nome}` : tinta.nome}</div>
              </div>
              <button type="button" onClick={() => setGaragem(true)} className={`${BOTAO_LEVE} ml-auto`}><Paintbrush className="size-4" /> Garagem</button>
            </div>
            <p className="mt-2 text-[12px] text-muted-foreground">Começa neste carro; na sala você troca o carro de todos, e cada um escolhe o acerto e a pintura. <Link to="/autodash/v4" className="underline hover:text-foreground">Trocar no lobby</Link></p>
          </div>

          {garagem && <Garagem carro={carro.id} aoFechar={() => { setGaragem(false); setMeuVisual(lerVisual(carro.id)) }} />}
          {entrando
            ? <button type="button" disabled={!chave.trim() || estado !== null} onClick={() => void entrar()} className={`${BOTAO_FORTE} w-full justify-center text-base`}><KeyRound className="size-5" /> Entrar na sala</button>
            : <button type="button" disabled={estado !== null} onClick={() => void criar()} className={`${BOTAO_FORTE} w-full justify-center text-base`}><Flag className="size-5" /> Criar sala</button>}
          {estado && <p className="text-sm text-muted-foreground">{estado}</p>}
          {erro && <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">{erro}</p>}
          {minhaResposta && (
            <div className="space-y-1.5 rounded-xl border border-border bg-surface p-3">
              <p className="text-sm"><b>Mande esta resposta ao dono da sala</b> ({minhaResposta.length} caracteres). Quando ele colar, a pista abre sozinha.</p>
              <textarea readOnly value={minhaResposta} rows={3} className={`${campo} w-full break-all font-mono text-[10px]`} onFocus={(e) => e.currentTarget.select()} />
              <BotaoCopiar texto={minhaResposta} rotulo="Copiar resposta" />
            </div>
          )}

          <p className="text-[12px] text-muted-foreground">{!entrando && ehArrancada(pista) ? "Arrancada de dois, uma faixa para cada." : !entrando && ehRodovia(pista) ? `Até ${maxJogadores(pista)} amigos soltos na rodovia, no mesmo trânsito: quem costura melhor faz mais pontos.` : "Até 12 carros, amigos e bots, sem batida entre amigos."} A conexão é direta entre os navegadores.</p>
          <p className="text-[12px] text-muted-foreground">
            {entrando
              ? <>Quer criar a sua? <Link to="/autodash/v4/sala" className="underline hover:text-foreground">Criar sala</Link></>
              : <>Recebeu uma chave? <Link to="/autodash/v4/sala?entrar" className="underline hover:text-foreground">Entrar com chave</Link></>}
          </p>
        </aside>
      </main>
    </div>
  )
}

const BOTS_SALA = [0, 1, 3, 5, 7, 11]

interface PropsEspera {
  sessao: Sessao
  codigo: string | null
  convite: string | null
  aviso: string | null
  erroApi: string | null
  colada: string
  setColada: (v: string) => void
  erroColar: string | null
  colarResposta: (b: HTMLButtonElement) => Promise<void>
  BotaoCopiar: (p: { texto: string; rotulo: string }) => React.JSX.Element
  iniciar: () => void
  sair: () => void
}

/**
 * A espera da sala (dono, 08/12): antes da pista, cada um vê quem está, escolhe o acerto e a
 * estética do carro que o dono escolheu e marca pronto; o dono escolhe o carro, as voltas, os
 * bots e a classificação, e inicia quando todos estão prontos. O carro e o acerto escolhidos
 * aqui ficam salvos como a escolha do lobby (é o que o jogo lê ao montar a pista).
 */
function Espera({ sessao: s, codigo, convite, aviso, erroApi, colada, setColada, erroColar, colarResposta, BotaoCopiar, iniciar, sair }: PropsEspera) {
  const host = s instanceof SalaHost ? s : null
  const carro = GARAGEM.find((c) => c.id === s.cfg.carro) ?? CARRO_PADRAO
  const [acertoId, setAcertoId] = useState(() => lerAcerto(carro).id)
  const [visual, setVisual] = useState<VisualCarro>(() => lerVisual(carro.id))
  const [garagem, setGaragem] = useState(false)
  const eu = s.euJogador, pronto = host ? true : eu?.pronto ?? false
  const arrancada = ehArrancada(s.pista), rodovia = ehRodovia(s.pista), corrida = temVoltas(s.pista)
  const max = maxJogadores(s.pista)

  /** Manda (e guarda) o meu carro: o da sala, no acerto e na estética escolhidos. */
  const mandar = (p: { acerto?: string; visual?: VisualCarro; pronto?: boolean }) => {
    const a = acertoDe(carro, p.acerto ?? acertoId), v = p.visual ?? visual
    // a picape não vira o carro das pistas: só marca que a arrancada é com ela
    if (arrancada) gravarPicape(!!carro.so)
    if (!carro.so) { gravar(CHAVE_CARRO, carro.id); gravar(CHAVE_ACERTO, a.id) }
    salvarVisual(carro.id, v)
    s.perfil({ idFisica: defDe(carro, a).id, carro: carro.id, visual: v, pronto: p.pronto ?? pronto })
  }
  // o dono trocou o carro da sala: começa do acerto e da estética guardados desse carro
  const [carroVisto, setCarroVisto] = useState<string | null>(null)
  useEffect(() => {
    if (carroVisto === carro.id || !s.jogadores.length) return
    setCarroVisto(carro.id)
    const a = lerAcerto(carro).id, v = lerVisual(carro.id)
    setAcertoId(a); setVisual(v)
    mandar({ acerto: a, visual: v, pronto: host ? true : false })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [carro.id, s.jogadores.length])

  const trocarAcerto = (id: string) => { setAcertoId(id); mandar({ acerto: id }) }
  const trocarVisual = (v: Partial<VisualCarro>) => { const n = { ...visual, ...v }; setVisual(n); mandar({ visual: n }) }
  const pistaDef = PISTAS_SALA.find((p) => p.id === s.pista)
  const humanos = s.humanos, prontos = humanos.filter((j) => j.id === 0 || j.pronto).length
  const pode = host ? host.todosProntos && (humanos.length >= 2 || s.cfg.bots > 0) : false

  return (
    <div className="sempre-escuro flex min-h-dvh flex-col bg-background font-sans text-foreground">
      <header className="flex shrink-0 items-center gap-3 border-b border-border px-4 py-3 lg:px-6">
        <Users className="size-5 text-red-400" />
        <h1 className="font-display text-[17px] font-bold">Sala ao vivo <span className="font-medium text-muted-foreground">· {pistaDef?.nome ?? s.pista} · {modoDaSala(s.pista, s.voltas)}</span></h1>
        <button type="button" onClick={sair} className={`${BOTAO_LEVE} ml-auto`}><ArrowLeft className="size-4" /> Sair da sala</button>
      </header>
      <main className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 gap-x-8 gap-y-6 px-4 py-5 lg:grid-cols-[1fr_1.1fr] lg:px-6">
        <section className="flex min-w-0 flex-col gap-4">
          {codigo && (
            <div className="rounded-2xl border border-border bg-surface p-4">
              <span className={ROTULO}>Chave da sala</span>
              <p className="mt-1 font-mono text-3xl font-bold tracking-[0.3em]">{codigo}</p>
              <p className="mt-1 text-[12px] text-muted-foreground">O amigo abre o AutoDash, “Entrar com chave” e digita. Ou mande o link:</p>
              <div className="mt-1 flex gap-1">
                <input readOnly value={`${location.origin}/autodash/v4/sala?c=${codigo}`} className={`${campo} min-w-0 flex-1 font-mono text-[11px]`} onFocus={(e) => e.currentTarget.select()} />
                <BotaoCopiar texto={`${location.origin}/autodash/v4/sala?c=${codigo}`} rotulo="" />
              </div>
            </div>
          )}
          {host && !codigo && (
            <div className="space-y-1.5 rounded-2xl border border-border bg-surface p-4">
              {aviso && <p className="text-[12px] text-amber-400">{aviso}</p>}
              {convite ? (
                <>
                  <p className="text-[12px]"><b>1.</b> Mande este convite ao próximo amigo ({convite.length} caracteres):</p>
                  <textarea readOnly value={convite} rows={3} className={`${campo} w-full break-all font-mono text-[10px]`} onFocus={(e) => e.currentTarget.select()} />
                  <div className="flex gap-1">
                    <BotaoCopiar texto={convite} rotulo="Copiar convite" />
                    <BotaoCopiar texto={linkDoConvite(convite)} rotulo="Copiar link" />
                  </div>
                  <p className="text-[12px]"><b>2.</b> Cole a resposta dele (começa com AD4R.):</p>
                  <div className="flex gap-1">
                    <input value={colada} onChange={(e) => setColada(e.target.value)} className={`${campo} min-w-0 flex-1 font-mono text-[11px]`} placeholder="AD4R.…" />
                    <button type="button" disabled={!colada.trim()} onClick={(e) => void colarResposta(e.currentTarget)} className={BOTAO_LEVE}>Ligar</button>
                  </div>
                  {erroColar && <p className="text-[12px] text-red-400">{erroColar}</p>}
                </>
              ) : <p className="text-[12px] text-muted-foreground">{humanos.length >= max ? "Sala cheia." : "Preparando o próximo convite…"}</p>}
            </div>
          )}
          {erroApi && <p className="text-[12px] text-amber-400">API: {erroApi}</p>}

          <div className="rounded-2xl border border-border bg-surface p-4">
            <div className="flex items-center justify-between">
              <span className={ROTULO}>Na sala · {s.jogadores.length}/{max}</span>
              <span className="text-[12px] text-muted-foreground">{prontos}/{humanos.length} prontos</span>
            </div>
            <ul className="mt-2 flex flex-col gap-1">
              {s.jogadores.map((j, k) => {
                const tinta = coresDe(j.visual) // com a equipe, as cores dela
                return (
                  <li key={j.id} className={cn("flex items-center gap-2.5 rounded-lg px-2 py-1.5", j.id === s.eu ? "bg-yellow-400/10" : "")}>
                    <span className="w-5 text-right text-[12px] tabular-nums text-muted-foreground">{k + 1}</span>
                    <span className="size-5 shrink-0 rounded-md border border-border-strong" style={{ background: `linear-gradient(135deg, ${hex(tinta.corpo)} 60%, ${hex(tinta.detalhe)} 60%)` }} aria-hidden />
                    <span className={cn("font-display font-bold", j.id === s.eu && "text-yellow-400")}>{j.id === 0 ? "★ " : ""}{j.nome}</span>
                    {j.id === s.eu && <span className="text-[11px] text-muted-foreground">(você)</span>}
                    {j.bot && <span className="flex items-center gap-1 rounded bg-surface-2 px-1.5 text-[10px] uppercase text-muted-foreground"><Bot className="size-3" /> bot</span>}
                    <span className="ml-auto flex items-center gap-2 text-[12px]">
                      {s.host && j.id !== 0 && !j.bot && s.ping(j.id) !== null && <span className="text-muted-foreground tabular-nums">{Math.round(s.ping(j.id)!)} ms</span>}
                      {j.bot || j.id === 0 || j.pronto ? <span className="flex items-center gap-1 text-green-400"><Check className="size-3.5" /> pronto</span> : <span className="text-muted-foreground">escolhendo…</span>}
                    </span>
                  </li>
                )
              })}
            </ul>
          </div>
        </section>

        <section className="flex min-w-0 flex-col gap-3">
          {host && (
            <div className="flex flex-col gap-2.5 rounded-2xl border border-border bg-surface p-4">
              <span className={ROTULO}>A sala (você escolhe)</span>
              <Seletor nome="Carro" valor={s.cfg.carro} aoMudar={(v) => host.ajustar({ carro: v })}
                opcoes={(arrancada ? GARAGEM : CARROS).map((c) => ({ valor: c.id, rotulo: <span className="font-display font-semibold">{c.nome}</span> }))}
                classeOpcao={OPCAO_COMPACTA} dica={`${nomeDaClasse(carro)} · todos correm neste carro`} />
              {rodovia && <Seletor nome="Via" valor={s.cfg.via} aoMudar={(v) => host.ajustar({ via: v })}
                opcoes={[{ valor: "expressa" as const, rotulo: "Expressa" }, { valor: "dupla" as const, rotulo: "Mão dupla" }]} classeOpcao={OPCAO_COMPACTA}
                dica={s.cfg.via === "expressa" ? "Quatro faixas, todos no mesmo sentido." : "Duas faixas para cada lado: na contramão vale o dobro."} />}
              {corrida && <>
                <Seletor nome="Voltas" valor={s.voltas} aoMudar={(v) => host.ajustar({}, v)}
                  opcoes={VOLTAS_SALA.map((n) => ({ valor: n, rotulo: n ? `${n}` : "Livre" }))} classeOpcao={OPCAO_COMPACTA} />
                <Seletor nome="Bots" valor={s.cfg.bots} aoMudar={(v) => host.ajustar({ bots: v })}
                  opcoes={BOTS_SALA.map((n) => ({ valor: n, rotulo: n ? String(n) : "Sem", desligada: n > MAX_JOGADORES - 1 }))} classeOpcao={OPCAO_COMPACTA}
                  dica={s.cfg.bots ? `Até ${MAX_JOGADORES} carros: os bots dão lugar a quem entra.` : "Só gente na pista."} />
                {s.cfg.bots > 0 && <Seletor nome="Nível" valor={s.cfg.nivel} aoMudar={(v) => host.ajustar({ nivel: v })}
                  opcoes={NIVEIS.map((n) => ({ valor: n, rotulo: NOME_NIVEL[n] }))} classeOpcao={OPCAO_COMPACTA} />}
                {s.cfg.bots > 0 && <Seletor nome="Estilo" valor={s.cfg.rivais} aoMudar={(v) => host.ajustar({ rivais: v })}
                  opcoes={JEITOS_DOS_RIVAIS.map((j) => ({ valor: j.id, rotulo: j.rotulo }))} classeOpcao={OPCAO_COMPACTA}
                  dica={`Bots ${JEITOS_DOS_RIVAIS.find((j) => j.id === s.cfg.rivais)?.dica}.`} />}
                <Seletor nome="Classif." valor={s.cfg.classif} aoMudar={(v) => host.ajustar({ classif: v })}
                  opcoes={CLASSIF_SALA.map((n) => ({ valor: n, rotulo: n ? `${n} min` : "Sem" }))} classeOpcao={OPCAO_COMPACTA}
                  dica={s.cfg.classif ? "Todos andam soltos; a melhor volta de cada um monta a grade (os bots pelo nível)." : "A grade sai na ordem da sala."} />
              </>}
              <Seletor nome="Estação" valor={s.cfg.estacao} aoMudar={(v) => host.ajustar(ajustarClima(s.cfg, { estacao: v }))}
                opcoes={ESTACOES.map((e) => ({ valor: e.id, rotulo: e.nome }))} classeOpcao={OPCAO_COMPACTA} />
              <Seletor nome="Tempo" valor={s.cfg.tempo} aoMudar={(v) => host.ajustar(ajustarClima(s.cfg, { tempo: v }))}
                opcoes={TEMPOS.map((t) => ({ valor: t.id, rotulo: t.nome }))} classeOpcao={OPCAO_COMPACTA}
                dica={TEMPOS.find((t) => t.id === s.cfg.tempo)?.dica} />
              {corrida && <>
                <Seletor nome="Pneus" valor={s.cfg.pneus} aoMudar={(v) => host.ajustar({ pneus: v })}
                  opcoes={[{ valor: false, rotulo: "Desligado" }, { valor: true, rotulo: "Com desgaste" }]} classeOpcao={OPCAO_COMPACTA}
                  dica={s.cfg.pneus ? "O pneu gasta e cai depois de 75%: troque na pit lane (tecla 4 escolhe)." : "O pneu não gasta."} />
                <Seletor nome="Dano" valor={s.cfg.dano} aoMudar={(v) => host.ajustar({ dano: v })}
                  opcoes={[{ valor: false, rotulo: "Desligado" }, { valor: true, rotulo: "Ligado" }]} classeOpcao={OPCAO_COMPACTA}
                  dica={s.cfg.dano ? "Batidas amassam o carro (menos motor, puxa para o lado); o box conserta." : "Bater não estraga o carro."} />
                {s.cfg.dano && <Seletor nome="Reviver" valor={s.cfg.reviver} aoMudar={(v) => host.ajustar({ reviver: v })}
                  opcoes={[{ valor: true, rotulo: "Volta no box" }, { valor: false, rotulo: "Fica fora" }]} classeOpcao={OPCAO_COMPACTA}
                  dica={s.cfg.reviver ? "Carro destruído: o guincho leva e ele volta na garagem consertado e de pneu novo." : "Carro destruído sai da prova."} />}
                {s.voltas > 0 && <Seletor nome="Safety car" valor={s.cfg.safety} aoMudar={(v) => host.ajustar({ safety: v })}
                  opcoes={[{ valor: true, rotulo: "Ligado" }, { valor: false, rotulo: "Desligado" }]} classeOpcao={OPCAO_COMPACTA}
                  dica={s.cfg.safety ? "Carro parado na pista por 6 s: sai o safety car, todos em fila sem ultrapassar." : "Sem safety car: a corrida não para."} />}
              </>}
            </div>
          )}

          {!host && (
            <div className="rounded-2xl border border-border bg-surface p-4">
              <span className={ROTULO}>A sala (o dono escolhe)</span>
              <p className="mt-1.5 text-[13px]">
                <b className="font-display">{carro.nome}</b> para todos · {modoDaSala(s.pista, s.voltas)}{rodovia && ` em ${s.cfg.via === "expressa" ? "via expressa" : "mão dupla"}`}
                {corrida && <> · {s.cfg.bots ? `${s.cfg.bots} ${s.cfg.bots === 1 ? "bot" : "bots"} ${NOME_NIVEL[s.cfg.nivel]}, ${JEITOS_DOS_RIVAIS.find((j) => j.id === s.cfg.rivais)?.rotulo.toLowerCase()}` : "sem bots"} · {s.cfg.classif ? `classificação de ${s.cfg.classif} min` : "sem classificação"}</>}
                {" · "}{ESTACOES.find((e) => e.id === s.cfg.estacao)?.nome} · {TEMPOS.find((t) => t.id === s.cfg.tempo)?.nome}
                {corrida && <> · {s.cfg.pneus ? "pneus com desgaste" : "pneus sem desgaste"} · {s.cfg.dano ? `com dano${s.cfg.reviver ? " (destruído volta no box)" : ""}` : "sem dano"}{s.voltas > 0 && (s.cfg.safety ? " · com safety car" : " · sem safety car")}</>}
              </p>
            </div>
          )}

          <div className="flex flex-col gap-2.5 rounded-2xl border border-border bg-surface p-4">
            <div className="flex items-center gap-2">
              <span className={ROTULO}>Seu carro · {carro.nome}</span>
              <button type="button" onClick={() => setGaragem(true)} className={`${BOTAO_LEVE} ml-auto`}><Paintbrush className="size-4" /> Garagem</button>
            </div>
            <PreviaCarro def={carro.def} visual={visual} rotulo={`Prévia do seu ${carro.nome} girando`} className="aspect-[16/9]" />
            {garagem && <Garagem carro={carro.id} aoFechar={() => { setGaragem(false); const v = lerVisual(carro.id); setVisual(v); mandar({ visual: v }) }} />}
            <Seletor nome="Acerto" valor={acertoId} aoMudar={trocarAcerto}
              opcoes={carro.acertos.map((a) => ({ valor: a.id, rotulo: a.nome, titulo: a.resumo }))} classeOpcao={OPCAO_COMPACTA}
              dica={acertoDe(carro, acertoId).resumo} />
            <Seletor nome="Pintura" valor={visual.pintura} aoMudar={(v) => trocarVisual({ pintura: v, equipe: -1 })}
              opcoes={PINTURAS.map((p, i) => ({
                valor: i, titulo: p.nome,
                rotulo: <span className="block size-[18px] rounded-full border border-black/30" style={{ background: hex(p.corpo), boxShadow: `inset -5px -5px 0 ${hex(p.detalhe)}` }}><span className="sr-only">{p.nome}</span></span>,
              }))}
              classeOpcao="rounded-full p-[3px]" dica={visual.equipe >= 0 ? "A equipe pinta o carro com as cores dela." : PINTURAS[visual.pintura]?.nome} />
            <Seletor nome="Equipe" valor={visual.equipe} aoMudar={(v) => trocarVisual({ equipe: v })}
              opcoes={[{ valor: -1, rotulo: "Nenhuma" }, ...EQUIPES.map((q, i) => ({ valor: i, rotulo: q.nome }))]} classeOpcao={OPCAO_COMPACTA} />
            <p className="text-[12px] text-muted-foreground">Rodas, kit, número e adesivos: no botão Garagem.</p>
          </div>

          {host ? (
            <button type="button" disabled={!pode} onClick={iniciar} className={cn(BOTAO_FORTE, "justify-between rounded-2xl px-6 py-4")}>
              <span className="flex items-center gap-2 font-display text-xl font-bold tracking-wide"><Flag className="size-5" /> INICIAR</span>
              <span className="text-[13px] text-white/80">{pode ? (rodovia ? "todos para a rodovia" : s.cfg.classif && corrida ? `classificação de ${s.cfg.classif} min, depois a corrida` : "todos para a grade") : humanos.length < 2 && !s.cfg.bots ? (corrida ? "esperando alguém (ou ponha bots)" : "esperando alguém") : "esperando todos ficarem prontos"}</span>
            </button>
          ) : (
            <button type="button" onClick={() => mandar({ pronto: !pronto })} className={cn(BOTAO_FORTE, "justify-between rounded-2xl px-6 py-4", pronto && "from-emerald-600/30 to-emerald-800/30 text-emerald-200 shadow-emerald-950/30 ring-1 ring-inset ring-emerald-400/50 hover:from-emerald-600/40 hover:to-emerald-800/40")}>
              <span className="flex items-center gap-2 font-display text-xl font-bold tracking-wide">{pronto ? <><Check className="size-5" /> PRONTO</> : "ESTOU PRONTO"}</span>
              <span className="text-[13px] opacity-80">{pronto ? "esperando o dono iniciar (clique para mudar algo)" : "escolha o acerto e a pintura e marque"}</span>
            </button>
          )}
          {s.aviso && <p className="text-amber-400">{s.aviso}</p>}
        </section>
      </main>
    </div>
  )
}
