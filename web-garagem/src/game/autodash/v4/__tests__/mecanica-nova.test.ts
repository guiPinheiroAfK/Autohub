// Mecânica de outro nível (estudo 19, frente 4; dono, 24/12: "quero mais modificações ... mecânicas,
// tudo, quero outro nível"): turbo/compressor, suspensão, diferencial, embreagem e volante do motor,
// aerodinâmica e nitro (preparacao.ts, nitro.ts). O Original segue número por número: as voltas
// gravadas antes das peças novas (24/12, com o código de antes) têm de sair iguais até o último bit.
import { describe, expect, it } from "vitest"
import { ASFALTO, type Carro, type CarroDef, HZ, TRAVADO, novoCarro, passoCarro, velocidade } from "../carro"
import { CARROS } from "../carros"
import { CONTROLES_PADRAO, lerControles } from "../controles"
import { PRECO_PECA } from "../carreira"
import { novoMundo, passoMundo, resgatar } from "../mundo"
import { encherNitro, nitroNoCorte, passoNitro } from "../nitro"
import { PISTA_SERRA, montarPista } from "../pista"
import {
  DADOS_EMBREAGEM, DADOS_NITRO, DADOS_SUSPENSAO, FAIXA_TURBO, GRUPOS_PREP, PREPARACAO_ORIGINAL, type Preparacao,
  TURBOS_PREP, fichaDoCarro, preparar, semNitro, temPreparacao,
} from "../preparacao"
import { medirDino, dinoDe, novaBancada } from "../bancada"
import { somDoTurbo } from "../som"
import { torque } from "../motor"
import { comandar, correr, linhaDeCorrida, perfil } from "./pilotos"

const def = (id: string) => CARROS.find((c) => c.id === id)!.def
const com = (d: CarroDef, p: Partial<Preparacao>) => preparar(d, { ...PREPARACAO_ORIGINAL, ...p })
const NOVOS = ["turbo", "suspensao", "diferencial", "embreagem", "aero", "nitro"] as const

/**
 * As voltas lançadas do piloto a 92% na Serra, gravadas com o código de antes das peças novas
 * (24/12, antes de mexer): um carro de cada classe (e o KITSUNE, aspirado de tração traseira).
 */
const ANTES: Record<string, readonly [number, number]> = {
  raijin: [72.60302926205789, 72.59885334633697],
  kitsune: [72.61068542267354, 72.61250006703378],
  carcara: [65.70341345979072, 65.70493258802165],
  zenite: [55.85867510259024, 55.85834591892032],
}

function volta(d: CarroDef, nitro = false) {
  const p = montarPista(PISTA_SERRA), t = linhaDeCorrida(p), v = perfil(t, d, { fator: 0.92 })
  if (!nitro) return correr(p, d, { trajeto: t, alvo: (_w, i) => v[i] })
  // o piloto com o nitro: aperta o botão com o pé no fundo (como o jogador nas retas)
  const w = novoMundo(p, d), pil = { trajeto: t, alvo: (_w: unknown, i: number) => v[i] }, tempos: number[] = []
  let linhas = 0, parado = 0
  for (let q = 0; q < 400 * HZ && tempos.length < 2; q++) {
    const antes = w.voltaIni, cmd = comandar(w, pil)
    cmd.nitro = cmd.gas > 0.95
    passoMundo(w, cmd)
    parado = velocidade(w.carro) < 1.5 ? parado + 1 / HZ : 0
    if (parado > 1.5) { resgatar(w); parado = 0 }
    if (w.voltaIni !== antes) { encherNitro(w.carro); if (++linhas >= 3) tempos.push(w.ultima!) }
  }
  return { tempos, melhor: Math.min(...tempos), invalidas: 0 }
}

describe("o Original não muda", () => {
  it.each(Object.keys(ANTES))("%s: a mesma volta, até o último bit", (id) => {
    const r = volta(def(id))
    expect(r.tempos).toEqual(ANTES[id])
  })

  it("tudo no Original (os grupos novos também) devolve o próprio carro", () => {
    const zero = Object.fromEntries(NOVOS.map((k) => [k, 0]))
    for (const c of CARROS) expect(preparar(c.def, { ...PREPARACAO_ORIGINAL, ...zero })).toBe(c.def)
    expect(temPreparacao({ ...PREPARACAO_ORIGINAL, ...zero })).toBe(false)
    expect(novoCarro(def("kitsune")).nitro).toBeUndefined()
  })

  it("as peças de antes dão o mesmo id e os mesmos números (os grupos novos ficam fora do id)", () => {
    const d = def("carcara"), p = com(d, { motor: 2, pneu: 1, hibrido: 1, asaFina: 1 })
    expect(p.id).toBe(`${d.id}-prep20100h1f4333`)
    expect(p.cla).toBe(d.cla * (1 + 0.06))
    expect(p.equilibrio).toBe(d.equilibrio)
  })
})

describe("o id de física", () => {
  it("cada peça nova tem o sufixo dela: recordes à parte", () => {
    const d = def("kitsune"), ids = new Set<string>([d.id])
    for (const g of GRUPOS_PREP) for (let k = 1; k < g.pecas.length; k++) ids.add(com(d, { [g.chave]: k }).id)
    const total = GRUPOS_PREP.reduce((n, g) => n + g.pecas.length - 1, 1)
    expect(ids.size).toBe(total)
    expect(com(d, { turbo: 2 }).id).toBe(`${d.id}-prep00000t2`)
    expect(com(d, { nitro: 3, aero: 1 }).id).toBe(`${d.id}-prep00000a1n3`)
  })
})

/** As chaves do `CarroDef` (e do motor) que mudaram. */
function mudou(a: CarroDef, b: CarroDef): string[] {
  const ks = new Set([...Object.keys(a), ...Object.keys(b)]), m = new Set([...Object.keys(a.motor), ...Object.keys(b.motor)])
  const fora = [...ks].filter((k) => k !== "motor" && JSON.stringify((a as unknown as Record<string, unknown>)[k]) !== JSON.stringify((b as unknown as Record<string, unknown>)[k]))
  const dentro = [...m].filter((k) => JSON.stringify((a.motor as unknown as Record<string, unknown>)[k]) !== JSON.stringify((b.motor as unknown as Record<string, unknown>)[k])).map((k) => `motor.${k}`)
  return [...fora, ...dentro].sort()
}

describe("cada peça muda só o que diz", () => {
  const d = def("kitsune")
  it.each([
    // (estudo 22: o turbo e o nitro também fazem o motor gastar mais com o dano ligado: `durabilidade`)
    ["turbo", 1, ["durabilidade", "id", "motor.curva"]],
    ["turbo", 2, ["durabilidade", "id", "motor.curva", "motor.turbo"]],
    ["suspensao", 2, ["altura", "equilibrio", "id", "suspensao"]],
    ["diferencial", 1, ["diferencial", "diferencialTravado", "id"]],
    ["diferencial", 3, ["diferencial", "diferencialTravado", "id"]],
    ["embreagem", 2, ["id", "motor.troca", "motor.volante"]],
    ["aero", 3, ["aeroFrente", "cda", "cla", "id"]],
    ["nitro", 1, ["durabilidade", "id", "inercia", "massa", "nitro"]],
  ] as const)("%s %s", (g, k, chaves) => {
    expect(mudou(d, com(d, { [g]: k }))).toEqual([...chaves].sort())
  })
})

describe("turbo e compressor", () => {
  it("mais torque no alto, nada embaixo; o aspirado ganha a turbina com atraso", () => {
    const d = def("kitsune"), m = d.motor
    for (const k of [1, 2, 3]) {
      const t = com(d, { turbo: k }).motor, g = TURBOS_PREP[k].fator
      const baixo = FAIXA_TURBO.de * m.rpmCorte * 0.9, alto = FAIXA_TURBO.ate * m.rpmCorte
      expect(torque(t, baixo)).toBeCloseTo(torque(m, baixo), 6)
      expect(torque(t, alto) / torque(m, alto)).toBeGreaterThan(1 + g * 0.9)
    }
    expect(com(d, { turbo: 1 }).motor.turbo).toBeUndefined() // o compressor não tem atraso
    const tg = com(d, { turbo: 3 }).motor.turbo!, tm = com(d, { turbo: 2 }).motor.turbo!
    expect(tg.atraso).toBeGreaterThan(tm.atraso); expect(tg.entra).toBeGreaterThan(tm.entra)
  })

  it("no carro que já é turbo, a turbina maior enche mais tarde e demora mais", () => {
    const d = def("raijin"), t = com(d, { turbo: 3 }).motor.turbo!
    expect(t.atraso).toBeGreaterThan(d.motor.turbo!.atraso * 1.5)
    expect(t.entra).toBeGreaterThan(d.motor.turbo!.entra)
  })

  it("acelera mais no fim da marcha (0–200), e o lag aparece pisando de giro baixo", () => {
    const d = def("kitsune"), g = com(d, { turbo: 3 })
    expect(fichaDoCarro(g).zeroDuzentos!).toBeLessThan(fichaDoCarro(d).zeroDuzentos! - 1.5)
    // em 4ª segurada a 70 km/h (~3200 rpm, abaixo de onde a turbina grande enche): o meio segundo
    // depois de pisar ganha menos que o aspirado de fábrica (o lag)
    const empurra = (x: CarroDef) => {
      const c = novoCarro(x); c.vx = 70 / 3.6; c.cambio.marcha = 4; c.cambio.manual = true; c.cambio.pressao = 0
      const v0 = c.vx
      for (let i = 0; i < 0.5 * HZ; i++) passoCarro(c, { volante: 0, gas: 1, freio: 0, mao: false }, ASFALTO)
      return c.vx - v0
    }
    expect(empurra(g)).toBeLessThan(empurra(d) * 0.9)
  })

  it("a turbina sobe com a pressão; a grande soa mais grave e mais forte", () => {
    const vazia = somDoTurbo(0.1, 0.1, 5000, 2300, 1), cheia = somDoTurbo(1, 1, 5000, 2300, 1), grande = somDoTurbo(1, 1, 5000, 4000, 1)
    expect(cheia.hz).toBeGreaterThan(vazia.hz * 1.8); expect(cheia.ganhoAr).toBeGreaterThan(vazia.ganhoAr * 10)
    expect(grande.centro).toBeLessThan(cheia.centro); expect(grande.ganhoAr).toBeGreaterThan(cheia.ganhoAr)
  })
})

describe("suspensão", () => {
  const d = def("carcara")
  it("baixa o centro de massa, muda o equilíbrio e diz ao desenho a rolagem e o pulo", () => {
    for (const k of [1, 2, 3]) {
      const s = com(d, { suspensao: k })
      expect(s.altura).toBeLessThan(d.altura)
      expect(s.equilibrio).toBeCloseTo(d.equilibrio * DADOS_SUSPENSAO[k].equilibrio, 9)
      expect(s.suspensao).toEqual({ rolagem: DADOS_SUSPENSAO[k].rolagem, pulo: DADOS_SUSPENSAO[k].pulo })
    }
    expect(com(d, { suspensao: 2 }).suspensao!.rolagem).toBeLessThan(0.7)
    expect(com(d, { suspensao: 2 }).suspensao!.pulo).toBeGreaterThan(1.3)
  })
  it("a de pista freia mais curto (menos carga indo para a frente); a de drift gira mais", () => {
    expect(fichaDoCarro(com(d, { suspensao: 2 })).freio).toBeLessThan(fichaDoCarro(d).freio)
    // degrau de volante a 100 km/h: a traseira de drift sai mais (deriva maior)
    const deriva = (x: CarroDef) => {
      const c = novoCarro(x); c.vx = 100 / 3.6
      let max = 0
      for (let i = 0; i < 1.2 * HZ; i++) { passoCarro(c, { volante: 1, gas: 0.6, freio: 0, mao: false, tc: false, estabilidade: false }, ASFALTO); max = Math.max(max, Math.abs(Math.atan2(c.vy, c.vx))) }
      return max
    }
    expect(deriva(com(d, { suspensao: 3 }))).toBeGreaterThan(deriva(d))
  })
})

describe("diferencial", () => {
  /** Giro (rad/s) depois de 1,5 s numa curva a 70 km/h com o pé leve. */
  function giro(x: CarroDef, gas: number) {
    const c = novoCarro(x); c.vx = 70 / 3.6; c.cambio.marcha = 3
    for (let i = 0; i < 1.5 * HZ; i++) passoCarro(c, { volante: 0.5, gas, freio: 0, mao: false }, ASFALTO)
    return c
  }
  it("o travado resiste a virar com o pé leve (sai de frente); o autoblocante é o de sempre", () => {
    const d = def("kitsune"), trav = com(d, { diferencial: 3 }), auto = com(d, { diferencial: 2 })
    expect(trav.diferencialTravado).toBe(true)
    expect(giro(auto, 0.2).r).toBe(giro(d, 0.2).r) // o KITSUNE já é autoblocante: mesma física, outro id
    expect(Math.abs(giro(trav, 0.2).r)).toBeLessThan(Math.abs(giro(d, 0.2).r) * 0.99)
  })
  it("com a traseira patinando (drift) o travado não segura o giro", () => {
    const d = def("kitsune"), trav = com(d, { diferencial: 3 })
    // de lado com a roda de trás girando mais que o chão: as duas já escorregam
    const ladeia = (x: CarroDef, gas: number, roda: number) => {
      const c = novoCarro(x); c.vx = 15; c.vy = -3; c.r = 0.8; c.cambio.marcha = 2; c.cambio.manual = true; c.girando = roda > 15; c.vRoda = roda
      passoCarro(c, { volante: -0.3, gas, freio: 0, mao: false, tc: false, estabilidade: false }, ASFALTO)
      return c
    }
    expect(ladeia(trav, 1, 25).patinouR).toBe(true)
    expect(ladeia(trav, 1, 25).r).toBe(ladeia(d, 1, 25).r)
    // rolando (sem patinar), o travado já freia o giro do carro no mesmo passo
    expect(Math.abs(ladeia(trav, 0.1, 15).r)).toBeLessThan(Math.abs(ladeia(d, 0.1, 15).r))
    expect(TRAVADO.momento).toBeGreaterThan(0)
  })
  it("o aberto na saída da curva empurra menos (a roda de dentro patina)", () => {
    const d = def("kitsune"), ab = com(d, { diferencial: 1 })
    const acelera = (x: CarroDef) => { const c = novoCarro(x); c.vx = 60 / 3.6; c.ay = 12; c.cambio.marcha = 2; c.cambio.rpm = 5000; passoCarro(c, { volante: 0, gas: 1, freio: 0, mao: false, tc: false }, ASFALTO); return c.ax }
    expect(acelera(ab)).toBeLessThan(acelera(d) * 0.8)
  })
})

describe("embreagem e volante do motor", () => {
  const d = def("carcara")
  it("a troca fica mais curta", () => {
    const e = com(d, { embreagem: 2 })
    expect(e.motor.troca).toBeCloseTo(d.motor.troca * 0.6, 9)
    expect(e.motor.volante).toBe(DADOS_EMBREAGEM[2])
  })
  it("com a embreagem apertada o giro sobe mais rápido", () => {
    const sobe = (x: CarroDef) => {
      const c = novoCarro(x)
      let t = 0
      while (c.cambio.rpm < 0.8 * x.motor.rpmCorte && t < 3) { passoCarro(c, { volante: 0, gas: 1, freio: 1, mao: false, embreagem: true }, ASFALTO); t += 1 / HZ }
      return t
    }
    expect(sobe(com(d, { embreagem: 2 }))).toBeLessThan(sobe(d) * 0.65)
  })
  it("acelera um pouco mais (troca curta) e não mexe no freio nem na máxima", () => {
    const a = fichaDoCarro(d), b = fichaDoCarro(com(d, { embreagem: 2 }))
    expect(b.zeroDuzentos!).toBeLessThan(a.zeroDuzentos! - 0.1)
    expect(b.freio).toBe(a.freio)
  })
})

describe("aerodinâmica", () => {
  const d = def("carcara")
  it("splitter na frente, difusor atrás, o kit com os dois", () => {
    const s = com(d, { aero: 1 }), f = com(d, { aero: 2 }), k = com(d, { aero: 3 })
    expect(s.cla).toBeCloseTo(d.cla * 1.06, 9); expect(s.aeroFrente).toBeGreaterThan(d.aeroFrente)
    expect(f.cla).toBeCloseTo(d.cla * 1.08, 9); expect(f.cda).toBe(d.cda); expect(f.aeroFrente).toBeLessThan(d.aeroFrente)
    expect(k.cla).toBeCloseTo(d.cla * 1.14, 9); expect(k.cda).toBeGreaterThan(d.cda)
  })
  it("a volta fica mais rápida com mais pressão", () => {
    expect(volta(com(d, { aero: 3 })).melhor).toBeLessThan(volta(d).melhor - 0.2)
  })
})

describe("nitro", () => {
  const d = def("carcara")
  function andar(c: Carro, s: number, nitro: boolean, extra: Partial<Parameters<typeof passoCarro>[1]> = {}) {
    for (let i = 0; i < s * HZ; i++) passoCarro(c, { volante: 0, gas: 1, freio: 0, mao: false, nitro, ...extra }, ASFALTO)
  }
  it("a garrafa acaba depois dos segundos dela e enche na linha", () => {
    const n = com(d, { nitro: 1 }), c = novoCarro(n)
    expect(c.nitro).toBe(5)
    c.vx = 20
    andar(c, 2, true)
    expect(c.nitroAceso).toBe(true)
    expect(c.nitro!).toBeLessThan(3.5)
    andar(c, 6, true)
    expect(c.nitro).toBe(0); expect(c.nitroAceso).toBe(false)
    encherNitro(c)
    expect(c.nitro).toBe(5)
  })
  it("só abre com o botão, pé no fundo e andando", () => {
    const c = novoCarro(com(d, { nitro: 1 }))
    andar(c, 0.01, true) // parado
    expect(c.nitroAceso).toBe(false)
    c.vx = 20
    andar(c, 0.5, false)
    expect(c.nitro).toBe(5)
    andar(c, 0.5, true, { gas: 0.3 })
    expect(c.nitro).toBe(5)
  })
  it("empurra mais: o torque cresce o ganho da garrafa", () => {
    const sem = novoCarro(com(d, { nitro: 1 })), comN = novoCarro(com(d, { nitro: 1 }))
    for (const c of [sem, comN]) { c.vx = 30; c.cambio.marcha = 3 }
    andar(sem, 1 / HZ, false); andar(comN, 1 / HZ, true)
    expect(comN.ax).toBeGreaterThan(sem.ax * 1.15)
  })
  it("a recarregável enche sozinha, mais rápido de lado e no vácuo; a de volta não enche andando", () => {
    const r = com(d, { nitro: 3 }), n = DADOS_NITRO[3]!.nitro
    const c = novoCarro(r); c.nitro = 0; c.vx = 30
    for (let i = 0; i < 10 * HZ; i++) passoNitro(c, n, false, 1, 0, 1 / HZ)
    expect(c.nitro!).toBeCloseTo(n.recarga! * 10, 6)
    const lado = novoCarro(r); lado.nitro = 0; lado.vx = 30
    for (let i = 0; i < 2 * HZ; i++) passoNitro(lado, n, false, 1, 0.4, 1 / HZ)
    expect(lado.nitro!).toBeCloseTo((n.recarga! + n.drift!) * 2, 6)
    const vac = novoCarro(r); vac.nitro = 0; vac.vx = 30; vac.vacuo = 1
    for (let i = 0; i < 2 * HZ; i++) passoNitro(vac, n, false, 1, 0, 1 / HZ)
    expect(vac.nitro!).toBeGreaterThan(c.nitro! / 5 * 1.5)
    // nunca passa da garrafa
    for (let i = 0; i < 60 * HZ; i++) passoNitro(lado, n, false, 1, 0.4, 1 / HZ)
    expect(lado.nitro).toBe(n.carga)
    const v = novoCarro(com(d, { nitro: 1 })); v.nitro = 0; v.vx = 30
    for (let i = 0; i < 10 * HZ; i++) passoNitro(v, DADOS_NITRO[1]!.nitro, false, 1, 0.4, 1 / HZ)
    expect(v.nitro).toBe(0)
  })
  // dono, 27/12: "o nitro não mudou quase nada na linha reta"
  it("empurra de verdade na reta: o ZÊNITE de 100 a 280 km/h em bem menos tempo", () => {
    const tempo = (nitro: boolean) => {
      const n = com(def("zenite"), { nitro: 2 }), c = novoCarro(n)
      let t = 0, de100 = -1
      for (let i = 0; i < 40 * HZ; i++) {
        const v = velocidade(c) * 3.6
        if (de100 < 0 && v >= 100) { de100 = t; c.nitro = n.nitro!.carga }
        if (de100 >= 0 && v >= 280) return t - de100
        passoCarro(c, { volante: 0, gas: 1, freio: 0, mao: false, nitro: nitro && de100 >= 0 }, ASFALTO)
        t += 1 / HZ
      }
      return Infinity
    }
    expect(tempo(true)).toBeLessThan(tempo(false) * 0.65)
  })
  it("no corte (ou no limitador) o nitro fica fechado e guarda o gás", () => {
    const n = com(def("zenite"), { nitro: 1 }), c = novoCarro(n)
    c.cambio.marcha = n.motor.marchas.length; c.cambio.rpm = n.motor.rpmCorte; c.vx = n.motor.marchas.at(-1)! / 3.6
    expect(nitroNoCorte(c)).toBe("limite")
    expect(passoNitro(c, n.nitro!, true, 1, 0, 1 / HZ)).toBe(1)
    expect(c.nitro).toBe(n.nitro!.carga)
    c.cambio.marcha = 3; c.vx = 40
    expect(nitroNoCorte(c)).toBe("suba")
    c.cambio.rpm = n.motor.rpmCorte * 0.9
    expect(nitroNoCorte(c)).toBeNull()
    const rua = novoCarro(com(def("kitsune"), { nitro: 1 }))
    rua.vx = 250 / 3.6; rua.cambio.marcha = 6; rua.cambio.rpm = 5000
    expect(nitroNoCorte(rua)).toBe("limite")
  })
  it("usado nas retas, a volta fica mais rápida; sem apertar, só pesa", () => {
    const n = com(d, { nitro: 2 }), base = volta(d).melhor
    expect(volta(n).melhor).toBeGreaterThan(base)
    expect(volta(n, true).melhor).toBeLessThan(base - 0.25)
  })
  it("a carreira tira o nitro (só em evento que deixa)", () => {
    const p = { ...PREPARACAO_ORIGINAL, motor: 1, nitro: 2 }
    expect(semNitro(p)).toEqual({ ...p, nitro: 0 })
    expect(semNitro(PREPARACAO_ORIGINAL)).toBe(PREPARACAO_ORIGINAL)
  })
})

describe("ligações", () => {
  it("o botão do nitro nos controles: tecla própria, e o salvo antigo ganha ela se estiver livre", () => {
    expect(CONTROLES_PADRAO.teclas.nitro).toEqual(["/"])
    expect(lerControles(JSON.stringify({ teclas: { gas: ["w"] }, botoes: {} })).teclas.nitro).toEqual(["/"])
    expect(lerControles(JSON.stringify({ teclas: { gas: ["/"] }, botoes: {} })).teclas.nitro).toEqual([])
  })
  it("a carreira tem preço para cada peça nova (o Original de graça)", () => {
    for (const g of GRUPOS_PREP) {
      expect(PRECO_PECA[g.chave]).toHaveLength(g.pecas.length)
      expect(PRECO_PECA[g.chave][0]).toBe(0)
    }
  })
  it("o dinamômetro mostra o antes e o depois, e só refaz a curva quando o motor muda", () => {
    const d = def("kitsune"), g = com(d, { turbo: 3 })
    const a = medirDino(d.motor), b = medirDino(g.motor)
    expect(b.maxNm).toBeGreaterThan(a.maxNm * 1.1)
    expect(b.maxCv).toBeGreaterThan(a.maxCv * 1.15)
    expect(a.rpm[0]).toBe(d.motor.rpmLenta); expect(a.rpm[a.rpm.length - 1]).toBe(d.motor.rpmCorte)
    const banc = novaBancada(d), c = novoCarro(g), x = dinoDe(banc, c)
    expect(dinoDe(banc, c)).toBe(x)
    expect(x.antes.maxNm).toBeCloseTo(a.maxNm, 9)
  })
})
