// AutoDash V4 — as bandeiras de durante a corrida (dono, 18/12: "nós temos todas as bandeiras da
// corrida?" → "faz as bandeiras"). Como na F1, só as que mudam o jeito de correr no jogo:
//
// - amarela: um carro parado ou rodado na pista (abaixo de `lento`). Vale do trecho antes dele
//   (`antes` m) até logo depois (`depois` m); ali não se ultrapassa. Passar quem ainda anda
//   rende a mesma penalidade do corte (corrida.ts); passar o carro parado, não.
// - verde: o carro voltou a andar e a pista ficou livre por `segura` s; a verde fica `verde` s
//   no lugar.
// - azul: alguém uma volta à frente vem logo atrás (até `atras` m): abra passagem.
// - preta e branca: a primeira passada do limite (ou corte) na corrida é só advertência
//   (corrida.ts `advertencias`); o jogo mostra a bandeira, aqui não há estado para ela.
//
// Sem desenho e sem Three: o jogo passa quem está na pista uma vez por quadro.

/**
 * Medidas: m/s abaixo dos quais o carro é incidente, m da zona antes e depois dele, s de pista
 * livre até a verde e da verde, m atrás para a azul, e os m depois da largada em que ninguém é
 * incidente (no grid todo mundo está parado).
 */
export const BANDEIRAS = { lento: 8, antes: 250, depois: 30, segura: 3, verde: 4, atras: 150, largada: 60 }

export type Bandeira = "amarela" | "verde" | "azul"

/** Um carro na corrida: nome, onde está na volta (`s`, m), quanto andou desde a largada (`m`) e a velocidade. */
export interface NaPista { nome: string; s: number; m: number; v: number; foraDaPista?: boolean; semIncidente?: boolean }

interface Incidente { s: number; livre: number }

export interface Bandeiras {
  /** Os incidentes de agora, por carro: onde e há quanto tempo ele voltou a andar. */
  amarelas: Map<string, Incidente>
  /** Onde a verde está agitando e até quando (relógio do mundo). */
  verdes: { s: number; ate: number }[]
  /** Quem estava à frente do jogador no quadro passado (para a ultrapassagem sob amarela). */
  frente: Set<string>
  /** Ultrapassagens sob amarela do jogador (a corrida transforma em segundos). */
  ultrapassagens: number
}

export const novasBandeiras = (): Bandeiras => ({ amarelas: new Map(), verdes: [], frente: new Set(), ultrapassagens: 0 })

/** m de `de` até `ate` andando para a frente na volta de `L` m (0..L). */
const adiante = (de: number, ate: number, L: number) => ((ate - de) % L + L) % L

/** O jogador em `s` está na zona da amarela de quem está em `si`? (antes dele, ou logo depois) */
export function naZona(s: number, si: number, L: number): boolean {
  return adiante(s, si, L) <= BANDEIRAS.antes || adiante(si, s, L) <= BANDEIRAS.depois
}

/**
 * Um quadro: abre e fecha as amarelas, acende a verde e conta a ultrapassagem do jogador
 * (`eu`) sob amarela. `t`: relógio do mundo; `dt`: s desde o último quadro.
 */
export function passoBandeiras(b: Bandeiras, t: number, dt: number, L: number, eu: NaPista, outros: readonly NaPista[], geral = false) {
  const B = BANDEIRAS
  for (const c of [eu, ...outros]) {
    if (c.semIncidente) continue
    if (c.foraDaPista || c.m < B.largada) { b.amarelas.delete(c.nome); continue }
    const a = b.amarelas.get(c.nome)
    if (c.v < B.lento) {
      if (a) a.livre = 0
      else b.amarelas.set(c.nome, { s: c.s, livre: 0 })
    } else if (a && (a.livre += dt) >= B.segura) {
      b.amarelas.delete(c.nome)
      b.verdes.push({ s: a.s, ate: t + B.verde })
    }
  }
  b.verdes = b.verdes.filter((v) => v.ate > t)

  // ultrapassagem sob amarela: quem estava à frente, ainda anda e agora ficou para trás
  // `geral`: o safety car na pista (safetycar.ts), amarela na pista toda
  const amarela = geral || amarelaPara(b, L, eu)
  const frente = new Set<string>()
  for (const o of outros) {
    if (o.foraDaPista) continue
    if (o.m > eu.m) frente.add(o.nome)
    else if (amarela && b.frente.has(o.nome) && o.v >= B.lento && !b.amarelas.has(o.nome)) b.ultrapassagens++
  }
  b.frente = frente
}

/** A amarela que o jogador vê (a de outro carro), se ele está na zona dela. */
/** Quem está em `eu` está na zona de uma amarela (de outro carro)? */
export function amarelaPara(b: Bandeiras, L: number, eu: NaPista): boolean {
  for (const [nome, a] of b.amarelas) if (nome !== eu.nome && naZona(eu.s, a.s, L)) return true
  return false
}

/** A bandeira que o jogador vê agora: a amarela manda, depois a azul, depois a verde. */
export function bandeiraDoJogador(b: Bandeiras, L: number, eu: NaPista, outros: readonly NaPista[]): Bandeira | null {
  if (amarelaPara(b, L, eu)) return "amarela"
  for (const o of outros) {
    const d = o.m - eu.m
    if (!o.foraDaPista && d > L - BANDEIRAS.atras && d < L) return "azul"
  }
  for (const v of b.verdes) if (naZona(eu.s, v.s, L)) return "verde"
  return null
}

/** A cor do trecho em `s` para os painéis de luz da pista: amarela, verde ou apagado. */
export function corDoTrecho(b: Bandeiras, L: number, s: number): "amarela" | "verde" | null {
  for (const a of b.amarelas.values()) if (naZona(s, a.s, L)) return "amarela"
  for (const v of b.verdes) if (naZona(s, v.s, L)) return "verde"
  return null
}
