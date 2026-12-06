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
import { ACERTO_PADRAO, type Acerto } from "./acertos"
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
  boxer6: [890, 7920], "v8-plano": [990, 8860], v12: [940, 11690],
}

const motor = (o: Partial<MotorDef>): MotorDef => ({ ...MOTOR_TESTE, ...o })

/**
 * Os três acertos de asa de cada carro (06/12). A asa baixa tira 20% da pressão
 * aerodinâmica (com marchas 7% mais longas) e a alta põe 30%; o arrasto de cada uma foi achado pelo piloto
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
      def: { ...def, id: `${def.id}-asa-alta`, cla: r2(def.cla * 1.3), cda: cdaAlta },
    },
  ]
}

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
    def: ACERTO_PADRAO.def, acertos: acertosDe(ACERTO_PADRAO.def, 0.68, 1.02),
  },
  {
    id: "tormenta", nome: "TORMENTA", motor: "v8-plano", classe: "gt",
    resumo: "motor central, 549 cv: forte na reta e na saída; o pneu segura menos na curva",
    def: TORMENTA, acertos: acertosDe(TORMENTA, 0.55, 1.17),
  },
  {
    id: "zenite", nome: "ZÊNITE", motor: "v12", classe: "prototipo",
    resumo: "protótipo leve com muita asa: curva rápida e freada; o mais exigente",
    def: ZENITE, acertos: acertosDe(ZENITE, 0.80, 1.34),
  },
]

/** O carro de quem abre o jogo. */
export const CARRO_PADRAO = CARROS[0]
