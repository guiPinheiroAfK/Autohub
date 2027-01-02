import { ITENS_BANCADA } from "@/game/autodash/v4/bancada"
import { type KeyboardEvent, useState } from "react"
import { Clapperboard, Home, Play, Rewind, RotateCcw, Settings } from "lucide-react"
import type { EstadoPausa, MudancaPausa } from "@/game/autodash/v4/jogo"
import { tempo } from "@/game/autodash/v4/lobby"
import { CAMERAS, NIVEIS_TC } from "@/game/autodash/v4/salvos"
import { cn } from "@/lib/utils"
import { Comandos } from "./Comandos"
import { Janela } from "./Janela"
import { Chave as ChaveOpcao, Linha } from "./opcoes/comum"
import { PainelOpcoes } from "./opcoes/PainelOpcoes"
import { OPCAO_COMPACTA, Seletor } from "./Seletor"

interface Props {
  estado: EstadoPausa
  toque: boolean
  aoContinuar: () => void
  aoRecomecar: () => void
  aoVoltar: () => void
  aoReplay: () => void
  aoRebobinar: () => void
  /** Liga ou desliga e devolve o estado novo. */
  alternar: (o: "fantasma" | "linha" | "som") => EstadoPausa
  /** Muda câmera, ajudas, volumes… e devolve o estado novo. */
  mudar: (m: MudancaPausa) => EstadoPausa
}

const NOME_TC = { forte: "Forte", leve: "Leve", desligado: "Desligada" } as const

/**
 * Menu de pausa (Esc, P ou Start). Quem escuta Esc e P é o jogo, que fica surdo ao resto:
 * setas, Tab e Enter são deste menu.
 */
export function Pausa({ estado: inicial, toque, aoContinuar, aoRecomecar, aoVoltar, aoReplay, aoRebobinar, alternar, mudar }: Props) {
  const [estado, setEstado] = useState(inicial)
  const [aberta, setAberta] = useState<"ajustes" | "comandos" | "bancada" | null>(null)
  // voltando das Configurações, o foco volta ao item que as abriu
  const [voltou, setVoltou] = useState(false)
  const troca = (m: MudancaPausa) => setEstado(mudar(m))
  // ↑↓ também andam entre os itens (o Tab já anda; o <dialog> prende o foco)
  const setas = (ev: KeyboardEvent<HTMLDivElement>) => {
    if (ev.key !== "ArrowDown" && ev.key !== "ArrowUp") return
    ev.preventDefault()
    const itens = Array.from(ev.currentTarget.querySelectorAll<HTMLElement>("[data-item], [role=radiogroup]"))
    const i = itens.indexOf(document.activeElement as HTMLElement)
    itens[(i + (ev.key === "ArrowDown" ? 1 : -1) + itens.length) % itens.length]?.focus()
  }
  // as Configurações tomam a janela inteira (Esc e P seguem voltando à corrida)
  if (aberta === "ajustes") return (
    <Janela key="pausa" titulo="Configurações" aoFechar={() => { setAberta(null); setVoltou(true) }} escFecha={false} voltar vidro className="w-[min(48rem,calc(94vw-env(safe-area-inset-left)-env(safe-area-inset-right)))] [@media(max-height:430px)]:p-3">
      <PainelOpcoes
        contexto="pausa" toque={toque} o={estado.opcoes} aoMudar={(opcoes) => troca({ opcoes })}
        fps={estado.fps} nivel={estado.nivel} baixou={estado.baixou}
        className="h-[min(33rem,calc(92dvh-6rem))] [@media(max-height:430px)]:h-[calc(92dvh-4.75rem)]"
        extras={{ jogo: (
          <>
            <Linha nome="Câmera" dica="De onde você vê o carro.">
              <Seletor semRotulo nome="Câmera" valor={estado.camera} aoMudar={(camera) => troca({ camera })} opcoes={CAMERAS.map((c, i) => ({ valor: i, rotulo: c }))} classeOpcao={OPCAO_COMPACTA} />
            </Linha>
            <ChaveOpcao nome="Retrovisor" dica="O espelho no alto da tela." ligado={estado.retrovisor} aoMudar={(retrovisor) => troca({ retrovisor })} />
            <Linha nome="Tração" dica="Controle de tração: segura a roda que patina.">
              <Seletor semRotulo nome="Tração" valor={estado.tc} aoMudar={(tc) => troca({ tc })} opcoes={NIVEIS_TC.map((n) => ({ valor: n, rotulo: NOME_TC[n] }))} classeOpcao={OPCAO_COMPACTA} />
            </Linha>
            <ChaveOpcao nome="ABS" dica="As rodas não travam na freada." ligado={estado.abs} aoMudar={(abs) => troca({ abs })} />
            <ChaveOpcao nome="Assistida" dica="Ajuda a contraesterçar quando a traseira escapa." ligado={estado.contra} aoMudar={(contra) => troca({ contra })} />
            {estado.volante && <p className="py-2 text-[12px] text-muted-foreground">Volante ligado: a direção é 1:1 e a assistida não mexe nas rodas (tração e ABS valem).</p>}
          </>
        ) }}
      />
    </Janela>
  )
  return (
    <Janela key="pausa" titulo="Pausa" aoFechar={aoContinuar} escFecha={false} fechar={false} className="w-[min(30rem,94vw)]">
      <p className="text-[13px] text-muted-foreground">
        {estado.pista} · {estado.rivais}<br />
        {estado.carro}{estado.acerto ? ` · ${estado.acerto}` : ""} · melhor {tempo(estado.melhor)}
      </p>
      <div className="mt-4 flex flex-col gap-1" onKeyDown={setas}>
        <Item autoFocus onClick={aoContinuar} icone={<Play className="size-4" />} tecla="Esc">Continuar</Item>
        {/* a prova que já valeu (etapa ou carreira) não recomeça: o resultado já foi contado */}
        {!estado.online && !estado.segue && <Item onClick={aoRecomecar} icone={<RotateCcw className="size-4" />}>Recomeçar</Item>}
        {estado.rebobinar && estado.rebobinar.resta !== 0 && (
          <Item onClick={aoRebobinar} icone={<Rewind className="size-4" />} tecla="Backspace">
            Rebobinar 5 s{estado.rebobinar.resta !== null && <span className="text-muted-foreground"> · {estado.rebobinar.resta === 1 ? "resta 1" : `restam ${estado.rebobinar.resta}`}</span>}
          </Item>
        )}
        {estado.replay && <Item onClick={aoReplay} icone={<Clapperboard className="size-4" />} tecla="8">Replay e modo foto</Item>}
        <Item onClick={aoVoltar} icone={<Home className="size-4" />}>{estado.online ? "Sair da corrida" : estado.carreira ? (estado.segue ? "Voltar à carreira" : "Desistir e voltar à carreira") : "Voltar ao lobby"}</Item>
        <hr className="my-2 border-border" />
        <Chave nome="Fantasma" ligado={estado.fantasma} tecla="G" onClick={() => setEstado(alternar("fantasma"))} />
        <Chave nome="Linha de corrida" ligado={estado.linha} tecla="L" onClick={() => setEstado(alternar("linha"))} />
        <Chave nome="Som" ligado={estado.som} tecla="M" onClick={() => setEstado(alternar("som"))} />
        <Item onClick={() => setAberta("ajustes")} icone={<Settings className="size-4" />} data-foco={voltou || undefined}>
          Configurações <span className="ml-1 text-[12px] text-muted-foreground">câmera, ajudas, som e gráficos</span>
        </Item>
        {estado.demonstracao && <Item onClick={() => { troca({ demonstracao: true }); aoContinuar() }} tecla="F9">Demonstração do bot (assistir tudo)</Item>}
        {estado.bancada && <Item onClick={() => setAberta((a) => (a === "bancada" ? null : "bancada"))} aria-expanded={aberta === "bancada"} tecla="F7">Bancada do carro (testes) {aberta === "bancada" ? "▴" : "▾"}</Item>}
        {aberta === "bancada" && (
          <div className="my-1 flex flex-col gap-1 rounded-xl border border-border p-2">
            {ITENS_BANCADA.map((i) => (
              <Item key={i.tecla} onClick={() => troca({ bancada: i.tecla })} tecla={i.tecla} className="py-1.5 text-[13px] [@media(pointer:coarse)]:min-h-11">{i.nome}</Item>
            ))}
            <p className="px-3 text-[12px] text-muted-foreground">Mexeu no carro: as voltas não valem recorde. O painel fica aberto na corrida (F7 fecha).</p>
          </div>
        )}
        <Item onClick={() => setAberta((a) => (a === "comandos" ? null : "comandos"))} aria-expanded={aberta === "comandos"}>Comandos {aberta === "comandos" ? "▴" : "▾"}</Item>
      </div>
      {aberta === "comandos" && <Comandos className="mt-3 grid max-h-64 grid-cols-[auto_1fr] gap-x-3 gap-y-1 overflow-auto text-[12px]" />}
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
      {tecla && <kbd className="font-mono text-[12px] text-muted-foreground [@media(pointer:coarse)]:hidden">{tecla}</kbd>}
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
