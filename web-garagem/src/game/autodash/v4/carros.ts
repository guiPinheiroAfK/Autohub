// AutoDash V4 — os carros que o jogador escolhe (estudo 07, docs/specs/autodash/estudos-v5/07-veiculos.md).
//
// Cada carro é física (`CarroDef`, com motor e câmbio) e som (`MotorV4`) juntos: trocar de
// carro troca os dois. Todos de tração traseira, só com números diferentes; nenhuma física
// nova. Cada `CarroDef.id` é próprio, então recordes, fantasma e telemetria ficam separados
// (como no laboratório de acertos, acertos.ts).
//
// Até 07/12 o CARCARÁ era o acerto padrão do laboratório (Motor atrás + aderência); virou
// muscle car com física e `id` próprios (o acerto segue em acertos.ts). Cada carro tem medalhas
// próprias em cada pista, geradas pelo piloto (medalhas.ts e ritmo.ts, pelo `id` daqui).
// Nomes inventados, sem marca nem modelo copiado. Formas 3D próprias ficam para depois:
// por ora o desenho só segue `largura`, `comprimento`, `a` e `b`.
import { ACERTO_PADRAO, type Acerto } from "./acertos"
import { type CarroDef } from "./carro"
import { MOTOR_TESTE, type MotorDef, TURBO_RUA } from "./motor"
import type { MotorV4 } from "./som" // só o tipo: o lobby lê carros.ts sem baixar o som

/**
 * Categorias de corrida (pedido do dono, 06/12): na mesma classe todo carro fecha a volta
 * no mesmo tempo, em média, e só o jeito muda (máxima, saída de curva, curva rápida). A
 * referência de cada classe é um carro; os outros são acertados contra ele pelo piloto
 * automático nas cinco pistas (balanco.test.ts).
 */
export type Classe = "rua" | "gt" | "prototipo"
export const CLASSES: Record<Classe, { nome: string; referencia: string }> = {
  rua: { nome: "Rua", referencia: "raijin" },
  gt: { nome: "GT", referencia: "carcara" },
  prototipo: { nome: "Protótipo", referencia: "zenite" },
}

export interface CarroV4 {
  id: string
  nome: string
  classe: Classe
  resumo: string
  /** Som do motor (perfil do som antigo, som.ts). */
  motor: MotorV4
  /** Só corre num modo (a picape, na Arrancada): fora das pistas, dos rivais e das medalhas. */
  so?: "arrancada"
  /** A física de fábrica (o acerto "Asa média"). */
  def: CarroDef
  /** Asa média (de fábrica), baixa e alta, todas empatadas na classe (balanco.test.ts). */
  acertos: Acerto[]
}

/**
 * Faixa de giro de cada gravação (sound/profiles.ts, `GRAVACAO_DO_PERFIL`). O corte do
 * carro fica dentro dela; acima, a síntese assume e o som perde o timbre gravado.
 */
export const FAIXA_GRAVADA: Partial<Record<MotorV4, readonly [number, number]>> = {
  boxer6: [890, 7920], "v8-plano": [990, 8860], v12: [940, 11690], "v8-cruzado": [720, 6250], "v8-cruzado-ford": [710, 5450],
  "i6-corrida": [1000, 7900], i6: [1000, 5900], v6: [715, 7430], i4: [1000, 8400], "i4-turbo": [1000, 8400],
  "i4-pequeno": [750, 7300], "i6-aspirado": [1050, 6900], v10: [900, 8890], "v6-biturbo": [1000, 6550],
}

/**
 * A última marcha da Rua mais longa que a máxima, que fica no limitador de velocidade (motor.ts
 * `longa`; dono, 24/12: "carros como o kitsune batem o limitador rápido, mas o giro não está no
 * alto na vida real"). A máxima da Rua era o corte da 6ª, com folga de arrasto (passaria de 290
 * km/h): 16% a mais põe o motor a ~86% do corte na máxima, quase sem mudar a aceleração. GT e
 * protótipo já chegam à máxima pelo arrasto, no fim do giro: ficam como estavam (com 5% a mais o
 * freio-motor da 6ª caía e o CARCARÁ a 100% rodava no fim da reta do Planalto).
 */
export const SEXTA_LONGA = { rua: 1.16 }
const motor = (o: Partial<MotorDef>): MotorDef => ({ ...MOTOR_TESTE, ...o })

/**
 * Os três acertos de asa de cada carro (06/12). A asa baixa tira 20% da pressão
 * aerodinâmica (com marchas 7% mais longas) e a alta põe 30% (com marchas 5% mais curtas); o arrasto de cada uma foi achado pelo piloto
 * automático até a média das cinco pistas empatar com a asa média (±0,5%). Com o arrasto
 * só proporcional à asa, a alta ganhava em todas as pistas, até no Planalto: as pistas têm
 * curva demais. A baixa anda mais na reta e no Planalto; a alta, no Porto e no Litoral.
 * Cada um tem `id` de física próprio: recordes e fantasma separados.
 */
function acertosDe(def: CarroDef, cdaBaixa: number, cdaAlta: number): Acerto[] {
  const r2 = (x: number) => Math.round(x * 100) / 100
  return [
    { id: "media", nome: "Asa média", resumo: "o acerto de fábrica", def },
    {
      id: "baixa", nome: "Asa baixa", resumo: "menos asa e menos arrasto: mais máxima, menos curva rápida",
      // marchas 7% mais longas: sem isso o corte de giro segurava a máxima igual à da média
      def: { ...def, id: `${def.id}-asa-baixa`, cla: r2(def.cla * 0.8), cda: cdaBaixa, motor: { ...def.motor, marchas: def.motor.marchas.map((m) => Math.round(m * 1.07)) } },
    },
    {
      id: "alta", nome: "Asa alta", resumo: "mais asa e mais arrasto: gruda na curva rápida, perde na reta",
      // marchas 5% mais curtas: sem isso, no carro de rua, a máxima batia no corte igual à da média
      def: { ...def, id: `${def.id}-asa-alta`, cla: r2(def.cla * 1.3), cda: cdaAlta, motor: { ...def.motor, marchas: def.motor.marchas.map((m) => Math.round(m * 0.95)) } },
    },
  ]
}

/**
 * Classe GT como muscle cars (dono, 07/12: "Carcará e Tormenta podia ser tipo muscle car,
 * Camaro e Mustang"): V8 na frente, tração traseira, pesados e de giro baixo, com mais
 * torque e menos pneu e asa que os GT de antes. O ritmo médio da classe ficou o mesmo do
 * CARCARÁ antigo (+0,2% nas cinco pistas, piloto a 100%), e o Rua e o ZÊNITE não mudam.
 * Achados pelo piloto automático (balanco.test).
 */
/**
 * CARCARÁ (estilo Mustang): V8 de 840 N·m que corta a 5400 (a gravação do V8 cruzado vai até
 * 5450), 1620 kg, metade do peso atrás, pneu 1,78 e pouca asa. Até 07/12 (tarde) era 47% atrás
 * e pneu 1,74 com o torque cheio embaixo; o dono: "anda bem de reta mas não faz curva nenhuma".
 * Ganhou pneu e perdeu torque até 3000 rpm para a volta média não mudar (a máxima é a mesma). O da reta: a maior máxima da GT (310 na
 * 6ª), 1% mais rápido no Planalto e 1% mais lento no Porto que a TORMENTA; a traseira mexe
 * no gás. Centro de gravidade baixo (0,40 m): com 0,46 ele rodava freando em curva.
 * Até 07/12 era o acerto do laboratório (Motor atrás + aderência, `proto-gt-traseira-
 * aderente`, que continua em acertos.ts); a física nova tem `id` próprio, então os recordes
 * do CARCARÁ recomeçam.
 */
const CARCARA: CarroDef = {
  ...ACERTO_PADRAO.def, id: "carcara-v8", nome: "CARCARÁ",
  massa: 1620, inercia: 2450, a: 1.34, b: 1.36, altura: 0.4,
  mu: 1.78, equilibrio: 1.1, cda: 0.88, cla: 2.2, aeroFrente: 0.44,
  freio: 2.1, freioFrente: 0.66, esterco: 0.55, circuloNaAssistida: true,
  largura: 1.95, comprimento: 4.75,
  motor: motor({
    curva: [[900, 388], [2000, 571], [3000, 729], [4200, 840], [4800, 828], [5400, 720]],
    rpmLenta: 900, rpmCorte: 5400, rpmSobe: 5250, rpmReduz: 4300, marchas: [84, 124, 166, 210, 256, 310], troca: 0.14, freioMotor: 120,
  }),
}

/**
 * TORMENTA (estilo Camaro): V8 de 618 N·m que corta a 6200 (a gravação do LS vai até 6250),
 * 1600 kg, o pneu mais grudento da classe (1,82) e mais asa (3,4; era 3,0 até o CARCARÁ ganhar
 * pneu em 07/12). O da curva: 0,5% mais rápido no Porto e 1,2% mais lento no Planalto que o CARCARÁ. Freio um pouco mais na frente (0,70) e
 * traseira mais presa (1,18) para não rodar freando em curva.
 * Até 07/12 era um supercarro de motor central (`tormenta-2`, V8 plano de 549 cv).
 */
const TORMENTA: CarroDef = {
  id: "tormenta-v8", nome: "TORMENTA",
  massa: 1600, inercia: 2350, a: 1.38, b: 1.47, altura: 0.44,
  mu: 1.82, equilibrio: 1.18, cda: 0.9, cla: 3.4, aeroFrente: 0.46,
  freio: 2.3, freioFrente: 0.7, esterco: 0.55, circuloNaAssistida: true,
  largura: 1.95, comprimento: 4.75,
  motor: motor({
    curva: [[900, 314], [2500, 513], [3800, 608], [5000, 618], [5800, 580], [6200, 532]],
    rpmLenta: 900, rpmCorte: 6200, rpmSobe: 6000, rpmReduz: 4900, marchas: [82, 120, 160, 202, 246, 290], troca: 0.12, freioMotor: 110,
  }),
}

/** N·m de pico do SUÇUARANA (achado pelo piloto até empatar com o CARCARÁ, balanco.test). */
const PICO_SUCUARANA = 448
/**
 * SUÇUARANA (11/12, plano de 06/12): GT de motor central, V8 plano de giro alto (a gravação do
 * F136, até 8860). 58% do peso atrás: sai da curva tracionando e a traseira é a que mais pede
 * cuidado na freada da GT. O mais leve da GT; menos torque que os muscle cars, mais giro.
 */
export const SUCUARANA: CarroDef = {
  id: "sucuarana-1", nome: "SUÇUARANA",
  massa: 1450, inercia: 2100, a: 1.52, b: 1.1, altura: 0.38,
  mu: 1.8, equilibrio: 1.14, cda: 0.88, cla: 2.8, aeroFrente: 0.42,
  freio: 2.2, freioFrente: 0.64, esterco: 0.55, circuloNaAssistida: true,
  largura: 1.95, comprimento: 4.55,
  motor: motor({
    curva: [[1000, PICO_SUCUARANA * 0.55], [3000, PICO_SUCUARANA * 0.78], [4500, PICO_SUCUARANA * 0.92], [6000, PICO_SUCUARANA], [7800, PICO_SUCUARANA * 0.93], [8600, PICO_SUCUARANA * 0.82]].map(([r, t]) => [r, Math.round(t)] as const),
    rpmLenta: 1000, rpmCorte: 8600, rpmSobe: 8350, rpmReduz: 6800, marchas: [80, 118, 158, 200, 244, 292], troca: 0.1, freioMotor: 100,
  }),
}

/** N·m de pico do BRASA e do CANGACEIRO (achados pelo piloto até empatar com o CARCARÁ). */
const PICO_BRASA = 490
const PICO_CANGACEIRO = 505
/** A curva de torque de um aspirado de giro alto: cheia no meio, o pico em `pico`, cai até o corte. */
const aspirado = (pico: number, rpmPico: number, corte: number) => ([
  [1000, 0.52], [rpmPico * 0.45, 0.76], [rpmPico * 0.72, 0.9], [rpmPico, 1], [(rpmPico + corte) / 2, 0.95], [corte, 0.84],
] as const).map(([r, t]) => [Math.round(r), Math.round(t * pico)] as const)

/**
 * BRASA (11/12, plano de 06/12): GT de motor dianteiro, o V12 atrás do eixo da frente (a gravação
 * do V12, até 11690; o V10 ficou com o ZÊNITE em 12/12). Peso meio a meio, comprido e estável: o mais fácil da GT de levar no limite,
 * e o que mais anda na reta comprida.
 */
export const BRASA: CarroDef = {
  id: "brasa-1", nome: "BRASA",
  massa: 1560, inercia: 2450, a: 1.36, b: 1.34, altura: 0.42,
  mu: 1.77, equilibrio: 1.14, cda: 0.84, cla: 2.5, aeroFrente: 0.46,
  freio: 2.2, freioFrente: 0.68, esterco: 0.55, circuloNaAssistida: true,
  largura: 1.95, comprimento: 4.7,
  motor: motor({
    curva: aspirado(PICO_BRASA, 6800, 8700),
    rpmLenta: 1000, rpmCorte: 8700, rpmSobe: 8450, rpmReduz: 6900, marchas: [84, 124, 166, 210, 256, 304], troca: 0.1, freioMotor: 110,
  }),
}

/**
 * CANGACEIRO (11/12, plano de 06/12): GT de motor traseiro, boxer seis aspirado (a gravação do
 * boxer 6 de pista, até 7920). 58% do peso atrás: tração de sobra na saída e freada curta, mas a
 * frente leve abre na curva rápida e a traseira, se solta, vem de uma vez. Com 63% atrás e pneu
 * de 1,82 ele não saía de lado: o piloto do Parque ficava 2 s de lado por volta (os outros, 6 a
 * 29) e o zerinho do tutorial saía do asfalto; com 58% e 1,74 faz os dois.
 */
export const CANGACEIRO: CarroDef = {
  id: "cangaceiro-1", nome: "CANGACEIRO",
  massa: 1420, inercia: 2050, a: 1.48, b: 1.06, altura: 0.4,
  mu: 1.74, equilibrio: 1.2, cda: 0.86, cla: 2.6, aeroFrente: 0.4,
  freio: 2.3, freioFrente: 0.6, esterco: 0.55, circuloNaAssistida: true,
  largura: 1.9, comprimento: 4.5,
  motor: motor({
    curva: aspirado(PICO_CANGACEIRO, 6300, 7800),
    rpmLenta: 1000, rpmCorte: 7800, rpmSobe: 7600, rpmReduz: 6200, marchas: [78, 116, 156, 198, 242, 288], troca: 0.1, freioMotor: 110,
  }),
}

/**
 * ZÊNITE: protótipo aberto de pista, V10 de giro alto, 920 kg e muita asa. O mais rápido
 * na curva rápida e na freada; o mais exigente. Se ficar rápido demais para o teclado ou a
 * câmera, baixar a asa (`cla` 3,8 + `mu` 1,7 deu 39,2 s na Serra curta no estudo).
 * Acerto da B2: asa na frente 0,44 → 0,46, igual ao peso na frente. Com 0,44 e 4,0 m² de
 * asa a frente saturava na curva rápida da crista (s ≈ 3430 m) e saía a 92%.
 * Nasceu V12 de 11500; virou V10 a pedido do dono (12/12). O giro baixou para caber na gravação
 * do V10 e o torque subiu na mesma proporção (11500 ÷ 8850): a força na roda em cada velocidade
 * é a mesma, então o ritmo, as medalhas e os recordes continuam valendo.
 */
const ZENITE: CarroDef = {
  id: "zenite-1", nome: "ZÊNITE",
  massa: 920, inercia: 1150, a: 1.55, b: 1.30, altura: 0.30,
  mu: 1.75, equilibrio: 1.18, cda: 1.05, cla: 4.0, aeroFrente: 0.46,
  freio: 2.8, freioFrente: 0.64, esterco: 0.50, circuloNaAssistida: true,
  largura: 2.0, comprimento: 4.6,
  motor: motor({
    curva: [[770, 195], [3078, 364], [5387, 494], [7311, 546], [8465, 507], [8850, 455]],
    rpmLenta: 1154, rpmCorte: 8850, rpmSobe: 8619, rpmReduz: 7388,
    marchas: [100, 140, 180, 218, 258, 300], troca: 0.07, freioMotor: 104,
  }),
}

/** N·m de pico do ESTRELA (achado pelo piloto até empatar com o ZÊNITE). */
const PICO_ESTRELA = 865
/**
 * ESTRELA (11/12, plano de 06/12): protótipo de cabine fechada, V6 biturbo (a gravação do V6
 * 60°, até 6550). Torque cheio desde baixo e o giro curto: anda mais na saída da curva lenta
 * que o ZÊNITE e menos na curva rápida (menos asa); mais pesado, mais manso de levar.
 */
export const ESTRELA: CarroDef = {
  id: "estrela-1", nome: "ESTRELA",
  massa: 990, inercia: 1300, a: 1.58, b: 1.32, altura: 0.31,
  mu: 1.74, equilibrio: 1.18, cda: 1.0, cla: 3.6, aeroFrente: 0.46,
  freio: 2.7, freioFrente: 0.64, esterco: 0.5, circuloNaAssistida: true,
  largura: 2.0, comprimento: 4.75,
  motor: motor({
    curva: [[1000, PICO_ESTRELA * 0.45], [2500, PICO_ESTRELA * 0.85], [3200, PICO_ESTRELA], [5200, PICO_ESTRELA], [6000, PICO_ESTRELA * 0.9], [6500, PICO_ESTRELA * 0.78]].map(([r, t]) => [r, Math.round(t)] as const),
    rpmLenta: 1000, rpmCorte: 6500, rpmSobe: 6300, rpmReduz: 5100, marchas: [100, 140, 180, 218, 258, 300], troca: 0.07, freioMotor: 70,
    // turbina de corrida: enche mais rápido e o motor vazio entrega mais
    turbo: { atraso: 0.3, minimo: 0.8, entra: 2000 },
  }),
}

/*
 * Classe Rua (06/12): esportivos japoneses de rua dos anos 90 e 2000, pedido do dono.
 * Pneu de rua (aderência 1,42–1,55), pouca asa, 1380–1520 kg, ~13% mais lentos que os GT na
 * Serra. Cada um tem caráter próprio; a potência de cada um foi achada pelo piloto
 * automático até a média das cinco pistas empatar com o RAIJIN (balanco.test).
 */
/** N·m de pico do FAÍSCA (achado pelo piloto até empatar com o RAIJIN, balanco.test). Era 350 até
 * a força extra da Rua (14/12): tração na frente, ele ganhou menos com ela e foi a 448 para empatar. */
const PICO_FAISCA = 448
/** N·m de pico do TROPEIRO (achado pelo piloto até empatar com o RAIJIN, balanco.test). */
const PICO_TROPEIRO = 485
const RUA = { altura: 0.48, freioFrente: 0.66, esterco: 0.6, circuloNaAssistida: true, largura: 1.8, comprimento: 4.4, aeroFrente: 0.45 }
/** Seis em linha turbo: torque cheio de 3500 a 5500 giros, corte a 7400 (o KITSUNE usa a curva sem o turbo). */
const i6 = (pico: number, marchas: number[], turbo: MotorDef["turbo"] | null = TURBO_RUA) => motor({
  curva: [[1000, pico * 0.45], [2500, pico * 0.85], [3500, pico], [5500, pico], [6800, pico * 0.85], [7400, pico * 0.7]].map(([r, t]) => [r, Math.round(t)] as const),
  rpmCorte: 7400, rpmSobe: 7150, rpmReduz: 6000, marchas, turbo: turbo ?? undefined, longa: SEXTA_LONGA.rua,
})
/** Quatro cilindros turbo: o torque cai mais cedo, corte a 7500. */
const i4 = (pico: number, marchas: number[]) => motor({
  curva: [[1000, pico * 0.4], [2800, pico * 0.85], [3500, pico], [5500, pico * 0.95], [6800, pico * 0.8], [7500, pico * 0.65]].map(([r, t]) => [r, Math.round(t)] as const),
  rpmCorte: 7500, rpmSobe: 7250, rpmReduz: 6100, marchas, turbo: { ...TURBO_RUA, atraso: 0.4, entra: 2600 }, longa: SEXTA_LONGA.rua,
})

/** RAIJIN (estilo R32): cupê quadrado, seis em linha biturbo, integral 40/60. A referência da Rua. */
const RAIJIN: CarroDef = {
  ...RUA, id: "raijin-1", nome: "RAIJIN", massa: 1480, inercia: 2150, a: 1.25, b: 1.4,
  mu: 1.45, equilibrio: 1.15, cda: 0.75, cla: 1.2, freio: 1.7, tracaoFrente: 0.4,
  motor: i6(440, [62, 98, 138, 178, 218, 256]),
}
/** HAYATE (estilo Eclipse): cupê arredondado, quatro turbo, integral 50/50. Sai forte, máxima curta. */
const HAYATE: CarroDef = {
  ...RUA, id: "hayate-1", nome: "HAYATE", massa: 1380, inercia: 1950, a: 1.2, b: 1.35,
  mu: 1.42, equilibrio: 1.18, cda: 0.72, cla: 1.0, freio: 1.7, tracaoFrente: 0.5,
  motor: i4(470, [58, 92, 128, 164, 200, 236]),
}
/**
 * KITSUNE (estilo 350Z): dois lugares, peso meio a meio, tração traseira. A traseira escapa
 * (equilíbrio 1,12, o menor da Rua; com 1,08 o piloto a 100% rodava no Autódromo).
 */
const KITSUNE: CarroDef = {
  ...RUA, id: "kitsune-1", nome: "KITSUNE", massa: 1450, inercia: 2000, a: 1.32, b: 1.33,
  mu: 1.5, equilibrio: 1.12, cda: 0.74, cla: 1.0, freio: 1.75,
  motor: i6(410, [62, 98, 138, 176, 214, 250], null),
}
/**
 * TAIFU (estilo Supra): cupê longo, seis em linha turbo, tração traseira. A maior máxima; sai
 * de frente. O som é a gravação do 2JZ (até 5900 giros): motor de giro baixo e muito torque.
 */
const TAIFU: CarroDef = {
  ...RUA, id: "taifu-1", nome: "TAIFU", massa: 1520, inercia: 2250, a: 1.28, b: 1.27,
  mu: 1.42, equilibrio: 1.25, cda: 0.62, cla: 0.9, freio: 1.7,
  motor: motor({
    curva: [[1000, 251], [2500, 474], [3500, 561], [5000, 561], [5600, 503], [5900, 445]],
    rpmCorte: 5900, rpmSobe: 5700, rpmReduz: 4700, marchas: [66, 106, 150, 194, 238, 282], longa: SEXTA_LONGA.rua,
    // a turbina grande do seis em linha: a que mais demora a encher
    turbo: { ...TURBO_RUA, atraso: 0.65, entra: 2500 },
  }),
}
/** ONI (estilo Evo): sedã de asa enorme, quatro turbo, integral 45/55. Gruda na curva, morre na reta. */
const ONI: CarroDef = {
  ...RUA, id: "oni-1", nome: "ONI", massa: 1400, inercia: 2000, a: 1.22, b: 1.38,
  mu: 1.55, equilibrio: 1.22, cda: 0.92, cla: 1.9, freio: 1.8, freioFrente: 0.7, tracaoFrente: 0.45,
  motor: i4(385, [56, 88, 122, 156, 192, 228]),
}

/**
 * Quatro aspirado que gosta de giro: o comando variável entra a 5300 e o torque segue até o
 * corte de 7300 (o fim da gravação do 1.6 aspirado, `i4-pequeno`).
 */
const i4Alto = (pico: number, marchas: number[]) => motor({
  curva: [[1000, pico * 0.5], [2700, pico * 0.72], [4800, pico * 0.82], [5300, pico * 0.95], [6700, pico], [7300, pico * 0.9]].map(([r, t]) => [r, Math.round(t)] as const),
  rpmLenta: 850, rpmCorte: 7300, rpmSobe: 7100, rpmReduz: 5700, marchas, longa: SEXTA_LONGA.rua,
})
/**
 * FAÍSCA (plano de 06/12, estudo 07): hatch leve de tração dianteira, quatro aspirado que gira
 * até 7300. 57% do peso na frente (com 60% o zerinho do tutorial não saía: no acerto de drift a
 * tração vai para trás e o carro girava 1,8 volta em 15 s); a traseira leve gira na freada, então
 * `equilibrio` alto segura (no estudo, com 1,15 a deriva freando e virando chegava a 33°). O
 * mais leve da Rua; a potência foi achada pelo piloto até empatar com o RAIJIN (balanco.test).
 */
export const FAISCA: CarroDef = {
  ...RUA, id: "faisca-1", nome: "FAÍSCA", massa: 1090, inercia: 1500, a: 1.08, b: 1.44,
  mu: 1.48, equilibrio: 1.35, cda: 0.66, cla: 0.9, freio: 1.7, freioFrente: 0.72, tracaoFrente: 1,
  largura: 1.75, comprimento: 4.1, diferencial: "aberto",
  motor: i4Alto(PICO_FAISCA, [58, 90, 124, 158, 192, 228]),
}

/**
 * TROPEIRO (11/12, plano de 06/12): sedã de três volumes de tração traseira, seis em linha
 * aspirado de torque largo (o som do M52, até 6900). Pesado e comprido, com o peso quase
 * meio a meio: entra na curva manso e sai de lado no gás. Inércia de 2600 (com 2300 o piloto de
 * drift do Parque batia no muro duas vezes por volta: o carro girava rápido demais para o peso).
 */
export const TROPEIRO: CarroDef = {
  ...RUA, id: "tropeiro-1", nome: "TROPEIRO", massa: 1480, inercia: 2600, a: 1.32, b: 1.41,
  mu: 1.45, equilibrio: 1.16, cda: 0.7, cla: 0.8, freio: 1.7, comprimento: 4.6,
  motor: motor({
    curva: [[1000, PICO_TROPEIRO * 0.62], [2500, PICO_TROPEIRO * 0.88], [3800, PICO_TROPEIRO], [4800, PICO_TROPEIRO], [6000, PICO_TROPEIRO * 0.9], [6900, PICO_TROPEIRO * 0.76]].map(([r, t]) => [r, Math.round(t)] as const),
    rpmLenta: 1000, rpmCorte: 6900, rpmSobe: 6700, rpmReduz: 5400, marchas: [62, 100, 140, 180, 220, 258], longa: SEXTA_LONGA.rua,
  }),
}

/**
 * Força da classe Rua (dono 14/12: "os outros fazem curva parecido com o ZÊNITE, mas a reta
 * deles é chata"): todo o torque dos carros de pista da Rua vezes este fator. Os picos acima
 * são os da calibração de 06/12 e 11/12; como o fator é o mesmo para todos, o empate com o
 * RAIJIN (balanco.test) continua. A picape de arrancada fica de fora (tem o seu acerto), e o
 * acerto de drift volta à força de antes (drift.ts): os pilotos e o tutorial são dela.
 */
export const FORCA_RUA = 1.15
for (const d of [RAIJIN, HAYATE, KITSUNE, TAIFU, ONI, FAISCA, TROPEIRO])
  d.motor = { ...d.motor, reforco: FORCA_RUA, curva: d.motor.curva.map(([r, t]) => [r, Math.round(t * FORCA_RUA)] as const) }

export const CARROS: CarroV4[] = [
  {
    id: "carcara", nome: "CARCARÁ", motor: "v8-cruzado-ford", classe: "gt",
    resumo: "muscle car de V8 na frente, 570 cv: forte na reta, a traseira mexe no gás",
    def: CARCARA, acertos: acertosDe(CARCARA, 0.68, 1.14),
  },
  {
    id: "tormenta", nome: "TORMENTA", motor: "v8-cruzado", classe: "gt",
    resumo: "muscle car de pista, V8 na frente: mais pneu e asa, ganha na curva e perde na reta",
    def: TORMENTA, acertos: acertosDe(TORMENTA, 0.68, 1.07),
  },
  {
    id: "sucuarana", nome: "SUÇUARANA", motor: "v8-plano", classe: "gt",
    resumo: "GT de motor central, V8 plano de giro alto: sai da curva tracionando; a traseira pede cuidado",
    def: SUCUARANA, acertos: acertosDe(SUCUARANA, 0.72, 1.05),
  },
  {
    id: "brasa", nome: "BRASA", motor: "v12", classe: "gt",
    resumo: "GT de motor dianteiro, V12 de giro alto: meio a meio, estável no limite, o melhor na reta",
    def: BRASA, acertos: acertosDe(BRASA, 0.7, 1.0),
  },
  {
    id: "cangaceiro", nome: "CANGACEIRO", motor: "boxer6", classe: "gt",
    resumo: "GT de motor traseiro, boxer seis: tração e freada de sobra; a frente abre e a traseira vem de uma vez",
    def: CANGACEIRO, acertos: acertosDe(CANGACEIRO, 0.7, 1.02),
  },
  {
    id: "zenite", nome: "ZÊNITE", motor: "v10", classe: "prototipo",
    resumo: "protótipo leve, V10 de giro alto e muita asa: curva rápida e freada; o mais exigente",
    def: ZENITE, acertos: acertosDe(ZENITE, 0.80, 1.35),
  },
  {
    id: "estrela", nome: "ESTRELA", motor: "v6-biturbo", classe: "prototipo",
    resumo: "protótipo fechado, V6 biturbo: torque desde baixo, sai forte da curva lenta; mais manso que o ZÊNITE",
    def: ESTRELA, acertos: acertosDe(ESTRELA, 0.7, 1.3),
  },
  {
    id: "raijin", nome: "RAIJIN", motor: "i6-corrida", classe: "rua",
    resumo: "cupê quadrado biturbo, integral: sai da curva colado; pesado na freada",
    def: RAIJIN, acertos: acertosDe(RAIJIN, 0.65, 0.88),
  },
  {
    id: "hayate", nome: "HAYATE", motor: "i4-turbo", classe: "rua",
    resumo: "cupê turbo integral: a melhor arrancada; a máxima é curta",
    def: HAYATE, acertos: acertosDe(HAYATE, 0.68, 0.75),
  },
  {
    id: "kitsune", nome: "KITSUNE", motor: "v6", classe: "rua",
    resumo: "dois lugares de tração traseira: equilibrado na curva; a traseira escapa",
    def: KITSUNE, acertos: acertosDe(KITSUNE, 0.66, 0.85),
  },
  {
    id: "taifu", nome: "TAIFU", motor: "i6", classe: "rua",
    resumo: "cupê longo de tração traseira: a maior máxima; sai de frente na curva fechada",
    def: TAIFU, acertos: acertosDe(TAIFU, 0.52, 0.77),
  },
  {
    id: "faisca", nome: "FAÍSCA", motor: "i4-pequeno", classe: "rua",
    resumo: "hatch leve de tração dianteira, 4 aspirado: o mais leve da Rua, puxa pela frente na curva",
    def: FAISCA, acertos: acertosDe(FAISCA, 0.62, 0.72),
  },
  {
    id: "tropeiro", nome: "TROPEIRO", motor: "i6-aspirado", classe: "rua",
    resumo: "sedã de tração traseira, seis em linha aspirado: manso na entrada, sai de lado no gás",
    def: TROPEIRO, acertos: acertosDe(TROPEIRO, 0.64, 0.76),
  },
  {
    id: "oni", nome: "ONI", motor: "i4", classe: "rua",
    resumo: "sedã de asa enorme, integral: gruda na curva; não passa de 230",
    def: ONI, acertos: acertosDe(ONI, 0.83, 1.02),
  },
]

/**
 * VAQUEIRO (dono, 12/12: "picape de arrancada, ~1000 cv"): picape leve dos anos 80 com um seis em
 * linha de turbina enorme, inventada. Só corre na Arrancada, já preparada (`preparado` não mexe):
 * entre-eixos comprido, o peso no eixo de trás, pneu de arrancada e quatro marchas. A turbina
 * demora a encher: largar com o giro embaixo é ficar parado vendo o outro ir.
 */
const PICO_VAQUEIRO = 1085
export const VAQUEIRO: CarroDef = {
  ...RUA, id: "vaqueiro-1", nome: "VAQUEIRO", massa: 1200, inercia: 2700, a: 1.62, b: 1.28, altura: 0.5,
  mu: 1.95, equilibrio: 1.2, cda: 0.72, cla: 0.6, freio: 2.5, comprimento: 4.75, largura: 1.82,
  preparada: true, sabao: { mu: 0.65, ate: 120 / 3.6 },
  motor: motor({
    curva: [[1000, 0.32], [2800, 0.6], [4200, 0.9], [5200, 1], [6600, 0.98], [7200, 0.94], [7800, 0.82]].map(([r, t]) => [r, Math.round(PICO_VAQUEIRO * t)] as const),
    rpmCorte: 7800, rpmSobe: 7500, rpmReduz: 5200, marchas: [95, 150, 215, 305],
    turbo: { atraso: 0.55, minimo: 0.5, entra: 3200 },
    longa: undefined, // a picape de arrancada não tem limitador de velocidade
  }),
}

export const PICAPE: CarroV4 = {
  id: "vaqueiro", nome: "VAQUEIRO", motor: "i6-corrida", classe: "rua", so: "arrancada",
  resumo: "picape de 1000 cv, seis em linha com turbina enorme: a mais forte da reta, e a mais brava na saída",
  def: VAQUEIRO, acertos: [{ id: "media", nome: "Arrancada", resumo: "pneu de arrancada e a turbina grande", def: VAQUEIRO }],
}

/** Todos os que têm desenho, ficha e garagem: os das pistas e a picape. */
export const GARAGEM: readonly CarroV4[] = [...CARROS, PICAPE]

/**
 * O carro da garagem de uma física: pelo id, por um dos acertos ou pela física preparada (preparacao.ts
 * troca o id por `<id>-prep…`, e o acerto de asa por `<id>-asa-alta-prep…`). Dono, 27/12: o ZÊNITE
 * preparado não era achado e ganhava a cabine de rua com o emblema da KAGURA.
 */
export function carroDaFisica(def: CarroDef): CarroV4 | undefined {
  const id = def.id
  return GARAGEM.find((g) => g.def.id === id || id.startsWith(`${g.def.id}-`) || g.acertos.some((a) => a.def === def || a.def.id === id || id.startsWith(`${a.def.id}-`)))
}
export const nomeDaClasse = (c: CarroV4) => (c.so ? "Arrancada" : CLASSES[c.classe].nome)

/** O carro de quem abre o jogo. */
export const CARRO_PADRAO = CARROS[0]
