// AutoDash V4 — pneus: compostos e desgaste (dono, 08/12: "em partidas com tipo 11 voltas nós
// termos física de gasto de pneus, possível chuva ou alguma condição climática que possa exigir
// do jogador pneu diferente").
//
// Cada composto tem uma aderência no seco, na chuva e na neve e um ritmo de desgaste. O pneu
// gasta com o quanto ele trabalha (o uso do círculo de atrito) e com a distância; escorregando
// gasta muito mais. Gasto, ele perde aderência devagar até ~75% e depois cai de vez (o
// "penhasco"). O médio novo no seco é o carro calibrado de sempre (fator 1).
//
// Cada roda gasta o seu (dono, 09/12: "ver qual pneu está sofrendo"): o eixo que trabalha mais
// (a frente freando e virando, a traseira tracionando) e a roda de fora da curva, que leva o peso.
// A aderência de cada eixo segue a média das suas duas rodas: com a frente gasta o carro sai de
// frente; com a traseira, de traseira.
//
// Só a corrida com voltas usa pneus (jogo.ts): o contra o relógio, o drift e os outros modos
// seguem sem eles, para os recordes continuarem comparáveis.

import type { Superficie } from "./carro"
import type { Tempo } from "./clima"

export type Composto = "macio" | "medio" | "duro" | "chuva" | "neve"

export interface DadosComposto {
  nome: string
  /** Letra curta no HUD (S de "soft" no macio: o médio fica com o M, como nas transmissões). */
  letra: string
  cor: string
  /** Aderência no seco, na chuva e na neve (multiplica a da superfície). */
  seco: number; chuva: number; neve: number
  /** Desgaste no seco e no molhado (1 = o médio no seco). */
  gastaSeco: number; gastaMolhado: number
  dica: string
}

export const COMPOSTOS: Record<Composto, DadosComposto> = {
  macio: { nome: "Macio", letra: "S", cor: "#ef4444", seco: 1.035, chuva: 0.9, neve: 0.84, gastaSeco: 1.7, gastaMolhado: 1.2, dica: "Mais aderência, gasta rápido: corrida curta ou com parada." },
  medio: { nome: "Médio", letra: "M", cor: "#facc15", seco: 1, chuva: 0.9, neve: 0.84, gastaSeco: 1, gastaMolhado: 0.8, dica: "O equilíbrio: aguenta umas 10 voltas." },
  duro: { nome: "Duro", letra: "D", cor: "#f1f5f9", seco: 0.97, chuva: 0.88, neve: 0.82, gastaSeco: 0.55, gastaMolhado: 0.45, dica: "Menos aderência, quase não gasta: corrida longa sem parar." },
  chuva: { nome: "Chuva", letra: "C", cor: "#3b82f6", seco: 0.93, chuva: 1.09, neve: 0.95, gastaSeco: 2.8, gastaMolhado: 0.7, dica: "Sulcos que tiram a água. No seco esquenta e se desmancha." },
  neve: { nome: "Cravos", letra: "N", cor: "#a5f3fc", seco: 0.88, chuva: 1, neve: 1.26, gastaSeco: 3.2, gastaMolhado: 0.6, dica: "Cravos que mordem a neve. No asfalto seco escorrega e gasta." },
}
export const LISTA_COMPOSTOS: readonly Composto[] = ["macio", "medio", "duro", "chuva", "neve"]

export const PNEU_GASTO = {
  /**
   * Desgaste por metro do médio no seco, numa volta de `volta` m em ritmo de corrida: ~0,12 por
   * volta, o penhasco lá pela 6ª (dono, 09/12: "não gastam tanto para chegar na 5ª e já
   * trocar"; antes era ~0,04). A conta é por volta: numa pista curta o metro gasta mais, para
   * as corridas de 3, 5 e 8 voltas pedirem a mesma estratégia em qualquer pista.
   */
  porMetro: 0.12 / 3500 / 0.66, volta: 3500,
  /** Peso do trabalho: (base + uso² · trabalho); o uso de uma volta normal dá ~1. */
  base: 0.5, trabalho: 0.9,
  /** Escorregando (eixo saturado) gasta esta vez mais. */
  escorrega: 2.5,
  /**
   * A roda de fora da curva gasta até `lado` a mais (e a de dentro o mesmo a menos), no peso
   * que passa para ela: cheio com `curvaG` g de curva.
   */
  lado: 0.45, curvaG: 1.4,
  /** Perda de aderência: linear até o penhasco, e depois mais forte. */
  perde: 0.1, penhasco: 0.75, cai: 0.3,
}

/** Desgaste de cada roda, na ordem do dano (dano.ts `Rodas`): dianteira esq., dir., traseira esq., dir. */
export type RodasPneu = [number, number, number, number]

/** `desgaste` é a média das quatro rodas (o painel, o engenheiro e o box olham para ele). */
export interface Pneu {
  composto: Composto; desgaste: number; rodas: RodasPneu
  /** m da volta da pista (o gasto é por volta: `PNEU_GASTO.porMetro`). */
  volta: number
  /** A temperatura de cada roda (TEMPERATURA: 1 é o meio da janela boa). Sem ela, sempre na janela. */
  calor?: RodasPneu
}

/**
 * A temperatura do pneu (dono, 24/12, pacote do carro): frio, o pneu tem menos aderência; na
 * janela boa (`janela`), a de sempre (a física calibrada não muda); quente demais (escorregando
 * muito, o drift longo), perde de novo. Cada roda vai até a temperatura do trabalho dela
 * (`base` + `porTrabalho` × o trabalho do desgaste) em ~`metros` m: numa volta de corrida o pneu
 * fica na janela; a reta longa esfria um pouco. Larga morno (`grade`: a volta de apresentação)
 * e sai do box frio (`box`). A largada fica na janela: o pneu novo é o de sempre.
 */
export const TEMPERATURA = {
  janela: [0.75, 1.2] as const,
  /** Aderência que o pneu perde frio de tudo (0) e por unidade acima da janela. */
  frio: 0.12, quente: 0.3,
  base: 0.42, porTrabalho: 0.66, metros: 300,
  grade: 0.8, box: 0.3,
  /**
   * Os pneus de GT e de protótipo trabalham numa janela mais quente (dono, 24/12: o ZÊNITE andava
   * a 103–107 °C, colado no limite): acima de `desde` m² de ClA, cada m² a mais esquenta o
   * trabalho `k` a menos. O carro de rua (ClA até ~2) fica como estava.
   */
  aero: { desde: 2, k: 0.05 },
}

/** Quanto o trabalho esquenta o pneu deste carro (1 no de rua; menos no de muita asa). */
export const aquecimentoDoCarro = (cla: number) => 1 / (1 + TEMPERATURA.aero.k * Math.max(0, cla - TEMPERATURA.aero.desde))

/** Quanto da aderência a temperatura deixa (1 na janela). */
export function fatorDaTemperatura(t: number): number {
  const a = TEMPERATURA.janela[0], b = TEMPERATURA.janela[1] // sem desestruturar: roda a 240 Hz por carro
  if (t < a) return 1 - TEMPERATURA.frio * (a - Math.max(0, t)) / a
  if (t > b) return Math.max(0.75, 1 - TEMPERATURA.quente * (t - b))
  return 1
}

/** A temperatura média do carro (ou de um eixo: true é o dianteiro), ou null sem a conta. */
export function calorDe(p: Pneu, frente?: boolean): number | null {
  const c = p.calor
  if (!c) return null
  return frente === undefined ? (c[0] + c[1] + c[2] + c[3]) / 4 : frente ? (c[0] + c[1]) / 2 : (c[2] + c[3]) / 2
}

export const novoPneu = (composto: Composto, volta = PNEU_GASTO.volta, calor: number = TEMPERATURA.grade): Pneu => ({ composto, desgaste: 0, rodas: [0, 0, 0, 0], volta, calor: [calor, calor, calor, calor] })

/** O jogo novo que a equipe põe no box: frio, ele esquenta nas primeiras curvas. */
export const pneuDoBox = (composto: Composto, volta = PNEU_GASTO.volta): Pneu => novoPneu(composto, volta, TEMPERATURA.box)

/** Um jogo já gasto por igual (o evento da 4ª volta, os testes): na janela. */
export const pneuGasto = (composto: Composto, d: number, volta = PNEU_GASTO.volta): Pneu => ({ composto, desgaste: d, rodas: [d, d, d, d], volta, calor: [0.9, 0.9, 0.9, 0.9] })

/** Média do desgaste de um eixo (true: o dianteiro). */
export const desgasteDoEixo = (p: Pneu, frente: boolean) => (frente ? p.rodas[0] + p.rodas[1] : p.rodas[2] + p.rodas[3]) / 2

/** Quanto da aderência o desgaste deixa (1 novo, ~0,83 acabado). */
export function fatorDoDesgaste(d: number): number {
  const g = PNEU_GASTO
  return 1 - g.perde * d - g.cai * Math.max(0, d - g.penhasco)
}

/** O multiplicador da aderência do pneu nesta superfície (do carro todo, ou de um eixo: true é o dianteiro). */
export function aderenciaDoPneu(p: Pneu, sup: Superficie, frente?: boolean): number {
  const c = COMPOSTOS[p.composto], m = sup.molhado ?? 1
  const base = sup.agua === "neve" ? c.neve : sup.agua === "chuva" ? c.seco + (c.chuva - c.seco) * m : c.seco
  const t = calorDe(p, frente)
  return base * fatorDoDesgaste(frente === undefined ? p.desgaste : desgasteDoEixo(p, frente)) * (t === null ? 1 : fatorDaTemperatura(t))
}

const trabalhoDe = (uso: number) => {
  const g = PNEU_GASTO, u = Math.min(uso, 1.2)
  return g.base + g.trabalho * u * u * (uso > 1 ? g.escorrega : 1)
}

/**
 * Um passo de desgaste. `andou` em m, `usoF`/`usoR` o uso de cada eixo (carro.ts, > 1
 * saturado), `ay` a aceleração de lado (m/s², > 0 virando para a esquerda: as rodas da direita
 * levam o peso). Na grama e na brita o pneu quase não trabalha: gasta só pela distância.
 */
export function gastar(p: Pneu, sup: Superficie, andou: number, usoF: number, usoR = usoF, ay = 0, aquece = 1) {
  const c = COMPOSTOS[p.composto], g = PNEU_GASTO
  const base = g.porMetro * andou * (g.volta / Math.max(500, p.volta)) * (sup.agua ? c.gastaSeco + (c.gastaMolhado - c.gastaSeco) * (sup.molhado ?? 1) : c.gastaSeco)
  const k = Math.max(-1, Math.min(1, ay / (9.81 * g.curvaG))) * g.lado
  const tF = trabalhoDe(usoF), tR = trabalhoDe(usoR), r = p.rodas
  r[0] = Math.min(1, r[0] + base * tF * (1 - k)); r[1] = Math.min(1, r[1] + base * tF * (1 + k))
  r[2] = Math.min(1, r[2] + base * tR * (1 - k)); r[3] = Math.min(1, r[3] + base * tR * (1 + k))
  p.desgaste = (r[0] + r[1] + r[2] + r[3]) / 4
  // a temperatura de cada roda vai até a do trabalho dela (TEMPERATURA)
  const q = p.calor
  if (q) {
    const T = TEMPERATURA, u = Math.min(1, andou / T.metros), w = T.porTrabalho * aquece
    q[0] += (T.base + w * tF * (1 - k) - q[0]) * u; q[1] += (T.base + w * tF * (1 + k) - q[1]) * u
    q[2] += (T.base + w * tR * (1 - k) - q[2]) * u; q[3] += (T.base + w * tR * (1 + k) - q[3]) * u
  }
}

/** O composto que o engenheiro põe para o tempo da pista. */
export function compostoDoTempo(t: Tempo, voltas = 5): Composto {
  if (t === "chuva") return "chuva"
  if (t === "instavel") return voltas <= 4 ? "macio" : "medio"
  if (t === "neve") return "neve"
  return voltas <= 4 ? "macio" : voltas >= 12 ? "duro" : "medio"
}

/** O próximo da lista (a troca no box, tecla Z). */
export const proximoComposto = (c: Composto) => LISTA_COMPOSTOS[(LISTA_COMPOSTOS.indexOf(c) + 1) % LISTA_COMPOSTOS.length]
