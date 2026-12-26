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
import { type CarroDef, type Comando, deriva, passoCarro, velocidade } from "./carro"
import { segurarNoMuro } from "./bordas"
import { type Corredor, conduzir, difS } from "./disputa"
import { ACERTO_DRIFT, defDrift } from "./drift"
import { chaoDaPista, superficie } from "./mundo"
import { anguloDrift, gasDeDrift } from "./controle"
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
  folga: 6.5, colado: 4.5, segue: 0.8, amortece: 0.4, chicote: 0.8, amorteceErrado: 0.3, fora: 0.4,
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
  defDeLado: CarroDef
  cmd: Comando
  bAntes: number
  tAntes: number
  /** s de lado acima de 25° (para os testes e o som). */
  deLado: number
}

/** O drift do filme: as janelas, o estado de cada carro e as listas de rascunho (nada nasce por passo). */
export interface DriftDoFilme {
  janelas: readonly JanelaDeDrift[]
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

export function novoDriftDoFilme(rs: readonly Rival[], janelas: readonly JanelaDeDrift[]): DriftDoFilme {
  return {
    janelas, t: 0, naJanela: [], todos: [...rs],
    minhas: rs.map((_, k) => janelas.flatMap((j, q) => (j.quem.includes(k) ? [q] : []))),
    estados: rs.map((r) => ({
      k: 0, fase: Fase.espera, desde: 0, def: r.carro.def, defDeLado: defDoFilme(r.carro.def),
      cmd: { volante: 0, gas: 0, freio: 0, mao: false, embreagem: false, tc: false, estabilidade: false }, bAntes: 0, tAntes: -1, deLado: 0,
    })),
  }
}

/**
 * O lado (m, > 0 à esquerda) da linha de drift `rel` m depois da entrada de uma curva de `arco` m
 * para o lado `ld`: chega por fora (`LINHA.fora`), raspa por dentro no meio (`LINHA.dentro`) e
 * sai por fora (`LINHA.sai`), voltando ao meio `LINHA.volta` m depois.
 */
export const LINHA = { fora: 3, dentro: 2.5, sai: 2.5, volta: 25 }
export function linhaDeDrift(rel: number, arco: number, ld: number): number {
  const L = LINHA
  if (rel <= 0) return -ld * L.fora
  if (rel >= arco) return -ld * L.sai * Math.max(0, 1 - (rel - arco) / L.volta)
  const u = rel / arco
  return ld * (-L.fora * (1 - u) - L.sai * u + (L.fora + L.dentro) * Math.sin(Math.PI * u))
}

/**
 * O acerto de drift do filme: o de drift.ts (volante de 52°, tração atrás, autoblocante, freio de
 * mão que solta, a traseira média), mas com o motor inteiro do carro. O de drift.ts tira torque
 * para o teclado (`escalaMotorDrift`); no filme quem dosa o gás é o piloto, e sem o torque todo a
 * traseira voltava a agarrar em 2ª no meio da curva de 12 m de Shibuya, com o pé no fundo.
 */
export function defDoFilme(def: CarroDef): CarroDef {
  const d = defDrift(def, "media")
  return { ...d, id: `${def.id}~abertura`, motor: def.motor, inercia: Math.max(def.inercia, def.massa * ACERTO_DRIFT.inerciaPorKg) }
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
  fora.length = 0
  d.t += dt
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
  if (e.fase === Fase.chega && rel >= -D.chuta && b < 0.3) { e.fase = Fase.puxa; e.desde = d.t; c.def = e.defDeLado }
  if (e.fase === Fase.puxa && (d.t - e.desde >= D.puxa || b >= D.solta || Math.abs(c.r) >= D.giro)) { e.fase = Fase.lado; e.desde = d.t }
  if (e.fase === Fase.lado && rel > arco) { e.fase = Fase.sai; e.desde = d.t }
  if (e.fase === Fase.sai && rel > arco + j.depois && b < D.reto) {
    // reto e longe da curva: volta ao piloto de corrida, com o acerto dele
    c.def = e.def; e.fase = Fase.espera; e.k++
    return false
  }
  return true
}
const D = DRIFT_ABERTURA

/** O comando do piloto de drift (no `cmd` do estado: nada nasce por passo) e o passo de física. */
function passoDeLado(d: DriftDoFilme, k: number, rs: Rival[], p: Pista, dt: number) {
  const r = rs[k], c = r.carro, e = d.estados[k], cmd = e.cmd
  const grama = foraDoAsfalto(p, r.proj.s, r.proj.lado, c.def.largura / 2)
  if (grama && !r.naGrama) r.saidas++
  r.naGrama = grama
  // a mente segue enxergando e decidindo (a disputa continua dela quando o drift acaba)
  const vista = conduzir(r.mente, r, d.todos, p, dt, k * 4)
  const j = d.janelas[d.minhas[k][e.k]], cv = curvaDe(p, j.curva), entra = j.entra ?? D.entra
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
  const lado = linhaDeDrift(rel + D.mira, arco, ld)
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
      const vMax = Math.min(Math.sqrt(entra * entra + 2 * D.freia * Math.max(0, -rel - D.chuta)), gap < D.folga + 6 ? vFrente + D.segue * (gap - D.folga) : Infinity)
      // e vai para fora da curva (de onde o drift começa), olhando mais longe quanto mais rápido
      const mc = Math.max(D.mira, D.olhaChegando * v), jc = (i + Math.round(mc / PASSO)) % p.n, lc = linhaDeDrift(rel + mc, arco, ld)
      const ec = Math.atan2(p.y[jc] + Math.cos(p.rumo[jc]) * lc - c.y, p.x[jc] - Math.sin(p.rumo[jc]) * lc - c.x) - (c.psi + b)
      cmd.volante = rel < -D.vaiParaFora ? ai.volante : Math.max(-1, Math.min(1, D.ganhoChegando * Math.atan2(Math.sin(ec), Math.cos(ec)))); assistido = false
      if (v > vMax + 0.3) { cmd.gas = 0; cmd.freio = Math.min(1, 0.35 + (v - vMax) / 3) }
      else { cmd.gas = v < vMax - 1 ? ai.gas : 0.25; cmd.freio = 0 }
      if (pe < 1) { cmd.gas *= pe; if (gap < D.colado + 1.5) cmd.freio = Math.max(cmd.freio, 0.5) }
      break
    }
    case Fase.puxa:
      // o chute: freio de mão e o volante para dentro (com `chuteGas`, a embreagem e o pé no fundo)
      cmd.volante = ld; cmd.gas = D.chuteGas; cmd.mao = true; cmd.embreagem = D.chuteGas > 0.5
      break
    case Fase.lado: {
      // de lado: segura a deriva perto da meta (mais gás abre, menos fecha); de lado para o lado
      // errado, pouco gás; girando além da conta, contraesterço todo para fora
      const certo = -b * ld
      const rapido = v > D.rapido * entra
      const gas = rapido ? 0 : certo < -0.15 ? 0.2 : Math.max(0, Math.min(1, (D.meta + 0.25 - bLogo) / 0.5))
      const amortecido = Math.max(-1, Math.min(1, volante - D.amorteceErrado * c.r))
      cmd.volante = certo > D.meta + 0.15 && bLogo > D.meta + 0.35 ? -ld : certo < -0.15 ? amortecido : volante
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
  if (assistido) { cmd.angulo = anguloDrift(c, cmd.volante); cmd.gas *= gasDeDrift(c) }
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
