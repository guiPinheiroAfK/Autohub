// AutoDash V4 — quando o pneu soa e quão agudo (o timbre continua em som.ts).
//
// Dono, 14/12: "às vezes o carro tá girando e fazendo fumaça mas o pneu tá quietinho". O gatilho
// antigo olhava a velocidade do meio do carro, que girando no lugar é quase zero. Este olha o
// quanto cada eixo escorrega no chão (o giro do carro entra na conta), e patinar vale parado.
//
// Com a roda de giro próprio (carro.ts RODA, 15/12) o som segue o que a borracha faz de verdade:
// - a roda patinando canta mais quanto mais ela gira acima do chão (um chiado na saída que
//   escapa um pouco, o grito do burnout);
// - a traseira travada no freio de mão raspa com a velocidade do carro (devagar quase nada);
// - o tom sobe com a velocidade com que a borracha arrasta, a de lado, a da patinada ou a da trava.
import { type Carro, escorrega, velocidade } from "./carro"

const rampa = (x: number, de: number, ate: number) => Math.max(0, Math.min(1, (x - de) / (ate - de)))

/** O pneu no chão agora: quanto canta (0..1) e a quantos m/s a borracha arrasta (o tom). */
export interface PneuNoChao { canta: number; desliza: number }

const saida: PneuNoChao = { canta: 0, desliza: 0 }

/**
 * O pneu no chão agora. No replay a roda não tem giro próprio gravado (só as marcas de patinar e
 * travar): a patinada vale o canto cheio de antes. Devolve sempre o mesmo objeto.
 */
export function pneuNoChao(c: Carro): PneuNoChao {
  const v = velocidade(c), frente = Math.abs(c.vx)
  // velocidade de lado de cada eixo: traseira no corpo, dianteira no plano da roda esterçada
  const ladoR = Math.abs(c.vy - c.def.b * c.r)
  const ladoF = Math.abs((c.vy + c.def.a * c.r) * Math.cos(c.delta) - c.vx * Math.sin(c.delta))
  // o ângulo diz se o pneu saiu do limite; a velocidade, se há borracha arrastando
  const eixo = (l: number) => rampa(Math.atan2(l, Math.max(frente, 0.5)), 0.06, 0.25) * rampa(l, 0.5, 3)
  const deLado = Math.max(eixo(ladoR), eixo(ladoF))
  // o carro inteiro andando de lado, a mesma medida da fumaça (render3d.ts): se ela sai, soa
  const atravessado = v >= 3 ? Math.min(1, Math.max(0, Math.abs(escorrega(c)) - 0.06) * 4) : 0
  // no limite, ainda sem sair: um canto baixo de aviso
  const limite = v > 4 ? rampa(Math.max(c.usoF, c.usoR), 0.92, 1.1) * 0.8 : 0
  // patinar vale parado (arrancada, zerinho): pelo quanto a roda gira acima do chão
  const sobra = c.girando && c.vRoda !== undefined ? Math.abs(c.vRoda - (c.vRolou ?? c.vx)) : -1
  // (a marca de patinar também acende com a traseira travada: aí quem soa é a trava, logo abaixo)
  const patina = !c.patinouR || (c.travouR && sobra < 0) ? 0 : sobra < 0 ? 0.85 : 0.4 + 0.6 * rampa(sobra, 0.5, 5)
  // travar só com o carro andando: a borracha raspa com a velocidade do carro
  const trava = c.travouF ? rampa(v, 1, 8) * 0.8 : 0
  const travaR = c.travouR ? rampa(v, 1, 8) * 0.9 : 0
  saida.canta = Math.max(deLado, atravessado, limite, patina, trava, travaR)
  saida.desliza = Math.max(ladoR, ladoF, sobra, c.travouF || c.travouR ? v : 0)
  return saida
}

/** Quanto o pneu está cantando agora, 0..1. */
export const cantoDoPneu = (c: Carro): number => pneuNoChao(c).canta
