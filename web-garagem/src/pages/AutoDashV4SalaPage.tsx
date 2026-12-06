import { useEffect, useRef, useState } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { ArrowLeft, Copy, Flag, KeyRound, Users } from "lucide-react"
import { gravarNome, lerNome } from "@/game/autodash/v4/online/fantasma-amigo"
import { ConvitesHost, type Convite, criarResposta, lerChave, linkDoConvite } from "@/game/autodash/v4/online/chave"
import { CorridaOnline } from "@/game/autodash/v4/online/corrida"
import { CONFIG_RTC, aberto, aceitarResposta, criarCanais, oferta, receberCanais, responder } from "@/game/autodash/v4/online/rtc"
import { type Sessao, SalaConvidado, SalaHost } from "@/game/autodash/v4/online/sala"
import { SinalHost, lerSala, novoId, pedirEntrada } from "@/game/autodash/v4/online/sinal"
import { agendaReal, canalRtc } from "@/game/autodash/v4/online/transporte"
import { MAX_JOGADORES } from "@/game/autodash/v4/online/protocolo"
import { PISTAS, montarPista } from "@/game/autodash/v4/pista"
import { FISICA, defDe, lerAcerto, lerCarro, lerPista } from "@/game/autodash/v4/salvos"
import { lerVisual } from "@/game/autodash/v4/visual"
import { TelaJogo } from "./autodash-v4/TelaJogo"

const botao = "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-red-500 disabled:opacity-50"
const campo = "rounded-lg border border-border-strong bg-background px-2 py-1 outline-none focus-visible:ring-2 focus-visible:ring-red-500"
/** Até o canal abrir depois da resposta (ms): passou, a rede não deixou conectar direto. */
const ESPERA_CONEXAO = 15_000
/** Sem API, o convidado espera o dono colar a resposta dele (ms). */
const ESPERA_DONO = 10 * 60_000

/** O meu carro como vai no "ola" (o mesmo que o jogo vai usar: a escolha salva no lobby e na garagem). */
function euNaSala(nome: string) {
  const carro = lerCarro(), def = defDe(carro, lerAcerto(carro)), visual = lerVisual(carro.id)
  return { nome: nome.trim().slice(0, 12) || "PILOTO", idFisica: def.id, carro: carro.id, pintura: visual.pintura, visual }
}

const prazo = <T,>(p: Promise<T>, ms: number, erro: string) =>
  Promise.race([p, new Promise<never>((_, nao) => setTimeout(() => nao(new Error(erro)), ms))])

interface Ligado {
  sessao: Sessao
  corrida: CorridaOnline
  sinal: SinalHost | null
  /** Com API: o código (a chave curta). */
  codigo: string | null
  /** Sem API: os convites por copiar e colar. */
  convites: ConvitesHost | null
}

/**
 * Sala ao vivo da V4 (E2; ADR 0017): 2 a 4 jogadores, cada um no seu carro, sem batida entre
 * eles. Sem parâmetro, cria a sala; com `?entrar`, `?c=CODIGO` ou `#k=CONVITE`, entra nela.
 * A chave é o código de 4 letras quando a API está no ar; sem ela, a sala segue por copiar e
 * colar (convite e resposta, como a sonda). A pista monta já ao entrar, com o carro preso na
 * grade, e o painel da sala fica por cima até o dono largar.
 */
export default function AutoDashV4SalaPage() {
  const nav = useNavigate()
  const [busca] = useSearchParams()
  const [chaveInicial] = useState(() => {
    const k = location.hash.startsWith("#k=") ? location.hash.slice(3) : null
    return k ?? busca.get("c")?.trim().toUpperCase() ?? null
  })
  const entrando = chaveInicial !== null || busca.has("entrar")
  const [nome, setNome] = useState(lerNome)
  const [pista, setPista] = useState(() => lerPista().id)
  const [voltas, setVoltas] = useState(2)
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

  // sair da página fecha a sala (host) ou a conexão (convidado)
  useEffect(() => () => {
    const l = ligadoRef.current
    l?.sinal?.fechar(); l?.convites?.fechar(); l?.sessao.fechar(); pendente.current?.close()
  }, [])

  const ligar = (sessao: Sessao, pistaId: string, extra: Pick<Ligado, "sinal" | "codigo" | "convites">) => {
    const def = PISTAS.find((p) => p.id === pistaId)!
    const l: Ligado = { sessao, corrida: new CorridaOnline(sessao, montarPista(def)), ...extra }
    sessao.aoMudar = () => {
      // sem API: alguém saiu antes da largada e abriu vaga → convite novo
      if (l.convites && !l.convites.convite && !sessao.largada && sessao.host) void l.convites.gerar().then(redesenhar)
      redesenhar()
    }
    ligadoRef.current = l
    setLigado(l)
  }

  const criar = async () => {
    gravarNome(nome)
    setErro(null); setAviso(null); setEstado("Criando a sala…")
    const cfg = { pista, voltas, fisica: FISICA }
    const sessao = new SalaHost(agendaReal, euNaSala(nome), cfg)
    const sinal = new SinalHost(agendaReal)
    sinal.aoConvidado = async (_peerId, _nome, ofertaTexto) => {
      const pc = new RTCPeerConnection(CONFIG_RTC)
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
    try {
      const i = await sinal.criar(cfg)
      setEstado(null)
      ligar(sessao, pista, { sinal, codigo: i.code, convites: null })
    } catch (e) {
      // sem API (sem deploy, servidor fora): a sala segue por copiar e colar
      sinal.fechar()
      setEstado("Servidor da sala fora do ar: preparando o convite…")
      const convites = new ConvitesHost(sessao, cfg)
      try { await convites.gerar() } catch (e2) { sessao.fechar(); setEstado(null); setErro(e2 instanceof Error ? e2.message : String(e2)); return }
      setEstado(null)
      setAviso(`Servidor da sala fora do ar (${e instanceof Error ? e.message : String(e)}). A sala funciona por copiar e colar: mande o convite e cole a resposta de cada amigo.`)
      ligar(sessao, pista, { sinal: null, codigo: null, convites })
    }
  }

  const conferir = (c: { fisica: number; pista: string }) => {
    if (c.fisica !== FISICA) return "A sala está em outra versão do jogo: os dois precisam recarregar a página."
    if (!PISTAS.some((p) => p.id === c.pista)) return "A sala está numa pista que esta versão não tem: recarregue a página."
    return null
  }

  /** Com API: oferta pela API, espera a resposta do dono. */
  const entrarPorCodigo = async (code: string) => {
    let info
    try { info = await lerSala(code) } catch (e) {
      const m = e instanceof Error ? e.message : String(e)
      throw new Error(/não encontrada/i.test(m) ? m : `Servidor da sala fora do ar (${m}). Peça ao dono da sala o convite (texto que começa com AD4C.) e cole aqui.`)
    }
    const ruim = conferir(info)
    if (ruim) throw new Error(ruim)
    const pc = new RTCPeerConnection(CONFIG_RTC)
    pendente.current = pc
    setEstado("Preparando a conexão…")
    const { estado: e, evento: v } = criarCanais(pc)
    const of = await oferta(pc)
    setEstado("Esperando o dono da sala responder…")
    const resp = await pedirEntrada(agendaReal, code, novoId(), nome || "PILOTO", of)
    setEstado("Conectando direto…")
    await aceitarResposta(pc, resp)
    if (!(await aberto(v, ESPERA_CONEXAO))) throw new Error("Não deu para conectar direto com o dono da sala (a rede de um dos dois bloqueia). A sonda de conexão mostra o porquê.")
    pendente.current = null
    ligar(new SalaConvidado(agendaReal, canalRtc(pc, e, v), euNaSala(nome), { pista: info.pista, voltas: info.voltas, fisica: FISICA }), info.pista, { sinal: null, codigo: null, convites: null })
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
    ligar(new SalaConvidado(agendaReal, canalRtc(pc, e, v), euNaSala(nome), { pista: c.pista, voltas: c.voltas, fisica: FISICA }), c.pista, { sinal: null, codigo: null, convites: null })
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

  const largar = (b: HTMLButtonElement) => {
    b.blur() // o espaço e o Enter voltam a ser do carro
    const l = ligadoRef.current
    if (!l || !(l.sessao instanceof SalaHost)) return
    l.sinal?.fechar() // na largada a API sai de cena
    l.convites?.fechar()
    l.sessao.largar()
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

  const copiar = async (t: string) => { try { await navigator.clipboard.writeText(t); setCopiado(t) } catch { setCopiado(null) } }
  const BotaoCopiar = ({ texto, rotulo }: { texto: string; rotulo: string }) => (
    <button type="button" onClick={(e) => { e.currentTarget.blur(); void copiar(texto) }} className={`${botao} bg-surface-2`}><Copy className="size-4" />{copiado === texto ? "Copiado" : rotulo}</button>
  )

  if (ligado) {
    const s = ligado.sessao
    const antes = !s.largada
    const convite = ligado.convites?.convite ?? null
    return (
      <>
        <TelaJogo online={ligado.corrida} aoVoltar={() => nav("/autodash/v4/amigos")} />
        {(antes || s.aviso) && (
          <div className="fixed right-3 top-3 z-50 max-h-[calc(100dvh-1.5rem)] w-80 space-y-2 overflow-y-auto rounded-2xl border border-border-strong bg-surface/95 p-3 text-sm text-foreground shadow-xl">
            <h2 className="flex items-center gap-2 font-display font-bold"><Users className="size-4" /> Sala ao vivo</h2>
            {ligado.codigo && antes && (
              <div className="space-y-1">
                <p>Chave da sala: <b className="font-mono text-lg tracking-widest">{ligado.codigo}</b></p>
                <p className="text-[12px] text-muted-foreground">O amigo abre o AutoDash, “Entrar com chave” e digita. Ou mande o link:</p>
                <div className="flex gap-1">
                  <input readOnly value={`${location.origin}/autodash/v4/sala?c=${ligado.codigo}`} className={`${campo} min-w-0 flex-1 font-mono text-[11px]`} onFocus={(e) => e.currentTarget.select()} />
                  <BotaoCopiar texto={`${location.origin}/autodash/v4/sala?c=${ligado.codigo}`} rotulo="" />
                </div>
              </div>
            )}
            {ligado.convites && antes && (
              <div className="space-y-1.5">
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
                      <button type="button" disabled={!colada.trim()} onClick={(e) => void colarResposta(e.currentTarget)} className={`${botao} bg-surface-2`}>Ligar</button>
                    </div>
                    {erroColar && <p className="text-[12px] text-red-400">{erroColar}</p>}
                  </>
                ) : <p className="text-[12px] text-muted-foreground">{s.jogadores.length >= MAX_JOGADORES ? "Sala cheia." : "Preparando o próximo convite…"}</p>}
              </div>
            )}
            <ul className="space-y-0.5">
              {s.jogadores.map((j) => (
                <li key={j.id} className={j.id === s.eu ? "font-bold text-yellow-400" : ""}>
                  {j.id === 0 ? "★ " : "· "}{j.nome}{j.id === s.eu ? " (você)" : ""}
                  {s.host && j.id !== 0 && s.ping(j.id) !== null ? <span className="text-muted-foreground"> · {Math.round(s.ping(j.id)!)} ms</span> : null}
                </li>
              ))}
            </ul>
            {s.aviso && <p className="text-amber-400">{s.aviso}</p>}
            {ligado.sinal?.erro && antes && <p className="text-amber-400">API: {ligado.sinal.erro}</p>}
            {antes && !s.aviso && (s.host
              ? <button type="button" disabled={s.jogadores.length < 2} onClick={(e) => largar(e.currentTarget)} className={`${botao} w-full justify-center bg-red-600 text-white hover:bg-red-500`}>
                  <Flag className="size-4" /> {s.jogadores.length < 2 ? "Esperando alguém entrar" : `Largar (${s.jogadores.length}/${MAX_JOGADORES})`}
                </button>
              : <p className="text-muted-foreground">Esperando o dono da sala largar.</p>)}
            <p className="text-[11px] text-muted-foreground">{s.voltas} {s.voltas === 1 ? "volta" : "voltas"} · sem batida entre jogadores · Esc → sair</p>
          </div>
        )}
      </>
    )
  }

  return (
    <div className="min-h-dvh bg-background px-4 py-6 text-foreground">
      <div className="mx-auto max-w-md space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="flex items-center gap-2 font-display text-2xl font-bold">{entrando ? <><KeyRound className="size-6" /> Entrar com chave</> : <><Users className="size-6" /> Criar sala</>}</h1>
          <Link to="/autodash/v4" className={`${botao} text-muted-foreground hover:bg-surface-2`}><ArrowLeft className="size-4" /> Lobby</Link>
        </div>
        <section className="space-y-3 rounded-2xl border border-border-strong bg-surface p-4">
          <p className="text-sm text-muted-foreground">Corrida ao vivo de 2 a 4, cada um no carro escolhido no lobby, sem batida entre vocês. A conexão é direta entre os navegadores.</p>
          <label className="flex items-center gap-2 text-sm">Seu apelido
            <input value={nome} maxLength={12} onChange={(e) => setNome(e.target.value)} className={`${campo} w-40`} placeholder="PILOTO" />
          </label>
          {entrando ? (
            <>
              <label className="block space-y-1 text-sm">
                <span>Chave da sala: o código de 4 letras ou o convite (AD4C.…) que o dono mandou</span>
                <textarea value={chave} onChange={(e) => setChave(e.target.value)} rows={chave.length > 20 ? 3 : 1} className={`${campo} w-full font-mono text-[12px]`} placeholder="ABCD" />
              </label>
              <button type="button" disabled={!chave.trim() || estado !== null} onClick={() => void entrar()} className={`${botao} bg-red-600 text-white hover:bg-red-500`}><KeyRound className="size-4" /> Entrar</button>
              {minhaResposta && (
                <div className="space-y-1 rounded-xl bg-surface-2 p-2">
                  <p className="text-sm"><b>Mande esta resposta ao dono da sala</b> ({minhaResposta.length} caracteres). Quando ele colar, a pista abre sozinha.</p>
                  <textarea readOnly value={minhaResposta} rows={3} className={`${campo} w-full break-all font-mono text-[10px]`} onFocus={(e) => e.currentTarget.select()} />
                  <BotaoCopiar texto={minhaResposta} rotulo="Copiar resposta" />
                </div>
              )}
              <p className="text-[12px] text-muted-foreground">Quer criar a sua? <Link to="/autodash/v4/sala" className="underline">Criar sala</Link></p>
            </>
          ) : (
            <>
              <label className="flex items-center gap-2 text-sm">Pista
                <select value={pista} onChange={(e) => setPista(e.target.value)} className={campo}>
                  {PISTAS.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
                </select>
              </label>
              <label className="flex items-center gap-2 text-sm">Voltas
                <select value={voltas} onChange={(e) => setVoltas(Number(e.target.value))} className={campo}>
                  {[1, 2, 3, 5].map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </label>
              <button type="button" disabled={estado !== null} onClick={() => void criar()} className={`${botao} bg-red-600 text-white hover:bg-red-500`}><Flag className="size-4" /> Criar sala</button>
              <p className="text-[12px] text-muted-foreground">Recebeu uma chave? <Link to="/autodash/v4/sala?entrar" className="underline">Entrar com chave</Link></p>
            </>
          )}
          {estado && <p className="text-sm text-muted-foreground">{estado}</p>}
          {erro && <p className="text-sm text-red-400">{erro}</p>}
        </section>
      </div>
    </div>
  )
}
