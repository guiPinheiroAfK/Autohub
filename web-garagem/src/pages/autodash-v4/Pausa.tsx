import { type KeyboardEvent, useState } from "react"
import { Home, Play, RotateCcw } from "lucide-react"
import type { EstadoPausa } from "@/game/autodash/v4/jogo"
import { tempo } from "@/game/autodash/v4/lobby"
import { cn } from "@/lib/utils"
import { Comandos } from "./Comandos"
import { Janela } from "./Janela"

interface Props {
  estado: EstadoPausa
  aoContinuar: () => void
  aoRecomecar: () => void
  aoVoltar: () => void
  /** Liga ou desliga e devolve o estado novo. */
  alternar: (o: "fantasma" | "linha" | "som") => EstadoPausa
}

/**
 * Menu de pausa (Esc, P ou Start). Quem escuta Esc e P é o jogo, que fica surdo ao resto:
 * setas, Tab e Enter são deste menu.
 */
export function Pausa({ estado: inicial, aoContinuar, aoRecomecar, aoVoltar, alternar }: Props) {
  const [estado, setEstado] = useState(inicial)
  const [comandos, setComandos] = useState(false)
  // ↑↓ também andam entre os itens (o Tab já anda; o <dialog> prende o foco)
  const setas = (ev: KeyboardEvent<HTMLDivElement>) => {
    if (ev.key !== "ArrowDown" && ev.key !== "ArrowUp") return
    ev.preventDefault()
    const itens = Array.from(ev.currentTarget.querySelectorAll<HTMLButtonElement>("button[data-item]"))
    const i = itens.indexOf(document.activeElement as HTMLButtonElement)
    itens[(i + (ev.key === "ArrowDown" ? 1 : -1) + itens.length) % itens.length]?.focus()
  }
  return (
    <Janela titulo="Pausa" aoFechar={aoContinuar} escFecha={false} fechar={false} className="w-[min(26rem,92vw)]">
      <p className="text-[13px] text-muted-foreground">
        {estado.pista} · {estado.rivais}<br />
        {estado.carro}{estado.acerto ? ` · ${estado.acerto}` : ""} · melhor {tempo(estado.melhor)}
      </p>
      <div className="mt-4 flex flex-col gap-1" onKeyDown={setas}>
        <Item autoFocus onClick={aoContinuar} icone={<Play className="size-4" />} tecla="Esc">Continuar</Item>
        <Item onClick={aoRecomecar} icone={<RotateCcw className="size-4" />}>Recomeçar do grid</Item>
        <Item onClick={aoVoltar} icone={<Home className="size-4" />}>Voltar ao lobby</Item>
        <hr className="my-2 border-border" />
        <Chave nome="Fantasma" ligado={estado.fantasma} tecla="G" onClick={() => setEstado(alternar("fantasma"))} />
        <Chave nome="Linha de corrida" ligado={estado.linha} tecla="L" onClick={() => setEstado(alternar("linha"))} />
        <Chave nome="Som" ligado={estado.som} tecla="M" onClick={() => setEstado(alternar("som"))} />
        <Item onClick={() => setComandos((c) => !c)} aria-expanded={comandos}>Comandos {comandos ? "▴" : "▾"}</Item>
      </div>
      {comandos && <Comandos className="mt-3 grid max-h-64 grid-cols-[auto_1fr] gap-x-3 gap-y-1 overflow-auto text-[12px]" />}
    </Janela>
  )
}

type ItemProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { icone?: React.ReactNode; tecla?: string }

function Item({ icone, tecla, children, className, ...resto }: ItemProps) {
  return (
    <button
      type="button"
      data-item
      {...resto}
      className={cn("flex items-center gap-3 rounded-lg px-3 py-2 text-left text-[14px] outline-none hover:bg-surface-2 focus:bg-red-500/15 focus:ring-2 focus:ring-red-500", className)}
    >
      {icone}
      <span className="flex-1">{children}</span>
      {tecla && <kbd className="font-mono text-[12px] text-muted-foreground">{tecla}</kbd>}
    </button>
  )
}

function Chave({ nome, ligado, tecla, onClick }: { nome: string; ligado: boolean; tecla: string; onClick: () => void }) {
  return (
    <Item onClick={onClick} role="switch" aria-checked={ligado} tecla={tecla}>
      {nome} <span className={cn("ml-2 rounded px-1.5 py-0.5 text-[11px]", ligado ? "bg-green-bg text-green" : "bg-surface-2 text-muted-foreground")}>{ligado ? "ligado" : "desligado"}</span>
    </Item>
  )
}
