// AutoDash V4 — o efeito de cada peça medido (estudo 19, frente 4, etapa 2: a aba Mecânica mostra
// "Δ torque, Δ 0–100, Δ máxima, Δ volta", medido, não chutado). Cada peça é medida sozinha no
// carro de fábrica, contra o próprio carro de fábrica: o número não muda com as outras peças e
// fica guardado por id de física (cada preparação tem o seu, preparacao.ts).
// - rápido (milissegundos): a ficha (0–100, 0–200, frenagem), a máxima no plano e o pico do
//   dinamômetro (bancada.ts);
// - lento (~0,1 s): uma volta do piloto no Autódromo de Teste, a 92% (o mesmo piloto dos testes
//   de pista), saindo 40 m antes da linha e apertando o nitro no pé no fundo.
import { ASFALTO, type CarroDef, HZ, novoCarro, passoCarro, velocidade } from "./carro"
import { medirDino } from "./bancada"
import { linhaDeCorrida, perfil, type Trajeto } from "./linha"
import { novoMundo, passoMundo, resgatar } from "./mundo"
import { encherNitro } from "./nitro"
import { comandar } from "./piloto"
import { PISTA_TESTE, type Pista, montarPista } from "./pista"
import { GRUPOS_PREP, type GrupoPrep, PREPARACAO_ORIGINAL, fichaDoCarro, preparar } from "./preparacao"

export interface MedidaRapida {
  zeroCem: number; zeroDuzentos: number | null; freio: number
  /** km/h depois de 70 s no pé no fundo (com o limitador, a máxima do limitador). */
  maxima: number
  /** O pico do dinamômetro (turbo cheio). */
  nm: number; cv: number
}

const rapidas = new Map<string, MedidaRapida>()
const voltas = new Map<string, number | null>()

/** km/h no plano depois de `s` s no pé no fundo (o híbrido usado; o nitro acaba antes). */
function maximaDe(def: CarroDef, s = 70) {
  const c = novoCarro(def)
  for (let i = 0; i < s * HZ; i++) passoCarro(c, { volante: 0, gas: 1, freio: 0, mao: false, ers: true }, ASFALTO)
  return velocidade(c) * 3.6
}

/** A ficha, a máxima e o pico do dinamômetro (guardados pelo id de física). */
export function medirRapido(def: CarroDef): MedidaRapida {
  let m = rapidas.get(def.id)
  if (!m) {
    const f = fichaDoCarro(def), d = medirDino(def.motor)
    m = { ...f, maxima: maximaDe(def), nm: d.maxNm, cv: d.maxCv }
    rapidas.set(def.id, m)
  }
  return m
}

let pista: { p: Pista; t: Trajeto } | null = null
const PILOTO_FATOR = 0.92

/** Uma volta do piloto no Autódromo de Teste (s), ou null se ele não fechar. Guardada pelo id. */
export function medirVolta(def: CarroDef): number | null {
  if (voltas.has(def.id)) return voltas.get(def.id)!
  if (!pista) { const p = montarPista(PISTA_TESTE); pista = { p, t: linhaDeCorrida(p) } }
  const { p, t } = pista, v = perfil(t, def, { fator: PILOTO_FATOR })
  const w = novoMundo(p, def), pil = { trajeto: t, alvo: (_w: unknown, i: number) => v[i] }
  let linhas = 0, parado = 0, tempo: number | null = null
  for (let q = 0; q < 240 * HZ && tempo === null; q++) {
    const antes = w.voltaIni, cmd = comandar(w, pil)
    if (def.nitro) cmd.nitro = cmd.gas > 0.95
    passoMundo(w, cmd)
    parado = velocidade(w.carro) < 1.5 ? parado + 1 / HZ : 0
    if (parado > 1.5) { resgatar(w); parado = 0 }
    if (w.voltaIni !== antes) { encherNitro(w.carro); if (++linhas >= 2) tempo = w.ultima }
  }
  voltas.set(def.id, tempo)
  return tempo
}

/** A volta já medida (sem medir): undefined se ainda não. */
export const voltaGuardada = (def: CarroDef) => voltas.get(def.id)

/** O carro de fábrica só com a peça `k` do grupo (o efeito dela sozinha). */
export const soComAPeca = (base: CarroDef, grupo: GrupoPrep, k: number) => preparar(base, { ...PREPARACAO_ORIGINAL, [grupo]: k })

export interface Efeito { torque: number; cv: number; zeroCem: number; maxima: number; freio: number; volta?: number | null }

/**
 * O efeito da peça sozinha: torque e potência em fração (+0,24 = +24%), 0–100 em s, máxima em
 * km/h, frenagem em m e a volta em s (só com `volta`; null se alguma das duas não fechou).
 */
export function efeitoDaPeca(base: CarroDef, grupo: GrupoPrep, k: number, volta = false): Efeito {
  const com = soComAPeca(base, grupo, k), a = medirRapido(base), b = medirRapido(com)
  const e: Efeito = { torque: b.nm / a.nm - 1, cv: b.cv / a.cv - 1, zeroCem: b.zeroCem - a.zeroCem, maxima: b.maxima - a.maxima, freio: b.freio - a.freio }
  if (volta) { const va = medirVolta(base), vb = medirVolta(com); e.volta = va === null || vb === null ? null : vb - va }
  return e
}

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
