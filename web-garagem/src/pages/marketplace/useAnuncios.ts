import { useCallback, useEffect, useRef, useState } from "react"
import { api } from "@/lib/api/client"
import type { Anuncio } from "./types"
import { POR_PAGINA } from "./constants"

interface Filtros { q: string; categoria: string; condicao: string }

// Lista pública de anúncios: busca, filtros por categoria/condição e paginação
export function useAnuncios() {
  const [anuncios, setAnuncios] = useState<Anuncio[]>([])
  const [total, setTotal] = useState(0)
  const [pagina, setPagina] = useState(0)
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState<string | null>(null)

  const [busca, setBusca] = useState("")
  const [categFiltro, setCategFiltro] = useState("")
  const [condicaoFiltro, setCondicaoFiltro] = useState("")
  // filtros da última busca enviada (o texto digitado só vale depois do Enter)
  const aplicados = useRef<Filtros>({ q: "", categoria: "", condicao: "" })
  // descarta respostas velhas quando o usuário troca de filtro rápido
  const pedido = useRef(0)
  const [filtrosAtivos, setFiltrosAtivos] = useState(false)

  const carregar = useCallback((pg: number, f: Filtros = aplicados.current) => {
    aplicados.current = f
    setFiltrosAtivos(Boolean(f.q || f.categoria || f.condicao))
    const meu = ++pedido.current
    setLoading(true)
    setErro(null)
    const params = new URLSearchParams({
      limit: String(POR_PAGINA),
      offset: String(pg * POR_PAGINA),
      ...(f.q && { q: f.q }),
      ...(f.categoria && { categoria: f.categoria }),
      ...(f.condicao && { condicao: f.condicao }),
    })
    api.get<{ anuncios: Anuncio[]; total: number }>(`/api/marketplace?${params}`)
      .then(r => {
        if (meu !== pedido.current) return
        setAnuncios(r.anuncios ?? [])
        setTotal(r.total ?? 0)
        setPagina(pg)
      })
      .catch(e => { if (meu === pedido.current) setErro(e instanceof Error ? e.message : "Erro ao carregar anúncios") })
      .finally(() => { if (meu === pedido.current) setLoading(false) })
  }, [])

  useEffect(() => { carregar(0) }, [carregar])

  function handleBusca(e: React.FormEvent) {
    e.preventDefault()
    carregar(0, { ...aplicados.current, q: busca.trim() })
  }

  function handleFiltro(cat: string, cond: string) {
    setCategFiltro(cat)
    setCondicaoFiltro(cond)
    carregar(0, { ...aplicados.current, categoria: cat, condicao: cond })
  }

  /** Limpa busca e filtros. Antes o "Limpar" recarregava com o texto antigo da busca. */
  function limpar() {
    setBusca(""); setCategFiltro(""); setCondicaoFiltro("")
    carregar(0, { q: "", categoria: "", condicao: "" })
  }

  function irParaPagina(pg: number) {
    carregar(pg)
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  const recarregar = useCallback(() => carregar(pagina), [carregar, pagina])

  return {
    anuncios, setAnuncios, total, pagina, loading, erro,
    busca, setBusca, categFiltro, condicaoFiltro,
    handleBusca, handleFiltro, limpar, irParaPagina, recarregar,
    filtrando: filtrosAtivos,
  }
}
