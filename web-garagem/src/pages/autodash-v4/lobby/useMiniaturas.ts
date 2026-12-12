import { useEffect, useState } from "react"
import type { CarroV4 } from "@/game/autodash/v4/carros"
import type { VisualCarro } from "@/game/autodash/v4/visual"

/** As fotos já tiradas, pela receita: voltar ao lobby não fotografa de novo. */
const fotos = new Map<string, string>()
/** A última foto de cada carro: serve enquanto a da pintura nova não sai. */
const ultimas = new Map<string, string>()
const chaveDe = (id: string, v: VisualCarro) => `${id}|${JSON.stringify(v)}`

/**
 * A foto de cada carro com a pintura dele (miniaturas3d.ts). Só fotografa o que mudou, e
 * espera o jogador parar de mexer na cor. Sem WebGL os cartões ficam só com o nome.
 */
export function useMiniaturas(lista: readonly { carro: CarroV4; visual: VisualCarro }[]): (id: string) => string | undefined {
  const [, setN] = useState(0)
  const tudo = lista.map((x) => chaveDe(x.carro.id, x.visual)).join()
  useEffect(() => {
    const faltam = lista.map((x) => ({ id: x.carro.id, chave: chaveDe(x.carro.id, x.visual), def: x.carro.def, visual: x.visual })).filter((p) => {
      const ja = fotos.get(p.chave)
      if (ja) ultimas.set(p.id, ja)
      return !ja
    })
    setN((n) => n + 1)
    if (!faltam.length) return
    let parar: (() => void) | null = null, vivo = true
    const id = setTimeout(() => {
      import("@/game/autodash/v4/miniaturas3d").then(({ fotografar }) => {
        if (vivo) parar = fotografar(faltam, (p, url) => { fotos.set(p.chave, url); ultimas.set(p.id, url); setN((n) => n + 1) })
      }).catch(() => { /* sem WebGL */ })
    }, 350)
    return () => { vivo = false; clearTimeout(id); parar?.() }
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- `tudo` já diz se alguma receita mudou
  }, [tudo])
  return (id) => ultimas.get(id)
}
