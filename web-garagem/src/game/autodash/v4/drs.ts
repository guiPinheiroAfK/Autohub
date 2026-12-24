// AutoDash V4 — a asa móvel de verdade (dono, 24/12: "DRS? ... precisaríamos de um botão
// específico ... o DRS deveria ser permitido na prova ou escolhido no menu"). Até aqui a asa só
// abria no desenho e no som (efeitos-carro.ts passoDRS); agora ela tira arrasto e um pouco da
// pressão de trás (carro.ts, `Carro.drs`). Aqui ficam a regra e as contas, sem Three nem som.
//
// A regra, como na F1 de hoje: no treino e na classificação a asa abre em qualquer volta, na
// zona; na corrida, a partir da 3ª volta e só com até 1 s do carro da frente no ponto de
// detecção (a linha branca da zona, drs3d.ts), e nunca com amarela ou safety car.

/** A regra do DRS escolhida no lobby (salvos.ts, CHAVE_DRS). */
export type RegraDRS = "desligado" | "livre" | "f1"
export const REGRAS_DRS: readonly RegraDRS[] = ["f1", "livre", "desligado"]
export const NOME_REGRA_DRS: Record<RegraDRS, string> = { f1: "regra da F1", livre: "livre", desligado: "desligado" }

export const DRS_FISICA = {
  /**
   * m² de CdA que a asa aberta tira por m² de ClA do carro (quem tem mais asa ganha mais ao
   * abrir): o protótipo de ClA 3,6 perde ~0,18 m² (~18% do arrasto), o carro de rua de ClA 1,0
   * perde ~0,05 m² (~7%).
   */
  porCla: 0.05,
  /** Fração da pressão de trás que some com a asa aberta (a aba deitada não empurra). */
  carga: 0.3,
}

export const DRS_REGRA = {
  /** s até o carro da frente, medidos na linha de detecção. */
  janela: 1,
  /** Volta da corrida (do líder) a partir da qual a asa abre (a 1ª volta conta como 1). */
  voltaMin: 3,
  /** m/s mínimos para a conta do intervalo (parado, a conta explode). */
  vMin: 10,
}

/** O momento da prova que a regra precisa saber. */
export interface MomentoDRS {
  regra: RegraDRS
  /** Fase de corrida (largada dada, com voltas): é aí que a regra da F1 aperta. */
  corrida: boolean
  /** Volta do líder na corrida (1 na primeira). */
  voltaDoLider: number
  /** Amarela na pista ou safety car: a asa fica fechada. */
  neutralizada: boolean
}

/** A regra deixa usar a asa agora, antes de olhar o carro da frente? */
export function drsNaProva(m: MomentoDRS): boolean {
  if (m.regra === "desligado") return false
  if (m.neutralizada) return false
  if (m.regra === "livre" || !m.corrida) return true
  return m.voltaDoLider >= DRS_REGRA.voltaMin
}

/** Só a regra da F1 na corrida pede o carro da frente a até `janela` s. */
export const pedeIntervalo = (m: MomentoDRS) => m.regra === "f1" && m.corrida

/**
 * Segundos até o carro mais perto à frente (qualquer um, retardatário também, como na F1), ou
 * Infinity. `s` em metros na volta; `outros` com a mesma conta; `L` o comprimento da volta.
 */
export function intervaloAFrente(s: number, v: number, outros: readonly { s: number }[], L: number): number {
  let perto = Infinity
  for (const o of outros) {
    let d = (o.s - s) % L
    if (d < 0) d += L
    if (d > 0.5 && d < perto) perto = d
  }
  return perto === Infinity ? Infinity : perto / Math.max(DRS_REGRA.vMin, v)
}

/** CdA (m²) que a asa aberta tira deste carro. */
export const arrastoDoDRS = (cla: number) => DRS_FISICA.porCla * cla
