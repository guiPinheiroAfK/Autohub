// Bot avaliador, parte 2 (estudo 22, frente 10): a corrida do jogo com 7 rivais nos três níveis, em
// quatro pistas (Shibuya é a de rua). O bot larga no meio da grade, com pneu, dano, box, safety car e
// direção de prova ligados como no lobby. Cobra: todos chegam ou abandonam por carro destruído, ninguém
// parado na pista por mais de 10 s, ninguém dentro do muro, e os toques entre rivais por volta abaixo
// do dobro do que a frente 1 mediu (~1,4 educados e duros, ~1,6 sujos).
import { afterAll, describe, expect, it } from "vitest"
import { abrirJogo, ambienteDoAvaliador, carroSao, escreverParte, jogar, olheiro, pilotoDoBot, tabela } from "./apoio-avaliador"
import { velocidade } from "../carro"
import { EU } from "../corrida"
import { destruido } from "../dano"
import { type JeitoDosRivais, JEITOS_DOS_RIVAIS } from "../disputa"
import { MEDALHAS } from "../medalhas"
import { muroDoLado, naPitLane } from "../pit"
import { RIVAIS } from "../rivais"
import { FATORES, RITMO } from "../ritmo"

ambienteDoAvaliador()

const PISTAS_DA_CORRIDA = ["serra-longa", "porto", "litoral-longo", "shibuya"] as const
const TETO: Record<JeitoDosRivais, number> = { educados: 2.8, duros: 2.8, sujos: 3.2 }
const VOLTAS = 3, N = 7, CARRO = "carcara", FATOR = 0.86

const linhas: (string | number)[][] = []

/** Uma corrida inteira, até o último rival receber a bandeirada (ou abandonar). */
function correr(pista: string, nivel: JeitoDosRivais, semente: number) {
  const nomes: string[] = RIVAIS.slice(0, N).map((r) => r.nome)
  const grade = [...nomes.slice(0, 4), EU, ...nomes.slice(4)]
  const ouro = MEDALHAS[pista][CARRO].ouro, volta = RITMO[pista][CARRO][FATORES.indexOf(0.88)]
  // o páreo contra o bot (que não é rápido): os rivais pedidos perto do ritmo dele, como contra um recorde
  const jg = abrirJogo({ prova: { modo: "corrida", titulo: "avaliador", linha: "", pista, carro: CARRO, voltas: VOLTAS, quantos: N, nivel: "pareo", rivais: nivel, grade, semente, folgaRivais: volta / ouro - 1 } }, semente)
  jg.autopiloto = pilotoDoBot(jg, FATOR, true)
  let toques = 0, toquesJogador = 0, batidas = 0
  olheiro.contatos = (ts, carros) => {
    if (carros !== jg.rivais.length + 1 || jg.corrida?.fase !== "corrida") return
    for (const t of ts) if (t.novo) { if (t.a === 0) toquesJogador++; else toques++; if (t.tipo === "batida") batidas++ }
  }
  const parado = new Map<string, number>(), piorParado = new Map<string, { s: number; t: number; onde: number }>()
  let nan: string | null = null, noMuro: string | null = null, piorMuro = 0
  const seg = jogar(jg, volta * VOLTAS * 1.7 + 60, (t) => {
    const c = jg.corrida!, p = jg.pista
    if (!carroSao(jg.mundo.carro)) nan ??= `${EU} aos ${t.toFixed(1)} s`
    if (c.inicio === null) return false
    for (const r of jg.rivais) {
      if (r.guinchado) continue
      if (!carroSao(r.carro)) nan ??= `${r.nome} aos ${t.toFixed(1)} s`
      // o centro do carro além do muro: está dentro dele
      const passou = Math.abs(r.proj.lado) - muroDoLado(p, r.proj.s, Math.sign(r.proj.lado) || 1)
      if (passou > piorMuro) { piorMuro = passou; noMuro = `${r.nome} ${passou.toFixed(2)} m além do muro aos ${t.toFixed(1)} s (s=${r.proj.s.toFixed(0)} m)` }
      const noBox = !!p.pit && naPitLane(p.pit, r.proj.s, r.proj.lado)
      const esta = !noBox && r.espera <= 0 && !(r.carro.dano && destruido(r.carro.dano)) && velocidade(r.carro) < 1.5
      const d = esta ? (parado.get(r.nome) ?? 0) + 0.1 : 0
      parado.set(r.nome, d)
      if (d > (piorParado.get(r.nome)?.s ?? 0)) piorParado.set(r.nome, { s: d, t, onde: r.proj.s })
    }
    return c.fase === "fim" && jg.rivais.every((r) => c.chegada.has(r.nome) || c.abandono.has(r.nome))
  })
  olheiro.contatos = null
  const c = jg.corrida!
  const faltam = jg.rivais.filter((r) => !c.chegada.has(r.nome) && !c.abandono.has(r.nome)).map((r) => `${r.nome} (s=${r.proj.s.toFixed(0)} m, ${(velocidade(r.carro) * 3.6).toFixed(0)} km/h)`)
  // abandono só vale por carro destruído (o guincho)
  const abandonos = [...c.abandono].map((nome) => {
    const r = jg.rivais.find((x) => x.nome === nome), dano = nome === EU ? jg.mundo.carro.dano : r?.carro.dano
    return { nome, valido: !!dano && destruido(dano) }
  })
  const travados = [...piorParado].filter(([, v]) => v.s > 10).map(([nome, v]) => `${nome} ${v.s.toFixed(0)} s parado até os ${v.t.toFixed(0)} s (s=${v.onde.toFixed(0)} m)`)
  const inf = c.infracoesDirecao ?? []
  const out = {
    seg, nan: nan as string | null, noMuro: noMuro as string | null, faltam, abandonos, travados, voltas: VOLTAS,
    chegaram: jg.rivais.filter((r) => c.chegada.has(r.nome)).length, jogadorChegou: c.chegada.has(EU),
    toques, toquesJogador, batidas,
    porTras: inf.filter((x) => x.motivo === "batida por trás").length, paraFora: inf.filter((x) => x.motivo === "jogou para fora").length,
    punidoJogador: inf.filter((x) => x.nome === EU).length,
    muros: jg.rivais.reduce((a, r) => a + r.muros, 0), resgates: jg.rivais.reduce((a, r) => a + r.resgates, 0), paradas: jg.rivais.reduce((a, r) => a + (r.paradas ?? 0), 0),
  }
  jg.destruir()
  return out
}

describe("avaliador: corrida com 7 rivais, 3 voltas", () => {
  afterAll(() => escreverParte("rivais", [
    "## 2. Corrida com rivais (7 rivais, 3 voltas, carro GT, pneu e dano ligados)",
    "",
    "Toques entre rivais contados como na régua da frente 1 (contato novo, raspão incluído) por volta de corrida. Teto: 2,8 (educados e duros) e 3,2 (sujos).",
    "",
    "**Achado (para o coordenador decidir; o código do jogo não foi mexido):** na corrida de 3 voltas, onde há pit",
    "lane, 6 dos 7 rivais param no box na 2ª volta com o macio ainda com ~75% (gasto 0,25). Reprodução: serra-longa,",
    "carcara, 3 voltas, 7 rivais duros, semente 1: KATO, BRAGA e VIDAL decidem aos ~92 s, ROCHA aos ~97 s, IKEDA e",
    "SOUZA aos ~99 s (motivo \"pneu\"). Causa: em boxRival.ts `querBox`, 0,25 por volta x 3 passa raspando do que o",
    "macio aguenta (0,75) e `faltam <= 2` manda entrar sem olhar a janela de 60 a 40% que o dono pediu em 23/12.",
    "Marcado com `it.fails` em avaliador-rivais.test.ts.",
    "",
    tabela(["pista", "nível", "chegaram", "abandonos", "toques/volta rivais", "toques do bot", "batidas", "punições trás / fora (do bot)", "raspadas no muro", "resgates", "paradas", "resultado"], linhas),
    "",
  ].join("\n")))

  // DEFEITO ACHADO (não consertado: o avaliador não mexe no jogo). Numa corrida de 3 voltas, em pista com
  // box, quase todo o grid para na 2ª volta com o pneu ainda com ~75% (boxRival.ts `querBox`: o macio
  // chega a 0,75 no fim, raspando no `aguenta`, e `faltam <= 2` passa por cima da janela de 60 a 40%).
  // Quando for consertado este `it.fails` vai acusar: troque por `it`.
  it.fails("serra-longa, 3 voltas: ninguém para no box para trocar um pneu ainda com mais de 60%", () => {
    expect(correr("serra-longa", "duros", 1).paradas).toBe(0)
  }, 180_000)

  PISTAS_DA_CORRIDA.forEach((pista, k) => {
    for (const { id: nivel } of JEITOS_DOS_RIVAIS) {
      it(`${pista}, ${nivel}`, () => {
        const semente = k + 1, m = correr(pista, nivel, semente)
        const porVolta = m.toques / m.voltas
        const erros: string[] = []
        if (m.nan) erros.push(`NaN: ${m.nan}`)
        if (!m.jogadorChegou && !m.abandonos.some((a) => a.nome === EU && a.valido)) erros.push("o bot não terminou")
        if (m.faltam.length) erros.push(`não terminaram: ${m.faltam.join(", ")}`)
        if (m.abandonos.some((a) => !a.valido)) erros.push(`abandono sem motivo: ${m.abandonos.filter((a) => !a.valido).map((a) => a.nome).join(", ")}`)
        if (m.travados.length) erros.push(m.travados.join(", "))
        if (m.noMuro) erros.push(m.noMuro)
        if (porVolta > TETO[nivel]) erros.push(`toques demais: ${porVolta.toFixed(2)}/volta`)
        linhas.push([pista, nivel, `${m.chegaram}/${N}`, m.abandonos.map((a) => a.nome).join(", ") || "0", porVolta.toFixed(2), m.toquesJogador, m.batidas, `${m.porTras} / ${m.paraFora} (${m.punidoJogador})`, m.muros, m.resgates, m.paradas, erros.length ? `semente ${semente}: ${erros.join(" / ")}` : "ok"])
        expect(erros).toEqual([])
      }, 180_000)
    }
  })
})
