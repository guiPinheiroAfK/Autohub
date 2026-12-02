// AutoDash — world/circuits.ts. Circuitos FIXOS da corrida, como dados (ADR 0014).
//
// Um circuito é uma lista de trechos escritos à mão (reta, curva, esse, grampo)
// mais os ramais (atalhos). `montarCircuito` vira isso em segmentos sem nenhum
// sorteio: a mesma definição gera sempre a mesma pista, em qualquer cliente.
// Para criar um circuito novo: adicionar um registro em CIRCUITS. O teste
// unitário confere se ele fecha o loop e se os ramais cabem.

import { type AutoDashEngine, type Seg } from "../engine"
import { SEG_LEN } from "../data"
import { biomeById } from "./biomes"
import { type Ramal, RAMAL_MIN } from "./ramais"
import { sinalizarCurvas, conesDeCurva } from "./track"
import { gerarTrechos, type TipoTrecho } from "./cenario"

// [entrada, miolo, saída, curvatura, desnível] — mesma forma do addRoad de track.ts
type Parte = [number, number, number, number, number]

export interface TrechoDef {
  nome?: string      // aparece no reconhecimento de percurso
  marca?: string     // âncora para ramais
  partes: Parte[]
}

export interface RamalDef {
  id: string
  nome: string
  em: string         // marca do trecho que o ramal contorna
  antes: number      // segmentos antes do início do trecho
  depois: number     // segmentos depois do fim do trecho
  lado: 1 | -1
  afast: number
  larg: number
  ganho: number
}

export interface CircuitDef {
  id: string
  nome: string
  bioma: string
  descricao: string
  /** Volta lançada (s) do piloto automático com o carro padrão: base das medalhas do contrarrelógio. */
  referencia: number
  /** Multiplica todos os desníveis dos trechos (1 = como escritos). */
  relevo?: number
  /** Beira da pista, em pedaços iguais ao longo da volta; sem isso, os trechos do bioma. */
  beira?: TipoTrecho[]
  /** Obras fixas no traçado: o trecho marcado vira túnel ou ponte. */
  marcos?: { tipo: "tunnel" | "bridge"; em: string }[]
  /** Marcas dos trechos que são zona de drift (pontos em dobro, pintados de rosa). */
  zonas?: string[]
  /** Marcas dos trechos de lama do rally (aderência mínima). */
  lamas?: string[]
  /** Tempo-base (s) de cada trecho NOMEADO, na ordem: estourar soma penalidade no rally. */
  par?: number[]
  trechos: TrechoDef[]
  ramais: RamalDef[]
}

/** Quanto os circuitos sobem e descem (playtest 01/12: "mais diferenças de altura"). */
export const RELEVO = 1.7

interface Extra { nome?: string; marca?: string; dy?: number; ent?: number; sai?: number }

// ── construtores de trecho (só açúcar para escrever o traçado) ──────────────
const reta = (len: number, o: Extra = {}): TrechoDef =>
  ({ nome: o.nome, marca: o.marca, partes: [[0, len, 0, 0, o.dy ?? 0]] })
/** Curva simples. `c` > 0 vira à direita. Acima de ~5 pede freio. */
const curva = (c: number, mio: number, o: Extra = {}): TrechoDef =>
  ({ nome: o.nome, marca: o.marca, partes: [[o.ent ?? 30, mio, o.sai ?? 30, c, o.dy ?? 0]] })
/** Esse: curva e contracurva de mesmo raio. */
const esse = (c: number, mio: number, o: Extra = {}): TrechoDef => ({
  nome: o.nome, marca: o.marca,
  partes: [[24, mio, 24, c, (o.dy ?? 0) / 2], [24, mio, 24, -c, (o.dy ?? 0) / 2]],
})
/** Grampo: curva fechada com entrada longa (dá tempo de ler e frear). */
const grampo = (c: number, mio: number, o: Extra = {}): TrechoDef =>
  ({ nome: o.nome, marca: o.marca, partes: [[o.ent ?? 44, mio, o.sai ?? 36, c, o.dy ?? 0]] })

export const CIRCUITS: CircuitDef[] = [
  {
    id: "anel-shibuya",
    relevo: RELEVO,
    referencia: 22.9,
    nome: "Anel de Shibuya",
    bioma: "cidade",
    descricao: "Rápido e fluido. Um curvão longo com atalho por dentro.",
    trechos: [
      reta(140, { nome: "Reta dos Boxes" }),
      curva(3.2, 70, { nome: "Curva 1" }),
      reta(170, { dy: 600 }),
      esse(4.2, 40, { nome: "S do Cruzamento", dy: -300 }),
      reta(230, { nome: "Avenida", dy: -500 }),
      grampo(-5.4, 56, { nome: "Cotovelo" }),
      reta(200, { dy: 400 }),
      curva(3.4, 150, { nome: "Curvão", marca: "curvao", dy: 700 }),
      reta(210, { dy: -900 }),
      esse(-5.2, 28, { nome: "Chicane" }),
      reta(260, { nome: "Reta Oposta", dy: 300 }),
      curva(-3.0, 120, { nome: "Curva do Parque", dy: 500 }),
      reta(180, { dy: -800 }),
      esse(3.8, 36, { nome: "S do Mercado" }),
      reta(190),
      curva(4.4, 80, { nome: "Última Curva" }),
      reta(120),
    ],
    ramais: [
      { id: "dentro-curvao", nome: "Atalho do Curvão", em: "curvao", antes: 170, depois: 170, lado: 1, afast: 0.5, larg: 0.62, ganho: 1.2 },
    ],
  },
  {
    id: "serra-do-pier",
    relevo: RELEVO,
    referencia: 24.2,
    nome: "Serra do Píer",
    bioma: "costa",
    descricao: "Técnico e cheio de morro. Dois grampos e uma variante larga.",
    trechos: [
      reta(140, { nome: "Reta do Píer" }),
      curva(-3.8, 60, { nome: "Subida", dy: 1400 }),
      reta(110, { dy: 900 }),
      grampo(6.6, 46, { nome: "Grampo do Mirante", dy: 300 }),
      reta(200, { dy: -700 }),
      esse(4.8, 34, { nome: "Esses da Encosta", marca: "esses", dy: -900 }),
      esse(-4.4, 30, { dy: -500 }),
      reta(220, { dy: -400 }),
      curva(-4.6, 90, { nome: "Curva do Farol", dy: 200 }),
      reta(180, { dy: 500 }),
      grampo(-6.9, 42, { nome: "Grampo da Praia", marca: "praia", dy: -300 }),
      reta(200, { dy: -300 }),
      curva(4.2, 100, { nome: "Curva da Baía", dy: 600 }),
      reta(170, { dy: -600 }),
      esse(-5.0, 30, { nome: "Esses do Coqueiral" }),
      reta(160),
      curva(-3.2, 80, { nome: "Enseada", dy: 300 }),
      reta(210, { dy: -300 }),
      curva(3.6, 70, { nome: "Volta ao Píer" }),
      reta(130),
    ],
    ramais: [
      { id: "variante-encosta", nome: "Variante da Encosta", em: "esses", antes: 170, depois: 60, lado: -1, afast: 0.45, larg: 0.95, ganho: 1.08 },
      { id: "corte-praia", nome: "Corte da Praia", em: "praia", antes: 175, depois: 175, lado: -1, afast: 0.55, larg: 0.56, ganho: 1.25 },
    ],
  },
  {
    id: "marginal-neon",
    relevo: RELEVO,
    referencia: 24.7,
    nome: "Marginal Neon",
    bioma: "cidade",
    descricao: "Retões de sexta marcha e freadas fortes. Atalho estreito na chicane.",
    trechos: [
      reta(160, { nome: "Reta Principal" }),
      curva(2.8, 60, { nome: "Curva da Ponte", dy: 500 }),
      reta(300, { nome: "Retão Norte", dy: -500 }),
      esse(5.8, 24, { nome: "Chicane Norte", marca: "chicane" }),
      reta(260, { dy: 300 }),
      grampo(6.2, 50, { nome: "Retorno", dy: 200 }),
      reta(320, { nome: "Retão Sul", dy: -500 }),
      curva(-4.0, 100, { nome: "Curva do Viaduto", dy: 400 }),
      reta(150, { dy: -400 }),
      esse(-4.6, 36, { nome: "S da Marginal" }),
      reta(280, { nome: "Retão Leste" }),
      curva(3.4, 110, { nome: "Curva do Estádio", dy: 300 }),
      reta(200, { dy: -300 }),
      grampo(-6.4, 44, { nome: "Grampo do Porto" }),
      reta(200),
      curva(5.0, 60, { nome: "Última Freada" }),
      reta(130),
    ],
    ramais: [
      { id: "fura-chicane", nome: "Fura-Chicane", em: "chicane", antes: 180, depois: 180, lado: 1, afast: 0.6, larg: 0.54, ganho: 1.22 },
    ],
  },
]

CIRCUITS.push({
  id: "pico-do-dragao",
  nome: "Pico do Dragão",
  bioma: "serra",
  referencia: 24.35,
  descricao: "Sobe a montanha, fura o túnel, cruza o vale e despenca nos grampos.",
  beira: ["serraPe", "serraMeio", "serraMeio", "mirante", "serraDescida", "serraDescida", "serraBase"],
  marcos: [{ tipo: "tunnel", em: "tunel" }, { tipo: "bridge", em: "ponte" }],
  trechos: [
    reta(150, { nome: "Largada na Base" }),
    curva(3.2, 70, { nome: "Pé da Serra", dy: 2200 }),
    reta(170, { dy: 3800 }),
    grampo(6.6, 46, { nome: "Primeiro Cotovelo", dy: 2400 }),
    reta(180, { dy: 3600 }),
    grampo(-6.4, 46, { nome: "Segundo Cotovelo", dy: 2000 }),
    reta(300, { nome: "Túnel do Dragão", marca: "tunel" }),
    curva(4.4, 80, { nome: "Mirante", dy: 1200 }),
    reta(120, { nome: "Crista", dy: 1800 }),
    reta(120, { dy: -1800 }),
    reta(300, { nome: "Ponte do Vale", marca: "ponte" }),
    esse(5.2, 30, { nome: "Esses da Descida", dy: -2600 }),
    reta(200, { dy: -3600 }),
    grampo(6.2, 48, { nome: "Grampo da Pedra", marca: "pedra", dy: -1800 }),
    reta(210, { dy: -3600 }),
    esse(-4.6, 34, { nome: "S do Riacho", dy: -1600 }),
    reta(220, { dy: -2200 }),
    curva(-3.4, 100, { nome: "Última Curva", dy: -600 }),
    reta(140),
  ],
  ramais: [
    { id: "corte-pedra", nome: "Corte da Pedra", em: "pedra", antes: 160, depois: 160, lado: 1, afast: 0.55, larg: 0.56, ganho: 1.22 },
  ],
})

// Circuito do modo DRIFT: só curva e S, sem atalho. As zonas rosa dão pontos em dobro.
CIRCUITS.push({
  id: "serpente-neon",
  nome: "Serpente Neon",
  bioma: "cidade",
  referencia: 36.5, // volta lançada do piloto automático (a volta saindo parado leva ~38 s)
  relevo: 1,
  descricao: "Esses largos em sequência para encadear drift. Três zonas valem em dobro.",
  zonas: ["zona-doca", "zona-cais", "zona-grampo"],
  trechos: [
    reta(120, { nome: "Largada" }),
    curva(3.0, 90, { nome: "Primeira Curva", dy: 300 }),
    esse(3.6, 60, { nome: "Serpente", dy: -200 }),
    esse(-3.6, 60),
    curva(-4.0, 110, { nome: "Curva Larga" }),
    reta(80),
    esse(4.0, 50, { nome: "S da Doca", marca: "zona-doca", dy: 200 }),
    curva(3.4, 140, { nome: "Curvão do Cais", marca: "zona-cais", dy: -300 }),
    reta(90),
    esse(-3.8, 70, { nome: "Serpente Dois" }),
    esse(3.8, 70),
    curva(-3.2, 120, { dy: 200 }),
    reta(70),
    grampo(4.8, 60, { nome: "Grampo Neon", marca: "zona-grampo", dy: -200 }),
    reta(100),
    esse(3.4, 80, { nome: "Esses Finais" }),
    curva(4.2, 100, { nome: "Última Curva" }),
    reta(100),
  ],
  ramais: [],
})

// Circuito do modo RALLY: estrada de terra com lama e curvas de todo grau. A
// referência e os tempos-base são do piloto automático dos testes (rally.cenario).
CIRCUITS.push({
  id: "estrada-do-vale",
  nome: "Estrada do Vale",
  bioma: "serra",
  referencia: 28.5, // etapa do piloto automático: 28,8 s (leva o bronze; ouro e prata pedem linha melhor)
  // tempo-base de cada trecho nomeado: o do piloto automático + 12% de folga
  par: [5.0, 3.0, 4.4, 1.65, 2.65, 3.3, 1.9, 2.15, 2.2, 1.55, 2.55],
  descricao: "Terra e cascalho, grampos e três poças de lama. O navegador canta cada curva.",
  lamas: ["lama-rio", "lama-pasto", "lama-mirante"],
  trechos: [
    reta(120, { nome: "Largada do Vale" }),
    curva(2.4, 100, { nome: "Curva Aberta", dy: 400 }),
    reta(100),
    esse(3.2, 60, { nome: "Esses do Cascalho", dy: -300 }),
    curva(-4.4, 80, { nome: "Fechada do Rio", marca: "lama-rio" }),
    reta(110, { dy: 400 }),
    grampo(6.0, 50, { nome: "Cotovelo do Moinho", dy: 600 }),
    reta(120, { dy: 300 }),
    curva(2.8, 140, { nome: "Longa do Pasto", marca: "lama-pasto", dy: -400 }),
    esse(-3.6, 50, { nome: "Esses da Mata" }),
    reta(100, { dy: -500 }),
    grampo(-5.6, 56, { nome: "Grampo da Ponte" }),
    reta(90),
    curva(3.4, 100, { nome: "Curva do Mirante", marca: "lama-mirante", dy: 300 }),
    esse(4.0, 40, { nome: "Tesoura" }),
    reta(120, { dy: -300 }),
    curva(-2.6, 120, { nome: "Saída do Vale" }),
    reta(110),
  ],
  ramais: [],
})

// A pista da corrida viaja DENTRO da seed (ADR 0014): seed % 8 == 0 é a pista
// procedural; 1..N escolhe o circuito fixo N. Sala online e bots usam a mesma
// regra, então todo mundo da sala vê a mesma pista sem mudar o banco.
export const SEED_PISTAS = 8

// O modo da sala viaja na seed também (sem mudar o banco): bits 3 e 4 (o resto
// de seed ÷ 8, mod 4). 0 voltas · 1 eliminação · 2 sprint · 3 reservado.
export const REGRAS_NA_SEED = ["voltas", "eliminacao", "sprint"] as const
export type RegraOnline = (typeof REGRAS_NA_SEED)[number]

export function regraDaSeed(seed: number): RegraOnline {
  return REGRAS_NA_SEED[Math.floor(Math.floor(seed) / SEED_PISTAS) % 4] ?? "voltas"
}

export function circuitoDaSeed(seed: number): CircuitDef | null {
  const k = ((Math.floor(seed) % SEED_PISTAS) + SEED_PISTAS) % SEED_PISTAS
  return k === 0 ? null : CIRCUITS[(k - 1) % CIRCUITS.length]
}

/** Troca o resto da seed por `pista` (0 = procedural, 1..N = circuito). */
export function codificarSeed(seed: number, pista: number, regra: RegraOnline = "voltas"): number {
  const base = Math.floor(seed) - (Math.floor(seed) % (SEED_PISTAS * 4))
  return base + REGRAS_NA_SEED.indexOf(regra) * SEED_PISTAS + (pista % SEED_PISTAS)
}

export function circuitById(id: string | null | undefined): CircuitDef | null {
  return CIRCUITS.find(c => c.id === id) ?? null
}

export interface TrechoInfo { ini: number; fim: number; nome: string }

export interface CircuitoMontado {
  segments: Seg[]
  obras: { tipo: "tunnel" | "bridge"; ini: number; fim: number }[]
  ramais: Ramal[]
  trechos: TrechoInfo[]   // só os que têm nome
  zonas: { ini: number; fim: number }[]  // zonas de drift
  lamas: { ini: number; fim: number }[]  // trechos de lama do rally
}

/** Monta os segmentos, os ramais e os nomes dos trechos. Função pura, sem sorteio. */
export function montarCircuito(def: CircuitDef): CircuitoMontado {
  const segments: Seg[] = []
  let lastY = 0
  const seg = (curve: number, y: number) => { segments.push({ curve, y1: lastY, y2: y }); lastY = y }
  const easeIO = (a: number, b: number, p: number) => a + (b - a) * (-Math.cos(p * Math.PI) / 2 + 0.5)
  const addRoad = ([enter, hold, leave, curve, dy]: Parte) => {
    const y0 = lastY, total = enter + hold + leave
    let i = 0
    for (let n = 0; n < enter; n++, i++) seg(curve * (n / enter), easeIO(y0, y0 + dy, i / total))
    for (let n = 0; n < hold; n++, i++) seg(curve, easeIO(y0, y0 + dy, i / total))
    for (let n = 0; n < leave; n++, i++) seg(curve * (1 - n / leave), easeIO(y0, y0 + dy, i / total))
  }

  const trechos: TrechoInfo[] = []
  const marcas = new Map<string, { ini: number; fim: number }>()
  for (const t of def.trechos) {
    const ini = segments.length
    for (const [e, m, s, c, dy] of t.partes) addRoad([e, m, s, c, dy * (def.relevo ?? 1)])
    const fim = segments.length - 1
    if (t.nome) trechos.push({ ini, fim, nome: t.nome })
    if (t.marca) marcas.set(t.marca, { ini, fim })
  }
  // fecha o loop plano: a última reta devolve a altura a zero
  addRoad([40, 40, 40, 0, -lastY])

  const ramais: Ramal[] = []
  for (const r of def.ramais) {
    const m = marcas.get(r.em)
    if (!m) throw new Error(`circuito ${def.id}: ramal ${r.id} aponta para a marca inexistente "${r.em}"`)
    ramais.push({
      id: r.id, nome: r.nome, a: m.ini - r.antes, b: m.fim + r.depois,
      lado: r.lado, afast: r.afast, larg: r.larg, ganho: r.ganho,
    })
  }
  const obras = (def.marcos ?? []).map((o) => {
    const m = marcas.get(o.em)
    if (!m) throw new Error(`circuito ${def.id}: obra aponta para a marca inexistente "${o.em}"`)
    return { tipo: o.tipo, ...m }
  })
  const zonas = (def.zonas ?? []).map((nome) => {
    const m = marcas.get(nome)
    if (!m) throw new Error(`circuito ${def.id}: zona de drift aponta para a marca inexistente "${nome}"`)
    return { ini: m.ini, fim: m.fim }
  })
  const lamas = (def.lamas ?? []).map((nome) => {
    const m = marcas.get(nome)
    if (!m) throw new Error(`circuito ${def.id}: lama aponta para a marca inexistente "${nome}"`)
    return { ini: m.ini, fim: m.fim }
  })
  return { segments, ramais, trechos, obras, zonas, lamas }
}

/** Erros de autoria de um circuito (lista vazia = válido). Usado no teste unitário. */
export function validarCircuito(def: CircuitDef): string[] {
  const erros: string[] = []
  const m = montarCircuito(def)
  const n = m.segments.length
  if (n < 1800 || n > 4200) erros.push(`tamanho fora da faixa: ${n} segmentos`)
  // a suavização da última reta para a uma fração de unidade do zero (igual à pista
  // procedural); o que não pode é sobrar um degrau visível na linha de chegada
  if (Math.abs(m.segments[n - 1].y2) > 2) erros.push("o loop não fecha na altura zero")
  if (!biomeById(def.bioma) || biomeById(def.bioma).id !== def.bioma) erros.push(`bioma desconhecido: ${def.bioma}`)
  const ordenados = [...m.ramais].sort((x, y) => x.a - y.a)
  for (let i = 0; i < ordenados.length; i++) {
    const r = ordenados[i]
    if (r.a < 60) erros.push(`ramal ${r.id} começa em cima da largada`)
    if (r.b > n - 60) erros.push(`ramal ${r.id} termina em cima da chegada`)
    if (r.b - r.a < RAMAL_MIN) erros.push(`ramal ${r.id} curto demais: ${r.b - r.a} < ${RAMAL_MIN}`)
    if (i > 0 && r.a <= ordenados[i - 1].b) erros.push(`ramal ${r.id} sobrepõe ${ordenados[i - 1].id}`)
  }
  return erros
}

/** Aplica o circuito ao engine: segmentos, bioma, ramais, placas e cones. */
export function buildCircuit(eng: AutoDashEngine, def: CircuitDef) {
  const m = montarCircuito(def)
  eng.bioma = biomeById(def.bioma)
  eng.segments = m.segments
  eng.trackLen = m.segments.length * SEG_LEN
  eng.ramais = m.ramais
  eng.trechos = m.trechos
  eng.pistaId = def.id
  // cenário de beira do circuito (Fase 10): sempre o mesmo para o mesmo circuito
  eng.pistaSeed = CIRCUITS.indexOf(def) + 11
  const N = m.segments.length
  eng.cenario = def.beira
    ? def.beira.map((tipo, i) => ({ a: Math.floor((N * i) / def.beira!.length), b: Math.floor((N * (i + 1)) / def.beira!.length), tipo }))
    : gerarTrechos(N, eng.pistaSeed, def.bioma, false)
  // obras fixas: valem a corrida inteira
  for (const o of m.obras) eng.zones.push({ type: o.tipo, z: o.ini * SEG_LEN, end: o.fim * SEG_LEN, spawnT: 0, fixo: true })
  sinalizarCurvas(eng, true)
  conesDeCurva(eng)
  // cones FIXOS no bico de cada ramal (onde ele descola e onde volta a colar):
  // marcam a divisão e punem quem decide tarde. Ficam a corrida inteira.
  for (const o of eng.obstacles) o.fixo = true
  // sem placa de curva dentro do túnel ou em cima da ponte
  for (const o of m.obras) for (let i = o.ini; i <= o.fim; i++) eng.segments[i].sign = undefined
  for (const r of m.ramais) {
    for (const base of [r.a + 124, r.b - 124]) {
      for (let k = 0; k < 3; k++) {
        const idx = base + (base === r.a + 124 ? k * 5 : -k * 5)
        eng.obstacles.push({
          z: idx * SEG_LEN, offset: r.lado * (1.04 + 0.05 * k),
          kind: "cone", w: 0.10, len: 90, fixo: true,
        })
      }
    }
  }
}
