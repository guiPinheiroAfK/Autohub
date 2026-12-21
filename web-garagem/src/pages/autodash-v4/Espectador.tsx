import { type ReactNode, useEffect, useState } from "react"
import { ChevronLeft, ChevronRight, Eye, Flag, Pause, X } from "lucide-react"
import { LIMITES } from "@/game/autodash/v4/camera-replay"
import { CAMERAS_ESPECTADOR, NOME_CAMERA_ESPECTADOR } from "@/game/autodash/v4/espectador"
import type { EstadoEspectador, JogoV4 } from "@/game/autodash/v4/jogo"
import { cn } from "@/lib/utils"
import { Arrasta, Opcao, Regua } from "./camera-ui"

const REDONDO = "pointer-events-auto grid size-10 shrink-0 place-items-center rounded-xl bg-black/50 outline-none transition hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-red-500"

/**
 * Assistir a quem ainda corre (dono, 21/12), enquanto o próprio carro volta sozinho para a garagem:
 * o convite na bandeirada e, aberto, os comandos da câmera. O jogo faz a conta (espectador.ts) e
 * cuida das teclas; aqui ficam o arrastar, a pinça e os botões.
 */
export function Espectador({ jogo, toque }: { jogo: JogoV4; toque: boolean }) {
  const [e, setE] = useState<EstadoEspectador | null>(null)
  const aberto = !!e?.aberto
  useEffect(() => {
    const ver = () => setE((a) => { const n = jogo.estadoEspectador; return JSON.stringify(a) === JSON.stringify(n) ? a : n })
    ver()
    const id = setInterval(ver, aberto ? 100 : 250)
    return () => clearInterval(id)
  }, [jogo, aberto])
  if (!e) return null
  const c = jogo.comandosEspectador
  if (!e.aberto) {
    // no celular o convite fica ao lado do "Correr de novo" (Toque.tsx)
    return toque ? null : (
      <button type="button" onClick={c.entrar} className="absolute bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 font-display text-[14px] font-bold text-white shadow-lg outline-none transition hover:bg-red-500 focus-visible:ring-2 focus-visible:ring-white">
        <Eye className="size-4" /> Assistir a quem ainda corre <kbd className="rounded bg-black/30 px-1.5 text-[11px]">F</kbd>
      </button>
    )
  }
  const orbita = e.camera === "atras" || e.camera === "livre"
  return (
    <div role="region" aria-label="Assistindo à corrida" className="absolute inset-0 overflow-hidden text-white">
      <Arrasta girar={c.girar} zoom={c.aproximar} />

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start gap-2 bg-gradient-to-b from-black/60 to-transparent p-2 pb-6">
        <span className="hidden items-center gap-1.5 pt-2.5 font-display text-[13px] font-black italic tracking-wide sm:flex"><Eye className="size-4" /> ASSISTINDO</span>
        <div className="mx-auto flex items-center gap-2">
          <button type="button" aria-label="Piloto anterior" onClick={() => c.trocar(-1)} className={REDONDO}><ChevronLeft className="size-5" /></button>
          <div className="min-w-44 text-center">
            <div className="truncate font-display text-[17px] font-black italic leading-tight">{e.camera === "voo" ? "VOO LIVRE" : e.alvo ? `P${e.alvo.pos} · ${e.alvo.nome}` : ""}</div>
            <div className="text-[12px] tabular-nums leading-tight text-white/75">
              {e.camera === "voo" || !e.alvo ? "a câmera é sua" : e.alvo.chegou ? "recebeu a bandeirada" : `${e.alvo.volta ? `volta ${e.alvo.volta} · ` : ""}${e.alvo.kmh} km/h`}
            </div>
          </div>
          <button type="button" aria-label="Próximo piloto" onClick={() => c.trocar(1)} className={REDONDO}><ChevronRight className="size-5" /></button>
        </div>
        {toque && <button type="button" aria-label="Pausar" onClick={() => jogo.acaoToque("pausa")} className={REDONDO}><Pause className="size-4" /></button>}
        <button type="button" onClick={c.sair} className="pointer-events-auto flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-black/50 px-3 text-[12px] font-semibold outline-none transition hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-red-500"><X className="size-4" /> Meu carro</button>
      </div>

      <ol aria-label="Classificação" className={cn("pointer-events-auto absolute left-2 top-14 flex w-40 flex-col gap-0.5 overflow-y-auto rounded-lg bg-black/45 p-1 text-[12px]", toque ? "max-h-[38%]" : "max-h-[55%]")}>
        {e.lista.map((p, k) => (
          <li key={p.id}>
            <button
              type="button" disabled={p.acabou} onClick={() => c.mirar(p.id)} aria-current={p.alvo && e.camera !== "voo"}
              className={cn("flex h-7 w-full items-center gap-2 rounded px-1.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-red-500", p.alvo && e.camera !== "voo" ? "bg-white font-bold text-black" : p.acabou ? "text-white/50" : "hover:bg-white/20", p.eu && "text-yellow-300")}
            >
              <span className="w-4 shrink-0 text-right tabular-nums">{k + 1}</span>
              <span className="flex-1 truncate">{p.nome}</span>
              {p.fora ? <X className="size-3" aria-label="fora da prova" /> : p.acabou && <Flag className="size-3" aria-label="chegou" />}
            </button>
          </li>
        ))}
      </ol>

      {toque && e.camera === "voo" && <Voo voar={c.voar} />}

      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center gap-1.5 bg-gradient-to-t from-black/75 to-transparent px-3 pb-2 pt-6">
        {orbita && (
          <div className="pointer-events-auto flex w-full max-w-2xl gap-x-5">
            <Regua nome="Zoom" valor={LIMITES.dist[0] + LIMITES.dist[1] - e.orbita.dist} limites={LIMITES.dist} aoMudar={(v) => c.ajustar({ dist: LIMITES.dist[0] + LIMITES.dist[1] - v })} />
            <Regua nome="Lente" valor={LIMITES.fov[0] + LIMITES.fov[1] - e.orbita.fov} limites={LIMITES.fov} aoMudar={(v) => c.ajustar({ fov: LIMITES.fov[0] + LIMITES.fov[1] - v })} />
            <Regua nome="Mira" valor={e.orbita.alto} limites={LIMITES.alto} aoMudar={(v) => c.ajustar({ alto: v })} />
          </div>
        )}
        <div role="radiogroup" aria-label="Câmera" className="pointer-events-auto flex flex-wrap justify-center gap-1">
          {CAMERAS_ESPECTADOR.map((k) => <Opcao key={k} ativo={k === e.camera} aoEscolher={() => c.camera(k)}>{NOME_CAMERA_ESPECTADOR[k]}</Opcao>)}
        </div>
        <p className="text-center text-[11px] text-white/65">
          {toque ? (e.camera === "voo" ? "arraste para olhar · pinça muda a lente" : "arraste para girar · pinça aproxima")
            : e.camera === "voo" ? "W A S D voa · espaço sobe · Z desce · Shift acelera · arraste olha · roda muda a lente · C câmera · F meu carro"
              : "arraste gira · roda aproxima · ← → piloto · C ou 1 a 6 câmera · R volta para trás do carro · F meu carro"}
        </p>
      </div>
    </div>
  )
}

/** O voo no celular: andar no polegar esquerdo, subir e descer no direito; arrastar o resto da tela olha. */
function Voo({ voar }: { voar: (eixo: "frente" | "lado" | "sobe", v: number) => void }) {
  return (
    <>
      <div className="absolute bottom-20 left-3 grid grid-cols-3 gap-1">
        <span /><Segura rotulo="Voar para a frente" ao={(s) => voar("frente", s)}>▲</Segura><span />
        <Segura rotulo="Voar para a esquerda" ao={(s) => voar("lado", -s)}>◀</Segura>
        <Segura rotulo="Voar para trás" ao={(s) => voar("frente", -s)}>▼</Segura>
        <Segura rotulo="Voar para a direita" ao={(s) => voar("lado", s)}>▶</Segura>
      </div>
      <div className="absolute bottom-20 right-3 flex flex-col gap-1">
        <Segura rotulo="Subir" ao={(s) => voar("sobe", s)}>⤒</Segura>
        <Segura rotulo="Descer" ao={(s) => voar("sobe", -s)}>⤓</Segura>
      </div>
    </>
  )
}

function Segura({ rotulo, ao, children }: { rotulo: string; ao: (v: 0 | 1) => void; children: ReactNode }) {
  return (
    <button
      type="button" aria-label={rotulo}
      onPointerDown={(ev) => { ev.preventDefault(); ev.currentTarget.setPointerCapture(ev.pointerId); ao(1) }}
      onPointerUp={() => ao(0)} onPointerCancel={() => ao(0)} onLostPointerCapture={() => ao(0)}
      onContextMenu={(ev) => ev.preventDefault()}
      style={{ touchAction: "none" }}
      className="pointer-events-auto grid size-12 select-none place-items-center rounded-xl border border-white/25 bg-black/40 text-lg text-white/90 active:bg-white/35"
    >
      {children}
    </button>
  )
}
