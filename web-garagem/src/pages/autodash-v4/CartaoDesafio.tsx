import { useEffect, useRef, useState } from "react"
import { type Desafio, abrir, desafioNoEndereco } from "@/game/autodash/v4/online/fantasma-amigo"
import { formatar } from "@/game/autodash/v4/hud"
import { Janela } from "./Janela"

/**
 * Desafio que veio no endereço (`?desafio=CODIGO` ou `#d=...`, E1): abre por cima do lobby
 * um cartão "fulano te desafiou" com ACEITAR. Link estragado, de outra física ou sem API
 * mostra o motivo e fica no lobby. Sem desafio no endereço, não desenha nada.
 */
export function CartaoDesafio({ aoAceitar }: { aoAceitar: (d: Desafio) => void }) {
  // lido uma vez só: o efeito apaga o desafio do endereço e, no modo estrito, roda duas vezes
  const [no] = useState(() => desafioNoEndereco(location.search, location.hash))
  const [estado, setEstado] = useState<{ tipo: "abrindo" } | { tipo: "pronto"; d: Desafio } | { tipo: "erro"; erro: string } | null>(() =>
    no ? { tipo: "abrindo" } : null)
  const aceitar = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!no) return
    // o endereço volta a ser o do lobby: recarregar não reabre o desafio
    history.replaceState(history.state, "", location.pathname)
    let vivo = true
    void abrir(no).then((r) => { if (vivo) setEstado(r.ok ? { tipo: "pronto", d: r.desafio } : { tipo: "erro", erro: r.erro }) })
    return () => { vivo = false }
  }, [no])
  useEffect(() => { if (estado?.tipo === "pronto") aceitar.current?.focus() }, [estado])

  if (!estado) return null
  const fechar = () => setEstado(null)
  return (
    <Janela titulo={estado.tipo === "pronto" ? `${estado.d.nome} te desafiou` : "Desafio de amigo"} aoFechar={fechar} className="w-[min(92vw,420px)]">
      {estado.tipo === "abrindo" && <p className="text-sm text-muted-foreground">Abrindo o desafio…</p>}
      {estado.tipo === "erro" && (
        <div className="space-y-3 text-sm">
          <p>{estado.erro}</p>
          <button type="button" onClick={fechar} className="rounded-lg bg-surface-2 px-3 py-1.5 outline-none focus-visible:ring-2 focus-visible:ring-red-500">Ir para o lobby</button>
        </div>
      )}
      {estado.tipo === "pronto" && (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            {estado.d.pista.nome} · {estado.d.carro.nome}{estado.d.acerto !== estado.d.carro.acertos[0] ? ` · ${estado.d.acerto.nome}` : ""}
          </p>
          <p className="font-mono text-2xl font-bold">Tempo a bater: {formatar(estado.d.tempo)}</p>
          <p className="text-[12px] text-muted-foreground">O fantasma dele corre com você e o delta mostra onde se ganha ou perde. Seus recordes continuam seus.</p>
          <div className="flex items-center gap-3">
            <button ref={aceitar} type="button" onClick={() => aoAceitar(estado.d)}
              className="rounded-lg bg-red-600 px-5 py-2 font-display font-bold text-white outline-none hover:bg-red-500 focus-visible:ring-2 focus-visible:ring-red-300">
              ACEITAR <kbd className="ml-1 font-mono text-[11px] opacity-80">Enter</kbd>
            </button>
            <button type="button" onClick={fechar} className="rounded-lg px-3 py-1.5 text-sm text-muted-foreground outline-none hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-red-500">Ir para o lobby</button>
          </div>
        </div>
      )}
    </Janela>
  )
}
