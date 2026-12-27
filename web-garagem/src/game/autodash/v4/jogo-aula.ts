// AutoDash V4 — a aula da abertura no Jogo (aula-abertura.ts): o carro do filme na Avenida da
// Aula, o gás que acelera sozinho, o câmbio de cada lição, a reta que não acaba, o carro posto
// antes de cada curva e, no fim, a corrida em Shibuya contra os três do filme, já na penúltima
// volta. A conta das lições é do aula-abertura.ts; aqui só o que mexe no jogo.
import { ELENCO, HEROI, SEMENTE, visualDoElenco } from "./abertura"
import { AULA, type Aula, PASSOS, PISTA_AULA, type Parte, comecarPasso, curvaDoPasso, gasSozinho, gravarAula, novaAula, parteAtual, passoAtual, passoAula, pontosDaCurva, pularParte, sozinho } from "./aula-abertura"
import { type Comando, velocidade } from "./carro"
import { CARROS } from "./carros"
import { novoControle } from "./controle"
import { climaDe } from "./clima"
import { nomeBotao } from "./controles"
import type { AcaoControle } from "./controles"
import { EU, casaNaGrade, gradeMarcada, novaCorrida } from "./corrida"
import type { Falta } from "./drift"
import { FaixaDaAula } from "./faixa-aula3d"
import { linhaGuardada, perfilGuardado } from "./linha"
import { MEDALHAS } from "./medalhas"
import { resgatar } from "./mundo"
import { PASSO, PISTA_SHIBUYA, montarPista, projetar } from "./pista"
import { fatorPara, temposDosRivais } from "./ritmo"
import { RIVAIS, casaDaGrade, novosRivais } from "./rivais"
import { novasBandeiras } from "./bandeiras"
import { defDe } from "./salvos"
import type { JogoV4 as Jogo } from "./jogo"

/** O fator da linha pintada (linha3d.ts): a freada da aula é onde ela fica vermelha. */
const FATOR_DA_LINHA = 0.88

/** A grade da corrida da aula, da pole para trás: o jogador em 3º, colado nos três do filme. */
export const GRADE_DA_AULA = ["KITSUNE", "RAIJIN", EU, "ONI"] as const
/** O jeito de cada um (os limpos de RIVAIS: a primeira corrida não é briga de rua) e o número na porta. */
const JEITO_DO_ELENCO: Record<string, { de: string; numero: number }> = {
  KITSUNE: { de: "IKEDA", numero: 23 }, RAIJIN: { de: "VIDAL", numero: 8 }, ONI: { de: "NUNES", numero: 66 },
}

/** O que o jogo guarda da aula além da conta: o câmbio do jogador (devolvido depois), a linha e a faixa. */
export interface AulaNoJogo {
  aula: Aula
  cambio: { sequencial: boolean; comEmbreagem: boolean }
  linhaAntes: boolean
  /** O retrovisor do jogador (nas lições ele fica desligado: cobria a caixa da lição). */
  retroAntes: boolean
  faixa: FaixaDaAula | null
}

/** No construtor, antes do mundo: o carro do filme (de fábrica), a pista da parte e a noite seca. */
export function configurarAula(jg: Jogo, parte: Parte) {
  const taifu = CARROS.find((c) => c.id === ELENCO[HEROI].id) ?? jg.carro
  jg.carro = taifu; jg.acerto = taifu.acertos[0]; jg.def = defDe(taifu, jg.acerto)
  jg.pista = montarPista(parte === "corrida" ? PISTA_SHIBUYA : PISTA_AULA)
  jg.modoDrift = false; jg.modoTransito = false; jg.nivelRivais = null
  jg.largada = null
  jg.clima = climaDe("verao", "seco")
  // a aula mostra as teclas dela: sem o painel de teclas e a ajuda de cima
  jg.mostrarTeclas = false; jg.teclasAuto = false; jg.mostrarAjuda = false; jg.ajudaAuto = false
  jg.aulaJogo = { aula: novaAula(parte), cambio: { sequencial: jg.sequencial, comEmbreagem: jg.comEmbreagem }, linhaAntes: true, retroAntes: true, faixa: null }
  gravarAula(parte)
}

/** Depois da cena montada: o carro no começo da parte e o câmbio da lição. */
export function comecarAula(jg: Jogo) {
  const aj = jg.aulaJogo!
  aj.linhaAntes = jg.cena.linhaVisivel; aj.retroAntes = jg.cena.retrovisorLigado
  if (parteAtual(aj.aula) === "corrida") return
  jg.cena.linhaVisivel = true; jg.cena.retrovisorLigado = false
  aj.faixa = new FaixaDaAula(jg.cena.scene)
  if (parteAtual(aj.aula) === "reta") porNaReta(jg)
  else reporCurva(jg)
  comecarPasso(aj.aula, jg.mundo, jg.mundo.t)
  medirCurva(jg)
  aplicarCambio(jg)
}

/** O câmbio que a lição de agora pede (sem gravar: o do jogador volta no fim). */
export function aplicarCambio(jg: Jogo) {
  const aj = jg.aulaJogo!, ps = passoAtual(aj.aula), c = ps?.cambio ?? "jogador"
  if (c === "auto") { jg.sequencial = false; jg.comEmbreagem = false }
  else if (c === "sequencial") { jg.sequencial = true; jg.comEmbreagem = false }
  else if (c === "embreagem") { jg.sequencial = true; jg.comEmbreagem = true }
  else { jg.sequencial = aj.cambio.sequencial; jg.comEmbreagem = aj.cambio.comEmbreagem }
  const cb = jg.mundo.carro.cambio
  cb.manual = jg.sequencial; cb.comEmbreagem = jg.comEmbreagem
}

/** O carro no começo da Avenida da Aula, já andando (o filme acabou com ele em movimento). */
function porNaReta(jg: Jogo) {
  const w = jg.mundo, p = jg.pista, i = Math.round(AULA.reta.inicio / PASSO), c = w.carro
  w.proj = projetar(p, p.x[i], p.y[i], i)
  resgatar(w)
  c.x = p.x[i]; c.y = p.y[i]; c.psi = p.rumo[i]; c.vx = AULA.reta.kmh / 3.6; c.vy = 0; c.r = 0
  c.cambio.marcha = 2; c.cambio.re = false
  w.proj = projetar(p, c.x, c.y, i)
  w.voltaIni = null; w.invalida = false
  jg.cena.corte(c.psi); jg.cena.limparMarcas()
}

/** Antes da curva da lição (ou do grampo), no meio da pista e no embalo. */
function reporCurva(jg: Jogo) {
  const aj = jg.aulaJogo!, nome = curvaDoPasso(aj.aula)
  const w = jg.mundo, p = jg.pista, cv = p.curvas.find((q) => q.nome === nome)
  if (!cv) return
  const cfg = nome === "Grampo" ? AULA.grampo : AULA.curva
  const i = ((cv.ini - Math.round(cfg.antes / PASSO)) % p.n + p.n) % p.n, c = w.carro
  w.proj = projetar(p, p.x[i], p.y[i], i)
  resgatar(w)
  c.x = p.x[i]; c.y = p.y[i]; c.psi = p.rumo[i]; c.vx = cfg.kmh / 3.6; c.vy = 0; c.r = 0
  c.cambio.marcha = cfg.kmh > 95 ? 4 : 3; c.cambio.re = false
  w.proj = projetar(p, c.x, c.y, i)
  w.voltaIni = null; w.invalida = false
  jg.cena.corte(c.psi); jg.cena.limparMarcas()
}

/** Os pontos da lição de curva, medidos de onde o carro está agora (aula-abertura.ts pontosDaCurva). */
function medirCurva(jg: Jogo) {
  const a = jg.aulaJogo!.aula, nome = curvaDoPasso(a)
  if (!nome || a.pontos) return
  const p = jg.pista, cv = p.curvas.find((q) => q.nome === nome)
  if (!cv) return
  const antes = ((((cv.ini - jg.mundo.proj.i) % p.n) + p.n) % p.n) * PASSO
  const v = perfilGuardado(linhaGuardada(p), jg.mundo.carro.def, FATOR_DA_LINHA)
  a.pontos = pontosDaCurva(p, nome, antes, v)
}

/** O comando da aula: no começo o gás é dela (segura ~60 km/h); o freio do jogador manda. */
export function comandoDaAula(jg: Jogo, cmd: Comando): Comando {
  const a = jg.aulaJogo?.aula
  if (!a || !sozinho(a)) return cmd
  cmd.gas = cmd.freio > 0.05 ? 0 : Math.max(cmd.gas, gasSozinho(velocidade(jg.mundo.carro) * 3.6))
  return cmd
}

/**
 * Um passo de física da aula (depois do mundo): a lição, a reta infinita e o que ela pede. true:
 * acabaram as lições e o jogo montou Shibuya (o mundo é outro).
 */
export function passoDaAula(jg: Jogo, cmd: Comando, falta: Falta, dt: number): boolean {
  const aj = jg.aulaJogo!, a = aj.aula
  if (parteAtual(a) === "corrida") return false
  const antes = a.passo, fase = a.fase
  const pede = passoAula(a, jg.mundo, cmd, falta, dt)
  // o "BOA!" com o toque da melhor volta; o "DE NOVO" com o do setor
  if (a.fase !== fase && a.fase === "boa") jg.som?.aviso("melhor")
  else if (a.fase !== fase && a.fase === "denovo") jg.som?.aviso("roxo")
  if (pede === "corrida") { irParaCorrida(jg); return true }
  if (pede === "repor") { reporCurva(jg); comecarPasso(a, jg.mundo, jg.mundo.t); jg.ct = novoControle() }
  if (pede === "cambio" || pede === "repor" || a.passo !== antes) aplicarCambio(jg)
  medirCurva(jg)
  if (parteAtual(a) === "reta") retaInfinita(jg)
  return false
}

/**
 * A reta que não acaba: perto do fim da Avenida da Aula, o carro volta `AULA.reta.volta` m para
 * trás, no mesmo lugar da faixa, com a mesma velocidade e o mesmo rumo (a câmera vai junto; os
 * prédios de Tóquio dos dois lados se parecem). A faixa da freada volta junto.
 */
function retaInfinita(jg: Jogo) {
  const p = jg.pista, reta = p.retas.find((r) => r.nome === PISTA_AULA.pecas[0].nome)
  const w = jg.mundo, a = jg.aulaJogo!.aula
  if (!reta) return
  const fim = reta.fim * PASSO - AULA.reta.folga
  if (w.proj.s < fim || w.proj.s > reta.fim * PASSO) return
  const d = AULA.reta.volta, c = w.carro, rumo = p.rumo[0]
  c.x -= Math.cos(rumo) * d; c.y -= Math.sin(rumo) * d
  w.proj = projetar(p, c.x, c.y, Math.max(0, w.proj.i - Math.round(d / PASSO)))
  if (a.faixa !== null) a.faixa = Math.max(0, a.faixa - d)
  a.ultimoS = w.proj.s
  jg.cena.corte(c.psi)
}

/** Tab (ou o botão Pular): a parte seguinte; na corrida, o lobby. */
export function pular(jg: Jogo) {
  const aj = jg.aulaJogo!, a = aj.aula
  if (parteAtual(a) === "corrida") { gravarAula("feita"); jg.opcoes.aoSeguir?.(); return }
  const pede = pularParte(a, jg.mundo)
  if (pede === "corrida") { irParaCorrida(jg); return }
  gravarAula(parteAtual(a))
  reporCurva(jg)
  comecarPasso(a, jg.mundo, jg.mundo.t)
  medirCurva(jg)
  aplicarCambio(jg)
  jg.ct = novoControle()
}

/** R: na reta, de volta ao meio da avenida; nas curvas, antes da curva da lição. */
export function resgateNaAula(jg: Jogo) {
  const a = jg.aulaJogo!.aula
  if (parteAtual(a) === "reta") { resgatar(jg.mundo); return }
  reporCurva(jg); comecarPasso(a, jg.mundo, jg.mundo.t); medirCurva(jg); jg.ct = novoControle()
}

/** As lições acabaram: Shibuya, o câmbio do jogador de volta, a grade com os três do filme. */
export function irParaCorrida(jg: Jogo) {
  const aj = jg.aulaJogo!
  aj.aula.passo = PASSOS.length
  aj.faixa?.soltar(jg.cena.scene); aj.faixa = null
  jg.sequencial = aj.cambio.sequencial; jg.comEmbreagem = aj.cambio.comEmbreagem
  gravarAula("corrida")
  jg.pista = montarPista(PISTA_SHIBUYA)
  jg.cena.linhaVisivel = aj.linhaAntes; jg.cena.retrovisorLigado = aj.retroAntes
  jg.remontar()
}

/**
 * Os rivais da aula (jogo-corrida.ts criarRivais chama aqui): nas lições, ninguém; na corrida, o
 * KITSUNE, o RAIJIN e o ONI com os carros e os visuais do filme, a corrida de 3 voltas começando
 * na 2ª (corrida.ts `base`, como o evento da 4ª volta), sem classificação, direto na grade.
 */
export function rivaisDaAula(jg: Jogo, daGrade: boolean) {
  const a = jg.aulaJogo!.aula
  jg.ouvido = { pos: 0, volta: 0, t: 0, ultimoSom: -Infinity }
  jg.bandeirasCorrida = novasBandeiras(); jg.bandeiraT = 0; jg.pretaBrancaAte = -Infinity
  jg.sc = null; jg.paradoDesde.clear(); jg.longeSC = []
  jg.cena.safetyCar(null)
  jg.longe = []; jg.toqueCarro = null
  if (parteAtual(a) !== "corrida") {
    jg.corrida = null; jg.irParaGradeEm = null; jg.largada = null
    jg.rivais = []; jg.carrosDosRivais = new Map()
    jg.cena.montarRivais([])
    return
  }
  if (!daGrade) {
    const c = novaCorrida(AULA.voltas - AULA.base)
    c.base = AULA.base; c.aula = true; c.fase = "grade"
    jg.corrida = c; jg.irParaGradeEm = jg.mundo.t
  }
  const c = jg.corrida!
  gradeMarcada(c, GRADE_DA_AULA)
  const pista = jg.pista.def.id, ref = MEDALHAS[pista]?.[jg.carro.id]?.ouro ?? null
  // os três a um ritmo tranquilo (a primeira corrida de quem acabou de aprender), cada um no carro dele
  const tempos = ref !== null ? temposDosRivais("tranquilos", ref, 3) : null
  const quais = ELENCO.flatMap((e, k) => {
    if (k === HEROI) return []
    const casa = GRADE_DA_AULA.indexOf(e.nome as (typeof GRADE_DA_AULA)[number]), g = casaDaGrade(casa)
    const carro = CARROS.find((x) => x.id === e.id)!, j = JEITO_DO_ELENCO[e.nome], base = RIVAIS.find((r) => r.nome === j.de) ?? RIVAIS[0]
    const T = tempos ? tempos[Math.max(0, casa > 2 ? 2 : casa)] : null
    return [{ nome: e.nome, numero: j.numero, jeito: base.jeito, pintura: visualDoElenco(k).pintura, adiante: g.s, lado: g.lado, idCarro: carro.id, def: carro.def, fator: (T !== null && fatorPara(pista, carro.id, T)) || 0.9 }]
  })
  jg.rivais = novosRivais(jg.pista, jg.carro.def, quais, SEMENTE, true, "educados")
  jg.porNaGrade(casaNaGrade(c))
  const montados = ELENCO.flatMap((e, k) => (k === HEROI ? [] : [{ nome: e.nome, pintura: visualDoElenco(k).pintura, def: CARROS.find((x) => x.id === e.id)!.def, visual: { ...visualDoElenco(k), numero: JEITO_DO_ELENCO[e.nome].numero } }]))
  jg.carrosDosRivais = new Map(montados.map((m) => [m.nome, m]))
  jg.cena.montarRivais(montados)
}

/** O visual do carro do jogador na aula: o TAIFU do filme ("Shibuya · Tufão azul"). */
export const visualDaAula = () => visualDoElenco(HEROI)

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
