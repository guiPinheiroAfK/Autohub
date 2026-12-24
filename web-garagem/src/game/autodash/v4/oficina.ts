// AutoDash V4 — o que a equipe faz na parada (dono, 15/12: "acho que está na hora de podermos
// decidir se só vai trocar os pneus ou arrumar tudo (pra ser sincero, às vezes compensa mais
// ficar com a lateral machucada do que fazer toda a manutenção de 30 s)").
//
// A parada vira uma lista de serviços, um depois do outro, com o carro no macaco o tempo todo:
// primeiro a lataria (frente, lados e traseira, cada zona pelo dano que tem), e por último as
// rodas, que é quando o carro desce e sai. "Arrumar tudo" é a parada de sempre, com o mesmo
// tempo: os pneus (PIT.troca), as rodas tortas ou furadas e 70% do dano de cada zona (dano.ts).
// "Só pneus" troca as quatro rodas inteiras (pneu novo, roda reta, sem furo) e deixa a lataria
// como está, então leva só o tempo das rodas.
//
// A equipe (equipe3d.ts) lê a lista para saber o que fazer em cada instante.
import { type Dano, DANO, type ZonaDano, ativo, consertar, rodasRuins, tempoDasZonas, trocarRodas } from "./dano"
import { COMBUSTIVEL } from "./carro"
import { PIT } from "./pit"

export type Servico = "tudo" | "pneus"
export type Tarefa = ZonaDano | "pneus" | "combustivel"

/** Um serviço da parada: o que é e de quando a quando (s desde que o carro parou). */
export interface PassoDaParada { o: Tarefa; ini: number; fim: number }

/** `litros`: o que a equipe põe no tanque (o abastecimento corre junto com o resto). */
export interface PlanoDaParada { servico: Servico; passos: PassoDaParada[]; total: number; litros?: number }

/** A ordem da lataria: a frente (motor e capô), os lados e a traseira (asa e para-choque). */
const ORDEM: readonly ZonaDano[] = ["frente", "esquerda", "direita", "traseira"]

export const NOME_SERVICO: Record<Servico, string> = { tudo: "ARRUMAR TUDO", pneus: "SÓ PNEUS" }

/** O próximo serviço (a tecla do box alterna entre os dois). */
export const outroServico = (s: Servico): Servico => (s === "tudo" ? "pneus" : "tudo")

/**
 * A lista de serviços do carro como está. `temPneu`: a prova gasta pneu (na sala sem pneus, não).
 * `litros`: o que vai no tanque (carro.ts COMBUSTIVEL). O abastecimento corre junto com o resto;
 * se demora mais, o carro fica parado só abastecendo no fim.
 */
export function planoDaParada(temPneu: boolean, d: Dano | undefined, servico: Servico, litros = 0): PlanoDaParada {
  const passos: PassoDaParada[] = []
  let t = 0
  if (d && servico === "tudo") {
    const zonas = tempoDasZonas(d)
    const soma = ORDEM.reduce((s, z) => s + ativo(d, z), 0)
    if (zonas > 0 && soma > 0) for (const z of ORDEM) {
      const a = ativo(d, z)
      if (a > 0) { passos.push({ o: z, ini: t, fim: t + (zonas * a) / soma }); t += (zonas * a) / soma }
    }
  }
  const rodas = (temPneu ? PIT.troca : 0) + (d && rodasRuins(d) ? DANO.tempoRodas : 0)
  if (rodas > 0) { passos.push({ o: "pneus", ini: t, fim: t + rodas }); t += rodas }
  const encher = litros / COMBUSTIVEL.vazao
  if (encher > t) { passos.push({ o: "combustivel", ini: t, fim: encher }); t = encher }
  return { servico, passos, total: t, ...(litros > 0 ? { litros } : {}) }
}

/**
 * O abastecimento (dono, 24/12: "só falta animação abastecendo, o número subindo"): a bomba
 * corre desde que o carro para, na vazão de COMBUSTIVEL, junto com o resto do serviço. s que
 * leva (0 sem litros).
 */
export const tempoDoAbastecimento = (plano: PlanoDaParada) => (plano.litros ?? 0) / COMBUSTIVEL.vazao

/** Litros que já entraram `feito` s depois de parar: sobem na vazão da bomba até o pedido. */
export const litrosPostos = (plano: PlanoDaParada, feito: number) => Math.min(plano.litros ?? 0, Math.max(0, feito) * COMBUSTIVEL.vazao)

/** No fim da parada, o dano como a equipe deixou (o pneu novo é de quem chama: o composto muda). */
export function concluirParada(plano: PlanoDaParada, d: Dano | undefined) {
  if (!d) return
  if (plano.servico === "tudo") consertar(d)
  else trocarRodas(d)
}

/** O serviço em andamento `feito` s depois de parar, e quanto dele já foi (0 a 1); null antes ou depois. */
export function servicoEm(plano: PlanoDaParada, feito: number): { passo: PassoDaParada; u: number } | null {
  for (const p of plano.passos) if (feito >= p.ini && feito < p.fim) return { passo: p, u: (feito - p.ini) / (p.fim - p.ini) }
  return null
}
