/**
 * Banco em memória para as rotas da V4 (routes/autodash-v4.ts): usado pelos testes e por um
 * servidor de teste local, que não têm o segredo do Neon. Não é usado pelo app.
 */
import type { FantasmaSalvo, RepoV4, Sala } from "../routes/autodash-v4.ts"
import type { Pacote, RepoProgresso } from "../routes/autodash-v4-progresso.ts"

interface Sinal { peerId: string; nome: string; oferta: string | null; resposta: string | null }

export function repoMemoria(): RepoV4 {
  const fantasmas = new Map<string, FantasmaSalvo>()
  const salas = new Map<string, Sala & { criada: number; sinais: Map<string, Sinal> }>()
  return {
    async salvarFantasma(f) {
      if (fantasmas.has(f.codigo)) return false
      fantasmas.set(f.codigo, { ...f, criadoEm: new Date().toISOString() })
      return true
    },
    async lerFantasma(codigo) {
      return fantasmas.get(codigo) ?? null
    },
    async limparSalas() {
      for (const [k, s] of salas) if (Date.now() - s.criada > 2 * 3600_000) salas.delete(k)
    },
    async criarSala(s) {
      if (salas.has(s.code)) return false
      salas.set(s.code, { ...s, criada: Date.now(), sinais: new Map() })
      return true
    },
    async lerSala(code) {
      const s = salas.get(code)
      return s ? { code: s.code, hostId: s.hostId, fisica: s.fisica, pista: s.pista, voltas: s.voltas } : null
    },
    async contarConvidados(code, exceto) {
      return [...(salas.get(code)?.sinais.keys() ?? [])].filter((p) => p !== exceto).length
    },
    async gravarOferta(code, peerId, nome, oferta) {
      salas.get(code)?.sinais.set(peerId, { peerId, nome, oferta, resposta: null })
    },
    async ofertasPendentes(code) {
      return [...(salas.get(code)?.sinais.values() ?? [])]
        .filter((s) => s.oferta !== null && s.resposta === null)
        .map((s) => ({ peerId: s.peerId, nome: s.nome, oferta: s.oferta! }))
    },
    async gravarResposta(code, peerId, resposta) {
      const s = salas.get(code)?.sinais.get(peerId)
      if (!s || s.oferta === null) return false
      s.resposta = resposta
      return true
    },
    async tirarResposta(code, peerId) {
      const s = salas.get(code)?.sinais.get(peerId)
      if (!s?.resposta) return null
      const r = s.resposta
      s.oferta = null; s.resposta = null
      return r
    },
    async fecharSala(code) {
      salas.delete(code)
    },
  }
}

/** O progresso da conta em memória (testes). */
export function repoProgressoMemoria(): RepoProgresso {
  const m = new Map<string, { dados: Pacote; atualizadoEm: string }>()
  return {
    async ler(u) { return m.get(u) ?? null },
    async gravar(u, dados) { const atualizadoEm = new Date().toISOString(); m.set(u, { dados, atualizadoEm }); return atualizadoEm },
  }
}
