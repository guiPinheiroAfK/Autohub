// A física sem lixo por passo (estudo 20, frente D): `passoCarro`, `encostar` e `projetar` sem
// objeto novo nem número em caixa por passo de 240 Hz, com o resultado IDÊNTICO bit a bit ao de
// antes. As impressões abaixo foram gravadas com o código de antes da mudança (25/12): cada passo
// de cada cena soma os bits de posição, velocidades, giro, rodas, motor, projeção e muro numa
// impressão (FNV-1a sobre os 64 bits de cada número). Um bit diferente em qualquer passo muda tudo.
import { Session } from "node:inspector/promises"
import { describe, expect, it } from "vitest"
import { ASFALTO, type Comando, HZ, novoCarro, passoCarro } from "../carro"
import { segurarNoMuro } from "../bordas"
import { CARROS } from "../carros"
import { novoDano } from "../dano"
import { linhaDeCorrida, perfil } from "../linha"
import { type Mundo, novoMundo, passoMundo, resgatar } from "../mundo"
import { comandar } from "../piloto"
import { novoPneu } from "../pneus"
import { PISTAS, type Pista, montarPista, projetar } from "../pista"
import { GRUPOS_PREP, type Preparacao, PREPARACAO_ORIGINAL, preparar } from "../preparacao"
import { novosRivais, passoRivais } from "../rivais"
import { VENTO_PADRAO } from "../vento"

const f64 = new Float64Array(1), u32 = new Uint32Array(f64.buffer)
/** FNV-1a de 32 bits sobre os 64 bits de cada número. */
class Impressao {
  h = 0x811c9dc5
  n(x: number) {
    f64[0] = x
    for (let k = 0; k < 2; k++) { let w = u32[k]; for (let b = 0; b < 4; b++) { this.h = Math.imul(this.h ^ (w & 0xff), 0x01000193) >>> 0; w >>>= 8 } }
  }
  carro(w: { x: number; y: number; psi: number; vx: number; vy: number; r: number; delta: number; ax: number; ay: number; usoF: number; usoR: number; fyF: number; fyR: number; vRoda?: number; cambio: { rpm: number; marcha: number } }) {
    this.n(w.x); this.n(w.y); this.n(w.psi); this.n(w.vx); this.n(w.vy); this.n(w.r); this.n(w.delta); this.n(w.ax); this.n(w.ay)
    this.n(w.usoF); this.n(w.usoR); this.n(w.fyF); this.n(w.fyR); this.n(w.vRoda ?? -1); this.n(w.cambio.rpm); this.n(w.cambio.marcha)
  }
  mundo(w: Mundo) {
    this.carro(w.carro); this.n(w.proj.i); this.n(w.proj.s); this.n(w.proj.lado); this.n(w.proj.rumo)
    this.n(w.raspa); this.n(w.impacto); this.n(w.toquesMuro); this.n(w.contatoMuro ? w.contatoMuro.x + w.contatoMuro.ny : -1)
  }
  get hex() { return this.h.toString(16).padStart(8, "0") }
}

const pistaDe = (id: string) => montarPista(PISTAS.find((q) => q.id === id)!)
const carroDe = (id: string) => CARROS.find((c) => c.id === id)!.def
/**
 * Todas as peças no último nível (o carro "com tudo trocado"), das que havia quando as impressões
 * foram gravadas: o estudo 22 pôs a gaiola no fim do chassi e o freio leve no fim dos freios.
 */
const TUDO = { ...Object.fromEntries(GRUPOS_PREP.map((g) => [g.chave, g.pecas.length - 1])), peso: 2, freio: 2 } as unknown as Preparacao

/** Sorteio fixo (o mesmo em toda máquina). */
function sorteio(semente: number) { let s = semente >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32) }

/** Uma volta e pouco do piloto de teste, com vento, pneu e dano ligados. */
function voltaDoPiloto(p: Pista, def: ReturnType<typeof carroDe>, segundos: number) {
  const im = new Impressao(), w = novoMundo(p, def), t = linhaDeCorrida(p), v = perfil(t, def, { fator: 0.95 })
  w.vento = VENTO_PADRAO; w.carro.pneu = novoPneu("medio"); w.carro.dano = novoDano()
  const pil = { trajeto: t, alvo: (_w: unknown, i: number) => v[i] }
  let parado = 0
  for (let q = 0; q < segundos * HZ; q++) {
    const cmd = comandar(w, pil)
    if (def.nitro) cmd.nitro = cmd.gas > 0.95
    cmd.ers = true
    passoMundo(w, cmd)
    parado = Math.hypot(w.carro.vx, w.carro.vy) < 1.5 ? parado + 1 / HZ : 0
    if (parado > 1.5) { resgatar(w); parado = 0 }
    im.mundo(w)
  }
  return im.hex
}

/**
 * Comandos sorteados de 0,25 em 0,25 s (volante no fundo, freio de mão, embreagem, ajudas
 * desligadas, ré): o carro vai de muro em muro, roda, raspa e patina. É o que pega `encostar`
 * por dentro e os caminhos raros do `passoCarro`.
 */
function bagunca(p: Pista, def: ReturnType<typeof carroDe>, semente: number, segundos: number) {
  const im = new Impressao(), w = novoMundo(p, def), rnd = sorteio(semente)
  w.vento = VENTO_PADRAO; w.carro.pneu = novoPneu("macio"); w.carro.dano = novoDano()
  let cmd: Comando = { volante: 0, gas: 1, freio: 0, mao: false }
  for (let q = 0; q < segundos * HZ; q++) {
    if (q % 60 === 0) {
      const a = rnd()
      cmd = {
        volante: rnd() < 0.3 ? (rnd() < 0.5 ? -1 : 1) : rnd() * 2 - 1, gas: a < 0.6 ? 1 : a < 0.8 ? rnd() : 0, freio: a > 0.8 ? 1 : 0, mao: rnd() < 0.15,
        embreagem: rnd() < 0.08, tc: rnd() > 0.2, abs: rnd() > 0.2, estabilidade: rnd() > 0.3, ers: true, nitro: rnd() < 0.3,
      }
      if (rnd() < 0.04) w.carro.cambio.pedido = rnd() < 0.5 ? -1 : 1
    }
    passoMundo(w, cmd)
    if (q % (12 * HZ) === 12 * HZ - 1) resgatar(w)
    im.mundo(w)
  }
  return im.hex
}

/** Os rivais (o passo deles projeta e encosta no muro igual), largando parados da grade. */
function rivais(p: Pista, segundos: number) {
  const im = new Impressao(), rs = novosRivais(p, carroDe("carcara"), undefined, 7, true, "educados") // o bot de antes, bit a bit (estudo 22)
  for (let q = 0; q < segundos * HZ; q++) {
    passoRivais(rs, p, null, 1 / HZ)
    for (const r of rs) { im.carro(r.carro); im.n(r.proj.s); im.n(r.proj.lado) }
  }
  return im.hex
}

/** Só o carro, numa reta sem fim: arrancada, freada de 200 km/h, ré e freio de mão. */
function soCarro(def: ReturnType<typeof carroDe>) {
  const im = new Impressao(), c = novoCarro(def)
  const fases: [number, Comando][] = [
    [8, { volante: 0, gas: 1, freio: 0, mao: false, ers: true, nitro: true }],
    [2, { volante: 0.4, gas: 1, freio: 0, mao: true }],
    [3, { volante: 0, gas: 0, freio: 1, mao: false }],
    [2, { volante: -1, gas: 1, freio: 0, mao: false, tc: false }],
    [3, { volante: 0, gas: 0, freio: 1, mao: false, abs: false }],
    [2, { volante: 0, gas: 1, freio: 1, mao: false, lancar: true }],
    [3, { volante: 0.2, gas: 1, freio: 0, mao: false }],
  ]
  for (const [s, cmd] of fases) for (let q = 0; q < s * HZ; q++) { passoCarro(c, cmd, ASFALTO); im.carro(c) }
  return im.hex
}

// gravadas com o código de antes (25/12): não mude estes números para o teste passar
const ANTES: Record<string, string> = {
  "piloto carcara proto-1": "cf9003f4",
  "piloto kitsune tudo serra-longa": "c3e41049",
  "piloto zenite internacional": "5bd70f33",
  "piloto faisca centro": "ca4d95de",
  "bagunca raijin tudo subsolo": "b193ce0f",
  "bagunca carcara porto": "66274aaf",
  "bagunca hayate original quarto": "6545251d",
  "rivais proto-1": "e2d63bf6",
  "carro tropeiro tudo": "c1f1690f",
  "carro brasa": "13a23044",
}
// o estudo 22 deu resistência às peças (dano.ts `Durabilidade`): com o dano ligado o carro "com tudo
// trocado" gasta freio e motor e amassa mais. Sem a resistência (a de fábrica) ele dá as impressões de
// antes, acima; com ela, estas, gravadas em 26/12 (só o carro preparado muda: o de fábrica, nada)
const COM_RESISTENCIA: Record<string, string> = {
  "piloto kitsune tudo serra-longa": "20ece6b1",
  "bagunca raijin tudo subsolo": "664d5c5c",
}
// o nitro de 27/12 (dono: "o nitro não mudou quase nada na linha reta"): +40% nas garrafas e +30%
// na recarregável, e fechado no corte e no limitador (nitro.ts `nitroNoCorte`). Só os carros "com
// tudo trocado" (que levam a recarregável) mudam; estas impressões, gravadas em 27/12, valem por cima
// das de cima. O de fábrica não muda nada.
const NITRO_27: Record<string, string> = {
  "piloto kitsune tudo serra-longa": "657dd6b5",
  "carro tropeiro tudo": "799e684f",
  "resistencia piloto kitsune tudo serra-longa": "3fed931e",
}
// a pancada de 27/12 (dono: "falta de batidas mais agressivas"; bordas.ts MURO.forte e PNEUS):
// acima de 4 m/s contra o muro a restituição, o giro e o atrito crescem, e a barreira de pneus
// amortece. Só as cenas que vão de muro em muro com força mudam (a "bagunça"); o toque leve, o piloto
// e os rivais dão as mesmas de antes. Gravadas em 27/12 já com o nitro de 27/12 (o raijin "com tudo"
// leva os dois); valem por cima das de cima.
const BATIDA_27: Record<string, string> = {
  "bagunca raijin tudo subsolo": "7142eda5",
  "bagunca carcara porto": "3fe42bc8",
  "bagunca hayate original quarto": "a45ca6ed",
  "resistencia bagunca raijin tudo subsolo": "a71207f8",
}
/** O carro preparado com a resistência de fábrica (como era antes do estudo 22). */
const semResistencia = (d: ReturnType<typeof carroDe>) => ({ ...d, durabilidade: undefined })

const CENAS: [string, () => string][] = [
  ["piloto carcara proto-1", () => voltaDoPiloto(pistaDe("proto-1"), carroDe("carcara"), 80)],
  ["piloto kitsune tudo serra-longa", () => voltaDoPiloto(pistaDe("serra-longa"), semResistencia(preparar(carroDe("kitsune"), TUDO)), 100)],
  ["piloto zenite internacional", () => voltaDoPiloto(pistaDe("internacional"), carroDe("zenite"), 100)],
  ["piloto faisca centro", () => voltaDoPiloto(pistaDe("centro"), carroDe("faisca"), 90)],
  ["bagunca raijin tudo subsolo", () => bagunca(pistaDe("subsolo"), semResistencia(preparar(carroDe("raijin"), TUDO)), 11, 90)],
  ["bagunca carcara porto", () => bagunca(pistaDe("porto"), carroDe("carcara"), 3, 90)],
  ["bagunca hayate original quarto", () => bagunca(pistaDe("quarto"), preparar(carroDe("hayate"), PREPARACAO_ORIGINAL), 5, 60)],
  ["rivais proto-1", () => rivais(pistaDe("proto-1"), 40)],
  ["carro tropeiro tudo", () => soCarro(preparar(carroDe("tropeiro"), TUDO))],
  ["carro brasa", () => soCarro(carroDe("brasa"))],
]

interface No { callFrame: { functionName: string }; selfSize: number; children: No[] }
/**
 * Bytes alocados por passo, por função (o amostrador de memória do V8, contando também o que o
 * coletor já levou): `quem <- quem chamou` → bytes por passo.
 */
async function alocadoPorPasso(passos: number, passo: (k: number) => void) {
  const s = new Session(); s.connect()
  await s.post("HeapProfiler.enable")
  await s.post("HeapProfiler.startSampling", { samplingInterval: 16, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true })
  for (let k = 0; k < passos; k++) passo(k)
  const { profile } = (await s.post("HeapProfiler.stopSampling")) as unknown as { profile: { head: No } }
  s.disconnect()
  const por = new Map<string, number>()
  let total = 0
  const andar = (n: No, pai: string) => {
    if (n.selfSize) { const k = `${n.callFrame.functionName} <- ${pai}`; por.set(k, (por.get(k) ?? 0) + n.selfSize / passos); total += n.selfSize / passos }
    for (const f of n.children) andar(f, n.callFrame.functionName)
  }
  andar(profile.head, "")
  return { total, de: (k: string) => por.get(k) ?? 0 }
}

// Medido assim (Node 24, 25/12; este teste roda antes das cenas de cima, com um carro só: o
// passoCarro no TurboFan), o carro de fábrica no Autódromo de Teste com pneu, dano e vento, por
// passo de passoMundo, antes → depois: tudo ~1 250 → ~800–900 B; o próprio passoCarro ~370 →
// ~250 B (o que sobra são números passados às funções de fora: motor, pneus); Math.hypot nele
// 82 → 0; estercoMax/sobraDoPneu/guardaDoAbs ~45 → 0; aderenciaDoPneu 163 → 98 (5 → 3
// chamadas); segurarNoMuro 52 → 0. Encostado no muro, o ToqueMuro de cada passo virou um só.
// Com muitos carros diferentes no mesmo processo o V8 deixa o passoCarro no Maglev, que põe em
// caixa quase todo número: ~3,2 KB → ~3,0 KB por passo (é do motor JavaScript, não objeto nosso).
describe("o passo de física quase não aloca", () => {
  it("passoCarro sem Math.hypot nem contas soltas; o muro sem objeto novo", async () => {
    const p = pistaDe("proto-1"), def = carroDe("carcara"), t = linhaDeCorrida(p), v = perfil(t, def, { fator: 0.92 })
    const pil = { trajeto: t, alvo: (_w: unknown, j: number) => v[j] }
    const novo = () => { const w = novoMundo(p, def); w.vento = VENTO_PADRAO; w.carro.pneu = novoPneu("medio"); w.carro.dano = novoDano(); return w }
    const w0 = novo(), cmds: Comando[] = []
    for (let k = 0; k < 60 * HZ; k++) { const c = comandar(w0, pil); cmds.push({ ...c }); passoMundo(w0, c) }
    const aquece = novo()
    for (let k = 0; k < 60 * HZ; k++) passoMundo(aquece, cmds[k]) // o JIT otimiza antes de medir
    const w = novo(), m = await alocadoPorPasso(60 * HZ, (k) => passoMundo(w, cmds[k]))
    const meu = m.de("passoCarro <- passoMundo"), hyp = m.de("hypot <- passoCarro"), muro = m.de("segurarNoMuro <- passoMundo") + m.de("encostar <- segurarNoMuro") + m.de("hypot <- segurarNoMuro")
    console.log(`bytes por passo: tudo ${m.total.toFixed(0)}, passoCarro ${meu.toFixed(0)}, hypot nele ${hyp.toFixed(0)}, aderenciaDoPneu ${m.de("aderenciaDoPneu <- passoCarro").toFixed(0)}, projetar ${m.de("projetar <- passoMundo").toFixed(0)}, muro ${muro.toFixed(0)}`)
    expect(hyp).toBe(0)
    expect(m.de("estercoMax <- passoCarro") + m.de("sobraDoPneu <- passoCarro") + m.de("guardaDoAbs <- passoCarro") + m.de("formaPneu <- passoCarro") + m.de("eixoEm <- passoCarro")).toBe(0)
    expect(muro).toBeLessThan(1)
    // estudo 21: o passo escreve na própria projeção (eram 104 B por passo)
    expect(m.de("projetar <- passoMundo")).toBeLessThan(8)
    // (os totais só no console: dependem do nível do JIT em que o V8 está; o de cima não)
  }, 60000)

  it("encostado no muro, o toque é sempre o mesmo objeto (quem chama lê na hora)", () => {
    const p = pistaDe("proto-1"), w = novoMundo(p, carroDe("carcara")), c = w.carro, h = p.rumo[0]
    c.x = p.x[0] - Math.sin(h) * (p.muro - 0.9); c.y = p.y[0] + Math.cos(h) * (p.muro - 0.9); c.psi = h + 0.2; c.vx = 20
    const a = segurarNoMuro(p, c, projetar(p, c.x, c.y)), b = segurarNoMuro(p, c, projetar(p, c.x, c.y))
    expect(a.encostou && b.encostou).toBe(true)
    expect(a).toBe(b)
    const em = projetar(p, 0, 0), q = projetar(p, c.x, c.y, -1, em)
    expect(q).toBe(em)
    expect(q).toEqual(projetar(p, c.x, c.y))
  })
})

describe("a física sem lixo por passo dá o mesmo resultado, bit a bit", () => {
  for (const [nome, cena] of CENAS) {
    it(nome, () => {
      const h = cena()
      if (!ANTES[nome]) console.log(`["${nome}"]: "${h}"`)
      expect(h).toBe(BATIDA_27[nome] ?? NITRO_27[nome] ?? ANTES[nome])
    }, 60000)
  }
})

describe("com a resistência das peças (estudo 22), o carro preparado também é sempre o mesmo", () => {
  const cenas: [string, () => string][] = [
    ["piloto kitsune tudo serra-longa", () => voltaDoPiloto(pistaDe("serra-longa"), preparar(carroDe("kitsune"), TUDO), 100)],
    ["bagunca raijin tudo subsolo", () => bagunca(pistaDe("subsolo"), preparar(carroDe("raijin"), TUDO), 11, 90)],
  ]
  for (const [nome, cena] of cenas) {
    it(nome, () => {
      const h = cena()
      if (h !== COM_RESISTENCIA[nome]) console.log(`["${nome}"]: "${h}"`)
      expect(h).toBe(BATIDA_27[`resistencia ${nome}`] ?? NITRO_27[`resistencia ${nome}`] ?? COM_RESISTENCIA[nome])
    }, 60000)
  }
})
