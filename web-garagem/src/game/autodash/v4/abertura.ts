// AutoDash V4 — a abertura (estudo 22, frente 3; dono, 26/12: "Na primeira vez que entra no jogo
// ter uma animação muito pika dos carros correndo; som, cidade pique Shibuya… carros bem JDM bem
// modificados… neon e pá"). Uns 60 s no próprio motor do jogo, de noite no Circuito de Shibuya:
// quatro JDM preparados (os visuais prontos "Shibuya ·" da garagem) correndo de verdade, com a
// física e a disputa dos rivais (nada de animação feita à mão), e a câmera cortando como num
// filme: o helicóptero sobre o Cruzamento, a câmera rasante no chão, a do para-choque, o travelling
// de lado, a roda de perto, a perseguição, o escape estourando na redução, a de TV e a grua que
// sobe até o nome do jogo. Desde 26/12 (dono: "mais drift pesado", "suspense na entrada dos carros
// mostrando só pneu lixando num drift, caindo numa reta bruta, aquela puxada passando no volante, na
// marcha"), o TAIFU e o KITSUNE vão de lado em tandem na Esquina da Ladeira e no Cruzamento
// (abertura-drift.ts), e o filme abre só no pneu, passa pelo volante e pela alavanca.
//
// Este arquivo não traz o Three.js: o roteiro, as câmeras e a corrida são contas (testáveis sem
// tela), e a cena e o som entram por `import()` só quando a abertura abre (o lobby segue leve).
import { HZ, type Carro, velocidade } from "./carro"
import { CARROS } from "./carros"
import { cameraDeTv, lente, type Olhar } from "./camera-replay"
import { PASSO, PISTA_SHIBUYA, type Pista, montarPista, pontoLateral, projetar } from "./pista"
import { semAntecipar } from "./disputa"
import { type Rival, type RivalDef, colisoes, novosRivais } from "./rivais"
import { type DriftDoFilme, type JanelaDeDrift, type TrocaDoFilme, deLado, novoDriftDoFilme, passoComDrift } from "./abertura-drift"
import { fatorPara } from "./ritmo"
import { ATRAVESSA, MAPA, chuteNo, compasso, tempo } from "./mapa-da-trilha"
import type { Obstaculos } from "./folga-da-camera"
import { pneuNoChao } from "./som-pneu"
import { PRONTOS, VISUAL_PADRAO, type VisualCarro, formaDoCarro } from "./visual"
import type { MotorV4 } from "./som"
import type { NivelGrafico } from "./graficos"

/** Já viu a abertura (abre sozinha só na primeira vez; depois, pelo botão "Ver a abertura"). */
export const CHAVE_ABERTURA = "autodash_v4_abertura_vista"
type Armazem = Pick<Storage, "getItem" | "setItem">
const armazem = (): Armazem | null => { try { return globalThis.localStorage ?? null } catch { return null } }
export function jaViuAbertura(a: Armazem | null = armazem()): boolean {
  try { return !a || a.getItem(CHAVE_ABERTURA) === "1" } catch { return true } // sem armazém: não insiste a cada visita
}
export function marcarAberturaVista(a: Armazem | null = armazem()) { try { a?.setItem(CHAVE_ABERTURA, "1") } catch { /* cheio ou bloqueado */ } }

/** O elenco: o carro, o visual pronto da garagem, e o letreiro que aparece na tomada dele. */
export const ELENCO = [
  { id: "taifu", pronto: "Shibuya · Tufão azul", nome: "TAIFU", linha: "seis em linha · widebody extremo · neon ciano" },
  { id: "raijin", pronto: "Shibuya · Trovão branco", nome: "RAIJIN", linha: "seis em linha de corrida · time attack" },
  { id: "kitsune", pronto: "Shibuya · Raposa laranja", nome: "KITSUNE", linha: "V6 · chamas no flanco · pescoço de cisne" },
  { id: "oni", pronto: "Shibuya · Demônio roxo", nome: "ONI", linha: "quatro cilindros · cromado lilás" },
] as const
/** O carro 0 é o "do jogador" na cena (o que mostra a chama do escape); os outros, rivais. */
export const HEROI = 0

export function visualDoElenco(k: number): VisualCarro {
  const e = ELENCO[k], p = PRONTOS.find((x) => x.nome === e.pronto)
  return { ...VISUAL_PADRAO, ...(p?.visual ?? {}), forma: formaDoCarro(e.id) }
}
export const motorDoElenco = (k: number): MotorV4 => CARROS.find((c) => c.id === ELENCO[k].id)!.motor

export type TipoTomada =
  | "cidade" | "rasante" | "parachoque" | "travelling" | "roda" | "perseguicao" | "escape" | "tv" | "grua"
  // as do drift e da pilotagem (dono, 26/12: "suspense na entrada dos carros mostrando só pneu lixando
  // num drift, caindo numa reta bruta, aquela puxada passando no volante, na marcha, no engate")
  | "pneu" | "volante" | "reta" | "cambio" | "tandem" | "porta" | "topo"
  // e as da fumaça (dono, 26/12: "mais drift, mais pneu queimando, mais entradas brutas"): a câmera
  // baixa no ápice, por dentro da curva, e a que persegue o carro dentro da nuvem
  | "apice" | "fumaca"
export interface Tomada {
  tipo: TipoTomada
  /** s que a tomada dura. */
  dura: number
  /** Quem a câmera segue (índice do ELENCO). */
  alvo: number
  /** O outro do tandem (as tomadas do drift enquadram os dois). */
  par?: number
  /** O letreiro do carro (nome e linha do ELENCO) aparece nesta tomada. */
  letreiro?: boolean
  /**
   * De quem é o motor da cena nesta tomada (índice do ELENCO; sem, o herói): o do RAIJIN na pancada
   * do meio da música, para o flutter do turbo dele (som.ts só faz o flutter no motor da cena) soar.
   */
  som?: number
}

/**
 * O filme, tomada a tomada (≈ 70 s), coreografado na trilha (mapa-da-trilha.ts; dono, 26/12: "falta
 * você encaixar a animação na música, não ao contrário"). Todos os cortes caem em tempos dela (180
 * BPM): a primeira tomada acaba num tempo, as outras duram terços de segundo. Medido na corrida da
 * abertura (mesma semente, sempre igual; a COREOGRAFIA abaixo confere):
 * - só os motores no começo: o pneu do TAIFU freando para a Esquina da Ladeira; o ápice, e o KITSUNE
 *   (o Z) atravessa, o TAIFU logo atrás; de dentro do TAIFU, o contraesterço; a fumaça; a música
 *   começa baixinho (a intro, a quebra) com a reta e a rasante;
 * - de dentro, a mão na alavanca: 4ª para 5ª num compasso da intro; o helicóptero no riser;
 * - a banda entra inteira no corte para o trem do Cruzamento, com o RAIJIN atravessando; depois o
 *   ONI, o KITSUNE e o TAIFU, um por tempo; o trem das Lanternas; o travelling do TAIFU;
 * - a pancada do meio: o RAIJIN, perseguido de perto, tira o pé de turbo cheio na virada do meio da
 *   música e o flutter dele soa (o motor da cena é o dele: `som`); a TV na frase seguinte;
 * - a redução de dentro para a chicane, o escape estourando na freada da Esquina da Estação, os
 *   quatro de lado nela, o pelotão saindo dela e a grua: o nome do jogo no acorde final.
 */
export const ROTEIRO: readonly Tomada[] = [
  { tipo: "pneu", dura: tempo(-13), alvo: 0 },
  { tipo: "apice", dura: 4 / 3, alvo: 2, par: 0, letreiro: true }, // o Z atravessa de lado
  { tipo: "volante", dura: 1, alvo: 0 }, // de dentro, o contraesterço
  { tipo: "fumaca", dura: 2, alvo: 0 },
  { tipo: "reta", dura: 7 / 3, alvo: 0 }, // a quebra da intro
  { tipo: "rasante", dura: 10 / 3, alvo: 0 },
  { tipo: "cambio", dura: 5 / 3, alvo: 0 }, // 4ª para 5ª no compasso
  { tipo: "cidade", dura: 10 / 3, alvo: 0 }, // o riser
  { tipo: "tandem", dura: 4 / 3, alvo: 1, par: 3 }, // a entrada da banda: o RAIJIN abre o trem
  { tipo: "porta", dura: 4 / 3, alvo: 0, par: 2 },
  { tipo: "apice", dura: 4 / 3, alvo: 0, par: 2 },
  { tipo: "topo", dura: 4 / 3, alvo: 0, par: 2 },
  { tipo: "fumaca", dura: 4 / 3, alvo: 0 },
  { tipo: "parachoque", dura: 2, alvo: 0 },
  { tipo: "apice", dura: 2, alvo: 3, par: 2 }, // o trem das Lanternas
  { tipo: "travelling", dura: 14 / 3, alvo: 0, letreiro: true },
  { tipo: "roda", dura: 4 / 3, alvo: 2 },
  { tipo: "reta", dura: 8 / 3, alvo: 0 }, // a Viela do Neon, de lente longa
  { tipo: "perseguicao", dura: 10 / 3, alvo: 1, letreiro: true, som: 1 }, // a pancada do meio: o flutter do RAIJIN
  { tipo: "tv", dura: 16 / 3, alvo: 3, letreiro: true },
  { tipo: "rasante", dura: 3, alvo: 0 },
  { tipo: "parachoque", dura: 7 / 3, alvo: 0 },
  { tipo: "cambio", dura: 2, alvo: 0 }, // a redução para a chicane, de dentro
  { tipo: "fumaca", dura: 2, alvo: 0 },
  { tipo: "escape", dura: 2, alvo: 0 }, // a freada da Esquina da Estação estoura no escape
  { tipo: "apice", dura: 4 / 3, alvo: 3, par: 2 }, // a Esquina da Estação: o ONI e o KITSUNE
  { tipo: "tandem", dura: 8 / 3, alvo: 0, par: 1 }, // e o RAIJIN e o TAIFU
  { tipo: "perseguicao", dura: 2, alvo: 3 }, // o pelotão saindo da Estação (a última volta da música)
  { tipo: "rasante", dura: 2, alvo: 0 },
  { tipo: "grua", dura: 13 / 3, alvo: 0 },
]
export const DURACAO = ROTEIRO.reduce((s, t) => s + t.dura, 0)
/** Na grua, a partir de que fração dela o nome do jogo aparece (no acorde final da trilha). */
export const TITULO_EM = 6 / 13

/** A tomada do instante `t` (s), o índice e quanto dela já passou (0..1). */
export function tomadaEm(t: number): { tomada: Tomada; k: number; u: number } {
  let ini = 0
  for (let k = 0; k < ROTEIRO.length; k++) {
    const tm = ROTEIRO[k]
    if (t < ini + tm.dura || k === ROTEIRO.length - 1) return { tomada: tm, k, u: Math.max(0, Math.min(1, (t - ini) / tm.dura)) }
    ini += tm.dura
  }
  return { tomada: ROTEIRO[0], k: 0, u: 0 }
}

/** Quanto o nome do jogo aparece (0..1) no instante `t`: sobe na grua e fica até o fim. */
export function brilhoDoTitulo(t: number): number {
  const { tomada, u } = tomadaEm(t)
  if (tomada.tipo !== "grua") return 0
  return Math.max(0, Math.min(1, (u - TITULO_EM) / 0.18))
}

/**
 * Onde a corrida começa: o pelotão lançado no fim da Avenida Expressa, uns 105 m antes da Esquina
 * da Ladeira (o suspense do drift; antes de 26/12 largava na Avenida do Telão, s 175), em fila
 * dupla a `entre` m, o TAIFU por último, no máximo do piloto (o fator 1 de ritmo.ts), colado neles.
 * Os da frente pedem `tempo` s de volta, cada casa à frente `frenteMaisLenta` / 3 s mais lenta:
 * quem vem atrás perde no tráfego (a disputa segura distância). Quem não vai de lado (o RAIJIN e o
 * ONI) pede `semDrift` s a mais: o tandem perde nas curvas de lado, e assim o pelotão fica a 20 a
 * 75 m quase o filme todo (medido; ~88 m logo depois da Ladeira).
 */
export const LARGADA = { s: 1840, entre: 6, lado: 2.4, tempo: 59, frenteMaisLenta: 1.5, heroi: -1, mais: [0, 2, 0, 2] }
export const SEMENTE = 2212

/** O elenco na pista, já andando (headless: o mesmo que a abertura simula, para os testes). */
export function montarElenco(p: Pista, janelas: readonly JanelaDeDrift[] = JANELAS): Rival[] {
  const L = LARGADA
  const quais: RivalDef[] = ELENCO.map((e, k) => {
    // o herói larga atrás (casa 3) e os outros na frente, em fila dupla
    const casa = k === HEROI ? 3 : k - 1, carro = CARROS.find((c) => c.id === e.id)!
    // quem não vai de lado (o RAIJIN e o ONI) corre `semDrift` s mais devagar por volta: o tandem
    // perde nas curvas de lado e o pelotão segue junto
    const tempo = L.tempo + (k === HEROI ? L.heroi : L.frenteMaisLenta * (3 - casa) / 3) + L.mais[k]
    return {
      nome: e.nome, fator: fatorPara(p.def.id, e.id, tempo) ?? 0.97, pintura: visualDoElenco(k).pintura,
      adiante: L.s + (3 - casa) * L.entre, lado: (casa % 2 ? -1 : 1) * L.lado, idCarro: e.id, def: carro.def,
    }
  })
  // sem a antecipação de Shibuya da disputa (`semAntecipar`): o filme foi acertado sem ela
  const rs = novosRivais(semAntecipar(p), CARROS[0].def, quais, SEMENTE, false)
  DRIFTS.set(rs, novoDriftDoFilme(rs, janelas, TROCAS))
  return rs
}

/**
 * As curvas de drift do filme (abertura-drift.ts), coreografadas na trilha (dono, 26/12: "falta
 * drift [...] falta você encaixar a animação na música"; mapa-da-trilha.ts): cada carro atravessa
 * de lado (passa de 25°) num tempo da música (`em: chuteNo(n)`: o chute vem ATRAVESSA s antes do
 * tempo n da grade de 180 BPM). Os quatro vão de lado:
 * - Esquina da Ladeira (antes da música, só os motores): o KITSUNE (o Z) chuta e o TAIFU um tempo
 *   depois, colados;
 * - Cruzamento: o trem dos quatro, um por tempo, o RAIJIN atravessando na entrada da banda (ele e o
 *   ONI vêm segurando desde a Ladeira: o pelotão se junta);
 * - Esquina das Lanternas: o ONI, o KITSUNE e o RAIJIN em trem, e o TAIFU sozinho atrás (o travelling);
 * - Curva do Trilho: o RAIJIN tira o pé de uma vez, de turbo cheio, na virada do meio da música (o
 *   flutter na pancada), e freia sem ir de lado;
 * - Esquina da Estação: os quatro de novo, o RAIJIN no compasso e o TAIFU fechando, antes da grua.
 * Os acertos (entrada, traseira, ponto do chute, linha) saíram de uma busca na corrida do filme:
 * sem muro, sem toque, o maior tempo de lado acima de 35°.
 */
export const JANELAS: readonly JanelaDeDrift[] = [
  { curva: "Esquina da Ladeira", quem: [HEROI, 2], antes: 110, depois: 25, entra: 12, traseira: 0.72, chuta: 9, em: [chuteNo(-12), chuteNo(-13)] },
  { curva: "Cruzamento", quem: [1], antes: 300, depois: 30, entra: 15, traseira: 0.72, chuta: 14, em: chuteNo(32) },
  { curva: "Cruzamento", quem: [3], antes: 300, depois: 30, entra: 16, traseira: 0.78, chuta: 14, linha: 0.8, em: chuteNo(34) },
  { curva: "Cruzamento", quem: [2, HEROI], antes: 200, depois: 30, entra: 15, traseira: 0.76, chuta: 14, em: [chuteNo(36), chuteNo(37)] },
  { curva: "Esquina das Lanternas", quem: [3, 2, 1], antes: 90, depois: 25, entra: 10, traseira: 0.8, chuta: 9, em: [chuteNo(62), chuteNo(63), chuteNo(65)] },
  { curva: "Esquina das Lanternas", quem: [HEROI], antes: 90, depois: 25, entra: 9, traseira: 0.72, chuta: 9, em: chuteNo(68) },
  { curva: "Curva do Trilho", quem: [1], antes: 150, depois: 30, entra: 22, chuta: 5, chute: "nenhum", tira: MAPA.pancada },
  { curva: "Esquina da Estação", quem: [3, 2, 1, HEROI], antes: 120, depois: 25, entra: 12, traseira: 0.72, chuta: 10, linha: 0.8, em: [chuteNo(150), chuteNo(153), chuteNo(159), chuteNo(161)] },
]

/**
 * Os encontros do filme com a trilha (o teste confere cada um a ±0,1 s, medindo na corrida): quem
 * atravessa de lado (passa de 25°) em que tempo da música, curva a curva (o RAIJIN na entrada da
 * banda); a troca de marcha num compasso da intro; o pé tirado de turbo cheio na pancada do meio (o flutter); o nome do jogo no acorde final.
 */
export const COREOGRAFIA = {
  atravessa: JANELAS.flatMap((j) => j.quem.flatMap((k, q) => {
    const em = Array.isArray(j.em) ? j.em[q] : j.em
    // (a Esquina da Ladeira vem antes da música: lá só os motores)
    return typeof em === "number" && em + ATRAVESSA > MAPA.subida ? [{ quem: k, curva: j.curva, em: em + ATRAVESSA }] : []
  })),
  troca: { quem: HEROI, em: compasso(5) },
  tira: { quem: 1, em: MAPA.pancada },
  titulo: MAPA.acordeFinal,
}
/**
 * As trocas de marcha marcadas na música: o TAIFU segura a marcha no corte e engata a próxima no
 * compasso 5 da intro (a tomada de dentro, a mão na alavanca).
 */
export const TROCAS: readonly TrocaDoFilme[] = [{ quem: HEROI, em: compasso(5), segura: 1 }]
const DRIFTS = new WeakMap<readonly Rival[], DriftDoFilme>()
/** O drift do filme destes rivais (o de `montarElenco`; outra lista ganha um na hora). */
export function driftDoElenco(rs: Rival[]): DriftDoFilme {
  let d = DRIFTS.get(rs)
  if (!d) { d = novoDriftDoFilme(rs, JANELAS, TROCAS); DRIFTS.set(rs, d) }
  return d
}

/** Um passo da corrida da abertura (1/HZ s): os quatro disputam e se tocam como os rivais do jogo; nas curvas de drift, os dois do tandem vão de lado. */
export function passoElenco(rs: Rival[], p: Pista, longe: number[], cs: Carro[]) {
  passoComDrift(driftDoElenco(rs), rs, p, 1 / HZ)
  colisoes(cs, longe, 1 / HZ)
}

/** O vértice do Cruzamento (onde as duas avenidas se encontrariam): o centro da praça. */
export function centroDoCruzamento(p: Pista): { x: number; y: number; rumo: number } {
  const c = p.curvas.find((q) => q.nome === "Cruzamento") ?? p.curvas[0]
  const h = p.rumo[c.ini], d = c.raio * Math.tan(Math.abs(p.rumo[(c.fim + 1) % p.n] - h) / 2)
  return { x: p.x[c.ini] + Math.cos(h) * d, y: p.y[c.ini] + Math.sin(h) * d, rumo: h }
}

/** O voo do helicóptero da primeira tomada: o giro em volta da praça (rad), o raio e a altura (m), do começo ao fim. */
export const VOO = { giro0: Math.PI * 0.85, giro: 0.55, raio: [78, 52], alto: [58, 28] } as const

/** Onde o helicóptero está na fração `u` da tomada (o cenário de Shibuya não põe prédio alto no caminho dele). */
export function pontoDoVoo(v: { x: number; y: number; rumo: number }, u: number): [number, number, number] {
  const a = v.rumo + VOO.giro0 + u * VOO.giro, r = VOO.raio[0] + (VOO.raio[1] - VOO.raio[0]) * u, h = VOO.alto[0] + (VOO.alto[1] - VOO.alto[0]) * u
  return [v.x + Math.cos(a) * r, v.y + Math.sin(a) * r, h]
}

/** O que a câmera guarda entre um quadro e outro da mesma tomada (o ponto fixo, o rumo suave). */
export interface Memoria {
  k: number; fixo: [number, number, number] | null; rumo: number; lado: number; t: number
  /** O desvio (m) da câmera parada para deixar os carros passarem (FOLGA), suavizado. */
  desvio: [number, number, number]
}
export const novaMemoria = (): Memoria => ({ k: -1, fixo: null, rumo: NaN, lado: 1, t: 0, desvio: [0, 0, 0] })

/**
 * O tremor das câmeras presas no carro (para-choque, pneu, porta): m de vibração pela velocidade,
 * até `max`, em senos de frequências que não batem (determinístico: o filme é sempre igual).
 */
export const TREMOR = { porMs: 0.0007, max: 0.035 }
function tremor(t: number, v: number, eixo: number): number {
  const a = Math.min(TREMOR.max, v * TREMOR.porMs)
  return a * (Math.sin(t * 53.1 + eixo * 1.7) * 0.6 + Math.sin(t * 31.7 + eixo * 4.1) * 0.4)
}

/** s do chicote (a câmera fixa que chega varrendo de lado até o carro, no começo da tomada). */
export const CHICOTE = 0.2
/** A mira da câmera varrendo de lado até `para` nos primeiros `CHICOTE` s (o "whip pan"). */
function chicote(para: Olhar["para"], de: Olhar["de"], tl: number, lado: number): Olhar["para"] {
  if (tl >= CHICOTE) return para
  const e = tl / CHICOTE, k = (1 - e * e * (3 - 2 * e)) * lado
  const dx = para[0] - de[0], dy = para[1] - de[1]
  return [para[0] - dy * k * 0.6, para[1] + dx * k * 0.6, para[2]]
}

/** A curva em que a amostra `i` está, ou a próxima (a menos de `ate` m). */
function curvaPerto(p: Pista, i: number, ate = 80) {
  let melhor = p.curvas[0], dmin = Infinity
  for (const cv of p.curvas) {
    const dentro = ((i - cv.ini + p.n) % p.n) <= ((cv.fim - cv.ini + p.n) % p.n)
    const d = dentro ? 0 : ((cv.ini - i + p.n) % p.n) * PASSO
    if (d < dmin) { dmin = d; melhor = cv }
  }
  return dmin <= ate ? melhor : null
}

const LEGAL = 0.6 // m para dentro do muro: a câmera nunca atravessa a barreira

/** A câmera baixa sempre do lado de dentro do muro: passou dele, volta para a beira (LEGAL m dentro). */
function dentro(p: Pista, i: number, de: Olhar["de"]): Olhar["de"] {
  const q = projetar(p, de[0], de[1], i), lim = p.muro - LEGAL
  if (Math.abs(q.lado) <= lim) return de
  const b = pontoLateral(p, q.i, Math.sign(q.lado) * lim)
  return [b.x, b.y, de[2]]
}

/**
 * A câmera inclinada (dono, 26/12: "jogo de câmera, ângulos... pique AcceleRacers"): rad por tipo
 * de tomada, o lado alternando de um corte para o outro, e um balanço lento nas câmeras presas no carro.
 */
export const ROL: Partial<Record<Tomada["tipo"], number>> = { pneu: 0.16, porta: 0.12, parachoque: 0.08, tandem: 0.1, rasante: 0.09, perseguicao: 0.06, topo: 0.2 }

export function rolDaTomada(tipo: Tomada["tipo"], k: number, u: number): number {
  const r = ROL[tipo] ?? 0
  return r === 0 ? 0 : (k % 2 ? -1 : 1) * r * (0.8 + 0.2 * Math.sin(u * 5 + k))
}

/**
 * A câmera da tomada `tm` no instante `u` (0..1 dela), olhando para os carros `cs` (com os índices
 * de pista `is`). `dt` suaviza o rumo das câmeras que andam com o carro (0 num corte).
 */
/**
 * Folga das câmeras paradas no chão (dono, 26/12: a do ápice ficava preta: o carro de lado passava a
 * meio metro e a lente entrava na lataria; "tem umas horas que a câmera meio que entra dentro do
 * carro"). Ela vê o carro chegando: o caminho dele no próximo `ve` s (a velocidade e o giro de agora)
 * passa a menos de `raio` m da caixa dele (`caixa`: a lataria, m além dos eixos e de altura)? Então
 * ela se afasta antes, de lado (para longe do caminho, até `lado` m) e, se não bastar, para cima, e
 * volta depois que ele passa, suave (`tau` s): um operador de grua, não um salto no quadro. As que
 * andam junto (a perseguição, a da fumaça, o travelling) sobem por cima de quem chegar a menos de
 * `andando` m (no filme gravado, a perseguição atrás do RAIJIN ficava dentro do carro de trás: o
 * braço azul do piloto dele enchendo a tela).
 */
export const FOLGA = { raio: 1.75, ve: 1.1, cedo: 0.3, lado: 1.4, tau: 0.09, caixa: { alem: 0.9, alto: 1.35 }, andando: 1.1 }
export const FIXAS: ReadonlySet<TipoTomada> = new Set(["apice", "reta", "tandem", "rasante", "tv"])
/** As câmeras presas no carro (de propósito coladas nele). */
export const PRESAS: ReadonlySet<TipoTomada> = new Set(["pneu", "porta", "parachoque", "roda", "escape"])
/**
 * m de folga do cenário (o muro, os blocos da barreira, as pessoas, os postes: folga-da-camera.ts)
 * por jeito de câmera: as paradas no chão, as presas no carro e as outras (a perseguição, o
 * travelling, a da fumaça, as do alto).
 */
export const FOLGA_DO_CENARIO = { fixas: 1.9, presas: 0.45, outras: 1.0 }

/**
 * m do ponto (x, y, z) até a caixa da lataria do carro `c` (z: altura acima do chão `chao`), e o
 * ponto mais perto dela no chão (em `em`, para saber de que lado empurrar).
 */
export function ateOCarro(x: number, y: number, z: number, c: { x: number; y: number; psi: number; def: { a: number; b: number; largura: number } }, chao: number, psi = c.psi, cx = c.x, cy = c.y, em?: number[]): number {
  const dx = x - cx, dy = y - cy, cp = Math.cos(psi), sp = Math.sin(psi), K = FOLGA.caixa
  const fr = dx * cp + dy * sp, la = -dx * sp + dy * cp, w = c.def.largura / 2
  const qf = Math.max(-(c.def.b + K.alem), Math.min(c.def.a + K.alem, fr)), ql = Math.max(-w, Math.min(w, la))
  if (em) { em[0] = cx + qf * cp - ql * sp; em[1] = cy + qf * sp + ql * cp }
  return Math.hypot(fr - qf, la - ql, Math.max(0, z - chao - K.alto))
}

/** A câmera parada `de` afastada dos carros que vêm (FOLGA), com o desvio suave na memória. */
function darPassagem(de: Olhar["de"], cs: readonly Carro[], p: Pista, chao: number, m: Memoria, dt: number, corte: boolean, cenario: Obstaculos | null, anda = false): Olhar["de"] {
  // a que anda junto (a perseguição, a da fumaça) não prevê: ela vem com o carro; só sobe por cima de
  // quem estiver colado (o carro de trás no trem, onde a câmera ficava dentro da cabine dele)
  const F = anda ? { ...FOLGA, raio: FOLGA.andando, ve: 0, cedo: 0, lado: 0 } : FOLGA, pt = [0, 0]
  // o caminho de cada carro no próximo `ve` s: o ponto mais perto de (x, y), quando, e onde
  const caminho = (c: Carro, x: number, y: number) => {
    const cp = Math.cos(c.psi), sp = Math.sin(c.psi), wx = c.vx * cp - c.vy * sp, wy = c.vx * sp + c.vy * cp
    let d = Infinity, t = 0, px = 0, py = 0
    for (let q = 0; q <= F.ve + 1e-9; q += 0.05) {
      const e = ateOCarro(x, y, chao, c, chao, c.psi + c.r * q, c.x + wx * q, c.y + wy * q, pt)
      if (e < d) { d = e; t = q; px = pt[0]; py = pt[1] }
    }
    // quanto antes ele chega, mais da folga (cheia a `cedo` s dele)
    const w = t <= F.cedo ? 1 : Math.max(0, 1 - (t - F.cedo) / (F.ve - F.cedo))
    return { d, w: w * w * (3 - 2 * w), px, py, wx, wy }
  }
  // 1) de lado: para longe do caminho de cada um (em cima dele: de través da velocidade), só se lá
  //    não tem cenário (o muro, a barreira)
  let ax = 0, ay = 0
  for (const c of cs) {
    const k = caminho(c, de[0], de[1])
    if (k.d >= F.raio) continue
    let nx = de[0] - k.px, ny = de[1] - k.py, l = Math.hypot(nx, ny)
    if (l < 1e-3) { const v = Math.hypot(k.wx, k.wy) || 1; nx = -k.wy / v; ny = k.wx / v; l = 1 }
    const lado = Math.min(F.lado, F.raio - k.d)
    if (lado <= 0) continue
    const qx = de[0] + (nx / l) * lado, qy = de[1] + (ny / l) * lado
    if (cenario && cenario.maisPerto(qx, qy, de[2], FOLGA_DO_CENARIO.fixas - 0.2) < Infinity) continue
    // nem para lá do muro (sem o cenário montado, nos testes, o muro da pista é o limite)
    if (Math.abs(projetar(p, qx, qy, -1).lado) > p.muro - 0.4) continue
    ax += (nx / l) * lado * k.w; ay += (ny / l) * lado * k.w
  }
  const la = Math.hypot(ax, ay)
  if (la > F.lado) { ax *= F.lado / la; ay *= F.lado / la }
  // 2) para cima: o que faltar, já do lugar de lado (dois carros de lados opostos se anulam no 1)
  let az = 0
  for (const c of cs) {
    const k = caminho(c, de[0] + ax, de[1] + ay)
    if (k.d >= F.raio) continue
    az = Math.max(az, (Math.sqrt(F.raio * F.raio - k.d * k.d) + F.caixa.alto - (de[2] - chao)) * k.w)
  }
  const D = m.desvio
  if (corte) { D[0] = ax; D[1] = ay; D[2] = az } else {
    // vai rápido (o carro está chegando) e volta devagar
    const vai = Math.hypot(ax, ay) > Math.hypot(D[0], D[1]), k = 1 - Math.exp(-dt / F.tau), kv = 1 - Math.exp(-dt / (F.tau * 4))
    D[0] += (ax - D[0]) * (vai ? k : kv)
    D[1] += (ay - D[1]) * (vai ? k : kv)
    D[2] += (az - D[2]) * (az > D[2] ? k : kv)
  }
  return [de[0] + D[0], de[1] + D[1], de[2] + D[2]]
}

export function olharDaTomada(tm: Tomada, k: number, u: number, p: Pista, cs: readonly Carro[], is: readonly number[], m: Memoria, dt: number, cenario: Obstaculos | null = null): Olhar {
  const corte = m.k !== k
  const o = olharCru(tm, k, u, p, cs, is, m, dt)
  if (o.cabine) return o
  const fixa = FIXAS.has(tm.tipo), chao = p.z[is[tm.alvo]] ?? 0
  // só as câmeras paradas no chão dão passagem aos carros (as presas no carro ficam coladas nele de propósito)
  // primeiro longe do cenário (o lugar dela), depois longe dos carros (de lado onde há espaço, ou
  // para cima), e uma última conferida no cenário (o desvio pode ter chegado perto de um poste)
  const folga = fixa ? FOLGA_DO_CENARIO.fixas : PRESAS.has(tm.tipo) ? FOLGA_DO_CENARIO.presas : FOLGA_DO_CENARIO.outras
  if (cenario) o.de = cenario.afastar(o.de, folga)
  if (fixa && o.de[2] - chao <= 3) {
    o.de = darPassagem(o.de, cs, p, chao, m, dt, corte, cenario)
    if (cenario) o.de = cenario.afastar(o.de, folga - 0.3)
  } else if (!PRESAS.has(tm.tipo) && o.de[2] - chao <= 3) o.de = darPassagem(o.de, cs, p, chao, m, dt, corte, null, true)
  return o
}

function olharCru(tm: Tomada, k: number, u: number, p: Pista, cs: readonly Carro[], is: readonly number[], m: Memoria, dt: number): Olhar {
  const c = cs[tm.alvo], i = is[tm.alvo], n = p.n, z = p.z[i] ?? 0
  const corte = m.k !== k
  if (corte) { m.k = k; m.fixo = null; m.rumo = NaN }
  m.t += dt
  const tl = u * tm.dura, v = Math.hypot(c.vx, c.vy), lx0 = -Math.sin(c.psi), ly0 = Math.cos(c.psi)
  // o outro do tandem (sem par, o próprio alvo)
  const o = cs[tm.par ?? tm.alvo]
  // o rumo da pista no carro, suave (o carro escorrega; a câmera não balança com ele)
  const rp = p.rumo[(i + Math.round(4 / PASSO)) % n]
  if (!Number.isFinite(m.rumo)) m.rumo = rp
  else m.rumo += Math.atan2(Math.sin(rp - m.rumo), Math.cos(rp - m.rumo)) * (1 - Math.exp(-dt / 0.35))
  const fx = Math.cos(c.psi), fy = Math.sin(c.psi), rx = Math.cos(m.rumo), ry = Math.sin(m.rumo)
  // o lado do carro com mais pista livre (> 0 à esquerda), para a câmera de lado não ir no muro
  const ladoCarro = (x: number, y: number) => -(x - p.x[i]) * Math.sin(p.rumo[i]) + (y - p.y[i]) * Math.cos(p.rumo[i])
  const lc = ladoCarro(c.x, c.y)
  switch (tm.tipo) {
    case "pneu": {
      // o suspense: só o pneu de trás, de perto e rente ao chão, do lado de fora da curva que vem
      // (a traseira sai para lá); o carro quase não aparece, o asfalto passa e o pneu lixa de lado
      if (corte) { const cv = curvaPerto(p, i, 400); m.lado = cv ? -cv.lado : lc >= 0 ? -1 : 1 }
      const s = m.lado, wx = c.x - fx * c.def.b + lx0 * s * 0.85, wy = c.y - fy * c.def.b + ly0 * s * 0.85
      const tz = tremor(m.t, v, 0)
      const de: Olhar["de"] = [wx + lx0 * s * 1.05 - fx * (0.75 - 0.25 * u), wy + ly0 * s * 1.05 - fy * (0.75 - 0.25 * u), z + 0.26 + tz]
      return { de: dentro(p, i, de), para: [wx + fx * 0.25, wy + fy * 0.25, z + 0.3], fov: 34 }
    }
    case "volante": {
      // de dentro (dono, 26/12: "gostaria de ver os caras trocarem de marcha"): no olho do piloto
      // (render3d usa o olho do cockpit; o `de` daqui é o mesmo, aproximado), olhando por cima do
      // volante: as mãos no contraesterço e a rua de lado pelo para-brisa
      const de: Olhar["de"] = [c.x - fx * 0.3 + lx0 * 0.32, c.y - fy * 0.3 + ly0 * 0.32, z + 1.13]
      return { de, para: [c.x + fx * 5 + lx0 * 0.3, c.y + fy * 5 + ly0 * 0.3, z + 0.85], fov: 70, cabine: true }
    }
    case "cambio": {
      // de dentro, a cabeça baixa para o console: a mão na alavanca, na troca (e o painel)
      const de: Olhar["de"] = [c.x - fx * 0.3 + lx0 * 0.32, c.y - fy * 0.3 + ly0 * 0.32, z + 1.13]
      return { de, para: [c.x + fx * 0.25 - lx0 * 0.05, c.y + fy * 0.25 - ly0 * 0.05, z + 0.5], fov: 72, cabine: true }
    }
    case "reta": {
      // a reta bruta: a câmera rente ao chão lá na frente, na beira, lente longa; o carro vem
      // crescendo no quadro com o pé no fundo (e a câmera chega varrendo de lado)
      if (!m.fixo) {
        // até 140 m adiante, mas antes da próxima curva (depois dela os prédios tapam o carro)
        let ate = 140
        for (const cv of p.curvas) { const dd = ((cv.ini - i + n) % n) * PASSO; if (dd > 30) ate = Math.min(ate, dd + 5) }
        const j = (i + Math.round(ate / PASSO)) % n, lado = (lc >= 0 ? -1 : 1) * (p.meia - 1)
        const q = pontoLateral(p, j, lado)
        m.fixo = [q.x, q.y, (p.z[j] ?? 0) + 0.45]; m.lado = lc >= 0 ? 1 : -1
      }
      const de = m.fixo, d = Math.hypot(c.x - de[0], c.y - de[1])
      return { de, para: chicote([c.x, c.y, z + 0.6], de, tl, m.lado), fov: Math.max(12, Math.min(40, lente(d, 5))) }
    }
    case "tandem": {
      // os dois de lado vistos de fora da curva, baixo e aberto: a câmera na beira de fora, no
      // meio da curva, mirando entre os dois
      if (!m.fixo) {
        const cv = curvaPerto(p, i, 120), j = cv ? (cv.ini + Math.round(((cv.fim - cv.ini + n) % n) * 0.7)) % n : (i + Math.round(25 / PASSO)) % n
        const q = pontoLateral(p, j, -(cv?.lado ?? 1) * (p.muro - LEGAL - 0.3))
        m.fixo = [q.x, q.y, (p.z[j] ?? 0) + 0.75]; m.lado = cv?.lado ?? 1
      }
      const de = m.fixo, mx = (c.x + o.x) / 2, my = (c.y + o.y) / 2, d = Math.hypot(mx - de[0], my - de[1])
      const vao = Math.hypot(c.x - o.x, c.y - o.y)
      return { de, para: chicote([mx, my, z + 0.6], de, tl, m.lado), fov: Math.max(34, Math.min(80, lente(d, vao + 9))) }
    }
    case "porta": {
      // presa no para-choque do herói, do lado do outro: a porta dele de lado, logo à frente
      const s = ((o.x - c.x) * lx0 + (o.y - c.y) * ly0) >= 0 ? 1 : -1, tz = tremor(m.t, v, 3)
      const de: Olhar["de"] = [c.x + fx * 2.2 + lx0 * s * 0.55, c.y + fy * 2.2 + ly0 * s * 0.55, z + 0.5 + tz]
      return { de: dentro(p, i, de), para: [o.x, o.y, z + 0.65], fov: 60 }
    }
    case "apice": {
      // rente ao chão no ápice, por dentro da curva: os dois chegam atravessados de frente para a
      // lente e passam jogando a fumaça (a câmera chega varrendo de lado)
      if (!m.fixo) {
        const cv = curvaPerto(p, i, 140), j = cv ? (cv.ini + Math.round(((cv.fim - cv.ini + n) % n) * 0.5)) % n : (i + Math.round(25 / PASSO)) % n
        const q = pontoLateral(p, j, (cv?.lado ?? 1) * (p.muro - LEGAL - 0.3))
        m.fixo = [q.x, q.y, (p.z[j] ?? 0) + 0.4]; m.lado = -(cv?.lado ?? 1)
      }
      const de = m.fixo, mx = (c.x + o.x) / 2, my = (c.y + o.y) / 2, d = Math.hypot(mx - de[0], my - de[1])
      const vao = Math.hypot(c.x - o.x, c.y - o.y)
      return { de, para: chicote([mx, my, z + 0.7], de, tl, m.lado), fov: Math.max(30, Math.min(80, lente(d, vao + 7))) }
    }
    case "fumaca":
      // atrás, baixo e colado, dentro da nuvem que o carro solta: o rumo suave (não balança com a deriva)
      return { de: dentro(p, i, [c.x - rx * 4.6, c.y - ry * 4.6, z + 0.75 + tremor(m.t, v, 5)]), para: [c.x + rx * 8, c.y + ry * 8, z + 0.7], fov: 66 }
    case "topo": {
      // de cima, entre os dois, descendo devagar: as duas traseiras abertas e a linha de borracha
      const mx = (c.x + o.x) / 2, my = (c.y + o.y) / 2
      return { de: [mx - rx * 7, my - ry * 7, z + 26 - 6 * u], para: [mx + rx * 2, my + ry * 2, z], fov: 52 }
    }
    case "cidade": {
      // do alto, girando devagar em volta da praça, descendo enquanto o pelotão chega
      const v = centroDoCruzamento(p)
      const para: Olhar["para"] = [v.x - Math.cos(v.rumo) * 18 * u, v.y - Math.sin(v.rumo) * 18 * u, 0]
      return { de: pontoDoVoo(v, u), para, fov: 52 - 8 * u }
    }
    case "rasante": {
      // no chão, na beira, 50 m adiante de onde o herói estava: o pelotão vem e passa raspando
      if (!m.fixo) {
        const j = (i + Math.round(52 / PASSO)) % n, lado = (lc >= 0 ? -1 : 1) * (p.meia - 0.7)
        const q = pontoLateral(p, j, lado)
        m.fixo = [q.x, q.y, (p.z[j] ?? 0) + 0.3]
      }
      const de = m.fixo, d = Math.hypot(c.x - de[0], c.y - de[1])
      return { de, para: [c.x, c.y, z + 0.55], fov: Math.max(28, lente(d, 6.5)) }
    }
    case "parachoque":
      // presa no para-choque da frente, rente ao chão, olhando adiante (o pelotão na frente), e
      // tremendo com a velocidade como uma câmera aparafusada no carro
      return { de: dentro(p, i, [c.x + fx * 2.25 - fy * 0.5, c.y + fy * 2.25 + fx * 0.5, z + 0.4 + tremor(m.t, v, 4)]), para: [c.x + fx * 30, c.y + fy * 30, z + 0.9], fov: 74 }
    case "travelling": {
      // de lado, andando junto e ficando um pouco para trás: o carro inteiro de perfil
      // a câmera parte do próprio carro (ao longo do rumo suave e de través dele), não da amostra
      // da pista: presa nas amostras ela andava aos saltos de 1 m e o carro tremia na tela (dono, 26/12)
      if (corte) m.lado = lc >= 0 ? -1 : 1
      const lat = Math.max(-(p.muro - LEGAL), Math.min(p.muro - LEGAL, lc + m.lado * 5.2)) - lc, a = 2.5 - 4.5 * u
      return { de: [c.x + rx * a - ry * lat, c.y + ry * a + rx * lat, z + 0.95], para: [c.x + rx * 0.4, c.y + ry * 0.4, z + 0.6], fov: 42 }
    }
    case "roda": {
      // a roda da frente de perto: o aro grande, a pinça colorida, o pneu de perfil baixo
      if (corte) m.lado = lc >= 0 ? -1 : 1
      const s = m.lado, lx = -fy * s, ly = fx * s // o lado da roda (s > 0, a esquerda)
      const wx = c.x + fx * 1.3 + lx * 0.85, wy = c.y + fy * 1.3 + ly * 0.85
      return { de: dentro(p, i, [wx + lx * 1.9 + fx * (0.9 - 0.5 * u), wy + ly * 1.9 + fy * (0.9 - 0.5 * u), z + 0.42]), para: [wx - fx * 0.3, wy - fy * 0.3, z + 0.34], fov: 38 }
    }
    case "perseguicao":
      // atrás e baixo, colado: o difusor, a asa e o pelotão adiante
      return { de: dentro(p, i, [c.x - rx * 6.4, c.y - ry * 6.4, z + 1.25]), para: [c.x + rx * 9, c.y + ry * 9, z + 0.7], fov: 56 }
    case "escape": {
      // rente ao escape, de lado: a ponteira cospe a chama quando ele reduz para a curva
      if (corte) m.lado = lc >= 0 ? -1 : 1
      const s = m.lado
      return { de: dentro(p, i, [c.x - fx * 3.6 - fy * s * 1.5, c.y - fy * 3.6 + fx * s * 1.5, z + 0.42]), para: [c.x - fx * 1.7, c.y - fy * 1.7, z + 0.38], fov: 48 }
    }
    case "tv":
      return cameraDeTv(p, { x: c.x, y: c.y, z, psi: c.psi, i })
    case "grua": {
      // começa no chão à frente do pelotão e sobe de costas para ele, até a cidade e os telões
      if (!m.fixo) { const j = (i + Math.round(38 / PASSO)) % n; m.fixo = [p.x[j], p.y[j], p.z[j] ?? 0] }
      const b = m.fixo, e = u * u * (3 - 2 * u) // suave no começo e no fim
      const de: Olhar["de"] = [b[0] - rx * 14 * e, b[1] - ry * 14 * e, b[2] + 1.1 + 62 * e]
      const lx = c.x + (b[0] + rx * 160 - c.x) * e, ly = c.y + (b[1] + ry * 160 - c.y) * e
      return { de, para: [lx, ly, z + 0.6 + 26 * e], fov: 50 + 10 * e }
    }
  }
}

/** A distância entre o primeiro e o último do pelotão (m de pista). */
export function espalhamento(p: Pista, rs: readonly Rival[]): number {
  const L = p.comprimento, ss = rs.map((r) => r.proj.s), ref = ss[0]
  const d = ss.map((s) => { let x = s - ref; if (x > L / 2) x -= L; if (x < -L / 2) x += L; return x })
  return Math.max(...d) - Math.min(...d)
}

/**
 * O mergulho (dono, 27/12: "depois do AUTODASH, dá um zoom e cai numa transição para você dirigindo
 * o carro"): quando a aula vem depois do filme, a grua desce do alto da cidade até atrás do TAIFU,
 * a lente fecha e o nome do jogo some; a tela escurece no fim e a aula nasce do preto.
 */
export const MERGULHO = { dura: 1.9, atras: 6.2, alto: 1.8, frente: 16, fov: 46 } as const

/** A câmera do mergulho: da grua (`base`) até a de perseguição atrás do carro, em `u` (0..1). */
export function olharDoMergulho(base: Olhar, c: { x: number; y: number; psi: number }, chao: number, u: number): Olhar {
  const e = u * u * (3 - 2 * u), M = MERGULHO, fx = Math.cos(c.psi), fy = Math.sin(c.psi)
  const mix = (a: number, b: number) => a + (b - a) * e
  return {
    de: [mix(base.de[0], c.x - fx * M.atras), mix(base.de[1], c.y - fy * M.atras), mix(base.de[2], chao + M.alto)],
    para: [mix(base.para[0], c.x + fx * M.frente), mix(base.para[1], c.y + fy * M.frente), mix(base.para[2], chao + 0.8)],
    fov: mix(base.fov, M.fov), rol: 0,
  }
}

/** O quadro que a tela mostra por cima do filme. */
export interface QuadroAbertura { t: number; tomada: Tomada; k: number; u: number; titulo: number; fim: boolean; kmh: number; /** 0..1 do mergulho depois do título (0 sem ele). */ mergulho: number }

type Cena = import("./render3d").Cena3D
type Som = import("./som").SomMotor
/** × o canto dos pneus no filme (som-pneus.ts; no jogo, 1): a trilha toca por cima. */
export const REALCE_DO_PNEU = 1.15 // dono, 26/12: "tá MUITO alto" (era 1,8)
type Ouvido = import("./som-de-fora").OuvidoDaCamera

/**
 * A abertura rodando numa tela: a cena do jogo (render3d.ts), a corrida dos quatro a 240 Hz e o
 * som do motor ouvido da câmera (som-de-fora.ts). Crie com `Abertura.abrir` (carrega o 3D).
 */
export class Abertura {
  readonly pista: Pista
  rivais: Rival[] = []
  private carros: Carro[] = []
  private is: number[] = []
  /** Os outros três (sem o herói) e onde estão na pista: as listas do desenho, cheias a cada quadro sem nascer de novo. */
  private outros: Carro[] = []
  private isOutros: number[] = []
  private longe: number[] = []
  private memoria = novaMemoria()
  private t = 0
  private sobra = 0
  /** x, y e psi de cada carro antes do último passo e no passo de agora (o desenho interpola entre os dois). */
  private readonly antes = new Float64Array(3 * ELENCO.length)
  private readonly agora = new Float64Array(3 * ELENCO.length)
  private temAntes = false
  private som: Som | null = null
  private criarSom: (() => Som) | null = null
  private ouvido: Ouvido
  /** O cenário de perto da pista, para as câmeras não entrarem nele (folga-da-camera.ts; null nos testes de mentira). */
  cenario: Obstaculos | null = null
  private readonly cena: Cena
  /** Depois do nome do jogo, o mergulho até o TAIFU (`MERGULHO`): a aula vem em seguida. */
  mergulhar = false

  private constructor(cena: Cena, pista: Pista, ouvido: Ouvido) {
    this.cena = cena
    this.pista = pista
    this.ouvido = ouvido
    this.montar()
  }

  /** O elenco na largada do filme. */
  private montar() {
    this.rivais = montarElenco(this.pista)
    this.carros = this.rivais.map((r) => r.carro)
    this.is = this.rivais.map((r) => r.proj.i)
    this.outros = this.carros.filter((_, k) => k !== HEROI)
    this.isOutros = this.outros.map(() => 0)
    this.longe = []
    this.memoria = novaMemoria()
    this.t = 0; this.sobra = 0; this.temAntes = false
  }

  /** O filme do começo (o medidor F4 roda o filme em volta enquanto mede; dono, 31/12). */
  reiniciar() { this.montar() }

  /** O medidor F4 sem desenhar nada: só a física e o som do filme. */
  semDesenho = false

  /** Para o medidor F4 (Abertura.tsx monta os casos): a cena, os quatro carros e a fumaça, e os buracos do som. */
  pecasDoMedidor() {
    const carros: import("three").Object3D[] = [], fumaca: import("three").Object3D[] = []
    for (const o of this.cena.scene.children) {
      if (o.userData.raioRoda !== undefined) carros.push(o)
      else o.traverse((m) => { if ((m as { isPoints?: boolean }).isPoints && m.visible) fumaca.push(m) })
    }
    return { cena: this.cena, carros, fumaca, buracos: () => this.som?.buracos() ?? null }
  }

  /** `nivel`: o nível de gráficos (graficos.ts), ou true = Baixo e false = Médio (o jeito de antes). */
  static async abrir(canvas: HTMLCanvasElement, nivel: boolean | NivelGrafico): Promise<Abertura> {
    const [{ Cena3D }, { SomMotor }, { OuvidoDaCamera }, { climaDe }] = await Promise.all([import("./render3d"), import("./som"), import("./som-de-fora"), import("./clima")])
    const pista = montarPista(PISTA_SHIBUYA), heroi = CARROS.find((c) => c.id === ELENCO[HEROI].id)!
    // na chuva (estudo 22, dono: "faróis que iluminam e passam pela chuva [...] pode deixar a animação de entrada bem zika"): só o desenho, a física do filme segue seca
    // `filme`: a fumaça grossa do drift, dos quatro (particulas3d.ts, FUMACA_DO_FILME)
    const cena = new Cena3D(canvas, pista, heroi.def, visualDoElenco(HEROI), climaDe("verao", "chuva"), nivel, true)
    cena.entrarNoReplay() // sem traçado, retrovisor, guincho nem pódio: só o filme
    // sem as gotas na lente (dono, 31/12: "quem viu sem as gotículas acha mais bonito que com"):
    // a chuva segue caindo, no chão e nos faróis; só a câmera não molha
    cena.semGotasNaLente()
    cena.montarRivais(ELENCO.flatMap((e, k) => (k === HEROI ? [] : [{ nome: e.nome, pintura: visualDoElenco(k).pintura, def: CARROS.find((c) => c.id === e.id)!.def, visual: visualDoElenco(k) }])))
    const a = Abertura.naCena(cena, pista, new OuvidoDaCamera())
    a.cenario = cena.obstaculos()
    a.criarSom = () => new SomMotor(motorDoElenco(HEROI))
    return a
  }

  /** A abertura numa cena já montada (a de `abrir`, ou uma de mentira nos testes), ainda sem som. */
  static naCena(cena: Cena, pista: Pista, ouvido: Ouvido): Abertura { return new Abertura(cena, pista, ouvido) }

  /** O som nasce num gesto (o navegador só toca depois de um); `volumes` como os do jogo. */
  ligarSom(volumes?: { geral: number; motor: number; efeitos: number }, mudo = false) {
    if (this.som || !this.criarSom) return
    try { this.som = this.criarSom() } catch { return /* sem Web Audio: segue mudo */ }
    if (volumes) this.som.volumes(volumes)
    if (mudo) this.som.alternar()
    // no filme o pneu é parte da cena, por cima da trilha (no jogo fica 1)
    this.som.realcePneu = REALCE_DO_PNEU
    this.som.blipNaReducao = false // no filme o piloto já acelera na redução (abertura-drift.ts): fica como está
    this.som.motoresDaCorrida(ELENCO.map((_, k) => motorDoElenco(k)))
  }

  tamanho(w: number, h: number) { this.cena.tamanho(w, h) }

  /** Avança `dt` s (no máximo 1/15 por quadro: no aparelho lento o filme anda devagar, não pula) e desenha. */
  quadro(dt: number): QuadroAbertura {
    const h = Math.min(1 / 15, Math.max(0, dt))
    this.sobra += h
    const cs = this.carros, an = this.antes
    while (this.sobra >= 1 / HZ) {
      this.sobra -= 1 / HZ
      for (let k = 0; k < cs.length; k++) { an[3 * k] = cs[k].x; an[3 * k + 1] = cs[k].y; an[3 * k + 2] = cs[k].psi }
      passoElenco(this.rivais, this.pista, this.longe, cs)
    }
    // o desenho fica entre o passo de antes e o de agora (a física a 240 Hz, a tela a 60 ou 144):
    // sem isso o carro andava 1 ou 2 passos por quadro, alternando, e tremia na câmera parada
    const f = this.sobra * HZ
    for (let k = 0; k < cs.length; k++) {
      const c = cs[k], ag = this.agora
      ag[3 * k] = c.x; ag[3 * k + 1] = c.y; ag[3 * k + 2] = c.psi
      if (!this.temAntes) continue
      const dp = Math.atan2(Math.sin(c.psi - an[3 * k + 2]), Math.cos(c.psi - an[3 * k + 2]))
      c.x = an[3 * k] + (c.x - an[3 * k]) * f; c.y = an[3 * k + 1] + (c.y - an[3 * k + 1]) * f; c.psi = c.psi - dp * (1 - f)
    }
    this.temAntes = true
    this.t += h
    for (let k = 0, o = 0; k < this.rivais.length; k++) {
      this.is[k] = this.rivais[k].proj.i
      if (k !== HEROI) this.isOutros[o++] = this.is[k]
    }
    const { tomada, k, u } = tomadaEm(this.t)
    const c = this.cena, heroi = this.rivais[HEROI]
    c.olharDe = olharDaTomada(tomada, k, u, this.pista, cs, this.is, this.memoria, h, this.cenario)
    c.olharDe.rol = rolDaTomada(tomada.tipo, k, u)
    const mergulho = this.mergulhar ? Math.max(0, Math.min(1, (this.t - DURACAO) / MERGULHO.dura)) : 0
    if (mergulho > 0) c.olharDe = olharDoMergulho(c.olharDe, heroi.carro, this.pista.z[heroi.proj.i] ?? 0, mergulho)
    c.sentir(0, 0, 0)
    if (!this.semDesenho) {
      c.desenharRivais(this.outros, h, this.isOutros)
      c.desenhar(heroi.carro, heroi.carro.ax < -3, null, h, heroi.proj.i)
    }
    // a física segue de onde estava, não do ponto desenhado
    for (let k = 0, ag = this.agora; k < cs.length; k++) { cs[k].x = ag[3 * k]; cs[k].y = ag[3 * k + 1]; cs[k].psi = ag[3 * k + 2] }
    this.ouvir(h, tomada.som ?? HEROI)
    const fim = this.t >= DURACAO + (this.mergulhar ? MERGULHO.dura : 0)
    return { t: this.t, tomada, k, u, titulo: brilhoDoTitulo(this.t) * (1 - Math.min(1, mergulho * 1.6)), fim, kmh: Math.round(velocidade(cs[tomada.alvo]) * 3.6), mergulho }
  }

  /**
   * O herói é o motor da cena; o mais perto da câmera entre os outros, o "rival" do som. No drift
   * (dono, 26/12: "os sons sejam mais agressivos"), tudo sai da física e do pé do piloto de drift:
   * o gás de verdade dele (o chute com a embreagem leva o giro ao corte, e tirar o pé de giro alto
   * solta os pipocos), o pneu cantando pela deriva (som-pneu.ts lê o carro), a batida no muro ou no
   * outro (`impacto`); e o "rival" do som passa a ser o parceiro do tandem, o V6 berrando ao lado.
   * Na tomada com `som` (a parada), o motor da cena é o daquele carro (o pé, o giro e o turbo dele:
   * o flutter sai quando ele tira o pé), e o herói passa a ser um dos "rivais" do som. O timbre
   * gravado continua o do herói (trocar o banco no meio do filme abriria um buraco no som).
   */
  private ouvir(dt: number, dono: number) {
    const s = this.som
    if (!s) return
    const o = this.ouvido, r0 = this.rivais[dono], heroi = r0.carro
    o.daCamera(this.cena.camera, dt)
    s.ouvir(o.de(heroi))
    const impacto = r0.impacto; r0.impacto = 0
    s.atualizar(heroi, { gas: r0.gas ?? 1, zebra: 0, grama: 0, impacto, ar: velocidade(heroi) })
    let melhor = -1, d2 = Infinity
    const drift = driftDoElenco(this.rivais)
    for (let k = 0; k < this.rivais.length; k++) {
      if (k === dono) continue
      const r = this.rivais[k], d = (r.carro.x - o.x) ** 2 + (r.carro.y - o.y) ** 2
      // de lado junto com o herói, o parceiro do tandem fica sendo o rival que se ouve
      const peso = deLado(drift, dono) && deLado(drift, k) ? d / 16 : d
      if (peso < d2) { d2 = peso; melhor = k }
    }
    // os pneus de todos os outros, cada um onde está (dono, 26/12: "não tem som de pneu mesmo")
    s.pneusDeFora(this.rivais.flatMap((r, k) => {
      if (k === dono) return []
      const pn = pneuNoChao(r.carro), e = o.de(r.carro)
      return [{ canta: pn.canta, desliza: pn.desliza, dist: e.dist, lado: e.lado }]
    }))
    if (melhor < 0) { s.rival(null); return }
    const r = this.rivais[melhor], e = o.de(r.carro), cb = r.carro.cambio
    s.rival({ rpm: cb.rpm, dist: e.dist, aproxima: e.aproxima, lado: e.lado, gas: r.gas ?? 1, marcha: cb.marcha, trocando: cb.trocando > 0, cortou: cb.cortou, motor: motorDoElenco(melhor) })
  }

  /** Para o som (a tela some com fade); `fechar` solta tudo. */
  calar() { this.som?.pausar(true) }

  fechar() {
    this.som?.fechar(); this.som = null
    this.cena.encerrar()
  }
}
