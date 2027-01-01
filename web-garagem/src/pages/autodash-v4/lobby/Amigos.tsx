import { Link } from "react-router-dom"
import { Dices, KeyRound, Radio, Swords } from "lucide-react"
import { cn } from "@/lib/utils"
import { ROTULO_BLOCO } from "./modos"

const ITEM = "flex min-h-11 min-w-0 flex-col items-center justify-center rounded-lg bg-white/5 px-1 py-1.5 text-center outline-none ring-1 ring-inset ring-white/10 hover:bg-white/10 hover:ring-white/25 focus-visible:ring-2 focus-visible:ring-[#22e2ff]"

/**
 * Correr com os amigos: o sorteio (estudo 22: entra numa sala aberta ou cria e espera; pista e
 * carro sorteados), a sala ao vivo (criar ou entrar com a chave) e o desafio de fantasma.
 * Cada botão diz numa linha o que faz (estudo 20).
 */
export function Amigos({ conta, bloqueado }: { conta?: string | null; bloqueado?: boolean }) {
  // o modo desenvolvedor (Configurações) mexe no carro e no jogo: com ele ligado, nada de online
  if (bloqueado) {
    return (
      <section aria-label="Com amigos" className="rounded-xl border border-white/10 bg-[#121317]/80 p-2.5 backdrop-blur">
        <h2 className={cn(ROTULO_BLOCO, "mb-1.5 block")}>Com amigos</h2>
        <p className="px-0.5 text-[12px] text-white/60">O online está bloqueado no modo desenvolvedor. Desligue em Configurações → Desenvolvedor.</p>
      </section>
    )
  }
  return (
    <section aria-label="Com amigos" className="rounded-xl border border-white/10 bg-[#121317]/80 p-2.5 backdrop-blur">
      <h2 className={cn(ROTULO_BLOCO, "mb-1.5 block")}>Com amigos</h2>
      {/* duas colunas iguais (2 × 2): na coluna estreita do PC o terceiro de três era cortado */}
      <div className="grid grid-cols-2 gap-1.5">
        <Link to="/autodash/v4/sala?sorteio" className={cn(ITEM, "ring-white/20")}><Nome Icone={Dices}>Sorteio</Nome><Linha>pista e carro na sorte</Linha></Link>
        <Link to="/autodash/v4/sala" className={ITEM}><Nome Icone={Radio}>Criar sala</Nome><Linha>corrida ao vivo</Linha></Link>
        <Link to="/autodash/v4/sala?entrar" className={ITEM}><Nome Icone={KeyRound}>Entrar</Nome><Linha>com a chave</Linha></Link>
        <Link to="/autodash/v4/amigos" className={ITEM}><Nome Icone={Swords}>Desafiar</Nome><Linha>sua volta, por link</Linha></Link>
      </div>
      {conta && <p className="mt-1.5 px-0.5 text-[11px] text-white/55">{conta}</p>}
    </section>
  )
}

function Nome({ Icone, children }: { Icone: typeof Radio; children: string }) {
  return <span className="flex items-center gap-1 text-[12px] font-semibold text-white/90"><Icone className="size-3.5" />{children}</span>
}
const Linha = ({ children }: { children: string }) => <span className="text-[10px] leading-tight text-white/50">{children}</span>
