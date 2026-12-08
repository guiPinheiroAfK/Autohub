import { type KeyboardEvent, useEffect, useRef, useState } from "react"
import { AlertTriangle } from "lucide-react"
import { leituraPintura } from "@/game/autodash/cosmetic/contraste"
import { CARROS, CARRO_PADRAO } from "@/game/autodash/v4/carros"
import { hex } from "@/game/autodash/v4/lobby"
import type { Vitrine } from "@/game/autodash/v4/vitrine"
import { ACABAMENTOS, ADESIVOS, AROS, ASAS, CAPOS, CORES_ARO, EQUIPES, KITS, NUMEROS, PINTURAS, PRONTOS, type VisualCarro, coresDe, equipeDe, lerVisual, salvarVisual } from "@/game/autodash/v4/visual"
import { cn } from "@/lib/utils"
import { Janela } from "./Janela"
import { Seletor } from "./Seletor"

const Bola = ({ cor, nome }: { cor: number; nome: string }) => (
  <span className="block size-5 rounded-full border border-black/30" style={{ background: hex(cor) }}><span className="sr-only">{nome}</span></span>
)

/**
 * Garagem (estudo 02, passo 3): a receita do carro escolhido, por categoria, com a prévia
 * girando. Cada troca grava na hora (visual.ts) e o carro da prévia é remontado. A prévia
 * (Three) só é baixada quando a garagem abre. Nada daqui muda a física (decisão C2).
 */
export function Garagem({ carro: idCarro, aoFechar }: { carro: string; aoFechar: () => void }) {
  const carro = CARROS.find((c) => c.id === idCarro) ?? CARRO_PADRAO
  const [v, setV] = useState<VisualCarro>(() => lerVisual(carro.id))
  const canvas = useRef<HTMLCanvasElement>(null)
  const vitrine = useRef<Vitrine | null>(null)
  const linhas = useRef<(HTMLElement | null)[]>([])
  const pronto = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    let vivo = true
    import("@/game/autodash/v4/vitrine").then(({ Vitrine }) => {
      if (!vivo || !canvas.current) return
      vitrine.current = new Vitrine(canvas.current, carro.def, lerVisual(carro.id))
      if (import.meta.env.DEV) (globalThis as { __vitrine?: Vitrine }).__vitrine = vitrine.current
    })
    return () => { vivo = false; vitrine.current?.destruir(); vitrine.current = null }
  }, [carro])

  useEffect(() => { linhas.current[0]?.focus() }, [])

  const mudar = (p: Partial<VisualCarro>) => setV((a) => {
    const n = { ...a, ...p }
    salvarVisual(carro.id, n)
    vitrine.current?.mostrar(n)
    return n
  })

  const navegar = (k: number) => (ev: KeyboardEvent<HTMLElement>) => {
    const alvo = ev.key === "ArrowUp" ? k - 1 : ev.key === "ArrowDown" ? k + 1 : null
    if (alvo !== null) {
      ev.preventDefault()
      ;(alvo >= linhas.current.length ? pronto.current : linhas.current[Math.max(0, alvo)])?.focus()
    } else if (ev.key === "Enter") { ev.preventDefault(); aoFechar() }
  }
  const linha = (k: number) => (el: HTMLElement | null) => { linhas.current[k] = el }

  // arrastar a prévia gira o carro; solto, ele volta a girar sozinho
  const arrasto = useRef<{ x: number; a: number } | null>(null)
  const descer = (e: React.PointerEvent) => {
    const vt = vitrine.current
    if (!vt) return
    arrasto.current = { x: e.clientX, a: vt.angulo }; vt.arrastando = true
    ;(e.target as Element).setPointerCapture(e.pointerId)
  }
  const mover = (e: React.PointerEvent) => { const d = arrasto.current, vt = vitrine.current; if (d && vt) vt.angulo = d.a + (e.clientX - d.x) * 0.012 }
  const subir = () => { arrasto.current = null; if (vitrine.current) vitrine.current.arrastando = false }

  const equipe = equipeDe(v)
  const corpo = coresDe(v).corpo
  const contraste = leituraPintura(hex(corpo), 1)
  const prontoAtual = PRONTOS.findIndex((p) => (Object.keys(p.visual) as (keyof typeof p.visual)[]).every((k) => p.visual[k] === v[k]))

  return (
    <Janela titulo={<>Garagem <span className="font-medium text-muted-foreground">· {carro.nome}</span></>} aoFechar={aoFechar} className="w-[min(68rem,96vw)]">
      <div className="grid grid-cols-1 gap-5 md:grid-cols-[1fr_1.1fr]">
        <div className="flex flex-col gap-2">
          <canvas
            ref={canvas}
            onPointerDown={descer} onPointerMove={mover} onPointerUp={subir} onPointerCancel={subir}
            className="aspect-[4/3] w-full cursor-grab touch-none rounded-xl bg-[#15161a] active:cursor-grabbing"
            aria-label={`Prévia do ${carro.nome} girando`}
          />
          <p className="text-[12px] text-muted-foreground">Arraste para girar. Só o desenho muda: a física do carro é a mesma.</p>
        </div>

        <div className="flex flex-col gap-2 pr-1 md:max-h-[min(40rem,78vh)] md:overflow-y-auto">
          <Seletor ref={linha(0)} nome="Prontos" valor={prontoAtual} aoNavegar={navegar(0)}
            aoMudar={(i) => { if (i >= 0) mudar(PRONTOS[i].visual) }}
            opcoes={PRONTOS.map((p, i) => ({ valor: i, rotulo: p.nome }))} />
          <Seletor ref={linha(1)} nome="Equipe" valor={v.equipe} aoNavegar={navegar(1)} aoMudar={(i) => mudar({ equipe: i })}
            opcoes={[
              { valor: -1, rotulo: "Nenhuma" },
              ...EQUIPES.map((q, i) => ({ valor: i, titulo: q.nome, rotulo: <span className="inline-flex items-center gap-1.5"><Bola cor={q.corpo} nome="" /><Bola cor={q.detalhe} nome="" />{q.nome}</span> })),
            ]}
            dica={equipe ? `${equipe.nome} · patrocínio: ${equipe.patrocinios.join(" e ")}. A equipe manda nas cores e na lateral.` : "Pinturas de equipe, como na F1 (todas inventadas)"} />
          <Seletor ref={linha(2)} nome="Cor" valor={v.pintura} aoNavegar={navegar(2)} aoMudar={(i) => mudar({ pintura: i, equipe: -1 })}
            classeOpcao="rounded-full p-1"
            opcoes={PINTURAS.map((p, i) => ({ valor: i, titulo: p.nome, rotulo: <Bola cor={p.corpo} nome={p.nome} /> }))}
            dica={contraste.nota === "some" || contraste.nota === "fraca"
              ? <span className="inline-flex items-center gap-1 text-amber"><AlertTriangle className="size-3.5" /> {equipe?.nome ?? PINTURAS[v.pintura].nome}: {contraste.nota === "some" ? "quase some" : "pouco contraste"} contra o asfalto ({contraste.razao.toFixed(1).replace(".", ",")}:1); as lanternas e a sombra ajudam</span>
              : `${equipe ? `Cor da ${equipe.nome}` : PINTURAS[v.pintura].nome} · V troca a cor na pista`} />
          <Seletor ref={linha(3)} nome="Detalhe" valor={v.detalhe} aoNavegar={navegar(3)} aoMudar={(i) => mudar({ detalhe: i, equipe: -1 })}
            classeOpcao="rounded-full p-1"
            opcoes={[
              { valor: -1, titulo: "O par da cor", rotulo: <span className="block px-1.5 text-[11px] leading-5">par</span> },
              ...PINTURAS.map((p, i) => ({ valor: i, titulo: p.nome, rotulo: <Bola cor={p.corpo} nome={p.nome} /> })),
            ]}
            dica="Faixa, asa e retrovisores" />
          <Seletor ref={linha(4)} nome="Acabamento" valor={v.acabamento} aoNavegar={navegar(4)} aoMudar={(a) => mudar({ acabamento: a })}
            opcoes={ACABAMENTOS.map((a) => ({ valor: a.id, rotulo: a.nome }))} />
          <Seletor ref={linha(5)} nome="Rodas" valor={v.aro} aoNavegar={navegar(5)} aoMudar={(i) => mudar({ aro: i })}
            opcoes={AROS.map((a, i) => ({ valor: i, rotulo: a.nome }))} />
          <Seletor ref={linha(6)} nome="Cor do aro" valor={v.corAro} aoNavegar={navegar(6)} aoMudar={(i) => mudar({ corAro: i })}
            classeOpcao="rounded-full p-1"
            opcoes={CORES_ARO.map((c, i) => ({ valor: i, titulo: c.nome, rotulo: <Bola cor={c.cor} nome={c.nome} /> }))}
            dica={CORES_ARO[v.corAro].nome} />
          <Seletor ref={linha(7)} nome="Aerofólio" valor={v.asa} aoNavegar={navegar(7)} aoMudar={(i) => mudar({ asa: i })}
            opcoes={ASAS.map((a, i) => ({ valor: i, rotulo: a.nome }))} />
          <Seletor ref={linha(8)} nome="Bodykit" valor={v.kit} aoNavegar={navegar(8)} aoMudar={(i) => mudar({ kit: i })}
            opcoes={KITS.map((k, i) => ({ valor: i, rotulo: k.nome }))} />
          <Seletor ref={linha(9)} nome="Capô" valor={v.capo} aoNavegar={navegar(9)} aoMudar={(i) => mudar({ capo: i })}
            opcoes={CAPOS.map((c, i) => ({ valor: i, rotulo: c.nome }))} />
          <Seletor ref={linha(10)} nome="Adesivo" valor={v.adesivo} aoNavegar={navegar(10)} aoMudar={(i) => mudar({ adesivo: i, equipe: -1 })}
            opcoes={ADESIVOS.map((a, i) => ({ valor: i, rotulo: a.nome }))} dica="Na cor do detalhe (as chamas têm as delas)" />
          <Seletor ref={linha(11)} nome="Número" valor={(NUMEROS as readonly number[]).includes(v.numero) ? v.numero : 0} aoNavegar={navegar(11)} aoMudar={(n) => mudar({ numero: n })}
            classeOpcao="min-w-8 justify-center"
            opcoes={NUMEROS.map((n) => ({ valor: n as number, rotulo: n ? String(n) : "Sem" }))} />
          <button
            ref={pronto}
            type="button"
            onClick={aoFechar}
            onKeyDown={(ev) => { if (ev.key === "ArrowUp") { ev.preventDefault(); linhas.current[11]?.focus() } }}
            className={cn("mt-2 rounded-xl bg-red-600 px-5 py-2.5 font-display font-bold text-white outline-none ring-offset-2 ring-offset-background hover:bg-red-500 focus:ring-4 focus:ring-red-400")}
          >
            PRONTO <span className="ml-2 text-[12px] font-normal text-white/80">Enter · fica salvo</span>
          </button>
        </div>
      </div>
    </Janela>
  )
}
