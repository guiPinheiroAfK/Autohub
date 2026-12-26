import { sql } from "../db/client.ts"
import { FANTASMA, type RepoV4, SALA, SORTEIO, rotasV4 } from "./autodash-v4.ts"
import { type Pacote, type RepoProgresso, rotasProgressoV4 } from "./autodash-v4-progresso.ts"

/** As rotas da V4 com o banco de verdade (Neon). Tabelas das migrações v9 e v10. */
export function repoNeon(): RepoV4 {
  return {
    async salvarFantasma(f) {
      const linhas = await sql`
        INSERT INTO autodash_v4_fantasmas (codigo, nome, fisica, pista, carro, tempo_ms, dados)
        VALUES (${f.codigo}, ${f.nome}, ${f.fisica}, ${f.pista}, ${f.carro}, ${f.tempoMs}, ${f.dados})
        ON CONFLICT (codigo) DO NOTHING
        RETURNING codigo
      `
      return linhas.length > 0
    },
    async lerFantasma(codigo) {
      const [f] = await sql`
        SELECT codigo, nome, fisica, pista, carro, tempo_ms, dados, criado_em
        FROM autodash_v4_fantasmas WHERE codigo = ${codigo}
      `
      if (!f) return null
      return {
        codigo: f.codigo, nome: f.nome, fisica: f.fisica, pista: f.pista, carro: f.carro,
        tempoMs: f.tempo_ms, dados: f.dados, criadoEm: new Date(f.criado_em).toISOString(),
      }
    },
    async limparFantasmas() {
      await sql`DELETE FROM autodash_v4_fantasmas WHERE criado_em < now() - make_interval(days => ${FANTASMA.dias})`
    },
    async limparSalas() {
      await sql`DELETE FROM autodash_v4_salas WHERE criado_em < now() - interval '2 hours'`
    },
    async criarSala(s) {
      const linhas = await sql`
        INSERT INTO autodash_v4_salas (code, host_id, fisica, pista, voltas)
        VALUES (${s.code}, ${s.hostId}, ${s.fisica}, ${s.pista}, ${s.voltas})
        ON CONFLICT (code) DO NOTHING
        RETURNING code
      `
      return linhas.length > 0
    },
    async lerSala(code) {
      const [s] = await sql`SELECT code, host_id, fisica, pista, voltas FROM autodash_v4_salas WHERE code = ${code}`
      return s ? { code: s.code, hostId: s.host_id, fisica: s.fisica, pista: s.pista, voltas: s.voltas } : null
    },
    async contarConvidados(code, exceto) {
      const [{ n }] = await sql`
        SELECT COUNT(*)::int AS n FROM autodash_v4_sinais
        WHERE code = ${code} AND peer_id <> ${exceto} AND oferta IS NOT NULL
          AND criado_em > now() - make_interval(secs => ${SALA.ofertaVale})
      `
      return n
    },
    async gravarOferta(code, peerId, nome, oferta) {
      await sql`
        INSERT INTO autodash_v4_sinais (code, peer_id, nome, oferta)
        VALUES (${code}, ${peerId}, ${nome}, ${oferta})
        ON CONFLICT (code, peer_id) DO UPDATE SET nome = EXCLUDED.nome, oferta = EXCLUDED.oferta, resposta = NULL, criado_em = now()
      `
    },
    async ofertasPendentes(code) {
      const linhas = await sql`
        SELECT peer_id, nome, oferta FROM autodash_v4_sinais
        WHERE code = ${code} AND oferta IS NOT NULL AND resposta IS NULL
          AND criado_em > now() - make_interval(secs => ${SALA.ofertaVale})
        ORDER BY criado_em ASC
      `
      return linhas.map((l: Record<string, string>) => ({ peerId: l.peer_id, nome: l.nome, oferta: l.oferta }))
    },
    async gravarResposta(code, peerId, resposta) {
      const linhas = await sql`
        UPDATE autodash_v4_sinais SET resposta = ${resposta}
        WHERE code = ${code} AND peer_id = ${peerId} AND oferta IS NOT NULL
        RETURNING peer_id
      `
      return linhas.length > 0
    },
    async tirarResposta(code, peerId) {
      // lê e apaga de uma vez: oferta e resposta levam o IP, e a linha segurava a vaga
      const [l] = await sql`
        DELETE FROM autodash_v4_sinais
        WHERE code = ${code} AND peer_id = ${peerId} AND resposta IS NOT NULL
        RETURNING resposta
      `
      return l?.resposta ?? null
    },
    async fecharSala(code) {
      await sql`DELETE FROM autodash_v4_salas WHERE code = ${code}`
    },
    async salaDeSorteio(fisica) {
      const [s] = await sql`
        SELECT code FROM autodash_v4_salas
        WHERE pista = ${SORTEIO.pista} AND fisica = ${fisica}
          AND criado_em > now() - make_interval(secs => ${SORTEIO.vale})
        ORDER BY criado_em ASC LIMIT 1
      `
      return s?.code ?? null
    },
  }
}

export const autodashV4Routes = rotasV4(repoNeon())

/** O progresso da conta (migração v11): uma linha por usuário. */
export function repoProgressoNeon(): RepoProgresso {
  return {
    async ler(usuario) {
      const [l] = await sql`SELECT dados, atualizado_em FROM autodash_v4_progresso WHERE usuario_id = ${usuario}`
      return l ? { dados: l.dados as Pacote, atualizadoEm: new Date(l.atualizado_em).toISOString() } : null
    },
    async gravar(usuario, dados) {
      const [l] = await sql`
        INSERT INTO autodash_v4_progresso (usuario_id, dados, atualizado_em)
        VALUES (${usuario}, ${JSON.stringify(dados)}::jsonb, now())
        ON CONFLICT (usuario_id) DO UPDATE SET dados = EXCLUDED.dados, atualizado_em = now()
        RETURNING atualizado_em
      `
      return new Date(l.atualizado_em).toISOString()
    },
  }
}

/** Montadas no grupo com login (app.ts). */
export const progressoV4Routes = rotasProgressoV4(repoProgressoNeon())
