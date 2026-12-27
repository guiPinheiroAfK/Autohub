// AutoDash V4 — o que o lobby mostra, sem React e sem Three (estudo 03-lobby.md).
//
// A fonte da verdade são as chaves salvas (salvos.ts): o lobby lê, mostra, grava a escolha
// e só então o jogo é criado, que lê as mesmas chaves. As teclas do jogo (X, N, U, O, V, C)
// gravam nas mesmas chaves, então o lobby reflete o que foi trocado dentro da corrida.
import type { RegraDRS } from "./drs"
import { type Acerto } from "./acertos"
import { CARROS, type CarroV4, type Classe, GARAGEM } from "./carros"
import { type Hora, gravarHora, gravarNevoa, lerHora, lerNevoa } from "./hora"
import { type Estacao, type Tempo, gravarEstacao, gravarTempo, lerEstacao, lerTempo } from "./clima"
import { MEDALHAS, MEDALHAS_CLASSE, type Medalha, medalhaDaClasse, metas } from "./medalhas"
import { type NomeAmbiente, PISTAS, type PistaDef, montarPista } from "./pista"
import { lerCampeonato } from "./campeonato"
import { lerCarreira } from "./carreira"
import { lerProgresso } from "./conquistas"
import { lerNotas } from "./escola"
import { type Nivel } from "./ritmo"
import { type PosicaoLargada, type QuantosRivais } from "./rivais"
import { gravarComClassificacao, gravarRegraDRS, lerComClassificacao, lerRegraDRS,
  CHAVE_ACERTO, CHAVE_CAMBIO, CHAVE_CAMERA, CHAVE_CARRO, CHAVE_PISTA, chaveFantasma, chaveRecordeTransito, defDe, gravar, gravarNivelRivais,
  gravarPosicaoLargada, gravarQuantosRivais, gravarTransito, gravarVia, lerVia, type ViaTransito, lerAjudas, gravarAjudas, nivelTc, comNivelTc, type NivelTc, ler, lerAcerto, lerCamera, lerCarro, lerFantasmaSalvo, lerNivelRivais, lerPista, lerPosicaoLargada,
  lerQuantosRivais, lerSequencial, lerComEmbreagem, lerTransito, lerDanoOpcional, gravarDanoOpcional, lerPolicia, gravarPolicia, lerVoltasCorrida, gravarVoltasCorrida, chaveRecordeDrift, chaveRecordeArrancada, gravarDrift, gravarTraseira, lerDrift, lerTraseira, gravarParque, lerParque,
  type PneuLargada, gravarPneuLargada, lerPneuLargada,
  gravarPicape, lerPicape, gravarSafetyCar, lerSafetyCar, gravarCombustivel, lerCombustivel,
} from "./salvos"
import { type VoltasCorrida, tempoCorrida } from "./corrida"
import { type Traseira, lerRecordeDrift } from "./drift"
import { type RecordeArrancada, lerRecordeArrancada } from "./arrancada"
import { PISTA_RODOVIA, lerRecordeTransito } from "./trafego"
import { lerVisual, salvarVisual } from "./visual"

/**
 * O modo escolhido no topo do lobby (dono, 08/12: "o lobby está mais feio… uniu as coisas ruins
 * dos dois"): primeiro o modo, depois só as opções dele. Corrida, Contra o relógio, Drift e
 * Trânsito vêm das chaves de sempre; Arrancada e Tutorial, que não têm chave no jogo, ficam
 * lembrados em `CHAVE_MODO_LOBBY`.
 */
export type ModoLobby = "corrida" | "relogio" | "drift" | "transito" | "arrancada" | "tutorial" | "escola"
export const MODOS_LOBBY: readonly ModoLobby[] = ["corrida", "relogio", "drift", "transito", "arrancada", "tutorial", "escola"]
export const CHAVE_MODO_LOBBY = "autodash_v4_modo_lobby"
/** Os modos que correm numa das pistas do lobby (a arrancada tem a reta dela; o trânsito, a rodovia; o tutorial, o Pátio). */
export const modoNaPista = (m: ModoLobby) => m !== "arrancada" && m !== "tutorial" && m !== "transito" && m !== "escola"

export interface Escolhas {
  modo: ModoLobby
  /** Na Arrancada, a picape no lugar do carro (salvos.ts, CHAVE_PICAPE). */
  picape: boolean
  pista: string; carro: string; acerto: string; rivais: Nivel | null
  /** Modo Trânsito (trafego.ts): manda sobre os rivais. */
  transito: boolean
  /** Dano no Trânsito e no Drift (recorde separado) e a polícia no Trânsito. */
  dano: boolean; policia: boolean
  /** A via do Trânsito: expressa (mão única, no jeito do No Hesi) ou de mão dupla. */
  via: ViaTransito
  /** Modo Drift (drift.ts): também manda sobre os rivais; nunca junto com o Trânsito. */
  drift: boolean
  /** A traseira do acerto de drift. */
  traseira: Traseira
  /** O Drift no Parque de Drift (drift.ts) em vez da pista escolhida. */
  parque: boolean
  /** Onde o jogador larga entre os rivais (rivais.ts). */
  largada: PosicaoLargada
  /** Quantos rivais na pista. */
  quantos: QuantosRivais
  /** Voltas da corrida com classificação (corrida.ts); 0 = sessão livre. */
  voltas: VoltasCorrida
  /** O safety car na corrida com voltas (safetycar.ts). */
  safety: boolean
  /** O combustível na corrida com voltas (carro.ts COMBUSTIVEL). */
  combustivel: boolean
  /** A regra da asa móvel (drs.ts). */
  drs: RegraDRS
  /** A corrida com voltas começa com a classificação (false: direto no grid, na posição de `largada`). */
  classificacao: boolean
  camera: number; sequencial: boolean; embreagem: boolean; pintura: number
  /** Hora do dia e névoa leve (hora.ts): só desenho. */
  hora: Hora; nevoa: boolean
  /** Estação e tempo (clima.ts): a estação só no desenho; chuva e neve mudam a aderência. */
  estacao: Estacao; tempo: Tempo
  /** Pneu de largada da corrida com voltas (pneus.ts). */
  pneu: PneuLargada
  /** Ajudas (salvos.ts, CHAVE_AJUDAS): controle de tração em três níveis, ABS e direção assistida. */
  tc: NivelTc; abs: boolean; contra: boolean
  /** O motor elétrico do híbrido só na tecla (controle.ts HIBRIDO_AUTO; de início, sozinho no gás cheio). */
  hibridoManual: boolean
}

function ajudasDoLobby() {
  const a = lerAjudas()
  return { tc: nivelTc(a), abs: a.abs, contra: a.contra, hibridoManual: !!a.hibridoManual }
}

export function lerEscolhas(): Escolhas {
  const carro = lerCarro(), transito = lerTransito(), drift = lerDrift() && !transito, rivais = lerNivelRivais()
  const salvo = ler(CHAVE_MODO_LOBBY)
  const modo: ModoLobby = salvo === "arrancada" || salvo === "tutorial" || salvo === "escola" ? salvo : transito ? "transito" : drift ? "drift" : rivais ? "corrida" : "relogio"
  return {
    modo,
    picape: lerPicape(), pista: lerPista().id, carro: carro.id, acerto: lerAcerto(carro).id, rivais: lerNivelRivais(), transito: lerTransito(), dano: lerDanoOpcional(), policia: lerPolicia(), via: lerVia(), drift: lerDrift() && !lerTransito(), traseira: lerTraseira(), parque: lerParque(), largada: lerPosicaoLargada(), quantos: lerQuantosRivais(), voltas: lerVoltasCorrida(), safety: lerSafetyCar(), combustivel: lerCombustivel(), drs: lerRegraDRS(), classificacao: lerComClassificacao(),
    camera: lerCamera(), sequencial: lerSequencial(), embreagem: lerComEmbreagem(), pintura: lerVisual(carro.id).pintura,
    hora: lerHora(), nevoa: lerNevoa(), estacao: lerEstacao(), tempo: lerTempo(), pneu: lerPneuLargada(),
    ...ajudasDoLobby(),
  }
}

/** Grava tudo nas chaves que o jogo lê. A pintura é do carro escolhido (visual.ts). */
export function gravarEscolhas(e: Escolhas) {
  gravar(CHAVE_MODO_LOBBY, e.modo)
  gravar(CHAVE_PISTA, e.pista)
  gravar(CHAVE_CARRO, e.carro)
  gravarPicape(e.picape)
  gravar(CHAVE_ACERTO, e.acerto)
  gravarNivelRivais(e.rivais)
  gravarTransito(e.transito)
  gravarVia(e.via)
  gravarDanoOpcional(e.dano)
  gravarPolicia(e.policia)
  gravarDrift(e.drift && !e.transito)
  gravarTraseira(e.traseira)
  gravarParque(e.parque)
  gravarPosicaoLargada(e.largada)
  gravarQuantosRivais(e.quantos)
  gravarVoltasCorrida(e.voltas)
  gravarSafetyCar(e.safety)
  gravarCombustivel(e.combustivel)
  gravarRegraDRS(e.drs)
  gravarComClassificacao(e.classificacao)
  gravar(CHAVE_CAMERA, String(e.camera))
  gravar(CHAVE_CAMBIO, e.embreagem ? "embreagem" : e.sequencial ? "sequencial" : "automatico")
  gravarHora(e.hora)
  gravarNevoa(e.nevoa)
  gravarEstacao(e.estacao)
  gravarTempo(e.tempo)
  gravarPneuLargada(e.pneu)
  gravarAjudas({ ...comNivelTc(lerAjudas(), e.tc), abs: e.abs, contra: e.contra, hibridoManual: !!e.hibridoManual })
  const v = lerVisual(e.carro)
  if (v.pintura !== e.pintura) salvarVisual(e.carro, { ...v, pintura: e.pintura })
}

/** O que muda nas escolhas ao trocar de modo; `nivel` é o dos rivais para a Corrida. */
export function escolherModo(m: ModoLobby, nivel: Nivel): Partial<Escolhas> {
  if (m === "corrida") return { modo: m, rivais: nivel, transito: false, drift: false }
  if (m === "drift") return { modo: m, transito: false, drift: true }
  if (m === "transito") return { modo: m, transito: true, drift: false }
  if (m === "relogio") return { modo: m, rivais: null, transito: false, drift: false }
  return { modo: m }
}

/** O melhor da arrancada do carro (a de fábrica e as asas), ou null. */
export function recordeArrancada(carro: string): RecordeArrancada | null {
  let melhor: RecordeArrancada | null = null
  for (const a of GARAGEM.find((c) => c.id === carro)?.acertos ?? []) {
    const r = lerRecordeArrancada(ler(chaveRecordeArrancada(a.def.id)))
    if (r && (!melhor || r.et < melhor.et)) melhor = r
  }
  return melhor
}

/** As combinações que têm recorde próprio: cada carro em cada asa (`acerto` null na de fábrica). */
export interface Variante { carro: CarroV4; acerto: Acerto | null; idFisica: string; nome: string }
export const VARIANTES: Variante[] = CARROS.flatMap((c): Variante[] =>
  c.acertos.map((a, k) => ({ carro: c, acerto: k ? a : null, idFisica: defDe(c, a).id, nome: k ? `${c.nome} · ${a.nome}` : c.nome })),
)

/** O melhor placar do Trânsito do carro na rodovia (entre as variantes dele), ou null. */
export function recordeTransito(carro: string, via: ViaTransito = "dupla", dano = via === "dupla"): number | null {
  let melhor: number | null = null
  for (const v of VARIANTES) {
    if (v.carro.id !== carro) continue
    const r = lerRecordeTransito(ler(chaveRecordeTransito(PISTA_RODOVIA.id, v.idFisica, via, dano)))
    if (r && (melhor === null || r.pontos > melhor)) melhor = Math.round(r.pontos)
  }
  return melhor
}

/** O melhor placar do Drift do carro nesta pista (entre as variantes dele), ou null. */
export function recordeDrift(pista: string, carro: string, dano = false): number | null {
  let melhor: number | null = null
  for (const v of VARIANTES) {
    if (v.carro.id !== carro) continue
    const r = lerRecordeDrift(ler(chaveRecordeDrift(pista, v.idFisica, dano)))
    if (r && (melhor === null || r.pontos > melhor)) melhor = Math.round(r.pontos)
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

export interface LinhaClasse {
  classe: Classe
  /** Por pista: a melhor volta com qualquer carro da classe, quem fez, a medalha e as metas da classe. */
  pistas: { tempo: number | null; carro: string | null; medalha: Medalha | null; metas: Record<Medalha, number> | null }[]
}

/** O quadro por classe: a melhor volta de cada classe em cada pista contra a meta da classe. */
export function quadroPorClasse(linhas: LinhaRecordes[] = quadroDeRecordes()): LinhaClasse[] {
  return (["rua", "gt", "prototipo"] as const).map((classe) => ({
    classe,
    pistas: PISTAS.map((p, i) => {
      let tempo: number | null = null, carro: string | null = null
      for (const l of linhas) {
        const t = l.tempos[i].tempo
        if (l.variante.carro.classe === classe && t !== null && (tempo === null || t < tempo)) { tempo = t; carro = l.variante.carro.nome }
      }
      return { tempo, carro, medalha: medalhaDaClasse(p.id, classe, tempo), metas: MEDALHAS_CLASSE[p.id]?.[classe] ?? null }
    }),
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

// ---------- a organização do lobby (estudo 20, frente A: "fácil de entender") ----------

/**
 * Os modos em dois grupos, na ordem de `MODOS_LOBBY` (← → anda pelos sete de uma vez): o que
 * corre e o que ensina. Sete numa grade de seis deixava a Escola sozinha numa linha (25/12).
 */
export const GRUPOS_MODOS: readonly { nome: string; modos: readonly ModoLobby[] }[] = [
  { nome: "Corrida rápida", modos: ["corrida", "relogio", "drift", "transito", "arrancada"] },
  { nome: "Aprender", modos: ["tutorial", "escola"] },
]

/**
 * O lugar e a luz de cada ambiente, numa linha (o cartão da pista). `Record` no tipo inteiro:
 * ambiente novo sem texto não compila.
 */
export const NOME_AMBIENTE: Record<NomeAmbiente, string> = {
  dia: "autódromo · dia claro",
  serra: "morro · tarde",
  porto: "rua · noite",
  litoral: "praia · pôr do sol",
  rodovia: "rodovia",
  sertao: "sertão · sol a pino",
  cidade: "cidade · noite",
  quarto: "dentro de casa · autorama",
  subsolo: "garagem coberta · luz de tubo",
  toquio: "tóquio · noite de neon",
}
export const ambienteDe = (p: PistaDef) => NOME_AMBIENTE[p.ambiente ?? "dia"]

/** Colunas das miniaturas de pista: duas fileiras parelhas (10 pistas: 5 + 5; 11 no Drift: 6 + 5), até 8 por fileira. */
export const colunasPistas = (n: number) => (n <= 6 ? Math.max(1, n) : Math.min(8, Math.ceil(n / 2)))

/** A faixa "Primeira vez?" do lobby: fechou uma vez, não volta. */
export const CHAVE_BOAS_VINDAS = "autodash_v4_boas_vindas"

/**
 * Já jogou? Qualquer save conta: o lobby já gravou as escolhas (todo CORRER grava), carreira,
 * copa, nota da escola, conquista ou volta salva. Quem já jogou nunca vê a faixa.
 */
export function jaJogou(): boolean {
  if (ler(CHAVE_MODO_LOBBY) !== null || lerCarreira() || lerCampeonato()) return true
  if (Object.keys(lerNotas()).length || Object.keys(lerProgresso().ganhas).length) return true
  return VARIANTES.some((v) => PISTAS.some((p) => recorde(p.id, v.idFisica) !== null))
}

/** A faixa aparece só na primeira visita, e enquanto não for fechada. */
export const mostrarBoasVindas = () => ler(CHAVE_BOAS_VINDAS) !== "1" && !jaJogou()
export const fecharBoasVindas = () => { gravar(CHAVE_BOAS_VINDAS, "1") }
