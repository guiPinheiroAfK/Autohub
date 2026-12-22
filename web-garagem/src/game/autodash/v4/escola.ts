// Escola de pilotagem (pacote 3, 20/12): lições curtas no Autódromo de Teste, como o tutorial de
// drift (drift-tutorial.ts), mas para correr: frear em linha reta, buscar o ápice, sair
// acelerando, passar a chicane sem cortar, usar o vácuo de um rival de treino na reta e uma volta
// limpa no tempo. Cada lição repete até passar e dá de 1 a 3 estrelas; a melhor nota de cada uma
// fica salva neste navegador.
//
// O vácuo (22/12): o jogo põe um rival de treino (um rival de verdade, mais calmo que o perfil)
// logo à frente na reta grande; o jogador cola atrás dele, ganha embalo e passa antes da freada do
// Grampo. Quem mede o rival é o jogo (`Escola.treino`): aqui só a nota.

import { type Comando, velocidade } from "./carro"
import type { Jeito } from "./disputa"
import type { Rival } from "./rivais"
import type { Falta } from "./drift"
import { MEDALHAS } from "./medalhas"
import { type Mundo, resgatar } from "./mundo"
import { PASSO, PISTA_TESTE, type Pista, projetar } from "./pista"

export const PISTA_ESCOLA = PISTA_TESTE

export type IdAula = "freada" | "apice" | "saida" | "chicane" | "vacuo" | "volta"

export interface Aula {
  id: IdAula
  titulo: string
  como: string[]
  /** A curva da lição (nome em `pista.curvas`; a volta não tem). */
  curva?: string
  /** Onde o carro começa: metros antes da entrada da curva (na volta, antes da linha) e a velocidade. */
  antes: number
  kmh: number
  /** Segundos para fazer. */
  tempo: number
  /** Com um rival de treino: m que ele larga à frente, o ritmo dele (fração do perfil de corrida) e o teto na reta (vezes a velocidade de começo da lição). */
  treino?: { adiante: number; fator: number; teto: number }
}

export const ESCOLA = {
  /** s mostrando "Boa!" ou "De novo" antes de seguir. */
  pausa: 2.4,
  /** Freada: o freio que conta como freada forte e o volante que conta como reto (0..1). */
  freioForte: 0.6, reto: 0.12,
  /** Freada no Grampo: a velocidade máxima na entrada (km/h) e a das estrelas. */
  entradaMax: 92, entrada3: 80, entrada2: 86,
  /** Ápice: distância (m) da roda de dentro à borda de dentro no meio da curva. */
  apice3: 1.4, apice2: 2.1, apiceMax: 3,
  /** Saída: fração do tempo com o gás acima de `gasCheio`, do ápice até 40 m depois da curva. */
  gasCheio: 0.8, saida3: 0.8, saida2: 0.6, saidaMin: 0.4,
  /** Chicane: a menor velocidade dentro dela (km/h) para as estrelas. */
  chicane3: 115, chicane2: 100,
  /** A chicane tem duas pernas e só a primeira tem nome: a lição vai até o fim da segunda. */
  chicaneMais: 50,
  /** m depois do fim da curva em que a lição acaba. */
  depois: 40,
  /** Vácuo: o quanto dele (0..1, carro.ts `vacuo`) conta, os s nele das estrelas, o mínimo, e os m antes do Grampo em que já tem de ter passado. */
  vacuoConta: 0.25, vacuo3: 3, vacuo2: 1.5, vacuoMin: 0.5, frearAntes: 130,
  /** m à frente do rival que contam como ter passado. */
  passou: 2,
} as const

const fmt = (n: number) => n.toLocaleString("pt-BR")

export const AULAS: readonly Aula[] = [
  {
    id: "freada", titulo: "1 · Freie em linha reta", curva: "Grampo", antes: 260, kmh: 150, tempo: 25,
    como: ["Pise fundo no freio com o volante reto, antes da curva.", `Chegue no Grampo abaixo de ${fmt(ESCOLA.entradaMax)} km/h e só então vire.`],
  },
  {
    id: "apice", titulo: "2 · Busque o ápice", curva: "Curva do Lago", antes: 140, kmh: 110, tempo: 25,
    como: ["Entre por fora, encoste a roda de dentro na zebra no meio da curva.", `No meio da curva, a menos de ${fmt(ESCOLA.apiceMax)} m da borda de dentro.`],
  },
  {
    id: "saida", titulo: "3 · Saia acelerando", curva: "Curva do Lago", antes: 140, kmh: 110, tempo: 25,
    como: ["Depois do ápice, abra o volante e acelere tudo.", "Conta o tempo de pé no fundo do ápice até a reta, sem sair da pista."],
  },
  {
    id: "chicane", titulo: "4 · Chicane sem cortar", curva: "Chicane", antes: 160, kmh: 130, tempo: 25,
    como: ["Freie antes, passe as duas pernas sem cortar a zebra por dentro.", `Quanto mais rápido no meio, mais estrelas (${fmt(ESCOLA.chicane3)} km/h dá três).`],
  },
  {
    id: "vacuo", titulo: "5 · Use o vácuo", curva: "Grampo", antes: 470, kmh: 120, tempo: 25, treino: { adiante: 18, fator: 0.86, teto: 1.25 },
    como: ["Cole atrás do rival na reta: o ar dele fica mais leve para você e o carro ganha embalo.", `Já perto, saia para o lado e passe antes da freada do Grampo (${fmt(ESCOLA.vacuo3)} s no vácuo dá três).`],
  },
  {
    id: "volta", titulo: "6 · Volta limpa", antes: 120, kmh: 150, tempo: 150,
    como: ["Junte tudo: uma volta inteira sem sair da pista nem cortar.", "O tempo da medalha do carro dá as estrelas (bronze, prata, ouro)."],
  },
]

/** O jeito do rival de treino: sem erro, sem vaguear, e não se defende (deixa o espaço ao lado). */
export const JEITO_TREINO: Jeito = { constancia: 0, erro: 0, agressao: 0 }

/** O rival de treino tira o pé na reta (um teto acima da velocidade de começo): o jogador encosta e passa. */
export function segurarTreino(r: Rival, a: Aula) {
  if (!a.treino) return
  // o perfil é guardado por pista e carro (linha.ts): uma cópia com o teto, só para ele
  const teto = a.kmh / 3.6 * a.treino.teto
  r.mente.v = Float64Array.from(r.mente.v, (x) => Math.min(x, teto))
}

export type FaseEscola = "tentando" | "acertou" | "errou" | "fim"

export interface Escola {
  aula: number
  fase: FaseEscola
  desde: number
  tentativa: number
  motivo: string | null
  /** As estrelas da última tentativa que passou (0 enquanto tenta). */
  estrelas: number
  /** O que a lição mede, para o HUD e a nota. */
  medida: { entrada: number | null; virouFreando: boolean; apice: number | null; gasT: number; saidaT: number; minChicane: number; cortes: number; tempo: number | null; linha: number | null; vacuoT: number; passou: boolean }
  /** O rival de treino, que o jogo mede a cada passo: m que ele está à frente (negativo: ficou para trás) e se o carro bateu nele. */
  treino: { ds: number; bateu: boolean } | null
  /** Metros andados desde o começo da tentativa (a lição acaba pela distância). */
  andou: number
  ultimoS: number
  /** A melhor nota de cada aula (salva). */
  notas: Partial<Record<IdAula, number>>
  /** O carro, para a medalha da volta (medalhas.ts). */
  carro: string
}

const CHAVE_ESCOLA = "autodash_v4_escola"
export function lerNotas(): Partial<Record<IdAula, number>> {
  try {
    const o = JSON.parse(localStorage.getItem(CHAVE_ESCOLA) ?? "{}") as Record<string, unknown>
    const r: Partial<Record<IdAula, number>> = {}
    for (const a of AULAS) { const v = o[a.id]; if (typeof v === "number" && v >= 1 && v <= 3) r[a.id] = Math.round(v) }
    return r
  } catch { return {} }
}
function gravarNotas(n: Partial<Record<IdAula, number>>) { try { localStorage.setItem(CHAVE_ESCOLA, JSON.stringify(n)) } catch { /* sem espaço */ } }

const medidaNova = (): Escola["medida"] => ({ entrada: null, virouFreando: false, apice: null, gasT: 0, saidaT: 0, minChicane: Infinity, cortes: 0, tempo: null, linha: null, vacuoT: 0, passou: false })

export const novaEscola = (carro: string, t = 0, notas = typeof localStorage !== "undefined" ? lerNotas() : {}): Escola => ({
  aula: 0, fase: "tentando", desde: t, tentativa: 1, motivo: null, estrelas: 0, medida: medidaNova(), andou: 0, ultimoS: 0, notas, carro, treino: null,
})

export const aulaAtual = (e: Escola) => AULAS[Math.min(e.aula, AULAS.length - 1)]
const curvaDa = (p: Pista, a: Aula) => (a.curva ? p.curvas.find((c) => c.nome === a.curva) ?? null : null)
/** Distância ao longo da pista de i0 até i1 (para a frente, dando a volta). */
const distancia = (p: Pista, i0: number, i1: number) => (((i1 - i0) % p.n) + p.n) % p.n * PASSO

/** Onde a lição acaba (metros desde o começo da tentativa). */
export function fimDaAula(p: Pista, a: Aula): number {
  // o vácuo acaba antes da freada: lá já tem de ter passado
  if (a.id === "vacuo") return a.antes - ESCOLA.frearAntes
  const c = curvaDa(p, a)
  return c ? a.antes + distancia(p, c.ini, c.fim) + ESCOLA.depois + (a.id === "chicane" ? ESCOLA.chicaneMais : 0) : a.antes + p.comprimento
}

/** Põe o carro no começo da lição: antes da curva (ou da linha), no meio da pista e na velocidade. */
export function posicionarAula(w: Mundo, e: Escola) {
  const p = w.pista, a = aulaAtual(e), c = curvaDa(p, a)
  const alvo = c ? c.ini : 0
  const i = ((alvo - Math.round(a.antes / PASSO)) % p.n + p.n) % p.n
  w.proj = projetar(p, p.x[i], p.y[i], i)
  resgatar(w)
  const h = p.rumo[i], car = w.carro
  // na freada e na chicane pelo meio; no ápice e na saída, por fora (para entrar no traçado)
  const lado = c && (a.id === "apice" || a.id === "saida") ? -c.lado * (p.meia - 2.2) : 0
  car.x = p.x[i] - Math.sin(h) * lado; car.y = p.y[i] + Math.cos(h) * lado; car.psi = h
  car.vx = a.kmh / 3.6
  car.cambio.marcha = a.kmh > 120 ? 4 : a.kmh > 80 ? 3 : 2
  w.proj = projetar(p, car.x, car.y, i)
  w.voltaIni = null; w.invalida = false
  e.medida = medidaNova(); e.andou = 0; e.ultimoS = w.proj.s; e.motivo = null; e.estrelas = 0; e.treino = null
}

function errou(e: Escola, motivo: string, t: number) { e.fase = "errou"; e.motivo = motivo; e.desde = t }
function acertou(e: Escola, estrelas: number, t: number) {
  e.fase = "acertou"; e.motivo = null; e.desde = t; e.estrelas = estrelas
  const id = aulaAtual(e).id
  if (estrelas > (e.notas[id] ?? 0)) { e.notas = { ...e.notas, [id]: estrelas }; gravarNotas(e.notas) }
}

/** A nota da lição que chegou ao fim (null: não passou, com o motivo). */
export function notaDaAula(a: Aula, m: Escola["medida"], medalhas?: { ouro: number; prata: number; bronze: number }): { estrelas: number } | { motivo: string } {
  switch (a.id) {
    case "freada":
      if (m.entrada === null) return { motivo: "Não chegou na curva" }
      if (m.entrada > ESCOLA.entradaMax) return { motivo: `Chegou rápido demais (${Math.round(m.entrada)} km/h)` }
      return { estrelas: (m.entrada <= ESCOLA.entrada3 ? 3 : m.entrada <= ESCOLA.entrada2 ? 2 : 1) - (m.virouFreando ? 1 : 0) || 1 }
    case "apice":
      if (m.apice === null) return { motivo: "Não chegou no meio da curva" }
      if (m.apice > ESCOLA.apiceMax) return { motivo: `Longe do ápice (${m.apice.toFixed(1)} m da borda de dentro)` }
      return { estrelas: m.apice <= ESCOLA.apice3 ? 3 : m.apice <= ESCOLA.apice2 ? 2 : 1 }
    case "saida": {
      const f = m.saidaT > 0 ? m.gasT / m.saidaT : 0
      if (f < ESCOLA.saidaMin) return { motivo: `Pouco gás na saída (${Math.round(f * 100)}% do tempo)` }
      return { estrelas: f >= ESCOLA.saida3 ? 3 : f >= ESCOLA.saida2 ? 2 : 1 }
    }
    case "chicane":
      if (m.cortes > 0) return { motivo: "Cortou a chicane" }
      return { estrelas: m.minChicane >= ESCOLA.chicane3 ? 3 : m.minChicane >= ESCOLA.chicane2 ? 2 : 1 }
    case "vacuo":
      if (!m.passou) return { motivo: "Não passou o rival antes da freada" }
      if (m.vacuoT < ESCOLA.vacuoMin) return { motivo: "Passou sem usar o vácuo: cole atrás dele primeiro" }
      return { estrelas: m.vacuoT >= ESCOLA.vacuo3 ? 3 : m.vacuoT >= ESCOLA.vacuo2 ? 2 : 1 }
    case "volta":
      if (m.cortes > 0) return { motivo: "Cortou caminho ou passou do limite" }
      if (m.tempo === null) return { motivo: "Não completou a volta" }
      if (!medalhas) return { estrelas: 1 }
      return m.tempo <= medalhas.ouro ? { estrelas: 3 } : m.tempo <= medalhas.prata ? { estrelas: 2 } : m.tempo <= medalhas.bronze ? { estrelas: 1 } : { motivo: `Acima do bronze (${m.tempo.toFixed(1)} s)` }
  }
}

/**
 * Um passo da escola. `cortes` é o total de cortes do mundo (w.cortes). Devolve true quando o
 * carro deve ir para o começo da lição: quem chama faz `posicionarAula`.
 */
export function passoEscola(e: Escola, w: Mundo, cmd: Comando, falta: Falta, cortou: boolean, dt: number): boolean {
  const t = w.t, p = w.pista, c = w.carro
  if (e.fase === "fim") return false
  if (e.fase !== "tentando") {
    if (t - e.desde < ESCOLA.pausa) return false
    if (e.fase === "acertou") {
      e.aula++; e.tentativa = 1
      if (e.aula >= AULAS.length) { e.fase = "fim"; e.desde = t; return false }
    } else e.tentativa++
    e.fase = "tentando"; e.desde = t
    return true
  }
  const a = aulaAtual(e), m = e.medida, curva = curvaDa(p, a), kmh = velocidade(c) * 3.6
  let ds = w.proj.s - e.ultimoS
  if (ds < -p.comprimento / 2) ds += p.comprimento
  if (ds > p.comprimento / 2) ds -= p.comprimento
  e.andou += ds; e.ultimoS = w.proj.s
  if (falta.muro) { errou(e, "Bateu no muro", t); return false }
  if (falta.fora) { errou(e, "Saiu do asfalto", t); return false }
  if (cortou) m.cortes++
  const i = w.proj.i, naCurva = curva ? distancia(p, curva.ini, i) <= distancia(p, curva.ini, curva.fim) && e.andou > a.antes - 5 : false
  const meio = curva ? (curva.ini + Math.round(distancia(p, curva.ini, curva.fim) / PASSO / 2)) % p.n : -1
  if (a.id === "freada") {
    if (!naCurva && cmd.freio >= ESCOLA.freioForte && Math.abs(cmd.volante) > ESCOLA.reto) m.virouFreando = true
    if (naCurva && m.entrada === null) m.entrada = kmh
    // chegar rápido demais já se vê na entrada: não precisa esperar a curva acabar
    if (m.entrada !== null && m.entrada > ESCOLA.entradaMax) { errou(e, `Chegou rápido demais (${Math.round(m.entrada)} km/h)`, t); return false }
  } else if (a.id === "apice" || a.id === "saida") {
    if (curva && m.apice === null && naCurva && distancia(p, meio, i) < 3 * PASSO && distancia(p, meio, i) >= 0 && e.andou > a.antes) {
      m.apice = Math.max(0, p.meia - curva.lado * w.proj.lado - c.def.largura / 2)
    }
    if (a.id === "saida" && m.apice !== null) { m.saidaT += dt; if (cmd.gas >= ESCOLA.gasCheio) m.gasT += dt }
  } else if (a.id === "vacuo") {
    if (e.treino?.bateu) { errou(e, "Bateu no rival de treino", t); return false }
    // o vácuo conta enquanto ele ainda está na frente (depois de passar não há mais ar para pegar)
    if (!m.passou && (c.vacuo ?? 0) >= ESCOLA.vacuoConta) m.vacuoT += dt
    if (e.treino && e.treino.ds < -ESCOLA.passou) m.passou = true
  } else if (a.id === "chicane") {
    // das duas pernas: da entrada da primeira até a saída da segunda
    if (e.andou >= a.antes && e.andou <= fimDaAula(p, a) - ESCOLA.depois) m.minChicane = Math.min(m.minChicane, kmh)
  }
  // a volta conta da linha (como a medalha), não do começo do embalo
  if (a.id === "volta" && m.linha === null && e.andou >= a.antes) m.linha = t
  if (e.andou >= fimDaAula(p, a)) {
    if (a.id === "volta") m.tempo = t - (m.linha ?? e.desde)
    const r = notaDaAula(a, m, MEDALHAS[p.def.id]?.[e.carro])
    if ("estrelas" in r) acertou(e, r.estrelas, t); else errou(e, r.motivo, t)
    return false
  }
  if (t - e.desde > a.tempo) errou(e, "Acabou o tempo", t)
  return false
}

/** O que mostrar enquanto tenta (uma linha, para o HUD). */
export function dicaAoVivo(e: Escola, cmd: Comando | null): string {
  const a = aulaAtual(e), m = e.medida
  if (a.id === "freada") return m.entrada !== null ? `entrou a ${Math.round(m.entrada)} km/h` : `freio ${Math.round((cmd?.freio ?? 0) * 100)}% · volante ${Math.round(Math.abs(cmd?.volante ?? 0) * 100)}%`
  if (a.id === "apice") return m.apice !== null ? `ápice a ${m.apice.toFixed(1)} m da borda` : "mire a zebra de dentro no meio da curva"
  if (a.id === "saida") return m.saidaT > 0 ? `pé no fundo ${Math.round(m.gasT / m.saidaT * 100)}% do tempo` : "acelere depois do ápice"
  if (a.id === "chicane") return m.minChicane < Infinity ? `mais lento: ${Math.round(m.minChicane)} km/h` : "freie antes e não corte"
  if (a.id === "vacuo") {
    const ds = e.treino?.ds
    return `vácuo ${m.vacuoT.toFixed(1).replace(".", ",")} s · ${m.passou ? "passou!" : ds !== undefined ? `rival ${Math.max(0, Math.round(ds))} m à frente` : "cole atrás do rival"}`
  }
  return m.cortes ? "cortou: esta volta não vale" : "uma volta limpa"
}
