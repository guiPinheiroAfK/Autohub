import { type PointerEvent, useCallback, useEffect, useRef, useState } from "react"
import { Camera, Check, Pause, Play, RotateCw, X } from "lucide-react"
import { CAMERAS_REPLAY, type CameraReplay, LIMITES, NOME_CAMERA } from "@/game/autodash/v4/camera-replay"
import { type EstadoReplay, FILTROS, type Filtro, type SalaDeReplay, VELOCIDADES } from "@/game/autodash/v4/sala-de-replay"
import { cn } from "@/lib/utils"

const BOTAO = "flex h-9 items-center justify-center gap-1.5 rounded-lg px-3 text-[12px] font-semibold text-white/85 outline-none transition hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-red-500"
const relogio = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`

/**
 * Replay dos últimos segundos e modo foto (12/12). Arrastar a tela gira a câmera livre; a roda do
 * mouse e a pinça aproximam. Espaço toca e para, ← → andam um segundo, C troca a câmera, F abre a
 * foto, Esc sai.
 */
export function Replay({ sala, filtro, aoFiltrar, aoFotografar, aoSair }: {
  sala: SalaDeReplay
  filtro: Filtro
  aoFiltrar: (f: Filtro) => void
  aoFotografar: () => Promise<Blob | null>
  aoSair: () => void
}) {
  const [e, setE] = useState<EstadoReplay>(() => sala.estado)
  const [foto, setFoto] = useState(false)
  const [tirando, setTirando] = useState<"nada" | "tirando" | "salva" | "falhou">("nada")
  const dedos = useRef(new Map<number, { x: number; y: number }>())
  const raiz = useRef<HTMLDivElement>(null)
  const ver = useCallback(() => setE(sala.estado), [sala])

  useEffect(() => { raiz.current?.focus() }, [])
  // a fita anda no laço do jogo: a barra acompanha umas vezes por segundo
  useEffect(() => { const id = setInterval(ver, 100); return () => clearInterval(id) }, [ver])

  const tocar = useCallback((sim = !sala.tocando) => { sala.tocando = sim; ver() }, [sala, ver])
  const trocarCamera = useCallback((c: CameraReplay) => { sala.mudarCamera(c); ver() }, [sala, ver])
  const andar = useCallback((t: number) => { sala.irPara(t); ver() }, [sala, ver])
  const modoFoto = useCallback((sim: boolean) => {
    setFoto(sim); setTirando("nada")
    if (sim) { sala.tocando = false; if (sala.camera !== "livre") sala.mudarCamera("livre") }
    ver()
  }, [sala, ver])

  useEffect(() => {
    const tecla = (ev: globalThis.KeyboardEvent) => {
      const k = ev.key.toLowerCase(), emCampo = ev.target instanceof HTMLInputElement
      if (k === "escape") { if (foto) modoFoto(false); else aoSair() }
      else if (k === " " && !(ev.target instanceof HTMLButtonElement)) tocar()
      else if ((k === "arrowleft" || k === "arrowright") && !emCampo) andar(sala.estado.t + (k === "arrowright" ? 1 : -1))
      else if (k === "c") trocarCamera(CAMERAS_REPLAY[(CAMERAS_REPLAY.indexOf(sala.camera) + 1) % CAMERAS_REPLAY.length])
      else if (k === "f") modoFoto(!foto)
      else return
      ev.preventDefault()
    }
    addEventListener("keydown", tecla)
    return () => removeEventListener("keydown", tecla)
  }, [sala, foto, modoFoto, tocar, andar, trocarCamera, aoSair])

  const zoom = useCallback((vezes: number) => { sala.girar({ dist: sala.orbita.dist * vezes }); ver() }, [sala, ver])
  const mexer = (ev: PointerEvent<HTMLDivElement>) => {
    const antes = dedos.current.get(ev.pointerId)
    if (!antes) return
    const agora = { x: ev.clientX, y: ev.clientY }, outro = [...dedos.current].find(([id]) => id !== ev.pointerId)?.[1]
    dedos.current.set(ev.pointerId, agora)
    if (sala.camera !== "livre") { if (Math.hypot(agora.x - antes.x, agora.y - antes.y) < 2) return; trocarCamera("livre") }
    if (outro) {
      const d0 = Math.hypot(antes.x - outro.x, antes.y - outro.y), d1 = Math.hypot(agora.x - outro.x, agora.y - outro.y)
      if (d1 > 1) zoom(d0 / d1)
    } else sala.girar({ volta: sala.orbita.volta - (agora.x - antes.x) * 0.35, sobe: sala.orbita.sobe + (agora.y - antes.y) * 0.25 })
  }
  const soltar = (ev: PointerEvent<HTMLDivElement>) => dedos.current.delete(ev.pointerId)

  const tirar = async () => {
    if (tirando === "tirando") return
    setTirando("tirando")
    const b = await aoFotografar().catch(() => null)
    if (!b) { setTirando("falhou"); return }
    setTirando(await entregar(b) ? "salva" : "nada")
  }

  return (
    <div ref={raiz} tabIndex={-1} role="dialog" aria-modal="true" aria-label={foto ? "Modo foto" : "Replay"} className="fixed inset-0 z-20 text-white outline-none">
      <div
        className="absolute inset-0 cursor-grab touch-none active:cursor-grabbing"
        onPointerDown={(ev) => { ev.currentTarget.setPointerCapture(ev.pointerId); dedos.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY }) }}
        onPointerMove={mexer} onPointerUp={soltar} onPointerCancel={soltar}
        onWheel={(ev) => { if (sala.camera !== "livre") trocarCamera("livre"); zoom(ev.deltaY > 0 ? 1.1 : 1 / 1.1) }}
      />
      {tirando === "tirando" && <div className="pointer-events-none absolute inset-0 animate-clarao bg-white" />}

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between bg-gradient-to-b from-black/60 to-transparent px-[max(1rem,env(safe-area-inset-left))] py-3">
        <span className="flex items-center gap-2 font-display text-[15px] font-black italic tracking-wide">
          {foto ? <Camera className="size-4" /> : <span className={cn("size-2.5 rounded-full bg-red-500", e.tocando && "animate-pulse")} />}
          {foto ? "MODO FOTO" : "REPLAY"}
        </span>
        <button type="button" onClick={() => (foto ? modoFoto(false) : aoSair())} className={cn(BOTAO, "pointer-events-auto bg-black/40")}><X className="size-4" /> {foto ? "Voltar ao replay" : "Sair"}</button>
      </div>

      <div className="absolute inset-x-0 bottom-0 flex flex-col gap-2 bg-gradient-to-t from-black/85 via-black/60 to-transparent px-[max(1rem,env(safe-area-inset-left))] pb-[max(.75rem,env(safe-area-inset-bottom))] pt-8">
        {foto ? (
          <>
            <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center gap-x-5 gap-y-1">
              <Regua nome="Lente" valor={LIMITES.fov[0] + LIMITES.fov[1] - e.orbita.fov} limites={LIMITES.fov} aoMudar={(v) => { sala.girar({ fov: LIMITES.fov[0] + LIMITES.fov[1] - v }); ver() }} />
              <Regua nome="Distância" valor={e.orbita.dist} limites={LIMITES.dist} aoMudar={(v) => { sala.girar({ dist: v }); ver() }} />
              <Regua nome="Mira" valor={e.orbita.alto} limites={LIMITES.alto} aoMudar={(v) => { sala.girar({ alto: v }); ver() }} />
            </div>
            <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-center gap-1.5">
              <div role="radiogroup" aria-label="Filtro" className="flex flex-wrap gap-1">
                {FILTROS.map((f) => <Opcao key={f.id} ativo={f.id === filtro} aoEscolher={() => aoFiltrar(f.id)}>{f.nome}</Opcao>)}
              </div>
              <button type="button" onClick={() => void tirar()} className="ml-auto flex h-10 items-center gap-2 rounded-xl bg-red-600 px-5 font-display text-[14px] font-black italic outline-none transition hover:bg-red-500 focus-visible:ring-2 focus-visible:ring-white">
                {tirando === "salva" ? <Check className="size-4" /> : <Camera className="size-4" />} {tirando === "salva" ? "FOTO SALVA" : tirando === "falhou" ? "NÃO DEU, TENTE DE NOVO" : "TIRAR FOTO"}
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="mx-auto flex w-full max-w-3xl items-center gap-3">
              <button type="button" onClick={() => tocar()} aria-label={e.tocando ? "Parar" : "Tocar"} className="grid size-10 shrink-0 place-items-center rounded-full bg-red-600 outline-none transition hover:bg-red-500 focus-visible:ring-2 focus-visible:ring-white">
                {e.tocando ? <Pause className="size-5 fill-current" /> : <Play className="size-5 translate-x-px fill-current" />}
              </button>
              <span className="w-9 text-right text-[12px] tabular-nums text-white/80">{relogio(e.t)}</span>
              <input type="range" min={0} max={e.dura} step={0.01} value={e.t} aria-label="Momento do replay" onChange={(ev) => { sala.tocando = false; andar(Number(ev.target.value)) }} className="h-6 flex-1 accent-red-500" />
              <span className="w-9 text-[12px] tabular-nums text-white/60">{relogio(e.dura)}</span>
            </div>
            <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center gap-x-4 gap-y-1.5">
              <div role="radiogroup" aria-label="Câmera" className="flex flex-wrap gap-1">
                {CAMERAS_REPLAY.map((c) => <Opcao key={c} ativo={c === e.camera} aoEscolher={() => trocarCamera(c)}>{NOME_CAMERA[c]}</Opcao>)}
              </div>
              <div role="radiogroup" aria-label="Velocidade" className="flex gap-1">
                {VELOCIDADES.map((v) => <Opcao key={v} ativo={v === e.vel} aoEscolher={() => { sala.vel = v; ver() }}>{v === 1 ? "1×" : v === 0.5 ? "½×" : "¼×"}</Opcao>)}
              </div>
              <button type="button" onClick={() => andar(0)} className={cn(BOTAO, "h-8 px-2")} aria-label="Do começo"><RotateCw className="size-4" /></button>
              <button type="button" onClick={() => modoFoto(true)} className={cn(BOTAO, "ml-auto bg-white/10")}><Camera className="size-4" /> Modo foto</button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

function Opcao({ ativo, aoEscolher, children }: { ativo: boolean; aoEscolher: () => void; children: React.ReactNode }) {
  return (
    <button type="button" role="radio" aria-checked={ativo} onClick={aoEscolher} className={cn("h-8 rounded-lg px-2.5 text-[12px] font-semibold outline-none transition focus-visible:ring-2 focus-visible:ring-red-500", ativo ? "bg-white text-black" : "bg-white/10 text-white/80 hover:bg-white/20")}>
      {children}
    </button>
  )
}

function Regua({ nome, valor, limites: [min, max], aoMudar }: { nome: string; valor: number; limites: readonly [number, number]; aoMudar: (v: number) => void }) {
  return (
    <label className="flex min-w-40 flex-1 items-center gap-2 text-[12px] font-semibold text-white/80">
      {nome}
      <input type="range" min={min} max={max} step={(max - min) / 200} value={valor} onChange={(ev) => aoMudar(Number(ev.target.value))} className="h-6 min-w-0 flex-1 accent-red-500" />
    </label>
  )
}

/** No celular abre o compartilhar do aparelho; no resto, baixa. false se a pessoa desistiu. */
async function entregar(b: Blob): Promise<boolean> {
  const nome = `autodash-${new Date().toISOString().slice(0, 19).replace(/[T:]/g, "-")}.png`
  const arquivo = new File([b], nome, { type: "image/png" })
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [arquivo] })) {
    try { await navigator.share({ files: [arquivo] }); return true } catch (e) { if (e instanceof DOMException && e.name === "AbortError") return false }
  }
  const url = URL.createObjectURL(b), a = document.createElement("a")
  a.href = url; a.download = nome; a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return true
}
