// AutoDash V4 — os eventos da carreira (dono, 24/12: "suba o nível do carreira, suba mesmo"): do
// calendário (carreira-temporada.ts) para a prova do jogo (prova.ts) e do resultado de volta para
// a carreira: o prêmio, a reputação, o placar contra os rivais, a tabela da temporada, as metas do
// patrocinador, o dano a consertar e as mensagens. Também a largada (inscrição e reparo), a aposta
// de carro e o fecho da temporada com a retrospectiva.
// Todos os tipos usam o motor que já existe: a corrida de sempre (com grade, eliminação, duelo e
// parada obrigatória ligados pela prova), o relógio, o drift do Parque e a arrancada. Os que dá para
// tentar de novo (relógio, drift, arrancada) pagam só o que melhorar.
import type { Campeonato } from "./campeonato"
import { acabou, copaDe, novoCampeonato, posicaoFinal, proximaProva, PONTOS } from "./campeonato"
import { type Carreira, type Ganho, type Retrospectiva, CARREIRA, numerosZerados, prepDe, precoDoCarro, somar } from "./carreira"
import { CARROS, type Classe } from "./carros"
import { EU } from "./corrida"
import { hashSemente } from "./disputa"
import { MEDALHAS, metas } from "./medalhas"
import { PISTAS } from "./pista"
import type { Feito, Prova } from "./prova"
import { RIVAIS } from "./rivais"
import { amassar, consertar, dicaDoEngenheiro, engenheiroDe, ENGENHEIROS } from "./carreira-equipe"
import { EMPRESARIO, comentarioDoEmpresario, escrever, novoArqui, provocacao } from "./carreira-mensagens"
import { type Fato, adesivoDe, avancar, patrocinadorDe, textoDaMeta } from "./carreira-patrocinio"
import { arquirrival, carroDoRival, contarPlacar, personaDe } from "./carreira-rivais"
import { comHistoria, fecharCapitulo, jeitoDaCarreira, vestirProva } from "./carreira-historia"
import {
  type EventoCarreira, NIVEL_CLASSE, NOME_TIPO, REGRA_TIPO, REPETE, dificuldade, eventosDaTemporada, nivelDe, proximoEvento, tituloDoNivel,
} from "./carreira-temporada"

type FeitoCorrida = Extract<Feito, { tipo: "corrida" }>

/** O carro de corrida mais caro paga mais (o protótipo corre contra protótipos). */
export const PESO_CLASSE: Record<Classe, number> = { rua: 1, gt: 1.6, prototipo: 2.4 }
/** Fração do prêmio cheio por posição na corrida (daí para trás, `FRACAO_RESTO`). */
export const FRACAO_POS: readonly number[] = [1, 0.7, 0.55, 0.42, 0.33, 0.26, 0.2, 0.16]
export const FRACAO_RESTO = 0.1
/** XP por posição na corrida, e os extras. */
export const XP = {
  pos: [100, 75, 60, 50, 40, 32, 26, 20] as readonly number[], resto: 15, fora: 5,
  ultrapassagem: 10, maxUltrapassagens: 5, limpa: 25, voltaRapida: 20, duelo: 40,
  /** Nos que não são corrida: XP do prêmio cheio (o que a nota pagar dele). */
  semCorrida: 80,
  /** Troféu da copa: campeão, vice e terceiro. */
  copa: [150, 90, 60] as readonly number[],
}
/**
 * As copas na carreira pagam esta fração da tabela do campeonato (carreira.ts PREMIO_ETAPA): com
 * os outros eventos do ano, a tabela cheia dava um protótipo numa temporada (medido na simulação
 * do teste: R$ 320 mil vencendo tudo; com 0,45, ~R$ 120 mil, um GT e peças).
 */
export const COPA_NA_CARREIRA = 0.45
/** Fração do prêmio pelos pontos do drift (o maior que alcançar). */
export const NOTA_DRIFT: readonly [number, number][] = [[25000, 1], [15000, 0.6], [8000, 0.3], [1, 0.1]]
/** Prêmio de quem fecha a temporada no alto da tabela: campeão, vice, terceiro (× a dificuldade do ano). */
export const PREMIO_TEMPORADA: readonly number[] = [15000, 8000, 5000]

const classeDo = (carro: string | null): Classe => CARROS.find((x) => x.id === carro)?.classe ?? "rua"
const nomePista = (id?: string) => PISTAS.find((p) => p.id === id)?.nome ?? id ?? ""

export const eventoPorId = (c: Carreira, id: string) => eventosDaTemporada(c).find((e) => e.id === id) ?? null

/** R$ que o evento paga com a nota (1 = vencer, ouro) no carro em que se corre. */
export const premioDoEvento = (ev: EventoCarreira, nota: number, carro: string | null) => Math.round(ev.premio * PESO_CLASSE[classeDo(carro)] * nota / 50) * 50

/** A nota do contra o relógio pela medalha da melhor volta (sem medalha ainda paga um pouco). */
export const NOTA_RELOGIO = { ouro: 1, prata: 0.6, bronze: 0.35, sem: 0.1 } as const

/**
 * Quanto cada medalha do contra o relógio paga agora (estudo 21): só o que falta receber, como
 * `pagarNota` (repetir a mesma medalha não paga de novo). Vai na prova para o placar mostrar o R$.
 */
export function premiosDoRelogio(c: Carreira, ev: EventoCarreira): Record<keyof typeof NOTA_RELOGIO, number> {
  const feito = c.feitos[ev.id], antes = feito?.nota ?? 0
  const falta = (nota: number) => (feito && nota <= antes ? 0 : Math.max(0, premioDoEvento(ev, nota, c.atual) - premioDoEvento(ev, antes, c.atual)))
  return { ouro: falta(NOTA_RELOGIO.ouro), prata: falta(NOTA_RELOGIO.prata), bronze: falta(NOTA_RELOGIO.bronze), sem: falta(NOTA_RELOGIO.sem) }
}

/** O multiplicador de prêmio das copas da carreira (a temporada e a classe do carro). */
export const premioDaCopaNaCarreira = (c: Carreira, carro: string | null) => dificuldade(c.temporada).premio * PESO_CLASSE[classeDo(carro)] * COPA_NA_CARREIRA

// ---------- a largada ----------

/**
 * Antes de largar: a inscrição (uma vez por evento na temporada) e o reparo do carro (pago; o que
 * faltar vira dívida, carreira-equipe.ts). null: não dá para entrar (sem carro ou sem a inscrição).
 */
export function largar(c: Carreira, ev: EventoCarreira | null): Carreira | null {
  if (!c.atual) return null
  let n = consertar(c, c.atual)
  if (ev && ev.inscricao > 0 && !n.inscricoes.includes(ev.id)) {
    if (n.dinheiro < ev.inscricao) return null
    n = { ...n, dinheiro: n.dinheiro - ev.inscricao, inscricoes: [...n.inscricoes, ev.id], extrato: [{ oque: `Inscrição: ${ev.nome}`, quanto: -ev.inscricao }, ...n.extrato].slice(0, CARREIRA.extrato) }
  }
  return n
}

/** A grade das provas avulsas: os rivais sorteados pela semente e você um pouco atrás do meio. */
function gradeDe(nomes: readonly string[], semente: number): string[] {
  const g = [...nomes].sort((a, b) => hashSemente(semente, a, "grade") - hashSemente(semente, b, "grade"))
  g.splice(Math.ceil(g.length * 0.6), 0, EU)
  return g
}

/**
 * Os extras da carreira em toda prova dela: peças, engenheiro, adesivo do patrocinador, a volta ao
 * hub e o jeito dos rivais do capítulo da história (educados no começo, sujos no fim: estudo 22).
 */
function daCarreira(c: Carreira): Pick<Prova, "prep" | "daCarreira" | "equipe" | "adesivo" | "rivais"> {
  const e = engenheiroDe(c), adesivo = adesivoDe(c)
  return { prep: prepDe(c, c.atual!), daCarreira: true, rivais: jeitoDaCarreira(c), ...(e.equipe > 1 ? { equipe: e.equipe } : {}), ...(adesivo ? { adesivo } : {}) }
}

/**
 * A prova de um evento avulso (as copas viram campeonato: `copaDoEvento`). `acerto` é o do lobby;
 * `semente` muda os rivais de uma tentativa para a outra.
 */
export function provaDoEvento(c: Carreira, ev: EventoCarreira, acerto: string, semente: number): Prova {
  const p = provaCrua(c, ev, acerto, semente)
  return ev.historia ? vestirProva(ev, p) : p
}

function provaCrua(c: Carreira, ev: EventoCarreira, acerto: string, semente: number): Prova {
  const carro = c.atual!, classe = classeDo(carro)
  const base: Prova = {
    modo: "corrida", titulo: `Carreira · ${ev.nome}`, linha: `${NOME_TIPO[ev.tipo]} · ${ev.pista ? nomePista(ev.pista) : REGRA_TIPO[ev.tipo]}`,
    carro, acerto, clima: { estacao: "pista", tempo: ev.tempo }, semente, evento: ev.id, ...daCarreira(c), ...(ev.nitro ? { nitro: true } : {}),
  }
  if (ev.tipo === "relogio") return { ...base, modo: "relogio", pista: ev.pista, linha: `Três voltas no ${nomePista(ev.pista)} contra o fantasma do ouro: ouro paga tudo`, premioRelogio: premiosDoRelogio(c, ev) }
  if (ev.tipo === "drift") return { ...base, modo: "drift", linha: "Três voltas no Parque de Drift: 25 mil pontos pagam tudo" }
  if (ev.tipo === "arrancada") return { ...base, modo: "arrancada", linha: "402 m contra um rival: ganhar paga" }
  const corrida: Prova = { ...base, pista: ev.pista, nivel: ev.nivel, voltas: ev.voltas, quantos: ev.quantos, folgaRivais: ev.folga, campeonato: true }
  if ((ev.tipo === "duelo" || ev.tipo === "aposta") && ev.rival) {
    const carroRival = carroDoRival(ev.rival, classe)
    return { ...corrida, quem: [ev.rival], grade: [ev.rival, EU], ...(carroRival ? { carrosRivais: { [ev.rival]: carroRival } } : {}), linha: `${personaDe(ev.rival)?.nome ?? ev.rival} larga na pole · ${nomePista(ev.pista)}` }
  }
  const grade = gradeDe(RIVAIS.slice(0, ev.quantos).map((r) => r.nome), semente)
  if (ev.tipo === "eliminacao") return { ...corrida, grade, eliminacao: true }
  if (ev.tipo === "resistencia") return { ...corrida, grade, paradaObrigatoria: true, combustivel: true, linha: `${ev.voltas} voltas no ${nomePista(ev.pista)} · parada no box obrigatória` }
  return { ...corrida, grade }
}

/** A copa de um evento: um campeonato da carreira com a dificuldade e o prêmio do ano. */
export function copaDoEvento(c: Carreira, ev: EventoCarreira, acerto: string, semente: number): Campeonato {
  return novoCampeonato({
    copa: ev.copa!, carro: c.atual!, acerto, nivel: ev.nivel, quantos: ev.quantos, classificacao: false, semente, carreira: true,
    evento: ev.id, folga: ev.folga, premio: premioDaCopaNaCarreira(c, c.atual), ...(ev.nitro ? { nitro: true } : {}),
  })
}

/** A próxima etapa de uma copa da carreira, com as peças, o engenheiro e o adesivo dela. */
export function provaDaEtapa(camp: Campeonato, c: Carreira): Prova | null {
  const p = proximaProva(camp, prepDe(c, camp.carro))
  if (!p) return null
  const e = engenheiroDe(c), adesivo = adesivoDe(c)
  return { ...p, rivais: jeitoDaCarreira(c), ...(e.equipe > 1 ? { equipe: e.equipe } : {}), ...(adesivo ? { adesivo } : {}) }
}

// ---------- o resultado ----------

export interface Saida { carreira: Carreira; ganhos: Ganho[] }

/** Paga a nota nova do evento, se melhorou a que ele já tinha (o relógio, o drift e a arrancada repetem). */
function pagarNota(c: Carreira, ev: EventoCarreira, nota: number, texto: string, pos: number | undefined, ganhos: Ganho[]): { c: Carreira; melhorou: number } {
  const antes = c.feitos[ev.id]?.nota ?? 0
  if (c.feitos[ev.id] && nota <= antes) return { c, melhorou: 0 }
  const q = premioDoEvento(ev, nota, c.atual) - premioDoEvento(ev, antes, c.atual)
  let n: Carreira = { ...c, feitos: { ...c.feitos, [ev.id]: { nota, texto, ...(pos !== undefined ? { pos } : {}) } } }
  if (q > 0) { const g = { oque: `${ev.nome}: ${texto}`, quanto: q }; ganhos.push(g); n = somar(n, g) }
  return { c: n, melhorou: nota - antes }
}

/** XP e o aviso de nível novo (o que ele abre). */
function ganharXp(c: Carreira, xp: number): Carreira {
  if (xp <= 0) return c
  const antes = nivelDe(c.xp)
  let n: Carreira = { ...c, xp: c.xp + xp, numeros: { ...c.numeros, xp: c.numeros.xp + xp } }
  const agora = nivelDe(n.xp)
  if (agora > antes) {
    const abre: string[] = []
    const evs = eventosDaTemporada(n).filter((e) => e.nivelMin > antes && e.nivelMin <= agora).map((e) => e.nome)
    if (evs.length) abre.push(`os eventos ${evs.join(", ")}`)
    for (const [k, v] of Object.entries(NIVEL_CLASSE)) if (v > antes && v <= agora) abre.push(k === "gt" ? "os carros GT na concessionária" : "os protótipos na concessionária")
    const eng = ENGENHEIROS.filter((e) => e.nivel > antes && e.nivel <= agora).map((e) => e.nome)
    if (eng.length) abre.push(`o engenheiro ${eng.join(" e ")}`)
    n = escrever(n, "empresario", EMPRESARIO, `Nível ${agora}: ${tituloDoNivel(agora)}`, `A reputação subiu.${abre.length ? ` Abriu ${abre.join("; ")}.` : ""} Peças novas também apareceram na oficina.`)
  }
  return n
}

/** O patrocinador anda com o fato: paga as metas cumpridas e escreve. */
function patrocinar(c: Carreira, f: Fato, ganhos: Ganho[]): Carreira {
  if (!c.patrocinio || c.patrocinio.temporada !== c.temporada) return c
  const { contrato, cumpridas } = avancar(c.patrocinio, f), p = patrocinadorDe(contrato.id)
  let n: Carreira = { ...c, patrocinio: contrato }
  for (const m of cumpridas) {
    const g = { oque: `${p?.nome ?? "Patrocínio"}: ${textoDaMeta(m.meta)}`, quanto: m.paga }
    ganhos.push(g); n = somar(n, g)
    n = escrever(n, "patrocinio", p?.nome ?? "Patrocinador", "Meta cumprida", `"${textoDaMeta(m.meta)}": está pago, ${m.paga.toLocaleString("pt-BR")} na sua conta. Continua assim que o adesivo fica.`)
  }
  return n
}

/** O arquirrival novo e o recado dele (ou de quem te enfrentou no duelo). */
function rivalidade(c: Carreira, antes: string | null, ordem: readonly { nome: string }[], duelo?: string): Carreira {
  const agora = arquirrival(c)
  let n = c
  if (agora && agora !== antes) n = novoArqui(n, agora)
  const eu = ordem.findIndex((x) => x.nome === EU)
  for (const quem of new Set([agora && agora === antes ? agora : null, duelo ?? null])) {
    if (!quem) continue
    const k = ordem.findIndex((x) => x.nome === quem)
    if (k >= 0 && eu >= 0) n = provocacao(n, quem, k < eu, quem === agora)
  }
  return n
}

/** A dica do engenheiro para a próxima prova, quando ele tem o que dizer. */
function dicaParaAProxima(c: Carreira): Carreira {
  const prox = proximoEvento(c), dica = prox && dicaDoEngenheiro(c, prox)
  return dica ? escrever(c, "engenheiro", engenheiroDe(c).nome, `Para ${prox.nome}`, dica) : c
}

/**
 * Uma corrida da carreira acabou: a avulsa (com `prova.evento`) ou a etapa de uma copa (o prêmio
 * da etapa já foi pago por carreira.ts `pagarEtapa`). `ordem` é a chegada de todos (aoEtapa); o
 * feito traz a posição, a largada, o dano e as paradas.
 */
export function registrarCorrida(c: Carreira, prova: Prova, ordem: readonly { nome: string; fora: boolean }[], f: FeitoCorrida): Saida {
  const ev = prova.evento ? eventoPorId(c, prova.evento) : null, ganhos: Ganho[] = []
  if (prova.evento && (!ev || c.feitos[ev.id])) return { carreira: c, ganhos } // já contado (ou de outra temporada)
  const elim = !!prova.eliminacao
  // resistência sem a parada obrigatória: o resultado não vale (vai para o fim, sem prêmio nem pontos)
  const semParada = !!prova.paradaObrigatoria && (f.paradas ?? 0) < 1
  const fora = semParada || (f.abandonou && !elim)
  const lista = semParada ? [...ordem.filter((x) => x.nome !== EU), { nome: EU, fora: true }] : ordem
  const pos = semParada ? f.de : f.pos
  const limpa = !fora && f.penal === 0 && (f.dano ?? 0) < 0.05
  const passou = fora ? 0 : Math.max(0, f.largou - pos)
  const ouro = MEDALHAS[f.pista]?.[prova.carro]?.ouro
  const rapida = f.melhorVolta != null && ouro !== undefined && f.melhorVolta <= ouro
  const antesArqui = arquirrival(c)

  // os números, o placar contra os rivais e a tabela da temporada
  const tabela = { ...c.tabela }
  // na eliminação todo mundo pontua pela ordem em que saiu
  lista.forEach((x, i) => { if (!x.fora || elim) tabela[x.nome] = (tabela[x.nome] ?? 0) + (PONTOS[i] ?? 0) })
  const mv = c.numeros.melhorVolta, volta = f.melhorVolta ?? null
  let n: Carreira = {
    ...c, tabela, placar: contarPlacar(c.placar, lista),
    numeros: {
      ...c.numeros, provas: c.numeros.provas + 1, vitorias: c.numeros.vitorias + (!fora && pos === 1 ? 1 : 0), podios: c.numeros.podios + (!fora && pos <= 3 ? 1 : 0),
      ultrapassagens: c.numeros.ultrapassagens + passou,
      // a melhor volta da temporada é a mais rápida em relação ao ouro da pista (pistas de tamanhos diferentes)
      melhorVolta: volta !== null && ouro !== undefined && (!mv || volta / ouro < mv.tempo / (MEDALHAS[mv.pista]?.[prova.carro]?.ouro ?? mv.tempo)) ? { pista: f.pista, tempo: volta } : mv,
    },
  }
  n = amassar(n, prova.carro, f.dano ?? 0)

  // XP: a posição, quem passou, a prova limpa e a volta rápida
  const duelo = ev?.tipo === "duelo" || ev?.tipo === "aposta"
  let xp = fora ? XP.fora : (XP.pos[pos - 1] ?? XP.resto)
  xp += Math.min(XP.maxUltrapassagens, passou) * XP.ultrapassagem + (limpa ? XP.limpa : 0) + (rapida ? XP.voltaRapida : 0) + (duelo && pos === 1 && !fora ? XP.duelo : 0)
  n = ganharXp(n, xp)

  // o prêmio do evento avulso (a etapa da copa já pagou)
  if (ev) {
    const nota = fora && !elim ? 0 : duelo ? (pos === 1 ? 1 : 0.15) : FRACAO_POS[pos - 1] ?? FRACAO_RESTO
    const texto = semParada ? "sem a parada obrigatória" : fora && !elim ? "abandonou" : elim && f.abandonou ? `eliminado, ${pos}º` : `${pos}º de ${f.de}`
    n = pagarNota(n, ev, nota, texto, pos, ganhos).c
    if (ev.tipo === "aposta") n = resolverAposta(n, ev, !fora && pos === 1)
    n = comentarioDoEmpresario(n, ev.nome, fora && !elim ? null : pos, f.de)
    // a prova-chave da história: o objetivo do capítulo, a reação do rival e o capítulo seguinte
    if (ev.historia) n = fecharCapitulo(n, ev, { pos, fora: fora && !elim, ordem: lista, limpa, freioRua: (prova.prep?.freio ?? 0) === 0 }, ganhos)
  }
  n = patrocinar(n, { pos: fora ? null : pos, limpa, chuva: f.molhado, ultrapassagens: passou }, ganhos)
  n = rivalidade(n, antesArqui, lista, duelo ? ev?.rival : undefined)
  if (ev) n = dicaParaAProxima(n)
  return { carreira: n, ganhos }
}

/** Uma prova da carreira que não é corrida (o relógio, o drift, a arrancada) mandou um feito. */
export function registrarProva(c: Carreira, prova: Prova, f: Feito): Saida {
  const ev = prova.evento ? eventoPorId(c, prova.evento) : null, ganhos: Ganho[] = []
  if (!ev || !REPETE.has(ev.tipo)) return { carreira: c, ganhos }
  let nota = -1, texto = "", fato: Fato | null = null
  if (ev.tipo === "relogio" && f.tipo === "volta" && f.pista === ev.pista) {
    const m = metas(f.pista, f.carro, f.tempo).tem
    nota = NOTA_RELOGIO[m ?? "sem"]
    texto = m ? `volta de ${m}` : "volta sem medalha"
  } else if (ev.tipo === "drift" && f.tipo === "drift") {
    nota = NOTA_DRIFT.find(([p]) => f.pontos >= p)?.[1] ?? -1
    texto = `${f.pontos.toLocaleString("pt-BR")} pontos`
    fato = { pos: null, limpa: false, chuva: false, ultrapassagens: 0, drift: f.pontos }
  } else if (ev.tipo === "arrancada" && f.tipo === "arrancada") {
    nota = f.ganhou ? 1 : 0.1
    texto = f.ganhou ? "venceu" : "perdeu"
    fato = { pos: null, limpa: false, chuva: false, ultrapassagens: 0, arrancada: f.ganhou }
  }
  if (nota < 0) return { carreira: c, ganhos }
  const primeira = !c.feitos[ev.id]
  const r = pagarNota(c, ev, nota, texto, undefined, ganhos)
  let n = r.c
  if (r.melhorou > 0) n = ganharXp(n, Math.round(XP.semCorrida * r.melhorou))
  if (primeira) n = { ...n, numeros: { ...n.numeros, provas: n.numeros.provas + 1 } }
  if (fato) n = patrocinar(n, fato, ganhos)
  if (primeira) n = comentarioDoEmpresario(n, ev.nome, null, 0)
  return { carreira: n, ganhos }
}

/** A copa da carreira acabou: o evento fecha com a posição final, a reputação do troféu e as mensagens. */
export function fecharCopa(c: Carreira, camp: Campeonato): Saida {
  const ganhos: Ganho[] = []
  if (!camp.carreira || !camp.evento || !acabou(camp) || c.feitos[camp.evento]) return { carreira: c, ganhos }
  const pos = posicaoFinal(camp)!, copa = copaDe(camp)
  let n: Carreira = { ...c, feitos: { ...c.feitos, [camp.evento]: { nota: pos <= 3 ? [1, 0.6, 0.4][pos - 1] : 0.2, texto: pos === 1 ? "campeão" : `${pos}º na copa`, pos } } }
  n = ganharXp(n, XP.copa[pos - 1] ?? 0)
  n = escrever(n, "empresario", EMPRESARIO, copa.nome, pos === 1 ? "Campeão da copa! Isso abre portas: patrocinador gosta de troféu." : pos <= 3 ? `Pódio na copa, ${pos}º. Bom para a reputação.` : `${pos}º na copa. Dá para mais: olha a oficina antes da próxima.`)
  return { carreira: dicaParaAProxima(n), ganhos }
}

// ---------- a aposta de carro ----------

/** Aceita a aposta: `carro` (seu, não o único) vai na mesa contra o carro do arquirrival. */
export function apostar(c: Carreira, rival: string, carro: string): Carreira | null {
  if (c.carros.length < 2 || !c.carros.includes(carro)) return null
  return { ...c, aposta: { rival, carro } }
}

/** O carro que o rival põe na mesa: o dele na classe do seu carro apostado. */
export const carroDaAposta = (c: Carreira): string | null => (c.aposta ? carroDoRival(c.aposta.rival, classeDo(c.aposta.carro)) ?? null : null)

/** Ganhou: leva o carro do rival (se já tiver um igual, o valor dele). Perdeu: o seu carro vai embora. */
export function resolverAposta(c: Carreira, ev: EventoCarreira, ganhou: boolean): Carreira {
  const a = c.aposta
  if (!a) return c
  const p = personaDe(ev.rival ?? a.rival), deles = carroDaAposta(c), nome = (id: string | null) => CARROS.find((x) => x.id === id)?.nome ?? id ?? ""
  let n: Carreira = { ...c, aposta: null }
  if (ganhou) {
    if (deles && !n.carros.includes(deles)) n = { ...n, carros: [...n.carros, deles] }
    else if (deles) n = somar(n, { oque: `Aposta: valor do ${nome(deles)}`, quanto: precoDoCarro(CARROS.find((x) => x.id === deles)!) })
    return escrever(n, "arqui", p ? `${p.nome} "${p.apelido}"` : "Arquirrival", "A chave é sua", `Aposta é aposta. O ${nome(deles)} está na sua garagem. Ano que vem eu volto.`)
  }
  const carros = n.carros.filter((x) => x !== a.carro), pecas = { ...n.pecas }, prep = { ...n.prep }, dano = { ...n.dano }
  delete pecas[a.carro]; delete prep[a.carro]; delete dano[a.carro]
  n = { ...n, carros, pecas, prep, dano, atual: n.atual === a.carro ? carros[0] : n.atual }
  return escrever(n, "arqui", p ? `${p.nome} "${p.apelido}"` : "Arquirrival", "Obrigado pelo carro", `O ${nome(a.carro)} ficou bonito na minha garagem. Quer revanche? Ano que vem.`)
}

// ---------- o fim da temporada ----------

/** A tabela da temporada: você e os rivais, por pontos. */
export function tabelaDaTemporada(c: Carreira): { nome: string; pontos: number; eu: boolean }[] {
  const nomes = new Set([EU, ...Object.keys(c.tabela)])
  return [...nomes].map((nome) => ({ nome, pontos: c.tabela[nome] ?? 0, eu: nome === EU })).sort((a, b) => b.pontos - a.pontos || Number(b.eu) - Number(a.eu))
}

/**
 * Fecha a temporada: a retrospectiva (pódios, dinheiro ganho, melhor volta, o lugar na tabela), o
 * prêmio de quem ficou no alto, e a temporada seguinte começa (calendário novo, placar e tabela
 * zerados, contrato vencido). Carros, peças, dinheiro, reputação e engenheiro ficam.
 */
export function fecharTemporada(c: Carreira): { carreira: Carreira; retro: Retrospectiva } {
  const t = tabelaDaTemporada(c), lugar = t.findIndex((x) => x.eu) + 1
  const retro: Retrospectiva = { ...c.numeros, temporada: c.temporada, campeao: t[0]?.nome ?? EU, lugar, arqui: arquirrival(c), nivel: nivelDe(c.xp) }
  let n: Carreira = c
  const bonus = Math.round((PREMIO_TEMPORADA[lugar - 1] ?? 0) * dificuldade(c.temporada).premio)
  if (bonus && c.numeros.provas > 0) { n = somar(n, { oque: `Temporada ${c.temporada}: ${lugar}º na tabela`, quanto: bonus }); retro.ganho += bonus }
  n = {
    ...n, historico: [retro, ...n.historico].slice(0, 20), temporada: c.temporada + 1,
    feitos: {}, placar: {}, tabela: {}, numeros: numerosZerados(), patrocinio: null, aposta: null, inscricoes: [],
  }
  n = escrever(n, "empresario", EMPRESARIO, `Temporada ${c.temporada + 1}`, `${lugar === 1 ? "Campeão do ano! " : ""}Calendário novo na mesa e a concessionária trocou o estoque. Os rivais vêm mais fortes: escolhe um patrocinador e vamos.`)
  return { carreira: n, retro }
}

/** Boas-vindas da carreira nova (a migrada recebe a dela ao ler o save, carreira.ts `migrar`). */
export function boasVindas(c: Carreira): Carreira {
  return escrever(comHistoria(c), "empresario", EMPRESARIO, "Bem-vindo",
    "Sou a Marta, a sua empresária. Compre o primeiro carro, corra a Copa Estreia e vamos montar a reputação. Patrocinador gosta de pódio e de carro inteiro.")
}
