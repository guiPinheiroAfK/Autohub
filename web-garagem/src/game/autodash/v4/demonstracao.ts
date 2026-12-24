/**
 * A demonstração do bot (dono, 24/12: "cria ai um atalho para um bot jogar e mostrar tudo que foi
 * feito, testar, comparar tempos, animações, enfim, tudo"). F9, ou o menu de pausa, na pista
 * livre: o bot pega o carro, faz uma volta de aquecimento e depois as voltas lançadas que valem a
 * comparação (sem nada, com o DRS e, no híbrido, com o motor elétrico). Depois para na reta e o
 * carro quebra de propósito para o guincho buscar; por fim, passa por todas as cenas da vitrine
 * (F8). No fim, o quadro com os tempos fica na tela até o F9. Nenhuma volta vale recorde.
 *
 * O piloto é o dos rivais (piloto.ts) com o perfil só do pneu (linha.ts `semMotor`): pé no fundo
 * até a freada, então o que o DRS e o híbrido dão aparece no tempo e na velocidade de reta.
 * O tanque volta para os mesmos litros em cada linha: o peso não muda a comparação.
 */
import { type Carro, type Comando, velocidade } from "./carro"
import type { Dano } from "./dano"
import { novoDano } from "./dano"
import { linhaGuardada, perfil } from "./linha"
import type { Mundo } from "./mundo"
import { comandar, type Piloto } from "./piloto"
import { type Pista, pontoLateral, projetar } from "./pista"

export type EtapaDemo = "aquecer" | "base" | "drs" | "hibrido" | "parar" | "guincho" | "animacoes" | "fim"

export const NOME_ETAPA: Record<EtapaDemo, string> = {
  aquecer: "Volta de aquecimento",
  base: "Volta lançada sem nada",
  drs: "Volta lançada com o DRS",
  hibrido: "Volta lançada com o híbrido",
  parar: "Parando na pista",
  guincho: "O guincho vem buscar",
  animacoes: "As animações (vitrine)",
  fim: "Pronto",
}

export const DEMO = {
  /** Fração do pneu que o piloto usa (os rivais andam entre 0,88 e 0,95). */
  fator: 0.9,
  /** m antes da linha onde o carro começa, parado. */
  recuo: 600,
  /** Litros no tanque a cada linha (só com a regra do combustível). */
  litros: 25,
  /** m/s abaixo do qual o carro parado quebra. */
  parado: 1,
  /** s de cada cena da vitrine, e das que têm a parada inteira ou a capotagem. */
  cena: 9, cenaLonga: 17,
  longas: ["box", "pneus", "abastece", "capotar"] as readonly string[],
} as const

export interface VoltaDemo { etapa: EtapaDemo; tempo: number; vmax: number }

export interface Demonstracao {
  etapas: EtapaDemo[]
  k: number
  /** Relógio do mundo no começo da volta medida (a linha), ou null antes dela. */
  inicio: number | null
  vmax: number
  voltas: VoltaDemo[]
  sAntes: number
  piloto: Piloto
  /** O carro tinha dano antes: sem ele, o dano some de novo no fim. */
  comDano: boolean
  guincho: { quebrou: number | null; chegou: number | null; levou: number | null; posto: number | null }
  /** A cena da vitrine e os segundos nela. */
  cena: number
  naCena: number
  nCenas: number
  /** Litros de antes (devolvidos no fim). */
  litrosAntes: number | undefined
}

export const etapaDe = (d: Demonstracao): EtapaDemo => d.etapas[Math.min(d.k, d.etapas.length - 1)]

/** O plano para este carro nesta pista: o DRS só com zona, o híbrido só no híbrido, a vitrine só com box. */
export function planoDaDemo(temZona: boolean, hibrido: boolean, temBox: boolean): EtapaDemo[] {
  return ["aquecer", "base", ...(temZona ? ["drs" as const] : []), ...(hibrido ? ["hibrido" as const] : []), "parar", "guincho", ...(temBox ? ["animacoes" as const] : []), "fim"]
}

/** Começa: o carro vai para a linha de corrida, `recuo` m antes da largada, parado. */
export function novaDemonstracao(w: Mundo, p: Pista, plano: EtapaDemo[], nCenas: number): Demonstracao {
  const c = w.carro, t = linhaGuardada(p)
  const i = ((Math.round((p.comprimento - DEMO.recuo) / (p.comprimento / p.n)) % p.n) + p.n) % p.n
  const q = pontoLateral(p, i, t.n[i])
  c.x = q.x; c.y = q.y; c.psi = p.rumo[i]; c.vx = 0; c.vy = 0; c.r = 0; c.delta = 0
  w.proj = projetar(p, c.x, c.y, i)
  w.voltaIni = null
  const v = perfil(t, c.def, { fator: DEMO.fator, semMotor: true })
  return {
    etapas: plano, k: 0, inicio: null, vmax: 0, voltas: [], sAntes: w.proj.s,
    piloto: { trajeto: t, alvo: (_, j) => v[j] },
    comDano: !!c.dano,
    guincho: { quebrou: null, chegou: null, levou: null, posto: null },
    cena: 0, naCena: 0, nCenas,
    litrosAntes: c.combustivel,
  }
}

const SOLTO: Comando = { volante: 0, angulo: 0, gas: 0, freio: 0, mao: false }

/** Quebra o carro de propósito (dano.ts `destruido`): o guincho vem sozinho. */
export function quebrar(c: Carro): Dano {
  const d = (c.dano ??= novoDano())
  d.frente = d.traseira = d.esquerda = d.direita = 1
  return d
}

/**
 * Um passo de 240 Hz nas etapas em que o bot dirige: mede a volta, passa de etapa na linha e
 * devolve o comando. `querDRS` diz ao jogo para pedir a asa (a regra vira livre).
 */
export function passoDaDemo(d: Demonstracao, w: Mundo, L: number): Comando {
  const c = w.carro, e = etapaDe(d), v = velocidade(c)
  if (e === "aquecer" || e === "base" || e === "drs" || e === "hibrido") {
    const cruzou = w.proj.s < d.sAntes - L / 2
    d.sAntes = w.proj.s
    if (cruzou) {
      if (d.inicio !== null) d.voltas.push({ etapa: e, tempo: w.t - d.inicio, vmax: d.vmax })
      if (d.inicio !== null || e === "aquecer") d.k++
      d.inicio = w.t; d.vmax = 0
      if (c.combustivel !== undefined) c.combustivel = DEMO.litros
    }
    d.vmax = Math.max(d.vmax, v)
    const agora = etapaDe(d)
    if (agora === "parar") return { ...comandar(w, d.piloto), gas: 0, freio: 1 }
    const cmd = comandar(w, d.piloto)
    return agora === "hibrido" ? { ...cmd, ers: true } : cmd
  }
  if (e === "parar") {
    if (v < DEMO.parado) { quebrar(c); d.guincho.quebrou = w.t; d.k++; return SOLTO }
    return { ...comandar(w, d.piloto), gas: 0, freio: 1 }
  }
  return SOLTO
}

export const querDRS = (d: Demonstracao | null) => !!d && etapaDe(d) === "drs"

/** O guincho visto do jogo: a fase dele na tela e se o carro já voltou (o reviver do treino). */
export function passoDoGuincho(d: Demonstracao, fase: string | null, voltou: boolean, t: number) {
  const g = d.guincho
  if (g.quebrou === null || etapaDe(d) !== "guincho") return
  const dt = t - g.quebrou
  if (g.chegou === null && (fase === "carregando" || fase === "levando" || fase === "posto")) g.chegou = dt
  if (g.levou === null && (fase === "levando" || fase === "posto")) g.levou = dt
  if (voltou && dt > 1) { g.posto = dt; d.k++ }
}

/** A vitrine: troca de cena no tempo; devolve a cena a mostrar, ou null quando acabou. */
export function passoDaVitrine(d: Demonstracao, dt: number, idDaCena: (k: number) => string): number | null {
  d.naCena += dt
  const dura = DEMO.longas.includes(idDaCena(d.cena)) ? DEMO.cenaLonga : DEMO.cena
  if (d.naCena >= dura) { d.cena++; d.naCena = 0 }
  if (d.cena >= d.nCenas) { d.k++; return null }
  return d.cena
}

/** Devolve o carro como era: sem dano se não tinha, e os litros de antes. */
export function devolver(d: Demonstracao, c: Carro) {
  if (!d.comDano) c.dano = undefined
  if (d.litrosAntes !== undefined) c.combustivel = d.litrosAntes
}

// ── o quadro ────────────────────────────────────────────────────────────────

const relogio = (s: number) => {
  const m = Math.floor(s / 60), r = s - m * 60
  return `${m}:${r.toFixed(3).padStart(6, "0")}`.replace(".", ",")
}
const kmh = (v: number) => Math.round(v * 3.6)
const sinal = (x: number, casas: number) => `${x > 0 ? "+" : x < 0 ? "−" : "±"}${Math.abs(x).toFixed(casas).replace(".", ",")}`

/** As linhas do quadro: as voltas medidas (comparadas com a sem nada) e o guincho. */
export function linhasDaDemo(d: Demonstracao): string[] {
  const l: string[] = [], base = d.voltas.find((v) => v.etapa === "base")
  for (const v of d.voltas) {
    const nome = v.etapa === "base" ? "Sem nada" : v.etapa === "drs" ? "Com DRS" : "Com híbrido"
    const dif = base && v !== base ? ` (${sinal(v.tempo - base.tempo, 3)} s · ${sinal(kmh(v.vmax) - kmh(base.vmax), 0)} km/h)` : ""
    l.push(`${nome}: ${relogio(v.tempo)} · máx ${kmh(v.vmax)} km/h${dif}`)
  }
  const g = d.guincho
  if (g.quebrou !== null) {
    const s = (x: number | null) => (x === null ? "…" : `${x.toFixed(1).replace(".", ",")} s`)
    l.push(`Guincho: chegou ${s(g.chegou)} · levou ${s(g.levou)} · no posto ${s(g.posto)}`)
  }
  if (etapaDe(d) === "fim" && d.etapas.includes("animacoes")) l.push(`Vitrine: ${d.nCenas} cenas`)
  return l
}

/** O painel, no lugar do da bancada (à esquerda, embaixo dos setores). */
export function desenharDemonstracao(x: CanvasRenderingContext2D, H: number, d: Demonstracao, t: number, v: number, drs: boolean) {
  const s = H / 540, larg = 360, x0 = 12, y0 = 160
  const e = etapaDe(d), linhas = linhasDaDemo(d)
  const passo = Math.min(d.k + 1, d.etapas.length)
  let agora = ""
  if (d.inicio !== null && (e === "base" || e === "drs" || e === "hibrido")) agora = `${relogio(t - d.inicio)} · ${kmh(v)} km/h${drs ? " · DRS aberta" : ""}`
  else if (e === "aquecer") agora = `${kmh(v)} km/h · esquentando os pneus até a linha`
  else if (e === "guincho" && d.guincho.quebrou !== null) agora = `${(t - d.guincho.quebrou).toFixed(0)} s desde a quebra`
  else if (e === "fim") agora = "O carro é seu de novo · F9 fecha o quadro"
  const alto = 46 + (agora ? 16 : 0) + linhas.length * 15 + 26
  x.save(); x.scale(s, s)
  x.fillStyle = "rgba(10,12,18,.84)"; x.fillRect(x0, y0, larg, alto)
  x.strokeStyle = "#38bdf8"; x.lineWidth = 1; x.strokeRect(x0 + 0.5, y0 + 0.5, larg - 1, alto - 1)
  x.textAlign = "left"; x.textBaseline = "alphabetic"
  x.fillStyle = "#38bdf8"; x.font = "bold 13px system-ui"; x.fillText("DEMONSTRAÇÃO DO BOT · F9 encerra", x0 + 10, y0 + 20)
  x.fillStyle = "#e5e7eb"; x.font = "bold 12px system-ui"; x.fillText(`${passo}/${d.etapas.length} · ${NOME_ETAPA[e]}`, x0 + 10, y0 + 38)
  let y = y0 + 38
  x.font = "11px system-ui"
  if (agora) { y += 16; x.fillStyle = "#fbbf24"; x.fillText(agora, x0 + 10, y, larg - 20) }
  y += 6
  x.fillStyle = "#93c5fd"
  for (const li of linhas) { y += 15; x.fillText(li, x0 + 10, y, larg - 20) }
  x.fillStyle = "rgba(229,231,235,.55)"; x.font = "10px system-ui"
  x.fillText("O mesmo piloto em todas: pé no fundo até a freada. Não vale recorde.", x0 + 10, y0 + alto - 8, larg - 20)
  x.restore()
}

/** Uma faixa embaixo da vitrine: a etapa e o que já saiu. */
export function faixaDaVitrine(x: CanvasRenderingContext2D, d: Demonstracao) {
  const W = x.canvas.width, H = x.canvas.height, e = Math.max(1, H / 720)
  x.save()
  x.fillStyle = "rgba(10,12,16,0.72)"; x.fillRect(16 * e, H - 46 * e, Math.min(W - 32 * e, 760 * e), 30 * e)
  x.fillStyle = "#38bdf8"; x.font = `700 ${14 * e}px system-ui, sans-serif`; x.textBaseline = "middle"
  x.fillText(`Demonstração ${Math.min(d.k + 1, d.etapas.length)}/${d.etapas.length} · cena ${d.cena + 1} de ${d.nCenas} · F9 encerra`, 28 * e, H - 31 * e)
  x.restore()
}
