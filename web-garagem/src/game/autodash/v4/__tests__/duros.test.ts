// Estudo 22, frente 1: os rivais que jogam duro (disputa.ts). O dono pediu "bots mais realistas, menos
// honestos, podem empurrar, ultrapassar, movimento perigosos que me forcem", com um limite: "não podem
// ficar nessas de se bater na sacanagem, ou simplesmente te empurrarem pra fora da grama". Aqui: o
// repertório por estilo e nível, cada truque com a trava dele, a direção de prova (corrida.ts) e a
// régua de sempre (toques, ultrapassagens, saídas e acidentes por volta) nos três níveis.
import { beforeAll, describe, expect, it } from "vitest"
import { type Medida, linha, medirCorrida, somar } from "./apoio-duros"
import { PERSONAS, JEITO_DO_ESTILO } from "../carreira-rivais"
import { HZ, novoCarro } from "../carro"
import { CARROS } from "../carros"
import { DIRECAO, EU, julgarContato, largar, novaCorrida, penalidade, resultado, vigiarDirecao } from "../corrida"
import { type Corredor, DISPUTA, EDUCADO, type Estilo, REPERTORIO, irritou, repertorioDe } from "../disputa"
import { linhaGuardada, perfilGuardado } from "../linha"
import { novoMundo, passoMundo } from "../mundo"
import { comandar } from "../piloto"
import { PISTA_LITORAL, PISTA_SERRA, montarPista, projetar } from "../pista"
import { JEITOS_DOS_RIVAIS, JEITO_DOS_RIVAIS_PADRAO, type Prova } from "../prova"
import { CONTATO, RIVAIS, contato, novosRivais, passoRivais } from "../rivais"

const def = CARROS[0].def
const serra = montarPista(PISTA_SERRA), litoral = montarPista(PISTA_LITORAL)
const ESTILOS: Estilo[] = ["limpo", "duro", "sujo", "kamikaze"]

describe("o repertório: estilo do piloto × nível dos rivais", () => {
  it("educados: o bot de antes para todos; sem estilo (o treino da escola), educado em qualquer nível", () => {
    for (const e of ESTILOS) expect(repertorioDe(e, "educados")).toBe(EDUCADO)
    for (const n of ["educados", "duros", "sujos"] as const) expect(repertorioDe(undefined, n)).toBe(EDUCADO)
    expect(EDUCADO.rancor).toBe(DISPUTA.bravo)
  })

  it("duros: o sujo vira duro (sem zigue-zague nem freada de teste); sujos: o limpo vira duro e o duro, sujo", () => {
    expect(repertorioDe("sujo", "duros")).toBe(REPERTORIO.duro)
    expect(repertorioDe("limpo", "duros")).toBe(REPERTORIO.limpo)
    expect(repertorioDe("kamikaze", "duros")).toBe(REPERTORIO.kamikaze)
    expect(repertorioDe("limpo", "sujos")).toBe(REPERTORIO.duro)
    expect(repertorioDe("duro", "sujos")).toBe(REPERTORIO.sujo)
    // a freada de teste só existe no nível "sujos", e só para quem é sujo lá
    for (const e of ESTILOS) expect(repertorioDe(e, "duros").freadaTeste).toBe(false)
    expect(ESTILOS.filter((e) => repertorioDe(e, "sujos").freadaTeste)).toEqual(["duro", "sujo"])
    // o kamikaze arrisca mais (mergulha mais), mas não faz freada de teste
    expect(REPERTORIO.kamikaze.mergulho).toBeGreaterThan(REPERTORIO.sujo.mergulho)
    expect(REPERTORIO.kamikaze.freadaTeste).toBe(false)
  })

  it("todo rival tem estilo, o mesmo da ficha dele na carreira; a ficha explica cada estilo", () => {
    for (const r of RIVAIS) {
      const p = PERSONAS.find((x) => x.id === r.nome)!
      expect(r.jeito?.estilo).toBeDefined()
      expect(p.estilo).toBe(r.jeito?.estilo)
    }
    for (const e of ESTILOS) expect(JEITO_DO_ESTILO[e].length).toBeGreaterThan(10)
    expect(new Set(RIVAIS.map((r) => r.jeito?.estilo))).toEqual(new Set(ESTILOS))
  })

  it("a opção do lobby: três níveis com rótulo, \"duros\" por padrão, e a Prova pode dizer o seu", () => {
    expect(JEITOS_DOS_RIVAIS.map((j) => j.id)).toEqual(["educados", "duros", "sujos"])
    for (const j of JEITOS_DOS_RIVAIS) { expect(j.rotulo.length).toBeGreaterThan(3); expect(j.dica.length).toBeGreaterThan(10) }
    expect(JEITO_DOS_RIVAIS_PADRAO).toBe("duros")
    const p: Prova = { modo: "corrida", titulo: "t", linha: "l", carro: "carcara", rivais: "sujos" }
    expect(p.rivais).toBe("sujos")
    // novosRivais sem dizer: o padrão
    const [r] = novosRivais(serra, def, [RIVAIS[0]], 1)
    expect(r.mente.rep).toBe(repertorioDe(RIVAIS[0].jeito!.estilo, JEITO_DOS_RIVAIS_PADRAO))
  })

  it("rancor: o limpo guarda os 8 s de antes; o duro e o sujo, voltas inteiras", () => {
    const [vidal, rocha] = novosRivais(serra, def, [RIVAIS[1], RIVAIS[0]], 1, false, "sujos")
    irritou(vidal.mente); irritou(rocha.mente)
    // no "sujos" a VIDAL (limpa) joga como dura; o ROCHA, sujo
    expect(vidal.mente.bravo).toBe(REPERTORIO.duro.rancor)
    expect(rocha.mente.bravo).toBe(REPERTORIO.sujo.rancor)
    const [v2] = novosRivais(serra, def, [RIVAIS[1]], 1, false, "duros")
    irritou(v2.mente)
    expect(v2.mente.bravo).toBe(DISPUTA.bravo)
  })
})

/** Os rivais e um jogador-robô a 92% por `seg` s: o rastro de todos (para comparar corridas). */
function rastro(quais: typeof RIVAIS, nivel: "educados" | "duros" | "sujos" | undefined, semente: number, seg = 40) {
  const rs = novosRivais(serra, def, quais.slice(0, 5), semente, false, nivel)
  const w = novoMundo(serra, def), t = linhaGuardada(serra), vj = perfilGuardado(t, def, 0.92)
  const pil = { trajeto: t, alvo: (_: unknown, i: number) => vj[i] }
  const out: number[] = []
  for (let k = 0; k < seg * HZ; k++) {
    passoMundo(w, comandar(w, pil))
    passoRivais(rs, serra, null, 1 / HZ, [w])
    if (k % 48 === 0) for (const r of rs) out.push(r.carro.x, r.carro.y)
  }
  return out
}

describe("educados é o bot de antes, e o duro é determinístico", () => {
  it("\"educados\" anda metro a metro como os rivais sem estilo (o repertório de antes do estudo 22)", () => {
    const semEstilo = RIVAIS.map((r) => ({ ...r, jeito: { ...r.jeito!, estilo: undefined } }))
    expect(rastro(RIVAIS, "educados", 3)).toEqual(rastro(semEstilo, "duros", 3))
  })
  it("\"sujos\": mesma semente, mesma corrida (o replay e o online dependem disso)", () => {
    expect(rastro(RIVAIS, "sujos", 4, 30)).toEqual(rastro(RIVAIS, "sujos", 4, 30))
  })
})

describe("os truques, cada um com a sua trava", () => {
  // o jogador-robô a 34 m/s na reta longa da Serra (tirando o pé): o duro chega atrás dele
  function empurrao(semente: number) {
    const t = linhaGuardada(serra), vj = perfilGuardado(t, def, 0.9)
    const w = novoMundo(serra, def), i0 = 300
    w.carro.x = t.x[i0]; w.carro.y = t.y[i0]; w.carro.psi = serra.rumo[i0]; w.carro.vx = 25; w.proj = projetar(serra, w.carro.x, w.carro.y, i0)
    const pil = { trajeto: t, alvo: (_: unknown, i: number) => Math.min(vj[i], 34) }
    const rs = novosRivais(serra, def, [{ ...RIVAIS[2], fator: 0.92, adiante: 240, lado: undefined, jeito: { constancia: 0, erro: 0, agressao: 0.6, estilo: "duro" } }], semente, false, "duros")
    rs[0].mente.andou = 100 // já passou o bolo da largada
    let maior = 0, giro = 0, longe = 1, depois = Infinity
    for (let k = 0; k < 40 * HZ; k++) {
      passoMundo(w, comandar(w, pil))
      passoRivais(rs, serra, null, 1 / HZ, [w])
      const c = contato(w.carro, rs[0].carro)
      if (c) { if (longe > 0.15) { maior = Math.max(maior, c.vn); depois = 0 } longe = 0 } else longe += 1 / HZ
      if (depois < 1) { giro = Math.max(giro, Math.abs(w.carro.r)); depois += 1 / HZ }
    }
    return { empurroes: rs[0].mente.empurroes, maior, giro, fora: Math.abs(w.proj.lado) > serra.meia }
  }

  it("empurrão de vácuo: alinhado, na reta, abaixo de um raspão e sem girar o da frente", () => {
    const rodadas = Array.from({ length: 12 }, (_, s) => empurrao(s + 1))
    // ele escolhe encostar em ~35% das chegadas (DUROS.empurraChance); nas outras, ataca
    expect(rodadas.filter((r) => r.empurroes > 0).length).toBeGreaterThanOrEqual(2)
    for (const r of rodadas) {
      expect(r.maior).toBeLessThan(CONTATO.raspao)
      expect(r.giro).toBeLessThan(0.1) // rad/s: o carro da frente segue reto
      expect(r.fora).toBe(false)
    }
  }, 60_000)

  it("bloqueio: uma mudança de linha por reta no \"duros\", até duas (zigue-zague) no \"sujos\"", () => {
    for (const [nivel, max] of [["duros", 1], ["sujos", 2]] as const) {
      const rs = novosRivais(serra, def, RIVAIS, 11, false, nivel)
      let maior = 0
      for (let k = 0; k < 60 * HZ; k++) { passoRivais(rs, serra, null, 1 / HZ); for (const r of rs) maior = Math.max(maior, r.mente.defesas) }
      expect(maior).toBeLessThanOrEqual(max)
    }
  }, 60_000)
})

describe("a direção de prova (corrida.ts)", () => {
  // dois carros parados na reta: `a` em s = 100, `b` em s = 100 + ds, lado a lado por dl
  function par(ds: number, dl: number, vLadoA = 0): [Corredor, Corredor] {
    const ca = novoCarro(def, 0, 0, 0), cb = novoCarro(def, 0, 0, 0)
    ca.vy = vLadoA
    return [{ carro: ca, proj: { i: 100, s: 100, lado: 0, rumo: 0 } }, { carro: cb, proj: { i: 100, s: 100 + ds, lado: dl, rumo: 0 } }]
  }
  const L = 2000
  const corrida = () => { const c = novaCorrida(3); largar(c, 0, 0); return c }

  it("batida forte por trás: a culpa é de quem vem atrás; toque leve não é punido", () => {
    const c = corrida(), [a, b] = par(4.6, 0.3)
    expect(julgarContato(c, 10, L, { nome: "ROCHA", c: a }, { nome: "VIDAL", c: b }, 4)).toBeNull()
    const inf = julgarContato(c, 11, L, { nome: "ROCHA", c: a }, { nome: "VIDAL", c: b }, 8)
    expect(inf).toMatchObject({ nome: "ROCHA", vitima: "VIDAL", motivo: "batida por trás" })
    expect(c.punicoes!.get("ROCHA")).toBe(DIRECAO.segundos)
    // de quina por trás (um à frente do outro quase um carro inteiro) também é por trás
    expect(julgarContato(c, 12, L, { nome: "KATO", c: par(4.4, 1.9)[0] }, { nome: "VIDAL", c: par(4.4, 1.9)[1] }, 12)?.nome).toBe("KATO")
  })

  it("freada de teste: quem freou leva a culpa da batida atrás dele", () => {
    const c = corrida(), [a, b] = par(4.6, 0.2)
    expect(julgarContato(c, 10, L, { nome: EU, c: a }, { nome: "SOUZA", c: b, testando: true }, 9)?.nome).toBe("SOUZA")
    expect(c.punicoes!.has(EU)).toBe(false)
  })

  it("jogar para fora: contato de lado e o outro fora do asfalto em até 1,5 s; depois disso, não", () => {
    const c = corrida(), [a, b] = par(1, 2.2, 1.5) // `a` vindo de lado para cima de `b` a 1,5 m/s
    expect(julgarContato(c, 10, L, { nome: "SOUZA", c: a }, { nome: EU, c: b }, 3)).toBeNull()
    expect(vigiarDirecao(c, 10.5, () => false)).toBeNull()
    expect(vigiarDirecao(c, 11, (n) => n === EU)).toMatchObject({ nome: "SOUZA", vitima: EU, motivo: "jogou para fora" })
    // o mesmo toque, mas o outro só sai depois de 1,5 s: incidente de corrida
    const c2 = corrida()
    julgarContato(c2, 10, L, { nome: "SOUZA", c: a }, { nome: EU, c: b }, 3)
    expect(vigiarDirecao(c2, 12, () => true)).toBeNull()
    // roda com roda sem ninguém vir para cima de ninguém: nem suspeita
    const c3 = corrida(), [x, y] = par(1, 2.2, 0)
    julgarContato(c3, 10, L, { nome: "SOUZA", c: x }, { nome: EU, c: y }, 1)
    expect(c3.suspeitas).toHaveLength(0)
  })

  it("a penalidade entra no tempo de quem levou: do jogador (HUD e resultado) e do rival", () => {
    const c = corrida()
    c.punicoes!.set(EU, 3); c.punicoes!.set("ROCHA", 6)
    expect(penalidade(c, 0)).toBe(3)
    c.chegada.set(EU, 100); c.chegada.set("ROCHA", 98)
    const r = resultado(c, 120, L, [{ nome: EU, m: 6000, v: 40 }, { nome: "ROCHA", m: 6000, v: 40 }], 0)
    expect(r.find((x) => x.nome === "ROCHA")!.tempo).toBe(104)
    expect(r.find((x) => x.eu)!.tempo).toBe(103)
    expect(r[0].eu).toBe(true) // 98 + 6 passou atrás de 100 + 3
  })

  it("fora da corrida valendo (classificação, depois da bandeirada) ninguém é punido", () => {
    const c = novaCorrida(3), [a, b] = par(4.6, 0.3)
    expect(julgarContato(c, 10, L, { nome: "ROCHA", c: a }, { nome: "VIDAL", c: b }, 9)).toBeNull()
    largar(c, 0, 0); c.chegada.set("ROCHA", 90)
    expect(julgarContato(c, 100, L, { nome: "ROCHA", c: a }, { nome: "VIDAL", c: b }, 9)).toBeNull()
  })
})

describe("não vira demolição (Serra e Litoral, 7 rivais, 3 voltas, 3 sementes por nível)", () => {
  const SEMENTES = [1, 2, 3]
  const medir = (nivel: "educados" | "duros" | "sujos") => somar([serra, litoral].flatMap((p) => SEMENTES.map((s) => medirCorrida(p, 7, nivel, s))))
  let ed: Medida, du: Medida, su: Medida
  beforeAll(() => {
    ed = medir("educados"); du = medir("duros"); su = medir("sujos")
    if (process.env.MOSTRAR) for (const [n, m] of [["educados", ed], ["duros", du], ["sujos", su]] as const) console.log(linha(n, m))
  }, 300_000)
  const porVolta = (x: number, m: Medida) => x / m.voltas

  it("ninguém sai da pista por causa de outro e ninguém vai para o resgate, em nível nenhum", () => {
    for (const m of [ed, du, su]) { expect(m.foraPorOutro).toBe(0); expect(m.punidosFora).toBe(0); expect(m.resgates).toBe(0) }
  })

  it("os truques acontecem: mergulho e aperto no \"duros\"; e a freada de teste só no \"sujos\"", () => {
    expect(ed.mergulhos + ed.apertos + ed.empurroes + ed.checagens).toBe(0)
    expect(du.mergulhos).toBeGreaterThan(0); expect(du.apertos).toBeGreaterThan(0); expect(du.checagens).toBe(0)
    expect(su.checagens).toBeGreaterThan(0)
    // a freada de teste não termina em toque (o de trás tem tempo de reagir)
    expect(su.naFreadaTeste).toBe(0)
  })

  it("mais duro, não demolição: toques e batidas perto do educado, ultrapassagens pelo menos as mesmas", () => {
    for (const m of [du, su]) {
      expect(porVolta(m.toquesRivais, m)).toBeLessThan(porVolta(ed.toquesRivais, ed) * 1.3 + 0.1)
      expect(porVolta(m.toquesJogador, m)).toBeLessThan(porVolta(ed.toquesJogador, ed) * 1.3 + 0.1)
      expect(porVolta(m.batidas, m)).toBeLessThan(0.15)
      expect(porVolta(m.ultrapassagens, m)).toBeGreaterThan(porVolta(ed.ultrapassagens, ed) * 0.9)
      expect(m.maiorJogador).toBeLessThan(10)
    }
  })
})
