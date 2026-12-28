import { type CSSProperties, type PointerEvent, type ReactNode, useEffect, useRef, useState } from "react"
import { Camera, ChevronDown, ChevronUp, Eye, LifeBuoy, Megaphone, Pause, RotateCcw, TriangleAlert, Zap } from "lucide-react"
import type { Teclas } from "@/game/autodash/v4/controle"
import type { AcaoSinal } from "@/game/autodash/v4/controles"
import type { AcaoToque, EstadoToque } from "@/game/autodash/v4/jogo"
import type { EstadoToqueComNitro } from "@/game/autodash/v4/jogo-entrada"
import { ESCALA_TOQUE, type Opcoes, giroDoCelular, volanteDoDedo, volanteDoGiro } from "@/game/autodash/v4/opcoes"
import { cn } from "@/lib/utils"

interface Props {
  /** Com `nitro` quando o jogo diz (jogo-entrada.ts, `estadoToque`). */
  estado: EstadoToque | EstadoToqueComNitro
  opcoes: Opcoes
  tocar: (tecla: keyof Teclas, apertada: boolean) => void
  sinal: (a: AcaoSinal, desce: boolean) => void
  volante: (v: number | null) => void
  acao: (a: AcaoToque) => void
  /** O botão Pular da aula da abertura: no toque fica no canto de baixo à esquerda, em cima dos sinais (embaixo no meio ele cobria a velocidade). */
  pular?: { texto: string; rotulo: string; aoTocar: () => void } | null
}

/**
 * Comandos de toque da corrida: a direção embaixo à esquerda (◀ ▶, um volante que o dedo arrasta
 * ou o celular inclinado), freio (com o freio de mão em cima) e gás embaixo à direita; buzina,
 * farol e alerta acima da direção; marchas ao lado do freio quando o câmbio é do jogador; pausa,
 * câmera e resgate no alto. Cada botão segura uma "tecla" enquanto o dedo está nele; vários dedos
 * ao mesmo tempo valem (virar acelerando).
 */
export function Toque({ estado, opcoes, tocar, sinal, volante, acao, pular }: Props) {
  const e: EstadoToqueComNitro = estado
  // na aula da abertura, os botões que a lição pede piscam em rosa (aula-abertura.ts `acoes`)
  const pisca = (...as: string[]) => (e.aula?.some((a) => as.includes(a)) ? "ring-4 ring-[#ff3fbf] motion-safe:animate-pulse" : undefined)
  const k = ESCALA_TOQUE[opcoes.tamanho]
  // a escala é do canto em que o bloco está preso: os botões crescem para dentro da tela
  const bloco = (origem: string): CSSProperties => ({ transform: k === 1 ? undefined : `scale(${k})`, transformOrigin: origem })
  return (
    <div className="pointer-events-none absolute inset-0 select-none" style={{ touchAction: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none" }}>
      <div className="absolute bottom-3 left-3 flex flex-col items-start gap-3" style={bloco("bottom left")}>
        {/* o Pular da aula em cima dos sinais: no alto ele caía em cima da faixa da aula */}
        {pular && <Acao onClick={pular.aoTocar} rotulo={pular.rotulo} largo>{pular.texto.toUpperCase()}</Acao>}
        {/* os sinais (buzina, farol e alerta) num grupo só, menor e mais apagado: são de vez em quando,
            e os três botões soltos pesavam tanto quanto a direção (dono, 28/12: "HUD poluído") */}
        {!e.arrancada && (
          <div className="flex gap-1 rounded-full border border-white/15 bg-black/25 p-1 backdrop-blur-sm">
            <Segura rotulo="Buzina" aoSegurar={(s) => sinal("buzina", s)} className="h-10 w-10 rounded-full border-0 text-white/75"><Megaphone className="size-4" /></Segura>
            <Segura rotulo="Piscar farol" aoSegurar={(s) => sinal("farol", s)} className="h-10 w-10 rounded-full border-0 text-white/75"><Zap className="size-4" /></Segura>
            <Segura rotulo="Pisca-alerta" aoSegurar={(s) => s && sinal("alerta", true)} className={cn("h-10 w-10 rounded-full border-0 text-white/60", e.alerta && "text-amber-300")}><TriangleAlert className="size-4" /></Segura>
          </div>
        )}
        {opcoes.direcao === "volante" ? <div className={cn("rounded-full", pisca("esq", "dir"))}><Volante volante={volante} sens={opcoes.sensibilidade} /></div>
          : opcoes.direcao === "inclinar" ? <div className={cn("rounded-xl", pisca("esq", "dir"))}><Inclinar volante={volante} sens={opcoes.sensibilidade} /></div>
          : (
            <div className="flex gap-3">
              <Segura rotulo="Esquerda" aoSegurar={(s) => tocar("esq", s)} className={pisca("esq")}>◀</Segura>
              <Segura rotulo="Direita" aoSegurar={(s) => tocar("dir", s)} className={pisca("dir")}>▶</Segura>
            </div>
          )}
      </div>
      <div className="absolute bottom-3 right-3 flex items-end gap-3" style={bloco("bottom right")}>
        {e.manual && (
          <div className="flex flex-col items-center gap-2">
            {e.embreagem && <Segura rotulo="Embreagem" aoSegurar={(s) => tocar("embreagem", s)} className={cn("h-10 w-12 text-[10px]", pisca("embreagem"))}>EMBR.</Segura>}
            <Segura rotulo="Subir marcha" aoSegurar={(s) => s && acao("sobe")} className={cn("h-14 w-12", pisca("sobe"))}><ChevronUp className="size-6" /></Segura>
            <Segura rotulo="Reduzir marcha" aoSegurar={(s) => s && acao("reduz")} className={cn("h-14 w-12", pisca("reduz"))}><ChevronDown className="size-6" /></Segura>
          </div>
        )}
        {/* o elétrico e a asa móvel só aparecem quando valem (dono, 24/12: botão próprio para cada) */}
        {(e.hibrido || e.drs || e.nitro) && (
          <div className="flex flex-col items-center gap-2">
            {/* o nitro (nitro.ts): só com a garrafa no carro e com gás nela */}
            {e.nitro && <Segura rotulo="Nitro (segure, pé no fundo)" aoSegurar={(s) => tocar("nitro", s)} className="h-12 w-12 border-cyan-400 text-[11px] font-bold text-cyan-300">N₂O</Segura>}
            {e.drs && <Segura rotulo="Abrir a asa (DRS)" aoSegurar={(s) => tocar("drs", s)} className="h-12 w-12 border-green-500 text-[11px] text-green-400">DRS</Segura>}
            {e.hibrido && <Segura rotulo="Motor elétrico (segure)" aoSegurar={(s) => tocar("hibrido", s)} className="h-12 w-12 border-sky-400 text-sky-300"><Zap className="size-5" /></Segura>}
          </div>
        )}
        {/* freio de mão em cima do freio (o polegar escorrega de um para o outro no drift) */}
        <div className="flex flex-col items-center gap-2">
          <Segura rotulo="Freio de mão" aoSegurar={(s) => tocar("mao", s)} className={cn("h-12 w-16 text-[11px]", pisca("mao"))}>MÃO</Segura>
          <Segura rotulo="Freio" aoSegurar={(s) => tocar("freio", s)} className={cn("h-16 w-16 text-[13px]", pisca("freio"))}>FREIO</Segura>
        </div>
        <Segura rotulo="Acelerar" aoSegurar={(s) => tocar("gas", s)} className={cn("h-24 w-20 text-[13px]", pisca("gas"))}>GÁS</Segura>
      </div>
      <div className="absolute right-2 top-2 flex gap-2">
        {e.piloto && <Acao onClick={() => acao("piloto")} rotulo="Piloto de teste mostra" largo>VER</Acao>}
        {e.servico && <Acao onClick={() => acao("servico")} rotulo="O que a equipe faz na próxima parada" largo>{e.servico}</Acao>}
        {e.pneu && <Acao onClick={() => acao("pneu")} rotulo="Pneu da próxima parada" largo>{e.pneu.toUpperCase()}</Acao>}
        {/* a oferta do box no alto, junto da parada: embaixo no meio ela cobria a velocidade */}
        {e.box && !e.fim && <button type="button" onClick={() => acao("box")} className="pointer-events-auto flex h-10 items-center justify-center rounded-xl bg-red-600 px-3 font-display text-[12px] font-bold text-white shadow-lg">Ir ao box</button>}
        <Acao onClick={() => acao("resgate")} rotulo="Voltar para a pista"><LifeBuoy className="size-4" /></Acao>
        <Acao onClick={() => acao("camera")} rotulo="Trocar câmera"><Camera className="size-4" /></Acao>
        <Acao onClick={() => acao("pausa")} rotulo="Pausar"><Pause className="size-4" /></Acao>
      </div>
      {(e.fim || e.assistir) && (
        <div className="absolute inset-x-0 bottom-3 flex justify-center gap-2">
          {e.assistir && (
            <button
              type="button"
              onClick={() => acao("assistir")}
              className="pointer-events-auto flex items-center gap-2 rounded-xl border border-white/25 bg-black/60 px-4 py-2.5 font-display text-[14px] font-bold text-white shadow-lg"
            >
              <Eye className="size-4" /> Assistir
            </button>
          )}
          {e.fim && <button
            type="button"
            onClick={() => acao("recomeca")}
            className="pointer-events-auto flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 font-display text-[14px] font-bold text-white shadow-lg"
          >
            <RotateCcw className="size-4" /> {e.aula !== undefined ? "Ir ao lobby" : e.segue ? "Ver a tabela" : "Correr de novo"}
          </button>}
        </div>
      )}
    </div>
  )
}

function Segura({ rotulo, aoSegurar, className, children }: { rotulo: string; aoSegurar: (sim: boolean) => void; className?: string; children: ReactNode }) {
  const [apertado, setApertado] = useState(false)
  const solta = () => { if (apertado) { setApertado(false); aoSegurar(false) } }
  // o botão some com o dedo em cima (trocou o câmbio, pausou): a tecla não pode ficar presa
  const agora = useRef({ apertado, aoSegurar })
  useEffect(() => { agora.current = { apertado, aoSegurar } })
  useEffect(() => () => { if (agora.current.apertado) agora.current.aoSegurar(false) }, [])
  return (
    <button
      type="button"
      aria-label={rotulo}
      onPointerDown={(e) => {
        e.preventDefault()
        setApertado(true); aoSegurar(true)
        prender(e)
      }}
      onPointerUp={solta}
      onPointerCancel={solta}
      onLostPointerCapture={solta}
      onContextMenu={(e) => e.preventDefault()}
      style={{ WebkitTouchCallout: "none", WebkitUserSelect: "none", touchAction: "none" }}
      className={cn(
        "pointer-events-auto flex h-20 w-20 select-none items-center justify-center rounded-2xl border border-white/25 font-display text-2xl font-bold text-white/90 backdrop-blur-sm transition-colors",
        apertado ? "bg-white/35" : "bg-black/30",
        className,
      )}
    >
      {children}
    </button>
  )
}

/** Preso ao botão: o dedo que escorrega para fora não solta a tecla nem aperta outra. */
function prender(e: PointerEvent<HTMLElement>) {
  try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* ponteiro que já sumiu */ }
}

/** px que o dedo arrasta do ponto em que encostou até o batente. */
const CURSO = 70

/** Volante na tela: onde o dedo encostar é o centro; arrastar para o lado vira. */
function Volante({ volante, sens }: { volante: Props["volante"]; sens: number }) {
  const centro = useRef<number | null>(null)
  const [v, setV] = useState(0)
  const por = (x: number | null) => {
    const n = x === null || centro.current === null ? 0 : volanteDoDedo(x - centro.current, CURSO, sens)
    setV(n); volante(x === null ? null : n)
  }
  const solta = () => { centro.current = null; por(null) }
  useEffect(() => () => volante(null), [volante])
  return (
    <div
      role="slider" aria-label="Volante" aria-valuemin={-100} aria-valuemax={100} aria-valuenow={Math.round(-v * 100)} tabIndex={-1}
      onPointerDown={(e) => { e.preventDefault(); centro.current = e.clientX; por(e.clientX); prender(e) }}
      onPointerMove={(e) => { if (centro.current !== null) por(e.clientX) }}
      onPointerUp={solta} onPointerCancel={solta} onLostPointerCapture={solta}
      onContextMenu={(e) => e.preventDefault()}
      style={{ touchAction: "none" }}
      className="pointer-events-auto flex h-32 w-44 items-center justify-center"
    >
      <svg viewBox="-50 -50 100 100" className="h-32 w-32 drop-shadow" style={{ transform: `rotate(${-v * 100}deg)` }} aria-hidden>
        <circle r="42" fill="rgba(0,0,0,.3)" stroke="rgba(255,255,255,.75)" strokeWidth="8" />
        <path d="M-38 0H38M0 0V38" stroke="rgba(255,255,255,.75)" strokeWidth="8" />
        <circle r="10" fill="rgba(255,255,255,.75)" />
        <path d="M0 -48V-37" stroke="#ef4444" strokeWidth="6" />
      </svg>
    </div>
  )
}

type ComPedido = { requestPermission?: () => Promise<"granted" | "denied"> }
const sensor = () => (typeof DeviceOrientationEvent === "undefined" ? null : DeviceOrientationEvent as unknown as ComPedido)

/** Vira inclinando o celular como um volante. No iPhone o navegador pede licença num toque. */
function Inclinar({ volante, sens }: { volante: Props["volante"]; sens: number }) {
  const [licenca, setLicenca] = useState<"pedir" | "ok" | "nao">(() => { const s = sensor(); return !s ? "nao" : s.requestPermission ? "pedir" : "ok" })
  const [v, setV] = useState(0)
  useEffect(() => {
    if (licenca !== "ok") return
    const ler = (e: DeviceOrientationEvent) => {
      if (e.beta === null || e.gamma === null) return
      const n = volanteDoGiro(giroDoCelular(e.beta, e.gamma, screen.orientation?.angle ?? 90), sens)
      setV(n); volante(n)
    }
    addEventListener("deviceorientation", ler)
    return () => { removeEventListener("deviceorientation", ler); volante(null) }
  }, [licenca, volante, sens])
  if (licenca === "ok") {
    return (
      <div className="h-2 w-40 rounded-full bg-black/40" role="img" aria-label="Quanto o celular está virado">
        <div className="h-2 w-4 rounded-full bg-white/85" style={{ transform: `translateX(${72 * (1 - v)}px)` }} />
      </div>
    )
  }
  return (
    <button
      type="button"
      disabled={licenca === "nao"}
      onClick={() => { void sensor()?.requestPermission?.().then((r) => setLicenca(r === "granted" ? "ok" : "nao")).catch(() => setLicenca("nao")) }}
      className="pointer-events-auto rounded-xl border border-white/25 bg-black/50 px-3 py-2 text-[13px] font-semibold text-white/90"
    >
      {licenca === "pedir" ? "Toque para virar inclinando" : "Sem sensor: mude a direção na pausa"}
    </button>
  )
}

function Acao({ onClick, rotulo, largo, children }: { onClick: () => void; rotulo: string; largo?: boolean; children: ReactNode }) {
  return (
    <button type="button" aria-label={rotulo} onClick={onClick} className={cn("pointer-events-auto flex h-10 items-center justify-center rounded-xl border border-white/25 bg-black/40 text-white/90", largo ? "px-2.5 text-[11px] font-bold" : "w-10")}>
      {children}
    </button>
  )
}
