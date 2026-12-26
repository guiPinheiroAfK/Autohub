import { useEffect, useMemo, useRef } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { CARROS, type Classe, PICAPE, nomeDaClasse } from "@/game/autodash/v4/carros"
import { hex } from "@/game/autodash/v4/lobby"
import { PINTURAS, type VisualCarro, lerVisual } from "@/game/autodash/v4/visual"
import { cn } from "@/lib/utils"
import { vizinho } from "./linhas"
import { useMiniaturas } from "./useMiniaturas"

const ORDEM: Classe[] = ["rua", "gt", "prototipo"]
/** Os carros na ordem da fila: Rua, GT, Protótipo (← → anda por ela inteira); na Arrancada, a picape no fim. */
const FILA = ORDEM.flatMap((k) => CARROS.filter((c) => c.classe === k))
const COM_PICAPE = [...FILA, PICAPE]

interface Props { valor: string; visual: VisualCarro | null; comPicape: boolean; aoMudar: (id: string) => void }

/** A fila de carros do lobby: uma fileira que rola, cada carro com a foto e a cor que ele tem na garagem. */
export function FilaCarros({ valor, visual, comPicape, aoMudar }: Props) {
  const fila = comPicape ? COM_PICAPE : FILA
  // relidos a cada troca de carro, de cor e quando a garagem fecha (`visual` volta de null)
  const lista = useMemo(() => fila.map((carro) => ({ carro, visual: (carro.id === valor && visual) || lerVisual(carro.id) })), [fila, valor, visual])
  const foto = useMiniaturas(lista)
  const trilho = useRef<HTMLDivElement>(null), abriu = useRef(false)
  // o escolhido sempre à vista, sem mexer na rolagem da página
  useEffect(() => {
    const t = trilho.current, c = t?.querySelector<HTMLElement>('[aria-checked="true"]')
    if (t && c) t.scrollTo({ left: c.offsetLeft - (t.clientWidth - c.offsetWidth) / 2, behavior: abriu.current ? "smooth" : "instant" })
    abriu.current = true
  }, [valor, fila])
  const rolar = (d: number) => trilho.current?.scrollBy({ left: d * trilho.current.clientWidth * 0.7, behavior: "smooth" })

  return (
    <div className="relative min-w-0">
      <div
        ref={trilho}
        role="radiogroup" aria-label="Carro" tabIndex={0} data-linha
        onKeyDown={(ev) => { const c = vizinho(ev, fila, fila.find((x) => x.id === valor) ?? fila[0]); if (c) aoMudar(c.id) }}
        className="relative flex gap-2 overflow-x-auto rounded-xl p-1 outline-none [scrollbar-width:none] focus-visible:ring-2 focus-visible:ring-[#22e2ff] [&::-webkit-scrollbar]:hidden"
      >
        {lista.map(({ carro: c, visual: v }, i) => {
          const ativo = c.id === valor, url = foto(c.id)
          return (
            <button
              key={c.id} type="button" role="radio" aria-checked={ativo} tabIndex={-1}
              onClick={() => aoMudar(c.id)}
              className={cn(
                "relative flex w-[7.6rem] shrink-0 flex-col overflow-hidden rounded-lg border text-left",
                ativo ? "border-[#ff3fbf]! bg-gradient-to-b from-[#3a0b33]/90 to-[#12081c]/95 shadow-[0_0_16px_rgba(255,63,191,0.4)]" : "border-[#22e2ff]/15! bg-[#0d0a18]/85 hover:border-[#22e2ff]/45!",
                i > 0 && fila[i - 1].classe !== c.classe && "ml-3",
              )}
            >
              <span className="px-2 pt-1.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-white/55">{nomeDaClasse(c)}</span>
              <span className="flex h-[3.4rem] items-center justify-center">
                {url && <img src={url} alt="" className="h-full w-full object-contain" draggable={false} />}
              </span>
              <span className={cn("truncate px-2 pb-1.5 font-display text-[12px] font-bold italic tracking-wide", ativo ? "text-white" : "text-white/75")}>{c.nome}</span>
              <span className="absolute inset-x-0 bottom-0 h-0.5" style={{ background: hex((PINTURAS[v.pintura] ?? PINTURAS[0]).corpo) }} aria-hidden />
            </button>
          )
        })}
      </div>
      {([[-1, "left-0", ChevronLeft, "Carros anteriores"], [1, "right-0", ChevronRight, "Próximos carros"]] as const).map(([d, lado, Icone, nome]) => (
        <button
          key={d} type="button" tabIndex={-1} aria-label={nome} onClick={() => rolar(d)}
          className={cn("absolute top-1/2 hidden -translate-y-1/2 rounded-full bg-black/75 p-1.5 text-white ring-1 ring-white/20 hover:bg-[#ff3fbf]/70 lg:block", lado)}
        >
          <Icone className="size-4" />
        </button>
      ))}
    </div>
  )
}
