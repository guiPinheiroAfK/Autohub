// AutoDash V4 — o efeito de cada peça medido (estudo 19, frente 4, etapa 2: a aba Mecânica mostra
// "Δ torque, Δ 0–100, Δ máxima, Δ volta", medido, não chutado). Cada peça é medida sozinha no
// carro de fábrica, contra o próprio carro de fábrica: o número não muda com as outras peças e
// fica guardado por id de física (cada preparação tem o seu, preparacao.ts).
// - rápido (~40 ms por carro no Node): a ficha (0–100, 0–200, frenagem de 100 a 0), a frenagem de
//   200 a 80 (onde os freios fazem diferença: preparacao.ts, FREIOS_PREP), a máxima no plano e o
//   pico do dinamômetro (bancada.ts);
// - lento (~75 ms): uma volta do piloto no Autódromo de Teste, a 92% (o mesmo piloto dos testes
//   de pista), saindo 40 m antes da linha e apertando o nitro no pé no fundo.
// Estudo 20, frente D: a medida sai do clique. A tela pede (`pedirMedidas`) e lê o que já está
// guardado (`efeitoGuardado`, `voltaGuardada`); a conta roda em fatias de poucos ms nos intervalos
// do navegador (requestIdleCallback, ou setTimeout), uma medida por vez, e avisa quem assina
// (`assinarMedidas`) quando cada uma fica pronta. As funções diretas (`medirRapido`,
// `medirVolta`, `efeitoDaPeca`) seguem para os testes e quem precisa do número na hora.
import { ASFALTO, type CarroDef, type Comando, HZ, novoCarro, passoCarro, velocidade } from "./carro"
import { medirDino } from "./bancada"
import { linhaDeCorrida, perfil, type Trajeto } from "./linha"
import { novoMundo, passoMundo, resgatar } from "./mundo"
import { encherNitro } from "./nitro"
import { comandar } from "./piloto"
import { PISTA_TESTE, type Pista, montarPista } from "./pista"
import { GRUPOS_PREP, type GrupoPrep, PREPARACAO_ORIGINAL, preparar } from "./preparacao"

export interface MedidaRapida {
  zeroCem: number; zeroDuzentos: number | null; freio: number
  /** m de 200 a 80 km/h no freio todo (com o ABS), numa reta plana. */
  freioAlto: number
  /** km/h depois de 70 s no pé no fundo (com o limitador, a máxima do limitador). */
  maxima: number
  /** O pico do dinamômetro (turbo cheio). */
  nm: number; cv: number
}

const rapidas = new Map<string, MedidaRapida>()
const voltas = new Map<string, number | null>()

/**
 * Passos de física por fatia (~1 ms no PC; no celular, poucos ms): entre fatias o navegador
 * respira. A volta tem o piloto e o mundo inteiro em cada passo: fatia menor.
 */
const FATIA = 600, FATIA_VOLTA = 300

const GAS: Comando = { volante: 0, gas: 1, freio: 0, mao: false, ers: true, nitro: true }
const FREIO: Comando = { volante: 0, gas: 0, freio: 1, mao: false }
const GAS_PLANO: Comando = { volante: 0, gas: 1, freio: 0, mao: false, ers: true }

/**
 * A medida rápida em fatias (cada `yield` é uma pausa). A ficha é a mesma conta de `fichaDoCarro`
 * (preparacao.ts), passo a passo: o teste mecanica-fatias confere que dá o mesmo número.
 */
function* rapidaEmFatias(def: CarroDef): Generator<void, MedidaRapida> {
  const dt = 1 / HZ
  // a ficha: 0–100 e 0–200 no gás todo, e a frenagem de 100 até parar
  const c = novoCarro(def, 0, 0, 0)
  let t = 0, zeroCem = NaN, zeroDuzentos: number | null = null, n = 0
  while (t < 40) {
    passoCarro(c, GAS, ASFALTO, dt)
    t += dt
    const v = velocidade(c) * 3.6
    if (Number.isNaN(zeroCem) && v >= 100) zeroCem = t
    if (v >= 200) { zeroDuzentos = t; break }
    if (++n % FATIA === 0) yield
  }
  const f = novoCarro(def, 0, 0, 0)
  f.vx = 100 / 3.6
  let freio = 0
  for (let k = 0; k < 20 * HZ && velocidade(f) > 0.3; k++) { const x0 = f.x; passoCarro(f, FREIO, ASFALTO, dt); freio += f.x - x0 }
  yield
  // de 200 a 80 km/h (o freio maior só aparece aqui: embaixo o pneu já é o limite)
  const a = novoCarro(def, 0, 0, 0)
  a.vx = 200 / 3.6
  let freioAlto = 0
  for (let k = 0; k < 20 * HZ && velocidade(a) * 3.6 > 80; k++) { const x0 = a.x; passoCarro(a, FREIO, ASFALTO, dt); freioAlto += a.x - x0 }
  yield
  // a máxima: 70 s no pé no fundo no plano (o híbrido usado; o nitro acaba antes)
  const m = novoCarro(def)
  for (let i = 0; i < 70 * HZ; i++) {
    passoCarro(m, GAS_PLANO, ASFALTO)
    if ((i + 1) % FATIA === 0) yield
  }
  const d = medirDino(def.motor)
  return { zeroCem, zeroDuzentos, freio, freioAlto, maxima: velocidade(m) * 3.6, nm: d.maxNm, cv: d.maxCv }
}

let pista: { p: Pista; t: Trajeto } | null = null
const PILOTO_FATOR = 0.92

/** A volta do piloto no Autódromo de Teste em fatias (s, ou null se ele não fechar em 240 s). */
function* voltaEmFatias(def: CarroDef): Generator<void, number | null> {
  if (!pista) { const p = montarPista(PISTA_TESTE); yield; pista ??= { p, t: linhaDeCorrida(p) }; yield }
  const { p, t } = pista, v = perfil(t, def, { fator: PILOTO_FATOR })
  yield
  const w = novoMundo(p, def), pil = { trajeto: t, alvo: (_w: unknown, i: number) => v[i] }
  let linhas = 0, parado = 0, tempo: number | null = null
  for (let q = 0; q < 240 * HZ && tempo === null; q++) {
    const antes = w.voltaIni, cmd = comandar(w, pil)
    if (def.nitro) cmd.nitro = cmd.gas > 0.95
    passoMundo(w, cmd)
    parado = velocidade(w.carro) < 1.5 ? parado + 1 / HZ : 0
    if (parado > 1.5) { resgatar(w); parado = 0 }
    if (w.voltaIni !== antes) { encherNitro(w.carro); if (++linhas >= 2) tempo = w.ultima }
    if ((q + 1) % FATIA_VOLTA === 0) yield
  }
  return tempo
}

/** Roda as fatias até o fim, de uma vez (a medida direta). */
function inteira<T>(g: Generator<void, T>): T {
  for (;;) { const r = g.next(); if (r.done) return r.value }
}

/** A ficha, a frenagem de 200 a 80, a máxima e o pico do dinamômetro (guardados pelo id de física). */
export function medirRapido(def: CarroDef): MedidaRapida {
  let m = rapidas.get(def.id)
  if (!m) { m = inteira(rapidaEmFatias(def)); rapidas.set(def.id, m) }
  return m
}

/** Uma volta do piloto no Autódromo de Teste (s), ou null se ele não fechar. Guardada pelo id. */
export function medirVolta(def: CarroDef): number | null {
  if (voltas.has(def.id)) return voltas.get(def.id)!
  const tempo = inteira(voltaEmFatias(def))
  voltas.set(def.id, tempo)
  return tempo
}

/** A medida rápida já feita (sem medir): undefined se ainda não. */
export const rapidaGuardada = (def: CarroDef) => rapidas.get(def.id)

/** A volta já medida (sem medir): undefined se ainda não. */
export const voltaGuardada = (def: CarroDef) => voltas.get(def.id)

/** O carro de fábrica só com a peça `k` do grupo (o efeito dela sozinha). */
export const soComAPeca = (base: CarroDef, grupo: GrupoPrep, k: number) => preparar(base, { ...PREPARACAO_ORIGINAL, [grupo]: k })

export interface Efeito { torque: number; cv: number; zeroCem: number; maxima: number; freio: number; freioAlto: number; volta?: number | null }

const efeitoDe = (a: MedidaRapida, b: MedidaRapida): Efeito =>
  ({ torque: b.nm / a.nm - 1, cv: b.cv / a.cv - 1, zeroCem: b.zeroCem - a.zeroCem, maxima: b.maxima - a.maxima, freio: b.freio - a.freio, freioAlto: b.freioAlto - a.freioAlto })

/**
 * O efeito da peça sozinha: torque e potência em fração (+0,24 = +24%), 0–100 em s, máxima em
 * km/h, frenagens em m e a volta em s (só com `volta`; null se alguma das duas não fechou).
 * Mede na hora o que faltar (a tela usa `efeitoGuardado` e `pedirMedidas`).
 */
export function efeitoDaPeca(base: CarroDef, grupo: GrupoPrep, k: number, volta = false): Efeito {
  const com = soComAPeca(base, grupo, k), e = efeitoDe(medirRapido(base), medirRapido(com))
  if (volta) { const va = medirVolta(base), vb = medirVolta(com); e.volta = va === null || vb === null ? null : vb - va }
  return e
}

/** O efeito com as medidas já guardadas (sem medir; `com` é `soComAPeca`): null se falta alguma. */
export function efeitoGuardado(base: CarroDef, com: CarroDef): Efeito | null {
  const a = rapidas.get(base.id), b = rapidas.get(com.id)
  return a && b ? efeitoDe(a, b) : null
}

// ——— a fila em fatias ———

interface Tarefa { chave: string; fatias: Generator<void, unknown>; guardar: (v: unknown) => void; feita: () => boolean }
/** `agora`: o que está na tela; `depois`: as outras peças do carro, para a troca já sair medida. */
const agora: Tarefa[] = [], depois: Tarefa[] = []
/** A que está no meio (não é interrompida: uma medida por vez, do começo ao fim). */
let rodando: Tarefa | null = null
const ouvintes = new Set<() => void>()
let versao = 0, marcado = false

/** Avisa quando alguma medida fica pronta (devolve o "parar de ouvir"). */
export function assinarMedidas(f: () => void) { ouvintes.add(f); return () => { ouvintes.delete(f) } }
/** Muda a cada medida pronta (para useSyncExternalStore). */
export const versaoDasMedidas = () => versao
/** Ainda tem medida na fila. */
export const medindo = () => !!rodando || agora.length > 0 || depois.length > 0

const naFila = (chave: string) => rodando?.chave === chave || agora.some((t) => t.chave === chave) || depois.some((t) => t.chave === chave)

function tarefaRapida(def: CarroDef): Tarefa {
  return { chave: `r:${def.id}`, fatias: rapidaEmFatias(def), guardar: (v) => rapidas.set(def.id, v as MedidaRapida), feita: () => rapidas.has(def.id) }
}
function tarefaVolta(def: CarroDef): Tarefa {
  return { chave: `v:${def.id}`, fatias: voltaEmFatias(def), guardar: (v) => voltas.set(def.id, v as number | null), feita: () => voltas.has(def.id) }
}

function pedir(t: Tarefa, ja: boolean) {
  if (t.feita()) return
  if (ja) {
    // já pedida para depois: passa para a frente
    const i = depois.findIndex((x) => x.chave === t.chave)
    if (i >= 0) { agora.push(depois.splice(i, 1)[0]); return }
  }
  if (naFila(t.chave)) return
  ;(ja ? agora : depois).push(t)
}

type Ocioso = { timeRemaining(): number }
const temOcioso = () => typeof (globalThis as { requestIdleCallback?: unknown }).requestIdleCallback === "function"

function marcar() {
  if (marcado || !medindo()) return
  marcado = true
  if (temOcioso()) (globalThis as unknown as { requestIdleCallback: (f: (d: Ocioso) => void, o: { timeout: number }) => void }).requestIdleCallback(rodar, { timeout: 120 })
  else setTimeout(() => rodar(null), 0)
}

/** Uma rodada: fatias até ~8 ms (ou o que o navegador disser que sobra), e marca a próxima. */
function rodar(d: Ocioso | null) {
  marcado = false
  const fim = performance.now() + Math.max(3, Math.min(10, d ? d.timeRemaining() : 8))
  let pronta = false
  while (performance.now() < fim) {
    if (!rodando) {
      rodando = agora.shift() ?? depois.shift() ?? null
      if (!rodando) break
      if (rodando.feita()) { rodando = null; continue } // medida direta no meio do caminho
    }
    const r = rodando.fatias.next()
    if (r.done) { if (!rodando.feita()) rodando.guardar(r.value); rodando = null; pronta = true }
  }
  if (pronta) { versao++; for (const f of ouvintes) f() }
  marcar()
}

/**
 * Pede as medidas de `base` e das peças `com` (soComAPeca), sem travar a tela: a rápida primeiro,
 * as voltas (`volta`) depois. `outras`: medidas de fundo (as outras peças do carro), depois de tudo.
 */
export function pedirMedidas(base: CarroDef, com: readonly CarroDef[], volta = true, outras: readonly CarroDef[] = []) {
  pedir(tarefaRapida(base), true)
  for (const c of com) pedir(tarefaRapida(c), true)
  if (volta) { pedir(tarefaVolta(base), true); for (const c of com) pedir(tarefaVolta(c), true) }
  for (const c of outras) pedir(tarefaRapida(c), false)
  marcar()
}

/** Todas as peças do carro, cada uma sozinha (para medir de fundo ao abrir a aba). */
export const todasAsPecas = (base: CarroDef) => GRUPOS_PREP.flatMap((g) => g.pecas.slice(1).map((_, i) => soComAPeca(base, g.chave, i + 1)))

/**
 * A aba Mecânica em seções (estudo 19, frente 4, etapa 2): os grupos de peça na ordem de quem
 * prepara um carro. Serve à Garagem e a qualquer tela de peças (a loja da carreira pode usar
 * `SECOES_MECANICA` e os componentes `EfeitoDaPeca` e `MiniDino` de pages/autodash-v4/MecanicaPrep.tsx).
 */
export const SECOES_MECANICA: readonly { nome: string; grupos: readonly GrupoPrep[] }[] = [
  { nome: "Motor", grupos: ["motor", "turbo"] },
  { nome: "Transmissão", grupos: ["cambio", "embreagem", "diferencial"] },
  { nome: "Chassi", grupos: ["suspensao", "peso", "freio", "pneu"] },
  { nome: "Aerodinâmica", grupos: ["aero"] },
  { nome: "Híbrido e nitro", grupos: ["hibrido", "nitro"] },
]

export const grupoDe = (g: GrupoPrep) => GRUPOS_PREP.find((x) => x.chave === g)!
