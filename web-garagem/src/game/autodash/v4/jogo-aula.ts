// AutoDash V4 — a aula da abertura no Jogo (aula-abertura.ts): a corrida de Shibuya lançada de onde
// o filme acabou (os quatro no mesmo lugar e na mesma velocidade: o corte fica escondido no mergulho
// até o TAIFU), a 1ª volta com o piloto da linha ajudando e as dicas na hora da pista, e a 2ª e a
// 3ª valendo, sem parar. A conta da aula é do aula-abertura.ts; aqui só o que mexe no jogo.
import { DURACAO, ELENCO, HEROI, MERGULHO, SEMENTE, montarElenco, passoElenco, visualDoElenco } from "./abertura"
import { type Adiante, type Aula, AULA, type Parte, type PassoDaAula, acabarAula, dicaAtual, gravarAula, medirAdiante, misturar, novaAula, passoAula } from "./aula-abertura"
import { type Carro, type Comando, HZ, estercoMax, velocidade } from "./carro"
import { CARROS } from "./carros"
import { climaDe } from "./clima"
import { nomeBotao } from "./controles"
import type { AcaoControle } from "./controles"
import { EU, gradeMarcada, largar, novaCorrida } from "./corrida"
import { distanciaCorrida } from "./disputa"
import { linhaGuardada, perfilGuardado } from "./linha"
import { MEDALHAS } from "./medalhas"
import { type Piloto, comandar } from "./piloto"
import { PASSO, PISTA_SHIBUYA, montarPista, projetar } from "./pista"
import { fatorPara, temposDosRivais } from "./ritmo"
import { RIVAIS, novosRivais } from "./rivais"
import { novasBandeiras } from "./bandeiras"
import { defDe } from "./salvos"
import type { JogoV4 as Jogo } from "./jogo"

/** O fator do perfil do piloto da aula (o da linha pintada é 0,88: ele freia um pouco antes do vermelho). */
const FATOR_DO_PILOTO = 0.85
/** O jeito de cada um (os limpos de RIVAIS: a primeira corrida não é briga de rua) e o número na porta. */
const JEITO_DO_ELENCO: Record<string, { de: string; numero: number }> = {
  KITSUNE: { de: "IKEDA", numero: 23 }, RAIJIN: { de: "VIDAL", numero: 8 }, ONI: { de: "NUNES", numero: 66 },
}

/** O que o jogo guarda da aula além da conta: o piloto da linha, o perfil dele e o que o jogador tinha. */
export interface AulaNoJogo {
  aula: Aula
  /** O câmbio do jogador: a aula corre no automático (sem gravar) e o devolve na corrida. */
  cambio: { sequencial: boolean; comEmbreagem: boolean }
  linhaAntes: boolean
  /** O retrovisor do jogador (na aula ele fica desligado: cobria a caixa da dica). */
  retroAntes: boolean
  piloto: Piloto | null
  perfil: Float64Array | null
  /** Os objetos de cada passo (o passo de 240 Hz não cria nada além do comando do piloto). */
  adiante: Adiante
  passo: PassoDaAula
}

/** Um carro no fim do filme (o mergulho incluído). */
export interface NoFimDoFilme { nome: string; x: number; y: number; psi: number; vx: number; vy: number; r: number; delta: number; marcha: number; rpm: number }
let fimGuardado: NoFimDoFilme[] | null = null

/**
 * Onde os quatro estão quando o mergulho acaba: o filme é a mesma física, fixa a 240 Hz
 * (abertura.ts `quadro`), então dá para correr ele sem tela (~1 s num PC; uma vez por visita).
 */
export function fimDoFilme(): readonly NoFimDoFilme[] {
  if (fimGuardado) return fimGuardado
  const p = montarPista(PISTA_SHIBUYA), rs = montarElenco(p), cs = rs.map((r) => r.carro), longe: number[] = []
  const n = Math.round((DURACAO + MERGULHO.dura) * HZ)
  for (let k = 0; k < n; k++) passoElenco(rs, p, longe, cs)
  fimGuardado = rs.map((r) => { const c = r.carro; return { nome: r.nome, x: c.x, y: c.y, psi: c.psi, vx: c.vx, vy: c.vy, r: c.r, delta: c.delta, marcha: c.cambio.marcha, rpm: c.cambio.rpm } })
  return fimGuardado
}

function comoNoFilme(c: Carro, f: NoFimDoFilme) {
  c.x = f.x; c.y = f.y; c.psi = f.psi; c.vx = f.vx; c.vy = f.vy; c.r = f.r; c.delta = f.delta
  c.cambio.marcha = f.marcha; c.cambio.rpm = f.rpm; c.cambio.re = false
}

/** No construtor, antes do mundo: o carro do filme (de fábrica), Shibuya e a noite seca. */
export function configurarAula(jg: Jogo, parte: Parte) {
  const taifu = CARROS.find((c) => c.id === ELENCO[HEROI].id) ?? jg.carro
  jg.carro = taifu; jg.acerto = taifu.acertos[0]; jg.def = defDe(taifu, jg.acerto)
  jg.pista = montarPista(PISTA_SHIBUYA)
  jg.modoDrift = false; jg.modoTransito = false; jg.nivelRivais = null
  jg.largada = null
  jg.clima = climaDe("verao", "seco")
  // a aula mostra as teclas dela: sem o painel de teclas e a ajuda de cima
  jg.mostrarTeclas = false; jg.teclasAuto = false; jg.mostrarAjuda = false; jg.ajudaAuto = false
  jg.aulaJogo = {
    aula: novaAula(parte), cambio: { sequencial: jg.sequencial, comEmbreagem: jg.comEmbreagem }, linhaAntes: true, retroAntes: true,
    piloto: null, perfil: null, adiante: { freada: Infinity, alvoKmh: 0 },
    passo: { t: 0, dt: 1 / HZ, kmh: 0, m: 0, L: jg.pista.comprimento, beira: Infinity, carroFreia: false },
  }
  // na aula o câmbio é o automático (o jogador pode ligar o sequencial; nada é gravado)
  if (parte === "aula") { jg.sequencial = false; jg.comEmbreagem = false }
  gravarAula(parte)
}

/** Depois da cena montada: o piloto da linha, a linha na pista e o espelho desligado. */
export function comecarAula(jg: Jogo) {
  const aj = jg.aulaJogo!
  aj.linhaAntes = jg.cena.linhaVisivel; aj.retroAntes = jg.cena.retrovisorLigado
  const tr = linhaGuardada(jg.pista), perfil = perfilGuardado(tr, jg.mundo.carro.def, FATOR_DO_PILOTO)
  aj.perfil = perfil
  aj.piloto = { trajeto: tr, alvo: (_, i) => perfil[i] }
  if (aj.aula.parte === "aula") { jg.cena.linhaVisivel = true; jg.cena.retrovisorLigado = false }
  jg.cena.corte(jg.mundo.carro.psi); jg.cena.limparMarcas()
}

/**
 * O comando da aula, antes da física: a dica de agora pelo que a pista pede, e o comando do
 * jogador misturado com o do piloto da linha pela ajuda (aula-abertura.ts misturar).
 */
export function comandoDaAula(jg: Jogo, cmd: Comando): Comando {
  const aj = jg.aulaJogo!, a = aj.aula
  if (a.parte === "corrida" || !aj.piloto || !aj.perfil) return cmd
  const w = jg.mundo, c = w.carro, p = jg.pista, v = velocidade(c)
  const auto = comandar(w, aj.piloto)
  const e = aj.passo
  e.t = w.t; e.kmh = v * 3.6; e.L = p.comprimento; e.m = distanciaCorrida(w, p.comprimento)
  e.beira = p.meia - Math.abs(w.proj.lado); e.carroFreia = auto.freio > 0.1
  const ev = passoAula(a, e, cmd, medirAdiante(aj.adiante, aj.perfil, w.proj.i, v, PASSO))
  if (ev === "boa") jg.som?.aviso("melhor")
  else if (ev === "corrida") { valendo(jg); return cmd }
  return misturar(a, cmd, auto, estercoMax(c.def, Math.max(c.vx, 0)))
}

/** A aula acabou (a linha da 1ª volta, ou o Tab): o câmbio, a linha e o espelho do jogador, e "valendo". */
function valendo(jg: Jogo) {
  const aj = jg.aulaJogo!
  acabarAula(aj.aula, jg.mundo.t)
  jg.sequencial = aj.cambio.sequencial; jg.comEmbreagem = aj.cambio.comEmbreagem
  jg.cena.linhaVisivel = aj.linhaAntes; jg.cena.retrovisorLigado = aj.retroAntes
  gravarAula("corrida")
  const c = jg.corrida, L = jg.pista.comprimento
  const volta = c ? Math.min(c.voltas, Math.max(1, Math.floor(distanciaCorrida(jg.mundo, L) / L) + 1)) : 2
  jg.aviso = { titulo: `Valendo: ${volta}ª volta de ${AULA.voltas}`, linha: "Sem ajuda agora · você contra o KITSUNE, o RAIJIN e o ONI", t: performance.now(), dura: 4000 }
  jg.som?.aviso("melhor")
}

/** Tab (ou o botão Pular): na aula, a ajuda sai e a corrida vale; na corrida, o lobby. */
export function pular(jg: Jogo) {
  const aj = jg.aulaJogo!
  if (aj.aula.parte === "corrida") { gravarAula("feita"); jg.opcoes.aoSeguir?.(); return }
  valendo(jg)
}

/**
 * A corrida da aula (jogo-corrida.ts criarRivais chama aqui): 3 voltas lançadas, sem grade nem
 * semáforo; o jogador e o KITSUNE, o RAIJIN e o ONI onde o filme os deixou, cada um no carro e no
 * visual do filme, a um ritmo tranquilo (a primeira corrida de quem acabou de aprender).
 */
export function rivaisDaAula(jg: Jogo) {
  const aj = jg.aulaJogo!
  jg.ouvido = { pos: 0, volta: 0, t: 0, ultimoSom: -Infinity }
  jg.bandeirasCorrida = novasBandeiras(); jg.bandeiraT = 0; jg.pretaBrancaAte = -Infinity
  jg.sc = null; jg.paradoDesde.clear(); jg.longeSC = []
  jg.cena.safetyCar(null)
  jg.longe = []; jg.toqueCarro = null
  jg.irParaGradeEm = null; jg.largada = null
  // de novo (o recomeçar da pausa): a aula volta ao começo dela
  aj.aula = novaAula(aj.aula.parte, jg.mundo.t)
  const fim = fimDoFilme(), w = jg.mundo, p = jg.pista, L = p.comprimento
  const eu = fim[HEROI]
  comoNoFilme(w.carro, eu)
  w.proj = projetar(p, w.carro.x, w.carro.y)
  w.voltaIni = null; w.invalida = false
  const pista = p.def.id, ref = MEDALHAS[pista]?.[jg.carro.id]?.ouro ?? null
  const tempos = ref !== null ? temposDosRivais("tranquilos", ref, 3) : null
  const outros = ELENCO.flatMap((e, k) => (k === HEROI ? [] : [{ e, k, f: fim[k] }]))
  const quais = outros.map(({ e, k, f }, q) => {
    const carro = CARROS.find((x) => x.id === e.id)!, j = JEITO_DO_ELENCO[e.nome], base = RIVAIS.find((r) => r.nome === j.de) ?? RIVAIS[0]
    const pr = projetar(p, f.x, f.y), T = tempos ? tempos[q] : null
    return { nome: e.nome, numero: j.numero, jeito: base.jeito, pintura: visualDoElenco(k).pintura, adiante: pr.s, lado: pr.lado, idCarro: carro.id, def: carro.def, fator: (T !== null && fatorPara(pista, carro.id, T)) || 0.9 }
  })
  jg.rivais = novosRivais(p, jg.carro.def, quais, SEMENTE, true, "educados")
  jg.rivais.forEach((r, q) => { comoNoFilme(r.carro, outros[q].f); r.proj = projetar(p, r.carro.x, r.carro.y, r.proj.i) })
  // a ordem de agora (quem está mais à frente na pista) e o verde já dado
  const c = novaCorrida(AULA.voltas)
  const m = (s: number) => (s > L / 2 ? s - L : s)
  const ordem = [{ nome: EU, s: m(w.proj.s) }, ...jg.rivais.map((r) => ({ nome: r.nome, s: m(r.proj.s) }))].sort((x, y) => y.s - x.s)
  gradeMarcada(c, ordem.map((o) => o.nome))
  c.semClass = true
  largar(c, w.t, w.cortes)
  jg.corrida = c
  const montados = outros.map(({ e, k }) => ({ nome: e.nome, pintura: visualDoElenco(k).pintura, def: CARROS.find((x) => x.id === e.id)!.def, visual: { ...visualDoElenco(k), numero: JEITO_DO_ELENCO[e.nome].numero } }))
  jg.carrosDosRivais = new Map(montados.map((r) => [r.nome, r]))
  jg.cena.montarRivais(montados)
}

/** O visual do carro do jogador na aula: o TAIFU do filme ("Shibuya · Tufão azul"). */
export const visualDaAula = () => visualDoElenco(HEROI)

/** Os comandos que a dica de agora mostra (os botões do toque piscam), ou null sem dica. */
export const acoesDaAula = (jg: Jogo): readonly AcaoControle[] | null => (jg.aulaJogo ? dicaAtual(jg.aulaJogo.aula)?.acoes ?? null : null)

/** Os nomes dos comandos no aparelho de agora: tecla, botão do controle ou botão da tela. */
export type Aparelho = "teclado" | "controle" | "volante" | "toque"
const NO_TOQUE: Record<string, string> = { gas: "GÁS", freio: "FREIO", esq: "◀", dir: "▶", mao: "MÃO", embreagem: "EMBR.", sobe: "▲", reduz: "▼" }
export function aparelhoDe(jg: Jogo): Aparelho {
  if (jg.toquePx) return "toque"
  if (jg.leitorPad.ativo && jg.pad) return jg.leitorPad.tipo === "volante" || jg.leitorPad.tipo === "volante-sem-calibrar" ? "volante" : "controle"
  return "teclado"
}
export function nomeDoComando(jg: Jogo, a: AcaoControle, ap: Aparelho = aparelhoDe(jg)): string {
  if (ap === "toque") return a === "esq" || a === "dir" ? (jg.opcoesAparelho.direcao === "volante" ? "volante da tela" : jg.opcoesAparelho.direcao === "inclinar" ? "incline o celular" : NO_TOQUE[a]) : NO_TOQUE[a] ?? a
  if (ap === "volante" && (a === "esq" || a === "dir")) return "gire o volante"
  if (ap === "controle" && (a === "esq" || a === "dir")) return "analógico"
  if (ap === "controle" || ap === "volante") return nomeBotao(jg.botaoDe(a))
  return jg.rotulos[a]
}
