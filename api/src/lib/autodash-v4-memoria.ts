/**
 * Banco em memória para as rotas da V4 (routes/autodash-v4.ts): usado pelos testes e por um
 * servidor de teste local, que não têm o segredo do Neon. Não é usado pelo app.
 */
import { FANTASMA, type FantasmaSalvo, type RepoV4, SALA, SORTEIO, type Sala } from "../routes/autodash-v4.ts"
import type { Pacote, RepoProgresso } from "../routes/autodash-v4-progresso.ts"

interface Sinal { peerId: string; nome: string; oferta: string; resposta: string | null; em: number }

/** `agora`: o relógio (os testes adiantam). */
export function repoMemoria(agora: () => number = Date.now): RepoV4 {
  const vale = (s: Sinal) => agora() - s.em < SALA.ofertaVale * 1000
  const fantasmas = new Map<string, FantasmaSalvo>()
  const salas = new Map<string, Sala & { criada: number; sinais: Map<string, Sinal> }>()
  return {
    async salvarFantasma(f) {
      if (fantasmas.has(f.codigo)) return false
      fantasmas.set(f.codigo, { ...f, criadoEm: new Date(agora()).toISOString() })
      return true
    },
    async lerFantasma(codigo) {
      return fantasmas.get(codigo) ?? null
    },
    async limparFantasmas() {
      for (const [k, f] of fantasmas) if (agora() - Date.parse(f.criadoEm) > FANTASMA.dias * 86_400_000) fantasmas.delete(k)
    },
    async limparSalas() {
      for (const [k, s] of salas) if (agora() - s.criada > 2 * 3600_000) salas.delete(k)
    },
    async criarSala(s) {
      if (salas.has(s.code)) return false
      salas.set(s.code, { ...s, criada: agora(), sinais: new Map() })
      return true
    },
    async lerSala(code) {
      const s = salas.get(code)
      return s ? { code: s.code, hostId: s.hostId, fisica: s.fisica, pista: s.pista, voltas: s.voltas } : null
    },
    async contarConvidados(code, exceto) {
      return [...(salas.get(code)?.sinais.values() ?? [])].filter((s) => s.peerId !== exceto && vale(s)).length
    },
    async gravarOferta(code, peerId, nome, oferta) {
      salas.get(code)?.sinais.set(peerId, { peerId, nome, oferta, resposta: null, em: agora() })
    },
    async ofertasPendentes(code) {
      return [...(salas.get(code)?.sinais.values() ?? [])]
        .filter((s) => s.resposta === null && vale(s))
        .map((s) => ({ peerId: s.peerId, nome: s.nome, oferta: s.oferta }))
    },
    async gravarResposta(code, peerId, resposta) {
      const s = salas.get(code)?.sinais.get(peerId)
      if (!s) return false
      s.resposta = resposta
      return true
    },
    async tirarResposta(code, peerId) {
      const s = salas.get(code)?.sinais.get(peerId)
      if (!s?.resposta) return null
      salas.get(code)!.sinais.delete(peerId)
      return s.resposta
    },
    async fecharSala(code) {
      salas.delete(code)
    },
    async salaDeSorteio(fisica) {
      const abertas = [...salas.values()].filter((s) => s.pista === SORTEIO.pista && s.fisica === fisica && agora() - s.criada < SORTEIO.vale * 1000)
      abertas.sort((a, b) => a.criada - b.criada)
      return abertas[0]?.code ?? null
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
