import { useEffect, useRef, useState } from "react"
import { PortaoDev } from "./autodash-v4/BloqueioDev"
import { Link } from "react-router-dom"
import { ArrowLeft, Copy, Radio } from "lucide-react"
import { CONFIG_RTC, aberto, aceitarResposta, criarCanais, desempacotar, empacotar, oferta, parEscolhido, receberCanais, responder } from "@/game/autodash/v4/online/rtc"
import { type ResultadoSonda, SONDA, ecoar, medir, semEnderecos, textoSemIp } from "@/game/autodash/v4/online/sonda"

const botao = "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-red-500 disabled:opacity-50"
const caixa = "w-full rounded-lg border border-border-strong bg-background px-2 py-1.5 font-mono text-[11px] outline-none focus-visible:ring-2 focus-visible:ring-red-500"

type Papel = "convida" | "recebe"

/**
 * Sonda de conexão da V4 (E1, sem servidor): um cria o convite, manda o código ao amigo (por
 * WhatsApp, por exemplo), o amigo cola e devolve a resposta, o primeiro cola a resposta. Mostra
 * se conectou direto, o tipo do par, o ping e a perda. O código tem o IP de quem o gerou: só
 * trocar com conhecidos. O resultado para copiar não tem IP.
 */
export default function AutoDashV4SondaPage() {
  return <PortaoDev precisa="ligado"><Pagina /></PortaoDev>
}

function Pagina() {
  const [papel, setPapel] = useState<Papel | null>(null)
  const [meuCodigo, setMeuCodigo] = useState<string | null>(null)
  const [colado, setColado] = useState("")
  const [fase, setFase] = useState<string>("")
  const [res, setRes] = useState<ResultadoSonda | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [copiado, setCopiado] = useState<string | null>(null)
  const pc = useRef<RTCPeerConnection | null>(null)
  const canais = useRef<{ estado: RTCDataChannel; evento: RTCDataChannel } | null>(null)
  const parar = useRef<(() => void) | null>(null)

  useEffect(() => () => { parar.current?.(); pc.current?.close() }, [])

  const novoPc = () => { pc.current?.close(); pc.current = new RTCPeerConnection(CONFIG_RTC); return pc.current }

  const convidar = async () => {
    setPapel("convida"); setErro(null); setRes(null); setFase("juntando candidatos (até 3 s)…")
    const p = novoPc()
    canais.current = criarCanais(p)
    setMeuCodigo(await empacotar(await oferta(p)))
    setFase("mande o código ao amigo e cole a resposta dele")
  }

  const conectarComoQuemConvida = async () => {
    const p = pc.current, c = canais.current
    if (!p || !c) return
    setErro(null)
    try { await aceitarResposta(p, await desempacotar(colado)) } catch (e) { setErro(`Resposta inválida: ${e instanceof Error ? e.message : e}`); return }
    const t0 = performance.now()
    setFase("conectando (até 15 s)…")
    if (!(await aberto(c.estado, SONDA.limiteConexaoMs))) {
      const r: ResultadoSonda = { conectou: false, segundosAteConectar: null, par: null, enviados: 0, recebidos: 0, pingMediana: null, pingP95: null, perda: null }
      setRes(r); setFase("não conectou direto em 15 s"); return
    }
    const s = (performance.now() - t0) / 1000
    setFase(`conectou; medindo por ${SONDA.segundos} s…`)
    parar.current = medir(p, c.estado, (r) => { setRes(r); if (r.enviados >= SONDA.hz * SONDA.segundos) setFase("pronto") }, s)
  }

  const responderComoQuemRecebe = async () => {
    setPapel("recebe"); setErro(null); setRes(null)
    const p = novoPc()
    const vindo = receberCanais(p)
    let resposta: string
    try { resposta = await responder(p, await desempacotar(colado)) } catch (e) { setErro(`Convite inválido: ${e instanceof Error ? e.message : e}`); return }
    setMeuCodigo(await empacotar(resposta))
    setFase("mande este código de volta; a medida aparece do outro lado")
    const c = await Promise.race([vindo, new Promise<null>((ok) => setTimeout(() => ok(null), 60_000))])
    if (!c || !(await aberto(c.estado, SONDA.limiteConexaoMs))) { setFase("não conectou"); return }
    ecoar(c.estado)
    // deste lado o tempo inclui a ida e volta do código à mão: não diz nada da rede
    const atualizar = async () => setRes({ conectou: true, segundosAteConectar: null, par: await parEscolhido(p), enviados: 0, recebidos: 0, pingMediana: null, pingP95: null, perda: null })
    void atualizar()
    setFase("conectado: devolvendo os pings do amigo")
  }

  const copiar = async (t: string) => { try { await navigator.clipboard.writeText(t); setCopiado(t) } catch { /* sem permissão */ } }
  const resultadoTexto = res ? semEnderecos(textoSemIp(res, papel === "convida" ? "quem convidou" : "quem recebeu")) : null

  return (
    <div className="sempre-escuro min-h-dvh bg-background px-4 py-6 text-foreground">
      <div className="mx-auto max-w-2xl space-y-5">
        <div className="flex items-center justify-between">
          <h1 className="flex items-center gap-2 font-display text-2xl font-bold"><Radio className="size-6" /> Sonda de conexão</h1>
          <Link to="/autodash/v4/amigos" className={`${botao} text-muted-foreground hover:bg-surface-2`}><ArrowLeft className="size-4" /> Amigos</Link>
        </div>
        <p className="text-sm text-muted-foreground">
          Testa se o seu computador e o do amigo conectam direto, sem servidor no meio. O código tem o seu IP: troque só com conhecidos.
        </p>

        {!papel && (
          <div className="space-y-3 rounded-2xl border border-border-strong bg-surface p-4">
            <button type="button" onClick={() => void convidar()} className={`${botao} bg-red-600 text-white hover:bg-red-500`}>Criar convite</button>
            <div className="space-y-2 text-sm">
              <p>Ou cole o convite que recebeu:</p>
              <textarea value={colado} onChange={(e) => setColado(e.target.value)} rows={3} className={caixa} aria-label="Convite recebido" />
              <button type="button" disabled={!colado.trim()} onClick={() => void responderComoQuemRecebe()} className={`${botao} bg-surface-2 hover:bg-background`}>Responder</button>
            </div>
          </div>
        )}

        {papel && (
          <div className="space-y-3 rounded-2xl border border-border-strong bg-surface p-4 text-sm">
            <p className="font-medium">{fase}</p>
            {meuCodigo && (
              <div className="space-y-1">
                <p>{papel === "convida" ? "Seu convite" : "Sua resposta"} ({meuCodigo.length} caracteres):</p>
                <textarea readOnly value={meuCodigo} rows={3} className={caixa} aria-label="Meu código" onFocus={(e) => e.currentTarget.select()} />
                <button type="button" onClick={() => void copiar(meuCodigo)} className={`${botao} bg-surface-2 hover:bg-background`}><Copy className="size-4" /> {copiado === meuCodigo ? "Copiado" : "Copiar"}</button>
              </div>
            )}
            {papel === "convida" && meuCodigo && !res && (
              <div className="space-y-1">
                <p>Resposta do amigo:</p>
                <textarea value={colado} onChange={(e) => setColado(e.target.value)} rows={3} className={caixa} aria-label="Resposta do amigo" />
                <button type="button" disabled={!colado.trim()} onClick={() => void conectarComoQuemConvida()} className={`${botao} bg-red-600 text-white hover:bg-red-500`}>Conectar</button>
              </div>
            )}
          </div>
        )}

        {erro && <p className="text-sm text-red-400">{erro}</p>}

        {res && (
          <div className="space-y-2 rounded-2xl border border-border-strong bg-surface p-4">
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
              <dt className="text-muted-foreground">Conectou</dt><dd className={res.conectou ? "text-green-400" : "text-red-400"}>{!res.conectou ? "não (15 s)" : res.segundosAteConectar === null ? "sim" : `sim, em ${res.segundosAteConectar.toFixed(1).replace(".", ",")} s`}</dd>
              <dt className="text-muted-foreground">Par de candidatos</dt><dd>{res.par ? `${res.par.local} → ${res.par.remoto} (${res.par.protocolo})` : "—"}</dd>
              <dt className="text-muted-foreground">Ping (ida e volta)</dt><dd>{res.pingMediana === null ? "medido do outro lado" : `mediana ${Math.round(res.pingMediana)} ms · p95 ${Math.round(res.pingP95 ?? 0)} ms`}</dd>
              <dt className="text-muted-foreground">Perda</dt><dd>{res.perda === null ? "—" : `${(res.perda * 100).toFixed(1).replace(".", ",")}% (${res.recebidos}/${res.enviados})`}</dd>
            </dl>
            {!res.conectou && <p className="text-sm">Sem conexão direta. Tente o outro criar o convite; se ainda falhar, a rede de um dos dois precisa de repetidor (TURN), que o jogo ainda não tem.</p>}
            {resultadoTexto && <button type="button" onClick={() => void copiar(resultadoTexto)} className={`${botao} bg-surface-2 hover:bg-background`}><Copy className="size-4" /> {copiado === resultadoTexto ? "Copiado" : "Copiar resultado (sem IP)"}</button>}
          </div>
        )}
      </div>
    </div>
  )
}
