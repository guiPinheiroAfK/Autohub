// Bot avaliador, parte 3 (estudo 22, frente 10): os outros modos jogados pelo bot no jogo. Arrancada
// (encosta no estágio e faz os 402 m), drift (3 voltas no Parque, pontua), trânsito na via expressa e na
// mão dupla (anda e não trava), a escola inteira (as seis lições) e o contra o relógio da carreira (o
// fantasma do ouro e o do recorde).
import { afterAll, describe, expect, it } from "vitest"
import { type Jogo, abrirJogo, ambienteDoAvaliador, carroSao, escreverParte, jogar, pilotoDoBot, salvo, tabela } from "./apoio-avaliador"
import { ARRANCADA, ESTAGIO, andado, total } from "../arrancada"
import { type Comando, HZ, deriva, velocidade } from "../carro"
import { AJUDAS_PADRAO, lerTeclas, novoControle, type Teclas } from "../controle"
import { difS } from "../disputa"
import { pilotoDeDrift } from "../drift-tutorial"
import { AULAS, aulaAtual } from "../escola"
import { linhaGuardada, perfilGuardado } from "../linha"
import { MEDALHAS } from "../medalhas"
import type { Mundo } from "../mundo"
import { comandar } from "../piloto"
import { TRANSITO, VIAS, sentidoDa } from "../trafego"
import { fechadaEm } from "../bloqueios"

ambienteDoAvaliador()

const linhas: (string | number)[][] = []
const SOLTO: Teclas = { esq: false, dir: false, gas: false, freio: false, mao: false }
const parada: Comando = { volante: 0, angulo: 0, gas: 0, freio: 0, mao: false }

function anotar(modo: string, medido: string, erros: string[]) {
  linhas.push([modo, medido, erros.length ? erros.join(" / ") : "ok"])
  expect(erros).toEqual([])
}

/** O bot na arrancada: encosta no estágio devagar, sai `reacao` s depois da verde e freia depois da chegada. */
function botDaArrancada(jg: Jogo, reacao = 0.2): (w: Mundo) => Comando {
  const ct = novoControle()
  return (w) => {
    const a = jg.arrancada!, c = w.carro
    if (a.estagio && !Number.isFinite(a.amarelaEm)) {
      const s = andado(w.proj), v = velocidade(c)
      // entre as duas luzes (ESTAGIO.stage..fundo): anda a passo até lá e segura no freio
      return s < ESTAGIO.stage + 0.1 ? { ...parada, gas: v < 0.6 ? 0.15 : 0 } : { ...parada, freio: 1 }
    }
    const vai = a.t >= a.verdeEm + reacao, chegou = a.jog.t402 !== null
    return lerTeclas(ct, { ...SOLTO, gas: vai && !chegou, freio: !vai || chegou, mao: chegou }, c, AJUDAS_PADRAO, 1 / HZ)
  }
}

/** O bot no trânsito (o motorista de trafego.test.ts): segue a faixa, troca quando alcança
 *  alguém, uma obra ou um carro parado (bloqueios.ts), não troca com alguém ao lado e não bate. */
function botDoTransito(jg: Jogo, kmh: number): (w: Mundo) => Comando {
  let faixa = 0
  return (w) => {
    const tr = jg.transito!, p = jg.pista, L = p.comprimento, c = w.carro, mao = VIAS[jg.via].mao
    // a obra, o quebrado ou o acidente à frente nesta faixa (m), como as placas avisam
    const obra = (f: number) => fechadaEm(tr.bloqueios, L, w.proj.s, f, 350) ?? Infinity
    const aoLado = (f: number) => tr.carros.some((k) => k.ativo && Math.abs(k.proj.lado - TRANSITO.faixas[f]) < 2 && Math.abs(difS(k.proj.s - w.proj.s, L)) < 12)
    const frente = (f: number) => {
      let d = obra(f)
      for (const k of tr.carros) {
        if (!k.ativo) continue
        const ds = difS(k.proj.s - w.proj.s, L)
        if (Math.abs(k.proj.lado - TRANSITO.faixas[f]) < 2 && ds > 0) d = Math.min(d, ds)
      }
      return d
    }
    if (!mao.includes(faixa)) faixa = mao[0]
    if (frente(faixa) < 60 || obra(faixa) < 350) for (const f of mao) if (frente(f) > frente(faixa) + 15 && !aoLado(f)) faixa = f
    let alvo = Math.min(kmh / 3.6, Math.sqrt(2 * 5 * Math.max(0, obra(faixa) - 15)))
    for (const k of tr.carros) {
      if (!k.ativo) continue
      const ds = difS(k.proj.s - w.proj.s, L)
      if (ds <= 0 || ds > 150 || (Math.abs(k.proj.lado - w.proj.lado) > 2.6 && Math.abs(k.proj.lado - TRANSITO.faixas[faixa]) > 2.6)) continue
      const vF = sentidoDa(k.faixa) > 0 ? velocidade(k.carro) : 0, gap = ds - 10
      alvo = Math.min(alvo, gap > 0 ? Math.sqrt(vF * vF + 2 * 6 * gap) : 0)
    }
    const i = w.proj.i, v = velocidade(c)
    const dr = c.psi + deriva(c) - p.rumo[i], eRumo = Math.atan2(Math.sin(dr), Math.cos(dr)), olhar = 8 + 0.6 * v
    const kappa = p.k[i] - 2 * Math.sin(eRumo) / olhar - (w.proj.lado - TRANSITO.faixas[faixa]) / (olhar * olhar)
    return { volante: 0, angulo: Math.atan((c.def.a + c.def.b) * kappa), gas: v < alvo ? 1 : 0, freio: v > alvo + 1 ? 0.6 : 0, mao: false }
  }
}

/** O robô da escola (escola.test.ts): a linha a 97%; na lição do vácuo cola no rival e passa ao lado. */
function botDaEscola(jg: Jogo): (w: Mundo) => Comando {
  let aula = -1, desvio: number | null = null, ultimo = 0
  return (w) => {
    const e = jg.escola!, p = jg.pista, t = linhaGuardada(p), v = perfilGuardado(t, w.carro.def, 0.97)
    if (e.aula !== aula || w.t < ultimo) { aula = e.aula; desvio = null }
    ultimo = w.t
    const r = jg.rivais[0]
    if (r && desvio === null && difS(r.proj.s - w.proj.s, p.comprimento) < 14) desvio = r.proj.lado > 0 ? r.proj.lado - 3.5 : r.proj.lado + 3.5
    const trajeto = desvio === null ? t : { ...t, n: t.n.map(() => desvio!) }
    return comandar(w, { trajeto, alvo: (_: unknown, i: number) => v[i] })
  }
}

describe("avaliador: os outros modos", () => {
  afterAll(() => escreverParte("modos", ["## 3. Outros modos", "", tabela(["modo", "medido", "resultado"], linhas), ""].join("\n")))

  for (const semente of [1, 2, 3]) {
    it(`arrancada, semente ${semente}: o bot encosta, larga e completa os 402 m`, () => {
      const jg = abrirJogo({ arrancada: true }, semente)
      jg.autopiloto = botDaArrancada(jg)
      let nan = false
      jogar(jg, 90, () => { nan ||= !carroSao(jg.mundo.carro) || !carroSao(jg.rivalArrancada!.carro); return jg.arrancada!.fase === "fim" })
      const a = jg.arrancada!, j = a.jog, erros: string[] = []
      if (nan) erros.push("NaN")
      if (a.fase !== "fim") erros.push("a prova não acabou em 90 s")
      if (j.t402 === null) erros.push("não completou os 402 m")
      if (j.queimou || j.falta) erros.push(j.queimou ? "queimou" : `falta: ${j.falta}`)
      if (a.rival.t402 === null && !a.rival.queimou && !a.rival.falta) erros.push("o rival não chegou")
      jg.destruir()
      anotar(`arrancada (semente ${semente})`, `${ARRANCADA.distancia} m em ${j.t402?.toFixed(3) ?? "-"} s a ${j.v402?.toFixed(0) ?? "-"} km/h, total ${Number.isFinite(total(j)) ? total(j).toFixed(3) : "-"}, vencedor ${a.vencedor}`, erros)
    }, 60_000)
  }

  for (const carro of ["kitsune", "carcara", "zenite"]) {
    it(`drift, ${carro}: 3 voltas no Parque, pontua`, () => {
      const jg = abrirJogo({ prova: { modo: "drift", titulo: "avaliador", linha: "", carro } })
      const bot = pilotoDeDrift(), ct = novoControle(), aj = { ...AJUDAS_PADRAO, tc: false, drift: true }
      jg.autopiloto = (w) => lerTeclas(ct, SOLTO, w.carro, aj, 1 / HZ, bot(w))
      let nan = false, preso = 0, presoMax = 0
      const seg = jogar(jg, 240, (t) => {
        nan ||= !carroSao(jg.mundo.carro)
        preso = t > 8 && velocidade(jg.mundo.carro) < 1.5 ? preso + 0.1 : 0
        presoMax = Math.max(presoMax, preso)
        return !!jg.drift!.fim || presoMax > 10
      })
      const d = jg.drift!, erros: string[] = []
      if (nan) erros.push("NaN")
      if (!d.fim) erros.push(`não fez as 3 voltas em ${seg.toFixed(0)} s (${d.voltas.length} voltas)`)
      if (d.pontos <= 0) erros.push("não pontuou")
      if (presoMax > 3) erros.push(`preso ${presoMax.toFixed(1)} s`)
      const muros = jg.mundo.toquesMuro
      jg.destruir()
      anotar(`drift (${carro})`, `${Math.round(d.pontos)} pontos, ${d.sequencias} sequências, ${d.perdidas} perdidas, ${muros} toques no muro, ${seg.toFixed(0)} s`, erros)
    }, 60_000)
  }

  for (const via of ["expressa", "dupla"] as const) {
    it(`trânsito, via ${via}: 3 minutos andando, sem travar`, () => {
      const jg = abrirJogo({ prova: { modo: "transito", titulo: "avaliador", linha: "", carro: "carcara", via, semente: 1 } })
      jg.autopiloto = botDoTransito(jg, 130)
      let nan = false, preso = 0, presoMax = 0, presoOutro = 0, m = 0, sAntes = jg.mundo.proj.s
      const seg = jogar(jg, 180, (t) => {
        const w = jg.mundo, L = jg.pista.comprimento
        nan ||= !carroSao(w.carro) || jg.transito!.carros.some((k) => k.ativo && !carroSao(k.carro))
        m += difS(w.proj.s - sAntes, L); sAntes = w.proj.s
        preso = t > 8 && velocidade(w.carro) < 1.5 ? preso + 0.1 : 0
        presoMax = Math.max(presoMax, preso)
        for (const k of jg.transito!.carros) if (k.ativo) presoOutro = Math.max(presoOutro, k.parado)
        return !!jg.placar!.fim || presoMax > 10
      })
      const pl = jg.placar!, erros: string[] = []
      if (nan) erros.push("NaN")
      if (pl.fim) erros.push(`a prova acabou aos ${seg.toFixed(0)} s (${pl.fim})`)
      if (presoMax > 5) erros.push(`o bot ficou preso ${presoMax.toFixed(1)} s`)
      if (m < 4000) erros.push(`andou só ${m.toFixed(0)} m`)
      if (presoOutro > 10) erros.push(`veículo do trânsito preso ${presoOutro.toFixed(0)} s`)
      const toques = pl.toques
      jg.destruir()
      anotar(`trânsito (${via})`, `${(m / 1000).toFixed(2)} km em ${seg.toFixed(0)} s, ${Math.round(pl.pontos)} pontos, ${pl.quase} QUASE, ${toques} toques, veículo parado no máximo ${presoOutro.toFixed(1)} s`, erros)
    }, 60_000)
  }

  it("escola: o bot passa as seis lições", () => {
    const jg = abrirJogo({ escola: true })
    jg.autopiloto = botDaEscola(jg)
    const estrelas: string[] = [], motivos: string[] = []
    let ultimaAula = -1, ultimaFase = "", nan = false
    const seg = jogar(jg, 600, () => {
      const e = jg.escola!
      nan ||= !carroSao(jg.mundo.carro)
      if (e.fase !== ultimaFase || e.aula !== ultimaAula) {
        if (e.fase === "acertou") estrelas.push(`${aulaAtual(e).id} ${e.estrelas}★`)
        if (e.fase === "errou") motivos.push(`${aulaAtual(e).id}: ${e.motivo} (aos ${jg.mundo.t.toFixed(1)} s)`)
        ultimaAula = e.aula; ultimaFase = e.fase
      }
      return e.fase === "fim" || motivos.length > 2
    })
    const erros: string[] = []
    if (nan) erros.push("NaN")
    if (motivos.length) erros.push(`lições erradas: ${motivos.join("; ")}`)
    if (jg.escola!.fase !== "fim") erros.push(`parou na lição ${aulaAtual(jg.escola!).id} (${seg.toFixed(0)} s)`)
    jg.destruir()
    anotar(`escola (${AULAS.length} lições)`, estrelas.join(", "), erros)
  }, 60_000)

  it("contra o relógio da carreira: o fantasma do ouro, as 3 voltas, o fim sozinho e o fantasma do recorde gravado", () => {
    const pista = "serra-longa", carro = "carcara"
    const jg = abrirJogo({ prova: { modo: "relogio", titulo: "avaliador", linha: "", pista, carro, daCarreira: true } })
    jg.autopiloto = pilotoDoBot(jg, 0.92)
    const doOuro = jg.relogio!.fantasma
    jogar(jg, 400, () => jg.relogio!.fim)
    const r = jg.relogio!, f = jg.mundo.fantasma, erros: string[] = []
    if (!doOuro || Math.abs(doOuro.tempo - MEDALHAS[pista][carro].ouro) > 0.01 || !doOuro.x.every(Number.isFinite)) erros.push("sem o fantasma do ouro")
    if (!r.fim || r.feitas.length !== 3 || r.feitas.some((t) => t === null)) erros.push(`voltas: ${r.feitas.map((t) => t?.toFixed(2) ?? "inválida").join(", ")}`)
    if (!f || f.x.length < f.tempo * 19) erros.push("o fantasma do recorde não gravou")
    const gravado = JSON.parse(salvo(jg.chave) ?? "null") as { tempo: number } | null
    if (!gravado || gravado.tempo !== f?.tempo) erros.push("o fantasma não foi salvo")
    jg.destruir()
    anotar("relógio da carreira (serra-longa, GT)", `voltas ${r.feitas.map((t) => t?.toFixed(2) ?? "-").join(" / ")}; fantasma salvo ${gravado?.tempo.toFixed(3) ?? "-"} s; ouro ${MEDALHAS[pista][carro].ouro}`, erros)
  }, 60_000)
})
