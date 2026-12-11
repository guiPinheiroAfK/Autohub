import { type ReactNode, useState } from "react"
import { Camera, LifeBuoy, Pause } from "lucide-react"
import type { Teclas } from "@/game/autodash/v4/controle"
import { cn } from "@/lib/utils"

interface Props {
  tocar: (tecla: keyof Teclas, apertada: boolean) => void
  acao: (a: "pausa" | "camera" | "resgate") => void
}

/**
 * Comandos de toque da corrida: ◀ ▶ embaixo à esquerda, freio (com o freio de mão em cima)
 * e gás embaixo à direita (polegares); freio e gás juntos parado armam a largada; pausa, câmera e resgate no alto. Cada botão segura uma "tecla" enquanto o
 * dedo está nele; vários dedos ao mesmo tempo valem (virar acelerando).
 */
export function Toque({ tocar, acao }: Props) {
  return (
    <div className="pointer-events-none absolute inset-0 select-none" style={{ touchAction: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none" }}>
      <div className="absolute bottom-3 left-3 flex gap-3">
        <Segura tecla="esq" tocar={tocar} rotulo="Esquerda">◀</Segura>
        <Segura tecla="dir" tocar={tocar} rotulo="Direita">▶</Segura>
      </div>
      <div className="absolute bottom-3 right-3 flex items-end gap-3">
        {/* freio de mão em cima do freio (o polegar escorrega de um para o outro no drift) */}
        <div className="flex flex-col items-center gap-2">
          <Segura tecla="mao" tocar={tocar} rotulo="Freio de mão" className="h-12 w-16 text-[11px]">MÃO</Segura>
          <Segura tecla="freio" tocar={tocar} rotulo="Freio" className="h-16 w-16 text-[13px]">FREIO</Segura>
        </div>
        <Segura tecla="gas" tocar={tocar} rotulo="Acelerar" className="h-24 w-20 text-[13px]">GÁS</Segura>
      </div>
      <div className="absolute right-2 top-2 flex gap-2">
        <Acao onClick={() => acao("resgate")} rotulo="Voltar para a pista"><LifeBuoy className="size-4" /></Acao>
        <Acao onClick={() => acao("camera")} rotulo="Trocar câmera"><Camera className="size-4" /></Acao>
        <Acao onClick={() => acao("pausa")} rotulo="Pausar"><Pause className="size-4" /></Acao>
      </div>
    </div>
  )
}

function Segura({ tecla, tocar, rotulo, className, children }: { tecla: keyof Teclas; tocar: Props["tocar"]; rotulo: string; className?: string; children: ReactNode }) {
  const [apertado, setApertado] = useState(false)
  const solta = () => { setApertado(false); tocar(tecla, false) }
  return (
    <button
      type="button"
      aria-label={rotulo}
      onPointerDown={(e) => {
        e.preventDefault()
        setApertado(true); tocar(tecla, true)
        // preso ao botão: o dedo que escorrega para fora não solta a tecla nem aperta outra
        try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* ponteiro que já sumiu */ }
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

function Acao({ onClick, rotulo, children }: { onClick: () => void; rotulo: string; children: ReactNode }) {
  return (
    <button type="button" aria-label={rotulo} onClick={onClick} className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-xl border border-white/25 bg-black/40 text-white/90">
      {children}
    </button>
  )
}
