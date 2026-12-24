// AutoDash V4 — a preparação mecânica (dono, 23/12: "kit estética vdd, isso também conta com
// modificações mecânicas a mais no carro"). Cinco grupos de peças, cada um um multiplicador
// sobre a física de fábrica do carro (com a asa escolhida):
// - motor: o torque em toda a curva (remap, escape, turbo maior);
// - câmbio: as marchas mais curtas (aceleram mais, máxima menor) ou mais longas;
// - pneus: a aderência de pico (`mu`);
// - peso: a massa e a inércia (o alívio tira banco, forro e vidro);
// - freios: a força máxima de freio;
// - híbrido: o motor elétrico e a bateria (carro.ts, `Hibrido`), mais o peso deles.
// Tudo no "Original" é o carro de sempre, número por número (a física calibrada não muda).
// Com alguma peça trocada o `id` de física ganha um sufixo: recordes, fantasmas, telemetria e o
// recorde da arrancada ficam separados dos do carro original. Na sala ao vivo e no desafio vale o
// carro original (jogo.ts, `defDoCarro`): ali todos correm no mesmo pé.
import { ASFALTO, type CarroDef, type Hibrido, HZ, novoCarro, passoCarro, velocidade } from "./carro"
import { gravar, ler } from "./salvos"

export interface PecaPrep { id: string; nome: string; resumo: string; fator: number }

const peca = (id: string, nome: string, resumo: string, fator: number): PecaPrep => ({ id, nome, resumo, fator })

/** Motor: fator do torque. */
export const MOTORES_PREP: readonly PecaPrep[] = [
  peca("original", "Original", "o motor de fábrica", 1),
  peca("e1", "Estágio 1", "remap e escape: +6% de torque", 1.06),
  peca("e2", "Estágio 2", "admissão, coletor e remap: +12% de torque", 1.12),
  peca("e3", "Estágio 3", "turbo maior (ou compressor) e injeção: +20% de torque", 1.2),
]
/** Câmbio: fator das marchas (o km/h no corte de cada uma). */
export const CAMBIOS_PREP: readonly PecaPrep[] = [
  peca("original", "Original", "as relações de fábrica", 1),
  peca("curto", "Curto", "marchas 7% mais curtas: acelera mais, máxima menor", 0.93),
  peca("longo", "Longo", "marchas 6% mais longas: máxima maior, acelera menos", 1.06),
]
/** Pneus: fator da aderência. */
export const PNEUS_PREP: readonly PecaPrep[] = [
  peca("original", "Original", "o pneu de fábrica", 1),
  peca("esportivo", "Esportivo", "+3% de aderência", 1.03),
  peca("semi", "Semi-slick", "+6% de aderência", 1.06),
]
/** Peso: fator da massa e da inércia. */
export const PESOS_PREP: readonly PecaPrep[] = [
  peca("original", "Original", "o peso de fábrica", 1),
  peca("alivio", "Alívio", "sem banco de trás e forro: -5% de peso", 0.95),
  peca("pelado", "Pelado", "bancos concha, vidro de policarbonato: -10% de peso", 0.9),
]
/** Freios: fator da força máxima. */
export const FREIOS_PREP: readonly PecaPrep[] = [
  peca("original", "Original", "o freio de fábrica", 1),
  peca("esportivo", "Esportivo", "pastilha e disco maiores: +8% de freio", 1.08),
  peca("corrida", "Corrida", "pinças de seis pistões: +15% de freio", 1.15),
]

/**
 * Híbrido (dono, 24/12: "algo tipo aquele motor elétrico da F1 que ajuda em alta"): a potência do
 * elétrico em kW (o `fator` da peça), com a bateria, a recarga na freada e o peso de cada um.
 */
export const HIBRIDOS_PREP: readonly PecaPrep[] = [
  peca("original", "Sem híbrido", "só o motor a combustão", 0),
  peca("rua", "Híbrido de rua", "motor elétrico de 60 kW e bateria para ~8 s: +35 kg", 60),
  peca("corrida", "Híbrido de corrida", "120 kW, como o da F1, e bateria para ~7 s: +50 kg", 120),
]
/** A bateria (kJ), a recarga (kW) e o peso (kg) de cada híbrido, na ordem de `HIBRIDOS_PREP`. */
export const DADOS_HIBRIDO: readonly ({ kj: number; recupera: number; kg: number } | null)[] = [
  null, { kj: 500, recupera: 60, kg: 35 }, { kj: 850, recupera: 120, kg: 50 },
]

export interface Preparacao { motor: number; cambio: number; pneu: number; peso: number; freio: number; hibrido?: number }
export const PREPARACAO_ORIGINAL: Readonly<Preparacao> = { motor: 0, cambio: 0, pneu: 0, peso: 0, freio: 0, hibrido: 0 }

/** Os grupos na ordem da garagem. */
export const GRUPOS_PREP = [
  { chave: "motor", nome: "Motor", pecas: MOTORES_PREP },
  { chave: "cambio", nome: "Câmbio", pecas: CAMBIOS_PREP },
  { chave: "pneu", nome: "Pneus", pecas: PNEUS_PREP },
  { chave: "peso", nome: "Peso", pecas: PESOS_PREP },
  { chave: "freio", nome: "Freios", pecas: FREIOS_PREP },
  { chave: "hibrido", nome: "Híbrido", pecas: HIBRIDOS_PREP },
] as const satisfies readonly { chave: keyof Preparacao; nome: string; pecas: readonly PecaPrep[] }[]

/** Tem alguma peça fora do original. */
export const temPreparacao = (p: Preparacao | null | undefined): p is Preparacao => !!p && GRUPOS_PREP.some((g) => (p[g.chave] ?? 0) !== 0)

/** A física do carro com a preparação. Sem peça trocada, o próprio `def` (o mesmo objeto). */
export function preparar(def: CarroDef, p: Preparacao | null | undefined): CarroDef {
  if (!temPreparacao(p)) return def
  const motor = MOTORES_PREP[p.motor].fator, cambio = CAMBIOS_PREP[p.cambio].fator, pneu = PNEUS_PREP[p.pneu].fator
  const peso = PESOS_PREP[p.peso].fator, freio = FREIOS_PREP[p.freio].fator
  const kh = p.hibrido ?? 0, dh = DADOS_HIBRIDO[kh] ?? null
  const hibrido: Hibrido | undefined = dh ? { kw: HIBRIDOS_PREP[kh].fator, kj: dh.kj, recupera: dh.recupera } : undefined
  const massa = def.massa * peso + (dh?.kg ?? 0)
  return {
    ...def,
    // o híbrido só entra no id quando tem (os ids de antes dele não mudam)
    id: `${def.id}-prep${p.motor}${p.cambio}${p.pneu}${p.peso}${p.freio}${kh ? `h${kh}` : ""}`,
    mu: def.mu * pneu,
    massa,
    inercia: def.inercia * massa / def.massa,
    ...(hibrido ? { hibrido } : {}),
    freio: def.freio * freio,
    motor: {
      ...def.motor,
      curva: def.motor.curva.map(([r, t]) => [r, t * motor] as const),
      marchas: def.motor.marchas.map((m) => Math.round(m * cambio)),
    },
  }
}

const chave = (idCarro: string) => `autodash_v4_preparacao:${idCarro}`

/** Lê a preparação guardada do carro (sem nada, ou valor estranho: o original). */
export function lerPreparacao(idCarro: string): Preparacao {
  try {
    const bruto = ler(chave(idCarro))
    if (!bruto) return { ...PREPARACAO_ORIGINAL }
    const o = JSON.parse(bruto) as Partial<Record<keyof Preparacao, unknown>>
    const p = { ...PREPARACAO_ORIGINAL }
    for (const g of GRUPOS_PREP) {
      const v = o[g.chave]
      if (typeof v === "number" && Number.isInteger(v) && v >= 0 && v < g.pecas.length) p[g.chave] = v
    }
    return p
  } catch {
    return { ...PREPARACAO_ORIGINAL }
  }
}

/** Guarda a preparação do carro (falha calada: vale só nesta visita). */
export function gravarPreparacao(idCarro: string, p: Preparacao) {
  gravar(chave(idCarro), JSON.stringify(p))
}

export interface Ficha { zeroCem: number; zeroDuzentos: number | null; freio: number }

/**
 * A ficha do carro na garagem: 0–100 e 0–200 km/h no gás todo (câmbio automático, com o controle
 * de tração) e a frenagem de 100 km/h até parar (m), numa reta de asfalto plana.
 */
export function fichaDoCarro(def: CarroDef): Ficha {
  const dt = 1 / HZ, c = novoCarro(def, 0, 0, 0)
  let t = 0, zeroCem = NaN, zeroDuzentos: number | null = null
  while (t < 40) {
    passoCarro(c, { volante: 0, gas: 1, freio: 0, mao: false, ers: true }, ASFALTO, dt)
    t += dt
    const v = velocidade(c) * 3.6
    if (Number.isNaN(zeroCem) && v >= 100) zeroCem = t
    if (v >= 200) { zeroDuzentos = t; break }
  }
  const f = novoCarro(def, 0, 0, 0)
  f.vx = 100 / 3.6
  let x = 0
  for (let k = 0; k < 20 * HZ && velocidade(f) > 0.3; k++) { const x0 = f.x; passoCarro(f, { volante: 0, gas: 0, freio: 1, mao: false }, ASFALTO, dt); x += f.x - x0 }
  return { zeroCem, zeroDuzentos, freio: x }
}
