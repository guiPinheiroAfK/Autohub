import { useCallback, useEffect, useRef, useState } from "react"
import type { EstadoPausa, EstadoToque, JogoV4 } from "@/game/autodash/v4/jogo"
import { larguraDoToque, lerOpcoes } from "@/game/autodash/v4/opcoes"
import { lerDrift, lerNivelRivais, lerPista, lerTransito } from "@/game/autodash/v4/salvos"
import { PISTAS } from "@/game/autodash/v4/pista"
import type { Desafio } from "@/game/autodash/v4/online/fantasma-amigo"
import type { CorridaOnline } from "@/game/autodash/v4/online/corrida"
import type { DesafioDoDia } from "@/game/autodash/v4/desafio-do-dia"
import type { Prova } from "@/game/autodash/v4/prova"
import type { Parte } from "@/game/autodash/v4/aula-abertura"
import { FILTROS, type Filtro, type SalaDeReplay } from "@/game/autodash/v4/sala-de-replay"
import { Avisos } from "./Avisos"
import { Dicas, type ModoDica } from "./Dicas"
import { Espectador } from "./Espectador"
import { Pausa } from "./Pausa"
import { Replay } from "./Replay"
import { Toque } from "./Toque"
import { useFeitos } from "./useFeitos"
import { usePadMenu } from "./usePadMenu"
import { useToque } from "./useToque"

/**
 * A corrida: o jogo (e o Three.js) só é baixado aqui, quando alguém aperta CORRER; o
 * lobby não carrega nada disso. Voltar ao lobby desmonta esta tela e destrói o jogo.
 */
interface Props {
  aoVoltar: () => void
  desafio?: Desafio | null
  online?: CorridaOnline
  tutorial?: boolean
  escola?: boolean
  arrancada?: boolean
  evento?: boolean
  /** Prova marcada (campeonato, carreira ou desafio do dia) e, no último caso, a meta. */
  prova?: Prova
  desafioDoDia?: DesafioDoDia
  /** Enter depois da etapa do campeonato. */
  aoSeguir?: () => void
  /** Abre já na vitrine do F8, nesta cena (o tour das novidades). */
  cena?: string
  /** A aula da abertura (aula-abertura.ts), a partir desta parte; no fim, `aoSeguir` leva ao lobby. */
  aula?: Parte
}

export function TelaJogo({ aoVoltar, desafio, online, tutorial, escola, arrancada, evento, prova, desafioDoDia, aoSeguir, cena, aula }: Props) {
  const caixaRef = useRef<HTMLDivElement>(null)
  const glRef = useRef<HTMLCanvasElement>(null)
  const hudRef = useRef<HTMLCanvasElement>(null)
  const jogoRef = useRef<JogoV4 | null>(null)
  /** O desafio só vale na criação do jogo (trocar exige voltar ao lobby). */
  const desafioInicial = useRef(desafio)
  /** A corrida ao vivo também (a sala é criada antes, na página da sala). */
  const onlineInicial = useRef(online)
  const tutorialInicial = useRef(tutorial)
  const escolaInicial = useRef(escola)
  const arrancadaInicial = useRef(arrancada)
  const eventoInicial = useRef(evento)
  const provaInicial = useRef(prova)
  const cenaInicial = useRef(cena)
  const aulaInicial = useRef(aula)
  /** O botão Pular da aula: a parte de agora (some no fim da corrida). */
  const [pularAula, setPularAula] = useState<string | null>(null)
  const seguir = useRef(aoSeguir)
  useEffect(() => { seguir.current = aoSeguir }, [aoSeguir])
  const { avisos, tirar, aoFeito, aoEtapa } = useFeitos(desafioDoDia, prova)
  const [pausa, setPausa] = useState<EstadoPausa | null>(null)
  const [replay, setReplay] = useState<SalaDeReplay | null>(null)
  const [filtro, setFiltro] = useState<Filtro>("nenhum")
  const [pronto, setPronto] = useState(false)
  const [jogo, setJogo] = useState<JogoV4 | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const toque = useToque()
  const [estadoToque, setEstadoToque] = useState<EstadoToque | null>(null)
  const [opcoes, setOpcoes] = useState(lerOpcoes)
  const [modoDica] = useState<ModoDica>(() => online ? "sala" : prova ? prova.modo : tutorial ? "tutorial" : escola ? "escola" : arrancada ? "arrancada" : desafio ? "relogio"
    : lerTransito() ? "transito" : lerDrift() ? "drift" : lerNivelRivais() ? "corrida" : "relogio")
  usePadMenu(!!pausa) // o replay abre por cima da pausa: B (Esc) sai dele
  // o nome da pista no aviso de carregar (só quando dá para saber antes do jogo montar)
  const [nomeDaPista] = useState(() => {
    if (aula) return "o Circuito de Shibuya"
    if (prova) return PISTAS.find((p) => p.id === prova.pista)?.nome ?? null
    const livre = !desafio && !online && !tutorial && !escola && !arrancada && !evento && !lerTransito() && !lerDrift()
    return livre ? lerPista().nome : null
  })
  // montar demora (o Planalto, ~6 s num PC lento): depois de 2,5 s o aviso diz que está tudo bem
  const [demorando, setDemorando] = useState(false)
  useEffect(() => {
    if (pronto) return
    const id = setTimeout(() => setDemorando(true), 2500)
    return () => clearTimeout(id)
  }, [pronto])
  const [empe, setEmpe] = useState(() => typeof matchMedia === "function" && matchMedia("(orientation: portrait)").matches)

  // celular em pé: a pista 16:9 vira uma faixa. Avisa para girar e, no toque, tenta tela
  // cheia na horizontal (o CORRER acabou de ser tocado, então o navegador ainda aceita o gesto)
  useEffect(() => {
    const m = matchMedia("(orientation: portrait)")
    const mudou = () => setEmpe(m.matches)
    m.addEventListener("change", mudou)
    return () => m.removeEventListener("change", mudou)
  }, [])
  // em pé, o jogo pausa (o semáforo não corre com a pista numa faixa embaixo dos botões)
  useEffect(() => { if (toque && empe && pronto) jogoRef.current?.pausarEmPe() }, [toque, empe, pronto])
  useEffect(() => {
    if (!toque) return
    const tela = document.documentElement
    const orient = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }
    tela.requestFullscreen?.({ navigationUI: "hide" })
      .then(() => orient.lock?.("landscape"))
      .catch(() => { /* iPhone e navegadores sem tela cheia: segue com o aviso de girar */ })
    return () => { if (document.fullscreenElement) void document.exitFullscreen().catch(() => {}) }
  }, [toque])

  useEffect(() => {
    let vivo = true
    const t0 = performance.now()
    // montar a pista trava a página (o Planalto leva ~6 s num PC lento): espera o aviso
    // "Montando a pista…" ser pintado antes (um quadro e mais um ciclo), senão a tela fica
    // parada no lobby sem dizer nada
    const pintado = () => new Promise<void>((ok) => requestAnimationFrame(() => setTimeout(ok, 0)))
    Promise.all([import("@/game/autodash/v4"), pintado()])
      .then(([{ JogoV4 }]) => {
        if (!vivo || !caixaRef.current || !glRef.current || !hudRef.current) return
        const jogo = new JogoV4(glRef.current, hudRef.current, caixaRef.current, {
          aoPausar: (p) => setPausa(p ? jogo.estadoPausa : null),
          desafio: desafioInicial.current ?? undefined,
          online: onlineInicial.current,
          tutorial: tutorialInicial.current,
          escola: escolaInicial.current,
          aula: aulaInicial.current,
          arrancada: arrancadaInicial.current,
          evento: eventoInicial.current,
          prova: provaInicial.current,
          aoFeito, aoEtapa,
          aoSeguir: () => seguir.current?.(),
          aoReplay: () => setReplay(jogo.abrirReplay()),
        })
        jogoRef.current = jogo
        if (import.meta.env.DEV) (globalThis as { __v4?: JogoV4 }).__v4 = jogo
        requestAnimationFrame(() => {
          if (!vivo) return
          setPronto(true); setJogo(jogo)
          if (cenaInicial.current) jogo.abrirVitrineEm(cenaInicial.current)
          console.info(`[V4] do CORRER ao primeiro quadro: ${Math.round(performance.now() - t0)} ms`)
        })
      })
      .catch((e: unknown) => { if (vivo) setErro(e instanceof Error ? e.message : String(e)) })
    return () => {
      vivo = false
      jogoRef.current?.destruir()
      jogoRef.current = null
      if (import.meta.env.DEV) delete (globalThis as { __v4?: JogoV4 }).__v4
    }
  }, [aoFeito, aoEtapa])

  const avisoAgora = avisos[0]?.id
  useEffect(() => { if (avisoAgora !== undefined) jogoRef.current?.somDeConquista() }, [avisoAgora])

  // os botões de toque: o que aparece muda com o câmbio, o box e o fim da prova
  useEffect(() => {
    const j = jogoRef.current
    if (!pronto || !j) return
    if (!toque) { j.usarToque(0); return }
    const ver = () => {
      const e = j.estadoToque
      j.usarToque(larguraDoToque(opcoes, e.manual))
      setEstadoToque((a) => (a && JSON.stringify(a) === JSON.stringify(e) ? a : e))
    }
    ver()
    const id = setInterval(ver, 200)
    return () => clearInterval(id)
  }, [toque, pronto, opcoes])

  // a aula: o botão Pular diz o que faz (pular a aula ou ir ao lobby) e some no fim da corrida
  useEffect(() => {
    const j = jogoRef.current
    if (!pronto || !j?.aulaJogo) return
    const ver = () => setPularAula(j.aulaJogo && !j.acabou ? j.proximoDaAula : null)
    ver()
    const id = setInterval(ver, 300)
    return () => clearInterval(id)
  }, [pronto])

  // a tela do celular não apaga enquanto se corre (o navegador solta a trava ao trocar de aba)
  useEffect(() => {
    let vivo = true, trava: WakeLockSentinel | null = null
    const pedir = () => {
      if (document.visibilityState !== "visible" || !navigator.wakeLock) return
      navigator.wakeLock.request("screen").then((t) => { if (vivo) trava = t; else void t.release() }).catch(() => { /* bateria fraca ou sem permissão */ })
    }
    pedir()
    document.addEventListener("visibilitychange", pedir)
    return () => { vivo = false; document.removeEventListener("visibilitychange", pedir); void trava?.release().catch(() => {}) }
  }, [])

  const volanteDoToque = useCallback((v: number | null) => jogoRef.current?.volanteDoToque(v), [])

  const fecharReplay = useCallback(() => { jogoRef.current?.fecharReplay(); setReplay(null); setFiltro("nenhum") }, [])

  const alternar = (o: "fantasma" | "linha" | "som") => {
    const j = jogoRef.current!
    if (o === "fantasma") j.alternarFantasma()
    else if (o === "linha") j.alternarLinha()
    else j.alternarSom()
    return j.estadoPausa
  }

  return (
    <div
      className="fixed inset-0 flex select-none items-center justify-center bg-black"
      // toque longo no celular: sem o menu de copiar/colar nem a lupa de seleção
      style={{ WebkitTouchCallout: "none", WebkitUserSelect: "none" }}
      onContextMenu={(e) => { if (!pausa) e.preventDefault() }}
    >
      <div ref={caixaRef} className="relative" style={{ aspectRatio: "16 / 9", width: "min(100vw, 177.8dvh)" }}>
        <canvas ref={glRef} className="absolute inset-0 h-full w-full" style={replay ? { filter: FILTROS.find((f) => f.id === filtro)!.css } : undefined} />
        {/* na pausa o HUD some: os painéis dele (placar, resultado, avisos) ficavam embolados atrás do menu (dono, 08/12) */}
        <canvas ref={hudRef} className={`pointer-events-none absolute inset-0 h-full w-full ${pausa ? "invisible" : ""}`} />
        {/* o aviso de carregar (estudo 20): lido pelo leitor de tela, some no primeiro quadro do jogo */}
        {!pronto && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center font-display text-white/80" role={erro ? "alert" : "status"} aria-live={erro ? "assertive" : "polite"}>
            {erro ? <span>Não deu para abrir o jogo: {erro}</span> : (
              <>
                <span aria-hidden className="size-8 rounded-full border-4 border-white/20 border-t-white/80 motion-safe:animate-spin" />
                <span className="text-lg">{nomeDaPista ? `Montando ${nomeDaPista}…` : "Montando a pista…"}</span>
                {demorando && <span className="font-sans text-[13px] text-white/60">Pista grande demora alguns segundos para montar. Já vai.</span>}
              </>
            )}
          </div>
        )}
        {toque && pronto && !pausa && estadoToque && !estadoToque.assistindo && (
          <Toque
            estado={estadoToque}
            opcoes={opcoes}
            tocar={(t, a) => jogoRef.current?.tocar(t, a)}
            sinal={(a, desce) => jogoRef.current?.sinalToque(a, desce)}
            volante={volanteDoToque}
            acao={(a) => jogoRef.current?.acaoToque(a)}
            pular={pularAula ? { texto: pularAula === "aula" ? "Pular a aula" : "Ir ao lobby", rotulo: pularAula === "aula" ? "Pular a aula: a ajuda sai e a corrida vale" : "Ir ao lobby", aoTocar: () => jogoRef.current?.pularAula() } : null}
          />
        )}
        {jogo && !pausa && <Espectador jogo={jogo} toque={toque} />}
        {!pausa && <Avisos avisos={avisos} aoSair={tirar} />}
        {pronto && !pausa && !cena && !aula && <Dicas modo={modoDica} toque={toque} />}
        {/* no toque o Pular vai para o canto de baixo à esquerda (Toque.tsx): aqui embaixo no meio ele cobria a velocidade */}
        {pronto && !pausa && pularAula && !(toque && estadoToque && !estadoToque.assistindo) && (
          <button
            type="button"
            onClick={() => jogoRef.current?.pularAula()}
            className="absolute bottom-9 left-1/2 z-30 -translate-x-1/2 rounded-full border border-white/30 bg-black/55 px-3.5 py-1.5 font-display text-[12px] font-semibold uppercase tracking-[0.15em] text-white/85 outline-none hover:text-white focus-visible:ring-2 focus-visible:ring-[#22e2ff]"
            aria-label={pularAula === "aula" ? "Pular a aula: a ajuda sai e a corrida vale (Tab)" : "Ir ao lobby (Tab)"}
          >
            {pularAula === "aula" ? "Pular a aula" : "Ir ao lobby"}{toque ? "" : " · Tab"}
          </button>
        )}
      </div>
      {toque && empe && (
        <div className="pointer-events-none absolute inset-x-0 top-0 z-50 bg-black/70 py-3 text-center font-display text-white">Gire o celular para jogar deitado ↻</div>
      )}
      {replay && <Replay sala={replay} filtro={filtro} aoFiltrar={setFiltro} aoFotografar={() => jogoRef.current!.fotografar(filtro)} aoSair={fecharReplay} />}
      {replay && <Avisos avisos={avisos} aoSair={tirar} />}
      {pausa && !replay && (
        <Pausa
          estado={pausa}
          toque={toque}
          mudar={(m) => { const n = jogoRef.current!.mudarNaPausa(m); setOpcoes(n.opcoes); return n }}
          aoContinuar={() => jogoRef.current?.pausar(false)}
          aoRecomecar={() => jogoRef.current?.recomecarDoGrid()}
          aoVoltar={aoVoltar}
          aoRebobinar={() => { jogoRef.current?.pausar(false); jogoRef.current?.rebobinar() }}
          aoReplay={() => setReplay(jogoRef.current!.abrirReplay())}
          alternar={alternar}
        />
      )}
    </div>
  )
}
