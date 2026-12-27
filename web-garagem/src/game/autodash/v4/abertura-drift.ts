// AutoDash V4 — o drift da abertura (dono, 26/12: "nessa animação a gente precisa que os sons sejam
// mais agressivos também, pode até ser mais longa e com mais drift pesado tlg?"; e depois: "suspense
// na entrada dos carros mostrando só pneu lixando num drift, caindo numa reta bruta").
//
// Os carros do filme são rivais (rivais.ts) guiados pela disputa. Numa janela em volta de uma
// curva escolhida, os carros da janela trocam o piloto de corrida por um piloto de drift (o jeito do
// `pilotoDeDrift` do tutorial, drift-tutorial.ts, feito para uma curva só, com a direção e o pé de
// drift do jogo, controle.ts `anguloDrift` e `gasDeDrift`) e um acerto de drift (`defDoFilme`: uma
// cópia do carro, os CARROS de todo mundo ficam como estão):
// - chegando: a linha do piloto de corrida, freando forte para entrar em `entra` m/s, e nos últimos
//   `vaiParaFora` m indo para fora da curva; sem chegar em quem vai na frente (`folga`: o tandem
//   cola sem encostar);
// - o chute: a `chuta` m da curva, o acerto de drift entra, freio de mão e embreagem com o pé no
//   fundo (o clutch kick: o giro sobe e o motor berra), até a traseira sair;
// - de lado: segura a deriva perto de `meta` com o gás, seguindo a linha de drift (`linhaDeDrift`:
//   por fora, raspando por dentro, de volta para fora) e puxando o giro do carro para o da curva;
//   girando além da conta, contraesterça;
// - saindo: endireita amortecendo o chicote e pisa; reto e `depois` m adiante, devolve o carro
//   ao piloto de corrida com o acerto dele.
// Tudo é física: o carro só recebe volante, gás, freio, freio de mão e embreagem. O resto da
// disputa (quem não está na janela) segue igual, e enxerga os do drift como enxerga qualquer um.
// Os números saíram de uma busca na corrida do filme (sem muro, sem toque, mais tempo de lado).
import { type Carro, type CarroDef, type Comando, deriva, passoCarro, velocidade } from "./carro"
import { segurarNoMuro } from "./bordas"
import { type Corredor, conduzir, difS } from "./disputa"
import { ACERTO_DRIFT, type Traseira, defDrift } from "./drift"
import { chaoDaPista, superficie } from "./mundo"
import { ASSISTIDA, DIRECAO_DRIFT } from "./controle"
import { kmhNoCorte } from "./motor"
import { comandar } from "./piloto"
import { foraDoAsfalto } from "./pit"
import { PASSO, type Pista, projetar } from "./pista"
import { CONTATO, type Rival, passoRivais } from "./rivais"

/** Uma curva de drift do filme: quem anda de lado nela e de quantos m antes a quantos m depois. */
export interface JanelaDeDrift {
  curva: string
  /** Índices dos carros (na lista dos rivais do filme). */
  quem: readonly number[]
  /** m antes da entrada da curva em que o piloto de drift assume (a freada). */
  antes: number
  /** m depois da saída em que ele devolve o carro (já reto). */
  depois: number
  /** m/s de entrada (no chute); sem dizer, `DRIFT_ABERTURA.entra`. */
  entra?: number
  /** rad de deriva que o piloto segura nesta curva; sem dizer, `DRIFT_ABERTURA.meta`. */
  meta?: number
  /** m antes da curva do chute; sem dizer, `DRIFT_ABERTURA.chuta`. */
  chuta?: number
  /**
   * A traseira do acerto de drift (drift.ts: "solta" sai mais de lado), ou a aderência de trás ÷ a
   * da frente direto (o acerto só do filme, abaixo da "solta"); sem dizer, "media".
   */
  traseira?: Traseira | number
  /**
   * O jeito de entrar: "mao" (freio de mão com a embreagem e o pé no fundo, o de sempre) ou
   * "pendulo" (o Scandinavian flick: um toque de volante para fora logo antes, o peso joga e a
   * traseira sai sozinha para dentro, sem freio de mão), ou "nenhum": só a chegada (o pé fora na
   * hora, a freada e as reduções na mão), e a curva de volta com o piloto de corrida.
   */
  chute?: "mao" | "pendulo" | "nenhum"
  /** × a linha de drift (`LINHA`): menos, mais perto do meio da rua. */
  linha?: number
  /**
   * s do filme em que o chute acontece (a pancada da música, musica-abertura.ts): chegando, o
   * piloto ajusta a freada para estar no ponto do chute nessa hora, e chuta nela (até `ESPERA` m
   * antes ou depois do ponto). Uma lista: a hora de cada um de `quem`. Sem dizer, chuta no ponto.
   */
  em?: number | readonly (number | undefined)[]
  /** s do filme em que ele tira o pé de uma vez, chegando (o flutter do turbo numa pancada da música). */
  tira?: number | readonly (number | undefined)[]
  /**
   * Com `em`, chega segurando desde longe: anda na velocidade média que o leva ao chute na hora (o
   * da frente espera o pelotão se juntar), em vez de só frear mais cedo no fim.
   */
  segura?: boolean
  /** A marcha em que ele vai de lado (a reduz chegando, uma a uma, e a segura no drift); sem dizer, 2. */
  marcha?: number
}

/**
 * Os números do piloto de drift do filme. `entra` (m/s) e `freia` (m/s²) são a chegada, olhando
 * `olhaChegando` s à frente com `ganhoChegando` nos últimos `vaiParaFora` m; `chuta` (m antes da
 * curva), `puxa` (s), `solta` (rad) e `giro` (rad/s) o chute, com `chuteGas` (1: embreagem e pé no
 * fundo); `meta` a deriva que ele segura (rad: o gás abre até ela; de fato fica em 30 a 40°, o
 * acerto de rua não passa disso nos 12 m de Shibuya), `prever` s à frente, a `mira` m, com `ganho`
 * e `giroDaCurva` (volante por rad/s que falta para o giro v/R da curva); `rapido` × `entra`
 * corta o gás; na `beira` (m do meio-fio) o gás cai para `fora`. `folga` e `colado` (m de centro a
 * centro) e `segue` o tandem; `amortece`, `chicote` e `amorteceErrado` a saída; `patina`, `alivia`
 * e `patinaMin` o alívio da roda disparando (como em PILOTO_DRIFT).
 */
export const DRIFT_ABERTURA = {
  entra: 12, freia: 11, chuta: 8, puxa: 0.25, solta: 0.35, giro: 1.9, chuteGas: 1,
  meta: 1, prever: 0.25, mira: 12, beira: 1.8, ganho: 3, giroDaCurva: 1.2, olhaChegando: 1.1, ganhoChegando: 1, vaiParaFora: 60, rapido: 9,
  folga: 6.5, colado: 4.5, segue: 0.8, pendulo: 14, toque: 0.45, espera: 8, esperaMin: 0.6, seguraFolga: 1.5, tiraPor: 0.35,
  reduzEm: 0.82, sobeEm: 0.85, giroDeLado: 0.7, amortece: 0.4, chicote: 0.8, amorteceErrado: 0.3, fora: 0.4,
  patina: 0.1, alivia: 4, patinaMin: 0.5,
  /** rad de deriva abaixo da qual, passada a saída, o carro volta ao piloto de corrida. */
  reto: 0.12,
}

const Fase = { espera: 0, chega: 1, puxa: 2, lado: 3, sai: 4 } as const
type Fase = (typeof Fase)[keyof typeof Fase]

interface Estado {
  /** A próxima janela do carro (índice em `janelas`, só as dele) e a fase dentro dela. */
  k: number
  fase: Fase
  desde: number
  def: CarroDef
  /** O acerto de drift do filme por traseira (feito na primeira janela que pede). */
  defsDeLado: Partial<Record<string, CarroDef>>
  cmd: Comando
  bAntes: number
  tAntes: number
  /** s de lado acima de 25° (para os testes e o som). */
  deLado: number
  /** s do filme de cada chute (para os testes da coreografia), na ordem das janelas do carro. */
  chutes: number[]
  /** s do filme de cada vez que tirou o pé com o turbo cheio (`tira`), e a pressão nessa hora. */
  tiradas: { t: number; pressao: number }[]
}

/**
 * Uma troca de marcha marcada (dono, 26/12: "gostaria de ver os caras trocarem de marcha"): o carro
 * `quem`, fora das janelas, segura a marcha (o giro batendo no corte) nos `segura` s antes de `em` e
 * sobe uma em `em` (a pancada da música); depois o câmbio volta ao automático.
 */
export interface TrocaDoFilme { quem: number; em: number; segura: number }

/** O drift do filme: as janelas, o estado de cada carro e as listas de rascunho (nada nasce por passo). */
export interface DriftDoFilme {
  janelas: readonly JanelaDeDrift[]
  /** As trocas marcadas, e em que s cada uma foi feita (-1: ainda não). */
  trocas: (TrocaDoFilme & { feita: number })[]
  /** Por carro: as janelas dele, na ordem do filme. */
  minhas: number[][]
  estados: Estado[]
  t: number
  /** Os carros na janela neste passo (os outros os enxergam como "outros" da disputa). */
  readonly naJanela: Corredor[]
  readonly todos: Rival[]
}

/** Um carro está de lado na janela de drift agora (o som e a câmera leem). */
export function deLado(d: DriftDoFilme, k: number): boolean {
  const e = d.estados[k]
  return !!e && (e.fase === Fase.puxa || e.fase === Fase.lado || e.fase === Fase.sai)
}

/** s que o carro `k` já passou de lado acima de 25° nas janelas. */
export const tempoDeLado = (d: DriftDoFilme, k: number) => d.estados[k]?.deLado ?? 0

export function novoDriftDoFilme(rs: readonly Rival[], janelas: readonly JanelaDeDrift[], trocas: readonly TrocaDoFilme[] = []): DriftDoFilme {
  return {
    janelas, trocas: trocas.map((x) => ({ ...x, feita: -1 })), t: 0, naJanela: [], todos: [...rs],
    minhas: rs.map((_, k) => janelas.flatMap((j, q) => (j.quem.includes(k) ? [q] : []))),
    estados: rs.map((r) => ({
      k: 0, fase: Fase.espera, desde: 0, def: r.carro.def, defsDeLado: {},
      cmd: { volante: 0, gas: 0, freio: 0, mao: false, embreagem: false, tc: false, estabilidade: false }, bAntes: 0, tAntes: -1, deLado: 0, chutes: [], tiradas: [],
    })),
  }
}

/**
 * O lado (m, > 0 à esquerda) da linha de drift `rel` m depois da entrada de uma curva de `arco` m
 * para o lado `ld`: chega por fora (`LINHA.fora`), raspa por dentro no meio (`LINHA.dentro`) e
 * sai por fora (`LINHA.sai`), voltando ao meio `LINHA.volta` m depois.
 */
export const LINHA = { fora: 3, dentro: 2.5, sai: 2.5, volta: 25 }
export function linhaDeDrift(rel: number, arco: number, ld: number, escala = 1): number {
  const L = LINHA, k = ld * escala
  if (rel <= 0) return -k * L.fora
  if (rel >= arco) return -k * L.sai * Math.max(0, 1 - (rel - arco) / L.volta)
  const u = rel / arco
  return k * (-L.fora * (1 - u) - L.sai * u + (L.fora + L.dentro) * Math.sin(Math.PI * u))
}

/**
 * A direção de drift do filme: a do jogo (controle.ts `anguloDrift`, as rodas seguindo o eixo da
 * frente), com o limite de deriva lá em cima. A do jogo puxa as rodas para fora passando de 40°
 * (`DIRECAO_DRIFT.limite`), feita para quem corrige no teclado; o piloto do filme é impecável e
 * segura 45 a 55° (dono, 26/12: "realmente sentir como se fossem pilotos impecáveis e manobras de
 * alto nível"). E o pé de drift (`gasDeDrift`) com o alívio começando mais tarde, pelo mesmo motivo.
 */
export const DIRECAO_DO_FILME = { ...DIRECAO_DRIFT, limite: 1.0, gasDe: 0.9, gasAte: 1.25, gasMin: 0.3 }
function anguloDoFilme(c: Carro, pedido: number): number {
  const d = c.def, v = velocidade(c), D = DIRECAO_DO_FILME
  if (v < ASSISTIDA.manobra || c.vx <= 0) return pedido * d.esterco
  const eixoFrente = Math.atan2(c.vy + d.a * c.r, c.vx), b = Math.atan2(c.vy, c.vx)
  const pesa = Math.min(1, Math.max(0, (v - D.deVel) / (D.ateVel - D.deVel)))
  const alem = Math.max(0, Math.abs(b) - D.limite) * Math.sign(b)
  const amortece = Math.abs(b) > 0.1 ? -D.giro * c.r : 0
  return Math.max(-d.esterco, Math.min(d.esterco, eixoFrente + pedido * D.angulo + pesa * (D.ganho * alem + amortece)))
}
function gasDoFilme(c: Carro): number {
  const D = DIRECAO_DO_FILME, v = velocidade(c)
  if (c.vx <= 0) return 1
  const b = Math.abs(Math.atan2(c.vy, c.vx)), pesa = Math.min(1, Math.max(0, (v - D.deVel) / (D.ateVel - D.deVel)))
  return 1 - pesa * Math.min(1, Math.max(0, (b - D.gasDe) / (D.gasAte - D.gasDe))) * (1 - D.gasMin)
}

/**
 * O acerto de drift do filme: o de drift.ts (volante de 52°, tração atrás, autoblocante, freio de
 * mão que solta, a traseira média), mas com o motor inteiro do carro. O de drift.ts tira torque
 * para o teclado (`escalaMotorDrift`); no filme quem dosa o gás é o piloto, e sem o torque todo a
 * traseira voltava a agarrar em 2ª no meio da curva de 12 m de Shibuya, com o pé no fundo.
 */
export function defDoFilme(def: CarroDef, traseira: Traseira | number = "media"): CarroDef {
  const d = defDrift(def, typeof traseira === "number" ? "media" : traseira)
  return { ...d, id: `${def.id}~abertura-${traseira}`, equilibrio: typeof traseira === "number" ? traseira : d.equilibrio, motor: def.motor, inercia: Math.max(def.inercia, def.massa * ACERTO_DRIFT.inerciaPorKg) }
}

/** A hora (`em`, `tira`) do carro `k` na janela: a mesma para todos, ou a dele na lista. */
function horaDe(h: JanelaDeDrift["em"], j: JanelaDeDrift, k: number): number | undefined {
  return typeof h === "number" || h === undefined ? h : h[j.quem.indexOf(k)]
}

/** A curva pelo nome (a primeira, se o nome não existe). */
const curvaDe = (p: Pista, nome: string) => p.curvas.find((c) => c.nome === nome) ?? p.curvas[0]

/**
 * Um passo do filme (1/HZ s): quem está numa janela de drift anda com o piloto de drift; os
 * outros, com a disputa de sempre (`passoRivais`), enxergando os de lado.
 */
export function passoComDrift(d: DriftDoFilme, rs: Rival[], p: Pista, dt: number) {
  const fora = d.naJanela as Rival[]
  fora.length = 0
  for (let k = 0; k < rs.length; k++) if (atualizarFase(d, k, rs[k], p)) fora.push(rs[k])
  // quem está de lado sai da disputa só neste passo (o `guinchado` faz `passoRivais` pular o
  // carro) e volta como "outro": os rivais o enxergam e desviam dele do mesmo jeito
  for (const r of fora) r.guinchado = true
  passoRivais(rs, p, null, dt, fora)
  for (const r of fora) r.guinchado = false
  for (let k = 0; k < rs.length; k++) if (fora.includes(rs[k])) passoDeLado(d, k, rs, p, dt)
  for (const x of d.trocas) trocaMarcada(d, x, rs[x.quem], fora.includes(rs[x.quem]))
  fora.length = 0
  d.t += dt
}

/** A troca marcada (TrocaDoFilme) no passo de agora: segura a marcha, sobe na hora e solta o câmbio. */
function trocaMarcada(d: DriftDoFilme, x: TrocaDoFilme & { feita: number }, r: Rival | undefined, naJanela: boolean) {
  if (!r || naJanela || x.feita >= 0 && d.t > x.feita + 0.5) return
  const cb = r.carro.cambio
  if (x.feita >= 0) { if (cb.trocando === 0) cb.manual = false; return }
  if (d.t < x.em - x.segura) return
  cb.manual = true
  if (d.t >= x.em && cb.trocando === 0) { cb.pedido = 1; x.feita = d.t }
}

/** Entra, avança e sai das fases da janela do carro `k`; devolve se ele está nela neste passo. */
function atualizarFase(d: DriftDoFilme, k: number, r: Rival, p: Pista): boolean {
  const e = d.estados[k], minhas = d.minhas[k]
  if (e.k >= minhas.length || r.guinchado) return false
  const j = d.janelas[minhas[e.k]], cv = curvaDe(p, j.curva)
  const arco = ((cv.fim - cv.ini + p.n) % p.n) * PASSO, rel = difS(r.proj.s - cv.ini * PASSO, p.comprimento)
  const c = r.carro, b = Math.abs(deriva(c))
  if (e.fase === Fase.espera) {
    if (rel < -j.antes || rel > arco) return false
    e.fase = Fase.chega; e.desde = d.t
  }
  // o acerto de drift entra no chute (freando forte com ele, a traseira solta e o carro roda)
  // o chute: no ponto, ou na hora marcada (`em`) se ele já está perto do ponto
  const chuta = j.chuta ?? D.chuta
  const em = horaDe(j.em, j, k)
  const naHora = em === undefined ? rel >= -chuta : (d.t >= em && rel >= -chuta - D.espera) || rel >= -chuta + D.espera
  if (e.fase === Fase.chega && j.chute === "nenhum" && rel >= -chuta) {
    e.fase = Fase.espera; e.k++; c.cambio.manual = false
    return false
  }
  if (e.fase === Fase.chega && naHora && b < 0.3) {
    const tr = j.traseira ?? "media"
    e.fase = Fase.puxa; e.desde = d.t; c.def = e.defsDeLado[tr] ??= defDoFilme(e.def, tr)
    e.chutes.push(d.t)
  }
  if (e.fase === Fase.puxa && (d.t - e.desde >= D.puxa || b >= D.solta || Math.abs(c.r) >= D.giro)) { e.fase = Fase.lado; e.desde = d.t }
  if (e.fase === Fase.lado && rel > arco) { e.fase = Fase.sai; e.desde = d.t }
  if (e.fase === Fase.sai && rel > arco + j.depois && b < D.reto) {
    // reto e longe da curva: volta ao piloto de corrida, com o acerto dele (e o câmbio automático)
    c.def = e.def; e.fase = Fase.espera; e.k++; c.cambio.manual = false
    return false
  }
  return true
}
const D = DRIFT_ABERTURA

/**
 * O câmbio na mão do piloto do filme (dono, 26/12: "gostaria de ver os caras trocarem de marcha"):
 * o sequencial do carro (motor.ts, `manual`), como faz quem anda de lado de verdade. Chegando,
 * reduz uma a uma até a `alvo` (cada uma quando o giro da de baixo cabe em `reduzEm` do corte: o
 * punta-tacco, o giro pulando); de lado, segura a marcha, e batendo no corte sobe uma (a troca no
 * meio do drift); saindo, sobe no fim da faixa.
 */
function trocarMarcha(c: Carro, fase: Fase, alvo: number) {
  const cb = c.cambio, m = c.def.motor, v = Math.abs(c.vx)
  if (fase === Fase.espera) return
  cb.manual = true
  if (cb.trocando > 0 || cb.desde < 0.3) return
  const giroEm = (g: number) => m.rpmCorte * v / (kmhNoCorte(m, g) / 3.6), ultima = m.marchas.length
  if (fase === Fase.chega) {
    if (cb.marcha > alvo && giroEm(cb.marcha - 1) < m.rpmCorte * D.reduzEm) cb.pedido = -1
    else if (cb.rpm > m.rpmSobe && cb.marcha < ultima) cb.pedido = 1
  } else if (fase === Fase.lado) {
    // (pelo giro da roda no chão, não o do motor: depois do chute ele está no corte com a roda girando em falso)
    if (giroEm(cb.marcha) > m.rpmCorte * D.sobeEm && cb.marcha < ultima) cb.pedido = 1
  }
  else if (fase === Fase.sai && cb.rpm > m.rpmSobe && cb.marcha < ultima) cb.pedido = 1
}

/** A marcha de ir de lado a `v` m/s: a mais baixa em que o giro fica abaixo de `D.giroDeLado` do corte. */
export function marchaDeLado(c: Carro, v: number): number {
  const m = c.def.motor
  for (let g = 1; g < m.marchas.length; g++) if (v / (kmhNoCorte(m, g) / 3.6) < D.giroDeLado) return g
  return m.marchas.length
}

/** O comando do piloto de drift (no `cmd` do estado: nada nasce por passo) e o passo de física. */
function passoDeLado(d: DriftDoFilme, k: number, rs: Rival[], p: Pista, dt: number) {
  const r = rs[k], c = r.carro, e = d.estados[k], cmd = e.cmd
  const grama = foraDoAsfalto(p, r.proj.s, r.proj.lado, c.def.largura / 2)
  if (grama && !r.naGrama) r.saidas++
  r.naGrama = grama
  // a mente segue enxergando e decidindo (a disputa continua dela quando o drift acaba)
  const vista = conduzir(r.mente, r, d.todos, p, dt, k * 4)
  const j = d.janelas[d.minhas[k][e.k]], cv = curvaDe(p, j.curva), entra = j.entra ?? D.entra, meta = j.meta ?? D.meta, chuta = j.chuta ?? D.chuta, esc = j.linha ?? 1
  trocarMarcha(c, e.fase, j.marcha ?? marchaDeLado(c, entra))
  const i = r.proj.i, v = velocidade(c), b = deriva(c), ld = cv.lado
  const rel = difS(r.proj.s - cv.ini * PASSO, p.comprimento)
  // para onde a deriva vai (o gás olha `prever` s à frente)
  const abre = e.tAntes >= 0 && d.t > e.tAntes ? (Math.abs(b) - e.bAntes) / (d.t - e.tAntes) : 0
  e.bAntes = Math.abs(b); e.tAntes = d.t
  // a roda disparando (patinando bem acima do carro): alivia antes do chicote
  const dispara = c.girando && v > 3 ? Math.max(0, (c.vRoda ?? v) / v - 1 - D.patina) : 0
  const alivio = Math.max(D.patinaMin, 1 - dispara * D.alivia)
  // quem vai logo à frente (qualquer um, de lado ou não): o tandem cola sem encostar
  let gap = Infinity, vFrente = 0
  for (const o of d.todos) {
    if (o === r || o.guinchado) continue
    const ds = difS(o.proj.s - r.proj.s, p.comprimento)
    if (ds > 0 && ds < gap && Math.abs(o.proj.lado - r.proj.lado) < 4) { gap = ds; vFrente = velocidade(o.carro) }
  }
  const pe = gap >= D.folga ? 1 : Math.max(0, (gap - D.colado) / (D.folga - D.colado))
  // a mira: `mira` m à frente, na linha de drift (`linhaDeDrift`: de fora, no meio-fio de dentro no
  // meio da curva e de volta para fora na saída)
  const arco = ((cv.fim - cv.ini + p.n) % p.n) * PASSO
  const jm = (i + Math.round(D.mira / PASSO)) % p.n
  const lado = linhaDeDrift(rel + D.mira, arco, ld, esc)
  const alvo = Math.atan2(p.y[jm] + Math.cos(p.rumo[jm]) * lado - c.y, p.x[jm] - Math.sin(p.rumo[jm]) * lado - c.x)
  const erro = alvo - (c.psi + b)
  // e o giro do carro puxado para o da curva (v/R): sem isso ele girava demais no chute e de menos
  // no meio, num pêndulo de um meio-fio ao outro
  const volante = Math.max(-1, Math.min(1, D.ganho * Math.atan2(Math.sin(erro), Math.cos(erro)) + D.giroDaCurva * (v * p.k[i] - c.r)))
  const bLogo = Math.abs(b) + Math.max(0, abre) * D.prever
  cmd.mao = false; cmd.embreagem = false; cmd.freio = 0; cmd.angulo = undefined
  let assistido = true
  switch (e.fase) {
    case Fase.chega: {
      // a linha do piloto de corrida e a freada até a velocidade de entrada no ponto do chute
      const ai = comandar(vista, r.mente.piloto)
      // e sem chegar em quem vai na frente: a velocidade dele, menos o que falta para a folga
      let vMax = Math.min(Math.sqrt(entra * entra + 2 * D.freia * Math.max(0, -rel - chuta)), gap < D.folga + 6 ? vFrente + D.segue * (gap - D.folga) : Infinity)
      // na hora marcada (`em`): chegando cedo demais, freia antes (a velocidade média até o ponto
      // do chute é a que leva até lá na hora, terminando em `entra`)
      const em = horaDe(j.em, j, k), tira = horaDe(j.tira, j, k)
      const falta = -rel - chuta, resta = em === undefined ? 0 : em - d.t
      if (em !== undefined && falta > 0 && resta > 0.05) vMax = Math.min(vMax, Math.max(entra * D.esperaMin, j.segura ? falta / resta + D.seguraFolga : 2 * falta / resta - entra))
      // e vai para fora da curva (de onde o drift começa), olhando mais longe quanto mais rápido
      const mc = Math.max(D.mira, D.olhaChegando * v), jc = (i + Math.round(mc / PASSO)) % p.n, lc = linhaDeDrift(rel + mc, arco, ld, esc)
      const ec = Math.atan2(p.y[jc] + Math.cos(p.rumo[jc]) * lc - c.y, p.x[jc] - Math.sin(p.rumo[jc]) * lc - c.x) - (c.psi + b)
      cmd.volante = rel < -D.vaiParaFora ? ai.volante : Math.max(-1, Math.min(1, D.ganhoChegando * Math.atan2(Math.sin(ec), Math.cos(ec)))); assistido = false
      if (v > vMax + 0.3) { cmd.gas = 0; cmd.freio = Math.min(1, 0.35 + (v - vMax) / 3) }
      else { cmd.gas = v < vMax - 1 ? ai.gas : 0.25; cmd.freio = 0 }
      if (pe < 1) { cmd.gas *= pe; if (gap < D.colado + 1.5) cmd.freio = Math.max(cmd.freio, 0.5) }
      // o pêndulo (Scandinavian flick): nos últimos `pendulo` m antes do chute, o volante vai para
      // fora da curva e o carro balança o peso; no chute ele volta de uma vez para dentro
      if (j.chute === "pendulo" && -rel - chuta < D.pendulo && -rel > chuta) { cmd.volante = -ld * D.toque; cmd.freio = Math.max(cmd.freio, 0.2) }
      // o pé fora de uma vez na hora marcada (`tira`), com o turbo cheio: o flutter
      if (tira !== undefined && d.t >= tira && d.t < tira + D.tiraPor) {
        if (e.tiradas.length === 0 || d.t - e.tiradas[e.tiradas.length - 1].t > 1) e.tiradas.push({ t: d.t, pressao: c.cambio.pressao })
        cmd.gas = 0
      } else if (tira !== undefined && d.t < tira && rel < -D.vaiParaFora) cmd.gas = Math.max(cmd.gas, 1) // até lá, pé no fundo
      break
    }
    case Fase.puxa:
      // o chute: freio de mão e o volante para dentro (com `chuteGas`, a embreagem e o pé no fundo);
      // no pêndulo, sem freio de mão: o volante todo para dentro e o pé no fundo com a embreagem
      cmd.volante = ld; cmd.gas = D.chuteGas; cmd.mao = j.chute !== "pendulo"; cmd.embreagem = D.chuteGas > 0.5
      break
    case Fase.lado: {
      // de lado: segura a deriva perto da meta (mais gás abre, menos fecha); de lado para o lado
      // errado, pouco gás; girando além da conta, contraesterço todo para fora
      const certo = -b * ld
      const rapido = v > D.rapido * entra
      const gas = rapido ? 0 : certo < -0.15 ? 0.2 : Math.max(0, Math.min(1, (meta + 0.25 - bLogo) / 0.5))
      const amortecido = Math.max(-1, Math.min(1, volante - D.amorteceErrado * c.r))
      cmd.volante = certo > meta + 0.15 && bLogo > meta + 0.35 ? -ld : certo < -0.15 ? amortecido : volante
      const escape = Math.abs(r.proj.lado) > p.meia - D.beira ? D.fora : 1
      cmd.gas = (v < 6 && Math.abs(b) < 0.6 ? Math.max(gas * alivio, 0.5) : gas * alivio) * escape * Math.max(0.35, pe)
      break
    }
    case Fase.sai: {
      // endireita: o volante amortece o giro e o gás alivia enquanto o carro chicoteia
      cmd.volante = Math.max(-1, Math.min(1, volante - D.amortece * c.r))
      const chicote = Math.abs(c.r) > D.chicote
      cmd.gas = (Math.abs(b) > 0.35 || chicote ? 0.3 : 1) * (Math.abs(b) > 0.1 ? alivio : 1) * pe
      break
    }
    default:
      cmd.volante = 0; cmd.gas = 0
  }
  // a direção e o pé de drift do jogo (controle.ts, as ajudas do modo drift): as rodas seguem o
  // eixo da frente e o gás alivia com o carro muito de lado, como no tutorial
  if (assistido) { cmd.angulo = anguloDoFilme(c, cmd.volante); cmd.gas *= gasDoFilme(c) }
  r.gas = cmd.gas
  c.vacuo = 0
  const sup = superficie(p, r.proj, grama)
  passoCarro(c, cmd, sup, dt, null, chaoDaPista(p, r.proj, c))
  r.proj = projetar(p, c.x, c.y, r.proj.i, r.proj)
  const m = segurarNoMuro(p, c, r.proj, dt)
  if (m.proj) r.proj = m.proj
  if (m.encostou && !r.noMuro) r.muros++
  r.noMuro = m.encostou
  r.impacto = Math.max(r.impacto, m.vn)
  if (Math.abs(deriva(c)) > 0.44 && velocidade(c) > 5) e.deLado += dt
  // a mesma conta de "preso" dos rivais (rodado de vez ou parado): no filme ninguém chega lá
  const preso = velocidade(c) < 1.5 || Math.abs(deriva(c)) > 1.2
  r.parado = preso ? r.parado + dt : 0
  if (r.parado > CONTATO.resgate && r.parado - dt <= CONTATO.resgate) r.resgates++ // (o filme não resgata: o teste pega)
}
