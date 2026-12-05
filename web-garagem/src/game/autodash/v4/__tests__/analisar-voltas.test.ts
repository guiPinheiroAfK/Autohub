// Ferramenta, não teste: lê o arquivo que a tecla Y baixa e escreve um relatório das
// voltas do dono, curva por curva, contra o piloto automático no mesmo acerto.
// Só roda com o arquivo:  VOLTAS=caminho.json SAIDA=relatorio.md npx vitest run analisar-voltas
import { readFileSync, writeFileSync } from "node:fs"
import { describe, it } from "vitest"
import { ACERTOS } from "../acertos"
import { type CarroDef, HZ, deriva, fracaoDoLimite, velocidade } from "../carro"
import { novoMundo, passoMundo, piso } from "../mundo"
import { PASSO, PISTAS, type Pista, montarPista } from "../pista"
import { type Telemetria, type Volta, PASSO_TELEMETRIA, fecharVolta, gravar, novaTelemetria } from "../telemetria"
import { VENTO_PADRAO } from "../vento"
import { comandar, linhaDeCorrida, perfil } from "./pilotos"

interface Resumo { quando: string; sessao: string; ordem: number; pista: string; acerto: string; tempo: number; valida: boolean; grama: number; avisos: number }
interface Registro { pista: string; acerto: string; sequencial?: boolean; erros?: { s: number; erro: string }[]; volta: Volta }

/** Volta lançada do piloto automático (`fator` da aderência), gravada como a do jogo. */
export function voltaDoPiloto(p: Pista, def: CarroDef, fator: number): Volta {
  const t = linhaDeCorrida(p), v = perfil(t, def, { fator })
  const w = novoMundo(p, def); w.vento = VENTO_PADRAO
  const pil = { trajeto: t, alvo: (_: unknown, i: number) => v[i] }
  const tel: Telemetria = novaTelemetria()
  let linhas = 0
  for (let q = 0; q < 300 * HZ; q++) {
    const antes = w.voltaIni
    const cmd = comandar(w, pil)
    passoMundo(w, cmd)
    if (w.voltaIni !== antes) {
      linhas++
      if (linhas >= 2) fecharVolta(tel, w.ultima!, w.ultimaValida)
      else tel.atual = novaTelemetria().atual
      if (linhas >= 3) return tel.ultima!
      tel.idx = -1
    }
    if (w.voltaIni !== null) {
      const c = w.carro, tv = w.t - w.voltaIni
      const sv = w.proj.s > p.comprimento / 2 && tv < 3 ? 0 : w.proj.s
      const ch = piso(w)
      gravar(tel, {
        s: sv, kmh: velocidade(c) * 3.6, gas: cmd.gas, freio: cmd.freio, marcha: c.cambio.marcha, derivaGraus: Math.abs(deriva(c)) * 180 / Math.PI,
        volante: cmd.volante, roda: fracaoDoLimite(c), usoF: c.usoF, usoR: c.usoR, t: tv, lado: w.proj.lado,
        chao: ch.brita > 0 ? 3 : ch.grama > 0 ? 2 : ch.zebra > 0 ? 1 : 0,
      })
    }
  }
  throw new Error("o piloto não fechou a volta")
}

const f1 = (x: number) => x.toFixed(1).replace(".", ",")
const f2 = (x: number) => x.toFixed(2).replace(".", ",")
const sinal = (x: number, f = f1) => (x > 0 ? "+" : "") + f(x)
const media = (l: number[]) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : NaN)
const desvio = (l: number[]) => { const m = media(l); return Math.sqrt(media(l.map((x) => (x - m) ** 2))) }

interface Trecho { nome: string; ini: number; fim: number; lado: number }
interface Medida {
  tempo: number; vEntra: number; vMin: number; ondeMin: number; vSai: number; freada: number | null
  volante: number; roda: number; usoF: number; usoR: number; deriva: number; fora: number; ladoApice: number
  frenteM: number; trasM: number
}

/** O que a volta fez num trecho: de 60 m antes da entrada até 40 m depois da saída. */
function medir(v: Volta, tr: Trecho, N: number): Medida | null {
  const P = PASSO_TELEMETRIA, b = (s: number) => Math.max(0, Math.min(N - 1, Math.floor(s / P)))
  const a = b(tr.ini - 60), z = b(tr.fim + 40), e = b(tr.ini), sa = b(tr.fim), ap = b((tr.ini + tr.fim) / 2)
  if (!v.t || z <= a || !v.v[z]) return null
  let vMin = Infinity, ondeMin = 0, volante = 0, roda = 0, usoF = 0, usoR = 0, der = 0, fora = 0, frenteM = 0, trasM = 0
  for (let k = a; k <= z; k++) {
    if (v.v[k] < vMin) { vMin = v.v[k]; ondeMin = k * P - tr.ini }
    volante = Math.max(volante, Math.abs(v.volante?.[k] ?? 0))
    roda = Math.max(roda, Math.abs(v.roda?.[k] ?? 0))
    usoF = Math.max(usoF, v.usoF?.[k] ?? 0); usoR = Math.max(usoR, v.usoR?.[k] ?? 0)
    der = Math.max(der, v.deriva[k])
    if ((v.chao?.[k] ?? 0) >= 2) fora += P
    // frente no limite com a traseira folgada: a curva que "não vira"
    if ((v.usoF?.[k] ?? 0) >= 0.98 && (v.usoR?.[k] ?? 0) < 0.9) frenteM += P
    if (v.deriva[k] > 8) trasM += P
  }
  let freada: number | null = null
  for (let k = b(tr.ini - 200); k <= sa; k++) if (v.freio[k] > 0.2) { freada = tr.ini - k * P; break }
  return {
    tempo: v.t[z] - v.t[a], vEntra: v.v[e], vMin, ondeMin, vSai: v.v[z], freada,
    volante, roda, usoF, usoR, deriva: der, fora, ladoApice: (v.lado?.[ap] ?? 0) * Math.sign(tr.lado), frenteM, trasM,
  }
}

function diagnostico(m: Medida, r: Medida): string[] {
  const d: string[] = []
  if (m.fora > 0) d.push(`roda na grama ou brita por ${m.fora} m`)
  if (m.frenteM >= 10) d.push(`frente no limite e traseira folgada por ${m.frenteM} m (saiu de frente)`)
  if (m.trasM >= 10) d.push(`traseira escorregando >8° por ${m.trasM} m`)
  if (m.freada !== null && r.freada !== null) {
    if (m.freada > r.freada + 20) d.push(`freou ${Math.round(m.freada - r.freada)} m antes do piloto`)
    if (m.freada < r.freada - 15) d.push(`freou ${Math.round(r.freada - m.freada)} m depois do piloto`)
  }
  if (m.vEntra > r.vEntra + 8 && m.vMin < r.vMin - 3) d.push(`entrou ${Math.round(m.vEntra - r.vEntra)} km/h mais rápido e a mínima caiu (passou do limite na entrada)`)
  else if (m.vMin < r.vMin - 8) d.push(`mínima ${Math.round(r.vMin - m.vMin)} km/h abaixo do piloto (contornou devagar)`)
  if (m.vSai < r.vSai - 8) d.push(`saiu ${Math.round(r.vSai - m.vSai)} km/h mais lento (gás tarde ou carro torto na saída)`)
  if (m.ladoApice < r.ladoApice - 2.5) d.push(`longe da tangência (${f1(r.ladoApice - m.ladoApice)} m mais para fora)`)
  if (m.volante > 0.95 && m.roda < 0.8) d.push("volante no fundo com a roda longe do limite (pedindo mais do que dava?)")
  return d
}

describe.skipIf(!process.env.VOLTAS)("analisar voltas do dono", () => {
  it("escreve o relatório", () => {
    const dados = JSON.parse(readFileSync(process.env.VOLTAS!, "utf8")) as { voltas: Registro[]; salvoEm?: string; historico?: Resumo[] }
    const out: string[] = [`# Voltas do dono — ${dados.salvoEm ?? ""}`, ""]
    const grupos = new Map<string, Registro[]>()
    for (const r of dados.voltas) if (r.volta?.t) grupos.set(`${r.pista}|${r.acerto}`, [...(grupos.get(`${r.pista}|${r.acerto}`) ?? []), r])
    const resumo: string[] = ["| Pista | Acerto | Voltas | Válidas | Melhor | Média | Desvio | Piloto 88% / 92% | Roda na grama/brita (m/volta) | Saiu de frente (m/volta) |", "|---|---|---|---|---|---|---|---|---|---|"]
    for (const [chave, regs] of grupos) {
      const [pid, aid] = chave.split("|")
      const pd = PISTAS.find((q) => q.id === pid), ac = ACERTOS.find((q) => q.id === aid)
      if (!pd || !ac) continue
      const p = montarPista(pd)
      const ref = voltaDoPiloto(p, ac.def, 0.92), ref88 = voltaDoPiloto(p, ac.def, 0.88)
      const N = Math.min(...regs.map((r) => r.volta.v.length), ref.v.length)
      const trechos: Trecho[] = p.curvas.map((c) => ({ nome: c.nome, ini: c.ini * PASSO, fim: c.fim * PASSO, lado: c.lado }))
      const tempos = regs.map((r) => r.volta.tempo), validas = regs.filter((r) => r.volta.valida)
      const foraVolta = media(regs.map((r) => (r.volta.chao ?? []).filter((x) => x >= 2).length * PASSO_TELEMETRIA))
      const frenteVolta = media(regs.map((r) => trechos.reduce((s, tr) => s + (medir(r.volta, tr, N)?.frenteM ?? 0), 0)))
      resumo.push(`| ${pd.nome} | ${ac.nome} | ${regs.length} | ${validas.length} | ${f2(Math.min(...tempos))} | ${f2(media(tempos))} | ${f2(desvio(tempos))} | ${f2(ref88.tempo)} / ${f2(ref.tempo)} | ${Math.round(foraVolta)} | ${Math.round(frenteVolta)} |`)

      out.push(`## ${pd.nome} · ${ac.nome}`, "")
      out.push(`Piloto automático no mesmo acerto, com vento: ${f2(ref88.tempo)} s a 88% da aderência, ${f2(ref.tempo)} s a 92%. As comparações abaixo são contra o de 92%.`, "")
      regs.forEach((r, i) => {
        out.push(`- Volta ${i + 1}: **${f2(r.volta.tempo)} s**${r.volta.valida ? "" : " (inválida)"} · ${sinal(r.volta.tempo - ref.tempo, f2)} s do piloto · câmbio ${r.sequencial ? "sequencial" : "automático"}${r.erros?.length ? ` · avisos: ${r.erros.map((e) => `${e.erro} no metro ${e.s}`).join(", ")}` : ""}`)
      })
      out.push("")
      out.push("| Curva | Tempo no trecho (vs piloto) | Freada antes da entrada (piloto) | Entrada km/h (piloto) | Mínima km/h (piloto) | Saída km/h (piloto) | Volante máx | Roda/limite máx | Uso frente/trás máx | Deriva máx | O que aconteceu |", "|---|---|---|---|---|---|---|---|---|---|---|")
      for (const tr of trechos) {
        const r = medir(ref, tr, N)
        if (!r) continue
        regs.forEach((reg, i) => {
          const m = medir(reg.volta, tr, N)
          if (!m) return
          const fr = (x: number | null) => (x === null ? "—" : `${Math.round(x)} m`)
          out.push(`| ${i === 0 ? tr.nome : ""} v${i + 1} | ${f2(m.tempo)} s (${sinal(m.tempo - r.tempo, f2)}) | ${fr(m.freada)} (${fr(r.freada)}) | ${Math.round(m.vEntra)} (${Math.round(r.vEntra)}) | ${Math.round(m.vMin)} (${Math.round(r.vMin)}) | ${Math.round(m.vSai)} (${Math.round(r.vSai)}) | ${Math.round(m.volante * 100)}% | ${f2(m.roda)} | ${f2(m.usoF)} / ${f2(m.usoR)} | ${Math.round(m.deriva)}° | ${diagnostico(m, r).join("; ") || "—"} |`)
        })
      }
      // onde mais perdeu, somando as voltas
      const perda = trechos.map((tr) => {
        const r = medir(ref, tr, N)
        const l = regs.map((reg) => medir(reg.volta, tr, N)).filter((m): m is Medida => !!m && !!r)
        return { nome: tr.nome, s: r ? media(l.map((m) => m.tempo - r.tempo)) : 0 }
      }).sort((a, b) => b.s - a.s)
      out.push("", `Onde mais perdeu (média por volta): ${perda.slice(0, 3).map((x) => `${x.nome} ${sinal(x.s, f2)} s`).join(" · ")}`, "")
    }
    out.splice(2, 0, "## Resumo", "", ...resumo, "")
    // histórico geral: treino de cada acerto ao longo das visitas (efeito de aprendizado)
    const hist = dados.historico ?? []
    if (hist.length) {
      out.push("## Histórico geral (todas as visitas)", "", "Para separar \"o acerto é melhor\" de \"já treinei nele\": voltas de cada acerto na ordem em que foram feitas.", "")
      out.push("| Pista | Acerto | Voltas | Válidas | Melhor válida | Média das 3 primeiras | Média das 3 últimas | Grama média (m) |", "|---|---|---|---|---|---|---|---|")
      const porChave = new Map<string, Resumo[]>()
      for (const h of hist) porChave.set(`${h.pista}|${h.acerto}`, [...(porChave.get(`${h.pista}|${h.acerto}`) ?? []), h])
      for (const [k, l] of porChave) {
        const [pi, ai] = k.split("|"), val = l.filter((h) => h.valida).map((h) => h.tempo)
        const ts = l.map((h) => h.tempo)
        out.push(`| ${PISTAS.find((q) => q.id === pi)?.nome ?? pi} | ${ACERTOS.find((q) => q.id === ai)?.nome ?? ai} | ${l.length} | ${val.length} | ${val.length ? f2(Math.min(...val)) : "—"} | ${f2(media(ts.slice(0, 3)))} | ${f2(media(ts.slice(-3)))} | ${Math.round(media(l.map((h) => h.grama)))} |`)
      }
      out.push("", "Ordem das visitas:", "")
      for (const ses of [...new Set(hist.map((h) => h.sessao))]) {
        const l = hist.filter((h) => h.sessao === ses)
        out.push(`- ${ses.slice(0, 16).replace("T", " ")}: ${l.map((h) => `${ACERTOS.find((q) => q.id === h.acerto)?.nome ?? h.acerto} ${f2(h.tempo)}${h.valida ? "" : "*"}`).join(" → ")}`)
      }
      out.push("", "Voltas marcadas com * não valeram.", "")
    }
    writeFileSync(process.env.SAIDA ?? "relatorio-voltas.md", out.join("\n"))
  }, 600000)
})
