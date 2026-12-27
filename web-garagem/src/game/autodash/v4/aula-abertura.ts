// AutoDash V4 — a primeira aula, logo depois da abertura (dono, 27/12: "quando os carros entram
// naquela reta, poderia cair num tutorial? Depois do AUTODASH, dá um zoom e cai numa transição
// para você dirigindo o carro, meio que numa 'reta infinita' ensinando como vira, onde freia e
// onde acelera (até esse momento o carro vai estar acelerando sozinho), como troca de marcha, onde
// é embreagem [...] e aí cai em uma curva + linha do traçado ensinando como fazer, freio de mão
// [...] e aí ele já continua uma corrida a partir da penúltima volta e depois que finalizar vai
// pro lobby").
//
// Três partes: a RETA (uma avenida de Tóquio que não acaba: o carro volta para trás sem o jogador
// perceber), as CURVAS (a Curva do Ápice com o traçado na pista e o Grampo com o freio de mão) e a
// CORRIDA (Shibuya, contra o KITSUNE, o RAIJIN e o ONI do filme, já na penúltima volta). Cada passo
// espera o jogador fazer (com um "BOA!") e o Tab pula a parte. Este arquivo é só a conta (sem tela):
// o jogo (jogo-aula.ts) põe o carro, troca o câmbio e desenha (hud-aula.ts).
import { type Comando, velocidade } from "./carro"
import type { AcaoControle } from "./controles"
import type { Falta } from "./drift"
import type { Mundo } from "./mundo"
import { PASSO, type Pista, type PistaDef } from "./pista"

/**
 * A avenida da aula, de noite em Tóquio: a Avenida da Aula (a "reta infinita", ~870 m), a Curva do
 * Ápice (90°, raio de 40 m), a Rua do Grampo e o Grampo (180°, raio de 16 m), e a volta por trás.
 * Calçada larga (5 m de cada lado) e área de escape asfaltada nas curvas: quem erra não bate logo.
 */
export const PISTA_AULA: PistaDef = {
  id: "aula-toquio",
  nome: "Avenida da Aula",
  largura: 12,
  grama: 5,
  escapes: true,
  ambiente: "toquio",
  pecas: [
    { tipo: "reta", m: 0, livre: true, nome: "Avenida da Aula" },
    { tipo: "arco", raio: 40, graus: 90, nome: "Curva do Ápice" },
    { tipo: "reta", m: 240, nome: "Rua do Grampo" },
    { tipo: "arco", raio: 16, graus: 180, nome: "Grampo" },
    { tipo: "reta", m: 70 },
    { tipo: "arco", raio: 30, graus: -90, nome: "Curva da Ponte" },
    { tipo: "reta", m: 850, nome: "Avenida de Volta" },
    { tipo: "arco", raio: 30, graus: 90, nome: "Esquina do Retorno" },
    { tipo: "reta", m: 0, livre: true },
    { tipo: "arco", raio: 30, graus: 90, nome: "Esquina da Largada" },
  ],
}

export type Parte = "reta" | "curvas" | "corrida"
export const PARTES: readonly Parte[] = ["reta", "curvas", "corrida"]
export const NOME_PARTE: Record<Parte, string> = { reta: "A reta", curvas: "As curvas", corrida: "A corrida" }

export type IdPasso = "virar" | "frear" | "acelerar" | "subir" | "reduzir" | "embreagem" | "mao" | "curva" | "grampo"
/** O câmbio de cada passo: o automático, o sequencial, o manual com embreagem ou o que o jogador escolheu. */
export type CambioDoPasso = "auto" | "sequencial" | "embreagem" | "jogador"

export interface PassoDaAula {
  id: IdPasso
  parte: Parte
  /** A frase grande do que fazer. */
  titulo: string
  /** A linha de baixo (o porquê, curto). */
  linha: string
  /** Os comandos que o passo pede (o HUD mostra as teclas, botões ou toques; o toque pisca esses). */
  acoes: readonly AcaoControle[]
  cambio: CambioDoPasso
  /** O carro acelera sozinho (até o jogador aprender a frear). */
  sozinho?: boolean
}

export const PASSOS: readonly PassoDaAula[] = [
  { id: "virar", parte: "reta", titulo: "Vire para os dois lados", linha: "O carro acelera sozinho. Você só guia: um pouco para a esquerda, um pouco para a direita.", acoes: ["esq", "dir"], cambio: "auto", sozinho: true },
  { id: "frear", parte: "reta", titulo: "Freie antes da faixa", linha: "Pise no freio e chegue quase parado antes da faixa rosa.", acoes: ["freio"], cambio: "auto", sozinho: true },
  { id: "acelerar", parte: "reta", titulo: "Agora o gás é seu: acelere", linha: "Pé no fundo até passar de 90 km/h.", acoes: ["gas"], cambio: "auto" },
  { id: "subir", parte: "reta", titulo: "Suba uma marcha", linha: "No sequencial quem troca é você. Segure o gás e suba quando as luzes do giro acenderem.", acoes: ["gas", "sobe"], cambio: "sequencial" },
  { id: "reduzir", parte: "reta", titulo: "Reduza uma marcha", linha: "Tire o pé e desça uma. Reduzir segura o carro antes da curva.", acoes: ["reduz"], cambio: "sequencial" },
  { id: "embreagem", parte: "reta", titulo: "Segure a embreagem e troque", linha: "No manual com embreagem: com o gás, segure a embreagem, troque a marcha e solte.", acoes: ["gas", "embreagem", "sobe"], cambio: "embreagem" },
  { id: "mao", parte: "reta", titulo: "Puxe o freio de mão", linha: "Ele trava a traseira e faz o carro girar: é para curva bem fechada.", acoes: ["mao"], cambio: "jogador" },
  { id: "curva", parte: "curvas", titulo: "Faça a Curva do Ápice", linha: "Siga a linha: verde acelera, vermelho freia. Freie reto, vire, encoste no ápice e acelere na saída.", acoes: ["freio", "esq", "gas"], cambio: "jogador" },
  { id: "grampo", parte: "curvas", titulo: "Grampo: freio de mão", linha: "Freie forte, vire e dê um puxão no freio de mão no meio do grampo. Depois, acelere.", acoes: ["freio", "mao", "gas"], cambio: "jogador" },
]
export const indiceDoPasso = (id: IdPasso) => PASSOS.findIndex((p) => p.id === id)
const PRIMEIRO: Record<Parte, number> = { reta: 0, curvas: indiceDoPasso("curva"), corrida: PASSOS.length }

export const AULA = {
  /** km/h que o carro segura sozinho no começo da reta. */
  sozinhoKmh: 60,
  /** O volante que conta como virar (0..1) e os s que precisa segurar de cada lado. */
  volante: 0.3, segura: 0.3,
  /** A faixa da freada: m à frente do carro e a velocidade que conta como parado (km/h). */
  faixa: 110, parado: 20,
  /** km/h para passar a lição do gás. */
  acelerar: 90,
  /** Freio de mão: o mínimo de km/h e de s segurando. */
  maoKmh: 15, maoSegura: 0.15,
  /** s do "BOA!" e do "DE NOVO" antes de seguir. */
  boa: 1.3, denovo: 2.2,
  /** A reta infinita: onde o carro começa (m da linha), a folga antes do fim da avenida em que ele volta, e quanto volta. */
  reta: { inicio: 25, kmh: 50, folga: 300, volta: 520 },
  /** As curvas: m antes da entrada em que o carro começa, a velocidade, e quantos m depois da saída a lição acaba. */
  curva: { antes: 230, kmh: 105 }, grampo: { antes: 150, kmh: 80 }, depois: 35,
  /** A entrada vale até esta fração acima da velocidade do traçado no ápice (× perfil). */
  folgaEntrada: 1.35,
  /** A placa do treinador: m/s² de freada que ele conta e m de reação (o "FREIE AGORA" na hora certa para quem vem). */
  desacelera: 8, reacao: 12,
  /** A corrida: as voltas no painel (a primeira já "foi"; corre-se a penúltima e a última). */
  voltas: 3, base: 1,
} as const

export type FaseAula = "fazendo" | "boa" | "denovo"

/** Onde estão (em m andados desde a posição do começo) a freada, a entrada, o ápice, a saída e o fim da lição de curva. */
export interface PontosDaCurva { /** Onde o traçado começa a pedir freada (o perfil da linha). */ freia: number; vira: number; apice: number; sai: number; fim: number; maxKmh: number }

export interface Aula {
  passo: number
  fase: FaseAula
  /** Relógio do mundo em que a fase começou. */
  desde: number
  tentativa: number
  motivo: string | null
  /** s virando para a esquerda e para a direita; s puxando o freio de mão. */
  esq: number; dir: number; mao: number
  /** A marcha no começo do passo (as lições de câmbio comparam com ela) e se a embreagem desceu. */
  marcha0: number; embreou: boolean
  /** Onde fica a faixa da freada (m da pista), na lição da freada. */
  faixa: number | null
  /** As curvas: metros andados desde a posição, o s de antes, os pontos e o que se mediu. */
  andou: number; ultimoS: number; pontos: PontosDaCurva | null; entrada: number | null; usouMao: boolean
}

export const novaAula = (parte: Parte = "reta", t = 0): Aula => ({
  passo: PRIMEIRO[parte], fase: "fazendo", desde: t, tentativa: 1, motivo: null, esq: 0, dir: 0, mao: 0,
  marcha0: 1, embreou: false, faixa: null, andou: 0, ultimoS: 0, pontos: null, entrada: null, usouMao: false,
})

export const passoAtual = (a: Aula): PassoDaAula | null => PASSOS[a.passo] ?? null
export const parteAtual = (a: Aula): Parte => passoAtual(a)?.parte ?? "corrida"
/** O carro acelera sozinho agora (o freio do jogador corta). */
export const sozinho = (a: Aula) => !!passoAtual(a)?.sozinho
/** Quantos passos já foram (a barra de progresso). */
export const feitos = (a: Aula) => Math.min(PASSOS.length, a.passo + (a.fase === "boa" ? 1 : 0))

/** O gás de quem acelera sozinho: segura `sozinhoKmh` sem trancos (o freio do jogador manda). */
export function gasSozinho(kmh: number): number {
  return Math.max(0, Math.min(1, 0.35 + (AULA.sozinhoKmh - kmh) * 0.08))
}

/** O que o jogo tem de fazer depois do passo da aula. */
export type PedidoDaAula = "nada" | "repor" | "corrida" | "cambio"

/** Começa o passo de agora: zera as medidas (a faixa da freada nasce `AULA.faixa` m à frente). */
export function comecarPasso(a: Aula, w: Mundo, t: number) {
  a.fase = "fazendo"; a.desde = t; a.motivo = null
  a.esq = 0; a.dir = 0; a.mao = 0; a.embreou = false
  a.marcha0 = w.carro.cambio.marcha
  a.faixa = passoAtual(a)?.id === "frear" ? (w.proj.s + AULA.faixa) % w.pista.comprimento : null
  // os pontos da curva são do jogo (jogo-aula.ts): ele os mede de onde o carro está agora
  a.andou = 0; a.ultimoS = w.proj.s; a.entrada = null; a.usouMao = false; a.pontos = null
}

/** A curva da lição de agora (nome em `pista.curvas`), ou null fora das curvas. */
export function curvaDoPasso(a: Aula): string | null {
  const id = passoAtual(a)?.id
  return id === "curva" ? "Curva do Ápice" : id === "grampo" ? "Grampo" : null
}

/**
 * Um passo de física da aula (240 Hz, sem criar nada). `cmd` é o comando que foi para o carro e
 * `falta`, o muro e o fora de agora (drift.ts faltaDe). Devolve o que o jogo faz: "repor" (o carro
 * volta para o começo da lição de curva), "cambio" (o passo novo pede outro câmbio), "corrida"
 * (acabaram as lições) ou "nada".
 */
export function passoAula(a: Aula, w: Mundo, cmd: Comando, falta: Falta, dt: number): PedidoDaAula {
  const t = w.t, ps = passoAtual(a)
  if (!ps) return "nada"
  if (a.fase === "boa") {
    if (t - a.desde < AULA.boa) return "nada"
    a.passo++
    a.tentativa = 1
    const novo = passoAtual(a)
    if (!novo) return "corrida"
    comecarPasso(a, w, t)
    // a primeira curva começa com o carro posto antes dela; o grampo vem logo depois, no embalo
    if (novo.id === "curva") return "repor"
    return novo.cambio !== ps.cambio ? "cambio" : "nada"
  }
  if (a.fase === "denovo") {
    if (t - a.desde < AULA.denovo) return "nada"
    a.tentativa++
    comecarPasso(a, w, t)
    return ps.parte === "curvas" ? "repor" : "nada"
  }
  const c = w.carro, kmh = velocidade(c) * 3.6
  switch (ps.id) {
    case "virar":
      if (cmd.volante > AULA.volante) a.esq += dt
      if (cmd.volante < -AULA.volante) a.dir += dt
      if (a.esq >= AULA.segura && a.dir >= AULA.segura) boa(a, t)
      break
    case "frear": {
      if (kmh < AULA.parado) { boa(a, t); break }
      if (a.faixa !== null && depoisDe(w.pista, w.proj.s, a.faixa)) denovo(a, "Passou da faixa: freie mais cedo", t)
      break
    }
    case "acelerar":
      if (kmh >= AULA.acelerar) boa(a, t)
      break
    case "subir":
      if (c.cambio.marcha > a.marcha0 && !c.cambio.re) boa(a, t)
      break
    case "reduzir":
      // quem subiu antes de reduzir: conta a partir da mais alta
      if (c.cambio.marcha > a.marcha0) a.marcha0 = c.cambio.marcha
      else if (c.cambio.marcha < a.marcha0) boa(a, t)
      break
    case "embreagem":
      if (cmd.embreagem) a.embreou = true
      if (a.embreou && c.cambio.marcha !== a.marcha0) boa(a, t)
      break
    case "mao":
      a.mao = cmd.mao && kmh >= AULA.maoKmh ? a.mao + dt : 0
      if (a.mao >= AULA.maoSegura) boa(a, t)
      break
    case "curva":
    case "grampo": {
      andar(a, w)
      const pt = a.pontos
      if (!pt) break
      if (falta.muro) { denovo(a, "Bateu no muro", t); break }
      if (falta.fora) { denovo(a, "Saiu do asfalto", t); break }
      if (a.entrada === null && a.andou >= pt.vira) {
        a.entrada = kmh
        if (kmh > pt.maxKmh) { denovo(a, `Chegou rápido demais (${Math.round(kmh)} km/h): freie no vermelho`, t); break }
      }
      if (ps.id === "grampo" && cmd.mao && kmh > 8 && a.andou >= pt.vira - 10 && a.andou <= pt.sai) a.usouMao = true
      if (a.andou >= pt.fim) {
        if (ps.id === "grampo" && !a.usouMao) denovo(a, "Faltou o puxão no freio de mão", t)
        else boa(a, t)
      }
      break
    }
  }
  return "nada"
}

function boa(a: Aula, t: number) { a.fase = "boa"; a.desde = t; a.motivo = null }
function denovo(a: Aula, motivo: string, t: number) { a.fase = "denovo"; a.desde = t; a.motivo = motivo }

/** `s` já passou de `alvo` (até meia pista à frente conta como antes). */
function depoisDe(p: Pista, s: number, alvo: number) {
  let d = s - alvo
  if (d < -p.comprimento / 2) d += p.comprimento
  if (d > p.comprimento / 2) d -= p.comprimento
  return d > 0
}

function andar(a: Aula, w: Mundo) {
  const L = w.pista.comprimento
  let ds = w.proj.s - a.ultimoS
  if (ds < -L / 2) ds += L
  if (ds > L / 2) ds -= L
  a.andou += ds; a.ultimoS = w.proj.s
}

/**
 * Os pontos da lição de curva, em m desde onde o carro começa (`antes` m antes da entrada): a
 * freada é onde o traçado começa a pedir menos velocidade (`v`, o perfil da linha pintada), a
 * entrada um pouco antes da curva, o ápice no meio dela e a saída no fim.
 */
export function pontosDaCurva(p: Pista, nome: string, antes: number, v: Float64Array): PontosDaCurva | null {
  const c = p.curvas.find((q) => q.nome === nome)
  if (!c) return null
  const n = p.n, comp = (((c.fim - c.ini) % n) + n) % n * PASSO
  // do começo da curva para trás, enquanto o perfil cresce: ali é a freada
  let k = 0
  while (k < Math.round(antes / PASSO) - 5 && v[(c.ini - k - 1 + n) % n] > v[(c.ini - k + n) % n] + 0.02) k++
  const meio = (c.ini + Math.round(comp / PASSO / 2)) % n
  return { freia: antes - k * PASSO, vira: antes - 4, apice: antes + comp / 2, sai: antes + comp, fim: antes + comp + AULA.depois, maxKmh: v[meio] * 3.6 * AULA.folgaEntrada }
}

/** A dica de agora na lição de curva (o treinador falando enquanto o carro anda). */
export type DicaDaCurva = "acelere" | "freie" | "vire" | "mao" | "apice" | "saia"
export function dicaDaCurva(a: Aula, kmh: number): DicaDaCurva | null {
  const pt = a.pontos, ps = passoAtual(a)
  if (!pt || !ps || (ps.id !== "curva" && ps.id !== "grampo")) return null
  const m = a.andou
  if (m < pt.vira) {
    // a freada que falta da velocidade de agora até a do ápice, com folga para o pé chegar
    const v = kmh / 3.6, alvo = pt.maxKmh / AULA.folgaEntrada / 3.6
    const precisa = Math.max(0, (v * v - alvo * alvo) / (2 * AULA.desacelera)) + AULA.reacao
    return pt.vira - m > precisa ? "acelere" : "freie"
  }
  if (ps.id === "grampo") return m < pt.apice + 6 ? (a.usouMao ? "vire" : "mao") : "saia"
  if (m < pt.apice - 4) return "vire"
  if (m < pt.apice + 6) return "apice"
  return "saia"
}
export const TEXTO_DICA: Record<DicaDaCurva, string> = {
  acelere: "Acelere na reta · freie quando a linha ficar vermelha",
  freie: "FREIE AGORA · com o volante reto",
  vire: "VIRE · mire o ápice, a zebra de dentro",
  mao: "PUXE O FREIO DE MÃO · um toque, no meio do grampo",
  apice: "ÁPICE · comece a acelerar e abra o volante",
  saia: "ACELERE TUDO · use a pista toda na saída",
}

/**
 * Tab (ou o botão Pular): pula a parte de agora. Da reta vai para as curvas ("repor": o carro vai
 * para antes da Curva do Ápice) e das curvas para a corrida ("corrida").
 */
export function pularParte(a: Aula, w: Mundo): PedidoDaAula {
  const parte = parteAtual(a)
  if (parte === "corrida") return "nada"
  a.passo = parte === "reta" ? PRIMEIRO.curvas : PRIMEIRO.corrida
  a.tentativa = 1
  if (a.passo >= PASSOS.length) return "corrida"
  comecarPasso(a, w, w.t)
  return "repor"
}

// ---------- o progresso, salvo neste navegador ----------

/** Até onde a aula da abertura foi: a parte em que parou, ou "feita". */
export const CHAVE_AULA = "autodash_v4_aula_abertura"
type Armazem = Pick<Storage, "getItem" | "setItem">
const armazem = (): Armazem | null => { try { return globalThis.localStorage ?? null } catch { return null } }
export type ProgressoAula = Parte | "feita" | null
export function lerAula(a: Armazem | null = armazem()): ProgressoAula {
  try {
    const v = a?.getItem(CHAVE_AULA)
    return v === "feita" || (PARTES as readonly string[]).includes(v ?? "") ? (v as ProgressoAula) : null
  } catch { return null }
}
export function gravarAula(v: Parte | "feita", a: Armazem | null = armazem()) { try { a?.setItem(CHAVE_AULA, v) } catch { /* cheio ou bloqueado */ } }
/** A aula já foi até o fim (ou o jogador saiu dela pelo lobby): não abre sozinha de novo. */
export const aulaFeita = (a: Armazem | null = armazem()) => lerAula(a) === "feita"
