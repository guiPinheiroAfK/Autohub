// O bot avaliador (estudo 22, frente 10; dono, 26/12: "nada se perdeu, até mesmo com um bot jogando o
// jogo e avaliando"). Aqui o bot joga o JOGO de verdade (JogoV4.passos, o mesmo laço de 240 Hz da
// tela), com o piloto automático no lugar do teclado (`autopiloto`). Só a cena 3D e o som são de
// mentira, como em pausa.test.ts: largada, direção de prova, box, guincho, dano e modos são os do jogo.
// Os arquivos avaliador-*.test.ts usam isto. Com MEDIR=1 cada um escreve a sua parte do relatório.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { afterAll, beforeAll, vi } from "vitest"
import { type Carro, type Comando, velocidade } from "../carro"
import { fatorDaPastilha } from "../dano"
import { difS } from "../disputa"
import { linhaGuardada, perfil, perfilGuardado } from "../linha"
import type { Mundo } from "../mundo"
import { comandar } from "../piloto"
import { naPistaSC } from "../safetycar"
import type { OpcoesJogo } from "../jogo"
import type { Toque } from "../rivais"

/** Quem quiser ver os contatos entre carros pendura um ouvinte aqui (o jogo chama `colisoes`). */
export const olheiro: { contatos: ((t: Toque[], carros: number) => void) | null } = { contatos: null }

vi.mock("../render3d", () => ({
  // qualquer método da cena que o jogo chamar vira nada
  Cena3D: class {
    constructor() {
      const base: Record<string | symbol, unknown> = { modoCamera: 0, retrovisorLigado: true, olharTras: false, linhaVisivel: false, escala: 1, zonaDRS: null, camera: { position: { x: 0, y: 0, z: 0 } } }
      return new Proxy(base, { get: (o, k) => (k in o ? o[k] : k === "then" ? undefined : () => undefined) })
    }
  },
}))
vi.mock("../som", () => ({
  SomMotor: class { mudo = true; emPausa = false; alternar() {} pausar() {} volumes() {} fechar() {} trocarMotor() {} motoresDaCorrida() {} },
  descreverMotor: () => ({ nome: "" }),
}))
vi.mock("../rivais", async (original) => {
  const real = await original<typeof import("../rivais")>()
  return { ...real, colisoes: (...a: Parameters<typeof real.colisoes>) => { const t = real.colisoes(...a); if (t.length) olheiro.contatos?.(t, a[0].length); return t } }
})

const { JogoV4 } = await import("../jogo")
export type Jogo = InstanceType<typeof JogoV4>

const g = globalThis as Record<string, unknown>
const memoria = new Map<string, string>()

/**
 * O navegador de mentira do arquivo inteiro e um Math.random com semente (a arrancada e o turbo da
 * largada sorteiam com ele): o avaliador dá sempre o mesmo resultado. Chamar no topo de cada arquivo.
 */
export function ambienteDoAvaliador() {
  beforeAll(() => {
    const janela = new EventTarget()
    g.addEventListener = janela.addEventListener.bind(janela)
    g.removeEventListener = janela.removeEventListener.bind(janela)
    g.requestAnimationFrame = () => 1
    g.cancelAnimationFrame = () => {}
    g.window = globalThis
    g.document = Object.assign(new EventTarget(), { hidden: false })
    Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: (k: string) => memoria.get(k) ?? null, setItem: (k: string, v: string) => void memoria.set(k, v), removeItem: (k: string) => void memoria.delete(k), clear: () => memoria.clear() } })
    vi.spyOn(console, "info").mockImplementation(() => {})
  })
  afterAll(() => { vi.restoreAllMocks() })
}

function semear(semente: number) {
  let a = semente >>> 0
  vi.spyOn(Math, "random").mockImplementation(() => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  })
}

/** Um jogo novo, sem nada salvo (cada caso é independente dos outros). */
export function abrirJogo(opcoes: OpcoesJogo = {}, semente = 1): Jogo {
  memoria.clear()
  semear(semente)
  const caixa = { getBoundingClientRect: () => ({ width: 1280, height: 720 }), addEventListener() {}, removeEventListener() {} }
  const hud = { getContext: () => ({ canvas: { width: 0, height: 0 } }) }
  return new JogoV4({} as HTMLCanvasElement, hud as unknown as HTMLCanvasElement, caixa as unknown as HTMLElement, opcoes)
}

export const salvo = (chave: string) => memoria.get(chave) ?? null

/** Passos de física entre uma olhada e outra (0,1 s). */
export const FATIA = 24

/** Roda o jogo até `acabou` (olhando a cada 0,1 s) ou `maxSeg`. Devolve os segundos jogados. */
export function jogar(jg: Jogo, maxSeg: number, acabou: (seg: number) => boolean): number {
  let seg = 0
  while (seg < maxSeg) {
    jg.passos(FATIA)
    seg += FATIA / 240
    if (acabou(seg)) break
  }
  return seg
}

export const carroSao = (c: Carro) => Number.isFinite(c.x) && Number.isFinite(c.y) && Number.isFinite(c.vx) && Number.isFinite(c.vy) && Number.isFinite(c.psi) && Number.isFinite(c.r)

/**
 * O piloto do bot: a linha de corrida a `fator` da aderência. Na corrida (`comTrafego`) freia antes,
 * anda 1,2 m fora da linha e segue quem vai na frente sem bater (o robô de apoio-duros.ts, o mesmo da
 * régua dos rivais). Com o freio gasto, refaz os pontos de freada pela força que sobrou.
 */
export function pilotoDoBot(jg: Jogo, fator: number, comTrafego = false): (w: Mundo) => Comando {
  let chave = "", v: ArrayLike<number> = [], teto = Infinity, freioVisto = 1
  return (w) => {
    const p = jg.pista, t = linhaGuardada(p), def = w.carro.def
    const freio = w.carro.dano ? Math.round(fatorDaPastilha(w.carro.dano) * 20) / 20 : 1
    if (chave !== `${p.def.id}:${def.id}` || freio !== freioVisto) {
      chave = `${p.def.id}:${def.id}`; freioVisto = freio
      v = freio < 1 ? perfil(t, def, { fator, freada: def.freio * 9.81 * freio * 0.85 }) : perfilGuardado(t, def, fator)
    }
    const N = v.length
    if (!comTrafego) return comandar(w, { trajeto: t, alvo: (_: unknown, i: number) => v[i] })
    teto = Infinity
    const olha = (o: { proj: { s: number; lado: number }; carro: Carro }) => {
      const ds = difS(o.proj.s - w.proj.s, p.comprimento)
      if (ds > 0 && ds < 80 && Math.abs(o.proj.lado - w.proj.lado) < 2.1) teto = Math.min(teto, Math.sqrt(velocidade(o.carro) ** 2 + 2 * 8 * Math.max(0, ds - 7)))
    }
    for (const r of jg.rivais) if (!r.guinchado) olha(r)
    if (jg.sc && naPistaSC(jg.sc) && !jg.sc.naPit) olha(jg.sc)
    const alvo = (_: unknown, i: number) => { let m = v[i]; for (let j = 0; j <= 25; j += 2) m = Math.min(m, v[(i + j) % N]); return Math.min(m, teto) }
    return comandar({ carro: w.carro, proj: { ...w.proj, lado: w.proj.lado - 1.2 } }, { trajeto: t, alvo })
  }
}

// ── o relatório ─────────────────────────────────────────────────────────────

const RELATORIO = fileURLToPath(new URL("../../../../../../docs/specs/autodash/estudos-v5/22-briefs/avaliacao-do-bot.md", import.meta.url))
const PARTES = ["voltas", "rivais", "modos", "resistencia"] as const

/** A tabela Markdown de uma parte. */
export const tabela = (cabecalho: readonly string[], linhas: readonly (readonly (string | number)[])[]) =>
  [`| ${cabecalho.join(" | ")} |`, `|${cabecalho.map(() => "---").join("|")}|`, ...linhas.map((l) => `| ${l.join(" | ")} |`)].join("\n")

/** Só com MEDIR=1: grava a parte e remonta o relatório com as que já existem (os arquivos rodam soltos). */
export function escreverParte(id: (typeof PARTES)[number], texto: string) {
  if (!process.env.MEDIR) return
  const dir = join(tmpdir(), "autodash-avaliador")
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, `${id}.md`), texto)
  const partes = PARTES.map((k) => { try { return readFileSync(join(dir, `${k}.md`), "utf8") } catch { return null } }).filter(Boolean)
  writeFileSync(RELATORIO, [
    "# Avaliação do bot (estudo 22, frente 10)",
    "",
    "Gerado por `MEDIR=1 npx vitest run avaliador --maxWorkers=3` (em `web-garagem`). O bot joga o jogo de",
    "verdade (`JogoV4.passos`, 240 Hz) com o piloto automático; só a cena 3D e o som são de mentira. Com a",
    "mesma semente o resultado é o mesmo. Não mede: visual, som, sensação no teclado, celular e sala online.",
    "",
    ...partes,
  ].join("\n"))
}
