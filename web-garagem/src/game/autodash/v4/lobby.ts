// AutoDash V4 — o que o lobby mostra, sem React e sem Three (estudo 03-lobby.md).
//
// A fonte da verdade são as chaves salvas (salvos.ts): o lobby lê, mostra, grava a escolha
// e só então o jogo é criado, que lê as mesmas chaves. As teclas do jogo (X, N, U, O, V, C)
// gravam nas mesmas chaves, então o lobby reflete o que foi trocado dentro da corrida.
import { type Acerto } from "./acertos"
import { CARROS, type CarroV4 } from "./carros"
import { type Hora, gravarHora, gravarNevoa, lerHora, lerNevoa } from "./hora"
import { MEDALHAS, type Medalha, metas } from "./medalhas"
import { PISTAS, type PistaDef, montarPista } from "./pista"
import { type Nivel } from "./ritmo"
import { type PosicaoLargada, type QuantosRivais } from "./rivais"
import {
  CHAVE_ACERTO, CHAVE_CAMBIO, CHAVE_CAMERA, CHAVE_CARRO, CHAVE_PISTA, chaveFantasma, chaveRecordeTransito, defDe, gravar, gravarNivelRivais,
  gravarPosicaoLargada, gravarQuantosRivais, gravarTransito, ler, lerAcerto, lerCamera, lerCarro, lerFantasmaSalvo, lerNivelRivais, lerPista, lerPosicaoLargada,
  lerQuantosRivais, lerSequencial, lerComEmbreagem, lerTransito, lerVoltasCorrida, gravarVoltasCorrida, chaveRecordeDrift, gravarDrift, gravarTraseira, lerDrift, lerTraseira,
} from "./salvos"
import { type VoltasCorrida, tempoCorrida } from "./corrida"
import { type Traseira, lerRecordeDrift } from "./drift"
import { lerRecordeTransito } from "./trafego"
import { lerVisual, salvarVisual } from "./visual"

export interface Escolhas {
  pista: string; carro: string; acerto: string; rivais: Nivel | null
  /** Modo Trânsito (trafego.ts): manda sobre os rivais. */
  transito: boolean
  /** Modo Drift (drift.ts): também manda sobre os rivais; nunca junto com o Trânsito. */
  drift: boolean
  /** A traseira do acerto de drift. */
  traseira: Traseira
  /** Onde o jogador larga entre os rivais (rivais.ts). */
  largada: PosicaoLargada
  /** Quantos rivais na pista. */
  quantos: QuantosRivais
  /** Voltas da corrida com classificação (corrida.ts); 0 = sessão livre. */
  voltas: VoltasCorrida
  camera: number; sequencial: boolean; embreagem: boolean; pintura: number
  /** Hora do dia e névoa leve (hora.ts): só desenho. */
  hora: Hora; nevoa: boolean
}

export function lerEscolhas(): Escolhas {
  const carro = lerCarro()
  return {
    pista: lerPista().id, carro: carro.id, acerto: lerAcerto(carro).id, rivais: lerNivelRivais(), transito: lerTransito(), drift: lerDrift() && !lerTransito(), traseira: lerTraseira(), largada: lerPosicaoLargada(), quantos: lerQuantosRivais(), voltas: lerVoltasCorrida(),
    camera: lerCamera(), sequencial: lerSequencial(), embreagem: lerComEmbreagem(), pintura: lerVisual(carro.id).pintura,
    hora: lerHora(), nevoa: lerNevoa(),
  }
}

/** Grava tudo nas chaves que o jogo lê. A pintura é do carro escolhido (visual.ts). */
export function gravarEscolhas(e: Escolhas) {
  gravar(CHAVE_PISTA, e.pista)
  gravar(CHAVE_CARRO, e.carro)
  gravar(CHAVE_ACERTO, e.acerto)
  gravarNivelRivais(e.rivais)
  gravarTransito(e.transito)
  gravarDrift(e.drift && !e.transito)
  gravarTraseira(e.traseira)
  gravarPosicaoLargada(e.largada)
  gravarQuantosRivais(e.quantos)
  gravarVoltasCorrida(e.voltas)
  gravar(CHAVE_CAMERA, String(e.camera))
  gravar(CHAVE_CAMBIO, e.embreagem ? "embreagem" : e.sequencial ? "sequencial" : "automatico")
  gravarHora(e.hora)
  gravarNevoa(e.nevoa)
  const v = lerVisual(e.carro)
  if (v.pintura !== e.pintura) salvarVisual(e.carro, { ...v, pintura: e.pintura })
}

/** As combinações que têm recorde próprio: cada carro em cada asa (`acerto` null na de fábrica). */
export interface Variante { carro: CarroV4; acerto: Acerto | null; idFisica: string; nome: string }
export const VARIANTES: Variante[] = CARROS.flatMap((c): Variante[] =>
  c.acertos.map((a, k) => ({ carro: c, acerto: k ? a : null, idFisica: defDe(c, a).id, nome: k ? `${c.nome} · ${a.nome}` : c.nome })),
)

/** O melhor placar do Trânsito do carro nesta pista (entre as variantes dele), ou null. */
export function recordeTransito(pista: string, carro: string): number | null {
  let melhor: number | null = null
  for (const v of VARIANTES) {
    if (v.carro.id !== carro) continue
    const r = lerRecordeTransito(ler(chaveRecordeTransito(pista, v.idFisica)))
    if (r && (melhor === null || r.pontos > melhor)) melhor = r.pontos
  }
  return melhor
}

/** O melhor placar do Drift do carro nesta pista (entre as variantes dele), ou null. */
export function recordeDrift(pista: string, carro: string): number | null {
  let melhor: number | null = null
  for (const v of VARIANTES) {
    if (v.carro.id !== carro) continue
    const r = lerRecordeDrift(ler(chaveRecordeDrift(pista, v.idFisica)))
    if (r && (melhor === null || r.pontos > melhor)) melhor = r.pontos
  }
  return melhor
}

/** O recorde salvo (tempo do fantasma), ou null se não houver ou estiver estragado. */
export function recorde(pista: string, idFisica: string): number | null {
  const f = lerFantasmaSalvo(chaveFantasma(pista, idFisica))
  return f && Number.isFinite(f.tempo) ? f.tempo : null
}

export interface Cartao {
  /** O melhor tempo do carro nesta pista (entre as asas) e com qual asa, se não for a de fábrica. */
  melhor: number | null; com: string | null
  tem: Medalha | null; proxima: Medalha | null; alvo: number | null; falta: number | null
}

/**
 * O cartão da pista para o carro: melhor tempo entre as variantes do carro (as medalhas
 * são por carro, calibradas na asa de fábrica; as outras asas empatam na média, e o cartão diz qual asa
 * fez o tempo).
 */
export function cartao(pista: string, carro: string): Cartao {
  let melhor: number | null = null, com: string | null = null
  for (const v of VARIANTES) {
    if (v.carro.id !== carro) continue
    const t = recorde(pista, v.idFisica)
    if (t !== null && (melhor === null || t < melhor)) { melhor = t; com = v.acerto ? v.acerto.nome : null }
  }
  return { melhor, com, ...metas(pista, carro, melhor) }
}

export interface LinhaRecordes { variante: Variante; tempos: { tempo: number | null; medalha: Medalha | null }[] }

/** O quadro de recordes: uma linha por variante, uma coluna por pista (ordem de `PISTAS`). */
export function quadroDeRecordes(): LinhaRecordes[] {
  return VARIANTES.map((v) => ({
    variante: v,
    tempos: PISTAS.map((p) => { const t = recorde(p.id, v.idFisica); return { tempo: t, medalha: metas(p.id, v.carro.id, t).tem } }),
  }))
}

/** As metas (ouro, prata, bronze) do carro em cada pista, ou null onde não há tabela. */
export const metasDoCarro = (carro: string) => PISTAS.map((p) => MEDALHAS[p.id]?.[carro] ?? null)

export interface Miniatura { caminho: string; largura: number; altura: number; comprimento: number; desnivel: number }
const miniaturas = new Map<string, Miniatura>()

/**
 * Traçado da pista para um SVG, gerado de `montarPista` (não envelhece quando o traçado
 * muda). Uma amostra a cada ~8 m basta para a miniatura. Guardado por pista.
 */
export function miniatura(def: PistaDef): Miniatura {
  const salvo = miniaturas.get(def.id)
  if (salvo) return salvo
  const p = montarPista(def)
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity
  for (let i = 0; i < p.n; i++) {
    x0 = Math.min(x0, p.x[i]); x1 = Math.max(x1, p.x[i]); y0 = Math.min(y0, p.y[i]); y1 = Math.max(y1, p.y[i])
    z0 = Math.min(z0, p.z[i]); z1 = Math.max(z1, p.z[i])
  }
  const passo = Math.max(1, Math.round(p.n / 220))
  const pts: string[] = []
  // y do mundo cresce para cima; no SVG, para baixo
  for (let i = 0; i < p.n; i += passo) pts.push(`${(p.x[i] - x0).toFixed(0)} ${(y1 - p.y[i]).toFixed(0)}`)
  const m: Miniatura = { caminho: `M${pts.join("L")}Z`, largura: x1 - x0, altura: y1 - y0, comprimento: p.comprimento, desnivel: z1 - z0 }
  miniaturas.set(def.id, m)
  return m
}

/** Tempo de volta como o HUD escreve: 1:04,49 ou 43,98. */
export const tempo = (s: number | null): string => (s === null ? "—" : tempoCorrida(s))

/** Cor do three (0xRRGGBB) como o CSS escreve. */
export const hex = (n: number) => `#${n.toString(16).padStart(6, "0")}`

/** Metros como o lobby escreve: 3,42 km. */
export const km = (m: number) => `${(m / 1000).toFixed(2).replace(".", ",")} km`
