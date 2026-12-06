import { useEffect, useRef, useState } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { ArrowLeft, Copy, Flag, Users } from "lucide-react"
import { gravarNome, lerNome } from "@/game/autodash/v4/online/fantasma-amigo"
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
/** Até o canal abrir depois da resposta (s): passou, a rede não deixou conectar direto. */
const ESPERA_CONEXAO = 15_000

/** O meu carro como vai no "ola" (o mesmo que o jogo vai usar: a escolha salva no lobby e na garagem). */
function euNaSala(nome: string) {
  const carro = lerCarro(), def = defDe(carro, lerAcerto()), visual = lerVisual(carro.id)
  return { nome: nome.trim().slice(0, 12) || "PILOTO", idFisica: def.id, carro: carro.id, pintura: visual.pintura, visual }
}

interface Ligado { sessao: Sessao; corrida: CorridaOnline; sinal: SinalHost | null; link: string | null }

/**
 * Sala ao vivo da V4 (E2; ADR 0017): 2 a 4 jogadores, cada um no seu carro, sem batida entre
 * eles. Sem `?c=`, cria a sala (host); com `?c=CODIGO`, entra nela. A pista monta já ao entrar,
 * com o carro preso no grid, e o painel da sala fica por cima até o dono largar.
 */
export default function AutoDashV4SalaPage() {
  const nav = useNavigate()
  const [busca] = useSearchParams()
  const codigo = busca.get("c")?.trim().toUpperCase() || null
  const [nome, setNome] = useState(lerNome)
  const [pista, setPista] = useState(() => lerPista().id)
  const [voltas, setVoltas] = useState(2)
  const [info, setInfo] = useState<{ pista: string; voltas: number; fisica: number } | null>(null)
  const [estado, setEstado] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [ligado, setLigado] = useState<Ligado | null>(null)
  const [, setVersao] = useState(0)
  const [copiado, setCopiado] = useState(false)
  const ligadoRef = useRef<Ligado | null>(null)

  // convidado: o que é a sala antes de entrar
  useEffect(() => {
    if (!codigo) return
    let vivo = true
    lerSala(codigo).then((i) => { if (vivo) setInfo(i) }).catch((e: Error) => { if (vivo) setErro(e.message) })
    return () => { vivo = false }
  }, [codigo])

  // sair da página fecha a sala (host) ou a conexão (convidado)
  useEffect(() => () => { ligadoRef.current?.sinal?.fechar(); ligadoRef.current?.sessao.fechar() }, [])

  const ligar = (sessao: Sessao, pistaId: string, sinal: SinalHost | null, link: string | null) => {
    const def = PISTAS.find((p) => p.id === pistaId)!
    const l = { sessao, corrida: new CorridaOnline(sessao, montarPista(def)), sinal, link }
    sessao.aoMudar = () => setVersao((v) => v + 1)
    ligadoRef.current = l
    setLigado(l)
  }

  const criar = async () => {
    gravarNome(nome)
    setErro(null); setEstado("Criando a sala…")
    const sinal = new SinalHost(agendaReal)
    const sessao = new SalaHost(agendaReal, euNaSala(nome), { pista, voltas, fisica: FISICA })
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
      const i = await sinal.criar({ fisica: FISICA, pista, voltas })
      setEstado(null)
      ligar(sessao, pista, sinal, `${location.origin}/autodash/v4/sala?c=${i.code}`)
    } catch (e) {
      sinal.fechar(); sessao.fechar()
      setEstado(null); setErro(e instanceof Error ? e.message : String(e))
    }
  }

  const entrar = async () => {
    if (!codigo || !info) return
    gravarNome(nome)
    setErro(null)
    if (info.fisica !== FISICA) { setErro("A sala está em outra versão do jogo: os dois precisam recarregar a página."); return }
    if (!PISTAS.some((p) => p.id === info.pista)) { setErro("A sala está numa pista que esta versão não tem: recarregue a página."); return }
    const pc = new RTCPeerConnection(CONFIG_RTC)
    try {
      setEstado("Preparando a conexão…")
      const { estado: e, evento: v } = criarCanais(pc)
      const of = await oferta(pc)
      setEstado("Esperando o dono da sala responder…")
      const resp = await pedirEntrada(agendaReal, codigo, novoId(), nome || "PILOTO", of)
      setEstado("Conectando direto…")
      await aceitarResposta(pc, resp)
      if (!(await aberto(v, ESPERA_CONEXAO))) throw new Error("Não deu para conectar direto com o dono da sala (a rede de um dos dois bloqueia). A sonda de conexão mostra o porquê.")
      setEstado(null)
      ligar(new SalaConvidado(agendaReal, canalRtc(pc, e, v), euNaSala(nome), { pista: info.pista, voltas: info.voltas, fisica: FISICA }), info.pista, null, null)
    } catch (err) {
      pc.close()
      setEstado(null); setErro(err instanceof Error ? err.message : String(err))
    }
  }

  const largar = (b: HTMLButtonElement) => {
    b.blur() // o espaço e o Enter voltam a ser do carro
    const l = ligadoRef.current
    if (!l || !(l.sessao instanceof SalaHost)) return
    l.sinal?.fechar() // na largada a API sai de cena
    l.sessao.largar()
  }

  const copiar = async (t: string) => { try { await navigator.clipboard.writeText(t); setCopiado(true) } catch { setCopiado(false) } }

  if (ligado) {
    const s = ligado.sessao
    const antes = !s.largada
    return (
      <>
        <TelaJogo online={ligado.corrida} aoVoltar={() => nav("/autodash/v4/amigos")} />
        {(antes || s.aviso) && (
          <div className="fixed right-3 top-3 z-50 w-72 space-y-2 rounded-2xl border border-border-strong bg-surface/95 p-3 text-sm text-foreground shadow-xl">
            <h2 className="flex items-center gap-2 font-display font-bold"><Users className="size-4" /> Sala ao vivo</h2>
            {ligado.link && antes && (
              <div className="space-y-1">
                <p>Código <b className="font-mono text-base">{ligado.link.split("c=")[1]}</b> · mande o link:</p>
                <div className="flex gap-1">
                  <input readOnly value={ligado.link} className={`${campo} min-w-0 flex-1 font-mono text-[11px]`} onFocus={(e) => e.currentTarget.select()} />
                  <button type="button" onClick={(e) => { e.currentTarget.blur(); void copiar(ligado.link!) }} className={`${botao} bg-surface-2`}><Copy className="size-4" />{copiado ? "Ok" : ""}</button>
                </div>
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
          <h1 className="flex items-center gap-2 font-display text-2xl font-bold"><Users className="size-6" /> Sala ao vivo</h1>
          <Link to="/autodash/v4/amigos" className={`${botao} text-muted-foreground hover:bg-surface-2`}><ArrowLeft className="size-4" /> Amigos</Link>
        </div>
        <section className="space-y-3 rounded-2xl border border-border-strong bg-surface p-4">
          <p className="text-sm text-muted-foreground">De 2 a 4 jogadores, cada um no carro escolhido no lobby, sem batida entre vocês. A conexão é direta entre os navegadores; o servidor só apresenta um ao outro.</p>
          <label className="flex items-center gap-2 text-sm">Seu apelido
            <input value={nome} maxLength={12} onChange={(e) => setNome(e.target.value)} className={`${campo} w-40`} placeholder="PILOTO" />
          </label>
          {codigo ? (
            <>
              <p className="text-sm">Sala <b className="font-mono">{codigo}</b>{info && <> · {PISTAS.find((p) => p.id === info.pista)?.nome ?? info.pista} · {info.voltas} {info.voltas === 1 ? "volta" : "voltas"}</>}</p>
              <button type="button" disabled={!info || estado !== null} onClick={() => void entrar()} className={`${botao} bg-red-600 text-white hover:bg-red-500`}>Entrar</button>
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
              <button type="button" disabled={estado !== null} onClick={() => void criar()} className={`${botao} bg-red-600 text-white hover:bg-red-500`}>Criar sala</button>
            </>
          )}
          {estado && <p className="text-sm text-muted-foreground">{estado}</p>}
          {erro && <p className="text-sm text-red-400">{erro}</p>}
        </section>
      </div>
    </div>
  )
}
