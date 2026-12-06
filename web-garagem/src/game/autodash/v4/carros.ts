// AutoDash V4 — os carros que o jogador escolhe (estudo 07, docs/specs/autodash/estudos-v5/07-veiculos.md).
//
// Cada carro é física (`CarroDef`, com motor e câmbio) e som (`MotorV4`) juntos: trocar de
// carro troca os dois. Todos de tração traseira, só com números diferentes; nenhuma física
// nova. Cada `CarroDef.id` é próprio, então recordes, fantasma e telemetria ficam separados
// (como no laboratório de acertos, acertos.ts).
//
// O CARCARÁ é o acerto padrão de hoje (Motor atrás + aderência), sem mudar um número nem o
// `id`: os recordes e a sensação já aprovada continuam valendo. Cada carro tem medalhas
// próprias em cada pista, geradas pelo piloto (medalhas.ts e ritmo.ts, pelo `id` daqui).
// Nomes inventados, sem marca nem modelo copiado. Formas 3D próprias ficam para depois:
// por ora o desenho só segue `largura`, `comprimento`, `a` e `b`.
import { ACERTO_PADRAO } from "./acertos"
import { type CarroDef } from "./carro"
import { MOTOR_TESTE, type MotorDef } from "./motor"
import type { MotorV4 } from "./som" // só o tipo: o lobby lê carros.ts sem baixar o som

/**
 * Categorias de corrida (pedido do dono, 06/12): na mesma classe todo carro fecha a volta
 * no mesmo tempo, em média, e só o jeito muda (máxima, saída de curva, curva rápida). A
 * referência de cada classe é um carro; os outros são acertados contra ele pelo piloto
 * automático nas cinco pistas (balanco.test.ts).
 */
export type Classe = "gt" | "prototipo"
export const CLASSES: Record<Classe, { nome: string; referencia: string }> = {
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
  def: CarroDef
}

/**
 * Faixa de giro de cada gravação (sound/profiles.ts, `GRAVACAO_DO_PERFIL`). O corte do
 * carro fica dentro dela; acima, a síntese assume e o som perde o timbre gravado.
 */
export const FAIXA_GRAVADA: Partial<Record<MotorV4, readonly [number, number]>> = {
  boxer6: [890, 7920], "v8-plano": [990, 8860], v12: [940, 11690],
}

const motor = (o: Partial<MotorDef>): MotorDef => ({ ...MOTOR_TESTE, ...o })

/**
 * TORMENTA: supercarro de motor central, V8 plano. O da reta: a maior máxima e a melhor
 * saída de curva lenta, e o pneu que menos segura na curva rápida.
 * Acerto da B2 (o esboço do estudo fazia volta inválida a 92% na Serra de 3,5 km, ver
 * PROTOTIPO-V4.md): (1) freio 2,0 → 2,3 g. Mais rápido na reta, chegava à freada da
 * descida (s ≈ 1080 m) 20 km/h acima do que o pneu deixava frear com 2,0 g, e rodava;
 * (2) asa na frente 0,40 → 0,48. Com a asa mais atrás que o peso (46% na frente), a
 * frente saturava antes na curva rápida (s ≈ 2170 m) e o carro abria 2 m além do CARCARÁ.
 * Classe GT (06/12, `tormenta-2`): era 4,6 s mais rápida que o CARCARÁ na Serra. Pneu
 * 1,75 → 1,6, +150 kg (1530) e torque × 0,9 (611 → 549 cv) empatam a média das cinco
 * pistas (balanco.test.ts) e mantêm o caráter: 2% mais rápida no Planalto, 2% mais lenta
 * no Porto.
 */
const TORMENTA: CarroDef = {
  id: "tormenta-2", nome: "TORMENTA",
  massa: 1530, inercia: 1940, a: 1.45, b: 1.25, altura: 0.36,
  mu: 1.6, equilibrio: 1.14, cda: 0.82, cla: 3.2, aeroFrente: 0.48,
  freio: 2.3, freioFrente: 0.68, esterco: 0.55, circuloNaAssistida: true,
  largura: 2.0, comprimento: 4.5,
  motor: motor({
    curva: [[1000, 270], [3000, 432], [5000, 522], [6500, 549], [7800, 495], [8600, 414]],
    rpmCorte: 8600, rpmSobe: 8350, rpmReduz: 7000, marchas: [92, 134, 176, 220, 264, 315], troca: 0.1,
  }),
}

/**
 * ZÊNITE: protótipo aberto de pista, V12 de giro alto, 920 kg e muita asa. O mais rápido
 * na curva rápida e na freada; o mais exigente. Se ficar rápido demais para o teclado ou a
 * câmera, baixar a asa (`cla` 3,8 + `mu` 1,7 deu 39,2 s na Serra curta no estudo).
 * Acerto da B2: asa na frente 0,44 → 0,46, igual ao peso na frente. Com 0,44 e 4,0 m² de
 * asa a frente saturava na curva rápida da crista (s ≈ 3430 m) e saía a 92%.
 */
const ZENITE: CarroDef = {
  id: "zenite-1", nome: "ZÊNITE",
  massa: 920, inercia: 1150, a: 1.55, b: 1.30, altura: 0.30,
  mu: 1.75, equilibrio: 1.18, cda: 1.05, cla: 4.0, aeroFrente: 0.46,
  freio: 2.8, freioFrente: 0.64, esterco: 0.50, circuloNaAssistida: true,
  largura: 2.0, comprimento: 4.6,
  motor: motor({
    curva: [[1000, 150], [4000, 280], [7000, 380], [9500, 420], [11000, 390], [11500, 350]],
    rpmLenta: 1500, rpmCorte: 11500, rpmSobe: 11200, rpmReduz: 9600,
    marchas: [100, 140, 180, 218, 258, 300], troca: 0.07, freioMotor: 80,
  }),
}

export const CARROS: CarroV4[] = [
  {
    id: "carcara", nome: "CARCARÁ", motor: "boxer6", classe: "gt",
    resumo: "GT de motor traseiro: o equilibrado; o nariz entra e a traseira mexe",
    def: ACERTO_PADRAO.def,
  },
  {
    id: "tormenta", nome: "TORMENTA", motor: "v8-plano", classe: "gt",
    resumo: "motor central, 549 cv: forte na reta e na saída; o pneu segura menos na curva",
    def: TORMENTA,
  },
  {
    id: "zenite", nome: "ZÊNITE", motor: "v12", classe: "prototipo",
    resumo: "protótipo leve com muita asa: curva rápida e freada; o mais exigente",
    def: ZENITE,
  },
]

/** O carro de quem abre o jogo. */
export const CARRO_PADRAO = CARROS[0]
