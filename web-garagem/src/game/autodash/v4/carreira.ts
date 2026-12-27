// AutoDash V4 — a carreira (dono, 23/12: "pode começar pelos bots e dps carreira"). Em cima do
// campeonato (campeonato.ts): as mesmas copas, só que com dinheiro. Você começa sem carro e com
// `CARREIRA.inicial`, compra o primeiro na concessionária, corre as copas e ganha por posição em
// cada etapa (mais o prêmio do troféu no fim). O dinheiro compra outros carros e as peças da
// mecânica (preparacao.ts), carro por carro.
// A preparação da carreira é só dela: a aba Mecânica da Garagem segue livre e de graça para o
// resto do jogo, e a carreira não lê nem grava a de lá.
// Outro nível (dono, 24/12: "suba o nível do carreira, suba mesmo"): a carreira vira temporadas com
// calendário (carreira-temporada.ts), eventos de vários tipos (carreira-eventos.ts), rivais com nome
// e um arquirrival (carreira-rivais.ts), reputação em níveis, patrocínio (carreira-patrocinio.ts),
// engenheiro e reparo (carreira-equipe.ts) e a caixa de mensagens (carreira-mensagens.ts). Este
// arquivo guarda o estado, o dinheiro e o save (o antigo é migrado sem perder nada).
// Tudo aqui é conta pura sobre um objeto que vira JSON (no aparelho, como o campeonato).
import type { Campeonato } from "./campeonato"
import { type Historia, lerHistoria } from "./carreira-historia"
import { COPAS, acabou, copaDe, posicaoFinal } from "./campeonato"
import { CARROS, type CarroV4, type Classe } from "./carros"
import { GRUPOS_PREP, type GrupoPrep, PREPARACAO_ORIGINAL, type Preparacao } from "./preparacao"
import type { Nivel } from "./ritmo"
import { gravar, ler } from "./salvos"

export const CARREIRA = {
  /** R$ no começo: dá para o carro mais barato e sobra para a primeira peça. */
  inicial: 25000,
  /** Fração do preço que a concessionária paga por um carro seu. */
  revenda: 0.6,
  /** Quantos ganhos e gastos o extrato guarda. */
  extrato: 16,
  /** Quantas mensagens a caixa guarda. */
  caixa: 40,
  /** Quantos engenheiros há para contratar (carreira-equipe.ts ENGENHEIROS). */
  engenheiros: 4,
  /** A reputação que o save antigo ganha por copa que já tinha corrido (pódio vale mais). */
  xpPodioAntigo: 300, xpCopaAntiga: 120,
}

/** Preço de cada carro (R$). Na mesma classe, o mais forte custa mais. */
export const PRECO_CARRO: Record<string, number> = {
  faisca: 12000, oni: 18000, tropeiro: 20000, kitsune: 22000, hayate: 22000, taifu: 30000, raijin: 34000,
  carcara: 65000, tormenta: 65000, cangaceiro: 72000, sucuarana: 80000, brasa: 95000,
  estrela: 180000, zenite: 210000,
}
const PRECO_DA_CLASSE: Record<Classe, number> = { rua: 25000, gt: 75000, prototipo: 200000 }

/** Os carros à venda (os de corrida: o da arrancada não corre copa). */
export const CARROS_CARREIRA: readonly CarroV4[] = CARROS.filter((c) => !c.so)
export const precoDoCarro = (c: CarroV4) => PRECO_CARRO[c.id] ?? PRECO_DA_CLASSE[c.classe]

/** Preço de cada peça por grupo (o índice é o de GRUPOS_PREP; o "Original" é de graça). */
export const PRECO_PECA: Record<GrupoPrep, readonly number[]> = {
  motor: [0, 4000, 9000, 16000],
  cambio: [0, 3000, 3000],
  pneu: [0, 2500, 6000],
  peso: [0, 3500, 8000, 6000], // a gaiola (estudo 22) protege e pesa
  freio: [0, 2500, 5500, 9000], // o Leve de corrida (estudo 22) freia mais e gasta rápido
  hibrido: [0, 12000, 26000],
  // os grupos de 24/12 (preparacao.ts): o turbo grande e o nitro são os sonhos caros da garagem
  turbo: [0, 7000, 11000, 18000],
  suspensao: [0, 3500, 8500, 5000],
  diferencial: [0, 1500, 4500, 6000],
  embreagem: [0, 3000, 6500],
  aero: [0, 3000, 4000, 6500],
  nitro: [0, 6000, 10000, 15000],
}
/** As peças de carro mais caro custam mais (o turbo de um protótipo não é o de um hatch). */
export const PECA_DA_CLASSE: Record<Classe, number> = { rua: 1, gt: 2, prototipo: 3.5 }
export const precoDaPeca = (c: CarroV4, grupo: GrupoPrep, k: number) => Math.round(PRECO_PECA[grupo][k] * PECA_DA_CLASSE[c.classe])

/** R$ por posição numa etapa (daí para trás, `PREMIO_RESTO`; quem abandona não ganha). */
export const PREMIO_ETAPA: readonly number[] = [6000, 4500, 3500, 2800, 2200, 1800, 1500, 1200, 1000, 800]
export const PREMIO_RESTO = 500
/** R$ do troféu: campeão, vice e terceiro. */
export const PREMIO_COPA: readonly number[] = [20000, 10000, 6000]
/** Copa mais longa e mais difícil paga mais; rivais mais fortes também. */
export const PESO_COPA: Record<string, number> = { estreia: 1, chuvas: 1.5, brasil: 2.2, urbana: 1.6, miniatura: 1.2 }
export const PESO_NIVEL: Record<Nivel, number> = { tranquilos: 0.6, pareo: 1, dificeis: 1.5 }

/** Uma linha do extrato: ganho (positivo) ou gasto (negativo). */
export interface Ganho { oque: string; quanto: number }

/** O resultado de um evento da temporada: `nota` de 0 a 1 é a fração do prêmio que ele já pagou. */
export interface FeitoEvento { nota: number; texto: string; pos?: number }
/** Contra um rival na temporada: quantas vezes ele chegou na sua frente e quantas atrás. */
export interface Placar { ganhou: number; perdeu: number }
/** Os números da temporada (a retrospectiva). */
export interface Numeros {
  provas: number; vitorias: number; podios: number; ganho: number; xp: number; ultrapassagens: number
  melhorVolta: { pista: string; tempo: number } | null
}
export interface Retrospectiva extends Numeros {
  temporada: number
  /** Quem liderou a tabela da temporada, e o seu lugar nela. */
  campeao: string; lugar: number
  arqui: string | null
  nivel: number
}
export type Remetente = "empresario" | "patrocinio" | "arqui" | "engenheiro" | "oficina" | "rival"
export interface Mensagem { id: number; de: Remetente; nome: string; titulo: string; texto: string; lida: boolean; temporada: number }
/** Uma meta de patrocínio e quanto já andou. */
export type Meta =
  | { tipo: "top"; n: number; vezes: number } | { tipo: "vitoria"; vezes: number } | { tipo: "podio"; vezes: number }
  | { tipo: "limpa"; vezes: number } | { tipo: "chuva" } | { tipo: "ultrapassa"; vezes: number }
  | { tipo: "drift"; pontos: number } | { tipo: "arrancada"; vezes: number }
export interface MetaContrato { meta: Meta; paga: number; feito: number; cumprida: boolean }
export interface Contrato { id: string; metas: MetaContrato[]; temporada: number }

export interface Carreira {
  /** 2 desde a carreira de outro nível (24/12); o save sem ela é o antigo, migrado ao ler. */
  versao: 2
  dinheiro: number
  /** Ids dos carros comprados (o primeiro é o comprado primeiro). */
  carros: string[]
  /** O carro com que ela corre a próxima copa. */
  atual: string | null
  /** Peças compradas por carro: "motor:2", "pneu:1"... (a original não entra). */
  pecas: Record<string, string[]>
  /** A peça instalada em cada grupo, por carro. */
  prep: Record<string, Preparacao>
  /** A melhor posição final em cada copa, dentro da carreira (abre a copa seguinte). */
  melhor: Record<string, number>
  /** Os últimos ganhos e gastos (o mais novo primeiro). */
  extrato: Ganho[]
  // ---- outro nível (24/12) ----
  /** Reputação: sobe com posição, ultrapassagem, volta rápida e prova limpa (carreira-temporada.ts nivelDe). */
  xp: number
  /** A temporada em curso (1, 2, ...): o calendário e a dificuldade saem dela. */
  temporada: number
  /** Os eventos da temporada já corridos, pelo id do calendário. */
  feitos: Record<string, FeitoEvento>
  /** Contra cada rival nomeado (nome de RIVAIS), nesta temporada. */
  placar: Record<string, Placar>
  /** Pontos da temporada (você é EU; os rivais pelo nome). */
  tabela: Record<string, number>
  numeros: Numeros
  patrocinio: Contrato | null
  /** O engenheiro contratado (índice de ENGENHEIROS; 0 = o de sempre). */
  engenheiro: number
  /** O dano de cada carro (0 a 1) que ainda não foi consertado. */
  dano: Record<string, number>
  /** Reparo feito fiado: sai dos próximos ganhos (assim ninguém trava sem dinheiro). */
  divida: number
  caixa: Mensagem[]
  /** As temporadas que já fecharam (a mais nova primeiro). */
  historico: Retrospectiva[]
  /** A aposta de carro aceita para o fim da temporada (o carro seu que vai na mesa), ou null. */
  aposta: { rival: string; carro: string } | null
  /** Os eventos da temporada com a inscrição já paga (correr de novo depois de desistir não cobra outra). */
  inscricoes: string[]
  /** O número da próxima mensagem. */
  seq: number
  /**
   * A história em capítulos (estudo 22, carreira-historia.ts). Sem ela (save de antes), o capítulo
   * sai do progresso na primeira vez que a carreira abre.
   */
  historia?: Historia
}

export const numerosZerados = (): Numeros => ({ provas: 0, vitorias: 0, podios: 0, ganho: 0, xp: 0, ultrapassagens: 0, melhorVolta: null })

export const novaCarreira = (): Carreira => ({
  versao: 2, dinheiro: CARREIRA.inicial, carros: [], atual: null, pecas: {}, prep: {}, melhor: {}, extrato: [],
  xp: 0, temporada: 1, feitos: {}, placar: {}, tabela: {}, numeros: numerosZerados(), patrocinio: null, engenheiro: 0, dano: {}, divida: 0,
  caixa: [], historico: [], aposta: null, inscricoes: [], seq: 1,
})

/** Põe um ganho na conta: a dívida da oficina sai primeiro. Gasto (negativo) só debita. */
export function somar(c: Carreira, g: Ganho): Carreira {
  if (!g.quanto) return c
  let { dinheiro, divida } = c, extrato = [g, ...c.extrato]
  if (g.quanto > 0 && divida > 0) {
    const paga = Math.min(divida, g.quanto)
    divida -= paga; dinheiro += g.quanto - paga
    extrato = [{ oque: "Dívida da oficina", quanto: -paga }, ...extrato]
  } else dinheiro += g.quanto
  const numeros = g.quanto > 0 ? { ...c.numeros, ganho: c.numeros.ganho + g.quanto } : c.numeros
  return { ...c, dinheiro, divida, numeros, extrato: extrato.slice(0, CARREIRA.extrato) }
}

/** Compra um carro (null: não dá, já tem ou falta dinheiro). O primeiro vira o atual. */
export function comprarCarro(c: Carreira, carro: CarroV4): Carreira | null {
  const preco = precoDoCarro(carro)
  if (c.carros.includes(carro.id) || c.dinheiro < preco) return null
  return { ...c, dinheiro: c.dinheiro - preco, carros: [...c.carros, carro.id], atual: c.atual ?? carro.id, extrato: anotar(c, `Compra: ${carro.nome}`, -preco) }
}

/** Uma linha de gasto no extrato (o dinheiro quem mexe é quem chama). */
export const anotar = (c: Carreira, oque: string, quanto: number): Ganho[] => (quanto ? [{ oque, quanto }, ...c.extrato].slice(0, CARREIRA.extrato) : c.extrato)

/** Vende um carro seu pela `revenda` do preço (o último não: sem carro não há carreira). As peças vão junto. */
export function venderCarro(c: Carreira, carro: CarroV4): Carreira | null {
  if (!c.carros.includes(carro.id) || c.carros.length < 2) return null
  const carros = c.carros.filter((x) => x !== carro.id)
  const pecas = { ...c.pecas }, prep = { ...c.prep }, dano = { ...c.dano }
  delete pecas[carro.id]; delete prep[carro.id]; delete dano[carro.id]
  const valor = Math.round(precoDoCarro(carro) * CARREIRA.revenda)
  return {
    ...c, dinheiro: c.dinheiro + valor, carros, pecas, prep, dano, atual: c.atual === carro.id ? carros[0] : c.atual,
    // o carro que estava na aposta saiu da garagem: a aposta cai
    aposta: c.aposta?.carro === carro.id ? null : c.aposta, extrato: anotar(c, `Venda: ${carro.nome}`, valor),
  }
}

export const prepDe = (c: Carreira, carro: string): Preparacao => c.prep[carro] ?? PREPARACAO_ORIGINAL
export const temPeca = (c: Carreira, carro: string, grupo: GrupoPrep, k: number) => k === 0 || !!c.pecas[carro]?.includes(`${grupo}:${k}`)

/**
 * Instala a peça `k` do grupo no carro: comprada antes, de graça; senão paga o preço. A original
 * sempre de graça (a peça comprada fica guardada). null: o carro não é seu ou falta dinheiro.
 */
export function instalarPeca(c: Carreira, carro: CarroV4, grupo: GrupoPrep, k: number): Carreira | null {
  if (!c.carros.includes(carro.id) || !GRUPOS_PREP.find((g) => g.chave === grupo)?.pecas[k]) return null
  const tem = temPeca(c, carro.id, grupo, k), preco = tem ? 0 : precoDaPeca(carro, grupo, k)
  if (c.dinheiro < preco) return null
  return {
    ...c, dinheiro: c.dinheiro - preco, extrato: anotar(c, `Peça: ${GRUPOS_PREP.find((g) => g.chave === grupo)!.pecas[k].nome} (${carro.nome})`, -preco),
    pecas: tem ? c.pecas : { ...c.pecas, [carro.id]: [...(c.pecas[carro.id] ?? []), `${grupo}:${k}`] },
    prep: { ...c.prep, [carro.id]: { ...prepDe(c, carro.id), [grupo]: k } },
  }
}

/**
 * A copa está aberta pela regra antiga: a primeira sempre; as outras com pódio na anterior. Desde
 * 24/12 o calendário da temporada abre as copas pelo nível (carreira-temporada.ts); isto fica para
 * a copa avulsa e para quem já tinha a copa aberta.
 */
export function copaAberta(c: Carreira, copa: string): boolean {
  const k = COPAS.findIndex((x) => x.id === copa)
  if (k <= 0) return k === 0
  const antes = c.melhor[COPAS[k - 1].id]
  return antes !== undefined && antes <= 3
}

const reais = (n: number) => `R$ ${Math.round(n).toLocaleString("pt-BR")}`
export { reais }

/** O prêmio de uma etapa (posição 0 = vencedor). */
export function premioDaEtapa(pos: number, fora: boolean, copa: string, nivel: Nivel): number {
  if (fora) return 0
  return Math.round((PREMIO_ETAPA[pos] ?? PREMIO_RESTO) * (PESO_COPA[copa] ?? 1) * PESO_NIVEL[nivel])
}
export function premioDaCopa(pos: number, copa: string, nivel: Nivel): number {
  return Math.round((PREMIO_COPA[pos - 1] ?? 0) * (PESO_COPA[copa] ?? 1) * PESO_NIVEL[nivel])
}

/**
 * Paga a etapa `k` que o campeonato acabou de somar (e o troféu, se ela fechou a copa). O
 * campeonato soma cada etapa uma vez só (`somarEtapa`): esta conta segue ele.
 */
export function pagarEtapa(c: Carreira, camp: Campeonato, k: number, eu: string): { carreira: Carreira; ganhos: Ganho[] } {
  const r = camp.resultados[k], copa = copaDe(camp), ganhos: Ganho[] = []
  const i = r?.ordem.findIndex((x) => x.nome === eu) ?? -1
  if (i >= 0) {
    const q = Math.round(premioDaEtapa(i, r.ordem[i].fora, camp.copa, camp.nivel) * (camp.premio ?? 1))
    if (q > 0) ganhos.push({ oque: `${copa.nome}, etapa ${k + 1}: ${i + 1}º`, quanto: q })
  }
  let nova = c
  if (acabou(camp)) {
    const pos = posicaoFinal(camp)!, q = Math.round(premioDaCopa(pos, camp.copa, camp.nivel) * (camp.premio ?? 1))
    if (q > 0) ganhos.push({ oque: `${copa.nome}: troféu de ${pos}º`, quanto: q })
    const antes = c.melhor[camp.copa]
    if (antes === undefined || pos < antes) nova = { ...nova, melhor: { ...nova.melhor, [camp.copa]: pos } }
  }
  for (const g of ganhos) nova = somar(nova, g)
  return { carreira: nova, ganhos }
}

// ---------- no navegador ----------

export const CHAVE_CARREIRA = "autodash_v4_carreira"

const ehPrep = (p: unknown): p is Preparacao => !!p && typeof p === "object"
  && GRUPOS_PREP.every((g) => { const v = (p as Record<string, unknown>)[g.chave] ?? 0; return Number.isInteger(v) && (v as number) >= 0 && (v as number) < g.pecas.length })

/** O que o save antigo (antes de 24/12) já tinha: isso tem que valer, ou o save não é da carreira. */
function valida(v: unknown): v is Pick<Carreira, "dinheiro" | "carros" | "atual" | "pecas" | "prep" | "melhor" | "extrato"> {
  const c = v as Partial<Carreira> | null
  return !!c && typeof c.dinheiro === "number" && Number.isFinite(c.dinheiro) && Array.isArray(c.carros) && c.carros.every((x) => CARROS_CARREIRA.some((k) => k.id === x))
    && (c.atual === null || (typeof c.atual === "string" && c.carros.includes(c.atual)))
    && !!c.pecas && typeof c.pecas === "object" && Object.values(c.pecas).every((l) => Array.isArray(l) && l.every((x) => typeof x === "string"))
    && !!c.prep && typeof c.prep === "object" && Object.values(c.prep).every(ehPrep)
    && !!c.melhor && typeof c.melhor === "object" && Array.isArray(c.extrato)
}

const objeto = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v)
const numero = (v: unknown, padrao = 0) => (typeof v === "number" && Number.isFinite(v) ? v : padrao)
const soNumeros = (v: unknown): Record<string, number> => (objeto(v) ? Object.fromEntries(Object.entries(v).filter(([, x]) => typeof x === "number" && Number.isFinite(x))) as Record<string, number> : {})

/**
 * Lê o save e completa o que falta: o antigo (só dinheiro, carros, peças, copas e extrato) vira a
 * temporada 1 com a reputação das copas que já tinha (pódio vale mais), sem perder nada; o novo
 * passa campo por campo, e o que estiver estragado volta ao começo só naquele campo.
 */
export function migrar(v: unknown): Carreira | null {
  if (!valida(v)) return null
  const o = v as unknown as Record<string, unknown>, z = novaCarreira()
  const antigo = o.versao !== 2
  const xpDasCopas = Object.values(v.melhor).reduce<number>((a, pos) => a + (typeof pos === "number" ? (pos <= 3 ? CARREIRA.xpPodioAntigo : CARREIRA.xpCopaAntiga) : 0), 0)
  const n = objeto(o.numeros) ? o.numeros : {}
  const mv = objeto(n.melhorVolta) && typeof n.melhorVolta.pista === "string" && typeof n.melhorVolta.tempo === "number" ? { pista: n.melhorVolta.pista, tempo: n.melhorVolta.tempo } : null
  const placar = objeto(o.placar) ? Object.fromEntries(Object.entries(o.placar).filter(([, p]) => objeto(p)).map(([k, p]) => [k, { ganhou: numero((p as Record<string, unknown>).ganhou), perdeu: numero((p as Record<string, unknown>).perdeu) }])) : {}
  const feitos = objeto(o.feitos) ? Object.fromEntries(Object.entries(o.feitos).filter(([, f]) => objeto(f) && typeof f.nota === "number").map(([k, f]) => {
    const x = f as Record<string, unknown>
    return [k, { nota: Math.max(0, Math.min(1, x.nota as number)), texto: typeof x.texto === "string" ? x.texto : "", ...(typeof x.pos === "number" ? { pos: x.pos } : {}) }]
  })) : {}
  const caixa = Array.isArray(o.caixa) ? (o.caixa as unknown[]).filter((m): m is Mensagem => objeto(m) && typeof m.id === "number" && typeof m.titulo === "string" && typeof m.texto === "string" && typeof m.de === "string").slice(0, CARREIRA.caixa) : []
  const contrato = objeto(o.patrocinio) && typeof o.patrocinio.id === "string" && Array.isArray(o.patrocinio.metas) ? o.patrocinio as unknown as Contrato : null
  const aposta = objeto(o.aposta) && typeof o.aposta.rival === "string" && typeof o.aposta.carro === "string" && v.carros.includes(o.aposta.carro) ? { rival: o.aposta.rival, carro: o.aposta.carro } : null
  const c: Carreira = {
    ...z,
    dinheiro: v.dinheiro, carros: [...v.carros], atual: v.atual, pecas: v.pecas, prep: v.prep, melhor: v.melhor, extrato: v.extrato.slice(0, CARREIRA.extrato),
    xp: antigo ? xpDasCopas : Math.max(0, numero(o.xp)),
    temporada: Math.max(1, Math.floor(numero(o.temporada, 1))),
    feitos, placar, tabela: soNumeros(o.tabela),
    numeros: { provas: numero(n.provas), vitorias: numero(n.vitorias), podios: numero(n.podios), ganho: numero(n.ganho), xp: numero(n.xp), ultrapassagens: numero(n.ultrapassagens), melhorVolta: mv },
    patrocinio: contrato,
    engenheiro: Math.max(0, Math.min(CARREIRA.engenheiros - 1, Math.floor(numero(o.engenheiro)))),
    dano: Object.fromEntries(Object.entries(soNumeros(o.dano)).filter(([k]) => v.carros.includes(k)).map(([k, d]) => [k, Math.max(0, Math.min(1, d))])),
    divida: Math.max(0, numero(o.divida)),
    caixa,
    historico: Array.isArray(o.historico) ? (o.historico as unknown[]).filter((r): r is Retrospectiva => objeto(r) && typeof r.temporada === "number") : [],
    aposta,
    inscricoes: Array.isArray(o.inscricoes) ? (o.inscricoes as unknown[]).filter((x): x is string => typeof x === "string") : [],
    seq: Math.max(numero(o.seq, 1), ...caixa.map((m) => m.id + 1), 1),
    ...(lerHistoria(o.historia) ? { historia: lerHistoria(o.historia)! } : {}),
  }
  if (!antigo) return c
  // o save antigo ganha um recado da empresária explicando o que mudou
  const m: Mensagem = {
    id: c.seq, de: "empresario", nome: "Marta Quintela", titulo: "A carreira mudou", lida: false, temporada: 1,
    texto: "Agora são temporadas com calendário: copas, duelos, eliminação, drift, arrancada e resistência. O seu dinheiro, os carros e as peças vieram junto, e as copas que você correu viraram reputação.",
  }
  return { ...c, seq: c.seq + 1, caixa: [m, ...c.caixa] }
}

export function lerCarreira(): Carreira | null {
  try { return migrar(JSON.parse(ler(CHAVE_CARREIRA) ?? "null")) } catch { return null }
}
export const gravarCarreira = (c: Carreira | null) => gravar(CHAVE_CARREIRA, JSON.stringify(c))
