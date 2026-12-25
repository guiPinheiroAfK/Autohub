// AutoDash V4 — como cada carro troca de marcha, e a mão que troca (dono, 24/12: "se for no
// sequencial, dependendo do carro ele pode trocar no câmbio pique sequencial ou no volante tb,
// animação pra isso, nos volantes, braços, sentir como se fosse um piloto de vdd").
//
// Três jeitos:
// - "h": o câmbio em H do carro de rua, no Manual com embreagem (a mão vai à alavanca, passa pelo
//   neutro e engata a marcha na grade; a alavanca fica onde a marcha está);
// - "alavanca": a alavanca sequencial (rua, rali e GT antigos): puxa para trás sobe, empurra para
//   a frente desce, com um tranco curto e firme, e a alavanca volta ao meio sozinha. Nas reduções
//   seguidas da freada a mão fica nela e dá os toques em sequência;
// - "borboleta": as borboletas atrás do volante (protótipo, GT moderno): as mãos não saem do aro,
//   a direita puxa a borboleta da direita (sobe) e a esquerda a da esquerda (desce).
//
// O câmbio automático troca do mesmo jeito: o piloto "aperta" a borboleta ou mexe a alavanca
// quando o automático troca. Este arquivo só tem o relógio da mão (nada de malha): o piloto de
// fora (piloto3d.ts) e a cabine (cabine3d.ts) desenham cada um o seu.
//
// Tempos da vida real usados:
// - alavanca sequencial de rali/turismo: o tranco de engate leva ~0,08–0,12 s (é um movimento
//   curto e seco do braço, o câmbio de dentes retos engata sozinho); a mão vai do aro à manopla
//   em ~0,15–0,2 s; numa freada forte as reduções vêm a cada ~0,2–0,3 s e a mão fica na alavanca;
// - borboleta: o dedo puxa em ~0,05 s, o câmbio (de corrida) troca em 0,03–0,1 s, e a borboleta
//   volta na mola; reduções seguidas a cada ~0,15–0,2 s;
// - H: ida ~0,18 s, o engate passando pelo neutro ~0,12 s, a volta ~0,2 s (piloto, 0,3 s ao
//   todo; motorista comum, 0,5–1 s);
// - o corpo: na troca com aceleração o tranco do carro empurra o tronco para trás uns poucos
//   graus por ~0,2 s, e na redução forte (freando) o corpo vai para a frente: uma mola de ~2,5 Hz
//   bem amortecida (o cinto e o banco seguram).

import type { CarroDef } from "./carro"
import { GARAGEM } from "./carros"

export type Jeito = "h" | "alavanca" | "borboleta"

/**
 * Como cada carro troca no sequencial (e no automático), pelo id da garagem. O H fica para o
 * Manual com embreagem nos carros de rua (todos têm a alavanca no console).
 */
export const JEITO_DE_TROCAR: Record<string, "alavanca" | "borboleta"> = {
  // GT: os modernos na borboleta, os de cara antiga (BRASA, CANGACEIRO) na alavanca sequencial
  carcara: "borboleta", tormenta: "borboleta", sucuarana: "borboleta", brasa: "alavanca", cangaceiro: "alavanca",
  // protótipos: borboleta, sempre
  zenite: "borboleta", estrela: "borboleta",
  // rua: alavanca sequencial (preparados de rali e de pista); os de luxo vêm com borboleta
  raijin: "alavanca", hayate: "alavanca", kitsune: "borboleta", taifu: "borboleta", faisca: "alavanca", tropeiro: "alavanca", oni: "alavanca", vaqueiro: "alavanca",
}

/** O carro da garagem de uma física (pelo id ou por um dos acertos dele). */
const daGaragem = (def: CarroDef) => GARAGEM.find((g) => g.def.id === def.id || g.acertos.some((a) => a.def === def))

/** O jeito de sempre do carro no sequencial e no automático (o carro de teste e os desconhecidos: alavanca). */
export function jeitoDoCarro(def: CarroDef): "alavanca" | "borboleta" {
  const c = daGaragem(def)
  return (c && JEITO_DE_TROCAR[c.id]) ?? (!c || c.classe === "rua" ? "alavanca" : "borboleta")
}

/** O carro tem câmbio em H (os de rua, e os desconhecidos)? */
export function temH(def: CarroDef): boolean {
  const c = daGaragem(def)
  return !c || c.classe === "rua"
}

/** Como o piloto troca agora: H no Manual com embreagem (se o carro tem), senão o jeito do carro. */
export function jeitoDe(def: CarroDef, comEmbreagem: boolean): Jeito {
  return comEmbreagem && temH(def) ? "h" : jeitoDoCarro(def)
}

/** Os números da troca (s, e o tranco do corpo). */
export const TROCA = {
  /** H: ida (no mínimo), o engate pela grade, quanto a mão espera na bola e a volta. */
  h: { ida: 0.18, tranco: 0.12, espera: 0.05, volta: 0.2 },
  /**
   * Alavanca sequencial: ida (no mínimo), o tranco, a mola que a traz ao meio, quanto a mão espera
   * outra troca (subindo, volta logo; reduzindo, fica para as próximas reduções) e a volta.
   */
  alavanca: { ida: 0.16, tranco: 0.1, centro: 0.08, espera: 0.1, esperaReduzindo: 0.4, volta: 0.2 },
  /** m/s média da mão indo e voltando (de longe leva mais: no pico a mão de gente passa pouco de 2–3 m/s). */
  mao: 1.6,
  /** Borboleta: s puxando, segurando e soltando (a mola a traz de volta). */
  borboleta: { puxa: 0.05, segura: 0.04, solta: 0.08 },
  /**
   * O tranco do corpo: Hz e amortecimento da mola, e o pico (de −1 a 1, > 0 para a frente) da
   * subida acelerando e da redução freando, por g de aceleração (no mínimo `minimo`).
   */
  corpo: { hz: 2.5, amortece: 0.55, subida: 0.9, reducao: 1.2, minimo: 0.25, max: 1 },
}

/** Uma fase da mão que troca: no aro, indo, no tranco, esperando na alavanca ou voltando. */
export type FaseDaTroca = "aro" | "ida" | "tranco" | "espera" | "volta"

/** O relógio da mão que troca de um piloto (um por carro, e um da cabine). */
export interface MaoNaTroca {
  jeito: Jeito
  fase: FaseDaTroca
  /** s na fase; s da ida e da volta desta vez; de onde a ida partiu (o rumo); m do aro à manopla. */
  t: number; ida: number; volta: number; de: number; longe: number
  /** Trocas esperando a mão (+ sobe, − reduz) e o sentido da que está no tranco. */
  fila: number; sentido: number
  /** De 0 (a mão no aro) a 1 (na manopla). */
  rumo: number
  /**
   * A alavanca: para trás (+1, puxada) ou para a frente (−1), e para o lado (H: −1 esquerda,
   * +1 direita). No sequencial ela volta ao meio; no H fica na marcha.
   */
  alavanca: number; lado: number
  /** De onde a alavanca saiu no tranco (H: a marcha de antes) e para onde vai. */
  de2: [number, number]; para2: [number, number]
  /** Quanto cada borboleta está puxada (0..1, a esquerda e a direita) e s desde o clique (< 0: parada). */
  borboleta: [number, number]; bt: [number, number]
  /** A marcha que a mão já viu. */
  marcha: number
  /** Idas à alavanca e cliques de borboleta (os testes contam). */
  trocas: number; cliques: number
  /** O tranco do corpo (de −1 a 1, > 0 para a frente) e a velocidade dele. */
  tranco: number; trancoV: number
}

export function novaMaoNaTroca(jeito: Jeito): MaoNaTroca {
  return {
    jeito, fase: "aro", t: 0, ida: 0, volta: 0, de: 0, longe: 0, fila: 0, sentido: 0, rumo: 0, alavanca: 0, lado: 0, de2: [0, 0], para2: [0, 0],
    borboleta: [0, 0], bt: [-1, -1], marcha: -1, trocas: 0, cliques: 0, tranco: 0, trancoV: 0,
  }
}

const suave = (u: number) => { const v = Math.min(1, Math.max(0, u)); return v * v * (3 - 2 * v) }

/** Onde fica cada marcha na grade do H: para trás (+1) as pares, para a frente as ímpares; 1-2 à esquerda, 3-4 no meio, 5 em diante à direita. */
export function posicaoNoH(marcha: number, out: [number, number]): [number, number] {
  out[0] = marcha % 2 === 0 ? 1 : -1
  out[1] = marcha <= 2 ? -1 : marcha <= 4 ? 0 : 1
  return out
}

/**
 * Um quadro da mão que troca. `marcha`: a do câmbio agora; `ax`: a aceleração do carro (m/s²,
 * o tranco do corpo); `livre`: a mão pode sair do aro agora (a outra não está trocando de pegada);
 * `longe`: m da mão até a manopla (a ida leva mais de longe); `troca`: false, o piloto não mexe
 * (só acompanha a marcha).
 */
export function passoDaTroca(s: MaoNaTroca, jeito: Jeito, marcha: number, ax: number, dt: number, livre: boolean, longe: number, troca = true) {
  const T = TROCA
  // trocou o jeito (o jogador ligou a embreagem, a vitrine forçou): a mão volta e recomeça
  if (jeito !== s.jeito) {
    s.jeito = jeito; s.fila = 0; s.bt[0] = s.bt[1] = -1; s.borboleta[0] = s.borboleta[1] = 0
    if (s.fase !== "aro") { s.fase = "volta"; s.t = 0; s.de = s.rumo; s.volta = Math.max(s.volta, TROCA.h.volta) }
    s.alavanca = 0; s.lado = 0
    if (jeito === "h") { posicaoNoH(marcha, s.para2); s.alavanca = s.para2[0]; s.lado = s.para2[1] }
  }
  if (s.marcha < 0) {
    s.marcha = marcha
    if (jeito === "h") { posicaoNoH(marcha, s.para2); s.alavanca = s.para2[0]; s.lado = s.para2[1] }
  }
  const d = marcha - s.marcha
  if (d !== 0) {
    s.marcha = marcha
    if (troca) {
      // a fila junta as trocas no mesmo sentido; uma no outro sentido manda nas de antes
      s.fila = Math.sign(s.fila) === Math.sign(d) ? s.fila + d : d
      // o tranco do corpo: para trás subindo com aceleração, para a frente reduzindo na freada
      const C = T.corpo, g = Math.abs(ax) / 9.81, w = 2 * Math.PI * C.hz
      const pico = Math.min(C.max, (d > 0 ? C.subida : C.reducao) * Math.max(C.minimo, g))
      // a velocidade inicial que leva a mola (amortecida, saindo do zero) ao `pico`
      const z = C.amortece, fator = Math.exp((-z * Math.acos(z)) / Math.sqrt(1 - z * z))
      s.trancoV += ((d > 0 ? -1 : 1) * pico * w) / fator
    }
  }
  // a mola do corpo (semi-implícita: estável no passo do desenho)
  {
    const C = T.corpo, w = 2 * Math.PI * C.hz
    const n = Math.max(1, Math.ceil(dt * w / 0.5)), h = dt / n
    for (let k = 0; k < n; k++) { s.trancoV += (-w * w * s.tranco - 2 * C.amortece * w * s.trancoV) * h; s.tranco += s.trancoV * h }
    s.tranco = Math.max(-1.5, Math.min(1.5, s.tranco))
  }
  if (jeito === "borboleta" && s.fase === "aro") {
    // cada clique: puxa, segura, solta; a próxima espera a borboleta voltar
    const B = T.borboleta, dur = B.puxa + B.segura + B.solta
    for (let l = 0; l < 2; l++) {
      if (s.bt[l] < 0) continue
      s.bt[l] += dt
      const t = s.bt[l]
      s.borboleta[l] = t < B.puxa ? suave(t / B.puxa) : t < B.puxa + B.segura ? 1 : t < dur ? 1 - suave((t - B.puxa - B.segura) / B.solta) : 0
      if (t >= dur) { s.bt[l] = -1; s.borboleta[l] = 0 }
    }
    if (s.fila !== 0) {
      const l = s.fila > 0 ? 1 : 0
      if (s.bt[l] < 0) { s.bt[l] = 0; s.fila -= Math.sign(s.fila); s.cliques++ }
    }
    s.rumo = 0; s.fase = "aro"
    return s
  }
  const K = jeito === "h" ? T.h : T.alavanca
  s.t += dt
  switch (s.fase) {
    case "aro":
      s.rumo = 0
      if (s.fila !== 0 && livre) { s.fase = "ida"; s.t = 0; s.de = 0; s.longe = longe; s.ida = Math.max(K.ida, longe / T.mao); s.volta = Math.max(K.volta, longe / T.mao); s.trocas++ }
      break
    case "ida":
      s.rumo = s.de + (1 - s.de) * suave(s.t / s.ida)
      if (s.t >= s.ida) { s.rumo = 1; comecarTranco(s, jeito) }
      break
    case "tranco": {
      const u = suave(s.t / K.tranco)
      if (jeito === "h") {
        // pela grade: volta ao neutro, vai de lado e engata (um terço cada)
        const f0 = s.de2[0], l0 = s.de2[1], f1 = s.para2[0], l1 = s.para2[1] // (por índice: nada novo por quadro)
        s.alavanca = s.t < K.tranco / 3 ? f0 * (1 - suave((3 * s.t) / K.tranco)) : s.t < (2 * K.tranco) / 3 ? 0 : f1 * suave((3 * s.t) / K.tranco - 2)
        s.lado = s.t < K.tranco / 3 ? l0 : s.t < (2 * K.tranco) / 3 ? l0 + (l1 - l0) * suave((3 * s.t) / K.tranco - 1) : l1
      } else s.alavanca = s.sentido * u
      if (s.t >= K.tranco) { s.fase = "espera"; s.t = 0 }
      break
    }
    case "espera": {
      // o sequencial volta ao meio na mola, com a mão ainda nela
      if (jeito === "alavanca") {
        const A = T.alavanca
        s.alavanca = s.sentido * (1 - suave(s.t / A.centro))
        if (s.fila !== 0 && s.t >= A.centro) { comecarTranco(s, jeito); break }
      } else if (s.fila !== 0) { comecarTranco(s, jeito); break }
      const espera = jeito === "alavanca" && s.sentido < 0 ? TROCA.alavanca.esperaReduzindo : K.espera
      if (s.t >= espera) { s.fase = "volta"; s.t = 0; s.de = 1 }
      break
    }
    case "volta":
      s.rumo = s.de * (1 - suave(s.t / s.volta))
      if (jeito === "alavanca") s.alavanca = 0
      // uma troca no caminho: a mão dá meia-volta de onde está
      if (s.fila !== 0 && livre && jeito !== "borboleta") { s.fase = "ida"; s.de = s.rumo; s.t = 0; s.ida = Math.max(K.ida, s.longe / T.mao) * Math.max(0.3, 1 - s.rumo); s.trocas++ }
      else if (s.t >= s.volta) { s.fase = "aro"; s.rumo = 0 }
      break
  }
  return s
}

// ————————————————————————————————————————————————————————————————————————————————————————
// As mãos no aro (estudo 20, frente C: "as mãos não cruzam no grampo"). Antes cada mão seguia o
// aro até ~200° e só então trocava de pegada, e pegava de novo bem onde a outra estava: no
// grampo os braços se cruzavam. Agora é a pegada de quem vira muito ("mão sobre mão"):
// - a mão que sobe por cima do aro solta ao passar do meio-dia e volta a pegar embaixo, no lado
//   dela (para empurrar de novo); a que desce solta passando do seis e pega de novo em cima;
// - uma mão por vez: com a outra no ar (ou no câmbio), a que está no aro segura até o limite e
//   dali o aro escorrega por ela (como quem deixa o volante deslizar), sem cruzar o eixo;
// - a mão no ar mira um ponto parado no espaço (não o aro que gira): pega o aro que estiver lá.
// Ângulos em rad das 12 h, medidos "do lado da mão" (a esquerda conta para a esquerda, a direita
// para a direita): 0 é o meio-dia, π/2 a pegada de 9 e 15, π o seis.

const RAD = Math.PI / 180

/** Os números da pegada (rad do lado da mão, e s). */
export const PEGADA = {
  /** Passando disto a mão solta: por cima (o meio-dia) e por baixo (um pouco depois do seis). */
  cima: 10 * RAD, baixo: 190 * RAD,
  /** Até onde a mão vai no aro esperando a outra pegar: daí o aro escorrega (o eixo nunca é cruzado além disto). */
  limite: [-20 * RAD, 208 * RAD] as const,
  /**
   * Onde ela pega de novo: a que passou por cima pega embaixo, a que passou por baixo pega em cima
   * (longe o bastante da outra parada no limite: ~35–40° de aro, uns 9 cm, a largura de uma mão).
   */
  pegaEmbaixo: 112 * RAD, pegaEmCima: 55 * RAD,
  /** s para soltar e pegar (mais `porRad` por rad de caminho; ~0,25–0,4 s, a mão rápida de quem dirige). */
  repega: 0.2, porRad: 0.06,
  /** De volta à pegada de sempre: com o volante perto do meio (rad), girando devagar (rad/s) e a pegada no volante longe dela (rad). */
  volta: { meio: 0.35, devagar: 1.5, longe: 0.3 },
}

/** Uma mão no aro: pegando, no ar (trocando de pegada) ou fora (no câmbio). */
export interface MaoNoAro {
  modo: "aro" | "solta" | "fora"
  /** A pegada no volante (rad das 12 h no volante, + para a esquerda). */
  pega: number
  /** No ar: s andados e a duração; de onde saiu e onde pega (rad das 12 h no espaço, + para a esquerda). */
  t: number; dur: number; de: number; para: number
}

/** `h`: 0 a esquerda, 1 a direita; `casa`: a pegada de sempre (rad do lado da mão). */
export function novaMaoNoAro(h: 0 | 1, casa: number): MaoNoAro {
  return { modo: "aro", pega: (h === 0 ? 1 : -1) * casa, t: 0, dur: 0, de: 0, para: 0 }
}

/** Onde a mão está agora no aro (rad das 12 h no espaço, + para a esquerda), com o volante em `th`. */
export function psiDaMao(m: MaoNoAro, th: number): number {
  return m.modo === "solta" ? m.de + (m.para - m.de) * suave(m.t / m.dur) : m.pega + th
}

/** Quanto a mão no ar está longe do aro (0 pegando, 1 no meio do caminho). */
export const saiDaMao = (m: MaoNoAro) => (m.modo === "solta" ? Math.sin(Math.PI * Math.min(1, m.t / m.dur)) : 0)

/**
 * Um quadro das duas mãos no aro. `casa`: a pegada de sempre (rad do lado da mão); `th`: o
 * volante (rad, + para a esquerda); `w`: a rapidez dele (rad/s). Devolve quantas soltaram agora.
 */
export function passoDasMaos(maos: readonly [MaoNoAro, MaoNoAro], casa: number, th: number, w: number, dt: number): number {
  const P = PEGADA, L = P.limite
  let soltou = 0
  for (let h = 0; h < 2; h++) {
    const m = maos[h], outra = maos[1 - h], s = h === 0 ? 1 : -1
    if (m.modo === "solta") {
      m.t += dt
      if (m.t >= m.dur) { m.modo = "aro"; m.pega = m.para - th }
      continue
    }
    // no limite o aro escorrega pela mão (no câmbio também: ela volta para onde dá)
    let a = s * (m.pega + th)
    if (a > L[1]) { a = L[1]; m.pega = s * a - th } else if (a < L[0]) { a = L[0]; m.pega = s * a - th }
    if (m.modo !== "aro" || outra.modo !== "aro") continue
    let alvo = NaN
    if (a > P.baixo) alvo = P.pegaEmCima
    else if (a < P.cima) alvo = P.pegaEmbaixo
    else if (Math.abs(th) < P.volta.meio && Math.abs(w) < P.volta.devagar && Math.abs(s * m.pega - casa) > P.volta.longe) alvo = casa
    if (!Number.isNaN(alvo)) {
      m.modo = "solta"; m.t = 0; m.de = s * a; m.para = s * alvo; m.dur = P.repega + P.porRad * Math.abs(alvo - a)
      soltou++
    }
  }
  return soltou
}

/** A mão chegou na manopla: começa o tranco da próxima troca da fila. */
function comecarTranco(s: MaoNaTroca, jeito: Jeito) {
  s.fase = "tranco"; s.t = 0
  if (jeito === "h") {
    // no H a mão vai direto à marcha de agora (pula as do meio)
    s.de2[0] = s.alavanca; s.de2[1] = s.lado
    posicaoNoH(s.marcha, s.para2)
    s.sentido = Math.sign(s.fila); s.fila = 0
  } else {
    s.sentido = Math.sign(s.fila); s.fila -= s.sentido
  }
}
