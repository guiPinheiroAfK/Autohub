import { useEffect, useRef, useState } from "react"
import type { EstadoPausa, JogoV4 } from "@/game/autodash/v4/jogo"
import type { Desafio } from "@/game/autodash/v4/online/fantasma-amigo"
import type { CorridaOnline } from "@/game/autodash/v4/online/corrida"
import { Pausa } from "./Pausa"
import { Toque } from "./Toque"
import { useToque } from "./useToque"

/**
 * A corrida: o jogo (e o Three.js) só é baixado aqui, quando alguém aperta CORRER; o
 * lobby não carrega nada disso. Voltar ao lobby desmonta esta tela e destrói o jogo.
 */
export function TelaJogo({ aoVoltar, desafio, online, tutorial, arrancada, evento }: { aoVoltar: () => void; desafio?: Desafio | null; online?: CorridaOnline; tutorial?: boolean; arrancada?: boolean; evento?: boolean }) {
  const caixaRef = useRef<HTMLDivElement>(null)
  const glRef = useRef<HTMLCanvasElement>(null)
  const hudRef = useRef<HTMLCanvasElement>(null)
  const jogoRef = useRef<JogoV4 | null>(null)
  /** O desafio só vale na criação do jogo (trocar exige voltar ao lobby). */
  const desafioInicial = useRef(desafio)
  /** A corrida ao vivo também (a sala é criada antes, na página da sala). */
  const onlineInicial = useRef(online)
  const tutorialInicial = useRef(tutorial)
  const arrancadaInicial = useRef(arrancada)
  const eventoInicial = useRef(evento)
  const [pausa, setPausa] = useState<EstadoPausa | null>(null)
  const [pronto, setPronto] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const toque = useToque()
  const [empe, setEmpe] = useState(() => typeof matchMedia === "function" && matchMedia("(orientation: portrait)").matches)

  // celular em pé: a pista 16:9 vira uma faixa. Avisa para girar e, no toque, tenta tela
  // cheia na horizontal (o CORRER acabou de ser tocado, então o navegador ainda aceita o gesto)
  useEffect(() => {
    const m = matchMedia("(orientation: portrait)")
    const mudou = () => setEmpe(m.matches)
    m.addEventListener("change", mudou)
    return () => m.removeEventListener("change", mudou)
  }, [])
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
          arrancada: arrancadaInicial.current,
          evento: eventoInicial.current,
          toque: typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches,
        })
        jogoRef.current = jogo
        if (import.meta.env.DEV) (globalThis as { __v4?: JogoV4 }).__v4 = jogo
        requestAnimationFrame(() => {
          if (!vivo) return
          setPronto(true)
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
  }, [])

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
        <canvas ref={glRef} className="absolute inset-0 h-full w-full" />
        {/* na pausa o HUD some: os painéis dele (placar, resultado, avisos) ficavam embolados atrás do menu (dono, 08/12) */}
        <canvas ref={hudRef} className={`pointer-events-none absolute inset-0 h-full w-full ${pausa ? "invisible" : ""}`} />
        {!pronto && (
          <div className="absolute inset-0 flex items-center justify-center font-display text-white/70">
            {erro ? <span>Não deu para abrir o jogo: {erro}</span> : "Montando a pista…"}
          </div>
        )}
        {toque && pronto && !pausa && (
          <Toque tocar={(t, a) => jogoRef.current?.tocar(t, a)} acao={(a) => jogoRef.current?.acaoToque(a)} />
        )}
      </div>
      {toque && empe && !pausa && (
        <div className="pointer-events-none absolute inset-x-0 top-6 text-center font-display text-white/80">Gire o celular para jogar deitado ↻</div>
      )}
      {pausa && (
        <Pausa
          estado={pausa}
          aoContinuar={() => jogoRef.current?.pausar(false)}
          aoRecomecar={() => jogoRef.current?.recomecarDoGrid()}
          aoVoltar={aoVoltar}
          alternar={alternar}
        />
      )}
    </div>
  )
}
