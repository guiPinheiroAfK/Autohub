import { useCallback, useEffect, useState } from "react"
import { api } from "@/lib/api/client"
import { useAuth } from "@/context/AuthContext"
import type { Anuncio } from "./types"

// Anúncios do usuário logado (aba "Meus anúncios"): status, patrocínio e exclusão,
// e os anúncios em que ele já demonstrou interesse (um pedido só para a página toda).
export function useMeusAnuncios() {
  const { user } = useAuth()
  const [meusAnuncios, setMeusAnuncios] = useState<Anuncio[]>([])
  const [loadingMeus, setLoadingMeus] = useState(true)
  const [erroMeus, setErroMeus] = useState<string | null>(null)
  const [interesses, setInteresses] = useState<Set<string>>(new Set())

  const carregarMeus = useCallback(() => {
    setLoadingMeus(true)
    setErroMeus(null)
    api.get<{ anuncios: Anuncio[] }>("/api/marketplace/meus")
      .then(r => setMeusAnuncios(r.anuncios ?? []))
      .catch(e => setErroMeus(e instanceof Error ? e.message : "Erro ao carregar seus anúncios"))
      .finally(() => setLoadingMeus(false))
  }, [])

  useEffect(() => {
    if (!user) return
    carregarMeus()
    api.get<{ anuncios: string[] }>("/api/marketplace/meus-interesses")
      .then(r => setInteresses(new Set(r.anuncios)))
      .catch(() => { /* sem a lista, o botão só confere na hora de enviar (409) */ })
  }, [user, carregarMeus])

  async function handleStatusChange(id: string, status: string) {
    const antes = meusAnuncios
    setMeusAnuncios(prev => prev.map(a => a.id === id ? { ...a, status: status as Anuncio["status"] } : a))
    try {
      await api.patch(`/api/marketplace/${id}/status`, { status })
    } catch (e) {
      setMeusAnuncios(antes)
      alert(e instanceof Error ? e.message : "Erro ao mudar o status")
    }
  }

  async function handlePatrocinar(id: string) {
    try {
      const r = await api.post<{ patrocinado: boolean; patrocinado_ate: string }>(`/api/marketplace/${id}/patrocinar`, {})
      setMeusAnuncios(prev => prev.map(a => a.id === id ? { ...a, patrocinado: true, patrocinado_ate: r.patrocinado_ate } : a))
    } catch (e) {
      alert(e instanceof Error ? e.message : "Erro ao patrocinar")
    }
  }

  async function handleExcluir(id: string): Promise<boolean> {
    if (!confirm("Excluir este anúncio? Não dá para desfazer.")) return false
    try {
      await api.delete(`/api/marketplace/${id}`)
      setMeusAnuncios(prev => prev.filter(a => a.id !== id))
      return true
    } catch (e) {
      alert(e instanceof Error ? e.message : "Erro ao excluir")
      return false
    }
  }

  function marcarInteresse(id: string) {
    setInteresses(prev => new Set(prev).add(id))
  }

  return {
    meusAnuncios, loadingMeus, erroMeus, carregarMeus,
    handleStatusChange, handlePatrocinar, handleExcluir,
    interesses, marcarInteresse,
  }
}
