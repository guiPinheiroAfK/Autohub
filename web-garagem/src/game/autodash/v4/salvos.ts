// AutoDash V4 — o que fica salvo no navegador: as chaves de localStorage e quem as lê.
//
// Antes moravam dentro de jogo.ts; agora o lobby (página React) lê e grava as mesmas chaves
// sem carregar o jogo. Nenhum texto de chave mudou. Sem Three e sem som: este arquivo e o
// que ele importa entram no pacote do lobby (estudo 03-lobby.md e 04-otimizacao.md).
import { REGRAS_DRS, type RegraDRS } from "./drs"
import { COMPOSTOS, type Composto } from "./pneus"
import { type Controles, lerControles } from "./controles"
import { type MapaVolante, lerMapaVolante } from "./volante"
import { type Acerto } from "./acertos"
import type { Traseira } from "./drift"
import { CARROS, CARRO_PADRAO, type CarroV4, PICAPE } from "./carros"
import { AJUDAS_PADRAO, type Ajudas } from "./controle"
import type { Fantasma } from "./mundo"
import { PISTAS, type PistaDef } from "./pista"
import { NIVEIS, type Nivel } from "./ritmo"
import { VOLTAS_CORRIDA, type VoltasCorrida } from "./corrida"
import { POSICOES_LARGADA, type PosicaoLargada, QUANTOS_RIVAIS, type QuantosRivais } from "./rivais"
import type { Telemetria } from "./telemetria"

// chaves novas: nada dos recordes e fantasmas da física antiga vale aqui. O número
// da física sobe quando ela muda (2: marchas e ajustes do playtest de 04/12;
// 3: asa e mais aderência, rodada 5; 4: vento; 5: pneu e asa de GT3, "falta ângulo";
// 6: relevo da Serra, rampa e peso na crista e no vale, e a chicane nova;
// 7: muro pelos quatro cantos, com impulso e atrito, sem prender quem raspa).
export const FISICA = 7
/** `idFisica`: o `CarroDef.id` (no CARCARÁ, o do acerto). */
export const chaveFantasma = (pista: string, idFisica: string) => `autodash_v4_fantasma:f${FISICA}:${pista}:${idFisica}`
export const chaveTelemetria = (pista: string, idFisica: string) => `autodash_v4_telemetria:f${FISICA}:${pista}:${idFisica}`

/** Lê uma chave sem quebrar: sem armazenamento (modo privado, bloqueio) dá null. */
export function ler(chave: string): string | null {
  try { return globalThis.localStorage?.getItem(chave) ?? null } catch { return null }
}
/**
 * Grava sem quebrar: sem armazenamento, vale só nesta visita. Com ele cheio, as listas pesadas
 * (voltas guardadas e histórico) perdem a metade mais velha até caber: um recorde novo vale mais
 * que a 40ª volta antiga. Devolve se gravou.
 */
export function gravar(chave: string, valor: string): boolean {
  // com os dados do site bloqueados, só de pedir o armazenamento o navegador lança erro
  let l: Storage | undefined
  try { l = globalThis.localStorage } catch { return false }
  if (!l) return false
  const por = (v: string) => { try { l!.setItem(chave, v); return true } catch { return false } }
  if (por(valor)) return true
  const metade = (txt: string | null): string | null => {
    try { const a: unknown = JSON.parse(txt ?? ""); return Array.isArray(a) && a.length > 1 ? JSON.stringify(a.slice(Math.ceil(a.length / 2))) : null } catch { return null }
  }
  for (const pesada of [CHAVE_VOLTAS, CHAVE_HISTORICO]) {
    for (let txt = metade(chave === pesada ? valor : ler(pesada)); txt !== null; txt = metade(txt)) {
      if (chave === pesada) { if (por(txt)) return true; continue }
      try { l.setItem(pesada, txt) } catch { break }
      if (por(valor)) return true
    }
  }
  return false
}

export function lerFantasmaSalvo(k: string): Fantasma | null {
  try {
    const f = JSON.parse(ler(k) ?? "null") as Fantasma | null
    return f && f.tempo > 0 && Array.isArray(f.x) && f.x.length > 10 && f.x.length === f.s?.length ? f : null
  } catch { return null }
}

// carro escolhido (carros.ts): física e som juntos. A chave antiga do motor (só o som,
// autodash_v4_motor) não vale mais: o som agora vem do carro.
export const CHAVE_CARRO = "autodash_v4_carro"
export function lerCarro(): CarroV4 {
  const id = ler(CHAVE_CARRO)
  return CARROS.find((c) => c.id === id) ?? CARRO_PADRAO
}
/** "1": na Arrancada quem corre é a picape, e o carro das pistas fica como estava. */
export const CHAVE_PICAPE = "autodash_v4_picape"
export const lerPicape = (): boolean => ler(CHAVE_PICAPE) === "1"
export const gravarPicape = (sim: boolean) => gravar(CHAVE_PICAPE, sim ? "1" : "0")
export const lerCarroDaArrancada = (): CarroV4 => (lerPicape() ? PICAPE : lerCarro())
/** A física do carro no acerto (U): se o acerto não for do carro, a de fábrica. */
export const defDe = (carro: CarroV4, acerto: Acerto) => (carro.acertos.includes(acerto) ? acerto.def : carro.def)
/** O acerto de mesmo `id` (asa média, baixa, alta) em outro carro; se não houver, o de fábrica. */
export const acertoDe = (carro: CarroV4, id: string | null): Acerto => carro.acertos.find((a) => a.id === id) ?? carro.acertos[0]

export const CHAVE_PISTA = "autodash_v4_pista"
export function lerPista(): PistaDef {
  // pistas que ganharam traçado novo (e id novo): quem tinha escolhido a antiga cai na nova
  const salvo = ler(CHAVE_PISTA), id = salvo === "serra" ? "serra-longa" : salvo === "litoral" ? "litoral-longo" : salvo
  return PISTAS.find((p) => p.id === id) ?? PISTAS[0]
}

/** "1" quando o jogador desligou o som (tecla M ou a pausa): vale para as próximas corridas. */
export const CHAVE_MUDO = "autodash_v4_mudo"
/** "1" depois que o painel das teclas de dirigir já apareceu uma vez. */
export const CHAVE_VIU_TECLAS = "autodash_v4_dica:teclas"
export const CHAVE_CAMBIO = "autodash_v4_cambio"
/** Câmbio salvo: "automatico", "sequencial" ou "embreagem" (Manual com embreagem: troca no sequencial, só com a embreagem). */
export const lerSequencial = (): boolean => ler(CHAVE_CAMBIO) === "sequencial" || ler(CHAVE_CAMBIO) === "embreagem"
export const lerComEmbreagem = (): boolean => ler(CHAVE_CAMBIO) === "embreagem"

// chave nova (06/12): o acerto virou a asa de cada carro (média, baixa, alta). Os acertos
// do laboratório (acertos.ts) saíram do jogo; quem tinha um salvo começa na asa média
export const CHAVE_ACERTO = "autodash_v4_acerto3"
export const lerAcerto = (carro: CarroV4): Acerto => acertoDe(carro, ler(CHAVE_ACERTO))

/**
 * Voltas guardadas no navegador a cada volta fechada (playtest de 05/12: o dono fez
 * todas as voltas e quase perdeu tudo sem apertar Y). Ficam as últimas `MAX_VOLTAS`;
 * Y baixa todas. Números arredondados para caber no armazenamento.
 */
export const CHAVE_VOLTAS = "autodash_v4_voltas"
export const MAX_VOLTAS = 40
export type RegistroVolta = { pista: string; acerto: string; quando: string; sequencial: boolean; ajudas: Ajudas; erros: { s: number; erro: string }[]; volta: Telemetria["ultima"] }
export function lerVoltasGuardadas(): RegistroVolta[] {
  try { const l = JSON.parse(ler(CHAVE_VOLTAS) ?? "[]"); return Array.isArray(l) ? l : [] } catch { return [] }
}

/** Câmera escolhida (C): o dono prefere a do capô, então ela fica salva. */
export const CHAVE_CAMERA = "autodash_v4_camera"
export const CHAVE_RETROVISOR = "autodash_v4_retrovisor"
export const CAMERAS = ["atrás", "capô", "longe", "dentro do carro"] as const
export function lerCamera(): number {
  const n = Number(ler(CHAVE_CAMERA))
  return n >= 1 && n <= 3 ? n : 0
}

/**
 * Histórico geral (pedido do dono, 05/12): um resumo de toda volta fechada, de todas as
 * visitas, para ver a curva de aprendizado e não confundir "o acerto é melhor" com "eu
 * já treinei nele". Pequeno (~150 bytes por volta); guarda até `MAX_HISTORICO`.
 */
export const CHAVE_HISTORICO = "autodash_v4_historico"
export const MAX_HISTORICO = 3000
export interface ResumoVolta {
  quando: string; sessao: string; ordem: number // ordem: nª volta desta visita
  pista: string; acerto: string; tempo: number; valida: boolean
  grama: number; avisos: number; sequencial: boolean; camera: number
}
export function lerHistorico(): ResumoVolta[] {
  try { const l = JSON.parse(ler(CHAVE_HISTORICO) ?? "[]"); return Array.isArray(l) ? l : [] } catch { return [] }
}

export const CHAVE_RIVAIS = "autodash_v4_rivais"
/** Nível dos rivais (ritmo.ts), ou null sem rivais. "1" era o liga antigo: vira tranquilos. */
export function lerNivelRivais(): Nivel | null {
  const v = ler(CHAVE_RIVAIS)
  return v === "0" ? null : NIVEIS.includes(v as Nivel) ? (v as Nivel) : "tranquilos"
}
export const gravarNivelRivais = (n: Nivel | null) => gravar(CHAVE_RIVAIS, n ?? "0")

/**
 * Modo Trânsito (estudo 10-trafego.md): "1" ligado. Com ele os rivais não entram (o nível
 * fica guardado para quando o modo for desligado). O recorde é de pontos, por pista e carro.
 */
export const CHAVE_TRANSITO = "autodash_v4_transito"
export const lerTransito = (): boolean => ler(CHAVE_TRANSITO) === "1"
export const gravarTransito = (sim: boolean) => gravar(CHAVE_TRANSITO, sim ? "1" : "0")
/**
 * A via do Trânsito (trafego.ts, VIAS): "expressa" (mão única nas quatro faixas, a batida zera a
 * rodada e segue, no jeito do No Hesi; o padrão desde 11/12) ou "dupla" (a do 2D, acaba na batida).
 */
export type ViaTransito = "dupla" | "expressa"

/**
 * As ajudas do jogador (11/12): antes só nas teclas T, B e K e esquecidas a cada corrida; agora
 * no lobby também (no celular não há tecla) e guardadas. O controle de tração tem três níveis.
 */
export type NivelTc = "forte" | "leve" | "desligado"
export const NIVEIS_TC: readonly NivelTc[] = ["forte", "leve", "desligado"]
export const CHAVE_AJUDAS = "autodash_v4_ajudas"
export const nivelTc = (a: Ajudas): NivelTc => (!a.tc ? "desligado" : a.tcLeve ? "leve" : "forte")
export const comNivelTc = (a: Ajudas, n: NivelTc): Ajudas => ({ ...a, tc: n !== "desligado", tcLeve: n === "leve" })
export function lerAjudas(): Ajudas {
  try {
    const a = JSON.parse(ler(CHAVE_AJUDAS) ?? "null") as Partial<Ajudas> | null
    if (!a) return { ...AJUDAS_PADRAO }
    return { tc: a.tc !== false, tcLeve: a.tcLeve === true, abs: a.abs !== false, contra: a.contra !== false, hibridoManual: a.hibridoManual === true }
  } catch { return { ...AJUDAS_PADRAO } }
}
export const gravarAjudas = (a: Ajudas) => gravar(CHAVE_AJUDAS, JSON.stringify({ tc: a.tc, tcLeve: !!a.tcLeve, abs: a.abs, contra: a.contra, hibridoManual: !!a.hibridoManual }))
export const CHAVE_VIA = "autodash_v4_via"
export const lerVia = (): ViaTransito => (ler(CHAVE_VIA) === "dupla" ? "dupla" : "expressa")
export const gravarVia = (v: ViaTransito) => gravar(CHAVE_VIA, v)
/**
 * Dano no Trânsito e no Drift (dono, 12/12: "opção no lobby", desligado por padrão, com recorde
 * separado). O da mão dupla com dano fica na chave de sempre (era assim que ela rodava antes); os
 * outros modos ganham `:dano` quando ele está ligado.
 */
export const CHAVE_DANO = "autodash_v4_dano"
export const lerDanoOpcional = (): boolean => ler(CHAVE_DANO) === "1"
export const gravarDanoOpcional = (sim: boolean) => gravar(CHAVE_DANO, sim ? "1" : "0")
/** A polícia no Trânsito (policia.ts), ligada de início. */
export const CHAVE_POLICIA = "autodash_v4_policia"
export const lerPolicia = (): boolean => ler(CHAVE_POLICIA) !== "0"
export const gravarPolicia = (sim: boolean) => gravar(CHAVE_POLICIA, sim ? "1" : "0")
export const chaveRecordeTransito = (pista: string, idFisica: string, via: ViaTransito = "dupla", dano = via === "dupla") =>
  `autodash_v4_transito_recorde:f${FISICA}:${pista}:${idFisica}${via === "dupla" ? (dano ? "" : ":limpo") : `:${via}${dano ? ":dano" : ""}`}`
/** Modo Drift (drift.ts): como o Trânsito, manda sobre os rivais; os dois não ligam juntos. */
export const CHAVE_DRIFT = "autodash_v4_drift"
export const lerDrift = (): boolean => ler(CHAVE_DRIFT) === "1"
export const gravarDrift = (sim: boolean) => gravar(CHAVE_DRIFT, sim ? "1" : "0")
/** O modo Drift no Parque de Drift (drift.ts, PISTA_PARQUE) ou na pista escolhida; o Parque de início. */
export const CHAVE_DRIFT_PARQUE = "autodash_v4_drift_parque"
export const lerParque = (): boolean => ler(CHAVE_DRIFT_PARQUE) !== "0"
export const gravarParque = (sim: boolean) => gravar(CHAVE_DRIFT_PARQUE, sim ? "1" : "0")
/** A traseira do acerto de drift (drift.ts); média de início. */
export const CHAVE_DRIFT_TRASEIRA = "autodash_v4_drift_traseira"
export const lerTraseira = (): Traseira => { const t = ler(CHAVE_DRIFT_TRASEIRA); return t === "presa" || t === "solta" ? t : "media" }
export const gravarTraseira = (t: Traseira) => gravar(CHAVE_DRIFT_TRASEIRA, t)
/** Recorde da arrancada (arrancada.ts), por carro e acerto; `preparado`: à parte dos de quando ela era com o carro de rua. */
export const chaveRecordeArrancada = (idFisica: string) => `autodash_v4_arrancada_recorde:f${FISICA}:${idFisica}:preparado`
export const chaveRecordeDrift = (pista: string, idFisica: string, dano = false) => `autodash_v4_drift_recorde:f${FISICA}:${pista}:${idFisica}${dano ? ":dano" : ""}`

/** Onde o jogador larga na grade dos rivais (rivais.ts): sorteio pela semente, pole, meio ou último. */
export const CHAVE_LARGADA = "autodash_v4_largada"
export function lerPosicaoLargada(): PosicaoLargada {
  const v = ler(CHAVE_LARGADA)
  return POSICOES_LARGADA.includes(v as PosicaoLargada) ? (v as PosicaoLargada) : "sorteio"
}
export const gravarPosicaoLargada = (p: PosicaoLargada) => gravar(CHAVE_LARGADA, p)

/** O combustível na corrida solo com voltas (carro.ts COMBUSTIVEL; pacote do carro, 24/12): desligado de início. */
export const CHAVE_COMBUSTIVEL = "autodash_v4_combustivel"
export const lerCombustivel = (): boolean => ler(CHAVE_COMBUSTIVEL) === "1"
export const gravarCombustivel = (sim: boolean) => gravar(CHAVE_COMBUSTIVEL, sim ? "1" : "0")

/** A regra da asa móvel (drs.ts; dono, 24/12): a da F1 de início. */
export const CHAVE_DRS = "autodash_v4_drs"
export function lerRegraDRS(): RegraDRS {
  const v = ler(CHAVE_DRS)
  return REGRAS_DRS.includes(v as RegraDRS) ? (v as RegraDRS) : "f1"
}
export const gravarRegraDRS = (r: RegraDRS) => gravar(CHAVE_DRS, r)

/** A classificação antes da corrida solo (dono, 24/12: "às vezes eu queria começar sem classificação"): com, de início. */
export const CHAVE_CLASSIFICACAO = "autodash_v4_classificacao"
export const lerComClassificacao = (): boolean => ler(CHAVE_CLASSIFICACAO) !== "0"
export const gravarComClassificacao = (sim: boolean) => gravar(CHAVE_CLASSIFICACAO, sim ? "1" : "0")

/** O safety car na corrida solo com voltas (safetycar.ts): ligado de início. */
export const CHAVE_SAFETY_CAR = "autodash_v4_safety_car"
export const lerSafetyCar = (): boolean => ler(CHAVE_SAFETY_CAR) !== "0"
export const gravarSafetyCar = (sim: boolean) => gravar(CHAVE_SAFETY_CAR, sim ? "1" : "0")

/** Quantos rivais na pista (estudo 12): 3, 5 ou 7; 3 sem nada salvo. */
export const CHAVE_QUANTOS = "autodash_v4_quantos"
export function lerQuantosRivais(): QuantosRivais {
  const v = Number(ler(CHAVE_QUANTOS))
  return QUANTOS_RIVAIS.includes(v as QuantosRivais) ? (v as QuantosRivais) : 3
}
export const gravarQuantosRivais = (n: QuantosRivais) => gravar(CHAVE_QUANTOS, String(n))

/** Voltas da corrida (corrida.ts): 0 é a sessão livre de sempre. */
export const CHAVE_VOLTAS_CORRIDA = "autodash_v4_voltas_corrida"
export function lerVoltasCorrida(): VoltasCorrida {
  const v = Number(ler(CHAVE_VOLTAS_CORRIDA))
  return VOLTAS_CORRIDA.includes(v as VoltasCorrida) ? (v as VoltasCorrida) : 0
}
export const gravarVoltasCorrida = (n: VoltasCorrida) => gravar(CHAVE_VOLTAS_CORRIDA, String(n))

/** Pneu de largada da corrida (pneus.ts): "auto" deixa o engenheiro escolher pelo tempo e pelas voltas. */
export const CHAVE_PNEU = "autodash_v4_pneu"
export type PneuLargada = "auto" | Composto
export function lerPneuLargada(): PneuLargada {
  const v = ler(CHAVE_PNEU)
  return v && (v === "auto" || v in COMPOSTOS) ? (v as PneuLargada) : "auto"
}
export const gravarPneuLargada = (p: PneuLargada) => gravar(CHAVE_PNEU, p)

/** Só para medir no dev server: semente fixa dos rivais (sem ela, cada corrida tem a sua). */
export const CHAVE_SEMENTE = "autodash_v4_semente"
export function lerSemente(): number | null {
  const v = ler(CHAVE_SEMENTE)
  return v === null || v === "" || !Number.isFinite(Number(v)) ? null : Number(v)
}

/** Controles personalizados (controles.ts): teclas e botões de dirigir. */
export const CHAVE_CONTROLES = "autodash_v4_controles"
export const lerControlesSalvos = (): Controles => lerControles(ler(CHAVE_CONTROLES))
export const gravarControles = (c: Controles) => gravar(CHAVE_CONTROLES, JSON.stringify(c))

/** O volante de verdade calibrado (volante.ts): eixos, pedais e graus. */
export const CHAVE_VOLANTE = "autodash_v4_volante"
export const lerVolanteSalvo = (): MapaVolante | null => lerMapaVolante(ler(CHAVE_VOLANTE))
export const gravarVolante = (m: MapaVolante) => gravar(CHAVE_VOLANTE, JSON.stringify(m))
