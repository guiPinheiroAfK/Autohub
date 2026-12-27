// AutoDash V4 — a preparação mecânica (dono, 23/12: "kit estética vdd, isso também conta com
// modificações mecânicas a mais no carro"). Cinco grupos de peças, cada um um multiplicador
// sobre a física de fábrica do carro (com a asa escolhida):
// - motor: o torque em toda a curva (remap, escape, turbo maior);
// - câmbio: as marchas mais curtas (aceleram mais, máxima menor) ou mais longas;
// - pneus: a aderência de pico (`mu`);
// - peso: a massa e a inércia (o alívio tira banco, forro e vidro);
// - freios: a força máxima de freio;
// - híbrido: o motor elétrico e a bateria (carro.ts, `Hibrido`), mais o peso deles.
// E os de 24/12 (dono: "quero mais modificações estéticas, mecânicas, tudo, quero outro nível"):
// - turbo/compressor: mais torque no alto, com o atraso do turbo (motor.ts, `Turbo`);
// - suspensão: a altura (o centro de massa) e a rigidez (o `equilibrio`), e a rolagem e o pulo
//   na zebra que o desenho lê (`CarroDef.suspensao`);
// - diferencial: aberto, autoblocante ou travado (carro.ts, `diferencialTravado`);
// - embreagem e volante do motor: troca mais curta e o giro que sobe e cai mais rápido;
// - aerodinâmica: o splitter e o difusor (`cla`, `cda` e o equilíbrio da pressão);
// - nitro: a garrafa, com botão próprio (nitro.ts).
// Tudo no "Original" é o carro de sempre, número por número (a física calibrada não muda).
// Com alguma peça trocada o `id` de física ganha um sufixo: recordes, fantasmas, telemetria e o
// recorde da arrancada ficam separados dos do carro original. Na sala ao vivo e no desafio vale o
// carro original (jogo.ts, `defDoCarro`): ali todos correm no mesmo pé.
import { ASFALTO, type CarroDef, type Hibrido, HZ, novoCarro, passoCarro, velocidade } from "./carro"
import { DE_FABRICA, type Durabilidade, FREIO_GASTO, MOTOR_GASTO } from "./dano"
import { type MotorDef, type Turbo } from "./motor"
import { type Nitro } from "./nitro"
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
/**
 * Chassi e peso: fator da massa e da inércia. Estudo 22 (dono, 26/12: "sacrifica um chassi mais
 * duradouro"): com o dano ligado, o alívio amassa mais em cada batida e quebra antes; a gaiola pesa
 * e protege (`DADOS_LATARIA`).
 */
export const PESOS_PREP: readonly PecaPrep[] = [
  peca("original", "Original", "o peso e a lataria de fábrica", 1),
  peca("alivio", "Alívio", "sem banco de trás e forro: -5% de peso; a lataria amassa 20% mais", 0.95),
  peca("pelado", "Pelado", "bancos concha, vidro de policarbonato: -10% de peso; a lataria amassa 45% mais e quebra antes", 0.9),
  peca("gaiola", "Gaiola", "gaiola de aço soldada e reforços: +4% de peso; a lataria amassa 35% menos", 1.04),
]
/** Quanto cada batida amassa (dano.ts `Durabilidade.lataria`), na ordem de `PESOS_PREP`. */
export const DADOS_LATARIA: readonly number[] = [1, 1.2, 1.45, 0.65]
/**
 * Freios: fator da força máxima. O texto diz o medido (estudo 20, frente D): o ABS para no que o
 * pneu aguenta, então de 100 a 0 km/h o freio de fábrica já chega ao limite e nenhum encurta
 * (≤0,1 m em todos os carros); só no alto, com a asa apertando o pneu, sobra força: de 200 a
 * 80 km/h o Esportivo encurta de 0,3% (ESTRELA) a 3,3% (ONI 77,5 → 74,9 m) e o Corrida quase nada
 * a mais (ONI 73,9 m, o que mais ganha: 4,6%, ~1 m além do Esportivo; CARCARÁ 69,3 → 67,2 → 66,5 m).
 * Sem ABS, mais força trava mais cedo e freia mais longe.
 * Estudo 22 (dono, 26/12: "4 voltas incríveis e 4 voltas com freio 50%"): com o dano ligado o freio
 * gasta e esquenta (dano.ts FREIO_GASTO; a resistência de cada um em `DADOS_FREIO`). O de fábrica e o
 * Esportivo aguentam a prova; o Corrida aguenta o calor e gasta mais; o Leve tira peso e freia mais,
 * mas o disco fino esquenta e a pastilha acaba em poucas voltas.
 */
export const FREIOS_PREP: readonly PecaPrep[] = [
  peca("original", "Original", "o freio de fábrica: dura a prova inteira", 1),
  peca("esportivo", "Esportivo", "pastilha e disco maiores (+8% de força): de 200 a 80 km/h freia até 3,5% mais curto; de 100 a 0, igual (o pneu é o limite)", 1.08),
  peca("corrida", "Corrida", "pinças de seis pistões (+15% de força): de 200 a 80 km/h até 5% mais curto, quase nada além do Esportivo; de 100 a 0, igual; sem ABS trava mais cedo. A pastilha de corrida aguenta o calor, mas gasta o dobro", 1.15),
  peca("leve", "Leve de corrida", "disco fino e pinças de alumínio (+18% de força, -9 kg): esquenta rápido e a pastilha acaba em poucas voltas", 1.18),
]
/**
 * A resistência de cada freio (dano.ts `Durabilidade`), na ordem de `FREIOS_PREP`: a vida da pastilha
 * (J/kg de freada), onde ela cede (°C), o disco (kg) e o peso a mais (kg) da peça.
 */
export const DADOS_FREIO: readonly { pastilha: number; fading: number; disco: number; kg: number }[] = [
  { pastilha: DE_FABRICA.pastilha, fading: DE_FABRICA.fading, disco: DE_FABRICA.disco, kg: 0 },
  { pastilha: 300_000, fading: 680, disco: 7, kg: 0 },
  { pastilha: 150_000, fading: 780, disco: 6.5, kg: 0 },
  { pastilha: 45_000, fading: 600, disco: 4, kg: -9 },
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

/**
 * Turbo e compressor: quanto o torque cresce no alto (`fator`, a fração a mais no fim da faixa de
 * giro; embaixo, nada) e, nos de turbina, o atraso. O compressor vai na correia: sem atraso, ganha
 * menos. No carro aspirado a turbina entra com o motor de compressão mais baixa (vazia, o torque
 * do alto fica o de fábrica; embaixo, um pouco menos). No carro que já é turbo, a turbina maior
 * enche mais tarde e demora mais (`DADOS_TURBO`).
 */
export const TURBOS_PREP: readonly PecaPrep[] = [
  peca("original", "Original", "a admissão de fábrica", 0),
  peca("compressor", "Compressor", "compressor na correia: +8% de torque no alto, sem atraso", 0.08),
  peca("medio", "Turbo médio", "+14% de torque no alto; a turbina demora um pouco a encher", 0.14),
  peca("grande", "Turbo grande", "+24% de torque no alto; enche tarde e devagar (o atraso)", 0.24),
]
/**
 * A turbina de cada peça (na ordem de `TURBOS_PREP`; null: sem turbina). No aspirado: o atraso (s)
 * e onde enche (fração do corte). No turbo de fábrica: quanto o atraso cresce e quantos rpm a
 * mais ela leva para começar a encher.
 */
export const DADOS_TURBO: readonly ({ atraso: number; entra: number; atrasoMais: number; entraMais: number } | null)[] = [
  null, null,
  { atraso: 0.45, entra: 0.36, atrasoMais: 1.25, entraMais: 300 },
  { atraso: 0.8, entra: 0.46, atrasoMais: 1.7, entraMais: 700 },
]
/** O ganho do turbo começa em `de` do corte e chega inteiro em `ate` (o "torque no alto"). */
export const FAIXA_TURBO = { de: 0.35, ate: 0.85 }

/** Suspensão (`fator`: a altura do centro de massa). Os outros números em `DADOS_SUSPENSAO`. */
export const SUSPENSOES_PREP: readonly PecaPrep[] = [
  peca("original", "Original", "a suspensão de fábrica", 1),
  peca("esportiva", "Esportiva", "molas curtas, 20 mm mais baixa: rola 20% menos, um pouco mais dura", 0.95),
  peca("coilover", "Coilover de pista", "40 mm mais baixa e dura: quase não rola, sai de frente e pula mais na zebra", 0.9),
  peca("drift", "Drift", "traseira macia e solta: gira mais, escapa mais", 0.96),
]
/** O equilíbrio (fator da aderência de trás ÷ frente), a rolagem e o pulo na zebra (só desenho). */
export const DADOS_SUSPENSAO: readonly { equilibrio: number; rolagem: number; pulo: number }[] = [
  { equilibrio: 1, rolagem: 1, pulo: 1 },
  { equilibrio: 1.01, rolagem: 0.8, pulo: 1.15 },
  { equilibrio: 1.03, rolagem: 0.55, pulo: 1.45 },
  { equilibrio: 0.93, rolagem: 0.9, pulo: 1.1 },
]

/** Diferencial: a peça escolhida (o `fator` não conta: o tipo está no id). */
export const DIFERENCIAIS_PREP: readonly PecaPrep[] = [
  peca("original", "Original", "o diferencial de fábrica (autoblocante na maioria; aberto no FAÍSCA)", 0),
  peca("aberto", "Aberto", "a roda de dentro patina na saída da curva: empurra menos, mais fácil", 1),
  peca("autoblocante", "Autoblocante", "leva a força às duas rodas: sai da curva colado", 2),
  peca("travado", "Travado", "as duas rodas sempre juntas: resiste a virar no pé leve e segura o drift", 3),
]

/** Embreagem e volante do motor (`fator`: o tempo da troca). O volante em `DADOS_EMBREAGEM`. */
export const EMBREAGENS_PREP: readonly PecaPrep[] = [
  peca("original", "Original", "a embreagem e o volante de fábrica", 1),
  peca("ceramica", "Cerâmica", "troca 20% mais curta; o volante 20% mais leve: o giro sobe mais rápido", 0.8),
  peca("corrida", "Volante leve de corrida", "troca 40% mais curta; o giro sobe quase o dobro mais rápido (o tranco da embreagem fica menor)", 0.6),
]
/** A inércia do volante do motor (fração da de fábrica), na ordem de `EMBREAGENS_PREP`. */
export const DADOS_EMBREAGEM: readonly number[] = [1, 0.8, 0.55]

/** Aerodinâmica (`fator`: o da pressão, `cla`). O arrasto e o equilíbrio em `DADOS_AERO`. */
export const AEROS_PREP: readonly PecaPrep[] = [
  peca("original", "Original", "a carroceria de fábrica (com a asa do acerto)", 1),
  peca("splitter", "Splitter", "lâmina na frente: +6% de pressão, mais na frente (vira mais na entrada)", 1.06),
  peca("difusor", "Difusor", "difusor atrás: +8% de pressão quase sem arrasto, mais atrás (estável)", 1.08),
  peca("kit", "Splitter e difusor", "os dois: +14% de pressão, +1,5% de arrasto", 1.14),
]
/** O fator do arrasto e a fração da pressão que vai para a frente (somada), como em `AEROS_PREP`. */
export const DADOS_AERO: readonly { cda: number; frente: number }[] = [
  { cda: 1, frente: 0 }, { cda: 1.01, frente: 0.03 }, { cda: 1.0, frente: -0.025 }, { cda: 1.015, frente: 0.005 },
]

/** Nitro (NFS; `fator`: os segundos da garrafa). O resto em `DADOS_NITRO` (nitro.ts usa). */
export const NITROS_PREP: readonly PecaPrep[] = [
  peca("original", "Sem nitro", "nada na mala", 0),
  peca("pequena", "Garrafa de 5 s", "+40% de potência por 5 s; enche a cada volta: +8 kg", 5),
  peca("grande", "Garrafa de 9 s", "+40% de potência por 9 s; enche a cada volta: +14 kg", 9),
  peca("recarga", "Recarregável", "+30% por 4 s; recarrega andando, mais rápido de lado e no vácuo: +10 kg", 4),
]
/**
 * Quanto cada peça faz o motor gastar (dano.ts `Durabilidade.motor`; o carro multiplica as três):
 * o motor preparado, o turbo e a garrafa de nitro (que ainda gasta 3× com ele aberto: MOTOR_GASTO).
 */
export const GASTO_MOTOR: readonly number[] = [1, 1.6, 2.8, 5]
export const GASTO_TURBO: readonly number[] = [1, 1.2, 1.8, 3]
export const GASTO_NITRO: readonly number[] = [1, 1.1, 1.2, 1.1]

/** A garrafa de cada peça e o peso dela (kg), na ordem de `NITROS_PREP`. */
export const DADOS_NITRO: readonly ({ nitro: Nitro; kg: number } | null)[] = [
  null,
  { nitro: { carga: 5, ganho: 0.4, modo: "volta" }, kg: 8 },
  { nitro: { carga: 9, ganho: 0.4, modo: "volta" }, kg: 14 },
  { nitro: { carga: 4, ganho: 0.3, modo: "recarga", recarga: 0.08, drift: 0.35, vacuo: 0.3 }, kg: 10 },
]

export interface Preparacao {
  motor: number; cambio: number; pneu: number; peso: number; freio: number; hibrido?: number
  /** Os grupos de 24/12 (sem dizer, o original): o índice em cada lista acima. */
  turbo?: number; suspensao?: number; diferencial?: number; embreagem?: number; aero?: number; nitro?: number
  /** O acerto fino (AJUSTES_FINOS): passos de −`max` a +`max`, 0 o de fábrica. */
  asaFina?: number; freioFrente?: number; balanco?: number; pressao?: number
}

/**
 * O acerto fino da Mecânica (pacote do carro, 24/12): de graça, em passos pequenos em volta do
 * de fábrica, por cima da asa escolhida no acerto. `por` é quanto cada passo mexe.
 *  - asa: mais pressão (cla) e um pouco mais de arrasto (cda);
 *  - freio: a fração do freio na dianteira (mais na frente trava a frente; menos solta a traseira);
 *  - balanço: a aderência de trás ÷ da frente (mais, sai de frente e é mais fácil; menos, gira mais);
 *  - pressão do pneu: mais baixa agarra um pouco mais e gasta (e esquenta) mais rápido.
 */
export const AJUSTES_FINOS = [
  { chave: "asaFina", nome: "Asa (ajuste)", max: 3, por: { cla: 0.06, cda: 0.025 }, dica: (s: number) => (s > 0 ? "Mais pressão nas curvas, menos final de reta" : s < 0 ? "Mais final de reta, menos pressão" : "A asa do acerto escolhido") },
  { chave: "freioFrente", nome: "Freio na frente", max: 3, por: { fracao: 0.02 }, dica: (s: number) => (s > 0 ? "Freia mais na frente: estável, mas trava a dianteira" : s < 0 ? "Mais atrás: o carro gira freando" : "O balanço de fábrica") },
  { chave: "balanco", nome: "Balanço", max: 3, por: { equilibrio: 0.025 }, dica: (s: number) => (s > 0 ? "Barra mais dura na frente: sai de frente, fácil de segurar" : s < 0 ? "Mais solto atrás: vira mais e escapa mais" : "A suspensão de fábrica") },
  { chave: "pressao", nome: "Pressão do pneu", max: 2, por: { mu: 0.008, gasta: 0.12 }, dica: (s: number) => (s < 0 ? "Mais baixa: agarra mais, gasta e esquenta mais" : s > 0 ? "Mais alta: gasta menos, agarra menos" : "A pressão de fábrica") },
] as const satisfies readonly { chave: keyof Preparacao; nome: string; max: number; por: Record<string, number>; dica: (s: number) => string }[]

const passo = (p: Preparacao, k: (typeof AJUSTES_FINOS)[number]["chave"]) => p[k] ?? 0
const temAjuste = (p: Preparacao) => AJUSTES_FINOS.some((a) => passo(p, a.chave) !== 0)
export const PREPARACAO_ORIGINAL: Readonly<Preparacao> = { motor: 0, cambio: 0, pneu: 0, peso: 0, freio: 0, hibrido: 0 }

/** Os grupos na ordem da garagem. */
export const GRUPOS_PREP = [
  { chave: "motor", nome: "Motor", pecas: MOTORES_PREP },
  { chave: "cambio", nome: "Câmbio", pecas: CAMBIOS_PREP },
  { chave: "pneu", nome: "Pneus", pecas: PNEUS_PREP },
  { chave: "peso", nome: "Chassi e peso", pecas: PESOS_PREP },
  { chave: "freio", nome: "Freios", pecas: FREIOS_PREP },
  { chave: "hibrido", nome: "Híbrido", pecas: HIBRIDOS_PREP },
  { chave: "turbo", nome: "Turbo", pecas: TURBOS_PREP },
  { chave: "suspensao", nome: "Suspensão", pecas: SUSPENSOES_PREP },
  { chave: "diferencial", nome: "Diferencial", pecas: DIFERENCIAIS_PREP },
  { chave: "embreagem", nome: "Embreagem", pecas: EMBREAGENS_PREP },
  { chave: "aero", nome: "Aerodinâmica", pecas: AEROS_PREP },
  { chave: "nitro", nome: "Nitro", pecas: NITROS_PREP },
] as const satisfies readonly { chave: keyof Preparacao; nome: string; pecas: readonly PecaPrep[] }[]

/** A chave de um grupo de peças (as que se compram na carreira). */
export type GrupoPrep = (typeof GRUPOS_PREP)[number]["chave"]

/** Tem alguma peça fora do original. */
export const temPreparacao = (p: Preparacao | null | undefined): p is Preparacao => !!p && (GRUPOS_PREP.some((g) => (p[g.chave] ?? 0) !== 0) || temAjuste(p))

/** 0..1 com começo e fim macios. */
const suave = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t) }

/** O motor com o turbo ou o compressor da peça `k` (TURBOS_PREP); 0: o próprio motor. */
export function comTurbo(m: MotorDef, k: number): MotorDef {
  const ganho = TURBOS_PREP[k]?.fator ?? 0, dt = DADOS_TURBO[k] ?? null
  if (!ganho) return m
  const de = FAIXA_TURBO.de * m.rpmCorte, faixa = (FAIXA_TURBO.ate - FAIXA_TURBO.de) * m.rpmCorte
  const curva = m.curva.map(([r, t]) => [r, t * (1 + ganho * suave((r - de) / faixa))] as const)
  if (!dt) return { ...m, curva }
  // aspirado: vazia, a turbina deixa o alto como o de fábrica (a compressão mais baixa tira embaixo)
  const turbo: Turbo = m.turbo
    ? { ...m.turbo, atraso: m.turbo.atraso * dt.atrasoMais, entra: m.turbo.entra + dt.entraMais }
    : { atraso: dt.atraso, minimo: 1 / (1 + ganho), entra: Math.round(dt.entra * m.rpmCorte) }
  return { ...m, curva, turbo }
}

/** Tira o nitro da preparação (a carreira, fora do evento que deixa: jogo.ts, `defDoCarro`). */
export const semNitro = (p: Preparacao): Preparacao => (p.nitro ? { ...p, nitro: 0 } : p)

/** A física do carro com a preparação. Sem peça trocada, o próprio `def` (o mesmo objeto). */
export function preparar(def: CarroDef, p: Preparacao | null | undefined): CarroDef {
  if (!temPreparacao(p)) return def
  const motor = MOTORES_PREP[p.motor].fator, cambio = CAMBIOS_PREP[p.cambio].fator, pneu = PNEUS_PREP[p.pneu].fator
  const peso = PESOS_PREP[p.peso].fator, freio = FREIOS_PREP[p.freio].fator
  const kh = p.hibrido ?? 0, dh = DADOS_HIBRIDO[kh] ?? null
  const hibrido: Hibrido | undefined = dh ? { kw: HIBRIDOS_PREP[kh].fator, kj: dh.kj, recupera: dh.recupera } : undefined
  // os grupos de 24/12: cada um só entra no id (e na física) quando mexido
  const kt = p.turbo ?? 0, ks = p.suspensao ?? 0, kd = p.diferencial ?? 0, ke = p.embreagem ?? 0, ka = p.aero ?? 0, kn = p.nitro ?? 0
  const ds = DADOS_SUSPENSAO[ks] ?? DADOS_SUSPENSAO[0], da = DADOS_AERO[ka] ?? DADOS_AERO[0], dn = DADOS_NITRO[kn] ?? null
  // o freio leve tira peso (DADOS_FREIO; os outros, 0 kg: andam como antes)
  const massa = def.massa * peso + (dh?.kg ?? 0) + (dn?.kg ?? 0) + (DADOS_FREIO[p.freio]?.kg ?? 0)
  const [A, F, B, P] = AJUSTES_FINOS, sa = passo(p, "asaFina"), sf = passo(p, "freioFrente"), sb = passo(p, "balanco"), sp = passo(p, "pressao")
  // o acerto fino entra no id só quando mexido (+3: sem sinal no id)
  const fino = temAjuste(p) ? `f${sa + 3}${sf + 3}${sb + 3}${sp + 3}` : ""
  const novos = `${kt ? `t${kt}` : ""}${ks ? `s${ks}` : ""}${kd ? `d${kd}` : ""}${ke ? `e${ke}` : ""}${ka ? `a${ka}` : ""}${kn ? `n${kn}` : ""}`
  const base = comTurbo(def.motor, kt)
  const volante = DADOS_EMBREAGEM[ke] ?? 1, dif = DIFERENCIAIS_PREP[kd]?.id ?? "original"
  return {
    ...def,
    // o híbrido só entra no id quando tem (os ids de antes dele não mudam)
    id: `${def.id}-prep${p.motor}${p.cambio}${p.pneu}${p.peso}${p.freio}${kh ? `h${kh}` : ""}${novos}${fino}`,
    mu: def.mu * pneu * (1 - P.por.mu * sp),
    cla: def.cla * (1 + A.por.cla * sa) * AEROS_PREP[ka].fator, cda: def.cda * (1 + A.por.cda * sa) * da.cda,
    ...(ka ? { aeroFrente: Math.min(0.6, Math.max(0.3, def.aeroFrente + da.frente)) } : {}),
    freioFrente: Math.min(0.85, Math.max(0.45, def.freioFrente + F.por.fracao * sf)),
    equilibrio: def.equilibrio * (1 + B.por.equilibrio * sb) * ds.equilibrio,
    ...(ks ? { altura: def.altura * SUSPENSOES_PREP[ks].fator, suspensao: { rolagem: ds.rolagem, pulo: ds.pulo } } : {}),
    ...(dif === "aberto" ? { diferencial: "aberto" as const, diferencialTravado: false }
      : dif === "autoblocante" ? { diferencial: "autoblocante" as const, diferencialTravado: false }
        : dif === "travado" ? { diferencial: "autoblocante" as const, diferencialTravado: true } : {}),
    ...(sp ? { gastaPneu: (def.gastaPneu ?? 1) * (1 - P.por.gasta * sp) } : {}),
    massa,
    inercia: def.inercia * massa / def.massa,
    ...(hibrido ? { hibrido } : {}),
    ...(dn ? { nitro: dn.nitro } : {}),
    // a resistência (estudo 22): só com o dano ligado; com tudo de fábrica, nem entra
    ...(duraDeFabrica(p) ? {} : { durabilidade: durabilidadeDa(p) }),
    freio: def.freio * freio,
    motor: {
      ...base,
      curva: base.curva.map(([r, t]) => [r, t * motor] as const),
      marchas: base.marchas.map((m) => Math.round(m * cambio)),
      ...(ke ? { troca: base.troca * EMBREAGENS_PREP[ke].fator, volante } : {}),
    },
  }
}

/** Só peças que gastam como as de fábrica (freio, motor, turbo, nitro e chassi originais). */
const duraDeFabrica = (p: Preparacao) => !p.freio && !p.motor && !p.peso && !(p.turbo ?? 0) && !(p.nitro ?? 0)

/** A resistência das peças da preparação (dano.ts `Durabilidade`). */
export function durabilidadeDa(p: Preparacao): Durabilidade {
  const f = DADOS_FREIO[p.freio] ?? DADOS_FREIO[0]
  return {
    pastilha: f.pastilha, fading: f.fading, disco: f.disco,
    motor: (GASTO_MOTOR[p.motor] ?? 1) * (GASTO_TURBO[p.turbo ?? 0] ?? 1) * (GASTO_NITRO[p.nitro ?? 0] ?? 1),
    lataria: DADOS_LATARIA[p.peso] ?? 1,
  }
}

/**
 * A volta de referência do "dura ~N voltas" da Garagem (estudo 22, resistencia.test.ts): 1min30
 * de pista, com ~70 J/kg de freada e ~0,55 s de carga plena do motor por segundo (o piloto de teste
 * nas pistas, carros da Rua e GT: 47 a 89 J/kg/s e 0,37 a 0,62).
 */
export const VOLTA_REFERENCIA = { s: 90, freada: 70 * 90, carga: 0.55 * 90 }

/**
 * O que a Garagem diz da duração da peça (estudo 22): voltas de freio inteiro e de motor sem perder
 * força numa volta de 1min30 (`VOLTA_REFERENCIA`), e quanto a lataria amassa. Texto curto; null
 * quando dura como a de fábrica.
 */
export function duracaoDaPeca(grupo: GrupoPrep, k: number): { t: string; bom: boolean } | null {
  if (!k) return null
  const base: Preparacao = { ...PREPARACAO_ORIGINAL, [grupo]: k }, d = durabilidadeDa(base)
  if (grupo === "freio") {
    const voltas = (1 - FREIO_GASTO.forte) * d.pastilha / VOLTA_REFERENCIA.freada
    const forca = `freia +${Math.round((FREIOS_PREP[k].fator - 1) * 100)}%`
    return { t: voltas >= 20 ? `${forca} · dura a prova (forte por ~${Math.round(voltas)} voltas)` : `${forca} · forte por ~${Math.max(1, Math.round(voltas))} voltas, depois cede`, bom: voltas >= 20 }
  }
  if (grupo === "motor" || grupo === "turbo" || grupo === "nitro") {
    // voltas até perder 5% da força (fatorDoMotor) e até quebrar, só com esta peça
    const M = MOTOR_GASTO, porVolta = M.gasta * d.motor * VOLTA_REFERENCIA.carga
    const cinco = M.amaciado * (1 - Math.pow(0.05 / M.perde, 1 / 1.2))
    const perde = (1 - cinco) / porVolta, quebra = 1 / porVolta
    if (perde >= 30) return null
    return { t: `motor gasta ${d.motor.toFixed(1).replace(".", ",")}×: −5% de força em ~${Math.max(1, Math.round(perde))} voltas, quebra em ~${Math.round(quebra)}`, bom: false }
  }
  if (grupo === "peso") {
    const l = d.lataria
    return l === 1 ? null : { t: `lataria ${l > 1 ? "+" : "−"}${Math.round(Math.abs(l - 1) * 100)}% de dano por batida`, bom: l < 1 }
  }
  return null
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
    for (const a of AJUSTES_FINOS) {
      const v = o[a.chave]
      if (typeof v === "number" && Number.isInteger(v) && Math.abs(v) <= a.max) p[a.chave] = v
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
 * de tração, o híbrido e o nitro usados) e a frenagem de 100 km/h até parar (m), numa reta de asfalto plana.
 */
export function fichaDoCarro(def: CarroDef): Ficha {
  const dt = 1 / HZ, c = novoCarro(def, 0, 0, 0)
  let t = 0, zeroCem = NaN, zeroDuzentos: number | null = null
  while (t < 40) {
    passoCarro(c, { volante: 0, gas: 1, freio: 0, mao: false, ers: true, nitro: true }, ASFALTO, dt)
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
