// AutoDash V4 — o desenho do carro como dado (estudo 02, passo 1; decisão C2 da consolidação).
//
// Duas coisas separadas: o que a física usa (largura, comprimento, entre-eixos, peso) fica
// em `CarroDef` (carro.ts) e não muda com nada daqui; o desenho (perfil, peças, encaixes,
// cores) fica aqui. `VisualCarro` é a receita que o jogador escolhe e que fica salva; a
// `FormaCarro` é o modelo 3D descrito em números. Sem Three: dá para testar e salvar.
//
// Ainda não há opção nova: a receita padrão reproduz o carro de antes deste arquivo, e a
// única escolha é a pintura (V), que agora mora na receita.

/** Pinturas: cor da carroceria e do detalhe (faixa, asa, retrovisores). */
export const PINTURAS = [
  { nome: "Vermelho corsa", corpo: 0xd11a2a, detalhe: 0x111111 },
  { nome: "Azul pista", corpo: 0x1d5fd6, detalhe: 0xf4f4f4 },
  { nome: "Amarelo", corpo: 0xf2c014, detalhe: 0x111111 },
  { nome: "Verde inglês", corpo: 0x0f5a3a, detalhe: 0xe9d9a8 },
  { nome: "Laranja", corpo: 0xf26b1d, detalhe: 0x1a1a1a },
  { nome: "Branco", corpo: 0xf0f0f0, detalhe: 0xd11a2a },
  { nome: "Preto", corpo: 0x161616, detalhe: 0xf2c014 },
  { nome: "Prata", corpo: 0xa9adb3, detalhe: 0x1d5fd6 },
] as const

/** Cores fixas das peças (as que a pintura não muda). */
export const CORES = {
  vidro: 0x14181f, pneu: 0x161616, aro: 0xc9ccd1, farol: 0xfff6d8, fantasma: 0x7dd3fc, plastico: 0x1b1b1b, escape: 0x8a8f96,
  chama: 0xff8a2a, lanterna: 0x550000, lanternaAcesa: 0xff2222,
} as const

export type Perfil = readonly (readonly [number, number])[]

/**
 * O modelo 3D em números. Perfis: x em fração do comprimento (para a frente), y em metros.
 * Encaixes: x em metros a partir da traseira (`tras`) ou da frente, ou em fração do
 * comprimento a partir do centro do perfil; z em fração da largura da carroceria.
 */
export interface FormaCarro {
  id: string
  perfilCorpo: Perfil
  perfilCabine: Perfil
  /** Largura da carroceria e da cabine (fração das rodas e da carroceria). */
  larguraCorpo: number
  larguraCabine: number
  chanfro: number
  chanfroCabine: number
  /** Raio e largura do pneu (m), raio do aro (fração do pneu), quantos raios. */
  roda: { raio: number; largura: number; aro: number; raios: number }
  /** Para-lama: folga sobre o pneu (m) e esticada no comprimento. */
  paraLama: { folga: number; estica: number }
  faixa: { comprimento: number; x: number; y: number; largura: number; inclina: number } | null
  asa: { x: number; y: number; corda: number; envergadura: number; suporteZ: number } | null
  saia: boolean
  difusor: boolean
  farol: { y: number; z: number }
  lanterna: { y: number; z: number; barra: number }
  escape: { y: number; z: number }
  retrovisor: { x: number; y: number; z: number }
}

/** O cupê de hoje: frente baixa em cunha, teto em fastback, asa sobre dois suportes. */
export const CUPE: FormaCarro = {
  id: "cupe",
  perfilCorpo: [
    [0.5, 0.32], [0.5, 0.48], [0.44, 0.6], [0.3, 0.7], [0.12, 0.78], // capô
    [-0.3, 0.84], [-0.45, 0.86], [-0.5, 0.76], [-0.5, 0.42], [-0.47, 0.3], // traseira
  ],
  perfilCabine: [[0.12, 0.78], [-0.02, 1.2], [-0.22, 1.24], [-0.42, 0.88], [-0.3, 0.84]],
  larguraCorpo: 0.84,
  larguraCabine: 0.86,
  chanfro: 0.08,
  chanfroCabine: 0.06,
  roda: { raio: 0.34, largura: 0.3, aro: 0.68, raios: 5 },
  paraLama: { folga: 0.1, estica: 1.15 },
  faixa: { comprimento: 0.42, x: 0.22, y: 0.765, largura: 0.32, inclina: -0.19 },
  asa: { x: 0.25, y: 1.14, corda: 0.36, envergadura: 0.94, suporteZ: 0.26 },
  saia: true,
  difusor: true,
  farol: { y: 0.55, z: 0.36 },
  lanterna: { y: 0.7, z: 0.36, barra: 0.4 },
  escape: { y: 0.36, z: 0.36 * 0.55 },
  retrovisor: { x: 0.06, y: 0.98, z: 0.55 },
}

export const FORMAS: readonly FormaCarro[] = [CUPE]

/** A receita: o que o jogador escolheu para um carro. Pequena, só índices e ids. */
export interface VisualCarro {
  forma: string
  pintura: number
}

export const VISUAL_PADRAO: Readonly<VisualCarro> = { forma: CUPE.id, pintura: 0 }

/** Carro de hoje (o CARCARÁ de `carros.ts`); a receita é guardada pelo id do carro, não do acerto. */
export const ID_CARRO_PADRAO = "carcara"

export const formaDe = (v: VisualCarro): FormaCarro => FORMAS.find((f) => f.id === v.forma) ?? CUPE
export const pinturaDe = (v: VisualCarro) => PINTURAS[((v.pintura % PINTURAS.length) + PINTURAS.length) % PINTURAS.length]

/** Lê uma receita de qualquer coisa: campo ausente ou fora da faixa vira o padrão. */
export function normalizarVisual(x: unknown): VisualCarro {
  const o = (x && typeof x === "object" ? x : {}) as Partial<Record<keyof VisualCarro, unknown>>
  const forma = typeof o.forma === "string" && FORMAS.some((f) => f.id === o.forma) ? o.forma : VISUAL_PADRAO.forma
  const n = o.pintura
  const pintura = typeof n === "number" && Number.isInteger(n) && n >= 0 && n < PINTURAS.length ? n : VISUAL_PADRAO.pintura
  return { forma, pintura }
}

// ---------- onde fica salvo ----------
// Um objeto só para todos os carros: { v: 1, carros: { [idCarro]: VisualCarro } }.
// A chave antiga (só o índice da pintura) é lida uma vez, quando a nova ainda não existe.
// Até 05/12 a receita ia para "autodash_v4_carro", a mesma chave do carro escolhido
// (salvos.ts): trocar a pintura apagava o carro, e trocar o carro apagava as pinturas. A
// chave agora é própria; a receita que estiver na chave dividida ainda é lida uma vez.
export const CHAVE_VISUAL = "autodash_v4_visual"
export const CHAVE_VISUAL_DIVIDIDA = "autodash_v4_carro"
export const CHAVE_PINTURA_ANTIGA = "autodash_v4_pintura"

type Armazem = Pick<Storage, "getItem" | "setItem">
interface Salvo { v: 1; carros: Record<string, VisualCarro> }

function armazemPadrao(): Armazem | null {
  try { return globalThis.localStorage ?? null } catch { return null }
}

function lerTudo(a: Armazem): Salvo {
  let bruto: unknown = null
  try { const t = a.getItem(CHAVE_VISUAL) ?? a.getItem(CHAVE_VISUAL_DIVIDIDA); bruto = t ? JSON.parse(t) : null } catch { bruto = null }
  const carros: Record<string, VisualCarro> = {}
  const c = (bruto as { carros?: unknown } | null)?.carros
  if (c && typeof c === "object") for (const [id, v] of Object.entries(c)) carros[id] = normalizarVisual(v)
  return { v: 1, carros }
}

/** A receita salva do carro `idCarro` (ou o padrão, com a pintura antiga se houver). */
export function lerVisual(idCarro = ID_CARRO_PADRAO, a: Armazem | null = armazemPadrao()): VisualCarro {
  if (!a) return { ...VISUAL_PADRAO }
  const salvo = lerTudo(a).carros[idCarro]
  if (salvo) return salvo
  let antiga: string | null = null
  try { antiga = a.getItem(CHAVE_PINTURA_ANTIGA) } catch { /* sem armazém */ }
  return normalizarVisual({ ...VISUAL_PADRAO, pintura: antiga === null ? undefined : Number(antiga) })
}

/** Guarda a receita do carro `idCarro` sem mexer na dos outros. Falha calada (vale só nesta visita). */
export function salvarVisual(idCarro: string, v: VisualCarro, a: Armazem | null = armazemPadrao()) {
  if (!a) return
  try {
    const tudo = lerTudo(a)
    tudo.carros[idCarro] = normalizarVisual(v)
    a.setItem(CHAVE_VISUAL, JSON.stringify(tudo))
  } catch { /* cheio ou bloqueado */ }
}
